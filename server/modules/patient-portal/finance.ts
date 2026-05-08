import type { Express } from "express";
import { and, eq, desc, sql } from "drizzle-orm";
import { db } from "../../db/drizzle";
import { cashRegisterTransactions, appointments, clinics, clients } from "@shared/schema";
import { audit, auditSuspiciousAccess } from "../../audit";
import { requirePatientAuth } from "../../middleware/require-patient-auth";

const FOCUS_NFE_BASE = "https://homologacao.focusnfe.com.br/v2";

/**
 * Internal NFS-e emission for the patient portal.
 * Uses the patient's clinic Focus NFe token; tomador info comes from the patient
 * record. Returns Focus NFe response.
 *
 * Stored side-effects: appends to cashRegisterTransactions.description with
 *   `[NFSe ref=<ref>]` so admins can trace it. (No new table.)
 */
export async function emitNfseForPatientTransaction(opts: {
  clinicId: string;
  clientId: string;
  transactionId: string;
}): Promise<{ ok: boolean; status?: number; ref?: string; error?: string; data?: any }> {
  const txRows = await db
    .select()
    .from(cashRegisterTransactions)
    .where(and(eq(cashRegisterTransactions.id, opts.transactionId), eq(cashRegisterTransactions.clinicId, opts.clinicId)))
    .limit(1);
  const tx = txRows[0];
  if (!tx) return { ok: false, status: 404, error: "Pagamento não encontrado" };

  // Only allow NFS-e for transactions tied to one of the patient's appointments.
  if (!tx.appointmentId) return { ok: false, status: 400, error: "Pagamento sem consulta vinculada" };
  const apptRows = await db
    .select()
    .from(appointments)
    .where(and(eq(appointments.id, tx.appointmentId), eq(appointments.clinicId, opts.clinicId)))
    .limit(1);
  const appt = apptRows[0];
  if (!appt || appt.clientId !== opts.clientId) {
    return { ok: false, status: 403, error: "Pagamento não pertence ao paciente" };
  }

  const cliRows = await db.select().from(clients).where(eq(clients.id, opts.clientId)).limit(1);
  const client = cliRows[0];
  if (!client || !client.cpf) return { ok: false, status: 400, error: "CPF do paciente não cadastrado" };

  const clinicRows = await db.select().from(clinics).where(eq(clinics.id, opts.clinicId)).limit(1);
  const clinic = clinicRows[0];
  if (!clinic) return { ok: false, status: 404, error: "Clínica não encontrada" };
  if (!clinic.cnpj) return { ok: false, status: 400, error: "CNPJ da clínica não cadastrado. Procure a clínica." };
  if (!clinic.focusNfeToken) return { ok: false, status: 400, error: "Emissão de NFS-e não configurada para esta clínica" };

  const ref = `nfse-pat-${opts.clinicId.slice(0, 8)}-${tx.id.slice(0, 8)}`;
  const valor = parseFloat(String(tx.amount));
  if (isNaN(valor) || valor <= 0) return { ok: false, status: 400, error: "Valor inválido" };
  const discriminacao = `Servicos medicos - ${appt.specialty || appt.type || "Consulta"} em ${appt.date} ${appt.time}`;

  const payload: any = {
    data_emissao: new Date().toISOString(),
    prestador: {
      cnpj: clinic.cnpj.replace(/\D/g, ""),
      inscricao_municipal: clinic.inscricaoMunicipal || "",
      codigo_municipio: clinic.codigoMunicipio || "",
    },
    tomador: {
      cpf_cnpj: client.cpf.replace(/\D/g, ""),
      razao_social: client.fullName,
      email: client.portalEmail || client.email || undefined,
    },
    servico: {
      aliquota: 5,
      discriminacao,
      iss_retido: false,
      item_lista_servico: "0801",
      valor_servicos: valor.toFixed(2),
    },
  };

  const authToken = Buffer.from(`${clinic.focusNfeToken}:`).toString("base64");
  const response = await fetch(`${FOCUS_NFE_BASE}/nfse?ref=${ref}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Basic ${authToken}` },
    body: JSON.stringify(payload),
  });
  const txt = await response.text();
  let result: any;
  try { result = JSON.parse(txt); } catch { result = { raw: txt }; }
  if (!response.ok) {
    return { ok: false, status: response.status, ref, error: result?.mensagem || result?.message || `Erro Focus NFe (${response.status})`, data: result };
  }
  // Tag the transaction
  try {
    const newDesc = `${tx.description || ""} [NFSe ref=${ref}]`.trim();
    await db.update(cashRegisterTransactions).set({ description: newDesc } as any).where(eq(cashRegisterTransactions.id, tx.id));
  } catch {}
  return { ok: true, ref, data: result };
}

export function registerPatientPortalFinanceRoutes(app: Express) {
  // List patient payments (cash transactions linked to patient appointments)
  app.get("/api/patient-portal/payments", requirePatientAuth, async (req, res) => {
    const p = req.session.patient!;
    const rows = await db
      .select({
        id: cashRegisterTransactions.id,
        amount: cashRegisterTransactions.amount,
        type: cashRegisterTransactions.type,
        category: cashRegisterTransactions.category,
        description: cashRegisterTransactions.description,
        paymentMethod: cashRegisterTransactions.paymentMethod,
        appointmentId: cashRegisterTransactions.appointmentId,
        createdAt: cashRegisterTransactions.createdAt,
      })
      .from(cashRegisterTransactions)
      .innerJoin(appointments, eq(appointments.id, cashRegisterTransactions.appointmentId))
      .where(
        and(
          eq(cashRegisterTransactions.clinicId, p.clinicId),
          eq(appointments.clientId, p.clientId),
        ),
      )
      .orderBy(desc(cashRegisterTransactions.createdAt));
    audit(req, "VIEW" as any, "cash_register_transactions" as any, null, {
      clinicId: p.clinicId,
      userId: p.clientId,
      userName: p.name,
      userRole: "patient",
      metadata: { scope: "list", count: rows.length },
    });
    res.json(rows);
  });

  // Emit NFS-e for a specific payment
  app.post("/api/patient-portal/payments/:id/nfse", requirePatientAuth, async (req, res) => {
    const p = req.session.patient!;
    const result = await emitNfseForPatientTransaction({ clinicId: p.clinicId, clientId: p.clientId, transactionId: req.params.id });
    if (!result.ok) {
      if (result.status === 403 || result.status === 404) {
        auditSuspiciousAccess(req, "cash_register_transactions", req.params.id, "OWNERSHIP_FAILED");
      }
      return res.status(result.status || 500).json({ error: result.error || "Erro ao emitir NFS-e" });
    }
    audit(req, "CREATE" as any, "cash_register_transactions" as any, req.params.id, {
      clinicId: p.clinicId,
      userId: p.clientId,
      userName: p.name,
      userRole: "patient",
      metadata: { action: "nfse_emit", ref: result.ref },
    });
    res.json({ ok: true, ref: result.ref, data: result.data });
  });

  // Check NFS-e status by ref
  app.get("/api/patient-portal/payments/nfse/:ref/status", requirePatientAuth, async (req, res) => {
    const p = req.session.patient!;
    if (!req.params.ref.startsWith(`nfse-pat-${p.clinicId.slice(0, 8)}-`)) {
      auditSuspiciousAccess(req, "nfse", req.params.ref, "OWNERSHIP_FAILED");
      return res.status(404).json({ error: "Recurso não encontrado" });
    }
    const clinicRows = await db.select().from(clinics).where(eq(clinics.id, p.clinicId)).limit(1);
    const clinic = clinicRows[0];
    if (!clinic?.focusNfeToken) return res.status(400).json({ error: "Emissão de NFS-e não configurada" });
    const auth = Buffer.from(`${clinic.focusNfeToken}:`).toString("base64");
    const r = await fetch(`${FOCUS_NFE_BASE}/nfse/${req.params.ref}`, {
      headers: { Authorization: `Basic ${auth}` },
    });
    const data = await r.json().catch(() => ({}));
    res.status(r.status).json(data);
  });
}

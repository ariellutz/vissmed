import type { Express } from "express";
import { and, eq, inArray, like } from "drizzle-orm";
import { db } from "../../db/drizzle";
import { storage } from "../../storage";
import { cashRegisterTransactions, appointments, clinics, clients } from "@shared/schema";
import { audit, auditSuspiciousAccess } from "../../audit";
import { requirePatientAuth } from "../../middleware/require-patient-auth";
import { focusNfeBaseUrl, buildTomadorEndereco, fetchNfseStatus, certStatusFromExpiry } from "../nfse-shared";

const NFSE_TAG_RE = /\[NFSe ref=([^\]]+)\]/;

type EmitSource =
  | { kind: "transaction"; transactionId: string }
  | { kind: "appointment"; appointmentId: string };

/**
 * Internal NFS-e emission for the patient portal.
 * Accepts either a cashRegisterTransactions row OR an appointments row that is
 * marked as paid (without a tx). Stores the resulting `[NFSe ref=<ref>]` tag
 * back on the originating record so we never emit twice.
 */
export async function emitNfseForPatient(opts: {
  clinicId: string;
  clientId: string;
  source: EmitSource;
}): Promise<{ ok: boolean; status?: number; ref?: string; error?: string; tagged?: boolean; data?: any }> {
  let appt: any = null;
  let valor = 0;
  let existingTag: string | null = null;
  let onSuccessTag: () => Promise<void> = async () => {};
  let sourceShortId = "";

  if (opts.source.kind === "transaction") {
    const txRows = await db
      .select()
      .from(cashRegisterTransactions)
      .where(and(
        eq(cashRegisterTransactions.id, opts.source.transactionId),
        eq(cashRegisterTransactions.clinicId, opts.clinicId),
      ))
      .limit(1);
    const tx = txRows[0];
    if (!tx) return { ok: false, status: 404, error: "Pagamento não encontrado" };
    if (!tx.appointmentId) return { ok: false, status: 400, error: "Pagamento sem consulta vinculada" };
    const apptRows = await db
      .select()
      .from(appointments)
      .where(and(eq(appointments.id, tx.appointmentId), eq(appointments.clinicId, opts.clinicId)))
      .limit(1);
    appt = apptRows[0];
    if (!appt || appt.clientId !== opts.clientId) {
      return { ok: false, status: 403, error: "Pagamento não pertence ao paciente" };
    }
    valor = parseFloat(String(tx.amount));
    existingTag = NFSE_TAG_RE.exec(tx.description || "")?.[1] || null;
    sourceShortId = tx.id.slice(0, 8);
    onSuccessTag = async () => {
      const newDesc = `${tx.description || ""} [NFSe ref=__REF__]`.trim();
      await db.update(cashRegisterTransactions)
        .set({ description: newDesc.replace("__REF__", refOut) } as any)
        .where(eq(cashRegisterTransactions.id, tx.id));
    };
  } else {
    const apptRows = await db
      .select()
      .from(appointments)
      .where(and(eq(appointments.id, opts.source.appointmentId), eq(appointments.clinicId, opts.clinicId)))
      .limit(1);
    appt = apptRows[0];
    if (!appt || appt.clientId !== opts.clientId) {
      return { ok: false, status: 403, error: "Consulta não pertence ao paciente" };
    }
    if (appt.paymentStatus !== "paid") {
      return { ok: false, status: 400, error: "Consulta não está paga" };
    }
    valor = parseFloat(String(appt.paymentAmount || "0"));
    existingTag = NFSE_TAG_RE.exec(appt.notes || "")?.[1] || null;
    sourceShortId = appt.id.slice(0, 8);
    onSuccessTag = async () => {
      const newNotes = `${appt.notes || ""} [NFSe ref=${refOut}]`.trim();
      await db.update(appointments)
        .set({ notes: newNotes } as any)
        .where(eq(appointments.id, appt.id));
    };
  }

  if (existingTag) {
    return { ok: false, status: 409, error: "NFS-e já emitida para este pagamento", ref: existingTag };
  }
  if (isNaN(valor) || valor <= 0) {
    return { ok: false, status: 400, error: "Valor inválido" };
  }

  const cliRows = await db.select().from(clients).where(eq(clients.id, opts.clientId)).limit(1);
  const client = cliRows[0];
  if (!client || !client.cpf) return { ok: false, status: 400, error: "CPF do paciente não cadastrado" };

  const clinicRows = await db.select().from(clinics).where(eq(clinics.id, opts.clinicId)).limit(1);
  const clinic = clinicRows[0];
  if (!clinic) return { ok: false, status: 404, error: "Clínica não encontrada" };
  if (!clinic.cnpj) return { ok: false, status: 400, error: "CNPJ da clínica não cadastrado. Procure a clínica." };
  if (!clinic.focusNfeToken) return { ok: false, status: 400, error: "Emissão de NFS-e não configurada para esta clínica" };

  const ambiente = clinic.nfseAmbiente === "producao" ? "producao" : "homologacao";
  // Defesa em profundidade: produção exige certificado A1 válido e não expirado.
  if (ambiente === "producao") {
    const certOk = !!clinic.nfseCertData && certStatusFromExpiry(clinic.nfseCertExpiresAt) === "valido";
    if (!certOk) {
      return { ok: false, status: 400, error: "Emissão de NFS-e indisponível no momento. Procure a clínica." };
    }
  }
  const ref = `nfse-pat-${opts.clinicId.slice(0, 8)}-${sourceShortId}`;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  var refOut = ref; // captured by onSuccessTag closure above

  const aliquota = parseFloat(clinic.nfseAliquotaIss || "5") || 5;
  const itemListaServico = (clinic.nfseItemListaServico || "0801").trim();
  const tomadorEndereco = buildTomadorEndereco(client);
  const cpfDigits = client.cpf.replace(/\D/g, "");

  const discriminacao = `Servicos medicos - ${appt.specialty || appt.type || "Consulta"} em ${appt.date} ${appt.time}`;
  const payload: any = {
    data_emissao: new Date().toISOString(),
    prestador: {
      cnpj: clinic.cnpj.replace(/\D/g, ""),
      inscricao_municipal: clinic.inscricaoMunicipal || "",
      codigo_municipio: clinic.codigoMunicipio || "",
    },
    tomador: {
      cpf_cnpj: cpfDigits,
      razao_social: client.fullName,
      email: client.portalEmail || client.email || undefined,
      ...(tomadorEndereco ? { endereco: tomadorEndereco } : {}),
    },
    servico: {
      aliquota,
      discriminacao,
      iss_retido: false,
      item_lista_servico: itemListaServico,
      ...(clinic.nfseCodigoTributarioMunicipio
        ? { codigo_tributario_municipio: clinic.nfseCodigoTributarioMunicipio }
        : {}),
      valor_servicos: valor.toFixed(2),
    },
  };

  const authToken = Buffer.from(`${clinic.focusNfeToken}:`).toString("base64");
  const response = await fetch(`${focusNfeBaseUrl(ambiente)}/nfse?ref=${ref}`, {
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

  // Persiste o registro para reconciliação assíncrona de status + PDF/XML.
  try {
    await storage.upsertNfseEmission({
      clinicId: opts.clinicId,
      clientId: opts.clientId,
      ref,
      ambiente,
      source: opts.source.kind === "transaction" ? "transaction" : "appointment",
      sourceId: opts.source.kind === "transaction" ? opts.source.transactionId : opts.source.appointmentId,
      status: result.status || "processando_autorizacao",
      valorServicos: valor.toFixed(2),
      tomadorNome: client.fullName,
      tomadorCpfCnpj: cpfDigits,
      discriminacao,
      origin: "patient_portal",
    });
  } catch (e) {
    console.error(`[patient-portal] NFS-e: falha ao persistir emissão ref=${ref}`, e);
  }
  // NFS-e was emitted successfully (deterministic `ref` makes Focus idempotent on
  // retry). Persisting the local NFSe tag is the realistic failure point (transient
  // DB error), so retry it a few times and, if it still fails, log loudly so the
  // emission can be reconciled — never swallow it silently.
  let tagged = false;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      await onSuccessTag();
      tagged = true;
      break;
    } catch (err) {
      console.error(`[patient-portal] NFS-e tag persist failed (attempt ${attempt}/3) ref=${ref}`, err);
      if (attempt < 3) await new Promise((r) => setTimeout(r, 200 * attempt));
    }
  }
  return { ok: true, ref, tagged, data: result };
}

// Backwards-compatible wrapper used elsewhere.
export async function emitNfseForPatientTransaction(opts: {
  clinicId: string;
  clientId: string;
  transactionId: string;
}) {
  return emitNfseForPatient({
    clinicId: opts.clinicId,
    clientId: opts.clientId,
    source: { kind: "transaction", transactionId: opts.transactionId },
  });
}

export function registerPatientPortalFinanceRoutes(app: Express) {
  // List patient payments — UNION of cash transactions linked to patient
  // appointments AND paid appointments without a transaction yet.
  app.get("/api/patient-portal/payments", requirePatientAuth, async (req, res) => {
    const p = req.session.patient!;

    // 1) All paid appointments of this patient.
    const paidAppts = await db
      .select({
        id: appointments.id,
        date: appointments.date,
        time: appointments.time,
        specialty: appointments.specialty,
        type: appointments.type,
        doctor: appointments.doctor,
        paymentAmount: appointments.paymentAmount,
        paymentMethod: appointments.paymentMethod,
        notes: appointments.notes,
      })
      .from(appointments)
      .where(and(
        eq(appointments.clinicId, p.clinicId),
        eq(appointments.clientId, p.clientId),
        eq(appointments.paymentStatus, "paid"),
      ));

    const apptIds = paidAppts.map((a) => a.id);

    // 2) Existing transactions for those appointments (entry only).
    const txs = apptIds.length
      ? await db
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
          .where(and(
            eq(cashRegisterTransactions.clinicId, p.clinicId),
            inArray(cashRegisterTransactions.appointmentId, apptIds),
            eq(cashRegisterTransactions.type, "entry"),
          ))
      : [];

    const txByAppt = new Map<string, typeof txs[number]>();
    for (const t of txs) if (t.appointmentId) txByAppt.set(t.appointmentId, t);

    // 3) Build merged list — one row per paid appointment.
    const rows = paidAppts.map((a) => {
      const t = txByAppt.get(a.id);
      const composedDesc = `Consulta ${a.specialty || a.type || ""} - ${a.doctor || ""}`.trim();
      const dateIso = a.date && a.time
        ? new Date(`${a.date}T${a.time}:00`).toISOString()
        : a.date;
      // NFS-e tag may live in tx.description (legacy) or appointment.notes.
      const nfseRef =
        NFSE_TAG_RE.exec(t?.description || "")?.[1] ||
        NFSE_TAG_RE.exec(a.notes || "")?.[1] ||
        null;
      return {
        id: t ? t.id : `appt:${a.id}`,
        amount: t?.amount ?? a.paymentAmount ?? "0",
        type: t?.type ?? "entry",
        category: t?.category ?? "pagamento_consulta",
        description: t?.description ?? composedDesc,
        paymentMethod: t?.paymentMethod ?? a.paymentMethod ?? null,
        appointmentId: a.id,
        appointmentDate: a.date,
        appointmentTime: a.time,
        doctor: a.doctor,
        specialty: a.specialty || a.type,
        nfseRef,
        nfseEmitted: !!nfseRef,
        createdAt: t?.createdAt ?? dateIso,
      };
    }).sort((x, y) => String(y.createdAt).localeCompare(String(x.createdAt)));

    // Enriquece cada linha com o status real e o PDF da NFS-e (tabela de emissões),
    // atualizada de forma assíncrona pelo cron de reconciliação.
    const refs = Array.from(new Set(rows.map((r) => r.nfseRef).filter(Boolean))) as string[];
    if (refs.length) {
      const emissionByRef = new Map<string, any>();
      for (const ref of refs) {
        try {
          const em = await storage.getNfseEmissionByRef(ref);
          if (em && em.clinicId === p.clinicId) emissionByRef.set(ref, em);
        } catch {}
      }
      for (const r of rows as any[]) {
        if (r.nfseRef && emissionByRef.has(r.nfseRef)) {
          const em = emissionByRef.get(r.nfseRef);
          r.nfseStatus = em.status;
          r.nfsePdfUrl = em.urlPdf || null;
        }
      }
    }

    audit(req, "VIEW" as any, "cash_register_transactions" as any, null, {
      clinicId: p.clinicId,
      userId: p.clientId,
      userName: p.name,
      userRole: "patient",
      metadata: { scope: "list", count: rows.length },
    });
    res.json(rows);
  });

  // Emit NFS-e for a specific payment. Accepts either a transaction id OR an
  // `appt:<appointmentId>` synthetic id (for paid appointments without a tx).
  app.post("/api/patient-portal/payments/:id/nfse", requirePatientAuth, async (req, res) => {
    try {
      const p = req.session.patient!;
      const id = req.params.id;
      const source: EmitSource = id.startsWith("appt:")
        ? { kind: "appointment", appointmentId: id.slice(5) }
        : { kind: "transaction", transactionId: id };
      const result = await emitNfseForPatient({ clinicId: p.clinicId, clientId: p.clientId, source });
      if (!result.ok) {
        if (result.status === 403 || result.status === 404) {
          auditSuspiciousAccess(req, "cash_register_transactions", id, "OWNERSHIP_FAILED");
        }
        return res.status(result.status || 500).json({ error: result.error || "Erro ao emitir NFS-e", ref: result.ref });
      }
      audit(req, "CREATE" as any, "cash_register_transactions" as any, id, {
        clinicId: p.clinicId,
        userId: p.clientId,
        userName: p.name,
        userRole: "patient",
        metadata: { action: "nfse_emit", ref: result.ref },
      });
      res.json({ ok: true, ref: result.ref, tagged: result.tagged, data: result.data });
    } catch (e: any) {
      console.error("[patient-portal] nfse emit error:", e);
      res.status(500).json({ error: "Erro interno ao emitir NFS-e" });
    }
  });

  // Check NFS-e status by ref
  app.get("/api/patient-portal/payments/nfse/:ref/status", requirePatientAuth, async (req, res) => {
    const p = req.session.patient!;
    const ref = req.params.ref;
    // 1) Formato estrito: nfse-pat-<8hex>-<8hex> (sem wildcards LIKE possíveis)
    if (!/^nfse-pat-[a-f0-9]{8}-[a-f0-9]{8}$/.test(ref)) {
      auditSuspiciousAccess(req, "nfse", ref, "OWNERSHIP_FAILED");
      return res.status(404).json({ error: "Recurso não encontrado" });
    }
    // 2) Defesa em profundidade: ref precisa começar com prefixo da clínica
    if (!ref.startsWith(`nfse-pat-${p.clinicId.slice(0, 8)}-`)) {
      auditSuspiciousAccess(req, "nfse", ref, "OWNERSHIP_FAILED");
      return res.status(404).json({ error: "Recurso não encontrado" });
    }
    // 3) Propriedade real: a tag [NFSe ref=...] precisa existir em transação ou
    //    consulta deste paciente nesta clínica
    const tag = `%[NFSe ref=${ref}]%`;
    const [txMatch] = await db.select({ id: cashRegisterTransactions.id })
      .from(cashRegisterTransactions)
      .innerJoin(appointments, eq(cashRegisterTransactions.appointmentId, appointments.id))
      .where(and(
        eq(cashRegisterTransactions.clinicId, p.clinicId),
        eq(appointments.clientId, p.clientId),
        like(cashRegisterTransactions.description, tag),
      ))
      .limit(1);
    let owned = !!txMatch;
    if (!owned) {
      const [aptMatch] = await db.select({ id: appointments.id })
        .from(appointments)
        .where(and(
          eq(appointments.clinicId, p.clinicId),
          eq(appointments.clientId, p.clientId),
          like(appointments.notes, tag),
        ))
        .limit(1);
      owned = !!aptMatch;
    }
    if (!owned) {
      auditSuspiciousAccess(req, "nfse", ref, "OWNERSHIP_FAILED");
      return res.status(404).json({ error: "Recurso não encontrado" });
    }
    const clinicRows = await db.select().from(clinics).where(eq(clinics.id, p.clinicId)).limit(1);
    const clinic = clinicRows[0];
    if (!clinic?.focusNfeToken) return res.status(400).json({ error: "Emissão de NFS-e não configurada" });

    const emission = await storage.getNfseEmissionByRef(ref);
    const ambiente = emission?.ambiente || clinic.nfseAmbiente || "homologacao";
    const result = await fetchNfseStatus(ambiente, clinic.focusNfeToken, ref);

    if (emission && result.ok) {
      await storage.updateNfseEmissionByRef(ref, {
        status: result.status,
        numero: result.numero ?? emission.numero ?? undefined,
        codigoVerificacao: result.codigoVerificacao ?? emission.codigoVerificacao ?? undefined,
        urlPdf: result.urlPdf ?? emission.urlPdf ?? undefined,
        urlXml: result.urlXml ?? emission.urlXml ?? undefined,
        errorMessage: result.status === "erro_autorizacao" ? (result.errorMessage || null) : null,
      });
    }

    res.json({
      ref,
      status: result.status,
      numero: result.numero,
      codigo_verificacao: result.codigoVerificacao,
      url_pdf: result.urlPdf,
      url_xml: result.urlXml,
      error: result.status === "erro_autorizacao" ? result.errorMessage : undefined,
    });
  });
}

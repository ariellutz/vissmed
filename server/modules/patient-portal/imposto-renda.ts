import type { Express, Response } from "express";
import { and, eq, asc } from "drizzle-orm";
// @ts-ignore - pdfkit has no types
import PDFDocument from "pdfkit";
import { db } from "../../db/drizzle";
import { appointments, clinics, clients, cashRegisterTransactions } from "@shared/schema";
import { inArray } from "drizzle-orm";

/**
 * Valida e parseia o parâmetro :year. Exige exatamente 4 dígitos (ex: "2024abc"
 * é rejeitado mesmo que parseInt aceite) e range razoável.
 */
function parseYearParam(raw: string): number | null {
  if (!/^\d{4}$/.test(raw)) return null;
  const y = parseInt(raw, 10);
  if (!Number.isFinite(y) || y < 2000 || y > 2100) return null;
  return y;
}

/**
 * Neutraliza injeção de fórmula CSV (CWE-1236): células que começam com
 * = + - @ \t \r podem ser interpretadas como fórmula pelo Excel/Sheets.
 * Prefixamos uma aspa simples (apóstrofo) pra forçar interpretação como texto.
 */
function csvSafe(s: any): string {
  const v = String(s ?? "");
  if (/^[=+\-@\t\r]/.test(v)) return "'" + v;
  return v;
}
import { audit } from "../../audit";
import { requirePatientAuth } from "../../middleware/require-patient-auth";

const NFSE_TAG_RE = /\[NFSe ref=([^\]]+)\]/;

/**
 * Imposto de Renda — informe anual de pagamentos do paciente.
 * Gera PDF (Informe de Rendimentos / Recibo Anual) e CSV (Carnê-Leão).
 *
 * Fontes de dados: appointments com paymentStatus='paid' do paciente, opcionalmente
 * complementadas pela transação de caixa correspondente (pra obter forma de
 * pagamento exata e data de pagamento). Não emite NFS-e novas — só consolida.
 */

type PaymentRow = {
  id: string;
  date: string;
  time: string | null;
  doctor: string | null;
  specialty: string | null;
  type: string | null;
  amount: number;
  method: string | null;
  nfseRef: string | null;
};

async function listPaymentsForYear(
  clinicId: string,
  clientId: string,
  year: number,
): Promise<{ rows: PaymentRow[]; total: number }> {
  const startStr = `${year}-01-01`;
  const endStr = `${year}-12-31`;

  const paid = await db
    .select()
    .from(appointments)
    .where(
      and(
        eq(appointments.clinicId, clinicId),
        eq(appointments.clientId, clientId),
        eq(appointments.paymentStatus, "paid"),
      ),
    )
    .orderBy(asc(appointments.date), asc(appointments.time), asc(appointments.id));

  const inYear = paid.filter((a) => a.date >= startStr && a.date <= endStr);
  const apptIds = inYear.map((a) => a.id);

  const txs = apptIds.length
    ? await db
        .select()
        .from(cashRegisterTransactions)
        .where(
          and(
            eq(cashRegisterTransactions.clinicId, clinicId),
            inArray(cashRegisterTransactions.appointmentId, apptIds),
            eq(cashRegisterTransactions.type, "entry"),
          ),
        )
    : [];
  const txByAppt = new Map<string, any>();
  for (const t of txs) if (t.appointmentId) txByAppt.set(t.appointmentId, t);

  const rows: PaymentRow[] = inYear.map((a) => {
    const t = txByAppt.get(a.id);
    const amt = parseFloat(String(t?.amount ?? a.paymentAmount ?? "0")) || 0;
    const nfseRef =
      NFSE_TAG_RE.exec(t?.description || "")?.[1] ||
      NFSE_TAG_RE.exec(a.notes || "")?.[1] ||
      null;
    return {
      id: a.id,
      date: a.date,
      time: a.time,
      doctor: a.doctor,
      specialty: a.specialty || a.type,
      type: a.type,
      amount: amt,
      method: t?.paymentMethod ?? a.paymentMethod ?? null,
      nfseRef,
    };
  });

  // Ordenação determinística com desempate por id pra garantir saída idêntica
  // entre chamadas mesmo quando há pagamentos no mesmo dia/horário.
  rows.sort((x, y) =>
    x.date.localeCompare(y.date)
    || (x.time || "").localeCompare(y.time || "")
    || x.id.localeCompare(y.id),
  );
  const total = rows.reduce((acc, r) => acc + r.amount, 0);
  return { rows, total };
}

function brl(n: number): string {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function fmtCpfCnpj(raw: string | null | undefined): string {
  const d = String(raw || "").replace(/\D/g, "");
  if (d.length === 11) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
  if (d.length === 14) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;
  return raw || "";
}

function fmtDateBr(iso: string): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

const METHOD_LABEL: Record<string, string> = {
  dinheiro: "Dinheiro",
  debito: "Débito",
  credito: "Crédito",
  pix: "PIX",
  boleto: "Boleto",
  convenio: "Convênio",
  online: "Online (cartão/PIX)",
};

function methodLabel(m: string | null): string {
  if (!m) return "—";
  return METHOD_LABEL[m] || m;
}

async function renderInformePdf(
  res: Response,
  opts: {
    clinic: any;
    client: any;
    year: number;
    rows: PaymentRow[];
    total: number;
  },
) {
  const { clinic, client, year, rows, total } = opts;
  const doc = new PDFDocument({ size: "A4", margin: 50 });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="informe-rendimentos-${year}.pdf"`,
  );
  doc.pipe(res);

  // Título
  doc.font("Helvetica-Bold").fontSize(16).text("Informe de Rendimentos / Recibo Anual de Pagamentos", { align: "center" });
  doc.moveDown(0.3);
  doc.font("Helvetica").fontSize(11).text(`Ano-calendário: ${year}`, { align: "center" });
  doc.moveDown(1);

  // Prestador (clínica)
  doc.font("Helvetica-Bold").fontSize(11).text("Prestador dos serviços");
  doc.moveDown(0.2);
  doc.font("Helvetica").fontSize(10);
  doc.text(clinic.name || "");
  if (clinic.cnpj) doc.text(`CNPJ: ${fmtCpfCnpj(clinic.cnpj)}`);
  const addr = [clinic.address, clinic.addressNumber].filter(Boolean).join(", ");
  const city = [clinic.city, clinic.state].filter(Boolean).join(" - ");
  const fullAddr = [addr, clinic.cep, city].filter(Boolean).join(" • ");
  if (fullAddr) doc.text(fullAddr);
  if (clinic.phone) doc.text(`Telefone: ${clinic.phone}`);
  if (clinic.email) doc.text(`E-mail: ${clinic.email}`);
  doc.moveDown(0.8);

  // Tomador (paciente)
  doc.font("Helvetica-Bold").fontSize(11).text("Tomador dos serviços (paciente)");
  doc.moveDown(0.2);
  doc.font("Helvetica").fontSize(10);
  doc.text(client.fullName || "");
  if (client.cpf) doc.text(`CPF: ${fmtCpfCnpj(client.cpf)}`);
  doc.moveDown(1);

  // Declaração
  doc.font("Helvetica").fontSize(10).text(
    `Declaramos, para fins de comprovação junto à Receita Federal do Brasil (despesas médicas dedutíveis no Imposto de Renda Pessoa Física), que o paciente acima realizou os pagamentos abaixo relacionados, referentes a serviços médicos prestados no ano-calendário ${year}.`,
    { align: "justify" },
  );
  doc.moveDown(1);

  // Tabela
  const tableTop = doc.y;
  const colX = { date: 50, desc: 115, method: 340, nfse: 425, value: 495 };
  doc.font("Helvetica-Bold").fontSize(9);
  doc.text("Data", colX.date, tableTop);
  doc.text("Descrição", colX.desc, tableTop);
  doc.text("Pagamento", colX.method, tableTop);
  doc.text("NFS-e", colX.nfse, tableTop);
  doc.text("Valor (R$)", colX.value, tableTop, { width: 55, align: "right" });
  doc.moveTo(50, tableTop + 14).lineTo(550, tableTop + 14).stroke();

  let y = tableTop + 20;
  doc.font("Helvetica").fontSize(9);
  for (const r of rows) {
    if (y > 770) {
      doc.addPage();
      y = 50;
    }
    const descLines = `${r.specialty || r.type || "Consulta"}${r.doctor ? " — " + r.doctor : ""}`;
    doc.text(fmtDateBr(r.date), colX.date, y, { width: 60 });
    doc.text(descLines, colX.desc, y, { width: 215, ellipsis: true });
    doc.text(methodLabel(r.method), colX.method, y, { width: 80, ellipsis: true });
    doc.text(r.nfseRef ? r.nfseRef.slice(-12) : "—", colX.nfse, y, { width: 65, ellipsis: true });
    doc.text(
      r.amount.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      colX.value,
      y,
      { width: 55, align: "right" },
    );
    y += 16;
  }

  // Total
  doc.moveTo(50, y).lineTo(550, y).stroke();
  y += 6;
  doc.font("Helvetica-Bold").fontSize(10);
  doc.text("Total pago no ano:", colX.method, y);
  doc.text(brl(total), colX.value - 30, y, { width: 85, align: "right" });
  y += 30;

  if (y > 720) {
    doc.addPage();
    y = 50;
  }

  // Rodapé
  doc.font("Helvetica").fontSize(8).fillColor("#555").text(
    `Documento emitido eletronicamente em ${new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} pelo portal do paciente. Para fins fiscais, conserve junto à sua declaração de IRPF.`,
    50,
    y,
    { width: 500, align: "justify" },
  );

  doc.end();
}

export function registerPatientPortalImpostoRendaRoutes(app: Express) {
  // GET /api/patient-portal/imposto-renda/years
  // Retorna os anos em que o paciente teve pagamentos confirmados na clínica.
  app.get("/api/patient-portal/imposto-renda/years", requirePatientAuth, async (req, res) => {
    try {
      const p = req.session.patient!;
      const paid = await db
        .select({ date: appointments.date })
        .from(appointments)
        .where(
          and(
            eq(appointments.clinicId, p.clinicId),
            eq(appointments.clientId, p.clientId),
            eq(appointments.paymentStatus, "paid"),
          ),
        );
      const years = Array.from(new Set(paid.map((a) => a.date.slice(0, 4)))).sort().reverse();
      res.json({ years });
    } catch (e: any) {
      console.error("[patient-portal] IR years error:", e);
      res.status(500).json({ error: "Erro ao listar anos" });
    }
  });

  // GET /api/patient-portal/imposto-renda/:year/summary
  // Retorna JSON com os pagamentos do ano (pra preview na UI antes do download).
  app.get("/api/patient-portal/imposto-renda/:year/summary", requirePatientAuth, async (req, res) => {
    try {
      const p = req.session.patient!;
      const year = parseYearParam(req.params.year);
      if (year === null) {
        return res.status(400).json({ error: "Ano inválido" });
      }
      const { rows, total } = await listPaymentsForYear(p.clinicId, p.clientId, year);
      res.json({ year, count: rows.length, total, rows });
    } catch (e: any) {
      console.error("[patient-portal] IR summary error:", e);
      res.status(500).json({ error: "Erro ao gerar resumo" });
    }
  });

  // GET /api/patient-portal/imposto-renda/:year/informe.pdf
  app.get("/api/patient-portal/imposto-renda/:year/informe.pdf", requirePatientAuth, async (req, res) => {
    try {
      const p = req.session.patient!;
      const year = parseYearParam(req.params.year);
      if (year === null) {
        return res.status(400).json({ error: "Ano inválido" });
      }

      const clinicRows = await db.select().from(clinics).where(eq(clinics.id, p.clinicId)).limit(1);
      const clinic = clinicRows[0];
      if (!clinic) return res.status(404).json({ error: "Clínica não encontrada" });
      if (!clinic.cnpj) {
        return res.status(400).json({
          error: "A clínica ainda não cadastrou o CNPJ. O informe de rendimentos só pode ser emitido com CNPJ. Procure a clínica.",
        });
      }

      const cliRows = await db.select().from(clients).where(eq(clients.id, p.clientId)).limit(1);
      const client = cliRows[0];
      if (!client) return res.status(404).json({ error: "Paciente não encontrado" });
      if (!client.cpf) {
        return res.status(400).json({
          error: "O seu CPF não está cadastrado. Atualize-o no menu 'Perfil' antes de baixar o informe.",
        });
      }

      const { rows, total } = await listPaymentsForYear(p.clinicId, p.clientId, year);
      if (rows.length === 0) {
        return res.status(404).json({ error: `Nenhum pagamento encontrado em ${year}.` });
      }

      audit(req, "VIEW" as any, "appointments" as any, null, {
        clinicId: p.clinicId,
        userId: p.clientId,
        userName: p.name,
        userRole: "patient",
        metadata: { action: "ir_informe_pdf", year, count: rows.length, total },
      });

      await renderInformePdf(res, { clinic, client, year, rows, total });
    } catch (e: any) {
      console.error("[patient-portal] IR pdf error:", e);
      if (!res.headersSent) {
        res.status(500).json({ error: "Erro ao gerar PDF do informe" });
      } else {
        try { res.end(); } catch {}
      }
    }
  });

  // GET /api/patient-portal/imposto-renda/:year/carne-leao.csv
  // CSV simples pra colar no programa do IRPF (Pagamentos efetuados).
  app.get("/api/patient-portal/imposto-renda/:year/carne-leao.csv", requirePatientAuth, async (req, res) => {
    try {
      const p = req.session.patient!;
      const year = parseYearParam(req.params.year);
      if (year === null) {
        return res.status(400).json({ error: "Ano inválido" });
      }
      const clinicRows = await db.select().from(clinics).where(eq(clinics.id, p.clinicId)).limit(1);
      const clinic = clinicRows[0];
      if (!clinic) return res.status(404).json({ error: "Clínica não encontrada" });

      const { rows, total } = await listPaymentsForYear(p.clinicId, p.clientId, year);
      if (rows.length === 0) {
        return res.status(404).json({ error: `Nenhum pagamento encontrado em ${year}.` });
      }

      audit(req, "VIEW" as any, "appointments" as any, null, {
        clinicId: p.clinicId,
        userId: p.clientId,
        userName: p.name,
        userRole: "patient",
        metadata: { action: "ir_carne_leao_csv", year, count: rows.length, total },
      });

      const header = [
        "Data",
        "CNPJ Prestador",
        "Razao Social",
        "Descricao",
        "Forma Pagamento",
        "NFS-e",
        "Valor (R$)",
      ];
      // Escape CSV (RFC 4180) + neutralização de injeção de fórmula via csvSafe.
      const escape = (s: any) => `"${csvSafe(s).replace(/"/g, '""')}"`;
      const lines = [header.map(escape).join(";")];
      for (const r of rows) {
        const desc = `${r.specialty || r.type || "Consulta"}${r.doctor ? " - " + r.doctor : ""}`;
        lines.push(
          [
            fmtDateBr(r.date),
            fmtCpfCnpj(clinic.cnpj),
            clinic.name || "",
            desc,
            methodLabel(r.method),
            r.nfseRef || "",
            r.amount.toFixed(2).replace(".", ","),
          ].map(escape).join(";"),
        );
      }
      lines.push("");
      lines.push(escape("Total") + ";;;;;;" + escape(total.toFixed(2).replace(".", ",")));

      // BOM pra Excel ler acentos em UTF-8.
      const body = "\uFEFF" + lines.join("\r\n");
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="carne-leao-${year}.csv"`,
      );
      res.send(body);
    } catch (e: any) {
      console.error("[patient-portal] IR csv error:", e);
      res.status(500).json({ error: "Erro ao gerar CSV" });
    }
  });
}

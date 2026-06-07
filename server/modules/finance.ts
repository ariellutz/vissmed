import type { Express } from "express";
import { storage } from "../storage";
import { emitUpdate } from "../index";
import { insertPaymentMethodFeesSchema, insertMedicationSchema } from "@shared/schema";
import { RESOURCE_NOT_FOUND, requireAdmin } from "./shared";
import { z } from "zod";
import { aiLimiter } from "../middleware/rate-limiter";
import { GoogleGenAI } from "@google/genai";
import { audit, auditSuspiciousAccess } from "../audit";
import { getRedisClient } from "../redis";
import { focusNfeBaseUrl, focusNfeHost, buildTomadorEndereco, fetchNfseStatus, parsePkcs12Certificate, certStatusFromExpiry } from "./nfse-shared";
import { createHash } from "crypto";
import multer from "multer";

const nfseCertUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024 }, // certificados A1 são pequenos (< 1MB)
});

export async function syncCashRegisterWithAppointments(session: any, clinicId: string) {
  try {
    const existingTransactions = await storage.getCashTransactions(session.id);

    const today = new Date().toISOString().split('T')[0];
    const appointments = await storage.getAppointments(clinicId, undefined, undefined, undefined, undefined, today, today);
    
    const PAYMENT_LABELS: Record<string, string> = {
      dinheiro: 'Dinheiro', credito: 'Cartão Crédito', debito: 'Cartão Débito', pix: 'PIX',
      credito_paciente: 'Crédito Paciente', cortesia: 'Cortesia',
      pix_online: 'PIX Online', credito_online: 'Crédito Online', debito_online: 'Débito Online',
    };

    let synced = 0;

    const existingByAptAndCategory = new Set(
      existingTransactions.filter(t => t.appointmentId).map(t => `${t.appointmentId}:${t.category}`)
    );

    for (const apt of appointments) {
      const paymentAmount = parseFloat(String(apt.paymentAmount || '0'));
      if (paymentAmount <= 0) continue;

      const methodLabel = PAYMENT_LABELS[apt.paymentMethod || ''] || apt.paymentMethod || '';
      const isPaidWithCredit = (apt.paymentMethod === 'credito_paciente' || apt.paymentMethod === 'credito');
      const notesCreditFull = (apt.notes || '').includes('[Crédito] Consulta coberta integralmente');
      if (isPaidWithCredit || notesCreditFull) continue;

      const isCancelled = apt.status === 'cancelled';
      const isRefunded = apt.paymentStatus === 'refunded';

      if (apt.paymentStatus === 'paid' || isRefunded) {
        if (!existingByAptAndCategory.has(`${apt.id}:pagamento_consulta`)) {
          await storage.createCashTransaction({
            clinicId,
            sessionId: session.id,
            type: 'entry',
            amount: String(paymentAmount),
            description: `${apt.patientName} - ${apt.doctor} (${methodLabel})`,
            category: 'pagamento_consulta',
            createdBy: 'Sistema (sync)',
            paymentMethod: apt.paymentMethod,
            appointmentId: apt.id,
          });
          synced++;
        }
      }

      if (isCancelled && apt.paymentStatus === 'paid' && apt.clientId) {
        if (!existingByAptAndCategory.has(`${apt.id}:credito_paciente`)) {
          await storage.createCashTransaction({
            clinicId,
            sessionId: session.id,
            type: 'withdrawal',
            amount: String(paymentAmount),
            description: `Crédito gerado (cancelamento) - ${apt.patientName} - ${apt.doctor}`,
            category: 'credito_paciente',
            createdBy: 'Sistema (sync)',
            appointmentId: apt.id,
          });
          synced++;
        }
      }

      if (isRefunded) {
        if (!existingByAptAndCategory.has(`${apt.id}:estorno`)) {
          await storage.createCashTransaction({
            clinicId,
            sessionId: session.id,
            type: 'withdrawal',
            amount: String(paymentAmount),
            description: `Estorno - ${apt.patientName} - ${apt.doctor} (${methodLabel})`,
            category: 'estorno',
            createdBy: 'Sistema (sync)',
            appointmentId: apt.id,
          });
          synced++;
        }
      }
    }

    if (synced > 0) {
      console.log(`[CashRegister] Synced ${synced} appointment transactions for session ${session.id}`);
    }
    return synced;
  } catch (err) {
    console.error('[CashRegister] Sync error:', err);
    return 0;
  }
}

const cashSyncTimestampsFallback = new Map<string, number>();

async function getCashSyncTimestamp(sessionId: string): Promise<number> {
  const redis = getRedisClient();
  if (redis) {
    try {
      const val = await redis.get(`cash:sync:${sessionId}`);
      return val ? parseInt(val, 10) : 0;
    } catch {
      return cashSyncTimestampsFallback.get(sessionId) || 0;
    }
  }
  return cashSyncTimestampsFallback.get(sessionId) || 0;
}

async function setCashSyncTimestamp(sessionId: string, now: number): Promise<void> {
  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.set(`cash:sync:${sessionId}`, now.toString(), "EX", 60);
      return;
    } catch {}
  }
  cashSyncTimestampsFallback.set(sessionId, now);
}

export function registerFinanceRoutes(app: Express) {
  // GET /api/finance/summary - Get financial summary for date range
  app.get("/api/finance/summary", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate e endDate são obrigatórios" });
      }
      const summary = await storage.getFinancialSummary(clinicId, startDate as string, endDate as string);
      res.json(summary);
    } catch (error) {
      console.error("Error fetching financial summary:", error);
      res.status(500).json({ error: "Erro ao buscar resumo financeiro" });
    }
  });

  // GET /api/finance/by-doctor - Get revenue breakdown by doctor
  app.get("/api/finance/by-doctor", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate e endDate são obrigatórios" });
      }
      const revenueByDoctor = await storage.getRevenueByDoctor(clinicId, startDate as string, endDate as string);
      res.json(revenueByDoctor);
    } catch (error) {
      console.error("Error fetching revenue by doctor:", error);
      res.status(500).json({ error: "Erro ao buscar receita por médico" });
    }
  });

  // GET /api/finance/by-convenio - Get revenue breakdown by convenio
  app.get("/api/finance/by-convenio", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate e endDate são obrigatórios" });
      }
      const revenueByConvenio = await storage.getRevenueByConvenio(clinicId, startDate as string, endDate as string);
      res.json(revenueByConvenio);
    } catch (error) {
      console.error("Error fetching revenue by convenio:", error);
      res.status(500).json({ error: "Erro ao buscar receita por convênio" });
    }
  });

  // GET /api/finance/by-payment-type - Get revenue breakdown by payment type
  app.get("/api/finance/by-payment-type", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate e endDate são obrigatórios" });
      }
      const revenueByPaymentType = await storage.getRevenueByPaymentType(clinicId, startDate as string, endDate as string);
      res.json(revenueByPaymentType);
    } catch (error) {
      console.error("Error fetching revenue by payment type:", error);
      res.status(500).json({ error: "Erro ao buscar receita por tipo de pagamento" });
    }
  });

  // GET /api/finance/by-payment-method - Get revenue breakdown by payment method
  app.get("/api/finance/by-payment-method", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate e endDate são obrigatórios" });
      }
      const revenueByPaymentMethod = await storage.getRevenueByPaymentMethod(clinicId, startDate as string, endDate as string);
      res.json(revenueByPaymentMethod);
    } catch (error) {
      console.error("Error fetching revenue by payment method:", error);
      res.status(500).json({ error: "Erro ao buscar receita por forma de pagamento" });
    }
  });

  // GET /api/finance/cash-drawer - Get cash drawer summary
  app.get("/api/finance/cash-drawer", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate e endDate são obrigatórios" });
      }
      const cashDrawerSummary = await storage.getCashDrawerSummary(clinicId, startDate as string, endDate as string);
      res.json(cashDrawerSummary);
    } catch (error) {
      console.error("Error fetching cash drawer summary:", error);
      res.status(500).json({ error: "Erro ao buscar resumo do caixa" });
    }
  });

  // ==================== Cash Register (Fluxo de Caixa) ====================

  app.get("/api/cash-register/current", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const session = await storage.getOpenCashSession(clinicId);
      if (!session) return res.json(null);
      const transactions = await storage.getCashTransactions(session.id);
      res.json({ ...session, transactions });
    } catch (error) {
      console.error("Error fetching current cash session:", error);
      res.status(500).json({ error: "Erro ao buscar sessão do caixa" });
    }
  });

  app.get("/api/cash-register/sessions", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) return res.status(400).json({ error: "startDate e endDate são obrigatórios" });
      const sessions = await storage.getCashSessions(clinicId, startDate as string, endDate as string);
      res.json(sessions);
    } catch (error) {
      console.error("Error fetching cash sessions:", error);
      res.status(500).json({ error: "Erro ao buscar sessões do caixa" });
    }
  });

  app.get("/api/cash-register/sessions/:id", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const session = await storage.getCashSession(req.params.id, clinicId);
      if (!session) {
        if (clinicId) auditSuspiciousAccess(req, "cash_register_sessions", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      const transactions = await storage.getCashTransactions(session.id);
      res.json({ ...session, transactions });
    } catch (error) {
      console.error("Error fetching cash session:", error);
      res.status(500).json({ error: "Erro ao buscar sessão" });
    }
  });

  app.post("/api/cash-register/open", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      if (!clinicId) return res.status(400).json({ error: "Usuário sem clínica associada." });
      const existing = await storage.getOpenCashSession(clinicId);
      if (existing) return res.status(400).json({ error: "Já existe um caixa aberto. Feche o caixa atual antes de abrir outro." });
      const { openingBalance, notes } = req.body;
      const userName = req.session.user?.name || req.session.user?.username || 'Sistema';
      const session = await storage.createCashSession({
        clinicId,
        openedBy: userName,
        openingBalance: String(openingBalance || 0),
        status: 'open',
        notes: notes || null,
      });
      audit(req, "CREATE", "cash_register_sessions", session.id, { newData: session as any });
      if (parseFloat(String(openingBalance)) > 0) {
        await storage.createCashTransaction({
          clinicId,
          sessionId: session.id,
          type: 'entry',
          amount: String(openingBalance),
          description: 'Troco inicial / Fundo de caixa',
          category: 'abertura',
          createdBy: userName,
        });
      }
      const transactions = await storage.getCashTransactions(session.id);
      res.json({ ...session, transactions });
    } catch (error) {
      console.error("Error opening cash register:", error);
      res.status(500).json({ error: "Erro ao abrir caixa" });
    }
  });

  app.post("/api/cash-register/close", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const session = await storage.getOpenCashSession(clinicId);
      if (!session) return res.status(400).json({ error: "Nenhum caixa aberto para fechar." });
      const { closingBalance, notes } = req.body;
      const transactions = await storage.getCashTransactions(session.id);
      const openingBal = parseFloat(String(session.openingBalance)) || 0;
      let expectedBalance = openingBal;
      for (const tx of transactions) {
        const amt = parseFloat(String(tx.amount)) || 0;
        if (tx.type === 'entry') expectedBalance += amt;
        else if (tx.type === 'withdrawal') expectedBalance -= amt;
      }
      const closingBal = parseFloat(String(closingBalance)) || 0;
      const difference = closingBal - expectedBalance;
      const userName = req.session.user?.name || req.session.user?.username || 'Sistema';
      const closed = await storage.closeCashSession(session.id, {
        closedBy: userName,
        closingBalance: String(closingBal),
        expectedBalance: String(expectedBalance),
        difference: String(difference),
        notes: notes || undefined,
      }, clinicId);
      audit(req, "UPDATE", "cash_register_sessions", session.id, {
        oldData: { status: "open" },
        newData: { status: "closed", closingBalance: closingBal, expectedBalance, difference },
      });
      res.json({ ...closed, transactions });
    } catch (error) {
      console.error("Error closing cash register:", error);
      res.status(500).json({ error: "Erro ao fechar caixa" });
    }
  });

  app.post("/api/cash-register/transaction", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      if (!clinicId) return res.status(400).json({ error: "Usuário sem clínica associada." });
      const session = await storage.getOpenCashSession(clinicId);
      if (!session) return res.status(400).json({ error: "Nenhum caixa aberto. Abra o caixa antes de registrar movimentações." });
      const { type, amount, description, category, paymentMethod } = req.body;
      if (!type || !amount || !category) return res.status(400).json({ error: "type, amount e category são obrigatórios" });
      const userName = req.session.user?.name || req.session.user?.username || 'Sistema';
      const transaction = await storage.createCashTransaction({
        clinicId,
        sessionId: session.id,
        type,
        amount: String(amount),
        description: description || null,
        category,
        createdBy: userName,
        paymentMethod: paymentMethod || null,
      });
      audit(req, "CREATE", "cash_register_transactions", transaction.id, { newData: transaction as any });
      res.json(transaction);
    } catch (error) {
      console.error("Error creating cash transaction:", error);
      res.status(500).json({ error: "Erro ao registrar movimentação" });
    }
  });

  app.delete("/api/cash-register/transaction/:id", requireAdmin, async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      await storage.deleteCashTransaction(req.params.id, clinicId);
      audit(req, "DELETE", "cash_register_transactions", req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting cash transaction:", error);
      res.status(500).json({ error: "Erro ao excluir movimentação" });
    }
  });

  // ==================== FOCUS NFE INTEGRATION ====================

  app.post("/api/nfse/emit", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      if (!clinicId) return res.status(401).json({ error: "Não autorizado" });

      const {
        transactionId,
        cpf_cnpj_tomador,
        razao_social_tomador,
        email_tomador,
        discriminacao,
        valor_servicos,
        codigo_servico_municipal,
        aliquota_iss,
      } = req.body;

      if (!cpf_cnpj_tomador || !razao_social_tomador || !valor_servicos || !discriminacao) {
        return res.status(400).json({ error: "Campos obrigatórios: CPF/CNPJ, Nome, Valor e Descrição do serviço" });
      }

      const clinic = await storage.getClinic(clinicId);
      if (!clinic) return res.status(404).json({ error: "Clínica não encontrada" });

      if (!clinic.cnpj) {
        return res.status(400).json({ error: "CNPJ da clínica não cadastrado. Configure nas Configurações da clínica." });
      }

      const clinicNfeToken = clinic.focusNfeToken;
      if (!clinicNfeToken) {
        return res.status(400).json({ error: "Token Focus NFe não configurado para esta clínica. Solicite ao administrador master." });
      }

      const ambiente = clinic.nfseAmbiente === "producao" ? "producao" : "homologacao";
      // Defesa em profundidade: produção exige certificado A1 válido e não expirado.
      if (ambiente === "producao") {
        const certOk = !!clinic.nfseCertData && certStatusFromExpiry(clinic.nfseCertExpiresAt) === "valido";
        if (!certOk) {
          return res.status(400).json({ error: "Certificado digital A1 ausente ou expirado. Envie um certificado válido nas configurações da clínica para emitir em produção." });
        }
      }
      const cpfDigits = cpf_cnpj_tomador.replace(/\D/g, '');
      // Idempotência: emissão por transação usa ref determinístico (clinicId+txId);
      // emissão manual deriva o ref de um hash estável (clínica+cpf+valor+descrição+dia),
      // evitando duplicidade fiscal em retries/duplo-clique (Focus dedupe por referência).
      let ref: string;
      if (transactionId) {
        ref = `nfse-${clinicId.slice(0, 8)}-${transactionId.slice(0, 8)}`;
      } else {
        const today = new Date().toISOString().slice(0, 10);
        const valorKey = parseFloat(valor_servicos).toFixed(2);
        const hash = createHash("sha256")
          .update(`${clinicId}|${cpfDigits}|${valorKey}|${discriminacao}|${today}`)
          .digest("hex")
          .slice(0, 16);
        ref = `nfse-${clinicId.slice(0, 8)}-${hash}`;
      }

      // Alíquota e código de serviço: form sobrepõe; senão usa o default da clínica.
      const aliquota = parseFloat(aliquota_iss) || parseFloat(clinic.nfseAliquotaIss || '5') || 5;
      const itemListaServico = (codigo_servico_municipal || clinic.nfseItemListaServico || '0801').trim();

      // Endereço do tomador: tenta localizar o paciente pelo CPF na clínica.
      let tomadorEndereco: Record<string, string> | undefined;
      try {
        const client = await storage.getClientByCpf(cpfDigits, clinicId);
        if (client) tomadorEndereco = buildTomadorEndereco(client);
      } catch (e) {
        console.warn("NFS-e: falha ao buscar endereço do tomador por CPF:", e);
      }

      const payload: any = {
        data_emissao: new Date().toISOString(),
        prestador: {
          cnpj: clinic.cnpj.replace(/\D/g, ''),
          inscricao_municipal: clinic.inscricaoMunicipal || "",
          codigo_municipio: clinic.codigoMunicipio || "",
        },
        tomador: {
          cpf_cnpj: cpfDigits,
          razao_social: razao_social_tomador,
          email: email_tomador || undefined,
          ...(tomadorEndereco ? { endereco: tomadorEndereco } : {}),
        },
        servico: {
          aliquota,
          discriminacao: discriminacao,
          iss_retido: false,
          item_lista_servico: itemListaServico,
          ...(clinic.nfseCodigoTributarioMunicipio
            ? { codigo_tributario_municipio: clinic.nfseCodigoTributarioMunicipio }
            : {}),
          valor_servicos: parseFloat(valor_servicos).toFixed(2),
        },
      };

      const authToken = Buffer.from(`${clinicNfeToken}:`).toString('base64');

      const response = await fetch(`${focusNfeBaseUrl(ambiente)}/nfse?ref=${ref}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Basic ${authToken}`,
        },
        body: JSON.stringify(payload),
      });

      const responseText = await response.text();
      let result: any;
      try {
        result = JSON.parse(responseText);
      } catch {
        console.error("Focus NFe non-JSON response:", responseText);
        return res.status(response.status).json({ 
          error: `Erro na API Focus NFe (${response.status}): ${responseText.substring(0, 200)}`,
        });
      }

      if (!response.ok) {
        console.error("Focus NFe error:", result);
        return res.status(response.status).json({ 
          error: result.mensagem || result.message || "Erro ao emitir NFS-e",
          details: result
        });
      }

      // Persiste o registro para reconciliação assíncrona de status + PDF/XML.
      try {
        await storage.upsertNfseEmission({
          clinicId,
          ref,
          ambiente,
          source: transactionId ? 'transaction' : 'manual',
          sourceId: transactionId || null,
          status: result.status || 'processando_autorizacao',
          valorServicos: parseFloat(valor_servicos).toFixed(2),
          tomadorNome: razao_social_tomador,
          tomadorCpfCnpj: cpfDigits,
          discriminacao,
          origin: 'admin',
        });
      } catch (e) {
        console.error("NFS-e: falha ao persistir emissão (ref " + ref + "):", e);
      }

      audit(req, "CREATE", "nfse_emissions", ref, { newData: { ref, ambiente, valor: valor_servicos } });

      res.json({ 
        success: true, 
        ref, 
        status: result.status || 'processando_autorizacao',
        data: result 
      });

    } catch (error: any) {
      console.error("Error emitting NFS-e:", error);
      res.status(500).json({ error: "Erro ao emitir NFS-e: " + (error.message || "erro desconhecido") });
    }
  });

  app.get("/api/nfse/status/:ref", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      if (!clinicId) return res.status(401).json({ error: "Não autorizado" });

      const clinic = await storage.getClinic(clinicId);
      const nfeToken = clinic?.focusNfeToken;
      if (!nfeToken) {
        return res.status(400).json({ error: "Token Focus NFe não configurado para esta clínica." });
      }

      const emission = await storage.getNfseEmissionByRef(req.params.ref);
      // Multi-tenant: a emissão precisa existir localmente E pertencer à clínica
      // do usuário antes de consultar a Focus (evita enumeração entre tenants).
      if (!emission || emission.clinicId !== clinicId) {
        return res.status(404).json({ error: RESOURCE_NOT_FOUND });
      }

      const ambiente = emission?.ambiente || clinic?.nfseAmbiente || 'homologacao';
      const result = await fetchNfseStatus(ambiente, nfeToken, req.params.ref);

      // Atualiza o registro local quando o status mudar.
      if (emission && result.ok) {
        await storage.updateNfseEmissionByRef(req.params.ref, {
          status: result.status,
          numero: result.numero ?? emission.numero ?? undefined,
          codigoVerificacao: result.codigoVerificacao ?? emission.codigoVerificacao ?? undefined,
          urlPdf: result.urlPdf ?? emission.urlPdf ?? undefined,
          urlXml: result.urlXml ?? emission.urlXml ?? undefined,
          errorMessage: result.status === 'erro_autorizacao' ? (result.errorMessage || null) : null,
        });
      }

      res.json({
        ref: req.params.ref,
        status: result.status,
        numero: result.numero,
        codigo_verificacao: result.codigoVerificacao,
        url_pdf: result.urlPdf,
        url_xml: result.urlXml,
        error: result.status === 'erro_autorizacao' ? result.errorMessage : undefined,
        data: result.raw,
      });

    } catch (error: any) {
      console.error("Error checking NFS-e status:", error);
      res.status(500).json({ error: "Erro ao consultar NFS-e" });
    }
  });

  // GET /api/nfse/list - lista emissões da clínica
  app.get("/api/nfse/list", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      if (!clinicId) return res.status(401).json({ error: "Não autorizado" });
      const emissions = await storage.getNfseEmissionsByClinic(clinicId);
      res.json(emissions);
    } catch (error) {
      console.error("Error listing NFS-e:", error);
      res.status(500).json({ error: "Erro ao listar NFS-e" });
    }
  });

  // GET /api/nfse/pdf/:ref - redireciona para o PDF (DANFSE) da nota autorizada
  app.get("/api/nfse/pdf/:ref", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      if (!clinicId) return res.status(401).json({ error: "Não autorizado" });
      const emission = await storage.getNfseEmissionByRef(req.params.ref);
      if (!emission || emission.clinicId !== clinicId) {
        return res.status(404).json({ error: RESOURCE_NOT_FOUND });
      }
      let url = emission.urlPdf;
      if (!url) {
        // Tenta atualizar buscando na Focus NFe.
        const clinic = await storage.getClinic(clinicId);
        if (clinic?.focusNfeToken) {
          const result = await fetchNfseStatus(emission.ambiente, clinic.focusNfeToken, req.params.ref);
          if (result.urlPdf) {
            url = result.urlPdf;
            await storage.updateNfseEmissionByRef(req.params.ref, { status: result.status, urlPdf: result.urlPdf, urlXml: result.urlXml ?? undefined, numero: result.numero ?? undefined, codigoVerificacao: result.codigoVerificacao ?? undefined });
          }
        }
      }
      if (!url) return res.status(404).json({ error: "PDF ainda não disponível. A nota pode estar em processamento." });
      audit(req, "VIEW", "nfse_emissions", req.params.ref);
      res.redirect(url);
    } catch (error) {
      console.error("Error fetching NFS-e PDF:", error);
      res.status(500).json({ error: "Erro ao obter PDF da NFS-e" });
    }
  });

  // POST /api/nfse/cancel/:ref - cancela a NFS-e na Focus NFe
  app.post("/api/nfse/cancel/:ref", requireAdmin, async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      if (!clinicId) return res.status(401).json({ error: "Não autorizado" });
      const clinic = await storage.getClinic(clinicId);
      if (!clinic?.focusNfeToken) {
        return res.status(400).json({ error: "Token Focus NFe não configurado para esta clínica." });
      }
      const emission = await storage.getNfseEmissionByRef(req.params.ref);
      if (!emission || emission.clinicId !== clinicId) {
        return res.status(404).json({ error: RESOURCE_NOT_FOUND });
      }
      if (emission.status !== 'autorizado') {
        return res.status(400).json({ error: "Só é possível cancelar uma NFS-e autorizada." });
      }
      const justificativa = (req.body?.justificativa || "Cancelamento solicitado pela clínica").toString();

      const authToken = Buffer.from(`${clinic.focusNfeToken}:`).toString('base64');
      const response = await fetch(`${focusNfeBaseUrl(emission.ambiente)}/nfse/${encodeURIComponent(req.params.ref)}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Basic ${authToken}` },
        body: JSON.stringify({ justificativa }),
      });
      const txt = await response.text();
      let result: any;
      try { result = JSON.parse(txt); } catch { result = { raw: txt }; }
      if (!response.ok) {
        return res.status(response.status).json({ error: result?.mensagem || result?.message || "Erro ao cancelar NFS-e", details: result });
      }
      await storage.updateNfseEmissionByRef(req.params.ref, { status: 'cancelado' });
      audit(req, "DELETE", "nfse_emissions", req.params.ref, { newData: { justificativa } });
      res.json({ success: true, status: 'cancelado' });
    } catch (error: any) {
      console.error("Error cancelling NFS-e:", error);
      res.status(500).json({ error: "Erro ao cancelar NFS-e" });
    }
  });

  // ---- Certificado digital A1 (.pfx) para assinatura de NFS-e ----

  async function resolveAdminClinicId(req: any): Promise<string | undefined> {
    let clinicId = req.session.user?.clinicId;
    if (!clinicId) {
      const u = await storage.getUser(req.session.user!.id);
      clinicId = u?.clinicId ?? undefined;
    }
    return clinicId;
  }

  // GET /api/clinic/nfse-certificate - status do certificado (sem expor dados sensíveis)
  app.get("/api/clinic/nfse-certificate", requireAdmin, async (req, res) => {
    try {
      const clinicId = await resolveAdminClinicId(req);
      if (!clinicId) return res.status(400).json({ error: "Clínica não encontrada" });
      const clinic = await storage.getClinic(clinicId);
      if (!clinic) return res.status(404).json({ error: "Clínica não encontrada" });
      res.json({
        hasCertificate: !!clinic.nfseCertData,
        filename: clinic.nfseCertFilename || null,
        uploadedAt: clinic.nfseCertUploadedAt || null,
        expiresAt: clinic.nfseCertExpiresAt || null,
        status: clinic.nfseCertData ? certStatusFromExpiry(clinic.nfseCertExpiresAt) : null,
      });
    } catch (error) {
      console.error("Error fetching NFS-e certificate status:", error);
      res.status(500).json({ error: "Erro ao buscar status do certificado" });
    }
  });

  // POST /api/clinic/nfse-certificate - upload do certificado A1 (.pfx) + senha
  app.post("/api/clinic/nfse-certificate", requireAdmin, nfseCertUpload.single("certificate"), async (req, res) => {
    try {
      const clinicId = await resolveAdminClinicId(req);
      if (!clinicId) return res.status(400).json({ error: "Clínica não encontrada" });
      if (!req.file) return res.status(400).json({ error: "Nenhum arquivo enviado" });
      const password = (req.body?.password || "").toString();
      if (!password) return res.status(400).json({ error: "Informe a senha do certificado" });

      // Valida o certificado e extrai a validade. Senha errada lança erro.
      let info;
      try {
        info = parsePkcs12Certificate(req.file.buffer, password);
      } catch (e: any) {
        return res.status(400).json({ error: "Certificado inválido ou senha incorreta. Verifique o arquivo (.pfx/.p12) e a senha." });
      }

      await storage.updateClinic(clinicId, {
        nfseCertFilename: req.file.originalname,
        nfseCertData: req.file.buffer.toString("base64"),
        nfseCertPassword: password,
        nfseCertUploadedAt: new Date(),
        nfseCertExpiresAt: info.expiresAt,
        nfseCertStatus: info.status,
      } as any);

      audit(req, "UPDATE", "clinics", clinicId, { newData: { nfseCertFilename: req.file.originalname, nfseCertExpiresAt: info.expiresAt } });

      res.json({
        success: true,
        filename: req.file.originalname,
        expiresAt: info.expiresAt,
        status: info.status,
        subjectName: info.subjectName,
      });
    } catch (error) {
      console.error("Error uploading NFS-e certificate:", error);
      res.status(500).json({ error: "Erro ao enviar certificado" });
    }
  });

  // DELETE /api/clinic/nfse-certificate - remove o certificado
  app.delete("/api/clinic/nfse-certificate", requireAdmin, async (req, res) => {
    try {
      const clinicId = await resolveAdminClinicId(req);
      if (!clinicId) return res.status(400).json({ error: "Clínica não encontrada" });
      await storage.updateClinic(clinicId, {
        nfseCertFilename: null,
        nfseCertData: null,
        nfseCertPassword: null,
        nfseCertUploadedAt: null,
        nfseCertExpiresAt: null,
        nfseCertStatus: null,
      } as any);
      audit(req, "DELETE", "clinics", clinicId, { newData: { nfseCertificate: "removed" } });
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting NFS-e certificate:", error);
      res.status(500).json({ error: "Erro ao remover certificado" });
    }
  });

  // GET /api/clinic/nfse-certificate/download - baixa o .pfx da própria clínica
  app.get("/api/clinic/nfse-certificate/download", requireAdmin, async (req, res) => {
    try {
      const clinicId = await resolveAdminClinicId(req);
      if (!clinicId) return res.status(400).json({ error: "Clínica não encontrada" });
      const clinic = await storage.getClinic(clinicId);
      if (!clinic?.nfseCertData) return res.status(404).json({ error: RESOURCE_NOT_FOUND });
      const buf = Buffer.from(clinic.nfseCertData, "base64");
      audit(req, "VIEW", "clinics", clinicId, { newData: { nfseCertificate: "download" } });
      res.setHeader("Content-Type", "application/x-pkcs12");
      res.setHeader("Content-Disposition", `attachment; filename="${clinic.nfseCertFilename || "certificado.pfx"}"`);
      res.send(buf);
    } catch (error) {
      console.error("Error downloading NFS-e certificate:", error);
      res.status(500).json({ error: "Erro ao baixar certificado" });
    }
  });

  // ==================== END FOCUS NFE ====================

  // GET /api/finance/by-appointment-type - Get revenue breakdown by appointment type
  app.get("/api/finance/by-appointment-type", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate e endDate são obrigatórios" });
      }
      const revenueByAppointmentType = await storage.getRevenueByAppointmentType(clinicId, startDate as string, endDate as string);
      res.json(revenueByAppointmentType);
    } catch (error) {
      console.error("Error fetching revenue by appointment type:", error);
      res.status(500).json({ error: "Erro ao buscar receita por tipo de consulta" });
    }
  });

  // GET /api/finance/payment-fees - Get payment method fees for clinic
  app.get("/api/finance/payment-fees", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const fees = await storage.getPaymentMethodFees(clinicId);
      res.json(fees);
    } catch (error) {
      console.error("Error fetching payment method fees:", error);
      res.status(500).json({ error: "Erro ao buscar taxas de pagamento" });
    }
  });

  // POST /api/finance/payment-fees - Create/update payment method fees
  app.post("/api/finance/payment-fees", requireAdmin, async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      if (!clinicId) return res.status(400).json({ error: "Usuário sem clínica associada." });
      const { clinicId: _stripClinicId, ...bodyWithoutClinicId } = req.body || {};
      const validatedData = insertPaymentMethodFeesSchema.parse(bodyWithoutClinicId);
      const fees = await storage.upsertPaymentMethodFees(clinicId, validatedData);
      res.json(fees);
    } catch (error) {
      console.error("Error updating payment method fees:", error);
      res.status(500).json({ error: "Erro ao atualizar taxas de pagamento" });
    }
  });

  app.get("/api/dashboard/stats", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { startDate, endDate } = req.query;
      const cacheKey = `dashboard:${clinicId || 'all'}:${startDate || ''}:${endDate || ''}`;

      const redis = getRedisClient();
      if (redis) {
        try {
          const cached = await redis.get(cacheKey);
          if (cached) return res.json(JSON.parse(cached));
        } catch {}
      }

      const stats = await storage.getDashboardStats(clinicId, startDate as string | undefined, endDate as string | undefined);

      if (redis) {
        redis.set(cacheKey, JSON.stringify(stats), "EX", 30).catch(() => {});
      }

      res.json(stats);
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
      res.status(500).json({ error: "Erro ao buscar estatísticas do dashboard" });
    }
  });

  // Medication Routes
  
  // GET /api/medications/search?q=dipir - Search medications
  app.get("/api/medications/search", async (req, res) => {
    try {
      const { q } = req.query;
      const medications = await storage.searchMedications(q as string || '');
      res.json(medications);
    } catch (error) {
      console.error("Error searching medications:", error);
      res.status(500).json({ error: "Erro ao buscar medicamentos" });
    }
  });

  // POST /api/medications - Create new medication
  app.post("/api/medications", async (req, res) => {
    try {
      const validatedData = insertMedicationSchema.parse({
        ...req.body,
        isCustom: true
      });
      const medication = await storage.createMedication(validatedData);
      res.status(201).json(medication);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Dados de medicamento inválidos", details: error.errors });
      }
      console.error("Error creating medication:", error);
      res.status(500).json({ error: "Erro ao criar medicamento" });
    }
  });

  // POST /api/medications/:id/use - Increment medication usage count
  app.post("/api/medications/:id/use", async (req, res) => {
    try {
      await storage.incrementMedicationUsage(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error incrementing medication usage:", error);
      res.status(500).json({ error: "Erro ao atualizar uso do medicamento" });
    }
  });

  // POST /api/medications/validate - Validate medication name using Gemini AI
  app.post("/api/medications/validate", aiLimiter, async (req, res) => {
    try {
      const { name } = req.body;
      if (!name || typeof name !== 'string') {
        return res.status(400).json({ error: "Nome do medicamento é obrigatório" });
      }

      const clinicId = req.session?.user?.clinicId;
      let medAiToken: string | null = null;
      if (clinicId) {
        const clinic = await storage.getClinic(clinicId);
        medAiToken = clinic?.aiConsultationToken || null;
      }
      if (!medAiToken) {
        return res.json({ validatedName: name });
      }
      const medAi = new GoogleGenAI({ apiKey: medAiToken });

      const prompt = `Você é um farmacêutico especialista. O usuário digitou o medicamento: "${name}". Corrija erros de digitação e retorne o nome correto do medicamento em português brasileiro. Se o nome estiver correto, retorne o mesmo. Retorne apenas o nome corrigido, sem explicações.`;

      const response = await medAi.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      });

      const validatedName = response.text?.trim() || name;
      res.json({ validatedName });
    } catch (error) {
      console.error("Error validating medication:", error);
      res.status(500).json({ error: "Erro ao validar medicamento", validatedName: req.body.name });
    }
  });
}
import type { Express, Request, Response, NextFunction } from "express";
import { storage } from "../storage";
import { getUncachableStripeClient } from "../stripeClient";
import { audit } from "../audit";

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const user = req.session.user;
  if (!user) return res.status(401).json({ error: "Não autenticado" });
  if (user.role !== "admin" && user.role !== "master") {
    return res.status(403).json({ error: "Apenas administradores podem gerenciar Stripe Connect" });
  }
  if (!user.clinicId) return res.status(400).json({ error: "Usuário sem clínica vinculada" });
  next();
}

function getBaseUrl(): string {
  const customDomain = process.env.CUSTOM_DOMAIN;
  if (customDomain) return `https://${customDomain}`;
  const replit = (process.env.REPLIT_DOMAINS || "").split(",")[0]?.trim();
  if (replit) return `https://${replit}`;
  return "http://localhost:5000";
}

function deriveStatus(account: any): {
  status: "pending" | "active" | "restricted";
  chargesEnabled: boolean;
  payoutsEnabled: boolean;
  detailsSubmitted: boolean;
} {
  const chargesEnabled = !!account.charges_enabled;
  const payoutsEnabled = !!account.payouts_enabled;
  const detailsSubmitted = !!account.details_submitted;
  let status: "pending" | "active" | "restricted" = "pending";
  if (chargesEnabled && payoutsEnabled) status = "active";
  else if (detailsSubmitted && !chargesEnabled) status = "restricted";
  return { status, chargesEnabled, payoutsEnabled, detailsSubmitted };
}

async function syncAccountStatus(clinicId: string, accountId: string) {
  const stripe = await getUncachableStripeClient();
  const account = await stripe.accounts.retrieve(accountId);
  const d = deriveStatus(account);
  await storage.updateClinic(clinicId, {
    stripeAccountStatus: d.status,
    stripeChargesEnabled: d.chargesEnabled,
    stripePayoutsEnabled: d.payoutsEnabled,
    stripeDetailsSubmitted: d.detailsSubmitted,
  } as any);
  return d;
}

export function registerStripeConnectRoutes(app: Express) {
  // POST /api/stripe/connect/onboard
  // Cria (ou recupera) conta Express e devolve link de onboarding hospedado pelo Stripe.
  // Usa Postgres advisory lock + Stripe idempotency key pra evitar que duas chamadas
  // simultâneas criem 2 contas distintas pra mesma clínica (race condition).
  app.post("/api/stripe/connect/onboard", requireAdmin, async (req, res) => {
    const user = req.session.user!;
    const clinicId = user.clinicId!;
    const { pool } = await import("../db/pool");
    const lockClient = await pool.connect();
    try {
      // Advisory lock derivado do clinicId (hashado pra int8). Garante serialização
      // mesmo em multi-instância (mesmo Postgres compartilhado).
      await lockClient.query("SELECT pg_advisory_lock(hashtext($1))", [`stripe-connect-onboard:${clinicId}`]);

      const clinic = await storage.getClinic(clinicId);
      if (!clinic) return res.status(404).json({ error: "Clínica não encontrada" });

      const stripe = await getUncachableStripeClient();
      let accountId = clinic.stripeAccountId;

      if (!accountId) {
        const account = await stripe.accounts.create(
          {
            type: "express",
            country: "BR",
            email: clinic.email || undefined,
            business_type: clinic.cnpj ? "company" : undefined,
            business_profile: {
              name: clinic.name,
              url: getBaseUrl(),
              mcc: "8062", // Hospitals / medical services
            },
            capabilities: {
              card_payments: { requested: true },
              transfers: { requested: true },
            },
            metadata: { clinicId: clinic.id },
          },
          { idempotencyKey: `stripe-connect-onboard:${clinic.id}` },
        );
        accountId = account.id;
        await storage.updateClinic(clinic.id, {
          stripeAccountId: accountId,
          stripeAccountStatus: "pending",
        } as any);
        audit(req, "CREATE" as any, "stripe_connect_account" as any, accountId, {
          clinicId: clinic.id,
          metadata: { stripeAccountId: accountId },
        });
      }

      const baseUrl = getBaseUrl();
      const link = await stripe.accountLinks.create({
        account: accountId,
        refresh_url: `${baseUrl}/admin?stripe_connect=refresh`,
        return_url: `${baseUrl}/admin?stripe_connect=return`,
        type: "account_onboarding",
      });

      res.json({ url: link.url, accountId });
    } catch (err: any) {
      console.error("[stripe-connect] onboard error:", err);
      res.status(500).json({ error: err?.message || "Erro ao iniciar onboarding Stripe" });
    } finally {
      try {
        await lockClient.query("SELECT pg_advisory_unlock(hashtext($1))", [`stripe-connect-onboard:${clinicId}`]);
      } catch {}
      lockClient.release();
    }
  });

  // GET /api/stripe/connect/status
  // Lê status atual e re-sincroniza com Stripe pra garantir que o DB reflita o que é real.
  app.get("/api/stripe/connect/status", requireAdmin, async (req, res) => {
    try {
      const user = req.session.user!;
      const clinic = await storage.getClinic(user.clinicId!);
      if (!clinic) return res.status(404).json({ error: "Clínica não encontrada" });

      if (!clinic.stripeAccountId) {
        return res.json({
          connected: false,
          status: "none",
          chargesEnabled: false,
          payoutsEnabled: false,
          detailsSubmitted: false,
          platformFeePercent: clinic.platformFeePercent,
        });
      }

      const d = await syncAccountStatus(clinic.id, clinic.stripeAccountId);
      res.json({
        connected: true,
        accountId: clinic.stripeAccountId,
        status: d.status,
        chargesEnabled: d.chargesEnabled,
        payoutsEnabled: d.payoutsEnabled,
        detailsSubmitted: d.detailsSubmitted,
        platformFeePercent: clinic.platformFeePercent,
      });
    } catch (err: any) {
      console.error("[stripe-connect] status error:", err);
      res.status(500).json({ error: err?.message || "Erro ao consultar status" });
    }
  });

  // POST /api/stripe/refund
  // Estorna pagamento Stripe de uma consulta paga online.
  // - Cancela a charge no Stripe (devolve pro cartão/PIX do paciente)
  // - reverse_transfer=true devolve o valor que foi pra clínica
  // - refund_application_fee=true devolve a taxa Vissmed (3%) ao paciente também
  // - Marca appointment como refunded + status cancelled
  // - NÃO cria crédito local (o dinheiro volta pro cartão, não vira saldo)
  app.post("/api/stripe/refund", requireAdmin, async (req, res) => {
    try {
      const user = req.session.user!;
      const clinicId = user.clinicId!;
      const { appointmentId, amount, reason } = req.body || {};

      if (!appointmentId) {
        return res.status(400).json({ error: "appointmentId é obrigatório" });
      }

      const appointment = await storage.getAppointment(appointmentId, clinicId);
      if (!appointment) {
        return res.status(404).json({ error: "Consulta não encontrada" });
      }

      const apt = appointment as any;
      if (!apt.stripePaymentIntentId) {
        return res.status(400).json({
          error: "Esta consulta não tem pagamento Stripe registrado. Use o fluxo de crédito local."
        });
      }
      // Se já existe um refundId, só bloqueia se ele realmente teve succeeded.
      // Refunds que falharam (failed/canceled) DEVEM poder ser retentados. Como
      // não armazenamos status do refund local, perguntamos ao Stripe.
      let isRetry = false;
      if (apt.stripeRefundId) {
        try {
          const stripeCheck = await getUncachableStripeClient();
          const prevRefund = await stripeCheck.refunds.retrieve(apt.stripeRefundId);
          if (prevRefund.status === 'succeeded' || prevRefund.status === 'pending') {
            return res.status(400).json({
              error: prevRefund.status === 'succeeded'
                ? "Esta consulta já foi estornada via Stripe."
                : "Já existe um estorno em processamento para esta consulta. Aguarde a confirmação.",
              refundId: apt.stripeRefundId,
              status: prevRefund.status,
            });
          }
          // refund anterior failed/canceled → permite retry
          isRetry = true;
          console.log(`[stripe-refund] previous refund ${apt.stripeRefundId} status=${prevRefund.status}, permitindo retry`);
        } catch (e: any) {
          // Se não conseguimos verificar, fail-closed (bloqueia)
          console.error("[stripe-refund] could not verify previous refund:", e?.message);
          return res.status(502).json({
            error: "Não foi possível verificar o estado do estorno anterior. Tente novamente em instantes.",
          });
        }
      }
      if (appointment.paymentStatus !== 'paid') {
        return res.status(400).json({ error: "Consulta não está com pagamento confirmado" });
      }

      const stripe = await getUncachableStripeClient();

      // SEGURANÇA: validar ownership do PaymentIntent antes de estornar.
      // Mesmo que o admin esteja autenticado e o PI esteja salvo na consulta,
      // confirmamos com a Stripe que (a) o PI foi roteado pra conta Connect
      // dessa clínica via destination charge, e (b) o metadata bate com a
      // consulta. Isso defende contra um PI injetado/copiado de outra clínica.
      const clinic = await storage.getClinic(clinicId);
      if (!clinic?.stripeAccountId) {
        return res.status(400).json({
          error: "Clínica não tem conta Stripe Connect configurada.",
        });
      }

      let paymentIntent: any;
      try {
        paymentIntent = await stripe.paymentIntents.retrieve(apt.stripePaymentIntentId);
      } catch (piErr: any) {
        console.error("[stripe-refund] PI retrieve failed:", piErr?.message);
        return res.status(502).json({
          error: "Não foi possível recuperar o pagamento no Stripe.",
          code: piErr?.code,
        });
      }

      const piDestination = paymentIntent?.transfer_data?.destination;
      const piAppointmentId = paymentIntent?.metadata?.appointmentId;
      const piClinicId = paymentIntent?.metadata?.clinicId;

      // FAIL-CLOSED: exigimos evidência positiva de ownership. Todo PI criado pela
      // Vissmed via Stripe Connect TEM transfer_data.destination + metadata.appointmentId
      // + metadata.clinicId (vide buildConnectCheckoutExtras + checkout em appointments.ts).
      // Se algum desses campos estiver ausente OU não bater, o PI não é nosso → nega.
      if (!piDestination || piDestination !== clinic.stripeAccountId) {
        console.warn(`[stripe-refund] PI destination check failed: pi=${piDestination} clinic=${clinic.stripeAccountId}`);
        return res.status(403).json({
          error: "Este pagamento não pertence à conta Stripe desta clínica.",
        });
      }
      if (!piAppointmentId || piAppointmentId !== appointment.id) {
        console.warn(`[stripe-refund] PI metadata.appointmentId check failed: pi=${piAppointmentId} req=${appointment.id}`);
        return res.status(403).json({
          error: "Pagamento não corresponde a esta consulta.",
        });
      }
      if (!piClinicId || piClinicId !== clinicId) {
        console.warn(`[stripe-refund] PI metadata.clinicId check failed: pi=${piClinicId} req=${clinicId}`);
        return res.status(403).json({
          error: "Pagamento não corresponde a esta clínica.",
        });
      }

      // Monta payload. Se amount não informado → refund total.
      const refundParams: any = {
        payment_intent: apt.stripePaymentIntentId,
        reverse_transfer: true,
        refund_application_fee: true,
        metadata: {
          appointmentId: appointment.id,
          clinicId,
          reason: reason || "cancelled_by_clinic",
          requestedBy: user.username || user.id,
        },
      };
      let isPartial = false;
      if (amount) {
        const amtCents = Math.round(parseFloat(String(amount)) * 100);
        if (!isFinite(amtCents) || amtCents <= 0) {
          return res.status(400).json({ error: "Valor de refund inválido" });
        }
        refundParams.amount = amtCents;
        isPartial = amtCents < (paymentIntent.amount_received || paymentIntent.amount || 0);
      }

      let refund;
      try {
        // Idempotency key inclui amount + sufixo de retry. Em caso de retry após
        // refund anterior failed/canceled, geramos sufixo único (timestamp) pra
        // forçar Stripe a criar um NOVO refund em vez de retornar o anterior.
        const retrySuffix = isRetry ? `:retry:${Date.now()}` : '';
        const idempKey = isPartial
          ? `refund:appointment:${appointment.id}:partial:${refundParams.amount}${retrySuffix}`
          : `refund:appointment:${appointment.id}:full${retrySuffix}`;
        refund = await stripe.refunds.create(refundParams, {
          idempotencyKey: idempKey,
        });
      } catch (stripeErr: any) {
        console.error("[stripe-refund] Stripe API error:", stripeErr);
        return res.status(502).json({
          error: stripeErr?.message || "Erro do Stripe ao processar estorno",
          code: stripeErr?.code,
        });
      }

      // SEMÂNTICA DE STATUS: só marcamos paymentStatus='refunded' se a Stripe
      // confirmou succeeded. Em pending (PIX) ou requires_action, gravamos o
      // refundId mas mantemos o status atual — o webhook charge.refunded
      // reconcilia depois. Refund parcial nunca marca como totalmente refunded.
      const refundSucceededFull = refund.status === 'succeeded' && !isPartial;
      const updatePayload: any = {
        stripeRefundId: refund.id,
        stripeRefundedAt: refund.status === 'succeeded' ? new Date() : null,
      };
      if (refundSucceededFull) {
        updatePayload.paymentStatus = 'refunded';
        if (appointment.status !== 'cancelled') {
          updatePayload.status = 'cancelled';
        }
      }
      await storage.updateAppointment(appointment.id, updatePayload);

      audit(req, "UPDATE" as any, "appointments" as any, appointment.id, {
        metadata: {
          action: "stripe_refund",
          refundId: refund.id,
          refundStatus: refund.status,
          isPartial,
          paymentIntentId: apt.stripePaymentIntentId,
          amount: refund.amount / 100,
          reason: reason || "cancelled_by_clinic",
        },
      });

      res.json({
        success: true,
        refundId: refund.id,
        status: refund.status,
        isPartial,
        amount: refund.amount / 100,
        currency: refund.currency,
        appointmentMarkedRefunded: refundSucceededFull,
      });
    } catch (err: any) {
      console.error("[stripe-refund] error:", err);
      res.status(500).json({ error: err?.message || "Erro ao processar estorno" });
    }
  });

  // POST /api/stripe/connect/dashboard-link
  // Gera link de login pro Express dashboard (clínica vê seus pagamentos/payouts no Stripe).
  app.post("/api/stripe/connect/dashboard-link", requireAdmin, async (req, res) => {
    try {
      const user = req.session.user!;
      const clinic = await storage.getClinic(user.clinicId!);
      if (!clinic?.stripeAccountId) {
        return res.status(400).json({ error: "Clínica não tem conta Stripe conectada" });
      }
      const stripe = await getUncachableStripeClient();
      const link = await stripe.accounts.createLoginLink(clinic.stripeAccountId);
      res.json({ url: link.url });
    } catch (err: any) {
      console.error("[stripe-connect] dashboard-link error:", err);
      res.status(500).json({ error: err?.message || "Erro ao gerar link do painel Stripe" });
    }
  });
}

/**
 * Reconcilia status de refund vindo de webhook (charge.refunded ou refund.updated).
 * Útil pra refunds assíncronos (PIX) que iniciam pending e completam depois.
 * Idempotente: pode ser chamado várias vezes pro mesmo refund sem efeito colateral.
 */
export async function reconcileRefundFromWebhook(
  stripeObject: any,
  eventType: string,
): Promise<void> {
  try {
    // charge.refunded → stripeObject é uma Charge com refunds.data
    // refund.updated   → stripeObject é o Refund direto
    let refunds: any[] = [];
    let paymentIntentId: string | undefined;

    if (eventType === 'charge.refunded') {
      paymentIntentId = stripeObject?.payment_intent;
      refunds = stripeObject?.refunds?.data || [];
    } else if (eventType === 'refund.updated') {
      paymentIntentId = stripeObject?.payment_intent;
      refunds = [stripeObject];
    }

    if (!paymentIntentId || refunds.length === 0) return;

    // Procura appointment com esse payment_intent
    const { pool } = await import("../db/pool");
    const result = await pool.query(
      "SELECT id, clinic_id, status, payment_status FROM appointments WHERE stripe_payment_intent_id = $1 LIMIT 1",
      [paymentIntentId],
    );
    if (result.rows.length === 0) {
      console.log(`[stripe-refund-webhook] No appointment for PI ${paymentIntentId}`);
      return;
    }
    const apt = result.rows[0];

    // Pega o refund mais relevante (succeeded > pending > failed)
    const sorted = [...refunds].sort((a, b) => {
      const rank = (r: any) => (r.status === 'succeeded' ? 3 : r.status === 'pending' ? 2 : 1);
      return rank(b) - rank(a);
    });
    const refund = sorted[0];

    // Distingue refund total vs parcial. charge.refunded traz amount_refunded e amount.
    // Pra refund.updated, precisamos buscar a charge ou PI pra saber o total.
    let isFullRefund = false;
    if (eventType === 'charge.refunded') {
      const totalAmount = stripeObject?.amount || 0;
      const totalRefunded = stripeObject?.amount_refunded || 0;
      isFullRefund = totalRefunded >= totalAmount && totalAmount > 0;
    } else {
      // refund.updated: fetch the PI pra comparar
      try {
        const stripe = await getUncachableStripeClient();
        const pi = await stripe.paymentIntents.retrieve(paymentIntentId);
        const piAmount = pi.amount_received || pi.amount || 0;
        // soma de todos refunds succeeded
        const totalRefunded = (pi as any).charges?.data?.[0]?.amount_refunded || refund.amount || 0;
        isFullRefund = totalRefunded >= piAmount && piAmount > 0;
      } catch (e) {
        console.warn(`[stripe-refund-webhook] Could not fetch PI ${paymentIntentId} to determine full vs partial refund; treating as partial`);
        isFullRefund = false;
      }
    }

    if (refund.status === 'succeeded' && isFullRefund && apt.payment_status !== 'refunded') {
      await pool.query(
        `UPDATE appointments
         SET payment_status = 'refunded',
             status = CASE WHEN status = 'cancelled' THEN status ELSE 'cancelled' END,
             stripe_refund_id = COALESCE(stripe_refund_id, $1),
             stripe_refunded_at = COALESCE(stripe_refunded_at, NOW())
         WHERE id = $2`,
        [refund.id, apt.id],
      );
      console.log(`[stripe-refund-webhook] Appointment ${apt.id} marked refunded (full refund ${refund.id})`);
    } else if (refund.status === 'succeeded' && !isFullRefund) {
      // Refund parcial: só grava o refundId pra trilha de auditoria, mantém paymentStatus.
      await pool.query(
        `UPDATE appointments
         SET stripe_refund_id = COALESCE(stripe_refund_id, $1),
             stripe_refunded_at = COALESCE(stripe_refunded_at, NOW())
         WHERE id = $2`,
        [refund.id, apt.id],
      );
      console.log(`[stripe-refund-webhook] Appointment ${apt.id} partial refund ${refund.id} recorded (paymentStatus mantido)`);
    } else if (refund.status === 'failed') {
      console.warn(`[stripe-refund-webhook] Refund ${refund.id} failed for appointment ${apt.id}`);
    }
  } catch (err) {
    // CRÍTICO: NÃO engolir erro. Propagar pra Stripe reenviar o webhook (retry com
    // backoff exponencial automático), garantindo eventual consistência entre
    // Stripe e nosso banco em caso de falha transitória (DB down, lock, etc).
    console.error("[stripe-refund-webhook] reconcile error (will throw to trigger Stripe retry):", err);
    throw err;
  }
}

/** Exposto pra ser chamado pelo webhook handler quando o Stripe envia account.updated. */
export async function syncClinicByStripeAccount(stripeAccount: any): Promise<void> {
  if (!stripeAccount?.id) return;
  const match = await storage.getClinicByStripeAccountId(stripeAccount.id);
  if (!match) {
    console.log(`[stripe-connect] Webhook account.updated for unknown account ${stripeAccount.id}`);
    return;
  }
  const d = deriveStatus(stripeAccount);
  await storage.updateClinic(match.id, {
    stripeAccountStatus: d.status,
    stripeChargesEnabled: d.chargesEnabled,
    stripePayoutsEnabled: d.payoutsEnabled,
    stripeDetailsSubmitted: d.detailsSubmitted,
  } as any);
  console.log(`[stripe-connect] Synced clinic ${match.id} → status=${d.status}`);
}

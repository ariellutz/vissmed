import type { Express } from "express";
import { eq, and, desc } from "drizzle-orm";
import { db } from "../../db/drizzle";
import { patientCredits } from "@shared/schema";
import { storage } from "../../storage";
import { audit } from "../../audit";
import { requirePatientAuth } from "../../middleware/require-patient-auth";
import { withLock } from "../../utils/distributed-lock";

const MIN_TOPUP_BRL = 20;
const MAX_TOPUP_BRL = 5000;

export function registerPatientPortalCreditsRoutes(app: Express) {
  // GET balance + history
  app.get("/api/patient-portal/credits", requirePatientAuth, async (req, res) => {
    const p = req.session.patient!;
    const list = await db
      .select()
      .from(patientCredits)
      .where(and(eq(patientCredits.clientId, p.clientId), eq(patientCredits.clinicId, p.clinicId)))
      .orderBy(desc(patientCredits.createdAt));
    const balance = await storage.getPatientCreditBalance(p.clientId, p.clinicId);
    audit(req, "VIEW" as any, "patient_credits" as any, null, {
      clinicId: p.clinicId,
      userId: p.clientId,
      userName: p.name,
      userRole: "patient",
      metadata: { scope: "list", count: list.length },
    });
    res.json({ balance, transactions: list });
  });

  // POST topup -> Stripe Checkout
  app.post("/api/patient-portal/credits/topup", requirePatientAuth, async (req, res) => {
    try {
      const p = req.session.patient!;
      const amount = parseFloat(req.body?.amount);
      if (isNaN(amount) || amount < MIN_TOPUP_BRL || amount > MAX_TOPUP_BRL) {
        return res.status(400).json({ error: `Informe um valor entre R$ ${MIN_TOPUP_BRL.toFixed(2)} e R$ ${MAX_TOPUP_BRL.toFixed(2)}` });
      }
      const clinic = await storage.getClinic(p.clinicId);
      if (!clinic) return res.status(404).json({ error: "Clínica não encontrada" });
      if (!clinic.moduleOnlinePayments) {
        return res.status(400).json({ error: "Esta clínica não aceita pagamentos online" });
      }
      const { getUncachableStripeClient } = await import("../../stripeClient");
      const { buildConnectCheckoutExtras, StripeConnectNotReady } = await import("../../utils/stripe-connect-fee");
      const stripe = await getUncachableStripeClient();
      const customDomain = process.env.CUSTOM_DOMAIN;
      const baseUrl = customDomain
        ? `https://${customDomain}`
        : `https://${process.env.REPLIT_DOMAINS?.split(",")[0]}`;
      const portalReturn = `${baseUrl}/p/${clinic.slug || clinic.id}/portal/creditos?topup=success`;
      const cancelUrl = `${baseUrl}/p/${clinic.slug || clinic.id}/portal/creditos?topup=cancel`;
      const unitAmount = Math.round(amount * 100);
      let connectExtras: any;
      try {
        connectExtras = buildConnectCheckoutExtras(clinic, unitAmount);
      } catch (e) {
        if (e instanceof StripeConnectNotReady) {
          return res.status(400).json({ error: e.reason });
        }
        throw e;
      }
      const session = await stripe.checkout.sessions.create({
        locale: "pt-BR",
        payment_method_types: ["card", "pix"],
        line_items: [{
          price_data: {
            currency: "brl",
            product_data: { name: `Recarga de créditos — ${clinic.name}` },
            unit_amount: unitAmount,
          },
          quantity: 1,
        }],
        mode: "payment",
        success_url: portalReturn,
        cancel_url: cancelUrl,
        metadata: {
          type: "patient_credit_topup",
          clinicId: p.clinicId,
          clientId: p.clientId,
        },
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        ...connectExtras,
      });
      audit(req, "CREATE" as any, "patient_credits" as any, null, {
        clinicId: p.clinicId,
        userId: p.clientId,
        userName: p.name,
        userRole: "patient",
        metadata: { action: "topup_checkout", amount, sessionId: session.id },
      });
      res.json({ url: session.url });
    } catch (err) {
      console.error("[patient-portal] credits/topup", err);
      res.status(500).json({ error: "Erro ao iniciar pagamento" });
    }
  });
}

/**
 * Called by Stripe webhook on `checkout.session.completed` when
 * metadata.type === 'patient_credit_topup'. Idempotent via session.id check.
 */
export async function applyPatientCreditTopup(opts: {
  sessionId: string;
  clinicId: string;
  clientId: string;
  amountCents: number;
  paymentMethodTypes?: string[];
}): Promise<void> {
  const amount = opts.amountCents / 100;
  if (amount <= 0) return;
  await withLock(`credit:lock:${opts.clientId}`, 10, async () => {
    // Idempotency: check if a credit row already exists for this session id
    const existing = await db
      .select({ id: patientCredits.id })
      .from(patientCredits)
      .where(and(eq(patientCredits.clientId, opts.clientId), eq(patientCredits.description, `Recarga online (Stripe ${opts.sessionId})`)))
      .limit(1);
    if (existing[0]) return;

    const currentBalance = await storage.getPatientCreditBalance(opts.clientId, opts.clinicId);
    const paymentMethod = opts.paymentMethodTypes?.includes("pix") ? "pix_online" : "credito_online";
    await db.insert(patientCredits).values({
      clinicId: opts.clinicId,
      clientId: opts.clientId,
      type: "payment",
      amount: amount.toFixed(2),
      balance: (currentBalance + amount).toFixed(2),
      description: `Recarga online (Stripe ${opts.sessionId})`,
      paymentMethod,
    } as any);
  });
}

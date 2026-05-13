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

import type { Clinic } from "@shared/schema";

export class StripeConnectNotReady extends Error {
  constructor(public reason: string) {
    super(reason);
    this.name = "StripeConnectNotReady";
  }
}

/**
 * Garante que a clínica tem conta Stripe Connect ativa pra receber pagamentos.
 * Lança StripeConnectNotReady com mensagem amigável se não tiver.
 */
export function assertConnectedClinic(clinic: Pick<Clinic,
  "stripeAccountId" | "stripeChargesEnabled" | "stripeAccountStatus"
>): asserts clinic is typeof clinic & { stripeAccountId: string } {
  if (!clinic.stripeAccountId) {
    throw new StripeConnectNotReady(
      "Esta clínica ainda não conectou uma conta Stripe. Acesse Configurações → Pagamentos Online pra conectar."
    );
  }
  if (!clinic.stripeChargesEnabled) {
    throw new StripeConnectNotReady(
      "A conta Stripe da clínica ainda não está habilitada pra receber pagamentos. Conclua o cadastro no painel da clínica."
    );
  }
}

/**
 * Calcula a taxa da plataforma (Vissmed) em centavos.
 * Ex: clinic.platformFeePercent='3.00', amount=10000 (R$100) → 300 (R$3,00)
 */
export function computePlatformFeeCents(
  clinic: Pick<Clinic, "platformFeePercent">,
  amountCents: number,
): number {
  const pct = parseFloat(String(clinic.platformFeePercent || "0"));
  if (isNaN(pct) || pct <= 0) return 0;
  return Math.max(0, Math.round((amountCents * pct) / 100));
}

/**
 * Constrói os campos extras do checkout pra rotear o pagamento direto pra
 * conta Stripe da clínica via destination charges, descontando a taxa da
 * plataforma. Use spread no objeto base do checkout.sessions.create.
 *
 * O modelo "destination charge" mantém a Vissmed como merchant of record
 * (cobrança aparece no nosso saldo, repassada automaticamente pra clínica
 * via transfer_data.destination), o que simplifica reconciliação e disputas.
 */
export function buildConnectCheckoutExtras(
  clinic: Pick<Clinic, "stripeAccountId" | "stripeChargesEnabled" | "stripeAccountStatus" | "platformFeePercent">,
  amountCents: number,
): {
  payment_intent_data: {
    application_fee_amount: number;
    transfer_data: { destination: string };
  };
} {
  assertConnectedClinic(clinic);
  const fee = computePlatformFeeCents(clinic, amountCents);
  return {
    payment_intent_data: {
      application_fee_amount: fee,
      transfer_data: { destination: clinic.stripeAccountId! },
    },
  };
}

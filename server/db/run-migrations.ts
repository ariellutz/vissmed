import { pool } from "./pool";

type Migration = { name: string; sql: string };

const MIGRATIONS: Migration[] = [
  {
    name: "0005_whatsapp_message_type",
    sql: `
      ALTER TABLE whatsapp_messages
        ADD COLUMN IF NOT EXISTS message_type TEXT;

      UPDATE whatsapp_messages
      SET message_type = CASE
        WHEN message ILIKE 'Confirmação de Consulta%' THEN 'confirmation'
        WHEN message ILIKE 'Lembrete de Consulta%'    THEN 'reminder'
        WHEN message ILIKE 'Novo Agendamento%'        THEN 'new_appointment'
        WHEN message ILIKE 'Template para %'          THEN 'waitlist_availability'
        WHEN message ILIKE 'Template enviado%'        THEN 'waitlist_availability'
        ELSE 'other'
      END
      WHERE message_type IS NULL;

      CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_message_type
        ON whatsapp_messages(message_type);
    `,
  },
  {
    name: "0006_stripe_connect",
    sql: `
      ALTER TABLE clinics
        ADD COLUMN IF NOT EXISTS stripe_account_id text,
        ADD COLUMN IF NOT EXISTS stripe_account_status text NOT NULL DEFAULT 'none',
        ADD COLUMN IF NOT EXISTS stripe_charges_enabled boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS stripe_payouts_enabled boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS stripe_details_submitted boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS platform_fee_percent numeric(5,2) NOT NULL DEFAULT 3.00;

      CREATE UNIQUE INDEX IF NOT EXISTS clinics_stripe_account_id_uidx
        ON clinics (stripe_account_id) WHERE stripe_account_id IS NOT NULL;
    `,
  },
  {
    name: "0007_appointment_stripe_refund",
    sql: `
      ALTER TABLE appointments
        ADD COLUMN IF NOT EXISTS stripe_payment_intent_id text,
        ADD COLUMN IF NOT EXISTS stripe_refund_id text,
        ADD COLUMN IF NOT EXISTS stripe_refunded_at timestamp;

      CREATE INDEX IF NOT EXISTS appointments_stripe_payment_intent_idx
        ON appointments (stripe_payment_intent_id) WHERE stripe_payment_intent_id IS NOT NULL;
    `,
  },
  {
    name: "0008_appointment_stripe_pi_unique",
    sql: `
      -- Garante mapeamento 1:1 PI ↔ appointment (integridade financeira do
      -- reconcileRefundFromWebhook, que correlaciona refunds via PI).
      -- Saneamento: zera PIs duplicados em registros mais antigos antes do índice.
      WITH dups AS (
        SELECT id,
          ROW_NUMBER() OVER (PARTITION BY stripe_payment_intent_id ORDER BY created_at DESC, id) AS rn
        FROM appointments
        WHERE stripe_payment_intent_id IS NOT NULL
      )
      UPDATE appointments
      SET stripe_payment_intent_id = NULL
      WHERE id IN (SELECT id FROM dups WHERE rn > 1);

      DROP INDEX IF EXISTS appointments_stripe_payment_intent_idx;
      CREATE UNIQUE INDEX IF NOT EXISTS appointments_stripe_payment_intent_uidx
        ON appointments (stripe_payment_intent_id) WHERE stripe_payment_intent_id IS NOT NULL;
    `,
  },
];

export async function runAppMigrations(): Promise<void> {
  for (const m of MIGRATIONS) {
    try {
      await pool.query(m.sql);
      console.log(`[Migrations] Applied ${m.name}`);
    } catch (err) {
      console.error(`[Migrations] FAILED ${m.name}:`, err);
    }
  }
}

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
  {
    name: "0009_drop_sent_reminders_fk",
    sql: `
      -- Remove FK em sent_reminders.reminder_id. O campo é usado como chave lógica
      -- de dedup por dois fluxos: processAppointmentReminder (com appointment_reminders.id)
      -- e sendReminderNotification (com "whatsapp-reminder-<configId>" sintético).
      -- A FK quebrava o segundo fluxo, fazendo o cron reenviar a cada 5 minutos.
      ALTER TABLE sent_reminders
        DROP CONSTRAINT IF EXISTS sent_reminders_reminder_id_appointment_reminders_id_fk;

      CREATE INDEX IF NOT EXISTS idx_sent_reminders_appt_reminder
        ON sent_reminders (appointment_id, reminder_id);
    `,
  },
  {
    name: "0010_dedup_unique_constraints",
    sql: `
      -- Saneamento: remove duplicatas de sent_reminders mantendo o mais antigo.
      WITH dups AS (
        SELECT id,
          ROW_NUMBER() OVER (PARTITION BY appointment_id, reminder_id ORDER BY sent_at, id) AS rn
        FROM sent_reminders
      )
      DELETE FROM sent_reminders
      WHERE id IN (SELECT id FROM dups WHERE rn > 1);

      DROP INDEX IF EXISTS idx_sent_reminders_appt_reminder;
      CREATE UNIQUE INDEX IF NOT EXISTS sent_reminders_appt_reminder_uidx
        ON sent_reminders (appointment_id, reminder_id);

      -- Saneamento: remove duplicatas de sent_confirmations mantendo o mais antigo.
      WITH dups2 AS (
        SELECT id,
          ROW_NUMBER() OVER (PARTITION BY appointment_id ORDER BY sent_at, id) AS rn
        FROM sent_confirmations
      )
      DELETE FROM sent_confirmations
      WHERE id IN (SELECT id FROM dups2 WHERE rn > 1);

      CREATE UNIQUE INDEX IF NOT EXISTS sent_confirmations_appt_uidx
        ON sent_confirmations (appointment_id);
    `,
  },
  {
    name: "0011_whatsapp_telemedicine_templates",
    sql: `
      -- Colunas de configuração dos templates Meta de TELEMEDICINA.
      -- Apenas estrutura (config no painel). A lógica de envio/cron usa as
      -- mesmas funções dos lembretes presenciais e será ligada após a
      -- aprovação dos templates pela Meta. Aditivo e idempotente.
      ALTER TABLE whatsapp_api_config
        ADD COLUMN IF NOT EXISTS telemed_confirmation_api_url text,
        ADD COLUMN IF NOT EXISTS telemed_confirmation_template_id text,
        ADD COLUMN IF NOT EXISTS telemed_confirmation_template_components text DEFAULT '[]',
        ADD COLUMN IF NOT EXISTS telemed_confirmation_is_active boolean DEFAULT false,
        ADD COLUMN IF NOT EXISTS telemed_reminder_api_url text,
        ADD COLUMN IF NOT EXISTS telemed_reminder_template_id text,
        ADD COLUMN IF NOT EXISTS telemed_reminder_template_components text DEFAULT '[]',
        ADD COLUMN IF NOT EXISTS telemed_reminder_is_active boolean DEFAULT false,
        ADD COLUMN IF NOT EXISTS telemed_precall_api_url text,
        ADD COLUMN IF NOT EXISTS telemed_precall_template_id text,
        ADD COLUMN IF NOT EXISTS telemed_precall_template_components text DEFAULT '[]',
        ADD COLUMN IF NOT EXISTS telemed_precall_is_active boolean DEFAULT false,
        ADD COLUMN IF NOT EXISTS telemed_precall_minutes_before integer DEFAULT 10;
    `,
  },
  {
    name: "0012_nfse_production",
    sql: `
      -- Configuração fiscal por clínica para emissão de NFS-e em produção.
      -- Aditivo e idempotente. nfse_ambiente controla teste (homologacao) vs producao.
      ALTER TABLE clinics
        ADD COLUMN IF NOT EXISTS nfse_ambiente text NOT NULL DEFAULT 'homologacao',
        ADD COLUMN IF NOT EXISTS nfse_aliquota_iss numeric(5,2) NOT NULL DEFAULT 5.00,
        ADD COLUMN IF NOT EXISTS nfse_item_lista_servico text NOT NULL DEFAULT '0801',
        ADD COLUMN IF NOT EXISTS nfse_codigo_tributario_municipio text;

      -- Registro de cada emissão para reconciliação assíncrona de status + PDF/XML.
      CREATE TABLE IF NOT EXISTS nfse_emissions (
        id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
        clinic_id varchar NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
        client_id varchar REFERENCES clients(id) ON DELETE SET NULL,
        ref text NOT NULL,
        ambiente text NOT NULL DEFAULT 'homologacao',
        source text NOT NULL,
        source_id text,
        status text NOT NULL DEFAULT 'processando_autorizacao',
        numero text,
        codigo_verificacao text,
        url_pdf text,
        url_xml text,
        valor_servicos numeric(10,2),
        tomador_nome text,
        tomador_cpf_cnpj text,
        discriminacao text,
        error_message text,
        origin text NOT NULL DEFAULT 'admin',
        created_at timestamp NOT NULL DEFAULT now(),
        updated_at timestamp NOT NULL DEFAULT now()
      );

      CREATE UNIQUE INDEX IF NOT EXISTS nfse_emissions_ref_uidx ON nfse_emissions (ref);
      CREATE INDEX IF NOT EXISTS nfse_emissions_clinic_status_idx ON nfse_emissions (clinic_id, status);
    `,
  },
  {
    name: "0013_nfse_certificate",
    sql: `
      -- Certificado digital A1 (.pfx) por clínica para assinar NFS-e em produção.
      -- Aditivo e idempotente. Dados sensíveis (cert + senha) nunca expostos a frontend.
      ALTER TABLE clinics
        ADD COLUMN IF NOT EXISTS nfse_cert_filename text,
        ADD COLUMN IF NOT EXISTS nfse_cert_data text,
        ADD COLUMN IF NOT EXISTS nfse_cert_password text,
        ADD COLUMN IF NOT EXISTS nfse_cert_uploaded_at timestamp,
        ADD COLUMN IF NOT EXISTS nfse_cert_expires_at timestamp,
        ADD COLUMN IF NOT EXISTS nfse_cert_status text;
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

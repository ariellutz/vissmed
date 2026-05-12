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

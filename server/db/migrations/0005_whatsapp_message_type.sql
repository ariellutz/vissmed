-- Adds message_type column to whatsapp_messages for human-readable categorization in history view.
ALTER TABLE whatsapp_messages
  ADD COLUMN IF NOT EXISTS message_type TEXT;

-- Best-effort backfill based on the existing message description.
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

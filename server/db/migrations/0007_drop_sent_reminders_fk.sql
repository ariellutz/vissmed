-- Remove FK em sent_reminders.reminder_id.
-- O campo é uma chave lógica de dedup compartilhada por dois fluxos:
--   1) processAppointmentReminder usa appointment_reminders.id (FK válida)
--   2) sendReminderNotification usa "whatsapp-reminder-<configId>" (string sintética)
-- A FK quebrava o caminho (2), o INSERT falhava e o cron disparava
-- mensagens duplicadas a cada 5 minutos.
ALTER TABLE sent_reminders
  DROP CONSTRAINT IF EXISTS sent_reminders_reminder_id_appointment_reminders_id_fk;

-- Índice para manter dedup rápido sem o FK
CREATE INDEX IF NOT EXISTS idx_sent_reminders_appt_reminder
  ON sent_reminders (appointment_id, reminder_id);

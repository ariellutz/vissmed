CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_doctor_breaks_clinic ON doctor_breaks(clinic_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_doctor_breaks_doctor_date ON doctor_breaks(doctor_id, date);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_consultation_recordings_appointment ON consultation_recordings(appointment_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_consultation_recordings_client ON consultation_recordings(client_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_whatsapp_messages_clinic ON whatsapp_messages(clinic_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_patient_notes_client ON patient_notes(client_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_users_clinic ON users(clinic_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_cash_transactions_session ON cash_register_transactions(session_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_waiting_list_status ON waiting_list(clinic_id, status);

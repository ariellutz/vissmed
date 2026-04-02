-- Migration: Add performance indexes for multi-tenant queries
-- Date: 2026-04-02
-- IMPORTANT: Using IF NOT EXISTS to ensure idempotent execution

-- ============================================
-- PRIORITY 1: Multi-tenant isolation indexes
-- ============================================

CREATE INDEX IF NOT EXISTS idx_appointments_clinic_id
ON appointments(clinic_id);

CREATE INDEX IF NOT EXISTS idx_clients_clinic_id
ON clients(clinic_id);

CREATE INDEX IF NOT EXISTS idx_team_members_clinic_id
ON team_members(clinic_id);

CREATE INDEX IF NOT EXISTS idx_waiting_list_clinic_id
ON waiting_list(clinic_id);

CREATE INDEX IF NOT EXISTS idx_cash_register_sessions_clinic_id
ON cash_register_sessions(clinic_id);

-- ============================================
-- PRIORITY 2: Critical query indexes
-- ============================================

CREATE INDEX IF NOT EXISTS idx_appointments_clinic_date
ON appointments(clinic_id, date);

CREATE INDEX IF NOT EXISTS idx_appointments_clinic_status
ON appointments(clinic_id, status);

CREATE INDEX IF NOT EXISTS idx_appointments_client_id
ON appointments(client_id);

CREATE INDEX IF NOT EXISTS idx_clients_clinic_cpf
ON clients(clinic_id, cpf);

CREATE INDEX IF NOT EXISTS idx_clients_clinic_phone
ON clients(clinic_id, phone_digits);

CREATE INDEX IF NOT EXISTS idx_attendance_records_appointment_id
ON attendance_records(appointment_id);

-- ============================================
-- PRIORITY 3: Text search index (trigram)
-- ============================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_clients_fullname_trgm
ON clients USING gin (full_name gin_trgm_ops);

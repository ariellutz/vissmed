-- Patient Portal: clients portal_* columns + new tables
ALTER TABLE clients
  ADD COLUMN IF NOT EXISTS portal_email text,
  ADD COLUMN IF NOT EXISTS portal_email_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS portal_username text,
  ADD COLUMN IF NOT EXISTS portal_password_hash text,
  ADD COLUMN IF NOT EXISTS portal_last_access timestamp,
  ADD COLUMN IF NOT EXISTS portal_access_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS portal_lgpd_accepted_at timestamp,
  ADD COLUMN IF NOT EXISTS portal_lgpd_version text;

CREATE INDEX IF NOT EXISTS clients_clinic_portal_username_idx ON clients (clinic_id, portal_username);
CREATE INDEX IF NOT EXISTS clients_clinic_portal_email_idx ON clients (clinic_id, portal_email);
CREATE INDEX IF NOT EXISTS clients_clinic_cpf_idx ON clients (clinic_id, cpf);

CREATE TABLE IF NOT EXISTS patient_email_otps (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id varchar REFERENCES clinics(id) ON DELETE CASCADE,
  email text NOT NULL,
  code_hash text NOT NULL,
  purpose text NOT NULL,
  expires_at timestamp NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  consumed boolean NOT NULL DEFAULT false,
  ip_address text,
  created_at timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS patient_email_otps_email_idx ON patient_email_otps (email, clinic_id);
CREATE INDEX IF NOT EXISTS patient_email_otps_expires_idx ON patient_email_otps (expires_at);

CREATE TABLE IF NOT EXISTS patient_lgpd_requests (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id varchar NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  client_id varchar NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  type text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  reason text,
  notes text,
  requested_at timestamp NOT NULL DEFAULT now(),
  processed_at timestamp,
  processed_by varchar
);
CREATE INDEX IF NOT EXISTS patient_lgpd_requests_clinic_idx ON patient_lgpd_requests (clinic_id, status);
CREATE INDEX IF NOT EXISTS patient_lgpd_requests_client_idx ON patient_lgpd_requests (client_id);

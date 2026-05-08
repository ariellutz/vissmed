CREATE TABLE IF NOT EXISTS appointment_ratings (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id varchar NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  doctor_id varchar NOT NULL REFERENCES team_members(id) ON DELETE CASCADE,
  appointment_id varchar NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
  client_id varchar NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  stars integer NOT NULL,
  comment text,
  created_at timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS appointment_ratings_doctor_idx ON appointment_ratings (doctor_id);
CREATE INDEX IF NOT EXISTS appointment_ratings_clinic_idx ON appointment_ratings (clinic_id);

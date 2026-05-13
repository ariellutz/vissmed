-- Stripe Connect (marketplace) — campos por clínica
ALTER TABLE clinics
  ADD COLUMN IF NOT EXISTS stripe_account_id text,
  ADD COLUMN IF NOT EXISTS stripe_account_status text NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS stripe_charges_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS stripe_payouts_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS stripe_details_submitted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS platform_fee_percent numeric(5,2) NOT NULL DEFAULT 3.00;

CREATE UNIQUE INDEX IF NOT EXISTS clinics_stripe_account_id_uidx
  ON clinics (stripe_account_id) WHERE stripe_account_id IS NOT NULL;

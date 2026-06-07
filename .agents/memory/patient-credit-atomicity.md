---
name: Patient credit balance atomicity
description: Why all patient-credit ledger writes must go through the atomic advisory-lock helpers, not read-then-write.
---

# Patient credit balance: single serialization path

The `patient_credits` ledger stores a denormalized running `balance` on each row;
`getPatientCreditBalance` reads `latest.balance`. Any read-then-write (read balance →
compute new → insert) is a race.

**Rule:** every write that changes a patient's credit balance MUST go through
`storage.addPatientCreditAtomic` (single row) or `storage.addPatientRefundAtomic`
(manual refund, single/installment). Never call `createPatientCredit` directly for a
balance-changing row, and never guard a credit write with `withLock` (Redis).

**Why:** `withLock` (server/utils/distributed-lock.ts) silently degrades to NO lock
when Redis is absent — which is the default in this environment — so it never actually
serialized anything. Mixing it with the Postgres advisory lock would also create two
independent serialization mechanisms for the same balance (cross-flow race). Both
helpers serialize per-client inside a transaction via
`pg_advisory_xact_lock(hashtext('patient_credit:'+clientId))`, which holds regardless
of Redis.

**How to apply:**
- Deduct/consume: pass `requireSufficientBalance: true` → returns `{created:false, reason:'insufficient', balance}` instead of going negative.
- Idempotency by description (e.g. Stripe top-up): `dedupeDescription`.
- Idempotency per appointment: `skipIfAppointmentCredit: { type?, descriptionIncludes?, descriptionNotIncludes? }` — re-checked inside the lock each call.
- `balanceDelta` always equals `parseFloat(amount)` (consumption uses negative `amount`, credit/restore uses positive). The helper computes balance itself; callers must NOT pass a precomputed `balance`.
- Callers: server/modules/appointments.ts (4 sites), server/modules/patient-portal/{credits,appointments}.ts, server/modules/misc.ts (refund).

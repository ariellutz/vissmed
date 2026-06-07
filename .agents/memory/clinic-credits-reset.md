---
name: Clinic credits monthly auto-reset
description: How/when per-clinic IA and WhatsApp credits reset automatically, and the dual-counter pitfall.
---

# Clinic credits auto-reset

A `node-cron` job (`cron.schedule('5 0 * * *', ... timezone America/Sao_Paulo)`) runs daily at 00:05 BRT (plus once at boot under `withCronLock("credits", ...)`). It calls `storage.resetCreditsForToday()`, which sets each clinic's available credits back to its monthly limit for every clinic whose `creditsResetDay` equals today's day-of-month.

**Rule:** there are TWO independent credit counters on `clinics` — IA (`currentCredits`/`monthlyCredits`) and WhatsApp (`currentMessageCredits`/`monthlyMessageCredits`). Any reset path (the cron, the master "Resetar" button, plan changes) MUST reset BOTH, or one silently never renews.

**Why:** the cron originally reset only `currentCredits`, so WhatsApp credits never renewed automatically — a real bug found in production review. Keep both in lockstep.

**Edge case handled by UI:** the reset-day Select only offers days 1–28 (`master-dashboard.tsx`), so clinics never get stranded in February. Do not widen that range without handling short months.

**Master "Resetar" button** is form-only: it sets the "Disponíveis" field = monthly limit in `editFormData`; nothing persists until "Salvar Alterações" submits the PUT. `insertClinicSchema` only omits id/createdAt, so the credit fields do flow through to `updateClinic`.

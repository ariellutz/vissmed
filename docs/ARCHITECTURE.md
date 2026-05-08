# Vissmed — Architecture Reference

Detailed technical reference for Vissmed (medical clinic management platform). For high-level overview and user preferences, see `replit.md`. For deploy/rollback, see `docs/DEPLOY-ROLLBACK.md`.

## Backend Route Modules

Routes are modularized into `server/modules/` (11 domain modules + shared utilities). The orchestrator `server/routes.ts` (~145 lines) registers all modules and handles the Stripe webhook callback. Each module exports `register<Domain>Routes(app: Express)`.

| Module | File | Routes | Domain |
|--------|------|--------|--------|
| auth | `server/modules/auth.ts` | 13 | Login, register, profile, avatar, clinic settings/modules |
| appointments | `server/modules/appointments.ts` | 9 | CRUD, checkout, cancel, recall |
| team | `server/modules/team.ts` | 17 | Team CRUD, schedule presets, convenios, availability |
| clients | `server/modules/clients.ts` | 13 | Client CRUD, patient notes, medical documents, portal access |
| clinical | `server/modules/clinical.ts` | 20 | Attendance records, psychology AI, TTS, recordings, doctor breaks, credits |
| waitlist | `server/modules/waitlist.ts` | 10 | Waitlist CRUD, notifications |
| finance | `server/modules/finance.ts` | 23 | Financial reports, cash register, NFS-e, payment fees, medications |
| master | `server/modules/master.ts` | 14 | Master admin (clinics, impersonate, payments) |
| whatsapp | `server/modules/whatsapp.ts` | 11 | WhatsApp config, appointment reminders |
| public | `server/modules/public.ts` | 15 | Public booking, confirmation/cancellation, TV panel |
| misc | `server/modules/misc.ts` | 16 | Video calls, signatures, TV panel config, patient credits |
| patient-portal | `server/modules/patient-portal/` | — | auth, me, appointments, documents, finance, credits, notifications, lgpd |
| shared | `server/modules/shared.ts` | — | AI client (callAi), HTML templates, utilities |

## Database

PostgreSQL + Drizzle ORM. Schemas in `shared/schema.ts`, migrations via drizzle-kit. Connection centralized in `server/db/pool.ts` (single Pool, max 50) and `server/db/drizzle.ts`. No direct `pg` imports outside these files.

### FK Constraints (Referential Integrity)

All 23 tables with `clinicId` reference `clinics.id`. ON DELETE policies:
- **RESTRICT** — `clinics` (from users, team_members, clients, appointments, convenios, doctor_signatures, signed_documents, payment_transfers, patient_credits, cash_register_*) — prevents accidental clinic deletion.
- **CASCADE** — operational/config data (waiting_list, waitlist_notifications, doctor_breaks, sent_reminders, sent_confirmations, whatsapp_*, appointment_reminders, tv_panel_configs, api_keys, payment_method_fees, work_schedule_presets, pending_telemedicine).
- **SET NULL** — optional refs (appointments.client_id, clients.preferred_doctor_id, attendance_records.doctor_id, medical_documents.doctor_id, consultation_recordings.*, signed_documents.medical_document_id, cash_register_transactions.appointment_id, patient_credits.appointment_id).
- `user_sessions` (connect-pg-simple) declared in schema to prevent Drizzle dropping it.

### Migrations
- `0002_performance_indexes.sql` — 11 indexes on hot query paths (doctor_breaks, consultation_recordings, whatsapp_messages, patient_notes, users, cash_register_transactions, waiting_list).
- `0003_patient_portal.sql` — adds `clients.portal_*` columns, `patient_email_otps`, `patient_lgpd_requests`, supporting indexes (idempotent).

## Multi-Tenant Isolation (IDOR Defense)

- **Tables with clinicId**: storage methods accept optional `clinicId` and add `eq(table.clinicId, clinicId)` to query conditions.
- **Tables without clinicId** (attendance_records, patient_notes, medical_documents): parent ownership verification via join (e.g., attendance_record → appointment → clinic match).
- **Route handlers**: pass `req.session.user?.clinicId` to all storage calls. Master users (null clinicId) bypass.
- **Defense-in-depth**: storage + route both check.
- Affected modules: appointments, clients, team, clinical, finance, waitlist, whatsapp, api-v1, misc.

## Audit Logging (LGPD)

`audit_logs` table stores all CUD + sensitive VIEW operations. Implementation in `server/audit.ts`:
- Async non-blocking via `setImmediate`.
- Deep redaction of sensitive fields (password, signatureData, fileData, accessToken, AI/NFe tokens) including nested objects/arrays.
- UPDATE diff-only (old vs new).
- Request context (IP X-Forwarded-For aware, User-Agent, session info).

**Audited modules**: auth (LOGIN/LOGOUT/LOGIN_FAILED), clients (CRUD + VIEW + patient_notes + medical_documents + portal_access), appointments (CRUD + cancel), team_members (CRUD), attendance_records (CRUD + VIEW), cash_register_sessions (open/close), cash_register_transactions (CRUD), signed_documents (CREATE), clinics (CREATE), users (CREATE), patient-portal (LOGIN/LOGOUT/OTP_SENT/OTP_VERIFIED/SIGNUP/PORTAL_ACCESS_BLOCKED + VIEW on documents/appointments).

**LGPD Read Audit (VIEW)**:
- `GET /api/clients/:id` — scope: default
- `GET /api/clients/:id/history` — scope: history
- `GET /api/clients/:id/portal-access` — scope: portal_access
- `GET /api/clients/:clientId/notes` — scope: list
- `GET /api/attendance-records/:appointmentId`
- `GET /api/attendance-records/last-session/:clientId` — scope: last_session
- `GET /api/medical-documents/:clientId` — scope: list
- `GET /api/medical-documents/download/:id` — scope: download
- `GET /api/consultation-recordings/client/:clientId` — scope: consultation_recordings
- `GET /api/consultation-recordings/:id` — scope: consultation_recording

**Query endpoint**: `GET /api/audit-logs` — admin/master only, clinic-scoped for admins, filters (entity, action, userId, entityId, startDate, endDate), paginated (max 200/page).

**Indices**: clinic+created_at, entity+entityId, action, user_id.

## Authentication

Four roles: `master`, `admin`, `user`, `doctor`. Admins/users in `users` table; doctors/team-members with login in `team_members`. Express sessions stored in PostgreSQL (or Redis when configured). Doctors restricted to Agenda, Prontuário, Pacientes.

**Global auth middleware** (`server/middleware/require-auth.ts`): deny-by-default on all `/api/*`. Allowlisted: `/api/auth/*`, `/api/public/*`, `/api/patient-portal/*` (own middleware), `/api/stripe/webhook`, `/api/v1/*` (API key), `/api/videochamada/*` (HMAC token), `/api/cancel-appointment-reminder`, `/confirmar-agenda`, `/cancelar-agenda`. Non-API SPA paths pass through.

**Socket.IO CORS**: origin allowlist via `ALLOWED_ORIGINS` env (comma-separated). Dev allows localhost + `.replit.dev`. Prod defaults to `https://sistema.vissmed.com.br`.

## Security Middleware

### Rate Limiters (`server/middleware/rate-limiter.ts`)
8 limiters; Redis store when `REDIS_URL` is set (global across instances), in-memory fallback:
- `authLimiter` (10/15min by IP)
- `authLimiterByUsername` (5 failed/15min by username)
- `aiLimiter` (20/min by clinicId)
- `publicLimiter` (30/15min by IP) — applied to all `/api/public/*`
- `apiV1Limiter` (100/15min by API key)
- `apiV1WriteLimiter` (30/min by API key, write methods only)
- `globalApiLimiter` (200/min by IP)
- `clinicLimiter` (300/min by clinicId)

Plus patient-portal limiters: `patientAuthLimiter`, `patientOtpLimiter`, `patientApiLimiter`.

### Video Call Token (`server/middleware/video-token.ts`)
HMAC-SHA256 tokens for patient access to `/api/videochamada/*`. Tokens expire every 10 min (epoch windows + 1-window grace). Authenticated sessions also pass clinic ownership check (`appointment.clinicId === req.session.user.clinicId`). Token endpoint: `GET /api/videochamada/token/:roomId` requires auth + ownership.

### Anti-Enumeration
All ownership-failed 404s use `RESOURCE_NOT_FOUND = { error: "Recurso não encontrado" }` (`server/modules/shared.ts`). Public endpoints hardened: `appointment-payment-status` and `pending-telemedicine` require `session_id`; TV panel validates clinic active + panel config.

### Suspicious Access Auditing
`auditSuspiciousAccess(req, entity, id, "OWNERSHIP_FAILED")` called at all 39 ownership-check failure points. Fire-and-forget via `setImmediate`.

### Helmet (Production)
- CSP restricts script/style/font/image/connect/frame sources (allows Stripe, Google Fonts).
- HSTS 1y, includeSubDomains, preload (prod only).
- X-Frame-Options DENY, X-Content-Type-Options nosniff, Referrer-Policy strict-origin-when-cross-origin, X-Permitted-Cross-Domain-Policies none.
- CSP disabled in dev for Vite HMR.

## Redis Integration (Multi-Instance Ready)

When `REDIS_URL` set, the following use Redis (otherwise fall back to in-memory/PostgreSQL):

| Concern | Redis usage | Fallback |
|---|---|---|
| Session store | `connect-redis` | `connect-pg-simple` (`user_sessions` table) |
| Rate limiting | `rate-limit-redis` (8 limiters) | in-memory per-instance |
| Socket.IO adapter | `@socket.io/redis-adapter` | single-instance |
| Video room presence | SETs `room:patients:{roomId}`, `room:doctors:{roomId}` (24h TTL) | in-memory Maps |
| Notification dedup | `SET NX EX` `notif:lock:{id}` (5min) | in-memory Set |
| Waitlist retry lock | `SET NX EX` `waitlist:retry:lock` (2min) | in-memory bool |
| Waitlist sync lock | `SET NX EX` `waitlist:sync:{id}` (5min) | in-memory Set |
| Psychology AI cache | `psych:cache:{clientId}` (24h TTL) | in-memory Map |
| Cash register sync throttle | `cash:sync:{sessionId}` (60s TTL) | in-memory Map |
| Cron leader election | `SET NX EX` `cron:lock:{name}` | runs on all instances |
| Dashboard cache | `dashboard:{clinicId}:{startDate}:{endDate}` (30s TTL) | none |
| Feature flags | `app:feature_flags` (5s local cache) | in-memory |

Config: `server/redis.ts` (lazy connection, 5 retries, pub/sub for Socket.IO).

## BullMQ Async Job Processing

When Redis available, heavy AI ops (transcription, TTS) are async. Otherwise inline (no behavior change).
- `server/queue/index.ts` — Queue/Worker factory: `addJob`, `getJobStatus`, `shutdownQueues`.
- `server/queue/workers.ts` — `initWorkers()` for `ai:transcription` (concurrency 2), `ai:tts` (concurrency 2).
- 3 retries, 2s exp backoff base, keep 100 completed / 50 failed.
- Status endpoint: `GET /api/jobs/:queueName/:jobId` → `{ status, result?, error? }`.
- Audio transcription POST returns `202 { jobId, recordingId, status: "processing" }` when queued.

## Distributed Locking

`server/utils/distributed-lock.ts` — `withLock(key, ttlSeconds, fn)` via Redis SET NX EX + Lua release. Direct execution fallback.
- Patient credits: all read-modify-write ops in appointment create/update/cancel use `credit:lock:{clientId}` (10s TTL).

## Cron Jobs (Leader-Elected)

- Cash register sync (`*/2 * * * *`) — `syncCashRegisterWithAppointments` (`server/modules/finance.ts`).
- No-show auto-update (every 5 min).
- Appointment confirmation/reminder windows (per clinic).

## Production Readiness

- `GET /healthz` — liveness (always 200 if process running).
- `GET /readyz` — DB + Redis (when configured); 503 if unhealthy.
- Graceful shutdown SIGTERM/SIGINT: Socket.IO → HTTP → BullMQ → Redis → DB pool; 15s force-exit.
- Both bypass auth + rate limiting.

## Structured Logging (`server/logger.ts`)
- Production: JSON to stdout/stderr (timestamp, level, message, source, extras).
- Development: human-readable with timestamp + source prefix.
- All `server/index.ts` log calls route through it.
- Sensitive endpoint response bodies excluded from request logs (clients, attendance records, patient notes, medical documents, consultation recordings).

## Monitoring & Alerting (`server/monitoring.ts`)
- `GET /metrics` — JSON dashboard.
- `GET /metrics/prometheus` — Prometheus text format.
- Webhook alerts via `ALERT_WEBHOOK_URL` (auto-detects Slack/Discord): SUSPICIOUS_ACCESS (≥5/min), HIGH_ERROR_RATE (≥50%), READINESS_FAILURE.
- Both bypass auth.

## Feature Flags (`server/feature-flags.ts`)
Runtime toggles, no redeploy. Storage Redis `app:feature_flags` (5s local cache) + in-memory fallback. `initFlags()` runs **before** `httpServer.listen()`.
- `maintenanceMode` — blocks all `/api/*` (except auth + master), 503.
- `disableAi` — disables AI endpoints.
- `disableWhatsapp` — disables WhatsApp notifications.
- `disablePublicBooking` — disables public appointment creation.
- Endpoints: `GET/PUT /api/master/feature-flags`, `POST /api/master/feature-flags/reset`. All audit-logged.

## Backup & Recovery
- `scripts/backup.sh` — pg_dump → gzip, configurable retention (default 7d).
- `scripts/restore.sh` — interactive, confirmation required.
- Deploy/rollback: `docs/DEPLOY-ROLLBACK.md`.

## Patient Portal — Implementation Detail

Patient-facing self-service portal (one per clinic). Routes: `/p/:clinicSlug` (login), `/p/:clinicSlug/portal/*` (authenticated).

### Auth Flow
email → OTP (6 digits, `patient_email_otps`) → CPF check → branches:
- `existing_account` → login (username + password)
- `existing_no_account` → setup credentials (suggested username)
- `new` → full signup with LGPD consent
- `existing_email_mismatch` → blocked (anti-takeover)

Subsequent logins: clinicId + username + password (bcrypt). Forgot-password also via OTP — **only allowed when `portalEmailVerified = true`** (anti-takeover defense after admin email changes).

### Schema Additions
- `clients`: `portalEmail`, `portalEmailVerified`, `portalUsername`, `portalPasswordHash`, `portalLastAccess`, `portalAccessEnabled`, `portalLgpdAcceptedAt`, `portalLgpdVersion`.
- New tables: `patient_email_otps`, `patient_lgpd_requests`.
- Session field: `req.session.patient` (coexists with admin `req.session.user`).

### Backend Modules (`server/modules/patient-portal/`)
`auth`, `me`, `appointments`, `documents`, `finance` (NFS-e self-emit via Focus NFe homologação), `credits` (Stripe top-up + cancel-with-refund), `notifications`, `lgpd` (export/deletion + access log + consents), `helpers`, `index`.

### Anti-Takeover (CPF + Email-On-File)
`setup-credentials` only activates a portal account when the OTP-verified email matches the patient's `email` or `portalEmail` already on file at the clinic. Mismatch returns `existing_email_mismatch` (cpf-check) or 403 (setup) and audits `PORTAL_ACCESS_BLOCKED`. Patients without registered email must have it added by the clinic. Defense-in-depth: enforced at both cpf-check and setup-credentials.

### Admin Portal Access Tab (Pacientes modal)
Tab "Acesso ao Portal" allows clinic to:
- View status (enabled, has password, last access, LGPD acceptance).
- Toggle access enabled/disabled.
- Edit `portalEmail` / `portalUsername` (uniqueness checked per clinic; email change resets `portalEmailVerified`).
- Reset password (bcrypt 12, auto-suggests username if missing).
- Revoke (clears hash + disables, audits `PORTAL_ACCESS_BLOCKED`).

Backend: `GET/PATCH /api/clients/:id/portal-access`, `POST /api/clients/:id/portal-access/reset-password`, `POST /api/clients/:id/portal-access/revoke` (all in `server/modules/clients.ts`).

### Frontend (`client/src/pages/patient-portal/`)
`login`, `layout`, `home`, `consultas`, `documentos`, `financeiro`, `creditos`, `agendar`, `perfil`, `notificacoes`, `privacidade`. Auth via `usePatient()` hook. Booking flow embedded inline in portal (`agendar.tsx` renders `<PublicBookingPage embedded prefilled={...}/>`).

### Security
Dedicated rate limiters, `requirePatientAuth` middleware, anti-enumeration (always 200 on `otp/start`), full audit, distributed lock on credit ops (`credit:lock:{clientId}`), idempotent Stripe webhook branch (`patient_credit_topup` keyed by `session.id`).

### Mailer (`server/mailer.ts`)
Resend adapter (when `RESEND_API_KEY` + `EMAIL_FROM` set), console fallback in dev. Templates: `otpEmail`, `passwordResetEmail`, `welcomeEmail`.

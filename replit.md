# Vissmed - Medical Clinic Management Platform

## Overview
Vissmed is a medical clinic management platform designed for Brazilian healthcare providers. It offers comprehensive features for appointment scheduling, patient management, and administrative tasks through a modern, React-based dashboard. The platform aims to streamline clinic operations, enhance patient engagement, and provide robust tools for efficient healthcare delivery, leveraging a full-stack TypeScript architecture with an Express backend, React frontend, and PostgreSQL database. Key capabilities include telemedicine, AI-powered consultation analysis, WhatsApp integration for patient communication, public booking, and a TV panel for patient flow management.

## User Preferences
- **Preferred communication style**: Simple, everyday language.
- **Language**: Always respond in Portuguese (pt-BR).
- **Primary Brand Color**: #4a9f91 (teal), hover: #5cc4b3
- **Buttons**: All buttons use `rounded-full` styling
- **Status Badges**: Text-only without backgrounds or borders
- **Dates**: Brazilian format (dd/MM/yyyy) with ptBR locale
- **Modal Footers**: Buttons must fill the entire footer width using `flex-1` class
  - Pattern: `<DialogFooter className="flex gap-3 sm:flex-row">` with `flex-1` on each button
  - Same pattern for AlertDialogFooter
- **Tab Layout**: Scrollable content with fixed footer using flex layout:
  - Container: `flex flex-col h-full min-h-0`
  - Content area: `flex-1 min-h-0 overflow-y-auto`
  - Footer: `shrink-0 bg-white py-3 px-6 border-t`
- **Link Sharing**: Always use the in-house URL shortener (`POST /api/short-links` → returns `{ code, shortUrl }`, public redirect at `/s/:code`). Never use third-party shorteners like TinyURL/Bitly. Table: `short_links`. Module: `server/modules/short-links.ts`.
- **File Input**: Use custom button with Portuguese text instead of native input
  - Button text: "Escolher Arquivo"
  - Empty state: "Nenhum arquivo selecionado"
- **Responsive Breakpoints**: Only 2 layouts allowed — mobile (<768px) and desktop (≥768px)
  - Use only `md:` prefix for responsive classes (maps to 768px in Tailwind)
  - Do NOT use `sm:` (640px), `lg:` (1024px), or `xl:` (1280px) breakpoints in page/component layouts
  - Exception: `sm:max-w-` in shadcn/ui DialogContent is acceptable (controls modal max-width)
  - Mobile detection hook: `use-mobile.tsx` with MOBILE_BREAKPOINT = 768
- **Dashboard Desktop Layout**: Cards container uses `width: min(48rem, 46vw)` for proportional scaling
  - Buttons positioned with `3vw` from edges, footer with `3vw` padding

## System Architecture

### Frontend
The frontend is built with React 18 and TypeScript, using Wouter for routing and TanStack React Query for server state management. UI components are sourced from shadcn/ui, based on Radix UI primitives, styled with Tailwind CSS v4 and Framer Motion for animations.

### Backend
The backend utilizes Express.js with TypeScript, serving a RESTful API under the `/api` prefix. Zod schemas are employed for request validation, integrated with Drizzle ORM.

**Route Architecture**: Routes are modularized into `server/modules/` (11 domain modules + shared utilities). The orchestrator `server/routes.ts` (~145 lines) registers all modules and handles the Stripe webhook callback. Each module exports a `register<Domain>Routes(app: Express)` function:

| Module | File | Routes | Domain |
|--------|------|--------|--------|
| auth | `server/modules/auth.ts` | 13 | Login, register, profile, avatar, clinic settings/modules |
| appointments | `server/modules/appointments.ts` | 9 | CRUD, checkout, cancel, recall |
| team | `server/modules/team.ts` | 17 | Team CRUD, schedule presets, convenios, availability |
| clients | `server/modules/clients.ts` | 13 | Client CRUD, patient notes, medical documents |
| clinical | `server/modules/clinical.ts` | 20 | Attendance records, psychology AI, TTS, recordings, doctor breaks, credits |
| waitlist | `server/modules/waitlist.ts` | 10 | Waitlist CRUD, notifications |
| finance | `server/modules/finance.ts` | 23 | Financial reports, cash register, NFS-e, payment fees, medications |
| master | `server/modules/master.ts` | 14 | Master admin (clinics, impersonate, payments) |
| whatsapp | `server/modules/whatsapp.ts` | 11 | WhatsApp config, appointment reminders |
| public | `server/modules/public.ts` | 15 | Public booking, confirmation/cancellation pages, TV panel |
| misc | `server/modules/misc.ts` | 16 | Video calls, signatures, TV panel config, patient credits |
| shared | `server/modules/shared.ts` | — | AI client (callAi), HTML templates, utilities |

### Data Storage
PostgreSQL serves as the primary database, managed by Drizzle ORM. Database schemas are defined in `shared/schema.ts`, and migrations are handled via drizzle-kit. **Database connection is centralized** in `server/db/pool.ts` (single Pool, max 50 connections) and `server/db/drizzle.ts` (single Drizzle instance). All modules import from these files — no direct `pg` imports elsewhere.

**Referential Integrity (FK Constraints)**: All 23 tables with `clinicId` have FK constraints referencing `clinics.id`. Cross-table relationships (e.g., `appointments → clients`, `attendance_records → appointments`, `patient_notes → clients`) are enforced with appropriate ON DELETE rules:
- **RESTRICT**: `clinics` (from users, team_members, clients, appointments, convenios, doctor_signatures, signed_documents, payment_transfers, patient_credits, cash_register_sessions, cash_register_transactions) — prevents accidental clinic deletion
- **CASCADE**: Operational/config data (waiting_list, waitlist_notifications, doctor_breaks, sent_reminders, sent_confirmations, whatsapp_*, appointment_reminders, tv_panel_configs, api_keys, payment_method_fees, work_schedule_presets, pending_telemedicine) — auto-cleanup when parent deleted
- **SET NULL**: Optional references (appointments.client_id, clients.preferred_doctor_id, attendance_records.doctor_id, medical_documents.doctor_id, consultation_recordings.*, signed_documents.medical_document_id, cash_register_transactions.appointment_id, patient_credits.appointment_id)
- Session store table `user_sessions` (connect-pg-simple) is declared in schema to prevent Drizzle from dropping it

### Audit Logging (LGPD Compliance)
The `audit_logs` table stores all CUD operations across the system for LGPD compliance. Implementation in `server/audit.ts` provides:
- **Async non-blocking**: Uses `setImmediate` for fire-and-forget writes
- **Deep redaction**: Recursively sanitizes sensitive fields (password, signatureData, fileData, accessToken, AI/NFe tokens) in nested objects/arrays
- **Diff-only storage**: UPDATE actions store only changed fields (old vs new)
- **Request context extraction**: IP (X-Forwarded-For aware), User-Agent, user session info

**Audited modules**: auth (LOGIN/LOGOUT/LOGIN_FAILED), clients (CRUD + VIEW + patient_notes + medical_documents), appointments (CRUD + cancel), team_members (CRUD), attendance_records (CRUD + VIEW), cash_register_sessions (open/close), cash_register_transactions (CRUD), signed_documents (CREATE), clinics (CREATE), users (CREATE)

**LGPD Read Audit (VIEW)**: All sensitive patient data read endpoints log `VIEW` events with scope metadata:
- `GET /api/clients/:id` → VIEW clients (scope: default)
- `GET /api/clients/:id/history` → VIEW clients (scope: history)
- `GET /api/clients/:clientId/notes` → VIEW patient_notes (scope: list)
- `GET /api/attendance-records/:appointmentId` → VIEW attendance_records
- `GET /api/attendance-records/last-session/:clientId` → VIEW attendance_records (scope: last_session)
- `GET /api/medical-documents/:clientId` → VIEW medical_documents (scope: list)
- `GET /api/medical-documents/download/:id` → VIEW medical_documents (scope: download)
- `GET /api/consultation-recordings/client/:clientId` → VIEW clients (scope: consultation_recordings)
- `GET /api/consultation-recordings/:id` → VIEW attendance_records (scope: consultation_recording)

**Query endpoint**: `GET /api/audit-logs` — admin/master only, clinic-scoped for admins, supports filters (entity, action, userId, entityId, startDate, endDate), paginated (max 200/page)

**Performance indices**: clinic+created_at, entity+entityId, action, user_id

### Multi-Tenant Isolation (IDOR Fix)
All storage methods and route handlers enforce clinic-level data isolation. Pattern:
- **Tables with clinicId**: Storage methods accept optional `clinicId` parameter and add `eq(table.clinicId, clinicId)` to query conditions. Optional so cron jobs/system operations continue working.
- **Tables without clinicId** (attendance_records, patient_notes, medical_documents): Parent ownership verification via join — e.g., attendance record → appointment → clinic match.
- **Route handlers**: Pass `req.session.user?.clinicId` to all storage calls. Master users (null clinicId) bypass isolation.
- **Defense-in-depth**: Storage + route both check, so even if route is bypassed, storage blocks cross-tenant access.
- **Affected modules**: appointments, clients, team, clinical, finance, waitlist, whatsapp, api-v1, misc

### Redis Integration (Multi-Instance Ready)
The system is prepared for horizontal scaling via Redis. When `REDIS_URL` is set, the following use Redis; otherwise they fall back to in-memory/PostgreSQL:

- **Session store**: `connect-redis` (fallback: `connect-pg-simple` with `user_sessions` table)
- **Rate limiting**: `rate-limit-redis` store for all 6 limiters (fallback: in-memory per-instance)
- **Socket.IO adapter**: `@socket.io/redis-adapter` for cross-instance event broadcasting (fallback: single-instance)
- **Video room presence**: Redis SETs (`room:patients:{roomId}`, `room:doctors:{roomId}`) with 24h TTL (fallback: in-memory Maps)
- **Notification dedup lock**: Redis `SET NX EX` per notification ID (`notif:lock:{id}`, 5-min TTL) — atomic, no race conditions (fallback: in-memory Set)
- **Waitlist retry lock**: Redis `SET NX EX` (`waitlist:retry:lock`, 2-min TTL) — prevents concurrent retry loops across instances (fallback: in-memory boolean)
- **Waitlist sync lock**: Redis `SET NX EX` per entry (`waitlist:sync:{id}`, 5-min TTL) — prevents concurrent sync operations (fallback: in-memory Set)
- **Psychology AI cache**: Redis key per client (`psych:cache:{clientId}`, 24h TTL) — avoids redundant AI calls/costs across instances (fallback: in-memory Map)
- **Cash register sync throttle**: Redis key per session (`cash:sync:{sessionId}`, 60s TTL) — shared cooldown across instances (fallback: in-memory Map)
- **Cron leader election**: Redis `SET NX EX` per job (`cron:lock:{name}`) — ensures each cron job runs on only one instance per cycle (fallback: runs on all instances)

**Config**: `server/redis.ts` — shared Redis client module with lazy connection, auto-retry (5 attempts), pub/sub clients for Socket.IO adapter.

### BullMQ Async Job Processing
When Redis is available, heavy AI operations (transcription, TTS) are processed asynchronously via BullMQ queues. Infrastructure in `server/queue/`:
- `server/queue/index.ts` — Queue/Worker factory, `addJob()`, `getJobStatus()`, graceful `shutdownQueues()`
- `server/queue/workers.ts` — `initWorkers()` registers workers for `ai:transcription` (concurrency 2) and `ai:tts` (concurrency 2)
- **Fallback**: When Redis is not configured, all processing runs synchronously inline (no behavior change)
- **Job status endpoint**: `GET /api/jobs/:queueName/:jobId` returns `{ status, result?, error? }`
- **Audio transcription**: POST returns `202 { jobId, recordingId, status: "processing" }` when queue available; frontend can poll job status
- Workers: 3 retry attempts with exponential backoff (2s base), completed jobs kept 100, failed kept 50

### Distributed Locking
`server/utils/distributed-lock.ts` provides `withLock(key, ttlSeconds, fn)` using Redis SET NX EX + Lua-script release. Falls back to direct execution when Redis unavailable.
- **Patient credits**: All credit read-modify-write operations (`credit:lock:{clientId}`, 10s TTL) in appointment create/update/cancel are wrapped with distributed lock to prevent race conditions

### Dashboard Cache
Redis cache for `/api/dashboard/stats` with 30s TTL, keyed by `dashboard:{clinicId}:{startDate}:{endDate}`. Invalidated on appointment POST/PATCH/DELETE via `invalidateDashboardCache()` using Redis KEYS pattern scan.

### Cash Register Sync
Moved from inline sync on GET `/api/cash-register/current` to cron job (`*/2 * * * *`) that syncs all open cash sessions. Function `syncCashRegisterWithAppointments` exported from `server/modules/finance.ts`.

### Performance Indexes
Migration `0002_performance_indexes.sql` adds 11 indexes on high-traffic query paths (doctor_breaks, consultation_recordings, whatsapp_messages, patient_notes, users, cash_register_transactions, waiting_list).

### Production Readiness
- **Healthcheck**: `GET /healthz` — liveness probe (always 200 if process running)
- **Readiness**: `GET /readyz` — checks DB pool connectivity + Redis (if configured); returns 503 if unhealthy
- **Graceful shutdown**: SIGTERM/SIGINT handlers close Socket.IO → HTTP server → BullMQ queues → Redis → DB pool; 15s force-exit timeout
- Both endpoints bypass auth middleware and rate limiting

### Structured Logging
`server/logger.ts` provides structured logging:
- **Production**: JSON output to stdout/stderr (timestamp, level, message, source, extras)
- **Development**: Human-readable format with timestamp + source prefix
- All `server/index.ts` log calls route through the structured logger
- Sensitive endpoint response bodies are excluded from request logs (clients, attendance records, patient notes, medical documents, consultation recordings)

### Security Headers (Helmet)
Production security headers enforced via helmet:
- **CSP**: Restricts script/style/font/image/connect/frame sources (allows Stripe, Google Fonts)
- **HSTS**: 1 year, includeSubDomains, preload (production only)
- **X-Frame-Options**: DENY
- **X-Content-Type-Options**: nosniff
- **Referrer-Policy**: strict-origin-when-cross-origin
- **X-Permitted-Cross-Domain-Policies**: none
- CSP disabled in development for Vite HMR compatibility

### Security Middleware
Rate limiting is configured in `server/middleware/rate-limiter.ts` with 8 limiters: `authLimiter` (10/15min by IP), `authLimiterByUsername` (5 failed/15min by username), `aiLimiter` (20/min by clinicId), `publicLimiter` (30/15min by IP), `apiV1Limiter` (100/15min by API key), `apiV1WriteLimiter` (30/min by API key, POST/PUT/PATCH/DELETE only), `globalApiLimiter` (200/min by IP), `clinicLimiter` (300/min by clinicId). All limiters use Redis store when `REDIS_URL` is configured (global rate limits across instances). AI-consuming routes are protected with `aiLimiter` keyed by clinicId. All `/api/public/*` routes use `publicLimiter` via prefix middleware. API V1 write operations have an additional stricter limiter.

**Video Call Token Middleware** (`server/middleware/video-token.ts`): HMAC-SHA256 tokens for patient access to `/api/videochamada/*` routes. Tokens expire every 10 minutes (epoch-based windows with 1-window grace period). Authenticated sessions also undergo clinic ownership verification — `appointment.clinicId === req.session.user.clinicId`. Token generation endpoint (`GET /api/videochamada/token/:roomId`) requires authentication + appointment ownership.

**Anti-Enumeration**: All ownership-failed 404 responses use a single constant `RESOURCE_NOT_FOUND = { error: "Recurso não encontrado" }` from `server/modules/shared.ts`. No entity-specific error messages that could reveal resource existence. Public endpoints hardened: `appointment-payment-status` and `pending-telemedicine` require `session_id` query param; TV panel endpoint validates clinic active status and panel config existence.

**Suspicious Access Auditing**: `auditSuspiciousAccess(req, entity, id, "OWNERSHIP_FAILED")` is called at all 39 ownership-check failure points across all modules before returning 404. Fire-and-forget via `setImmediate`.

### Monitoring & Alerting
`server/monitoring.ts` tracks real-time request metrics (count, latency, errors per route) with Prometheus export:
- `GET /metrics` — JSON metrics dashboard
- `GET /metrics/prometheus` — Prometheus-compatible text format
- Webhook alerts via `ALERT_WEBHOOK_URL` (auto-detects Slack/Discord): SUSPICIOUS_ACCESS (≥5/min), HIGH_ERROR_RATE (≥50%), READINESS_FAILURE
- Both endpoints bypass auth middleware

### Feature Flags
`server/feature-flags.ts` provides runtime toggles without redeploy. Storage: Redis key `app:feature_flags` (centralized across instances) with 5-second local cache TTL. Falls back to in-memory when Redis unavailable. `initFlags()` called **before** `httpServer.listen()` to ensure flags are loaded before accepting requests.
- `maintenanceMode` — blocks all API endpoints (except auth + master), returns 503
- `disableAi` — disables AI endpoints
- `disableWhatsapp` — disables WhatsApp notifications
- `disablePublicBooking` — disables public appointment creation
- Master admin endpoints: `GET/PUT /api/master/feature-flags`, `POST /api/master/feature-flags/reset`
- All flag changes are audit-logged

### Backup & Recovery
- `scripts/backup.sh` — pg_dump → gzip with configurable retention (default 7 days)
- `scripts/restore.sh` — interactive restore with confirmation required
- Deploy/rollback strategy documented in `docs/DEPLOY-ROLLBACK.md`

### Authentication
The system supports four user roles (`master`, `admin`, `user`, `doctor`), with admin users in the `users` table and doctors/team members with login access in `teamMembers`. Authentication uses Express sessions with PostgreSQL for session storage. Doctor access is restricted to specific modules (Agenda, Prontuário, Pacientes).

**Global auth middleware** (`server/middleware/require-auth.ts`) enforces deny-by-default: all `/api/*` routes require authentication unless explicitly allowlisted. Public paths: `/api/auth/*`, `/api/public/*`, `/api/stripe/webhook`, `/api/v1/*` (API key auth), `/api/videochamada/*` (patient access), `/api/cancel-appointment-reminder`, `/confirmar-agenda`, `/cancelar-agenda`. Non-API paths (SPA routes, static assets) pass through.

**Socket.IO CORS** uses an origin allowlist (configurable via `ALLOWED_ORIGINS` env var, comma-separated). In development, allows localhost and `.replit.dev`. In production, defaults to `https://sistema.vissmed.com.br`. When `REDIS_URL` is set, Socket.IO uses `@socket.io/redis-adapter` for cross-instance event broadcasting.

### Key Design Patterns
- **Shared Types**: Database schema definitions are shared between frontend and backend in the `shared/` directory.
- **Path Aliases**: `@/` for client source and `@shared/` for shared code.
- **Component Structure**: UI primitives in `components/ui/` and feature-specific components in `components/`.

### Core Features
- **Public Booking System**: Allows patients to schedule appointments online through a public interface (`/agendar/:clinicId`).
- **TV Panel (Painel de Atendimento)**: A public-facing display (`/painel/:clinicId`) for managing and showing patient queues, with configurable messages and branding. Patient names are masked for privacy.
- **Patient Credits System**: Manages patient credit transactions, including payments, consumption, and refunds, integrated with appointment statuses.
- **Cash Register (Fluxo de Caixa)**: Full cash register system with open/close sessions, entries (suprimento, pagamento, avulso), withdrawals (sangria, retirada, despesa), session history, and balance tracking. Tables: `cash_register_sessions`, `cash_register_transactions`. Accessed via fullscreen dialog from the Financeiro page.
- **Payment Transfers (Repasses) System**: Facilitates the transfer of online payment funds to clinics, with master dashboard oversight and fee calculations.
- **Plan System**: Defines different subscription tiers (Básico, Premium, Enterprise) with varying limits on team members, admin users, and module access.

## External Dependencies

### Database
- **PostgreSQL**: Primary data store.
- **Drizzle ORM**: Type-safe database queries and schema management.

### UI & Styling
- **Radix UI**: Headless component primitives.
- **shadcn/ui**: Pre-styled component library.
- **Lucide React**: Icon library.
- **Tailwind CSS**: Utility-first CSS framework.

### Build & Development
- **Vite**: Frontend build tool.
- **esbuild**: Server bundling.
- **TypeScript**: Full-stack type safety.

### Data Fetching
- **TanStack React Query**: Server state management and caching.
- **Native fetch**: HTTP client for API requests.

### Payment Gateway
- **Stripe Integration**: Used for telemedicine appointment payments (PIX, card) via Stripe Checkout. Webhooks handle payment confirmation and appointment creation.

### AI Integration
- **Gemini AI**: Per-clinic API keys stored in clinics table (`aiConsultationToken`, `aiPsychologyToken`). Each clinic must have its own Gemini API key configured in the Master Dashboard to enable AI features. The `aiConsultationToken` is used for consultation recording/transcription and medication validation. The `aiPsychologyToken` is used for psychology progress analysis. Without configured tokens, AI features return an error message.

### NFS-e Integration
- **Focus NFe**: Per-clinic tokens stored in `focusNfeToken` column. Each clinic must have its own Focus NFe token configured in the Master Dashboard. Used for NFS-e emission via Focus NFe API (homologation: `https://homologacao.focusnfe.com.br/v2`).

### Communication
- **WhatsApp Integration**: Vissmed WhatsApp Cloud API proxy for sending automated messages (waitlist, new appointment, confirmation, reminder). Configurable templates and retry logic.

## Patient Portal (`/p/:clinicSlug`)
Patient-facing self-service portal, per clinic. Routes: login at `/p/:clinicSlug`, authenticated app at `/p/:clinicSlug/portal/*`.

**Auth flow**: email → OTP (6 digits via `patient_email_otps`) → CPF check → branches into `existing_account` (login with username+password), `existing_no_account` (setup credentials with suggested username) or `new` (full signup with LGPD consent). Standard subsequent logins use clinicId+username+password (bcrypt). Forgot-password also uses OTP.

**Backend modules** (`server/modules/patient-portal/`): `auth`, `me`, `appointments`, `documents`, `finance` (NFS-e self-emit via Focus NFe homologação), `credits` (Stripe top-up + cancel-with-refund), `notifications`, `lgpd` (export/deletion requests + access log + consents), `helpers`, `index`.

**Schema**: `clients` extended with `portalEmail`, `portalEmailVerified`, `portalUsername`, `portalPasswordHash`, `portalLastAccess`, `portalAccessEnabled`, `portalLgpdAcceptedAt`, `portalLgpdVersion`. New tables: `patient_email_otps`, `patient_lgpd_requests`. Session field `req.session.patient` (coexists with admin session).

**Security**: dedicated rate limiters (`patientAuthLimiter`, `patientOtpLimiter`, `patientApiLimiter`), `requirePatientAuth` middleware, anti-enumeration (always 200 on `otp/start`), full audit (LOGIN/LOGOUT/OTP_SENT/OTP_VERIFIED/SIGNUP/PORTAL_ACCESS_BLOCKED + VIEW on documents/appointments), distributed lock on credit operations (`credit:lock:{clientId}`), idempotent Stripe webhook branch (`patient_credit_topup` keyed by `session.id`).

**Anti-takeover (CPF + email-on-file)**: `setup-credentials` only activates a portal account for an existing patient when the OTP-verified email matches the patient's `email` or `portalEmail` already on file at the clinic. Mismatch returns `existing_email_mismatch` (cpf-check) or 403 (setup) and audits `PORTAL_ACCESS_BLOCKED`. Patients without a registered email must have it added by the clinic before they can self-enroll. Defense-in-depth: check is enforced both at cpf-check (UX) and setup-credentials (final gate).

**Migrations**: `server/db/migrations/0003_patient_portal.sql` provisions `clients.portal_*` columns, `patient_email_otps`, `patient_lgpd_requests`, and supporting indexes (idempotent — safe to re-run).

**Mailer**: `server/mailer.ts` — Resend adapter (when `RESEND_API_KEY` + `EMAIL_FROM` set), console fallback in dev. Templates: `otpEmail`, `passwordResetEmail`, `welcomeEmail`.

**Frontend** (`client/src/pages/patient-portal/`): `login`, `layout`, `home`, `consultas`, `documentos`, `financeiro`, `creditos`, `agendar`, `perfil`, `notificacoes`, `privacidade`. Auth via `usePatient()` hook.

**Share link**: dashboard "Pacientes" card shares the portal URL (`/p/:clinicSlug`) through the in-house shortener, separate from the agenda share.
# Vissmed — Medical Clinic Management Platform

## Overview
Vissmed is a medical clinic management SaaS for Brazilian healthcare providers. Full-stack TypeScript: **React 18** (Vite, Wouter, TanStack Query, shadcn/ui + Tailwind v4) on the frontend; **Express + Drizzle ORM + PostgreSQL** on the backend. Key capabilities: appointment scheduling, electronic medical records, telemedicine, AI-powered consultation analysis (Gemini), WhatsApp integration, public booking, TV panel, financials with Brazilian NFS-e (Focus NFe), Stripe payments, cash register, and a patient self-service portal.

For deep technical reference (modules, security, Redis, audit, FKs, jobs, etc.), see **`docs/ARCHITECTURE.md`**. For deploy/rollback, see **`docs/DEPLOY-ROLLBACK.md`**.

## User Preferences
- **Communication style**: simple, everyday language.
- **Language**: always respond in Portuguese (pt-BR).
- **Primary brand color**: `#4a9f91` (teal), hover `#5cc4b3`.
- **Buttons**: all `rounded-full`.
- **Inputs**: all `rounded-full` (default in `client/src/components/ui/input.tsx`).
- **Status badges**: text-only, no backgrounds or borders.
- **Dates**: Brazilian format `dd/MM/yyyy` with `ptBR` locale.
- **Modal footers**: buttons fill the full footer width — `<DialogFooter className="flex gap-3 sm:flex-row">` with `flex-1` on each button (same for `AlertDialogFooter`).
- **Tab layout**: scrollable content with fixed footer using flex:
  - Container: `flex flex-col h-full min-h-0`
  - Content: `flex-1 min-h-0 overflow-y-auto`
  - Footer: `shrink-0 bg-white py-3 px-6 border-t`
- **Link sharing**: always use the in-house URL shortener (`POST /api/short-links` → `{ code, shortUrl }`, redirect at `/s/:code`). Never TinyURL/Bitly. Table: `short_links`. Module: `server/modules/short-links.ts`.
- **File input**: custom button in Portuguese ("Escolher Arquivo" / "Nenhum arquivo selecionado") instead of the native input.
- **Responsive breakpoints**: only 2 layouts — mobile (<768px) and desktop (≥768px). Use only the `md:` prefix (768px). Do **not** use `sm:`, `lg:`, `xl:` for layout. Exception: `sm:max-w-` in shadcn `DialogContent`. Hook: `use-mobile.tsx` with `MOBILE_BREAKPOINT = 768`.
- **Dashboard desktop layout**: cards container `width: min(48rem, 46vw)`; buttons `3vw` from edges; footer `3vw` padding.
- **Sem círculos decorativos**: nunca usar "bolas"/círculos decorativos absolutos como ornamento visual em cards (ex: `absolute -top-X -right-X w-X h-X rounded-full bg-white/10`). Manter superfícies limpas, sem ornamentos abstratos.

## Architecture (Summary)

### Frontend
React 18 + TypeScript, Wouter routing, TanStack React Query, shadcn/ui (Radix), Tailwind CSS v4, Framer Motion. Path aliases: `@/` (client) and `@shared/` (shared).

### Backend
Express + TypeScript, RESTful API under `/api`. Zod validation. Routes modularized into 11 domain modules under `server/modules/` + patient-portal subroutes. Orchestrator `server/routes.ts` registers everything. See `docs/ARCHITECTURE.md` for the full module table.

### Database
PostgreSQL + Drizzle ORM. Schemas in `shared/schema.ts`. Connection centralized in `server/db/pool.ts` (max 50) and `server/db/drizzle.ts`. FK constraints enforce referential integrity (RESTRICT for clinics, CASCADE for operational data, SET NULL for optional refs).

### Authentication & Authorization
Four roles: `master`, `admin`, `user`, `doctor`. Express sessions (PostgreSQL or Redis). Global deny-by-default middleware on `/api/*` with allowlist for public endpoints. Multi-tenant isolation enforced at storage **and** route layers (defense-in-depth).

### Security & Compliance
- **LGPD audit logging**: all CUD + sensitive VIEW ops audited (async, redacted, diff-only).
- **Rate limiting**: 8 limiters + 3 patient-portal limiters; Redis-backed when configured.
- **Anti-enumeration**: generic 404s; suspicious access auditing.
- **Helmet** with CSP, HSTS, X-Frame-Options DENY (prod).
- **Video tokens**: HMAC-SHA256 with 10-min epoch windows.

### Multi-Instance Readiness
When `REDIS_URL` is set, sessions, rate-limits, Socket.IO, video presence, locks, caches, cron leader election, and feature flags use Redis (with in-memory/Postgres fallback). BullMQ enables async AI job processing.

### Operations
- `GET /healthz`, `GET /readyz` — health/readiness.
- Graceful SIGTERM shutdown.
- `GET /metrics`, `GET /metrics/prometheus` — monitoring.
- Webhook alerts via `ALERT_WEBHOOK_URL` (Slack/Discord auto-detected).
- Backup: `scripts/backup.sh` (pg_dump + gzip).
- Feature flags via master dashboard (no redeploy).

## Core Features
- **Appointment scheduling** with public booking (`/agendar/:clinicSlug`).
- **Electronic medical records** with consultation recording + AI transcription (Gemini, per-clinic key).
- **Telemedicine** (video calls + token auth) integrated with Stripe checkout.
- **WhatsApp messaging** (waitlist, confirmation, reminder) via Vissmed Cloud API proxy.
- **TV Panel** (`/painel/:clinicId`) — patient queue display with masked names.
- **Patient credits** — payments, consumption, refunds, atomic via distributed lock.
- **Cash register (Fluxo de Caixa)** — open/close sessions, transactions, balance.
- **NFS-e** via Focus NFe (per-clinic token).
- **Payment transfers (Repasses)** with master oversight.
- **Plan tiers** (Básico, Premium, Enterprise) with module/limit gating.
- **Patient Portal** (`/p/:clinicSlug`) — see below.

## Patient Portal (`/p/:clinicSlug`)

Patient-facing self-service portal, per clinic. Login at `/p/:clinicSlug`, app at `/p/:clinicSlug/portal/*`.

### Capabilities
- Login by **email + OTP** (6-digit), then CPF check that branches into existing-account login, credentials setup, or full signup with LGPD consent.
- Pages: home, consultas (cancel/confirm/telemedicine), documentos (download with VIEW audit), financeiro (NFS-e self-emission), créditos (Stripe top-up + cancel-with-refund), agendar (booking flow embedded inline with patient data pre-filled), perfil, notificações, privacidade (LGPD export/deletion + access log + consents).

### Anti-Takeover
`setup-credentials` only activates a portal account when the OTP-verified email matches the patient's `email` or `portalEmail` on file at the clinic. Mismatch is blocked and audited (`PORTAL_ACCESS_BLOCKED`). Forgot-password also requires `portalEmailVerified = true` to defend against admin email changes.

### Admin Portal Access Management
Inside the patient detail modal in `/pacientes`, the **"Acesso ao Portal"** tab lets the clinic toggle access, edit email/username (uniqueness validated per clinic), reset password, and revoke access — with full audit.

### Schema
`clients` extended with `portal_email`, `portal_email_verified`, `portal_username`, `portal_password_hash`, `portal_last_access`, `portal_access_enabled`, `portal_lgpd_accepted_at`, `portal_lgpd_version`. New tables: `patient_email_otps`, `patient_lgpd_requests`. Migration: `server/db/migrations/0003_patient_portal.sql` (idempotent).

### Mailer
`server/mailer.ts` — Resend adapter when `RESEND_API_KEY` + `EMAIL_FROM` are set; console fallback in dev. Templates: `otpEmail`, `passwordResetEmail`, `welcomeEmail`.

### Sharing
The dashboard "Pacientes" card shares the portal URL via the in-house shortener.

## External Dependencies

- **PostgreSQL** + **Drizzle ORM** (data store).
- **Stripe** — telemedicine payments and patient credit top-up (PIX + card, via Stripe Checkout). Webhooks handle confirmation and `patient_credit_topup` (idempotent by `session.id`).
- **Gemini AI** — per-clinic tokens (`aiConsultationToken` for consultation/transcription/medication validation; `aiPsychologyToken` for psychology analysis). Configured in the Master Dashboard.
- **Focus NFe** — per-clinic token (`focusNfeToken`); homologation: `https://homologacao.focusnfe.com.br/v2`.
- **WhatsApp** — Vissmed Cloud API proxy with configurable templates and retry logic.
- **Resend** — transactional email (patient portal OTPs, welcome, password reset).
- **shadcn/ui + Radix UI + Lucide React + Tailwind CSS v4** — UI stack.
- **Vite + esbuild + TypeScript** — build/dev tooling.
- **TanStack React Query** — server state.

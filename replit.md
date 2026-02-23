# Vissmed - Medical Clinic Management Platform

## Overview

Vissmed is a medical clinic management platform built for Brazilian healthcare providers. It provides appointment scheduling, patient management, and administrative tools through a modern React-based dashboard interface. The application uses a full-stack TypeScript architecture with Express backend, React frontend, and PostgreSQL database.

## User Preferences

Preferred communication style: Simple, everyday language.
- **Language**: Always respond in Portuguese (pt-BR).

### Design Preferences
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
- **File Input**: Use custom button with Portuguese text instead of native input
  - Button text: "Escolher Arquivo"
  - Empty state: "Nenhum arquivo selecionado"

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight router)
- **State Management**: TanStack React Query for server state
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS v4 with CSS variables for theming
- **Animations**: Framer Motion for UI transitions
- **Build Tool**: Vite with custom plugins for Replit integration

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **Server**: Node.js with HTTP server supporting both API and static file serving
- **API Design**: RESTful endpoints under `/api` prefix
- **Validation**: Zod schemas for request validation (derived from Drizzle schema)

### Data Storage
- **Database**: PostgreSQL
- **ORM**: Drizzle ORM with drizzle-zod for schema-to-validation integration
- **Schema Location**: `shared/schema.ts` contains all database table definitions
- **Migrations**: Managed via drizzle-kit with `db:push` command

### Authentication
- **Users Table**: Admin users stored in `users` table with bcrypt-hashed passwords
- **Doctor Login**: Team members with `hasLogin=true` can authenticate using credentials stored in `teamMembers` table
- **Roles**: Supports 4 roles: `master`, `admin`, `user`, `doctor`
- **Doctor Access Restrictions**: Doctors only see Agenda, Prontuário, and Pacientes modules
- **Session Storage**: Express session with PostgreSQL via connect-pg-simple
- **Pattern**: Context-based auth provider with protected routes

### Key Design Patterns
- **Shared Types**: Schema definitions in `shared/` directory are used by both frontend and backend
- **Path Aliases**: `@/` maps to client source, `@shared/` maps to shared code
- **Component Structure**: UI primitives in `components/ui/`, feature components in `components/`
- **Development vs Production**: Vite dev server with HMR in development, static build in production

### Project Structure
```
├── client/           # React frontend
│   ├── src/
│   │   ├── components/  # UI and feature components
│   │   ├── hooks/       # Custom React hooks
│   │   ├── lib/         # Utilities and query client
│   │   └── pages/       # Page components
├── server/           # Express backend
│   ├── routes.ts     # API route definitions
│   ├── storage.ts    # Database access layer
│   └── index.ts      # Server entry point
├── shared/           # Shared code between client/server
│   └── schema.ts     # Drizzle database schema
└── migrations/       # Database migration files
```

## External Dependencies

### Database
- **PostgreSQL**: Primary database, connection via `DATABASE_URL` environment variable
- **Drizzle ORM**: Type-safe database queries and schema management

### UI Framework
- **Radix UI**: Headless component primitives (dialog, dropdown, tabs, etc.)
- **shadcn/ui**: Pre-styled component library using Radix primitives
- **Lucide React**: Icon library

### Build & Development
- **Vite**: Frontend build tool with React plugin
- **esbuild**: Server bundling for production
- **TypeScript**: Full-stack type safety

### Styling
- **Tailwind CSS**: Utility-first CSS framework
- **tailwindcss-animate**: Animation utilities
- **class-variance-authority**: Component variant management

### Data Fetching
- **TanStack React Query**: Server state management and caching
- **Native fetch**: HTTP client for API requests

### Stripe Integration (Telemedicine Payments)
- **Stripe Checkout**: Used for telemedicine appointment payments via PIX or card
- **Files**: `server/stripeClient.ts` (credentials), `server/webhookHandlers.ts` (webhook processing)
- **Tables**: `pending_telemedicine_appointments` stores appointment data during checkout
- **Flow**: Patient selects telemedicina → POST `/api/public/checkout-telemedicine` → Stripe Checkout → webhook `checkout.session.completed`/`async_payment_succeeded` creates appointment when `payment_status === 'paid'`
- **Webhook**: Registered BEFORE `express.json()` in `server/index.ts`; uses `express.raw()` for Buffer body
- **Success Page**: `/pagamento-confirmado?session_id=X&pending_id=Y` polls pending status
- **Cancel URL**: Returns to `/agendar/:slug?cancelled=true`
- **Security**: Pending endpoint only returns doctor/date/time (no PII), validates session_id

### AI Integration
- **Gemini AI**: Via Replit AI Integrations (gemini-2.5-flash model)
- **Environment Variables**: AI_INTEGRATIONS_GEMINI_API_KEY, AI_INTEGRATIONS_GEMINI_BASE_URL
- **Consultation Recording Feature**: 
  - Records/transcribes medical consultations
  - AI analyzes to extract: summary, main complaint, symptoms, diagnosis, treatment
  - User can apply AI suggestions directly to medical record form

### WhatsApp Integration
- **API**: Vissmed WhatsApp Cloud API proxy at `api.vissmed.com/core/v2/api/chats/send-template`
- **4 Message Types**: Each with independent API URL, Template ID, Template Components (JSON), and Active toggle:
  1. **Fila de Espera** (waitlist): Original type with autoSendOnAvailability option
  2. **Novo Agendamento** (new appointment): newAppointment* fields
  3. **Confirmação de Consulta** (confirmation): confirmation* fields + confirmationDaysBefore (default 1)
  4. **Lembrete** (reminder): reminder* fields + reminderHoursBefore (default 5)
- **Access Token**: Shared globally across all message types
- **Config Table**: `whatsapp_api_config` with per-type columns (apiUrl, templateId, templateComponents, isActive for each)
- **Config UI**: Modal with "Configurações" tab (4 sub-tabs) and "Histórico" tab
- **Waitlist Template ID**: `698c812cc5423266a074e432` (2 URL buttons: confirmar, cancelar)
- **Template Components**: BODY with 5 text params (name, date, time, doctor, specialty) + BUTTON sub_type "url" with query params
- **Confirm/Cancel Pages**: Public routes `/confirmar-agenda?id=` and `/cancelar-agenda?id=` (no auth required)
- **Confirm Flow**: Creates appointment automatically, updates notification to confirmed, dismisses other notifications for same slot
- **Cancel Flow**: Dismisses notification, resets waitlist entry to 'waiting' (only if status is contacted/waiting)
- **Retry Logic**: Max 3 retries per notification, sentCount only increments on success
- **Auto-dismiss**: Notifications dismissed when waitlist entry changes to scheduled/cancelled
- **Note**: Sending logic for new message types (novo agendamento, confirmação, lembrete) not yet implemented - only config UI and storage

### Appointment Reminders System
- **Tables**: `appointment_reminders` (schedule config), `sent_reminders` (sent log)
- **Config**: Configurable reminder schedule per clinic (default: 48h, 24h, 2h before)
- **Reminder Template**: Separate `reminderTemplateId` in `whatsapp_api_config` (1 URL button: cancelar)
- **Cron Job**: Runs every 5 minutes, checks upcoming appointments against active reminder schedules
- **Cancel Page**: Public route `/cancelar-consulta?id={appointmentId}` with reason form
- **Cancel Flow**: Updates appointment status to 'cancelled', saves reason in notes, updates sent_reminders
- **Duplicate Prevention**: `getSentReminderByAppointmentAndReminder` checks before sending
- **Credits**: Each reminder deducts 1 message credit from the clinic
- **API Routes**: CRUD at `/api/appointment-reminders`, seed defaults at `/api/appointment-reminders/seed-defaults`, sent log at `/api/sent-reminders`
- **Frontend**: "Lembretes" tab in WhatsApp config modal with schedule management

### Patient Credits System
- **Table**: `patient_credits` (credit transaction ledger for patients)
- **Fields**: id, clinicId, clientId, appointmentId, type, amount, balance, description, paymentMethod, refundType, refundInstallments, refundInstallmentNumber, createdAt
- **Credit Types**: `payment` (credit entry from payment), `consumption` (used when appointment completed), `refund` (partial/total/installment refund)
- **Flow**: 
  1. Payment registered (manual or Stripe) → credit created with positive amount
  2. Appointment completed → credit consumed with negative amount
  3. Appointment cancelled → credit stays available for future use
  4. Refund requested → credit reduced (total, partial, or installment)
- **API Routes**:
  - `GET /api/patient-credits/:clientId` - Credit history and balance
  - `GET /api/patient-credits/balance/:clientId` - Balance only
  - `POST /api/patient-credits/refund` - Process refund (total/partial/installment)
- **Auto-triggers**: Credit created in PATCH `/api/appointments/:id` on paymentStatus→paid, consumed on status→completed. Also in Stripe webhook handler.
- **Convênio Breakdown**: Credit descriptions include patient percentage. Payment modals show "X% convênio | Y% paciente" split. Cancelled detail shows convênio vs patient portion.
- **Frontend**:
  - Agenda: Credit balance badge on appointment cards, credit info in edit dialog, consumption warning on completion
  - Cancel Modal: Shows credit preservation info when cancelling a paid appointment, including convênio breakdown
  - Cancelled Detail Dialog: Shows credit info with payment amount, method, convênio breakdown, and total credit balance
  - New Appointment: Auto-shows patient credit availability when selecting a patient with credits; also shows inside payment modal
  - Pacientes: "Créditos" tab with balance, transaction history, and refund dialog (total/partial/installment)

### Payment Transfers (Repasses) System
- **Table**: `payment_transfers` (transfer records with clinic, period, amounts, status)
- **Master Dashboard Section**: "Repasses de Pagamento Online" with month navigation
- **Summary**: Per-clinic totals (gross, fees, net) for online payments (pix_online, credito_online, debito_online, apple_pay, google_pay)
- **Fee Calculation**: Uses clinic-specific online fee percentages (onlineFee*Percent columns)
- **Confirm Transfer**: Creates paid transfer record, prevents duplicates (same clinic+period)
- **History Modal**: Filterable by clinic, shows all past transfers with dates and amounts
- **API Routes**: `GET /api/master/online-payments/summary`, `POST /api/master/payment-transfers`, `PATCH /api/master/payment-transfers/:id/pay`, `GET /api/master/payment-transfers`
- **Security**: All endpoints protected with requireMaster middleware

### Public Booking System
- **Page**: `/agendar/:clinicId` - Public appointment booking (no auth required)
- **Component**: `client/src/pages/public-booking.tsx`
- **Public API Endpoints** (no auth):
  - `GET /api/public/clinic/:clinicId` - Clinic info (name, address, phone)
  - `GET /api/public/team/:clinicId` - Active team members (name, specialties, avatar, workDays, attendance types)
  - `GET /api/public/availability?doctorId=X&date=Y&duration=Z` - Available time slots
  - `POST /api/public/appointments` - Create appointment (creates patient if not exists)
- **Flow**: Multi-step form (attendance type → specialty → doctor → date/time → patient data → confirmation)
- **Excludes**: Payment fields, waitlist, client history
- **Share Feature**: Share icon on Agenda dashboard card with modal showing public URL + copy link
- **workDays Mapping**: Supports both English ('mon','tue'...) and Portuguese ('segunda','terca'...) day names

### TV Panel (Painel de Atendimento)
- **Table**: `tv_panel_configs` (per-clinic config for TV display)
- **Config Fields**: headerMessage, footerMessage, primaryColor, backgroundColor, textColor, showDoctorName, showSpecialty, showTime, maxItems, refreshInterval, isActive
- **Public Page**: `/painel/:clinicId` - TV-optimized queue display (no auth required)
- **Component**: `client/src/pages/painel-tv.tsx`
- **Dashboard Button**: Monitor icon at bottom-left (admin/master only) opens config modal
- **Config Modal**: In `client/src/components/dashboard/card-dashboard.tsx` with copyable URL, message fields, color pickers, toggle options
- **Queue Data**: Shows appointments with status 'checkin' (Aguardando) and 'in-progress' (Em Atendimento) for today
- **Privacy**: Patient names masked server-side (first name + last initial only) in public endpoint
- **Auto-refresh**: Configurable polling interval (default 15 seconds)
- **API Routes**:
  - `GET /api/tv-panel-config` - Authenticated config fetch
  - `PUT /api/tv-panel-config` - Authenticated config update (Zod validated)
  - `GET /api/public/painel/:clinicId` - Public queue feed (masked names)
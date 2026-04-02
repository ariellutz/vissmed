# Plano de Reestruturação — Vissmed

## 1. NOVA ARQUITETURA IDEAL

### Decisão: Modular Monolith (Monolito Modular)

**Por quê não microservices?**
- O Vissmed tem uma equipe pequena/média. Microservices adicionam complexidade operacional (deploy independente, service discovery, tracing distribuído) sem benefício real nesse estágio.
- Multi-tenant com ~30 tabelas fortemente relacionadas se beneficia de transações ACID locais.

**Por quê não manter o monolito atual?**
- Não há separação de domínios. Um arquivo de 6.000 linhas com 161 endpoints é ingerenciável.

**Modular Monolith resolve os dois lados:**
- Mantém um único deploy (simples de operar)
- Separa domínios em módulos internos com contratos claros
- Permite extrair módulos para microservices no futuro se necessário
- Cada módulo tem suas rotas, services, repositories e tipos

### Separação de Camadas

```
┌─────────────────────────────────────────┐
│              FRONTEND (React SPA)        │
│  Components → Hooks → API Client         │
└──────────────────┬──────────────────────┘
                   │ HTTP / WebSocket
┌──────────────────▼──────────────────────┐
│              BACKEND (Express)           │
│                                          │
│  Routes → Services → Repositories → DB   │
│                                          │
│  ┌─────────┐ ┌─────────┐ ┌──────────┐  │
│  │  Auth    │ │Schedule │ │ Medical  │  │
│  │  Module  │ │ Module  │ │  Module  │  │
│  └─────────┘ └─────────┘ └──────────┘  │
│  ┌─────────┐ ┌─────────┐ ┌──────────┐  │
│  │Financial│ │WhatsApp │ │   AI     │  │
│  │ Module  │ │ Module  │ │  Module  │  │
│  └─────────┘ └─────────┘ └──────────┘  │
└──────────────────┬──────────────────────┘
                   │
┌──────────────────▼──────────────────────┐
│         PostgreSQL + Redis (cache)       │
└─────────────────────────────────────────┘
```

---

## 2. ESTRUTURA DE PASTAS

```
server/
├── index.ts                     # Bootstrap: Express, middleware global, server start
├── app.ts                       # Criação do app Express (separado do listen)
├── db/
│   ├── pool.ts                  # ÚNICO pool de conexão PG exportado
│   ├── drizzle.ts               # Instância Drizzle (usa pool.ts)
│   └── migrations/              # Migrations versionadas
├── middleware/
│   ├── auth.ts                  # requireAuth, requireRole('master'), requireRole('admin')
│   ├── clinic-guard.ts          # Verificação de status da clínica
│   ├── rate-limiter.ts          # Rate limiting configurável por rota
│   ├── error-handler.ts         # Middleware global de erros
│   ├── request-logger.ts        # Log de requests
│   └── api-key-auth.ts          # Autenticação por API Key (v1)
├── modules/
│   ├── auth/
│   │   ├── auth.routes.ts       # POST /login, /logout, /register, /change-password
│   │   ├── auth.service.ts      # Lógica: hash, validação, sessão
│   │   └── auth.repository.ts   # Queries: users table
│   ├── clinic/
│   │   ├── clinic.routes.ts     # GET/PUT /clinic-settings, módulos
│   │   ├── clinic.service.ts    # Lógica de configuração, limites de plano
│   │   └── clinic.repository.ts # Queries: clinics, paymentMethodFees
│   ├── scheduling/
│   │   ├── scheduling.routes.ts      # CRUD appointments
│   │   ├── scheduling.service.ts     # Validação de horário, conflitos, reagendamento
│   │   ├── scheduling.repository.ts  # Queries: appointments, doctorBreaks
│   │   └── scheduling.types.ts       # Tipos específicos do módulo
│   ├── patients/
│   │   ├── patients.routes.ts        # CRUD clients
│   │   ├── patients.service.ts       # Busca, merge, validação CPF
│   │   └── patients.repository.ts    # Queries: clients
│   ├── medical-records/
│   │   ├── records.routes.ts         # Prontuário, notas, documentos
│   │   ├── records.service.ts        # Lógica de atendimento, PDF
│   │   ├── records.repository.ts     # Queries: attendanceRecords, patientNotes, medicalDocuments
│   │   └── pdf-generator.ts          # Geração de receitas, atestados
│   ├── financial/
│   │   ├── financial.routes.ts       # Caixa, transações, repasses
│   │   ├── financial.service.ts      # Cálculos, fechamento de caixa
│   │   └── financial.repository.ts   # Queries: cashRegister*, paymentTransfers
│   ├── team/
│   │   ├── team.routes.ts            # CRUD equipe
│   │   ├── team.service.ts           # Horários, permissões, limites
│   │   └── team.repository.ts        # Queries: teamMembers, workSchedulePresets
│   ├── waitlist/
│   │   ├── waitlist.routes.ts
│   │   ├── waitlist.service.ts
│   │   └── waitlist.repository.ts
│   ├── whatsapp/
│   │   ├── whatsapp.routes.ts
│   │   ├── whatsapp.service.ts       # Envio de mensagens, templates
│   │   └── whatsapp.repository.ts
│   ├── ai/
│   │   ├── ai.routes.ts              # Transcrição, análise, chat
│   │   ├── ai.service.ts             # Orquestração multi-provider
│   │   └── ai.repository.ts          # Queries: consultationRecordings, conversations
│   ├── telemedicine/
│   │   ├── telemedicine.routes.ts
│   │   ├── telemedicine.service.ts
│   │   └── telemedicine.repository.ts
│   ├── stripe/
│   │   ├── stripe.routes.ts          # Webhooks, checkout
│   │   ├── stripe.service.ts
│   │   └── webhook-handlers.ts
│   ├── convenios/
│   │   ├── convenios.routes.ts
│   │   ├── convenios.service.ts
│   │   └── convenios.repository.ts
│   ├── signatures/
│   │   ├── signatures.routes.ts
│   │   ├── signatures.service.ts
│   │   └── signatures.repository.ts
│   └── master/
│       ├── master.routes.ts          # Dashboard master, gestão de clínicas
│       ├── master.service.ts
│       └── master.repository.ts
├── api-v1/
│   ├── v1.routes.ts                  # Registra sub-rotas
│   ├── v1-patients.routes.ts
│   ├── v1-appointments.routes.ts
│   ├── v1-team.routes.ts
│   └── v1-docs.ts                    # Página de documentação
├── jobs/
│   ├── scheduler.ts                  # Registro de cron jobs
│   ├── reminder-job.ts               # Job de lembretes
│   ├── confirmation-job.ts           # Job de confirmações
│   └── credits-reset-job.ts          # Reset mensal de créditos
└── shared/
    ├── errors.ts                     # Classes de erro (AppError, NotFoundError, etc.)
    ├── validators.ts                 # Validações compartilhadas
    └── constants.ts                  # Constantes globais

shared/
├── schema.ts                         # Drizzle schema (mantém)
├── types.ts                          # Tipos compartilhados client/server
└── constants.ts                      # Constantes compartilhadas

client/src/
├── App.tsx
├── main.tsx
├── lib/
│   ├── api-client.ts                 # Fetch wrapper centralizado
│   ├── query-client.ts
│   └── socket.ts                     # Socket.io client instance
├── hooks/
│   ├── use-auth.tsx
│   ├── use-realtime.tsx
│   ├── use-clinic-modules.tsx
│   └── use-mobile.tsx
├── components/
│   ├── ui/                           # Shadcn (mantém)
│   ├── layout/
│   │   ├── admin-layout.tsx
│   │   ├── sidebar.tsx
│   │   └── top-bar.tsx
│   ├── shared/                       # Componentes reutilizáveis do app
│   │   ├── status-badge.tsx
│   │   ├── patient-search.tsx
│   │   └── date-range-picker.tsx
│   ├── agenda/
│   │   ├── timeline-view.tsx         # View dia/semana
│   │   ├── month-view.tsx
│   │   ├── appointment-card.tsx
│   │   ├── mini-calendar.tsx
│   │   ├── agenda-sidebar.tsx
│   │   ├── new-appointment-dialog.tsx
│   │   ├── edit-appointment-dialog.tsx
│   │   ├── cancel-dialog.tsx
│   │   ├── payment-dialog.tsx
│   │   ├── waitlist-dialog.tsx
│   │   └── hooks/
│   │       ├── use-agenda-socket.ts
│   │       └── use-appointment-layout.ts
│   ├── prontuario/
│   │   ├── attendance-queue.tsx       # Fila de atendimento
│   │   ├── patient-data-tab.tsx
│   │   ├── history-tab.tsx
│   │   ├── attendance-tab.tsx
│   │   ├── documents-tab.tsx
│   │   ├── medical-record-form.tsx    # Formulário clínico geral
│   │   ├── psychology-record-form.tsx # Formulário psicologia
│   │   ├── vitals-form.tsx
│   │   ├── prescription-modal.tsx
│   │   ├── certificate-modal.tsx
│   │   ├── revenue-modal.tsx
│   │   ├── break-modal.tsx
│   │   └── hooks/
│   │       ├── use-attendance-form.ts
│   │       ├── use-telemedicine.ts
│   │       └── use-pdf-generator.ts
│   ├── financial/
│   │   ├── cash-register.tsx
│   │   ├── transactions-list.tsx
│   │   ├── transfers-list.tsx
│   │   └── financial-summary.tsx
│   └── dashboard/
│       ├── stats-cards.tsx
│       ├── radial-hub.tsx
│       └── charts.tsx
└── pages/
    ├── dashboard.tsx                  # Compõe componentes de dashboard/
    ├── agenda.tsx                     # Compõe componentes de agenda/
    ├── prontuario.tsx                 # Compõe componentes de prontuario/
    ├── pacientes.tsx
    ├── financeiro.tsx                 # Compõe componentes de financial/
    ├── equipe.tsx
    ├── convenios.tsx
    ├── master-dashboard.tsx
    ├── auth-page.tsx
    ├── public-booking.tsx
    ├── videochamada.tsx
    ├── landing-page.tsx
    ├── painel-tv.tsx
    └── verificar-assinatura.tsx
```

---

## 3. QUEBRA DOS ARQUIVOS GIGANTES

### 3.1 routes.ts (5.954 linhas → 15 arquivos)

| Arquivo Destino | Endpoints | Linhas Estimadas |
|---|---|---|
| `modules/auth/auth.routes.ts` | `/api/auth/*` (6 endpoints) | ~200 |
| `modules/scheduling/scheduling.routes.ts` | `/api/appointments/*` (8 endpoints) | ~400 |
| `modules/patients/patients.routes.ts` | `/api/clients/*` (9 endpoints) | ~350 |
| `modules/team/team.routes.ts` | `/api/team/*` (5 endpoints) | ~250 |
| `modules/convenios/convenios.routes.ts` | `/api/convenios/*` (7 endpoints) | ~200 |
| `modules/financial/financial.routes.ts` | `/api/finance/*` (9 endpoints) | ~400 |
| `modules/waitlist/waitlist.routes.ts` | `/api/waitlist/*` (10 endpoints) | ~450 |
| `modules/master/master.routes.ts` | `/api/master/*` (14 endpoints) | ~600 |
| `modules/whatsapp/whatsapp.routes.ts` | `/api/whatsapp/*` (5 endpoints) | ~250 |
| `modules/telemedicine/telemedicine.routes.ts` | `/api/videochamada/*` (5 endpoints) | ~200 |
| `modules/medical-records/records.routes.ts` | `/api/attendance-records/*` (6 endpoints) | ~300 |
| `modules/ai/ai.routes.ts` | `/api/ai/*`, `/api/replit/*` | ~400 |
| `modules/clinic/clinic.routes.ts` | `/api/clinic-settings/*`, `/api/modules/*` | ~200 |
| `modules/signatures/signatures.routes.ts` | `/api/signatures/*` | ~200 |
| `modules/stripe/stripe.routes.ts` | `/api/stripe/*` | ~150 |

**Padrão de cada arquivo de rotas:**
```typescript
// modules/scheduling/scheduling.routes.ts
import { Router } from 'express';
import { SchedulingService } from './scheduling.service';
import { requireAuth } from '../../middleware/auth';

export function createSchedulingRouter(service: SchedulingService): Router {
  const router = Router();

  router.get('/', requireAuth, async (req, res, next) => {
    try {
      const appointments = await service.getByClinicAndDate(
        req.session.user.clinicId,
        req.query.date as string
      );
      res.json(appointments);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
```

**Registração centralizada em `index.ts`:**
```typescript
// server/index.ts
import { createSchedulingRouter } from './modules/scheduling/scheduling.routes';
import { SchedulingService } from './modules/scheduling/scheduling.service';
import { SchedulingRepository } from './modules/scheduling/scheduling.repository';

const schedulingRepo = new SchedulingRepository(db);
const schedulingService = new SchedulingService(schedulingRepo);
app.use('/api/appointments', createSchedulingRouter(schedulingService));
```

### 3.2 storage.ts (3.093 linhas → 15 repositories)

Cada repository gerencia 1-3 tabelas relacionadas:

| Repository | Tabelas | Métodos Principais |
|---|---|---|
| `auth.repository.ts` | `users` | getByUsername, getById, create, updatePassword |
| `clinic.repository.ts` | `clinics`, `paymentMethodFees` | getById, update, getModules |
| `scheduling.repository.ts` | `appointments`, `doctorBreaks` | getByDate, create, updateStatus, getConflicts |
| `patients.repository.ts` | `clients` | search, getById, create, update, getByCpf |
| `records.repository.ts` | `attendanceRecords`, `patientNotes`, `medicalDocuments` | getByAppointment, getByClient, save |
| `team.repository.ts` | `teamMembers`, `workSchedulePresets` | getByClinic, create, updateSchedule |
| `financial.repository.ts` | `cashRegisterSessions`, `cashRegisterTransactions`, `paymentTransfers` | openSession, addTransaction, closeSession |
| `waitlist.repository.ts` | `waitingList`, `waitlistNotifications` | getActive, create, notify |
| `whatsapp.repository.ts` | `whatsappApiConfig`, `whatsappMessages` | getConfig, saveMessage |
| `ai.repository.ts` | `consultationRecordings`, `conversations`, `messages` | saveRecording, getTranscription |
| `convenios.repository.ts` | `convenios` | getByClinic, create, update |
| `signatures.repository.ts` | `doctorSignatures`, `signedDocuments` | getByDoctor, verifyCode |
| `telemedicine.repository.ts` | `pendingTelemedicineAppointments` | create, getBySessionId |
| `reminders.repository.ts` | `appointmentReminders`, `sentReminders`, `sentConfirmations` | getPending, markSent |
| `master.repository.ts` | `clinics`, `users`, `apiKeys` | getAllClinics, createClinic, manageUsers |

**Padrão de cada repository:**
```typescript
// modules/scheduling/scheduling.repository.ts
import { db } from '../../db/drizzle';
import { appointments, doctorBreaks } from '@shared/schema';
import { eq, and } from 'drizzle-orm';

export class SchedulingRepository {
  constructor(private db: typeof db) {}

  async getByClinicAndDate(clinicId: string, date: string) {
    return this.db.select()
      .from(appointments)
      .where(and(
        eq(appointments.clinicId, clinicId),
        eq(appointments.date, date)
      ));
  }

  async create(data: InsertAppointment) {
    const [appointment] = await this.db.insert(appointments)
      .values(data)
      .returning();
    return appointment;
  }
}
```

### 3.3 prontuario.tsx (10.521 linhas → 16 arquivos)

| Arquivo | Responsabilidade | Linhas Est. |
|---|---|---|
| `pages/prontuario.tsx` | Composição: monta a página com os componentes abaixo | ~300 |
| `components/prontuario/attendance-queue.tsx` | Lista de pacientes do dia, filtros, stats | ~500 |
| `components/prontuario/appointment-card.tsx` | Card individual na fila | ~200 |
| `components/prontuario/patient-data-tab.tsx` | Tab de dados cadastrais do paciente | ~600 |
| `components/prontuario/history-tab.tsx` | Tab de histórico cronológico | ~800 |
| `components/prontuario/attendance-tab.tsx` | Tab principal (orquestra os forms abaixo) | ~600 |
| `components/prontuario/medical-record-form.tsx` | Formulário clínico geral (anamnese, exame, diagnóstico) | ~1.200 |
| `components/prontuario/psychology-record-form.tsx` | Formulário específico de psicologia | ~1.000 |
| `components/prontuario/vitals-form.tsx` | Sinais vitais (PA, FC, temp, etc.) | ~300 |
| `components/prontuario/documents-tab.tsx` | Tab de documentos (upload, listagem) | ~500 |
| `components/prontuario/prescription-modal.tsx` | Modal de receituário (simples + controlado) | ~600 |
| `components/prontuario/certificate-modal.tsx` | Modal de atestado médico | ~400 |
| `components/prontuario/revenue-modal.tsx` | Modal de receita do dia | ~300 |
| `components/prontuario/break-modal.tsx` | Modal de pausa do médico | ~200 |
| `hooks/use-attendance-form.ts` | Estado do formulário, auto-save, validação | ~400 |
| `hooks/use-pdf-generator.ts` | Geração de PDFs (receitas, atestados, encaminhamentos) | ~800 |
| `hooks/use-telemedicine.ts` | Socket de telemedicina, status online | ~300 |

### 3.4 agenda.tsx (7.899 linhas → 13 arquivos)

| Arquivo | Responsabilidade | Linhas Est. |
|---|---|---|
| `pages/agenda.tsx` | Composição: monta a página com os componentes abaixo | ~400 |
| `components/agenda/timeline-view.tsx` | View de dia e semana (timeline vertical) | ~1.000 |
| `components/agenda/month-view.tsx` | View de mês (calendário grid) | ~400 |
| `components/agenda/appointment-card.tsx` | Card visual do agendamento na timeline | ~300 |
| `components/agenda/agenda-sidebar.tsx` | Sidebar com mini-calendário e stats | ~400 |
| `components/agenda/mini-calendar.tsx` | Componente de calendário compacto | ~300 |
| `components/agenda/new-appointment-dialog.tsx` | Dialog de novo agendamento | ~800 |
| `components/agenda/edit-appointment-dialog.tsx` | Dialog de edição | ~500 |
| `components/agenda/cancel-dialog.tsx` | Dialog de cancelamento com motivo | ~200 |
| `components/agenda/payment-dialog.tsx` | Dialog de pagamento | ~500 |
| `components/agenda/waitlist-dialog.tsx` | Dialog de lista de espera | ~600 |
| `hooks/use-agenda-socket.ts` | Real-time sync de agendamentos | ~200 |
| `hooks/use-appointment-layout.ts` | Cálculo de posições (computeAppointmentLayout) | ~300 |

---

## 4. CAMADA DE SERVIÇO (SERVICE LAYER)

### Princípio

```
Rota (HTTP) → Service (Lógica de Negócio) → Repository (Banco)
```

- **Rotas:** Validam input (Zod), chamam service, retornam response HTTP
- **Services:** Contêm TODA lógica de negócio. Não conhecem HTTP (sem req/res)
- **Repositories:** APENAS queries ao banco. Sem lógica de negócio

### Exemplo Real: SchedulingService

```typescript
// modules/scheduling/scheduling.service.ts
import { SchedulingRepository } from './scheduling.repository';
import { TeamRepository } from '../team/team.repository';
import { AppError } from '../../shared/errors';

export class SchedulingService {
  constructor(
    private schedulingRepo: SchedulingRepository,
    private teamRepo: TeamRepository
  ) {}

  async createAppointment(clinicId: string, data: CreateAppointmentInput) {
    // 1. Verificar se o profissional pertence à clínica
    const member = await this.teamRepo.getById(data.doctorId);
    if (!member || member.clinicId !== clinicId) {
      throw new AppError('Profissional não encontrado', 404);
    }

    // 2. Verificar conflito de horário
    const conflicts = await this.schedulingRepo.getConflicts(
      clinicId, data.doctorId, data.date, data.time, data.duration
    );
    if (conflicts.length > 0) {
      throw new AppError('Horário já ocupado', 409);
    }

    // 3. Verificar se está dentro do horário de trabalho
    const isWithinSchedule = this.isWithinWorkHours(
      member.workHours, data.date, data.time
    );
    if (!isWithinSchedule) {
      throw new AppError('Fora do horário de trabalho do profissional', 400);
    }

    // 4. Verificar se não há pausa/bloqueio
    const hasBreak = await this.schedulingRepo.hasBreakAt(
      data.doctorId, data.date, data.time
    );
    if (hasBreak) {
      throw new AppError('Profissional em pausa neste horário', 400);
    }

    // 5. Criar agendamento
    return this.schedulingRepo.create({
      ...data,
      clinicId,
      status: 'scheduled',
    });
  }

  async updateStatus(clinicId: string, appointmentId: string, newStatus: string) {
    const appointment = await this.schedulingRepo.getById(appointmentId);
    if (!appointment || appointment.clinicId !== clinicId) {
      throw new AppError('Agendamento não encontrado', 404);
    }

    // Validar transição de status
    const allowedTransitions = this.getStatusTransitions(appointment.status);
    if (!allowedTransitions.includes(newStatus)) {
      throw new AppError(
        `Não é possível mudar de "${appointment.status}" para "${newStatus}"`,
        400
      );
    }

    return this.schedulingRepo.updateStatus(appointmentId, newStatus);
  }

  private getStatusTransitions(current: string): string[] {
    const transitions: Record<string, string[]> = {
      scheduled: ['confirmed', 'cancelled', 'checkin'],
      confirmed: ['checkin', 'cancelled'],
      checkin: ['in_progress', 'cancelled'],
      in_progress: ['completed'],
      completed: [],
      cancelled: ['scheduled'],
    };
    return transitions[current] || [];
  }

  private isWithinWorkHours(workHours: any, date: string, time: string): boolean {
    // Lógica de validação de horário
    // ...
    return true;
  }
}
```

### Exemplo Real: AuthService

```typescript
// modules/auth/auth.service.ts
import bcrypt from 'bcryptjs';
import { AuthRepository } from './auth.repository';
import { ClinicRepository } from '../clinic/clinic.repository';
import { AppError } from '../../shared/errors';

export class AuthService {
  constructor(
    private authRepo: AuthRepository,
    private clinicRepo: ClinicRepository
  ) {}

  async login(username: string, password: string) {
    const user = await this.authRepo.getByUsername(username);
    if (!user) {
      throw new AppError('Credenciais inválidas', 401);
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      throw new AppError('Credenciais inválidas', 401);
    }

    // Verificar status da clínica
    if (user.clinicId) {
      const clinic = await this.clinicRepo.getById(user.clinicId);
      if (clinic?.status === 'suspended') {
        throw new AppError('Clínica suspensa', 403);
      }
      if (clinic?.status === 'cancelled') {
        throw new AppError('Clínica cancelada', 403);
      }
    }

    // Retornar user sem password
    const { password: _, ...safeUser } = user;
    return safeUser;
  }

  async register(data: RegisterInput) {
    const existing = await this.authRepo.getByUsername(data.username);
    if (existing) {
      throw new AppError('Usuário já existe', 409);
    }

    const hashedPassword = await bcrypt.hash(data.password, 12);
    return this.authRepo.create({
      ...data,
      password: hashedPassword,
    });
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await this.authRepo.getById(userId);
    if (!user) {
      throw new AppError('Usuário não encontrado', 404);
    }

    const valid = await bcrypt.compare(currentPassword, user.password);
    if (!valid) {
      throw new AppError('Senha atual incorreta', 400);
    }

    const hashed = await bcrypt.hash(newPassword, 12);
    await this.authRepo.updatePassword(userId, hashed);
  }
}
```

### Lista de Services Necessários

| Service | Responsabilidade Principal |
|---|---|
| `AuthService` | Login, registro, troca de senha, validação de sessão |
| `ClinicService` | Configurações, módulos, limites de plano, status |
| `SchedulingService` | Agendamento, conflitos, transições de status, reagendamento |
| `PatientService` | CRUD pacientes, busca por CPF/telefone, merge |
| `MedicalRecordService` | Atendimento, notas, documentos, geração de PDF |
| `FinancialService` | Caixa, transações, repasses, cálculos de taxa |
| `TeamService` | CRUD equipe, horários, limites por plano |
| `WaitlistService` | Fila de espera, notificações, matching de horários |
| `WhatsAppService` | Envio de mensagens, templates, confirmações |
| `AIService` | Transcrição, análise psicológica, chat assistente |
| `TelemedicineService` | Salas, status, integração video |
| `StripeService` | Checkout, webhooks, assinaturas |
| `ConvenioService` | CRUD convênios, validação de limites |
| `SignatureService` | Assinatura digital, verificação |
| `MasterService` | Gestão multi-tenant, criação de clínicas, relatórios globais |

---

## 5. BANCO DE DADOS ESCALÁVEL

### 5.1 Índices a Criar (em ordem de impacto)

```sql
-- PRIORIDADE 1: Isolamento multi-tenant (todas as queries filtram por clinic_id)
CREATE INDEX idx_appointments_clinic_id ON appointments(clinic_id);
CREATE INDEX idx_clients_clinic_id ON clients(clinic_id);
CREATE INDEX idx_team_members_clinic_id ON team_members(clinic_id);
CREATE INDEX idx_attendance_records_client_id ON attendance_records(client_id);
CREATE INDEX idx_patient_notes_client_id ON patient_notes(client_id);
CREATE INDEX idx_medical_documents_client_id ON medical_documents(client_id);
CREATE INDEX idx_waiting_list_clinic_id ON waiting_list(clinic_id);
CREATE INDEX idx_convenios_clinic_id ON convenios(clinic_id);
CREATE INDEX idx_cash_register_sessions_clinic_id ON cash_register_sessions(clinic_id);
CREATE INDEX idx_whatsapp_messages_clinic_id ON whatsapp_messages(clinic_id);

-- PRIORIDADE 2: Queries compostas mais frequentes
CREATE INDEX idx_appointments_clinic_date ON appointments(clinic_id, date);
CREATE INDEX idx_appointments_clinic_status ON appointments(clinic_id, status);
CREATE INDEX idx_appointments_clinic_doctor_date ON appointments(clinic_id, doctor, date);
CREATE INDEX idx_appointments_client_id ON appointments(client_id);
CREATE INDEX idx_doctor_breaks_doctor_date ON doctor_breaks(doctor_id, date);
CREATE INDEX idx_waiting_list_clinic_status ON waiting_list(clinic_id, status);
CREATE INDEX idx_waitlist_notifications_clinic_status ON waitlist_notifications(clinic_id, status);
CREATE INDEX idx_clients_clinic_cpf ON clients(clinic_id, cpf);
CREATE INDEX idx_clients_clinic_phone ON clients(clinic_id, phone_digits);
CREATE INDEX idx_attendance_records_appointment_id ON attendance_records(appointment_id);
CREATE INDEX idx_cash_register_sessions_clinic_status ON cash_register_sessions(clinic_id, status);
CREATE INDEX idx_payment_transfers_clinic_status ON payment_transfers(clinic_id, status);

-- PRIORIDADE 3: Busca e ordenação
CREATE INDEX idx_appointments_date ON appointments(date);
CREATE INDEX idx_clients_name_trgm ON clients USING gin(name gin_trgm_ops); -- para ILIKE
CREATE INDEX idx_api_keys_key ON api_keys(key) WHERE is_active = true;
CREATE INDEX idx_consultation_recordings_appointment ON consultation_recordings(appointment_id);
```

### 5.2 Multi-Tenancy: Row Level Security (RLS)

```sql
-- Habilitar RLS nas tabelas principais
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE patient_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE medical_documents ENABLE ROW LEVEL SECURITY;

-- Criar política: usuário só vê dados da sua clínica
-- Requer setar current_setting('app.current_clinic_id') no início de cada request
CREATE POLICY clinic_isolation ON appointments
  USING (clinic_id = current_setting('app.current_clinic_id')::text);

CREATE POLICY clinic_isolation ON clients
  USING (clinic_id = current_setting('app.current_clinic_id')::text);

-- No middleware do Express:
-- await db.execute(sql`SET LOCAL app.current_clinic_id = ${clinicId}`);
```

**Implementação no middleware:**
```typescript
// middleware/clinic-context.ts
export async function setClinicContext(req, res, next) {
  if (req.session.user?.clinicId) {
    await db.execute(
      sql`SET LOCAL app.current_clinic_id = ${req.session.user.clinicId}`
    );
  }
  next();
}
```

### 5.3 Ajustes na Modelagem

1. **Migrar UUIDs de `varchar` para `uuid` nativo:**
```sql
ALTER TABLE appointments ALTER COLUMN id TYPE uuid USING id::uuid;
ALTER TABLE appointments ALTER COLUMN clinic_id TYPE uuid USING clinic_id::uuid;
-- (repetir para todas as tabelas)
```

2. **Remover campo legacy `clinicName` de `users`:**
```sql
ALTER TABLE users DROP COLUMN clinic_name;
```

3. **Adicionar foreign keys explícitas** onde faltam:
```sql
ALTER TABLE appointments ADD CONSTRAINT fk_appointments_clinic
  FOREIGN KEY (clinic_id) REFERENCES clinics(id);
ALTER TABLE appointments ADD CONSTRAINT fk_appointments_client
  FOREIGN KEY (client_id) REFERENCES clients(id);
ALTER TABLE users ADD CONSTRAINT fk_users_clinic
  FOREIGN KEY (clinic_id) REFERENCES clinics(id);
ALTER TABLE team_members ADD CONSTRAINT fk_team_members_clinic
  FOREIGN KEY (clinic_id) REFERENCES clinics(id);
-- (repetir para todas as relações lógicas existentes)
```

### 5.4 Estratégia de Crescimento (Milhões de Registros)

| Tabela | Estimativa 1 ano | Estratégia |
|---|---|---|
| `appointments` | 5-50M registros | Particionamento por `date` (range partitioning mensal) |
| `attendance_records` | 5-50M | Particionamento por data (herda de appointments) |
| `whatsapp_messages` | 10-100M | Particionamento + archiving (mover >6 meses para tabela fria) |
| `consultation_recordings` | 1-10M | Armazenar áudio em Object Storage, apenas metadados no banco |
| `clients` | 1-10M | Índices compostos bastam |

```sql
-- Exemplo: Particionamento de appointments por mês
CREATE TABLE appointments_partitioned (
  LIKE appointments INCLUDING ALL
) PARTITION BY RANGE (date);

CREATE TABLE appointments_2025_01 PARTITION OF appointments_partitioned
  FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');
CREATE TABLE appointments_2025_02 PARTITION OF appointments_partitioned
  FOR VALUES FROM ('2025-02-01') TO ('2025-03-01');
-- Automatizar criação de partições futuras via cron/função
```

---

## 6. ESCALABILIDADE REAL

### 6.1 Sessões → Redis

```typescript
// Substituir connect-pg-simple por connect-redis
import RedisStore from 'connect-redis';
import { createClient } from 'redis';

const redisClient = createClient({ url: process.env.REDIS_URL });
await redisClient.connect();

const sessionMiddleware = session({
  store: new RedisStore({ client: redisClient }),
  secret: process.env.SESSION_SECRET, // SEM fallback
  resave: false,
  saveUninitialized: false,
  cookie: { secure: true, httpOnly: true, maxAge: 24 * 60 * 60 * 1000 },
});
```

### 6.2 Cache de Dados Frequentes

```typescript
// server/cache/clinic-cache.ts
import { createClient } from 'redis';

export class ClinicCache {
  constructor(private redis: ReturnType<typeof createClient>) {}

  async getClinic(clinicId: string): Promise<Clinic | null> {
    const cached = await this.redis.get(`clinic:${clinicId}`);
    if (cached) return JSON.parse(cached);

    const clinic = await db.select().from(clinics).where(eq(clinics.id, clinicId)).limit(1);
    if (clinic[0]) {
      await this.redis.setEx(`clinic:${clinicId}`, 300, JSON.stringify(clinic[0])); // TTL 5min
    }
    return clinic[0] || null;
  }

  async invalidate(clinicId: string) {
    await this.redis.del(`clinic:${clinicId}`);
  }
}
```

**O que cachear (por prioridade):**
1. Dados da clínica (lidos em todo request) — TTL: 5 min
2. Lista de convênios ativos — TTL: 10 min
3. Configuração de módulos — TTL: 5 min
4. Membros da equipe — TTL: 5 min

### 6.3 WebSocket Distribuído

```typescript
// Substituir Socket.io in-memory por Redis adapter
import { createAdapter } from '@socket.io/redis-adapter';

const pubClient = createClient({ url: process.env.REDIS_URL });
const subClient = pubClient.duplicate();
await Promise.all([pubClient.connect(), subClient.connect()]);

io.adapter(createAdapter(pubClient, subClient));
```

### 6.4 Filas de Jobs (Bull/BullMQ)

```typescript
// server/jobs/scheduler.ts
import { Queue, Worker } from 'bullmq';

const connection = { url: process.env.REDIS_URL };

// Filas
export const reminderQueue = new Queue('reminders', { connection });
export const confirmationQueue = new Queue('confirmations', { connection });
export const whatsappQueue = new Queue('whatsapp', { connection });

// Workers (podem rodar em processo separado)
new Worker('reminders', async (job) => {
  const { appointmentId } = job.data;
  await processAppointmentReminder(appointmentId);
}, { connection });

// Scheduling (substitui node-cron)
await reminderQueue.add('check-reminders', {}, {
  repeat: { pattern: '*/5 * * * *' }, // a cada 5 min
});
```

**Vantagens sobre node-cron:**
- Jobs não duplicam em múltiplas instâncias (lock distribuído)
- Retry automático em caso de falha
- Dashboard de monitoramento (Bull Board)
- Podem rodar em worker separado do web server

### 6.5 Preparação para Load Balancer

```
                    ┌─── Web Instance 1 (Express + Routes)
Load Balancer ──────┼─── Web Instance 2 (Express + Routes)
                    └─── Web Instance 3 (Express + Routes)

                    ┌─── Worker Instance 1 (BullMQ Workers)
                    └─── Worker Instance 2 (BullMQ Workers)

                         Redis (sessões, cache, socket adapter, filas)
                         PostgreSQL (dados)
```

---

## 7. SEGURANÇA CORRIGIDA

### 7.1 Session Secret — OBRIGATÓRIO

```typescript
// server/index.ts
const SESSION_SECRET = process.env.SESSION_SECRET;
if (!SESSION_SECRET) {
  console.error('FATAL: SESSION_SECRET not defined');
  process.exit(1);
}
```

### 7.2 Rate Limiting

```typescript
// middleware/rate-limiter.ts
import rateLimit from 'express-rate-limit';

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 5,                    // 5 tentativas
  message: { error: 'Muitas tentativas. Aguarde 15 minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
});

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,       // 1 minuto
  max: 100,                  // 100 requests/min
});

export const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,                   // 10 requests/min para IA
});

// Uso:
app.post('/api/auth/login', authLimiter, loginHandler);
app.use('/api/v1', apiLimiter);
app.use('/api/ai', aiLimiter);
```

### 7.3 Criptografia de Tokens Sensíveis

```typescript
// server/shared/crypto.ts
import crypto from 'crypto';

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY; // 32 bytes hex
const ALGORITHM = 'aes-256-gcm';

export function encrypt(text: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, Buffer.from(ENCRYPTION_KEY, 'hex'), iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const tag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${tag}:${encrypted}`;
}

export function decrypt(data: string): string {
  const [ivHex, tagHex, encrypted] = data.split(':');
  const decipher = crypto.createDecipheriv(
    ALGORITHM, Buffer.from(ENCRYPTION_KEY, 'hex'), Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}
```

**Aplicar em:** `aiConsultationToken`, `aiPsychologyToken`, `focusNfeToken`, `whatsappApiConfig.apiToken`.

### 7.4 CSRF Protection

```typescript
import csrf from 'csurf';
const csrfProtection = csrf({ cookie: false }); // usa session

app.use('/api', csrfProtection);
// Frontend envia header X-CSRF-Token obtido de GET /api/auth/csrf-token
```

### 7.5 API Keys com Scopes e Expiração

```sql
ALTER TABLE api_keys ADD COLUMN scopes text[] DEFAULT '{}';
ALTER TABLE api_keys ADD COLUMN expires_at timestamp;
ALTER TABLE api_keys ADD COLUMN rate_limit integer DEFAULT 100;
```

```typescript
// Middleware v1 com validação de scope
function requireScope(scope: string) {
  return (req, res, next) => {
    if (!req.apiKey.scopes.includes(scope) && !req.apiKey.scopes.includes('*')) {
      return res.status(403).json({ error: `Scope '${scope}' required` });
    }
    next();
  };
}

router.get('/patients', requireScope('patients:read'), handler);
router.post('/patients', requireScope('patients:write'), handler);
```

---

## 8. PLANO DE MIGRAÇÃO

### FASE 1 — Correções Críticas (Semana 1-2)
**Objetivo:** Corrigir vulnerabilidades sem alterar a estrutura do código.

| # | Ação | Risco | Impacto |
|---|---|---|---|
| 1.1 | Remover fallback do SESSION_SECRET. Servidor não inicia sem ele. | Nenhum | Segurança |
| 1.2 | Instalar `express-rate-limit`. Adicionar rate limiting em `/api/auth/login` e `/api/v1`. | Baixo | Segurança |
| 1.3 | Consolidar pools PG: criar `server/db/pool.ts`, exportar pool único com `max: 20`. Alterar imports em `storage.ts`, `index.ts`, seeds. | Baixo | Performance/Estabilidade |
| 1.4 | Criar migration SQL com os índices PRIORIDADE 1 e 2 (listados acima). | Nenhum (CREATE INDEX CONCURRENTLY) | Performance |
| 1.5 | Adicionar `helmet()` como middleware global para headers de segurança. | Nenhum | Segurança |
| 1.6 | Remover `as any` do middleware de clinic guard. Tipar `req.session` corretamente. | Nenhum | Manutenibilidade |

**Riscos da Fase 1:** Mínimos. Todas as ações são aditivas ou corretivas sem alteração de lógica.

### FASE 2 — Refatoração Estrutural (Semana 3-8)
**Objetivo:** Reorganizar o código sem alterar comportamento.

| # | Ação | Risco | Impacto |
|---|---|---|---|
| 2.1 | Criar estrutura `server/modules/` e `server/middleware/`. | Nenhum | Organização |
| 2.2 | Extrair middlewares de `routes.ts` e `index.ts` para `server/middleware/`. | Baixo | Organização |
| 2.3 | Migrar rotas de auth para `modules/auth/`. Testar. | Baixo | Organização |
| 2.4 | Migrar rotas de scheduling. Testar. | Baixo | Organização |
| 2.5 | Migrar demais módulos (um por vez, testando após cada um). | Médio | Organização |
| 2.6 | Criar Services para auth e scheduling (módulos mais críticos). | Médio | Arquitetura |
| 2.7 | Criar Repositories, migrar queries de `storage.ts` gradualmente. | Médio | Arquitetura |
| 2.8 | Frontend: extrair componentes de `prontuario.tsx` (começar por modais). | Médio | Manutenibilidade |
| 2.9 | Frontend: extrair componentes de `agenda.tsx`. | Médio | Manutenibilidade |
| 2.10 | Adicionar foreign keys explícitas no banco. | Baixo (se dados estão consistentes) | Integridade |

**Ordem obrigatória:**
1. Middlewares primeiro (2.1-2.2) — sem dependência
2. Auth module (2.3) — é o menor e mais isolado
3. Scheduling module (2.4) — módulo central, valida o padrão
4. Demais módulos em paralelo (2.5) — podem ser feitos por diferentes devs
5. Services (2.6-2.7) — depois que as rotas já foram separadas
6. Frontend em paralelo com backend (2.8-2.9)

**Riscos da Fase 2:** Risco de regressão em rotas durante migração. Mitigar com testes de integração antes de cada migração (gravar requests/responses esperados).

### FASE 3 — Escala e Otimização (Semana 9-16)
**Objetivo:** Preparar para produção em escala.

| # | Ação | Risco | Impacto |
|---|---|---|---|
| 3.1 | Provisionar Redis. Migrar sessões de PG para Redis. | Médio (novo serviço de infra) | Escala |
| 3.2 | Implementar cache de clínica e módulos no Redis. | Baixo | Performance |
| 3.3 | Configurar Redis adapter no Socket.io. | Baixo | Escala |
| 3.4 | Migrar cron jobs para BullMQ. | Médio | Escala/Confiabilidade |
| 3.5 | Implementar RLS no PostgreSQL. | Alto (requer testes extensivos) | Segurança |
| 3.6 | Criptografar tokens sensíveis no banco. | Médio (migração de dados) | Segurança |
| 3.7 | Migrar UUIDs para tipo nativo. | Alto (alteração de tipo em todas as colunas) | Performance |
| 3.8 | Implementar particionamento em `appointments`. | Médio | Performance longo prazo |
| 3.9 | Implementar observabilidade (logs estruturados, métricas). | Baixo | Operação |
| 3.10 | Testes automatizados nos Services. | Nenhum | Confiabilidade |

---

## 9. PRIORIDADE EXECUTIVA

### Próximos 7 dias
- [ ] Remover SESSION_SECRET fallback (1 linha de código)
- [ ] Instalar e configurar `express-rate-limit` (auth + v1)
- [ ] Instalar e adicionar `helmet()` middleware
- [ ] Consolidar pools PG em arquivo único
- [ ] Criar e executar migration com índices de banco (PRIORIDADE 1)
- [ ] Tipar `req.session` corretamente (remover `as any`)

### Próximos 30 dias
- [ ] Criar estrutura `server/modules/` com padrão route+service+repository
- [ ] Migrar os 5 módulos mais críticos: auth, scheduling, patients, medical-records, financial
- [ ] Criar Services para auth e scheduling com regras de negócio centralizadas
- [ ] Extrair modais e sub-componentes de `prontuario.tsx` (pelo menos 8 componentes)
- [ ] Extrair timeline e dialogs de `agenda.tsx` (pelo menos 6 componentes)
- [ ] Adicionar foreign keys explícitas no banco
- [ ] Executar índices PRIORIDADE 2 e 3
- [ ] Escrever testes de integração para as rotas mais críticas (auth, appointments)

### Próximos 90 dias
- [ ] Completar migração de todos os módulos backend
- [ ] Completar componentização de todas as páginas frontend
- [ ] Provisionar Redis e migrar sessões
- [ ] Implementar cache de dados frequentes
- [ ] Migrar para BullMQ (substituir node-cron)
- [ ] Implementar RLS no PostgreSQL
- [ ] Criptografar tokens sensíveis
- [ ] Implementar logs estruturados e métricas
- [ ] Setup de CI/CD com lint, type-check e testes automatizados
- [ ] Documentar arquitetura e onboarding para novos devs

---

## RESUMO DE IMPACTO

| Métrica | Antes | Depois |
|---|---|---|
| Maior arquivo backend | 5.954 linhas | ~400 linhas |
| Maior arquivo frontend | 10.521 linhas | ~600 linhas |
| Pools PG | 4 independentes | 1 centralizado |
| Índices de banco | 0 explícitos | 25+ |
| Foreign keys | 3 | 20+ |
| Rate limiting | 0 rotas | Todas as rotas críticas |
| Tempo de onboarding dev | Dias/semanas | Horas |
| Risco de vazamento multi-tenant | Alto | Baixo (RLS) |

import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, boolean, decimal, serial, json, jsonb, index, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const userSessions = pgTable("user_sessions", {
  sid: varchar("sid").primaryKey(),
  sess: json("sess").notNull(),
  expire: timestamp("expire", { precision: 6 }).notNull(),
});

// Clinics table - managed by Master admin
export const clinics = pgTable("clinics", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  slug: text("slug"),
  logo: text("logo"),
  cnpj: text("cnpj"),
  inscricaoMunicipal: text("inscricao_municipal"),
  codigoMunicipio: text("codigo_municipio"),
  email: text("email"),
  phone: text("phone"),
  cep: text("cep"),
  address: text("address"),
  addressNumber: text("address_number"),
  city: text("city"),
  state: text("state"),
  planTier: text("plan_tier").notNull().default('basic'), // basic, premium, enterprise
  status: text("status").notNull().default('active'), // active, suspended, cancelled
  moduleWaitlist: boolean("module_waitlist").notNull().default(true),
  moduleAiTranscription: boolean("module_ai_transcription").notNull().default(true),
  moduleTelemedicine: boolean("module_telemedicine").notNull().default(false),
  moduleAutoConfirmation: boolean("module_auto_confirmation").notNull().default(false),
  moduleOnlinePayments: boolean("module_online_payments").notNull().default(false),
  modulePublicBooking: boolean("module_public_booking").notNull().default(true),
  moduleTvPanel: boolean("module_tv_panel").notNull().default(true),
  moduleApi: boolean("module_api").notNull().default(false),
  modulePsychology: boolean("module_psychology").notNull().default(false),
  moduleVoiceChat: boolean("module_voice_chat").notNull().default(false),
  moduleSignature: boolean("module_signature").notNull().default(false),
  moduleReminders: boolean("module_reminders").notNull().default(false),
  moduleTts: boolean("module_tts").notNull().default(false),
  moduleDashboardMulti: boolean("module_dashboard_multi").notNull().default(false),
  moduleRepasses: boolean("module_repasses").notNull().default(false),
  maxTeamMembers: integer("max_team_members").notNull().default(3),
  maxAdminUsers: integer("max_admin_users").notNull().default(2),
  maxConvenios: integer("max_convenios").notNull().default(5),
  maxApiKeys: integer("max_api_keys").notNull().default(0),
  billingCycle: text("billing_cycle").notNull().default('monthly'),
  onlineFeePixPercent: decimal("online_fee_pix_percent", { precision: 5, scale: 2 }).notNull().default('0'),
  onlineFeeCreditPercent: decimal("online_fee_credit_percent", { precision: 5, scale: 2 }).notNull().default('0'),
  onlineFeeDebitPercent: decimal("online_fee_debit_percent", { precision: 5, scale: 2 }).notNull().default('0'),
  onlineFeeApplePayPercent: decimal("online_fee_apple_pay_percent", { precision: 5, scale: 2 }).notNull().default('0'),
  onlineFeeGooglePayPercent: decimal("online_fee_google_pay_percent", { precision: 5, scale: 2 }).notNull().default('0'),
  monthlyCredits: integer("monthly_credits").notNull().default(50),
  currentCredits: integer("current_credits").notNull().default(50),
  monthlyMessageCredits: integer("monthly_message_credits").notNull().default(100),
  currentMessageCredits: integer("current_message_credits").notNull().default(100),
  creditsResetDay: integer("credits_reset_day").notNull().default(1),
  monthlyPrice: decimal("monthly_price", { precision: 10, scale: 2 }).notNull().default('197.00'),
  bankName: text("bank_name"),
  bankAgency: text("bank_agency"),
  bankAccount: text("bank_account"),
  bankAccountType: text("bank_account_type"),
  pixKeyType: text("pix_key_type"),
  pixKey: text("pix_key"),
  accountHolder: text("account_holder"),
  accountHolderCpfCnpj: text("account_holder_cpf_cnpj"),
  focusNfeToken: text("focus_nfe_token"),
  nfseAmbiente: text("nfse_ambiente").notNull().default('homologacao'), // homologacao | producao
  nfseAliquotaIss: decimal("nfse_aliquota_iss", { precision: 5, scale: 2 }).notNull().default('5.00'),
  nfseItemListaServico: text("nfse_item_lista_servico").notNull().default('0801'),
  nfseCodigoTributarioMunicipio: text("nfse_codigo_tributario_municipio"),
  nfseCertFilename: text("nfse_cert_filename"),
  nfseCertData: text("nfse_cert_data"),
  nfseCertPassword: text("nfse_cert_password"),
  nfseCertUploadedAt: timestamp("nfse_cert_uploaded_at"),
  nfseCertExpiresAt: timestamp("nfse_cert_expires_at"),
  nfseCertStatus: text("nfse_cert_status"),
  aiConsultationProvider: text("ai_consultation_provider"),
  aiConsultationToken: text("ai_consultation_token"),
  aiConsultationModel: text("ai_consultation_model"),
  aiConsultationBaseUrl: text("ai_consultation_base_url"),
  aiPsychologyProvider: text("ai_psychology_provider"),
  aiPsychologyToken: text("ai_psychology_token"),
  aiPsychologyModel: text("ai_psychology_model"),
  aiPsychologyBaseUrl: text("ai_psychology_base_url"),
  stripeAccountId: text("stripe_account_id"),
  stripeAccountStatus: text("stripe_account_status").notNull().default('none'),
  stripeChargesEnabled: boolean("stripe_charges_enabled").notNull().default(false),
  stripePayoutsEnabled: boolean("stripe_payouts_enabled").notNull().default(false),
  stripeDetailsSubmitted: boolean("stripe_details_submitted").notNull().default(false),
  platformFeePercent: decimal("platform_fee_percent", { precision: 5, scale: 2 }).notNull().default('3.00'),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertClinicSchema = createInsertSchema(clinics).omit({
  id: true,
  createdAt: true,
});

export type InsertClinic = z.infer<typeof insertClinicSchema>;
export type Clinic = typeof clinics.$inferSelect;

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  name: text("name").notNull(),
  role: text("role").notNull().default('user'), // master, admin, user
  avatar: text("avatar"),
  clinicId: varchar("clinic_id").references(() => clinics.id, { onDelete: "restrict" }),
  clinicName: text("clinic_name"),
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export const appointments = pgTable("appointments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "restrict" }),
  clientId: varchar("client_id").references(() => clients.id, { onDelete: "set null" }),
  patientName: text("patient_name").notNull(),
  patientPhone: text("patient_phone"),
  patientCpf: text("patient_cpf"),
  patientAge: integer("patient_age"),
  patientAvatar: text("patient_avatar"),
  date: text("date").notNull(), // YYYY-MM-DD
  time: text("time").notNull(), // HH:mm
  duration: integer("duration").notNull().default(30),
  type: text("type").notNull(), // consultation, exam, follow-up, emergency
  attendanceType: text("attendance_type").default('presencial'), // presencial or telemedicina
  status: text("status").notNull().default('scheduled'), // scheduled, confirmed, checkin, calling, in-progress, completed, cancelled, no-show
  notes: text("notes"),
  doctor: text("doctor").notNull(),
  specialty: text("specialty"), // specialty of the doctor for this appointment
  paymentType: text("payment_type").default('particular'), // particular or convenio
  paymentStatus: text("payment_status").default('pending'), // pending, paid, refunded
  paymentMethod: text("payment_method"), // dinheiro, debito, credito, pix
  paymentAmount: decimal("payment_amount", { precision: 10, scale: 2 }),
  convenioId: varchar("convenio_id").references(() => convenios.id, { onDelete: "set null" }),
  convenioNumber: text("convenio_number"), // Patient's convenio card number
  telemedicineRoomId: text("telemedicine_room_id"), // Unique room ID for video call
  telemedicineCallEnded: boolean("telemedicine_call_ended").default(false),
  telemedicineCallEndedAt: timestamp("telemedicine_call_ended_at"),
  callingRoom: text("calling_room"),
  callingCount: integer("calling_count").default(1),
  confirmationChannel: text("confirmation_channel"), // whatsapp, presencial, ligacao
  source: text("source").default('manual'), // manual, online, waitlist
  stripePaymentIntentId: text("stripe_payment_intent_id"), // PI usado pra refund real via Stripe API
  stripeRefundId: text("stripe_refund_id"), // ID do refund Stripe quando estornado de verdade
  stripeRefundedAt: timestamp("stripe_refunded_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertAppointmentSchema = createInsertSchema(appointments).omit({
  id: true,
  createdAt: true,
});

export type InsertAppointment = z.infer<typeof insertAppointmentSchema>;
export type Appointment = typeof appointments.$inferSelect;

export const teamMembers = pgTable("team_members", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "restrict" }),
  name: text("name").notNull(),
  cpf: text("cpf"), // Brazilian CPF document
  email: text("email"),
  phone: text("phone"),
  role: text("role").notNull().default('medico'), // medico, recepcao, gerente
  specialties: text("specialties").array(),
  specialtyDurations: text("specialty_durations"), // JSON: { "Cardiologia": 45, "Dermatologia": 30 }
  crm: text("crm"), // Medical license number
  crmUf: text("crm_uf"), // CRM state (UF)
  consultationPrice: decimal("consultation_price", { precision: 10, scale: 2 }).notNull().default('0'),
  clinicPercentage: decimal("clinic_percentage", { precision: 5, scale: 2 }).notNull().default('30'),
  color: text("color").notNull().default('#4a9f91'),
  avatar: text("avatar"),
  isActive: boolean("is_active").notNull().default(true),
  attendsInPerson: boolean("attends_in_person").notNull().default(true), // Atende presencial
  attendsTelemedicine: boolean("attends_telemedicine").notNull().default(false), // Atende telemedicina
  acceptedConvenios: text("accepted_convenios").array(), // Array of convenio IDs this doctor accepts
  convenioSchedules: text("convenio_schedules"), // JSON: { convenioId: { type: 'clinic'|'custom', days: [], startTime: '', endTime: '' } }
  workDays: text("work_days").array(), // Array of days: ['mon', 'tue', 'wed', 'thu', 'fri']
  workHoursStart: text("work_hours_start").default('08:00'),
  workHoursEnd: text("work_hours_end").default('18:00'),
  workScheduleBlocks: text("work_schedule_blocks"), // JSON: [{ days: ['mon','tue'], startTime: '08:00', endTime: '18:00' }]
  notes: text("notes"),
  medicalRecordType: text("medical_record_type").notNull().default('geral'),
  username: text("username"), // Login username for doctor access
  password: text("password"), // Hashed password for doctor login
  hasLogin: boolean("has_login").default(false), // Whether this team member can login
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertTeamMemberSchema = createInsertSchema(teamMembers).omit({
  id: true,
  createdAt: true,
});

export type InsertTeamMember = z.infer<typeof insertTeamMemberSchema>;
export type TeamMember = typeof teamMembers.$inferSelect;

export const workSchedulePresets = pgTable("work_schedule_presets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  workDays: text("work_days").array(),
  workHoursStart: text("work_hours_start").notNull().default('08:00'),
  workHoursEnd: text("work_hours_end").notNull().default('18:00'),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertWorkSchedulePresetSchema = createInsertSchema(workSchedulePresets).omit({
  id: true,
  createdAt: true,
});

export type InsertWorkSchedulePreset = z.infer<typeof insertWorkSchedulePresetSchema>;
export type WorkSchedulePreset = typeof workSchedulePresets.$inferSelect;

export const convenios = pgTable("convenios", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "restrict" }),
  name: text("name").notNull(),
  code: text("code"), // Internal code for the convenio
  discountPercentage: decimal("discount_percentage", { precision: 5, scale: 2 }).notNull().default('0'),
  contactName: text("contact_name"),
  contactPhone: text("contact_phone"),
  contactEmail: text("contact_email"),
  address: text("address"),
  notes: text("notes"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertConvenioSchema = createInsertSchema(convenios).omit({
  id: true,
  createdAt: true,
});

export type InsertConvenio = z.infer<typeof insertConvenioSchema>;
export type Convenio = typeof convenios.$inferSelect;

// Waiting List for patients who want appointments when no slots are available
export const waitingList = pgTable("waiting_list", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "cascade" }),
  patientName: text("patient_name").notNull(),
  contactPhone: text("contact_phone").notNull(),
  contactEmail: text("contact_email"),
  doctorId: varchar("doctor_id").notNull().references(() => teamMembers.id, { onDelete: "cascade" }),
  doctorName: text("doctor_name").notNull(),
  specialty: text("specialty"),
  acceptAnyDoctor: boolean("accept_any_doctor").notNull().default(false), // true = any doctor with same specialty, false = specific doctor only
  preferredDates: text("preferred_dates").array(), // Array of preferred dates
  preferredWeekdays: text("preferred_weekdays").array(), // Array of preferred weekdays: segunda, terca, quarta, quinta, sexta, sabado, domingo
  preferredTimeStart: text("preferred_time_start"), // e.g., "08:00"
  preferredTimeEnd: text("preferred_time_end"), // e.g., "18:00"
  attendanceType: text("attendance_type").default('presencial'),
  notes: text("notes"),
  status: text("status").notNull().default('waiting'), // waiting, contacted, scheduled, cancelled
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertWaitingListSchema = createInsertSchema(waitingList).omit({
  id: true,
  createdAt: true,
});

export type InsertWaitingList = z.infer<typeof insertWaitingListSchema>;
export type WaitingList = typeof waitingList.$inferSelect;

// Notifications for waitlist when slots become available
export const waitlistNotifications = pgTable("waitlist_notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "cascade" }),
  waitingListId: varchar("waiting_list_id").notNull().references(() => waitingList.id, { onDelete: "cascade" }),
  patientName: text("patient_name").notNull(),
  contactPhone: text("contact_phone").notNull(),
  doctorId: varchar("doctor_id").notNull().references(() => teamMembers.id, { onDelete: "cascade" }),
  doctorName: text("doctor_name").notNull(),
  specialty: text("specialty"),
  availableDate: text("available_date").notNull(),
  availableTime: text("available_time").notNull(),
  status: text("status").notNull().default('pending'), // pending, confirmed, dismissed
  createdAt: timestamp("created_at").notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at"),
});

export const insertWaitlistNotificationSchema = createInsertSchema(waitlistNotifications).omit({
  id: true,
  createdAt: true,
  resolvedAt: true,
});

export type InsertWaitlistNotification = z.infer<typeof insertWaitlistNotificationSchema>;
export type WaitlistNotification = typeof waitlistNotifications.$inferSelect;

// Clients/Patients registry for tracking returning patients
export const clients = pgTable("clients", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "restrict" }),
  fullName: text("full_name").notNull(),
  phone: text("phone"),
  phoneDigits: text("phone_digits"), // Normalized phone for search (digits only)
  email: text("email"),
  
  // Demographics
  birthDate: text("birth_date"), // YYYY-MM-DD
  gender: text("gender"), // male, female, other
  cpf: text("cpf"), // Brazilian ID document
  rg: text("rg"), // Brazilian secondary ID
  
  // Address
  address: text("address"),
  addressNumber: text("address_number"),
  city: text("city"),
  state: text("state"),
  zipCode: text("zip_code"),
  
  // Medical info
  bloodType: text("blood_type"), // A+, A-, B+, B-, AB+, AB-, O+, O-
  allergies: text("allergies").array(),
  chronicConditions: text("chronic_conditions").array(),
  medications: text("medications").array(),
  
  // Emergency contact
  emergencyContactName: text("emergency_contact_name"),
  emergencyContactPhone: text("emergency_contact_phone"),
  
  // Preferences
  preferredDoctorId: varchar("preferred_doctor_id").references(() => teamMembers.id, { onDelete: "set null" }),
  convenioId: varchar("convenio_id").references(() => convenios.id, { onDelete: "set null" }),
  convenioNumber: text("convenio_number"),
  
  // Status
  status: text("status").notNull().default('active'), // active, inactive, blocked
  tags: text("tags").array(), // VIP, attention, new, etc
  notes: text("notes"),
  avatar: text("avatar"),

  // ===== Patient Portal credentials =====
  portalEmail: text("portal_email"),                                  // lowercase, unique per clinic when set
  portalEmailVerified: boolean("portal_email_verified").notNull().default(false),
  portalUsername: text("portal_username"),                            // unique per clinic when set
  portalPasswordHash: text("portal_password_hash"),                   // bcrypt hash
  portalLastAccess: timestamp("portal_last_access"),
  portalAccessEnabled: boolean("portal_access_enabled").notNull().default(true),
  portalLgpdAcceptedAt: timestamp("portal_lgpd_accepted_at"),
  portalLgpdVersion: text("portal_lgpd_version"),

  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at"),
}, (table) => [
  index("clients_clinic_portal_username_idx").on(table.clinicId, table.portalUsername),
  index("clients_clinic_portal_email_idx").on(table.clinicId, table.portalEmail),
  index("clients_clinic_cpf_idx").on(table.clinicId, table.cpf),
]);

export const insertClientSchema = createInsertSchema(clients).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertClient = z.infer<typeof insertClientSchema>;
export type Client = typeof clients.$inferSelect;

// Clinical notes for patients
export const patientNotes = pgTable("patient_notes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clientId: varchar("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  appointmentId: varchar("appointment_id").references(() => appointments.id, { onDelete: "set null" }),
  doctorId: varchar("doctor_id").references(() => teamMembers.id, { onDelete: "set null" }),
  doctorName: text("doctor_name"),
  
  type: text("type").notNull().default('general'), // general, diagnosis, prescription, exam-result, follow-up
  title: text("title"),
  content: text("content").notNull(),
  
  isPrivate: boolean("is_private").notNull().default(false), // Only visible to the doctor who created it
  isPinned: boolean("is_pinned").notNull().default(false),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at"),
});

export const insertPatientNoteSchema = createInsertSchema(patientNotes).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertPatientNote = z.infer<typeof insertPatientNoteSchema>;
export type PatientNote = typeof patientNotes.$inferSelect;

// Medical documents/attachments for patient records
export const medicalDocuments = pgTable("medical_documents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clientId: varchar("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  appointmentId: varchar("appointment_id").references(() => appointments.id, { onDelete: "set null" }),
  
  name: text("name").notNull(),
  type: text("type").notNull(), // exam, prescription, report, certificate, other
  category: text("category"), // lab, imaging, procedure, etc.
  description: text("description"),
  
  // File info
  fileName: text("file_name").notNull(),
  fileSize: integer("file_size"),
  mimeType: text("mime_type"),
  fileData: text("file_data"), // Base64 encoded file data for small files
  
  // Metadata
  doctorId: varchar("doctor_id").references(() => teamMembers.id, { onDelete: "set null" }),
  doctorName: text("doctor_name"),
  documentDate: text("document_date"), // Date of the exam/document
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertMedicalDocumentSchema = createInsertSchema(medicalDocuments).omit({
  id: true,
  createdAt: true,
});

export type InsertMedicalDocument = z.infer<typeof insertMedicalDocumentSchema>;
export type MedicalDocument = typeof medicalDocuments.$inferSelect;

// Attendance records for medical records
export const attendanceRecords = pgTable("attendance_records", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  appointmentId: varchar("appointment_id").notNull().references(() => appointments.id, { onDelete: "cascade" }),
  clientId: varchar("client_id").references(() => clients.id, { onDelete: "set null" }),
  doctorId: varchar("doctor_id").references(() => teamMembers.id, { onDelete: "set null" }),
  doctorName: text("doctor_name"),
  
  // Vital signs
  bloodPressure: text("blood_pressure"),
  heartRate: integer("heart_rate"),
  temperature: decimal("temperature", { precision: 4, scale: 1 }),
  weight: decimal("weight", { precision: 5, scale: 2 }),
  height: decimal("height", { precision: 5, scale: 2 }),
  oxygenSaturation: integer("oxygen_saturation"),
  
  // Clinical data
  mainComplaint: text("main_complaint"),
  historyPresentIllness: text("history_present_illness"),
  physicalExamination: text("physical_examination"),
  diagnosis: text("diagnosis"),
  treatmentPlan: text("treatment_plan"),
  prescriptions: text("prescriptions"),
  examRequests: text("exam_requests"),
  
  // Psychology-specific fields
  recordType: text("record_type").notNull().default('geral'),
  sessionNumber: integer("session_number"),
  demandDescription: text("demand_description"),
  emotionalState: text("emotional_state"),
  moodAppearance: text("mood_appearance"),
  familyDynamics: text("family_dynamics"),
  socialRelationships: text("social_relationships"),
  cognitiveAssessment: text("cognitive_assessment"),
  behavioralObservations: text("behavioral_observations"),
  therapeuticTechniques: text("therapeutic_techniques"),
  therapeuticObjectives: text("therapeutic_objectives"),
  sessionEvolution: text("session_evolution"),
  riskAssessment: text("risk_assessment"),
  homeworkAssignments: text("homework_assignments"),
  
  // Follow-up
  returnDate: text("return_date"),
  observations: text("observations"),
  
  // Timing
  startedAt: timestamp("started_at"),
  finishedAt: timestamp("finished_at"),
  attendanceDuration: integer("attendance_duration"),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at"),
});

export const insertAttendanceRecordSchema = createInsertSchema(attendanceRecords).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertAttendanceRecord = z.infer<typeof insertAttendanceRecordSchema>;
export type AttendanceRecord = typeof attendanceRecords.$inferSelect;

// Consultation Recordings table for AI transcription
export const consultationRecordings = pgTable("consultation_recordings", {
  id: serial("id").primaryKey(),
  attendanceRecordId: varchar("attendance_record_id").references(() => attendanceRecords.id, { onDelete: "set null" }),
  appointmentId: varchar("appointment_id").references(() => appointments.id, { onDelete: "set null" }),
  clientId: varchar("client_id").references(() => clients.id, { onDelete: "set null" }),
  
  audioUrl: text("audio_url"),
  audioDuration: integer("audio_duration"),
  
  transcription: text("transcription"),
  speakerDiarization: text("speaker_diarization"),
  
  aiSummary: text("ai_summary"),
  mainComplaint: text("main_complaint"),
  symptoms: text("symptoms"),
  suggestedDiagnosis: text("suggested_diagnosis"),
  suggestedTreatment: text("suggested_treatment"),
  suggestedPrescriptions: text("suggested_prescriptions"),
  suggestedExams: text("suggested_exams"),
  
  status: text("status").notNull().default("pending"),
  
  createdAt: timestamp("created_at").notNull().defaultNow(),
  processedAt: timestamp("processed_at"),
});

export const insertConsultationRecordingSchema = createInsertSchema(consultationRecordings).omit({
  id: true,
  createdAt: true,
  processedAt: true,
});

export type InsertConsultationRecording = z.infer<typeof insertConsultationRecordingSchema>;
export type ConsultationRecording = typeof consultationRecordings.$inferSelect;

// Chat tables for Gemini integration
export const conversations = pgTable("conversations", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  conversationId: integer("conversation_id").notNull().references(() => conversations.id, { onDelete: "cascade" }),
  role: text("role").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertConversationSchema = createInsertSchema(conversations).omit({
  id: true,
  createdAt: true,
});

export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  createdAt: true,
});

export type Conversation = typeof conversations.$inferSelect;
export type InsertConversation = z.infer<typeof insertConversationSchema>;
export type Message = typeof messages.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;

// Doctor Breaks - scheduled pauses in doctor's agenda
export const doctorBreaks = pgTable("doctor_breaks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "restrict" }),
  doctorId: varchar("doctor_id").notNull().references(() => teamMembers.id, { onDelete: "cascade" }),
  doctorName: text("doctor_name").notNull(),
  date: text("date").notNull(), // YYYY-MM-DD
  startTime: text("start_time").notNull(), // HH:mm
  endTime: text("end_time").notNull(), // HH:mm
  reason: text("reason"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertDoctorBreakSchema = createInsertSchema(doctorBreaks).omit({
  id: true,
  createdAt: true,
});

export type InsertDoctorBreak = z.infer<typeof insertDoctorBreakSchema>;
export type DoctorBreak = typeof doctorBreaks.$inferSelect;

// Recording Credits - monthly credits for consultation recording
export const recordingCredits = pgTable("recording_credits", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  credits: integer("credits").notNull().default(250),
  monthYear: text("month_year").notNull(), // Format: YYYY-MM
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertRecordingCreditsSchema = createInsertSchema(recordingCredits).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertRecordingCredits = z.infer<typeof insertRecordingCreditsSchema>;
export type RecordingCredits = typeof recordingCredits.$inferSelect;

// Medications database for prescription autocomplete
export const medications = pgTable("medications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  activeIngredient: text("active_ingredient"),
  concentration: text("concentration"),
  form: text("form"),
  category: text("category"),
  isCustom: boolean("is_custom").notNull().default(false),
  usageCount: integer("usage_count").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertMedicationSchema = createInsertSchema(medications).omit({
  id: true,
  createdAt: true,
});

export type InsertMedication = z.infer<typeof insertMedicationSchema>;
export type Medication = typeof medications.$inferSelect;

// Payment Method Fees - card and PIX processing fees configuration
export const paymentMethodFees = pgTable("payment_method_fees", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "cascade" }),
  creditFeePercentage: decimal("credit_fee_percentage", { precision: 5, scale: 2 }).notNull().default('0'),
  debitFeePercentage: decimal("debit_fee_percentage", { precision: 5, scale: 2 }).notNull().default('0'),
  pixFeePercentage: decimal("pix_fee_percentage", { precision: 5, scale: 2 }).notNull().default('0'),
  pixOnlineFeePercentage: decimal("pix_online_fee_percentage", { precision: 5, scale: 2 }).notNull().default('0'),
  creditoOnlineFeePercentage: decimal("credito_online_fee_percentage", { precision: 5, scale: 2 }).notNull().default('0'),
  debitoOnlineFeePercentage: decimal("debito_online_fee_percentage", { precision: 5, scale: 2 }).notNull().default('0'),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertPaymentMethodFeesSchema = createInsertSchema(paymentMethodFees).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertPaymentMethodFees = z.infer<typeof insertPaymentMethodFeesSchema>;
export type PaymentMethodFees = typeof paymentMethodFees.$inferSelect;

// WhatsApp API Configuration - per clinic settings for Vissmed send-template API
export const whatsappApiConfig = pgTable("whatsapp_api_config", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "cascade" }),
  apiUrl: text("api_url").notNull().default('https://api.vissmed.com/core/v2/api/chats/send-template'),
  accessToken: text("access_token").notNull(),
  clinicName: text("clinic_name"),
  clinicAddress: text("clinic_address"),
  templateId: text("template_id").notNull(),
  reminderTemplateId: text("reminder_template_id"),
  templateComponents: text("template_components").notNull().default('[]'),
  isActive: boolean("is_active").notNull().default(true),
  autoSendOnAvailability: boolean("auto_send_on_availability").notNull().default(true),
  newAppointmentApiUrl: text("new_appointment_api_url"),
  newAppointmentTemplateId: text("new_appointment_template_id"),
  newAppointmentTemplateComponents: text("new_appointment_template_components").default('[]'),
  newAppointmentIsActive: boolean("new_appointment_is_active").default(false),
  confirmationApiUrl: text("confirmation_api_url"),
  confirmationTemplateId: text("confirmation_template_id"),
  confirmationTemplateComponents: text("confirmation_template_components").default('[]'),
  confirmationIsActive: boolean("confirmation_is_active").default(false),
  confirmationDaysBefore: integer("confirmation_days_before").default(1),
  reminderApiUrl: text("reminder_api_url"),
  reminderTemplateComponents: text("reminder_template_components").default('[]'),
  reminderIsActive: boolean("reminder_is_active").default(false),
  reminderHoursBefore: integer("reminder_hours_before").default(5),
  // Telemedicina — confirmação no 1º agendamento (inclui link da consulta)
  telemedConfirmationApiUrl: text("telemed_confirmation_api_url"),
  telemedConfirmationTemplateId: text("telemed_confirmation_template_id"),
  telemedConfirmationTemplateComponents: text("telemed_confirmation_template_components").default('[]'),
  telemedConfirmationIsActive: boolean("telemed_confirmation_is_active").default(false),
  // Telemedicina — lembretes (mesmo cronograma dos lembretes presenciais)
  telemedReminderApiUrl: text("telemed_reminder_api_url"),
  telemedReminderTemplateId: text("telemed_reminder_template_id"),
  telemedReminderTemplateComponents: text("telemed_reminder_template_components").default('[]'),
  telemedReminderIsActive: boolean("telemed_reminder_is_active").default(false),
  // Telemedicina — pré-consulta (X min antes: dicas + botão de entrar na sala)
  telemedPreCallApiUrl: text("telemed_precall_api_url"),
  telemedPreCallTemplateId: text("telemed_precall_template_id"),
  telemedPreCallTemplateComponents: text("telemed_precall_template_components").default('[]'),
  telemedPreCallIsActive: boolean("telemed_precall_is_active").default(false),
  telemedPreCallMinutesBefore: integer("telemed_precall_minutes_before").default(10),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertWhatsappApiConfigSchema = createInsertSchema(whatsappApiConfig).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertWhatsappApiConfig = z.infer<typeof insertWhatsappApiConfigSchema>;
export type WhatsappApiConfig = typeof whatsappApiConfig.$inferSelect;

// WhatsApp Messages - tracking messages sent to patients
export const whatsappMessages = pgTable("whatsapp_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "cascade" }),
  notificationId: varchar("notification_id"),
  waitingListId: varchar("waiting_list_id"),
  patientName: text("patient_name").notNull(),
  phone: text("phone").notNull(),
  message: text("message").notNull(),
  messageType: text("message_type"), // waitlist_availability | new_appointment | confirmation | reminder | other
  status: text("status").notNull().default('pending'), // pending, sent, delivered, failed, confirmed, rejected
  apiResponse: text("api_response"),
  sentAt: timestamp("sent_at"),
  confirmedAt: timestamp("confirmed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertWhatsappMessageSchema = createInsertSchema(whatsappMessages).omit({
  id: true,
  createdAt: true,
});

export type InsertWhatsappMessage = z.infer<typeof insertWhatsappMessageSchema>;
export type WhatsappMessage = typeof whatsappMessages.$inferSelect;

export const appointmentReminders = pgTable("appointment_reminders", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  minutesBefore: integer("minutes_before").notNull(),
  templateId: text("template_id"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertAppointmentReminderSchema = createInsertSchema(appointmentReminders).omit({
  id: true,
  createdAt: true,
});

export type InsertAppointmentReminder = z.infer<typeof insertAppointmentReminderSchema>;
export type AppointmentReminder = typeof appointmentReminders.$inferSelect;

export const sentReminders = pgTable("sent_reminders", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "cascade" }),
  appointmentId: varchar("appointment_id").notNull().references(() => appointments.id, { onDelete: "cascade" }),
  reminderId: varchar("reminder_id").notNull(),
  patientName: text("patient_name").notNull(),
  patientPhone: text("patient_phone").notNull(),
  appointmentDate: text("appointment_date").notNull(),
  appointmentTime: text("appointment_time").notNull(),
  doctor: text("doctor").notNull(),
  specialty: text("specialty"),
  status: text("status").notNull().default('sent'),
  cancelledAt: timestamp("cancelled_at"),
  cancelReason: text("cancel_reason"),
  sentAt: timestamp("sent_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertSentReminderSchema = createInsertSchema(sentReminders).omit({
  id: true,
  sentAt: true,
  createdAt: true,
});

export type InsertSentReminder = z.infer<typeof insertSentReminderSchema>;
export type SentReminder = typeof sentReminders.$inferSelect;

export const sentConfirmations = pgTable("sent_confirmations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "cascade" }),
  appointmentId: varchar("appointment_id").notNull().references(() => appointments.id, { onDelete: "cascade" }),
  patientName: text("patient_name").notNull(),
  patientPhone: text("patient_phone").notNull(),
  appointmentDate: text("appointment_date").notNull(),
  appointmentTime: text("appointment_time").notNull(),
  doctor: text("doctor").notNull(),
  specialty: text("specialty"),
  status: text("status").notNull().default('sent'),
  confirmedAt: timestamp("confirmed_at"),
  cancelledAt: timestamp("cancelled_at"),
  cancelReason: text("cancel_reason"),
  sentAt: timestamp("sent_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertSentConfirmationSchema = createInsertSchema(sentConfirmations).omit({
  id: true,
  sentAt: true,
  createdAt: true,
});

export type InsertSentConfirmation = z.infer<typeof insertSentConfirmationSchema>;
export type SentConfirmation = typeof sentConfirmations.$inferSelect;

// Doctor electronic signatures
export const doctorSignatures = pgTable("doctor_signatures", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "restrict" }),
  teamMemberId: varchar("team_member_id").notNull().references(() => teamMembers.id, { onDelete: "cascade" }),
  signatureData: text("signature_data").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertDoctorSignatureSchema = createInsertSchema(doctorSignatures).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertDoctorSignature = z.infer<typeof insertDoctorSignatureSchema>;
export type DoctorSignature = typeof doctorSignatures.$inferSelect;

// Signed documents log (audit trail)
export const signedDocuments = pgTable("signed_documents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  medicalDocumentId: varchar("medical_document_id").references(() => medicalDocuments.id, { onDelete: "set null" }),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "restrict" }),
  teamMemberId: varchar("team_member_id").notNull().references(() => teamMembers.id, { onDelete: "restrict" }),
  doctorName: text("doctor_name").notNull(),
  crm: text("crm"),
  crmUf: text("crm_uf"),
  patientName: text("patient_name"),
  documentType: text("document_type").notNull(), // atestado, receituario, laudo, etc
  hashSha256: text("hash_sha256").notNull(),
  verificationCode: text("verification_code").notNull().unique(),
  signatureProvider: text("signature_provider").notNull().default('internal'), // internal, icp_brasil, docusign, etc
  signatureLevel: text("signature_level").notNull().default('simple'), // simple, advanced, qualified
  signedAt: timestamp("signed_at").notNull().defaultNow(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertSignedDocumentSchema = createInsertSchema(signedDocuments).omit({
  id: true,
  signedAt: true,
  createdAt: true,
});

export type InsertSignedDocument = z.infer<typeof insertSignedDocumentSchema>;
export type SignedDocument = typeof signedDocuments.$inferSelect;

export const pendingTelemedicineAppointments = pgTable("pending_telemedicine_appointments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "cascade" }),
  stripeSessionId: text("stripe_session_id"),
  appointmentData: text("appointment_data").notNull(),
  status: text("status").notNull().default('pending'),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertPendingTelemedicineSchema = createInsertSchema(pendingTelemedicineAppointments).omit({
  id: true,
  createdAt: true,
});

export type InsertPendingTelemedicine = z.infer<typeof insertPendingTelemedicineSchema>;
export type PendingTelemedicineAppointment = typeof pendingTelemedicineAppointments.$inferSelect;

export const paymentTransfers = pgTable("payment_transfers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "restrict" }),
  clinicName: text("clinic_name").notNull(),
  periodStart: text("period_start").notNull(),
  periodEnd: text("period_end").notNull(),
  grossAmount: decimal("gross_amount", { precision: 10, scale: 2 }).notNull(),
  feeAmount: decimal("fee_amount", { precision: 10, scale: 2 }).notNull(),
  netAmount: decimal("net_amount", { precision: 10, scale: 2 }).notNull(),
  appointmentCount: integer("appointment_count").notNull().default(0),
  methodBreakdown: text("method_breakdown"),
  status: text("status").notNull().default('pending'),
  paidAt: timestamp("paid_at"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertPaymentTransferSchema = createInsertSchema(paymentTransfers).omit({
  id: true,
  createdAt: true,
});

export type InsertPaymentTransfer = z.infer<typeof insertPaymentTransferSchema>;
export type PaymentTransfer = typeof paymentTransfers.$inferSelect;

export const tvPanelConfigs = pgTable("tv_panel_configs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "cascade" }),
  clinicName: text("clinic_name"),
  showLogo: boolean("show_logo").notNull().default(true),
  logoUrl: text("logo_url"),
  headerMessage: text("header_message").default('Bem-vindo'),
  footerMessage: text("footer_message"),
  tickerMessage: text("ticker_message"),
  primaryColor: text("primary_color").notNull().default('#4a9f91'),
  backgroundColor: text("background_color").notNull().default('#0f172a'),
  textColor: text("text_color").notNull().default('#ffffff'),
  showDoctorName: boolean("show_doctor_name").notNull().default(true),
  showSpecialty: boolean("show_specialty").notNull().default(true),
  showTime: boolean("show_time").notNull().default(true),
  showRoom: boolean("show_room").notNull().default(false),
  maxItems: integer("max_items").notNull().default(8),
  refreshInterval: integer("refresh_interval").notNull().default(15),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertTvPanelConfigSchema = createInsertSchema(tvPanelConfigs).omit({
  id: true,
  createdAt: true,
});

export type InsertTvPanelConfig = z.infer<typeof insertTvPanelConfigSchema>;
export type TvPanelConfig = typeof tvPanelConfigs.$inferSelect;

export const apiKeys = pgTable("api_keys", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  key: text("key").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  lastUsedAt: timestamp("last_used_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertApiKeySchema = createInsertSchema(apiKeys).omit({
  id: true,
  lastUsedAt: true,
  createdAt: true,
});

export type InsertApiKey = z.infer<typeof insertApiKeySchema>;
export type ApiKey = typeof apiKeys.$inferSelect;

export const patientCredits = pgTable("patient_credits", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "restrict" }),
  clientId: varchar("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  appointmentId: varchar("appointment_id").references(() => appointments.id, { onDelete: "set null" }),
  type: text("type").notNull(), // payment, consumption, refund
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  balance: decimal("balance", { precision: 10, scale: 2 }).notNull(),
  description: text("description"),
  paymentMethod: text("payment_method"),
  refundType: text("refund_type"), // total, partial, installment
  refundInstallments: integer("refund_installments"),
  refundInstallmentNumber: integer("refund_installment_number"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertPatientCreditSchema = createInsertSchema(patientCredits).omit({
  id: true,
  createdAt: true,
});

export type InsertPatientCredit = z.infer<typeof insertPatientCreditSchema>;
export type PatientCredit = typeof patientCredits.$inferSelect;

// NFS-e emissions (Focus NFe) — tracks each emission for status reconciliation + PDF/XML.
export const nfseEmissions = pgTable("nfse_emissions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "cascade" }),
  clientId: varchar("client_id").references(() => clients.id, { onDelete: "set null" }),
  ref: text("ref").notNull(), // Focus NFe ref (idempotency key)
  ambiente: text("ambiente").notNull().default('homologacao'), // homologacao | producao
  source: text("source").notNull(), // transaction | appointment | manual
  sourceId: text("source_id"), // transactionId / appointmentId when applicable
  status: text("status").notNull().default('processando_autorizacao'), // processando_autorizacao | autorizado | cancelado | erro_autorizacao
  numero: text("numero"),
  codigoVerificacao: text("codigo_verificacao"),
  urlPdf: text("url_pdf"),
  urlXml: text("url_xml"),
  valorServicos: decimal("valor_servicos", { precision: 10, scale: 2 }),
  tomadorNome: text("tomador_nome"),
  tomadorCpfCnpj: text("tomador_cpf_cnpj"),
  discriminacao: text("discriminacao"),
  errorMessage: text("error_message"),
  origin: text("origin").notNull().default('admin'), // admin | patient_portal
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (table) => [
  uniqueIndex("nfse_emissions_ref_uidx").on(table.ref),
  index("nfse_emissions_clinic_status_idx").on(table.clinicId, table.status),
]);

export const insertNfseEmissionSchema = createInsertSchema(nfseEmissions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertNfseEmission = z.infer<typeof insertNfseEmissionSchema>;
export type NfseEmission = typeof nfseEmissions.$inferSelect;

export const cashRegisterSessions = pgTable("cash_register_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "restrict" }),
  openedBy: varchar("opened_by").notNull(),
  openedAt: timestamp("opened_at").notNull().defaultNow(),
  closedBy: varchar("closed_by"),
  closedAt: timestamp("closed_at"),
  openingBalance: decimal("opening_balance", { precision: 10, scale: 2 }).notNull().default("0"),
  closingBalance: decimal("closing_balance", { precision: 10, scale: 2 }),
  expectedBalance: decimal("expected_balance", { precision: 10, scale: 2 }),
  difference: decimal("difference", { precision: 10, scale: 2 }),
  status: text("status").notNull().default("open"),
  notes: text("notes"),
});

export const insertCashRegisterSessionSchema = createInsertSchema(cashRegisterSessions).omit({
  id: true,
  openedAt: true,
});

export type InsertCashRegisterSession = z.infer<typeof insertCashRegisterSessionSchema>;
export type CashRegisterSession = typeof cashRegisterSessions.$inferSelect;

export const cashRegisterTransactions = pgTable("cash_register_transactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "restrict" }),
  sessionId: varchar("session_id").notNull().references(() => cashRegisterSessions.id, { onDelete: "cascade" }),
  type: text("type").notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  description: text("description"),
  category: text("category").notNull(),
  createdBy: varchar("created_by").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  paymentMethod: text("payment_method"),
  appointmentId: varchar("appointment_id").references(() => appointments.id, { onDelete: "set null" }),
});

export const insertCashRegisterTransactionSchema = createInsertSchema(cashRegisterTransactions).omit({
  id: true,
  createdAt: true,
});

export type InsertCashRegisterTransaction = z.infer<typeof insertCashRegisterTransactionSchema>;
export type CashRegisterTransaction = typeof cashRegisterTransactions.$inferSelect;

export const auditLogs = pgTable("audit_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").references(() => clinics.id, { onDelete: "cascade" }),
  userId: varchar("user_id"),
  userName: text("user_name"),
  userRole: text("user_role"),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: varchar("entity_id"),
  oldData: jsonb("old_data"),
  newData: jsonb("new_data"),
  ip: text("ip"),
  userAgent: text("user_agent"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("audit_logs_clinic_id_idx").on(table.clinicId),
  index("audit_logs_user_id_idx").on(table.userId),
  index("audit_logs_entity_idx").on(table.entity, table.entityId),
  index("audit_logs_action_idx").on(table.action),
  index("audit_logs_created_at_idx").on(table.createdAt),
  index("audit_logs_clinic_created_idx").on(table.clinicId, table.createdAt),
]);

export const insertAuditLogSchema = createInsertSchema(auditLogs).omit({
  id: true,
  createdAt: true,
});

export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
export type AuditLog = typeof auditLogs.$inferSelect;

export const shortLinks = pgTable("short_links", {
  code: varchar("code").primaryKey(),
  originalUrl: text("original_url").notNull(),
  clinicId: varchar("clinic_id").references(() => clinics.id, { onDelete: "cascade" }),
  createdBy: varchar("created_by"),
  clickCount: integer("click_count").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("short_links_clinic_id_idx").on(table.clinicId),
  index("short_links_original_url_idx").on(table.originalUrl),
]);

export const insertShortLinkSchema = createInsertSchema(shortLinks).omit({
  createdAt: true,
  clickCount: true,
});

export type InsertShortLink = z.infer<typeof insertShortLinkSchema>;
export type ShortLink = typeof shortLinks.$inferSelect;

// ============================================================================
// Patient Portal: OTP codes + LGPD requests
// ============================================================================

export const patientEmailOtps = pgTable("patient_email_otps", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").references(() => clinics.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  codeHash: text("code_hash").notNull(),
  purpose: text("purpose").notNull(), // login_start, password_reset, email_verification
  expiresAt: timestamp("expires_at").notNull(),
  attempts: integer("attempts").notNull().default(0),
  consumed: boolean("consumed").notNull().default(false),
  ipAddress: text("ip_address"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("patient_email_otps_email_idx").on(table.email, table.clinicId),
  index("patient_email_otps_expires_idx").on(table.expiresAt),
]);

export const insertPatientEmailOtpSchema = createInsertSchema(patientEmailOtps).omit({
  id: true,
  createdAt: true,
});
export type InsertPatientEmailOtp = z.infer<typeof insertPatientEmailOtpSchema>;
export type PatientEmailOtp = typeof patientEmailOtps.$inferSelect;

export const patientLgpdRequests = pgTable("patient_lgpd_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "cascade" }),
  clientId: varchar("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // export, deletion
  status: text("status").notNull().default("pending"), // pending, completed, rejected
  reason: text("reason"),
  notes: text("notes"),
  requestedAt: timestamp("requested_at").notNull().defaultNow(),
  processedAt: timestamp("processed_at"),
  processedBy: varchar("processed_by"),
}, (table) => [
  index("patient_lgpd_requests_clinic_idx").on(table.clinicId, table.status),
  index("patient_lgpd_requests_client_idx").on(table.clientId),
]);

export const insertPatientLgpdRequestSchema = createInsertSchema(patientLgpdRequests).omit({
  id: true,
  requestedAt: true,
  processedAt: true,
  processedBy: true,
  status: true,
});
export type InsertPatientLgpdRequest = z.infer<typeof insertPatientLgpdRequestSchema>;
export type PatientLgpdRequest = typeof patientLgpdRequests.$inferSelect;

// ============================================================================
// Newsletter (landing page subscriptions)
// ============================================================================

export const newsletterSubscribers = pgTable("newsletter_subscribers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  status: text("status").notNull().default("active"), // active | unsubscribed
  source: text("source").notNull().default("landing_footer"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  unsubscribedAt: timestamp("unsubscribed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("newsletter_subscribers_status_idx").on(table.status),
  index("newsletter_subscribers_created_idx").on(table.createdAt),
]);

export const insertNewsletterSubscriberSchema = createInsertSchema(newsletterSubscribers).omit({
  id: true,
  createdAt: true,
  unsubscribedAt: true,
  status: true,
});
export type InsertNewsletterSubscriber = z.infer<typeof insertNewsletterSubscriberSchema>;
export type NewsletterSubscriber = typeof newsletterSubscribers.$inferSelect;

// Landing page plans (editable from master dashboard)
export const landingPlans = pgTable("landing_plans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  tagline: text("tagline").notNull().default(""),
  description: text("description").notNull().default(""),
  priceMonthly: integer("price_monthly").notNull().default(0),
  priceAnnual: integer("price_annual").notNull().default(0),
  discount: integer("discount").notNull().default(0),
  popular: boolean("popular").notNull().default(false),
  iconName: text("icon_name").notNull().default("Zap"),
  highlights: text("highlights").notNull().default(""),
  features: jsonb("features").notNull().default(sql`'[]'::jsonb`),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertLandingPlanSchema = createInsertSchema(landingPlans).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertLandingPlan = z.infer<typeof insertLandingPlanSchema>;
export type LandingPlan = typeof landingPlans.$inferSelect;

// Landing page add-ons (avulsos)
export const landingAddons = pgTable("landing_addons", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  label: text("label").notNull(),
  price: text("price").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertLandingAddonSchema = createInsertSchema(landingAddons).omit({
  id: true,
  createdAt: true,
});
export type InsertLandingAddon = z.infer<typeof insertLandingAddonSchema>;
export type LandingAddon = typeof landingAddons.$inferSelect;

// App-wide settings (singleton row with id='default').
// Holds default AI tokens applied to every newly created clinic.
export const appSettings = pgTable("app_settings", {
  id: varchar("id").primaryKey().default('default'),
  defaultAiConsultationProvider: text("default_ai_consultation_provider"),
  defaultAiConsultationToken: text("default_ai_consultation_token"),
  defaultAiConsultationModel: text("default_ai_consultation_model"),
  defaultAiConsultationBaseUrl: text("default_ai_consultation_base_url"),
  defaultAiPsychologyProvider: text("default_ai_psychology_provider"),
  defaultAiPsychologyToken: text("default_ai_psychology_token"),
  defaultAiPsychologyModel: text("default_ai_psychology_model"),
  defaultAiPsychologyBaseUrl: text("default_ai_psychology_base_url"),
  defaultFocusNfeToken: text("default_focus_nfe_token"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertAppSettingsSchema = createInsertSchema(appSettings).omit({
  id: true,
  updatedAt: true,
});
export type AppSettings = typeof appSettings.$inferSelect;

// Patient ratings for completed appointments. One rating per appointment.
export const appointmentRatings = pgTable("appointment_ratings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clinicId: varchar("clinic_id").notNull().references(() => clinics.id, { onDelete: "cascade" }),
  doctorId: varchar("doctor_id").notNull().references(() => teamMembers.id, { onDelete: "cascade" }),
  appointmentId: varchar("appointment_id").notNull().unique().references(() => appointments.id, { onDelete: "cascade" }),
  clientId: varchar("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  stars: integer("stars").notNull(),
  comment: text("comment"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("appointment_ratings_doctor_idx").on(table.doctorId),
  index("appointment_ratings_clinic_idx").on(table.clinicId),
]);

export const insertAppointmentRatingSchema = createInsertSchema(appointmentRatings).omit({
  id: true,
  createdAt: true,
});
export type InsertAppointmentRating = z.infer<typeof insertAppointmentRatingSchema>;
export type AppointmentRating = typeof appointmentRatings.$inferSelect;

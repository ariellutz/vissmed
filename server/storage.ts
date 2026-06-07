import fs from "fs";
import { eq, and, or, ilike, inArray, sql, asc, desc, ne, gte, lte, isNotNull } from "drizzle-orm";
import { 
  type User, 
  type InsertUser, 
  type Appointment, 
  type InsertAppointment,
  type TeamMember,
  type InsertTeamMember,
  type WorkSchedulePreset,
  type InsertWorkSchedulePreset,
  type Convenio,
  type InsertConvenio,
  type WaitingList,
  type InsertWaitingList,
  type WaitlistNotification,
  type InsertWaitlistNotification,
  type Client,
  type InsertClient,
  type PatientNote,
  type InsertPatientNote,
  type MedicalDocument,
  type InsertMedicalDocument,
  type AttendanceRecord,
  type InsertAttendanceRecord,
  type ConsultationRecording,
  type InsertConsultationRecording,
  type DoctorBreak,
  type InsertDoctorBreak,
  type RecordingCredits,
  type Medication,
  type InsertMedication,
  type Clinic,
  type InsertClinic,
  type PaymentMethodFees,
  type InsertPaymentMethodFees,
  type WhatsappApiConfig,
  type InsertWhatsappApiConfig,
  type WhatsappMessage,
  type InsertWhatsappMessage,
  users,
  appointments,
  teamMembers,
  workSchedulePresets,
  convenios,
  waitingList,
  waitlistNotifications,
  clients,
  patientNotes,
  medicalDocuments,
  attendanceRecords,
  consultationRecordings,
  doctorBreaks,
  recordingCredits,
  medications,
  clinics,
  paymentMethodFees,
  whatsappApiConfig,
  whatsappMessages,
  type AppointmentReminder,
  type InsertAppointmentReminder,
  type SentReminder,
  type InsertSentReminder,
  appointmentReminders,
  sentReminders,
  type DoctorSignature,
  type InsertDoctorSignature,
  type SignedDocument,
  type InsertSignedDocument,
  doctorSignatures,
  signedDocuments,
  type PendingTelemedicineAppointment,
  type InsertPendingTelemedicine,
  pendingTelemedicineAppointments,
  type PaymentTransfer,
  type InsertPaymentTransfer,
  paymentTransfers,
  type SentConfirmation,
  type InsertSentConfirmation,
  sentConfirmations,
  type TvPanelConfig,
  type InsertTvPanelConfig,
  tvPanelConfigs,
  type ApiKey,
  type InsertApiKey,
  apiKeys,
  type PatientCredit,
  type InsertPatientCredit,
  patientCredits,
  type CashRegisterSession,
  type InsertCashRegisterSession,
  cashRegisterSessions,
  type CashRegisterTransaction,
  type InsertCashRegisterTransaction,
  cashRegisterTransactions,
  type NfseEmission,
  type InsertNfseEmission,
  nfseEmissions
} from "@shared/schema";

import { pool } from "./db/pool";
import { db } from "./db/drizzle";
export { pool, db };

export interface IStorage {
  // User methods
  getUsers(): Promise<User[]>;
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, user: Partial<InsertUser>): Promise<User | undefined>;
  
  // Appointment methods
  getAppointments(clinicId?: string, date?: string, doctor?: string, search?: string, clientId?: string, startDate?: string, endDate?: string, limit?: number, offset?: number): Promise<Appointment[]>;
  getAppointment(id: string, clinicId?: string): Promise<Appointment | undefined>;
  getAppointmentByRoomId(roomId: string): Promise<Appointment | undefined>;
  createAppointment(appointment: InsertAppointment): Promise<Appointment>;
  updateAppointment(id: string, appointment: Partial<InsertAppointment>, clinicId?: string): Promise<Appointment | undefined>;
  deleteAppointment(id: string, clinicId?: string): Promise<boolean>;
  markNoShowAppointments(minutesOverdue: number): Promise<number>;

  // Team member methods
  getTeamMembers(clinicId?: string, activeOnly?: boolean): Promise<TeamMember[]>;
  getTeamMember(id: string, clinicId?: string): Promise<TeamMember | undefined>;
  getTeamMemberByUsername(username: string): Promise<TeamMember | undefined>;
  createTeamMember(member: InsertTeamMember): Promise<TeamMember>;
  updateTeamMember(id: string, member: Partial<InsertTeamMember>, clinicId?: string): Promise<TeamMember | undefined>;
  deleteTeamMember(id: string, clinicId?: string): Promise<boolean>;

  // Work schedule preset methods
  getWorkSchedulePresets(clinicId?: string): Promise<WorkSchedulePreset[]>;
  getWorkSchedulePreset(id: string, clinicId?: string): Promise<WorkSchedulePreset | undefined>;
  createWorkSchedulePreset(preset: InsertWorkSchedulePreset): Promise<WorkSchedulePreset>;
  updateWorkSchedulePreset(id: string, preset: Partial<InsertWorkSchedulePreset>, clinicId?: string): Promise<WorkSchedulePreset | undefined>;
  deleteWorkSchedulePreset(id: string, clinicId?: string): Promise<boolean>;

  // Convenio methods
  getConvenios(clinicId?: string, activeOnly?: boolean): Promise<Convenio[]>;
  getConvenio(id: string, clinicId?: string): Promise<Convenio | undefined>;
  createConvenio(convenio: InsertConvenio): Promise<Convenio>;
  updateConvenio(id: string, convenio: Partial<InsertConvenio>, clinicId?: string): Promise<Convenio | undefined>;
  deleteConvenio(id: string, clinicId?: string): Promise<boolean>;
  getConvenioUsageCount(convenioId: string): Promise<number>;
  getConvenioAppointments(convenioId: string, startDate?: string, endDate?: string): Promise<Appointment[]>;

  // Waiting List methods
  getWaitingList(clinicId?: string, doctorId?: string): Promise<WaitingList[]>;
  getWaitingListEntry(id: string, clinicId?: string): Promise<WaitingList | undefined>;
  createWaitingListEntry(entry: InsertWaitingList): Promise<WaitingList>;
  updateWaitingListEntry(id: string, entry: Partial<InsertWaitingList>, clinicId?: string): Promise<WaitingList | undefined>;
  deleteWaitingListEntry(id: string, clinicId?: string): Promise<boolean>;

  // Waitlist Notification methods  
  getPendingNotifications(clinicId?: string): Promise<WaitlistNotification[]>;
  getNotification(id: string, clinicId?: string): Promise<WaitlistNotification | undefined>;
  createNotification(notification: InsertWaitlistNotification): Promise<WaitlistNotification>;
  updateNotification(id: string, notification: Partial<WaitlistNotification>, clinicId?: string): Promise<WaitlistNotification | undefined>;
  dismissNotification(id: string, clinicId?: string): Promise<WaitlistNotification | undefined>;
  confirmNotification(id: string, clinicId?: string): Promise<WaitlistNotification | undefined>;
  dismissNotificationsForSlot(doctorName: string, date: string, time: string, excludeNotificationId?: string, clinicId?: string): Promise<number>;
  dismissNotificationsForWaitlistEntry(waitlistId: string): Promise<number>;

  // Availability methods
  getDoctorAvailability(doctorId: string, date: string, duration?: number, overrideStart?: string, overrideEnd?: string): Promise<{ time: string; available: boolean }[]>;
  isTimeDuringBreak(doctorId: string, date: string, time: string): Promise<boolean>;
  checkAndCreateWaitlistNotifications(doctorId: string, date: string, time: string): Promise<WaitlistNotification[]>;
  checkAllWaitlistAvailability(clinicId?: string): Promise<{ entryId: string; slot: { date: string; time: string; doctorId: string; doctorName: string } }[]>;

  // Client methods
  getClients(clinicId?: string): Promise<Client[]>;
  getClient(id: string, clinicId?: string): Promise<Client | undefined>;
  getClientByCpf(cpf: string, clinicId: string): Promise<Client | undefined>;
  searchClients(clinicId?: string, query?: string): Promise<Client[]>;
  findClientByNameOrPhone(name: string, phone?: string, clinicId?: string): Promise<Client | undefined>;
  createClient(client: InsertClient): Promise<Client>;
  updateClient(id: string, client: Partial<InsertClient>, clinicId?: string): Promise<Client | undefined>;
  getClientHistory(clientId: string): Promise<Appointment[]>;
  deactivateInactiveClients(cutoffDate: string): Promise<number>;

  // Patient Notes methods
  getPatientNotes(clientId: string): Promise<PatientNote[]>;
  createPatientNote(note: InsertPatientNote): Promise<PatientNote>;
  updatePatientNote(id: string, note: Partial<InsertPatientNote>, clientId?: string): Promise<PatientNote | undefined>;
  deletePatientNote(id: string, clientId?: string): Promise<boolean>;

  // Medical Documents methods
  getMedicalDocuments(clientId: string): Promise<MedicalDocument[]>;
  getMedicalDocumentById(id: string): Promise<MedicalDocument | undefined>;
  getMedicalDocumentsByAppointmentId(appointmentId: string): Promise<MedicalDocument[]>;
  createMedicalDocument(doc: InsertMedicalDocument): Promise<MedicalDocument>;
  deleteMedicalDocument(id: string): Promise<boolean>;

  // Attendance Records methods
  getAttendanceRecord(appointmentId: string): Promise<AttendanceRecord | undefined>;
  getAttendanceRecordById(id: string): Promise<AttendanceRecord | undefined>;
  getAttendanceRecordsByClientId(clientId: string): Promise<AttendanceRecord[]>;
  createAttendanceRecord(record: InsertAttendanceRecord): Promise<AttendanceRecord>;
  updateAttendanceRecord(id: string, record: Partial<InsertAttendanceRecord>): Promise<AttendanceRecord | undefined>;

  // Consultation Recording methods
  getConsultationRecordings(clientId?: string): Promise<ConsultationRecording[]>;
  getConsultationRecording(id: number): Promise<ConsultationRecording | undefined>;
  createConsultationRecording(recording: InsertConsultationRecording): Promise<ConsultationRecording>;
  updateConsultationRecording(id: number, recording: Partial<InsertConsultationRecording>): Promise<ConsultationRecording | undefined>;

  // Doctor Breaks methods
  getDoctorBreaks(doctorId?: string, date?: string, clinicId?: string): Promise<DoctorBreak[]>;
  getDoctorBreak(id: string, clinicId?: string): Promise<DoctorBreak | undefined>;
  createDoctorBreak(breakData: InsertDoctorBreak): Promise<DoctorBreak>;
  updateDoctorBreak(id: string, breakData: Partial<InsertDoctorBreak>, clinicId?: string): Promise<DoctorBreak | undefined>;
  deleteDoctorBreak(id: string, clinicId?: string): Promise<boolean>;

  // Recording Credits methods
  getRecordingCredits(clinicId?: string): Promise<RecordingCredits & { maxCredits?: number } | undefined>;
  useRecordingCredit(clinicId?: string): Promise<RecordingCredits | undefined>;
  resetClinicCredits(clinicId: string): Promise<void>;
  resetCreditsForToday(): Promise<number>;

  // Medication methods
  getMedications(limit?: number, offset?: number): Promise<Medication[]>;
  searchMedications(query: string): Promise<Medication[]>;
  getMedication(id: string): Promise<Medication | undefined>;
  createMedication(medication: InsertMedication): Promise<Medication>;
  incrementMedicationUsage(id: string): Promise<void>;

  // Financial methods
  getFinancialSummary(clinicId: string | undefined, startDate: string, endDate: string): Promise<{
    totalRevenue: number;
    totalAppointments: number;
    completedAppointments: number;
    cancelledAppointments: number;
    noShowAppointments: number;
    cancellationRate: number;
    noShowRate: number;
    completionRate: number;
    averageTicket: number;
  }>;
  getRevenueByDoctor(clinicId: string | undefined, startDate: string, endDate: string): Promise<{
    doctorName: string;
    profileImage: string | null;
    totalRevenue: number;
    totalFees: number;
    netRevenue: number;
    appointmentCount: number;
    clinicPercentage: number;
    doctorPayout: number;
    clinicShare: number;
  }[]>;
  getRevenueByConvenio(clinicId: string | undefined, startDate: string, endDate: string): Promise<{
    convenioId: string | null;
    convenioName: string;
    totalRevenue: number;
    appointmentCount: number;
    averageTicket: number;
  }[]>;
  getRevenueByPaymentType(clinicId: string | undefined, startDate: string, endDate: string): Promise<{
    particular: { revenue: number; count: number };
    convenio: { revenue: number; count: number };
  }>;
  getRevenueByPaymentMethod(clinicId: string | undefined, startDate: string, endDate: string): Promise<Record<string, { revenue: number; count: number }>>;
  getCashDrawerSummary(clinicId: string | undefined, startDate: string, endDate: string): Promise<{
    totalCash: number;
    cashCount: number;
    totalChange: number;
    expectedCash: number;
  }>;

  getOpenCashSession(clinicId: string | undefined): Promise<CashRegisterSession | null>;
  getAllOpenCashSessions(): Promise<CashRegisterSession[]>;
  getCashSessions(clinicId: string | undefined, startDate: string, endDate: string): Promise<CashRegisterSession[]>;
  getCashSession(id: string, clinicId?: string): Promise<CashRegisterSession | null>;
  createCashSession(data: InsertCashRegisterSession): Promise<CashRegisterSession>;
  closeCashSession(id: string, data: { closedBy: string; closingBalance: string; expectedBalance: string; difference: string; notes?: string }, clinicId?: string): Promise<CashRegisterSession>;
  getCashTransactions(sessionId: string): Promise<CashRegisterTransaction[]>;
  createCashTransaction(data: InsertCashRegisterTransaction): Promise<CashRegisterTransaction>;
  deleteCashTransaction(id: string, clinicId?: string): Promise<void>;

  getRevenueByAppointmentType(clinicId: string | undefined, startDate: string, endDate: string): Promise<{
    consultation: { revenue: number; count: number };
    follow_up: { revenue: number; count: number };
    exam: { revenue: number; count: number };
  }>;

  getDashboardStats(clinicId?: string, startDate?: string, endDate?: string): Promise<{
    appointments: {
      total: number;
      completed: number;
      cancelled: number;
      noShow: number;
      completionRate: number;
      cancellationRate: number;
      noShowRate: number;
    };
    patients: {
      total: number;
      active: number;
      inactive: number;
      activeRate: number;
    };
    breaks: {
      total: number;
      activeBreaks: number;
    };
    aiUsage: {
      credits: number;
      maxCredits: number;
      usageRate: number;
      totalRecordings: number;
    };
    messageUsage: {
      credits: number;
      maxCredits: number;
      usageRate: number;
      totalSent: number;
    };
    scheduleOccupancy: {
      totalSlots: number;
      scheduled: number;
      occupancyRate: number;
    };
    topSpecialties: Array<{ specialty: string; count: number }>;
    appointmentsByType: {
      consultation: number;
      followUp: number;
      exam: number;
    };
    topPaymentMethods: Array<{ method: string; label: string; count: number; percentage: number }>;
    confirmationChannels: Array<{ channel: string; label: string; count: number; percentage: number }>;
    avgConsultationTime: {
      overall: number;
      byDoctor: Array<{ doctor: string; avgMinutes: number }>;
    };
  }>;

  // Clinic methods (Master Admin)
  getClinics(): Promise<Clinic[]>;
  getClinic(id: string): Promise<Clinic | undefined>;
  getClinicByStripeAccountId(stripeAccountId: string): Promise<Clinic | undefined>;
  getClinicBySlug(slug: string): Promise<Clinic | undefined>;
  createClinic(clinic: InsertClinic): Promise<Clinic>;
  updateClinic(id: string, data: Partial<InsertClinic>): Promise<Clinic | undefined>;
  deleteClinic(id: string): Promise<boolean>;
  getClinicAdmins(clinicId: string): Promise<User[]>;
  getClinicRevenues(): Promise<{ clinicId: string; totalRevenue: string }[]>;

  // Payment Method Fees methods
  getPaymentMethodFees(clinicId: string | undefined): Promise<PaymentMethodFees | null>;
  upsertPaymentMethodFees(clinicId: string | undefined, data: InsertPaymentMethodFees): Promise<PaymentMethodFees>;

  // WhatsApp API Config methods
  getWhatsappApiConfig(clinicId: string | undefined): Promise<WhatsappApiConfig | null>;
  getFirstWhatsappApiConfig(): Promise<WhatsappApiConfig | null>;
  upsertWhatsappApiConfig(clinicId: string | undefined, data: InsertWhatsappApiConfig): Promise<WhatsappApiConfig>;
  deleteWhatsappApiConfig(id: string): Promise<boolean>;

  // WhatsApp Messages methods
  getWhatsappMessages(clinicId?: string, limit?: number, offset?: number): Promise<WhatsappMessage[]>;
  getWhatsappMessage(id: string, clinicId?: string): Promise<WhatsappMessage | undefined>;
  createWhatsappMessage(message: InsertWhatsappMessage): Promise<WhatsappMessage>;
  updateWhatsappMessage(id: string, data: Partial<WhatsappMessage>, clinicId?: string): Promise<WhatsappMessage | undefined>;
  getWhatsappMessageByNotificationId(notificationId: string): Promise<WhatsappMessage | undefined>;
  getWhatsappMessageCountByNotificationId(notificationId: string): Promise<number>;

  getAppointmentReminders(clinicId?: string): Promise<AppointmentReminder[]>;
  getAppointmentReminder(id: string, clinicId?: string): Promise<AppointmentReminder | undefined>;
  createAppointmentReminder(reminder: InsertAppointmentReminder): Promise<AppointmentReminder>;
  updateAppointmentReminder(id: string, data: Partial<InsertAppointmentReminder>, clinicId?: string): Promise<AppointmentReminder | undefined>;
  deleteAppointmentReminder(id: string, clinicId?: string): Promise<boolean>;
  
  getSentReminders(appointmentId?: string): Promise<SentReminder[]>;
  getSentReminder(id: string): Promise<SentReminder | undefined>;
  createSentReminder(reminder: InsertSentReminder): Promise<SentReminder>;
  updateSentReminder(id: string, data: Partial<SentReminder>): Promise<SentReminder | undefined>;
  getSentReminderByAppointmentAndReminder(appointmentId: string, reminderId: string): Promise<SentReminder | undefined>;
  getUpcomingAppointmentsForReminders(fromDate: string, toDate: string): Promise<any[]>;

  // Doctor Signatures
  getDoctorSignature(teamMemberId: string, clinicId: string): Promise<DoctorSignature | undefined>;
  saveDoctorSignature(data: InsertDoctorSignature): Promise<DoctorSignature>;
  updateDoctorSignature(id: string, data: Partial<InsertDoctorSignature>): Promise<DoctorSignature>;

  // Signed Documents
  createSignedDocument(data: InsertSignedDocument): Promise<SignedDocument>;
  getSignedDocumentByVerificationCode(code: string): Promise<SignedDocument | undefined>;
  getSignedDocumentsByMedicalDocument(medicalDocumentId: string): Promise<SignedDocument[]>;

  // Pending Telemedicine
  createPendingTelemedicine(data: InsertPendingTelemedicine): Promise<PendingTelemedicineAppointment>;
  getPendingTelemedicine(id: string): Promise<PendingTelemedicineAppointment | undefined>;
  getPendingTelemedicineBySessionId(sessionId: string): Promise<PendingTelemedicineAppointment | undefined>;
  updatePendingTelemedicineStatus(id: string, status: string): Promise<void>;
  updatePendingTelemedicineSessionId(id: string, sessionId: string): Promise<void>;

  // Sent Confirmations
  createSentConfirmation(data: InsertSentConfirmation): Promise<SentConfirmation>;
  getSentConfirmationByAppointment(appointmentId: string): Promise<SentConfirmation | undefined>;
  updateSentConfirmation(id: string, data: Partial<SentConfirmation>): Promise<void>;

  // All WhatsApp configs
  getAllWhatsappApiConfigs(): Promise<WhatsappApiConfig[]>;

  // Payment Transfers (Repasses)
  getOnlinePaymentsSummary(startDate: string, endDate: string): Promise<{
    clinicId: string;
    clinicName: string;
    grossAmount: number;
    feeAmount: number;
    netAmount: number;
    appointmentCount: number;
    methodBreakdown: Record<string, { revenue: number; count: number; feePercent: number; feeAmount: number }>;
  }[]>;
  getOnlinePaymentTransactions(clinicId: string, startDate: string, endDate: string): Promise<{
    id: string;
    patientName: string;
    doctor: string;
    specialty: string | null;
    date: string;
    time: string;
    paymentMethod: string | null;
    paymentAmount: string | null;
    attendanceType: string | null;
    source: string | null;
  }[]>;
  createPaymentTransfer(transfer: InsertPaymentTransfer): Promise<PaymentTransfer>;
  listPaymentTransfers(clinicId?: string, status?: string): Promise<PaymentTransfer[]>;
  markTransferPaid(id: string): Promise<PaymentTransfer | undefined>;

  getTvPanelConfig(clinicId: string): Promise<TvPanelConfig | undefined>;
  upsertTvPanelConfig(config: InsertTvPanelConfig): Promise<TvPanelConfig>;

  // API Keys methods
  getApiKeys(clinicId: string): Promise<ApiKey[]>;
  getApiKeyByKey(key: string): Promise<ApiKey | undefined>;
  createApiKey(apiKey: InsertApiKey): Promise<ApiKey>;
  deleteApiKey(id: string, clinicId?: string): Promise<boolean>;
  updateApiKeyLastUsed(id: string): Promise<void>;

  // Patient Credits methods
  getPatientCredits(clientId: string, clinicId?: string): Promise<PatientCredit[]>;
  getPatientCreditBalance(clientId: string, clinicId?: string): Promise<number>;
  addPatientCreditAtomic(input: {
    clinicId: string;
    clientId: string;
    type: string;
    amount: string;
    description: string;
    appointmentId?: string | null;
    refundType?: string | null;
    paymentMethod?: string | null;
    dedupeDescription?: string;
    requireSufficientBalance?: boolean;
    skipIfAppointmentCredit?: {
      type?: string;
      descriptionIncludes?: string;
      descriptionNotIncludes?: string;
    };
  }): Promise<{ created: boolean; credit?: PatientCredit; reason?: 'duplicate' | 'insufficient'; balance?: number }>;
  addPatientRefundAtomic(input: {
    clinicId: string;
    clientId: string;
    refundAmount: number;
    description?: string | null;
    refundType?: string | null;
    installments?: number | null;
  }): Promise<{ ok: boolean; reason?: 'insufficient'; credits: PatientCredit[]; balance: number }>;
  createPatientCredit(credit: InsertPatientCredit): Promise<PatientCredit>;
  getPatientCreditsByAppointment(appointmentId: string): Promise<PatientCredit[]>;

  // NFS-e emissions
  upsertNfseEmission(input: InsertNfseEmission): Promise<NfseEmission>;
  getNfseEmissionByRef(ref: string): Promise<NfseEmission | null>;
  getNfseEmissionsByClinic(clinicId: string): Promise<NfseEmission[]>;
  listPendingNfseEmissions(limit: number): Promise<NfseEmission[]>;
  updateNfseEmissionByRef(ref: string, patch: Partial<InsertNfseEmission>): Promise<NfseEmission | null>;
}

export class DatabaseStorage implements IStorage {
  // User methods
  async getUsers(): Promise<User[]> {
    return db.select().from(users);
  }

  async getUser(id: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.id, id));
    return result[0];
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.username, username));
    return result[0];
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const result = await db.insert(users).values(insertUser).returning();
    return result[0];
  }

  async updateUser(id: string, updateData: Partial<InsertUser>): Promise<User | undefined> {
    const result = await db.update(users).set(updateData).where(eq(users.id, id)).returning();
    return result[0];
  }

  // Appointment methods
  async getAppointments(clinicId?: string, date?: string, doctor?: string, search?: string, clientId?: string, startDate?: string, endDate?: string, limit?: number, offset?: number): Promise<Appointment[]> {
    let query = db.select().from(appointments);
    
    const conditions = [];
    if (clinicId) {
      conditions.push(eq(appointments.clinicId, clinicId));
    }
    if (date) {
      conditions.push(eq(appointments.date, date));
    }
    if (startDate) {
      conditions.push(gte(appointments.date, startDate));
    }
    if (endDate) {
      conditions.push(lte(appointments.date, endDate));
    }
    if (doctor) {
      conditions.push(eq(appointments.doctor, doctor));
    }
    if (search) {
      conditions.push(ilike(appointments.patientName, `%${search}%`));
    }
    if (clientId) {
      conditions.push(eq(appointments.clientId, clientId));
    }
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as any;
    }

    if (limit) {
      const safeLimit = Math.min(limit, 500);
      query = query.limit(safeLimit) as any;
      if (offset) query = query.offset(offset) as any;
    }
    
    return await query;
  }

  async getAppointment(id: string, clinicId?: string): Promise<Appointment | undefined> {
    const conditions: any[] = [eq(appointments.id, id)];
    if (clinicId) conditions.push(eq(appointments.clinicId, clinicId));
    const result = await db.select().from(appointments).where(and(...conditions));
    return result[0];
  }

  async getAppointmentByRoomId(roomId: string): Promise<Appointment | undefined> {
    const result = await db.select().from(appointments).where(eq(appointments.telemedicineRoomId, roomId));
    return result[0];
  }

  async createAppointment(insertAppointment: InsertAppointment): Promise<Appointment> {
    const result = await db.insert(appointments).values(insertAppointment).returning();
    return result[0];
  }

  async updateAppointment(id: string, updateData: Partial<InsertAppointment>, clinicId?: string): Promise<Appointment | undefined> {
    const conditions: any[] = [eq(appointments.id, id)];
    if (clinicId) conditions.push(eq(appointments.clinicId, clinicId));
    const result = await db
      .update(appointments)
      .set(updateData)
      .where(and(...conditions))
      .returning();
    return result[0];
  }

  async deleteAppointment(id: string, clinicId?: string): Promise<boolean> {
    const conditions: any[] = [eq(appointments.id, id)];
    if (clinicId) conditions.push(eq(appointments.clinicId, clinicId));
    const result = await db.delete(appointments).where(and(...conditions)).returning();
    return result.length > 0;
  }

  async markNoShowAppointments(minutesOverdue: number): Promise<number> {
    // Use Brazil timezone (UTC-3) for consistent date/time comparison
    const now = new Date();
    const brazilOffset = -3 * 60; // UTC-3 in minutes
    const localNow = new Date(now.getTime() + (brazilOffset - now.getTimezoneOffset()) * 60 * 1000);
    const cutoffTime = new Date(localNow.getTime() - minutesOverdue * 60 * 1000);
    
    const year = cutoffTime.getFullYear();
    const month = String(cutoffTime.getMonth() + 1).padStart(2, '0');
    const day = String(cutoffTime.getDate()).padStart(2, '0');
    const hours = String(cutoffTime.getHours()).padStart(2, '0');
    const minutes = String(cutoffTime.getMinutes()).padStart(2, '0');
    
    const cutoffDate = `${year}-${month}-${day}`;
    const cutoffHour = `${hours}:${minutes}`;

    const result = await db
      .update(appointments)
      .set({ status: 'no-show' })
      .where(
        and(
          inArray(appointments.status, ['scheduled', 'confirmed']),
          sql`(${appointments.date} < ${cutoffDate} OR (${appointments.date} = ${cutoffDate} AND ${appointments.time} <= ${cutoffHour}))`
        )
      )
      .returning();
    
    return result.length;
  }

  // Team member methods
  async getTeamMembers(clinicId?: string, activeOnly?: boolean): Promise<TeamMember[]> {
    const conditions = [];
    if (clinicId) {
      conditions.push(eq(teamMembers.clinicId, clinicId));
    }
    if (activeOnly) {
      conditions.push(eq(teamMembers.isActive, true));
    }
    if (conditions.length > 0) {
      return await db.select().from(teamMembers).where(and(...conditions));
    }
    return await db.select().from(teamMembers);
  }

  async getTeamMember(id: string, clinicId?: string): Promise<TeamMember | undefined> {
    const conditions: any[] = [eq(teamMembers.id, id)];
    if (clinicId) conditions.push(eq(teamMembers.clinicId, clinicId));
    const result = await db.select().from(teamMembers).where(and(...conditions));
    return result[0];
  }

  async getTeamMemberByUsername(username: string): Promise<TeamMember | undefined> {
    const result = await db.select().from(teamMembers).where(eq(teamMembers.username, username));
    return result[0];
  }

  async createTeamMember(insertMember: InsertTeamMember): Promise<TeamMember> {
    const result = await db.insert(teamMembers).values(insertMember).returning();
    return result[0];
  }

  async updateTeamMember(id: string, updateData: Partial<InsertTeamMember>, clinicId?: string): Promise<TeamMember | undefined> {
    const conditions: any[] = [eq(teamMembers.id, id)];
    if (clinicId) conditions.push(eq(teamMembers.clinicId, clinicId));
    const result = await db
      .update(teamMembers)
      .set(updateData)
      .where(and(...conditions))
      .returning();
    return result[0];
  }

  async deleteTeamMember(id: string, clinicId?: string): Promise<boolean> {
    const conditions: any[] = [eq(teamMembers.id, id)];
    if (clinicId) conditions.push(eq(teamMembers.clinicId, clinicId));
    const result = await db.delete(teamMembers).where(and(...conditions)).returning();
    return result.length > 0;
  }

  // Work schedule preset methods
  async getWorkSchedulePresets(clinicId?: string): Promise<WorkSchedulePreset[]> {
    if (clinicId) {
      return await db.select().from(workSchedulePresets).where(eq(workSchedulePresets.clinicId, clinicId));
    }
    return await db.select().from(workSchedulePresets);
  }

  async getWorkSchedulePreset(id: string, clinicId?: string): Promise<WorkSchedulePreset | undefined> {
    const conditions: any[] = [eq(workSchedulePresets.id, id)];
    if (clinicId) conditions.push(eq(workSchedulePresets.clinicId, clinicId));
    const result = await db.select().from(workSchedulePresets).where(and(...conditions));
    return result[0];
  }

  async createWorkSchedulePreset(insertPreset: InsertWorkSchedulePreset): Promise<WorkSchedulePreset> {
    const result = await db.insert(workSchedulePresets).values(insertPreset).returning();
    return result[0];
  }

  async updateWorkSchedulePreset(id: string, updateData: Partial<InsertWorkSchedulePreset>, clinicId?: string): Promise<WorkSchedulePreset | undefined> {
    const conditions: any[] = [eq(workSchedulePresets.id, id)];
    if (clinicId) conditions.push(eq(workSchedulePresets.clinicId, clinicId));
    const result = await db
      .update(workSchedulePresets)
      .set(updateData)
      .where(and(...conditions))
      .returning();
    return result[0];
  }

  async deleteWorkSchedulePreset(id: string, clinicId?: string): Promise<boolean> {
    const conditions: any[] = [eq(workSchedulePresets.id, id)];
    if (clinicId) conditions.push(eq(workSchedulePresets.clinicId, clinicId));
    const result = await db.delete(workSchedulePresets).where(and(...conditions)).returning();
    return result.length > 0;
  }

  // Convenio methods
  async getConvenios(clinicId?: string, activeOnly?: boolean): Promise<Convenio[]> {
    const conditions = [];
    if (clinicId) {
      conditions.push(eq(convenios.clinicId, clinicId));
    }
    if (activeOnly) {
      conditions.push(eq(convenios.isActive, true));
    }
    if (conditions.length > 0) {
      return await db.select().from(convenios).where(and(...conditions));
    }
    return await db.select().from(convenios);
  }

  async getConvenio(id: string, clinicId?: string): Promise<Convenio | undefined> {
    const conditions: any[] = [eq(convenios.id, id)];
    if (clinicId) conditions.push(eq(convenios.clinicId, clinicId));
    const result = await db.select().from(convenios).where(and(...conditions));
    return result[0];
  }

  async createConvenio(insertConvenio: InsertConvenio): Promise<Convenio> {
    const result = await db.insert(convenios).values(insertConvenio).returning();
    return result[0];
  }

  async updateConvenio(id: string, updateData: Partial<InsertConvenio>, clinicId?: string): Promise<Convenio | undefined> {
    const conditions: any[] = [eq(convenios.id, id)];
    if (clinicId) conditions.push(eq(convenios.clinicId, clinicId));
    const result = await db
      .update(convenios)
      .set(updateData)
      .where(and(...conditions))
      .returning();
    return result[0];
  }

  async deleteConvenio(id: string, clinicId?: string): Promise<boolean> {
    const conditions: any[] = [eq(convenios.id, id)];
    if (clinicId) conditions.push(eq(convenios.clinicId, clinicId));
    const result = await db.delete(convenios).where(and(...conditions)).returning();
    return result.length > 0;
  }

  async getConvenioUsageCount(convenioId: string): Promise<number> {
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(appointments)
      .where(eq(appointments.convenioId, convenioId));
    return Number(result[0]?.count || 0);
  }

  async getConvenioAppointments(convenioId: string, startDate?: string, endDate?: string): Promise<Appointment[]> {
    const conditions = [eq(appointments.convenioId, convenioId)];
    if (startDate) {
      conditions.push(gte(appointments.date, startDate));
    }
    if (endDate) {
      conditions.push(lte(appointments.date, endDate));
    }
    const results = await db
      .select({
        appointment: appointments,
        clientConvenioNumber: clients.convenioNumber,
      })
      .from(appointments)
      .leftJoin(clients, eq(appointments.clientId, clients.id))
      .where(and(...conditions))
      .orderBy(desc(appointments.date), desc(appointments.time));
    
    return results.map(r => ({
      ...r.appointment,
      convenioNumber: r.appointment.convenioNumber || r.clientConvenioNumber || null,
    }));
  }

  // Waiting List methods
  async getWaitingList(clinicId?: string, doctorId?: string): Promise<WaitingList[]> {
    const conditions = [eq(waitingList.status, 'waiting')];
    if (clinicId) {
      conditions.push(eq(waitingList.clinicId, clinicId));
    }
    if (doctorId) {
      conditions.push(eq(waitingList.doctorId, doctorId));
    }
    return await db
      .select()
      .from(waitingList)
      .where(and(...conditions))
      .orderBy(asc(waitingList.createdAt));
  }

  async getWaitingListEntry(id: string, clinicId?: string): Promise<WaitingList | undefined> {
    const conditions: any[] = [eq(waitingList.id, id)];
    if (clinicId) conditions.push(eq(waitingList.clinicId, clinicId));
    const result = await db.select().from(waitingList).where(and(...conditions));
    return result[0];
  }

  async createWaitingListEntry(entry: InsertWaitingList): Promise<WaitingList> {
    const result = await db.insert(waitingList).values(entry).returning();
    return result[0];
  }

  async updateWaitingListEntry(id: string, updateData: Partial<InsertWaitingList>, clinicId?: string): Promise<WaitingList | undefined> {
    const conditions: any[] = [eq(waitingList.id, id)];
    if (clinicId) conditions.push(eq(waitingList.clinicId, clinicId));
    const result = await db
      .update(waitingList)
      .set(updateData)
      .where(and(...conditions))
      .returning();
    return result[0];
  }

  async deleteWaitingListEntry(id: string, clinicId?: string): Promise<boolean> {
    const conditions: any[] = [eq(waitingList.id, id)];
    if (clinicId) conditions.push(eq(waitingList.clinicId, clinicId));
    const result = await db.delete(waitingList).where(and(...conditions)).returning();
    return result.length > 0;
  }

  // Waitlist Notification methods
  async getPendingNotifications(clinicId?: string): Promise<WaitlistNotification[]> {
    const conditions = [
      inArray(waitlistNotifications.status, ['pending', 'contacted'])
    ];
    if (clinicId) {
      conditions.push(eq(waitlistNotifications.clinicId, clinicId));
    }
    const results = await db
      .select({ notification: waitlistNotifications, waitlistStatus: waitingList.status })
      .from(waitlistNotifications)
      .leftJoin(waitingList, eq(waitlistNotifications.waitingListId, waitingList.id))
      .where(and(...conditions))
      .orderBy(asc(waitlistNotifications.createdAt));
    
    const now = new Date();
    const brazilNow = new Date(now.toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
    const today = `${brazilNow.getFullYear()}-${String(brazilNow.getMonth() + 1).padStart(2, '0')}-${String(brazilNow.getDate()).padStart(2, '0')}`;
    const currentTime = `${String(brazilNow.getHours()).padStart(2, '0')}:${String(brazilNow.getMinutes()).padStart(2, '0')}`;
    
    const invalidIds: string[] = [];
    const validResults = results.filter(r => {
      if (!r.waitlistStatus || r.waitlistStatus !== 'waiting') {
        invalidIds.push(r.notification.id);
        return false;
      }
      if (r.notification.availableDate < today) {
        invalidIds.push(r.notification.id);
        return false;
      }
      if (r.notification.availableDate === today && r.notification.availableTime <= currentTime) {
        invalidIds.push(r.notification.id);
        return false;
      }
      return true;
    });

    if (invalidIds.length > 0) {
      await db
        .update(waitlistNotifications)
        .set({ status: 'dismissed', resolvedAt: new Date() })
        .where(inArray(waitlistNotifications.id, invalidIds));
      console.log(`[Waitlist] Auto-dismissed ${invalidIds.length} expired/invalid notification(s)`);
    }

    if (validResults.length === 0) return [];

    const apptConditions = [
      ne(appointments.status, 'cancelled'),
      gte(appointments.date, today),
    ];
    if (clinicId) {
      apptConditions.push(eq(appointments.clinicId, clinicId));
    }
    const existingAppts = await db.select({
      doctor: appointments.doctor,
      date: appointments.date,
      time: appointments.time,
    }).from(appointments).where(and(...apptConditions));
    
    const takenSlots = new Set(existingAppts.map(a => `${a.doctor}|${a.date}|${a.time}`));
    
    const activeMembers = await this.getTeamMembers(clinicId, true);
    const activeDoctorIds = new Set(activeMembers.map(m => m.id));

    const toReturn: WaitlistNotification[] = [];
    const toDismissIds: string[] = [];
    
    for (const r of validResults) {
      if (!activeDoctorIds.has(r.notification.doctorId)) {
        toDismissIds.push(r.notification.id);
        continue;
      }
      const key = `${r.notification.doctorName}|${r.notification.availableDate}|${r.notification.availableTime}`;
      if (takenSlots.has(key)) {
        toDismissIds.push(r.notification.id);
      } else {
        toReturn.push(r.notification);
      }
    }
    
    if (toDismissIds.length > 0) {
      await db
        .update(waitlistNotifications)
        .set({ status: 'dismissed', resolvedAt: new Date() })
        .where(inArray(waitlistNotifications.id, toDismissIds));
      console.log(`[Waitlist] Auto-dismissed ${toDismissIds.length} notification(s) for slots already filled`);
    }
    
    return toReturn;
  }

  async getNotification(id: string, clinicId?: string): Promise<WaitlistNotification | undefined> {
    const conditions: any[] = [eq(waitlistNotifications.id, id)];
    if (clinicId) conditions.push(eq(waitlistNotifications.clinicId, clinicId));
    const result = await db.select().from(waitlistNotifications).where(and(...conditions));
    return result[0];
  }

  async notificationExists(waitingListId: string, date: string, time: string): Promise<boolean> {
    const result = await db
      .select({ id: waitlistNotifications.id })
      .from(waitlistNotifications)
      .where(
        and(
          eq(waitlistNotifications.waitingListId, waitingListId),
          eq(waitlistNotifications.availableDate, date),
          eq(waitlistNotifications.availableTime, time)
        )
      )
      .limit(1);
    return result.length > 0;
  }

  async createNotification(notification: InsertWaitlistNotification): Promise<WaitlistNotification> {
    const result = await db.insert(waitlistNotifications).values(notification).returning();
    return result[0];
  }

  async updateNotification(id: string, updateData: Partial<WaitlistNotification>, clinicId?: string): Promise<WaitlistNotification | undefined> {
    const conditions: any[] = [eq(waitlistNotifications.id, id)];
    if (clinicId) conditions.push(eq(waitlistNotifications.clinicId, clinicId));
    const result = await db
      .update(waitlistNotifications)
      .set(updateData)
      .where(and(...conditions))
      .returning();
    return result[0];
  }

  async dismissNotification(id: string, clinicId?: string): Promise<WaitlistNotification | undefined> {
    const conditions: any[] = [eq(waitlistNotifications.id, id)];
    if (clinicId) conditions.push(eq(waitlistNotifications.clinicId, clinicId));
    const result = await db
      .update(waitlistNotifications)
      .set({ status: 'dismissed', resolvedAt: new Date() })
      .where(and(...conditions))
      .returning();
    return result[0];
  }

  async confirmNotification(id: string, clinicId?: string): Promise<WaitlistNotification | undefined> {
    const conditions: any[] = [eq(waitlistNotifications.id, id)];
    if (clinicId) conditions.push(eq(waitlistNotifications.clinicId, clinicId));
    const result = await db
      .update(waitlistNotifications)
      .set({ status: 'confirmed', resolvedAt: new Date() })
      .where(and(...conditions))
      .returning();
    return result[0];
  }

  async dismissNotificationsForWaitlistEntry(waitlistId: string): Promise<number> {
    const result = await db
      .update(waitlistNotifications)
      .set({ status: 'dismissed', resolvedAt: new Date() })
      .where(and(
        eq(waitlistNotifications.waitingListId, waitlistId),
        inArray(waitlistNotifications.status, ['pending', 'contacted'])
      ))
      .returning();
    return result.length;
  }

  async dismissNotificationsForSlot(doctorName: string, date: string, time: string, excludeNotificationId?: string, clinicId?: string): Promise<number> {
    const conditions = [
      eq(waitlistNotifications.doctorName, doctorName),
      eq(waitlistNotifications.availableDate, date),
      eq(waitlistNotifications.availableTime, time),
      inArray(waitlistNotifications.status, ['pending', 'contacted']),
    ];
    if (excludeNotificationId) {
      conditions.push(sql`${waitlistNotifications.id} != ${excludeNotificationId}`);
    }
    if (clinicId) {
      conditions.push(eq(waitlistNotifications.clinicId, clinicId));
    }
    const result = await db
      .update(waitlistNotifications)
      .set({ status: 'dismissed', resolvedAt: new Date() })
      .where(and(...conditions))
      .returning();
    return result.length;
  }

  // Availability methods
  async getDoctorAvailability(doctorId: string, date: string, duration: number = 30, overrideStart?: string, overrideEnd?: string): Promise<{ time: string; available: boolean }[]> {
    const doctor = await this.getTeamMember(doctorId);
    if (!doctor) return [];

    const [yr, mo, dy] = date.split('-').map(Number);
    const dayOfWeek = new Date(yr, mo - 1, dy).getDay();
    const dayMapEn = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    const dayMapPt = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];

    if (!overrideStart && doctor.workDays && doctor.workDays.length > 0) {
      const dayEn = dayMapEn[dayOfWeek];
      const dayPt = dayMapPt[dayOfWeek];
      const worksOnDay = doctor.workDays.some(d => 
        d.toLowerCase() === dayEn || d.toLowerCase() === dayPt
      );
      if (!worksOnDay) return [];
    }

    const startHour = overrideStart || doctor.workHoursStart || '08:00';
    const endHour = overrideEnd || doctor.workHoursEnd || '18:00';
    
    const startMinutes = parseInt(startHour.split(':')[0]) * 60 + parseInt(startHour.split(':')[1]);
    const endMinutes = parseInt(endHour.split(':')[0]) * 60 + parseInt(endHour.split(':')[1]);
    
    const conditions = [
      eq(appointments.doctor, doctor.name),
      eq(appointments.date, date),
      ne(appointments.status, 'cancelled')
    ];
    if (doctor.clinicId) {
      conditions.push(eq(appointments.clinicId, doctor.clinicId));
    }
    const dayAppointments = await db
      .select()
      .from(appointments)
      .where(and(...conditions));
    
    // Build a map of booked time ranges (start time -> end time in minutes)
    const bookedRanges: { start: number; end: number }[] = dayAppointments.map(apt => {
      const [h, m] = apt.time.split(':').map(Number);
      const start = h * 60 + m;
      const aptDuration = apt.duration || 30;
      return { start, end: start + aptDuration };
    });

    // Get doctor breaks for this date
    const dayBreaks = await db
      .select()
      .from(doctorBreaks)
      .where(
        and(
          eq(doctorBreaks.doctorId, doctorId),
          eq(doctorBreaks.date, date),
          eq(doctorBreaks.isActive, true)
        )
      );

    // Add break ranges to booked ranges
    const breakRanges: { start: number; end: number }[] = dayBreaks.map(brk => {
      const [sh, sm] = brk.startTime.split(':').map(Number);
      const [eh, em] = brk.endTime.split(':').map(Number);
      return { start: sh * 60 + sm, end: eh * 60 + em };
    });

    const allBlockedRanges = [...bookedRanges, ...breakRanges];
    
    const slots: { time: string; available: boolean }[] = [];
    const slotDuration = Math.max(5, Math.min(480, duration || 30));
    
    for (let mins = startMinutes; mins + slotDuration <= endMinutes; mins += slotDuration) {
      const hours = Math.floor(mins / 60);
      const minutes = mins % 60;
      const time = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
      
      // Check if this slot overlaps with any booked appointment or break
      const slotEnd = mins + slotDuration;
      const isOverlapping = allBlockedRanges.some(range => 
        (mins < range.end && slotEnd > range.start)
      );
      
      slots.push({
        time,
        available: !isOverlapping
      });
    }
    
    return slots;
  }

  async isTimeDuringBreak(doctorId: string, date: string, time: string): Promise<boolean> {
    const dayBreaks = await db
      .select()
      .from(doctorBreaks)
      .where(
        and(
          eq(doctorBreaks.doctorId, doctorId),
          eq(doctorBreaks.date, date),
          eq(doctorBreaks.isActive, true)
        )
      );

    const [timeH, timeM] = time.split(':').map(Number);
    const timeMinutes = timeH * 60 + timeM;

    return dayBreaks.some(brk => {
      const [sh, sm] = brk.startTime.split(':').map(Number);
      const [eh, em] = brk.endTime.split(':').map(Number);
      return timeMinutes >= (sh * 60 + sm) && timeMinutes < (eh * 60 + em);
    });
  }

  async checkAndCreateWaitlistNotifications(doctorId: string, date: string, time: string): Promise<WaitlistNotification[]> {
    const doctor = await this.getTeamMember(doctorId);
    if (!doctor) return [];

    // Check if the doctor has an active break covering this time slot
    const isDuringBreak = await this.isTimeDuringBreak(doctorId, date, time);
    if (isDuringBreak) {
      console.log(`[Waitlist] Slot ${date} ${time} is during a break for doctor ${doctorId}, skipping notifications`);
      return [];
    }

    const waitlistEntries = await db
      .select()
      .from(waitingList)
      .where(
        and(
          eq(waitingList.doctorId, doctorId),
          eq(waitingList.status, 'waiting')
        )
      )
      .orderBy(asc(waitingList.createdAt));

    console.log(`[Waitlist] Found ${waitlistEntries.length} waiting entries for doctor ${doctorId} on ${date} ${time}`);

    const createdNotifications: WaitlistNotification[] = [];

    for (const entry of waitlistEntries) {
      const hasPreferredDate = !entry.preferredDates || entry.preferredDates.length === 0 || entry.preferredDates.includes(date);
      const timeInt = parseInt(time.replace(':', ''));
      const prefStartInt = entry.preferredTimeStart ? parseInt(entry.preferredTimeStart.replace(':', '')) : 0;
      const prefEndInt = entry.preferredTimeEnd ? parseInt(entry.preferredTimeEnd.replace(':', '')) : 2359;
      const hasPreferredTime = prefStartInt >= prefEndInt || (timeInt >= prefStartInt && timeInt <= prefEndInt);

      if (hasPreferredDate && hasPreferredTime) {
        const existingNotification = await db
          .select()
          .from(waitlistNotifications)
          .where(
            and(
              eq(waitlistNotifications.waitingListId, entry.id),
              eq(waitlistNotifications.availableDate, date),
              eq(waitlistNotifications.availableTime, time),
              eq(waitlistNotifications.status, 'pending')
            )
          );

        if (existingNotification.length === 0) {
          const notification = await this.createNotification({
            clinicId: entry.clinicId!,
            waitingListId: entry.id,
            patientName: entry.patientName,
            contactPhone: entry.contactPhone,
            doctorId: entry.doctorId,
            doctorName: entry.doctorName,
            specialty: entry.specialty || undefined,
            availableDate: date,
            availableTime: time,
            status: 'pending'
          });
          console.log(`[Waitlist] Created notification ${notification.id} for patient ${entry.patientName} (${entry.contactPhone})`);
          createdNotifications.push(notification);
        }
      }
    }

    return createdNotifications;
  }

  async checkAllWaitlistAvailability(clinicId?: string): Promise<{ entryId: string; slot: { date: string; time: string; doctorId: string; doctorName: string } }[]> {
    const conditions = [eq(waitingList.status, 'waiting' as string)];
    if (clinicId) {
      conditions.push(eq(waitingList.clinicId, clinicId));
    }
    const entries = await db.select().from(waitingList).where(and(...conditions));
    if (entries.length === 0) return [];

    const activeMembers = await this.getTeamMembers(clinicId, true);

    const weekdayMap: Record<string, string> = {
      segunda: 'mon', terca: 'tue', quarta: 'wed', quinta: 'thu',
      sexta: 'fri', sabado: 'sat', domingo: 'sun'
    };
    const jsWeekdayToStr: Record<number, string> = {
      0: 'sun', 1: 'mon', 2: 'tue', 3: 'wed', 4: 'thu', 5: 'fri', 6: 'sat'
    };

    const now = new Date();
    const brazilOffset = -3 * 60;
    const localNow = new Date(now.getTime() + (brazilOffset - now.getTimezoneOffset()) * 60 * 1000);
    const todayStr = `${localNow.getFullYear()}-${String(localNow.getMonth() + 1).padStart(2, '0')}-${String(localNow.getDate()).padStart(2, '0')}`;
    const currentTimeMinutes = localNow.getHours() * 60 + localNow.getMinutes();

    const results: { entryId: string; slot: { date: string; time: string; doctorId: string; doctorName: string } }[] = [];

    for (const entry of entries) {
      let doctors: { id: string; name: string; workDays: string[] | null }[] = [];

      if (entry.acceptAnyDoctor && entry.specialty) {
        doctors = activeMembers
          .filter(m => m.role === 'medico' && m.specialties?.includes(entry.specialty!))
          .map(m => ({ id: m.id, name: m.name, workDays: m.workDays }));
      } else {
        const member = activeMembers.find(m => m.id === entry.doctorId);
        if (member) {
          doctors = [{ id: member.id, name: member.name, workDays: member.workDays }];
        }
      }

      if (doctors.length === 0) continue;

      const preferredEnDays = entry.preferredWeekdays?.map(d => weekdayMap[d]).filter(Boolean) || [];
      const prefStart = entry.preferredTimeStart || '08:00';
      const prefEnd = entry.preferredTimeEnd || '18:00';
      const prefStartMinutes = parseInt(prefStart.split(':')[0]) * 60 + parseInt(prefStart.split(':')[1]);
      const prefEndMinutes = parseInt(prefEnd.split(':')[0]) * 60 + parseInt(prefEnd.split(':')[1]);
      const hasTimeFilter = prefStartMinutes < prefEndMinutes;

      let found = false;

      for (let dayOffset = 0; dayOffset < 14 && !found; dayOffset++) {
        const checkDate = new Date(localNow.getTime() + dayOffset * 24 * 60 * 60 * 1000);
        const dateStr = `${checkDate.getFullYear()}-${String(checkDate.getMonth() + 1).padStart(2, '0')}-${String(checkDate.getDate()).padStart(2, '0')}`;
        const dayOfWeek = jsWeekdayToStr[checkDate.getDay()];

        if (preferredEnDays.length > 0 && !preferredEnDays.includes(dayOfWeek)) continue;

        for (const doctor of doctors) {
          if (doctor.workDays && doctor.workDays.length > 0 && !doctor.workDays.includes(dayOfWeek)) continue;

          const slots = await this.getDoctorAvailability(doctor.id, dateStr);
          for (const slot of slots) {
            if (!slot.available) continue;

            const [h, m] = slot.time.split(':').map(Number);
            const slotMinutes = h * 60 + m;

            if (hasTimeFilter && (slotMinutes < prefStartMinutes || slotMinutes >= prefEndMinutes)) continue;

            if (dateStr === todayStr && slotMinutes <= currentTimeMinutes) continue;

            results.push({
              entryId: entry.id,
              slot: { date: dateStr, time: slot.time, doctorId: doctor.id, doctorName: doctor.name }
            });
            found = true;
            break;
          }
          if (found) break;
        }
      }
    }

    return results;
  }

  // Client methods
  async getClients(clinicId?: string): Promise<Client[]> {
    if (clinicId) {
      return await db.select().from(clients).where(eq(clients.clinicId, clinicId)).orderBy(asc(clients.fullName));
    }
    return await db.select().from(clients).orderBy(asc(clients.fullName));
  }

  async getClient(id: string, clinicId?: string): Promise<Client | undefined> {
    const conditions: any[] = [eq(clients.id, id)];
    if (clinicId) conditions.push(eq(clients.clinicId, clinicId));
    const result = await db.select().from(clients).where(and(...conditions));
    return result[0];
  }

  async getClientByCpf(cpf: string, clinicId: string): Promise<Client | undefined> {
    const cpfDigits = cpf.replace(/\D/g, '');
    const result = await db.select().from(clients).where(
      and(
        eq(clients.clinicId, clinicId),
        sql`REPLACE(REPLACE(REPLACE(${clients.cpf}, '.', ''), '-', ''), '/', '') = ${cpfDigits}`
      )
    );
    return result[0];
  }

  async searchClients(clinicId?: string, query?: string): Promise<Client[]> {
    if (!query || query.length < 2) return [];
    
    const normalizedQuery = query.replace(/\D/g, '');
    const isPhoneSearch = normalizedQuery.length >= 4;
    
    const conditions = [];
    if (clinicId) {
      conditions.push(eq(clients.clinicId, clinicId));
    }
    
    if (isPhoneSearch) {
      conditions.push(ilike(clients.phoneDigits, `%${normalizedQuery}%`));
      return await db
        .select()
        .from(clients)
        .where(and(...conditions))
        .orderBy(asc(clients.fullName))
        .limit(10);
    }
    
    conditions.push(ilike(clients.fullName, `%${query}%`));
    return await db
      .select()
      .from(clients)
      .where(and(...conditions))
      .orderBy(asc(clients.fullName))
      .limit(10);
  }

  async findClientByNameOrPhone(name: string, phone?: string, clinicId?: string): Promise<Client | undefined> {
    if (phone) {
      const normalizedPhone = phone.replace(/\D/g, '');
      if (normalizedPhone.length >= 8) {
        const conditions = [eq(clients.phoneDigits, normalizedPhone)];
        if (clinicId) conditions.push(eq(clients.clinicId, clinicId));
        const result = await db
          .select()
          .from(clients)
          .where(and(...conditions));
        if (result[0]) return result[0];
      }
    }
    
    const conditions = [ilike(clients.fullName, name)];
    if (clinicId) conditions.push(eq(clients.clinicId, clinicId));
    const result = await db
      .select()
      .from(clients)
      .where(and(...conditions));
    return result[0];
  }

  async createClient(insertClient: InsertClient): Promise<Client> {
    const phoneDigits = insertClient.phone ? insertClient.phone.replace(/\D/g, '') : null;
    const result = await db.insert(clients).values({
      ...insertClient,
      phoneDigits
    }).returning();
    return result[0];
  }

  async updateClient(id: string, updateData: Partial<InsertClient>, clinicId?: string): Promise<Client | undefined> {
    const dataToUpdate: Partial<InsertClient & { phoneDigits?: string | null }> = { ...updateData };
    if (updateData.phone !== undefined) {
      dataToUpdate.phoneDigits = updateData.phone ? updateData.phone.replace(/\D/g, '') : null;
    }
    const conditions: any[] = [eq(clients.id, id)];
    if (clinicId) conditions.push(eq(clients.clinicId, clinicId));
    const result = await db
      .update(clients)
      .set(dataToUpdate)
      .where(and(...conditions))
      .returning();
    return result[0];
  }

  async getClientHistory(clientId: string): Promise<Appointment[]> {
    return await db
      .select()
      .from(appointments)
      .where(eq(appointments.clientId, clientId))
      .orderBy(desc(appointments.date), desc(appointments.time));
  }

  async deactivateInactiveClients(cutoffDate: string): Promise<number> {
    const activeClients = await db
      .select()
      .from(clients)
      .where(eq(clients.status, 'active'));
    
    let deactivatedCount = 0;
    
    for (const client of activeClients) {
      const lastAppointment = await db
        .select()
        .from(appointments)
        .where(
          and(
            eq(appointments.clientId, client.id),
            inArray(appointments.status, ['completed', 'in-progress', 'checkin'])
          )
        )
        .orderBy(desc(appointments.date))
        .limit(1);
      
      const shouldDeactivate = lastAppointment.length === 0 || lastAppointment[0].date < cutoffDate;
      
      if (shouldDeactivate) {
        await db
          .update(clients)
          .set({ status: 'inactive' })
          .where(eq(clients.id, client.id));
        deactivatedCount++;
      }
    }
    
    return deactivatedCount;
  }

  // Patient Notes methods
  async getPatientNotes(clientId: string): Promise<PatientNote[]> {
    return await db
      .select()
      .from(patientNotes)
      .where(eq(patientNotes.clientId, clientId))
      .orderBy(desc(patientNotes.createdAt));
  }

  async createPatientNote(insertNote: InsertPatientNote): Promise<PatientNote> {
    const result = await db.insert(patientNotes).values(insertNote).returning();
    return result[0];
  }

  async updatePatientNote(id: string, updateData: Partial<InsertPatientNote>, clientId?: string): Promise<PatientNote | undefined> {
    const conditions: any[] = [eq(patientNotes.id, id)];
    if (clientId) conditions.push(eq(patientNotes.clientId, clientId));
    const result = await db
      .update(patientNotes)
      .set({ ...updateData, updatedAt: new Date() })
      .where(and(...conditions))
      .returning();
    return result[0];
  }

  async deletePatientNote(id: string, clientId?: string): Promise<boolean> {
    const conditions: any[] = [eq(patientNotes.id, id)];
    if (clientId) conditions.push(eq(patientNotes.clientId, clientId));
    const result = await db.delete(patientNotes).where(and(...conditions)).returning();
    return result.length > 0;
  }

  // Medical Documents methods
  async getMedicalDocuments(clientId: string): Promise<MedicalDocument[]> {
    return await db
      .select()
      .from(medicalDocuments)
      .where(eq(medicalDocuments.clientId, clientId))
      .orderBy(desc(medicalDocuments.createdAt));
  }

  async getMedicalDocumentById(id: string): Promise<MedicalDocument | undefined> {
    const result = await db.select().from(medicalDocuments).where(eq(medicalDocuments.id, id));
    return result[0];
  }

  async getMedicalDocumentsByAppointmentId(appointmentId: string): Promise<MedicalDocument[]> {
    return await db.select().from(medicalDocuments).where(eq(medicalDocuments.appointmentId, appointmentId)).orderBy(desc(medicalDocuments.createdAt));
  }

  async createMedicalDocument(doc: InsertMedicalDocument): Promise<MedicalDocument> {
    const result = await db.insert(medicalDocuments).values(doc).returning();
    return result[0];
  }

  async deleteMedicalDocument(id: string): Promise<boolean> {
    const result = await db.delete(medicalDocuments).where(eq(medicalDocuments.id, id)).returning();
    return result.length > 0;
  }

  // Attendance Records methods
  async getAttendanceRecord(appointmentId: string): Promise<AttendanceRecord | undefined> {
    const result = await db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.appointmentId, appointmentId));
    return result[0];
  }

  async getAttendanceRecordById(id: string): Promise<AttendanceRecord | undefined> {
    const result = await db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.id, id));
    return result[0];
  }

  async getAttendanceRecordsByClientId(clientId: string): Promise<AttendanceRecord[]> {
    return await db
      .select()
      .from(attendanceRecords)
      .where(eq(attendanceRecords.clientId, clientId))
      .orderBy(attendanceRecords.createdAt);
  }

  async createAttendanceRecord(record: InsertAttendanceRecord): Promise<AttendanceRecord> {
    const result = await db.insert(attendanceRecords).values(record).returning();
    return result[0];
  }

  async updateAttendanceRecord(id: string, updateData: Partial<InsertAttendanceRecord>): Promise<AttendanceRecord | undefined> {
    const result = await db
      .update(attendanceRecords)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(attendanceRecords.id, id))
      .returning();
    return result[0];
  }

  // Consultation Recording methods
  async getConsultationRecordings(clientId?: string): Promise<ConsultationRecording[]> {
    if (clientId) {
      return await db
        .select()
        .from(consultationRecordings)
        .where(eq(consultationRecordings.clientId, clientId))
        .orderBy(desc(consultationRecordings.createdAt));
    }
    return await db
      .select()
      .from(consultationRecordings)
      .orderBy(desc(consultationRecordings.createdAt));
  }

  async getConsultationRecording(id: number): Promise<ConsultationRecording | undefined> {
    const result = await db
      .select()
      .from(consultationRecordings)
      .where(eq(consultationRecordings.id, id));
    return result[0];
  }

  async createConsultationRecording(recording: InsertConsultationRecording): Promise<ConsultationRecording> {
    const result = await db.insert(consultationRecordings).values(recording).returning();
    return result[0];
  }

  async updateConsultationRecording(id: number, updateData: Partial<InsertConsultationRecording>): Promise<ConsultationRecording | undefined> {
    const result = await db
      .update(consultationRecordings)
      .set(updateData)
      .where(eq(consultationRecordings.id, id))
      .returning();
    return result[0];
  }

  // Doctor Breaks methods
  async getDoctorBreaks(doctorId?: string, date?: string, clinicId?: string): Promise<DoctorBreak[]> {
    const conditions = [];
    if (clinicId) {
      conditions.push(eq(doctorBreaks.clinicId, clinicId));
    }
    if (doctorId) {
      conditions.push(eq(doctorBreaks.doctorId, doctorId));
    }
    if (date) {
      conditions.push(eq(doctorBreaks.date, date));
    }
    conditions.push(eq(doctorBreaks.isActive, true));
    
    return await db
      .select()
      .from(doctorBreaks)
      .where(and(...conditions))
      .orderBy(asc(doctorBreaks.startTime));
  }

  async getDoctorBreak(id: string, clinicId?: string): Promise<DoctorBreak | undefined> {
    const conditions = [eq(doctorBreaks.id, id)];
    if (clinicId) {
      conditions.push(eq(doctorBreaks.clinicId, clinicId));
    }
    const result = await db
      .select()
      .from(doctorBreaks)
      .where(and(...conditions));
    return result[0];
  }

  async createDoctorBreak(breakData: InsertDoctorBreak): Promise<DoctorBreak> {
    const result = await db.insert(doctorBreaks).values(breakData).returning();
    return result[0];
  }

  async updateDoctorBreak(id: string, updateData: Partial<InsertDoctorBreak>, clinicId?: string): Promise<DoctorBreak | undefined> {
    const conditions = [eq(doctorBreaks.id, id)];
    if (clinicId) {
      conditions.push(eq(doctorBreaks.clinicId, clinicId));
    }
    const result = await db
      .update(doctorBreaks)
      .set(updateData)
      .where(and(...conditions))
      .returning();
    return result[0];
  }

  async deleteDoctorBreak(id: string, clinicId?: string): Promise<boolean> {
    const conditions = [eq(doctorBreaks.id, id)];
    if (clinicId) {
      conditions.push(eq(doctorBreaks.clinicId, clinicId));
    }
    const result = await db
      .delete(doctorBreaks)
      .where(and(...conditions))
      .returning();
    return result.length > 0;
  }

  // Recording Credits methods
  async getRecordingCredits(clinicId?: string): Promise<RecordingCredits & { maxCredits?: number } | undefined> {
    const now = new Date();
    const currentMonthYear = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    
    // Get clinic-specific credits if clinicId provided
    if (clinicId) {
      const clinic = await db.select().from(clinics).where(eq(clinics.id, clinicId)).limit(1);
      if (clinic.length > 0) {
        return {
          id: clinicId,
          credits: clinic[0].currentCredits ?? 250,
          maxCredits: clinic[0].monthlyCredits ?? 250,
          monthYear: currentMonthYear,
          createdAt: now,
          updatedAt: now
        };
      }
    }
    
    // Fallback for non-clinic users (default 250)
    return {
      id: "default",
      credits: 250,
      maxCredits: 250,
      monthYear: currentMonthYear,
      createdAt: now,
      updatedAt: now
    };
  }

  async useRecordingCredit(clinicId?: string): Promise<RecordingCredits | undefined> {
    // Decrement credit from clinic's currentCredits
    if (clinicId) {
      const clinic = await db.select().from(clinics).where(eq(clinics.id, clinicId)).limit(1);
      if (clinic.length > 0 && (clinic[0].currentCredits ?? 0) > 0) {
        await db.update(clinics)
          .set({ currentCredits: (clinic[0].currentCredits ?? 1) - 1 })
          .where(eq(clinics.id, clinicId));
      }
    }
    return await this.getRecordingCredits(clinicId);
  }

  // Reset credits for a specific clinic
  async resetClinicCredits(clinicId: string): Promise<void> {
    const clinic = await db.select().from(clinics).where(eq(clinics.id, clinicId)).limit(1);
    if (clinic.length > 0) {
      await db.update(clinics)
        .set({ currentCredits: clinic[0].monthlyCredits ?? 250 })
        .where(eq(clinics.id, clinicId));
    }
  }

  // Reset credits for all clinics that have their reset day today
  async resetCreditsForToday(): Promise<number> {
    const today = new Date();
    const dayOfMonth = today.getDate();
    
    const result = await db.update(clinics)
      .set({
        currentCredits: sql`${clinics.monthlyCredits}`,
        currentMessageCredits: sql`${clinics.monthlyMessageCredits}`,
      })
      .where(eq(clinics.creditsResetDay, dayOfMonth));
    
    return result.rowCount ?? 0;
  }

  // Financial methods
  async getFinancialSummary(clinicId: string | undefined, startDate: string, endDate: string): Promise<{
    totalRevenue: number;
    totalAppointments: number;
    completedAppointments: number;
    cancelledAppointments: number;
    noShowAppointments: number;
    cancellationRate: number;
    noShowRate: number;
    completionRate: number;
    averageTicket: number;
  }> {
    const completedStatuses = ['completed', 'checkin', 'in-progress'];
    
    const conditions = [
      gte(appointments.date, startDate),
      lte(appointments.date, endDate)
    ];
    if (clinicId) {
      conditions.push(eq(appointments.clinicId, clinicId));
    }
    
    const allAppointments = await db
      .select()
      .from(appointments)
      .where(and(...conditions));
    
    const totalAppointments = allAppointments.length;
    const completedAppointments = allAppointments.filter(a => completedStatuses.includes(a.status)).length;
    const cancelledAppointments = allAppointments.filter(a => a.status === 'cancelled').length;
    const noShowAppointments = allAppointments.filter(a => a.status === 'no-show').length;
    
    const totalRevenue = allAppointments
      .filter(a => {
        if (a.status === 'cancelled') {
          if (a.paymentStatus === 'refunded') return false;
          if ((a.notes || '').includes('[Crédito]')) return false;
          return a.paymentStatus === 'paid';
        }
        return completedStatuses.includes(a.status) || a.paymentStatus === 'paid';
      })
      .reduce((sum, a) => sum + (parseFloat(a.paymentAmount || '0') || 0), 0);
    
    const cancellationRate = totalAppointments > 0 ? (cancelledAppointments / totalAppointments) * 100 : 0;
    const noShowRate = totalAppointments > 0 ? (noShowAppointments / totalAppointments) * 100 : 0;
    const completionRate = totalAppointments > 0 ? (completedAppointments / totalAppointments) * 100 : 0;
    const averageTicket = completedAppointments > 0 ? totalRevenue / completedAppointments : 0;
    
    return {
      totalRevenue,
      totalAppointments,
      completedAppointments,
      cancelledAppointments,
      noShowAppointments,
      cancellationRate,
      noShowRate,
      completionRate,
      averageTicket
    };
  }

  async getRevenueByDoctor(clinicId: string | undefined, startDate: string, endDate: string): Promise<{
    doctorName: string;
    profileImage: string | null;
    totalRevenue: number;
    totalFees: number;
    netRevenue: number;
    appointmentCount: number;
    clinicPercentage: number;
    doctorPayout: number;
    clinicShare: number;
  }[]> {
    const completedStatuses = ['completed', 'checkin', 'in-progress'];
    
    const conditions = [
      gte(appointments.date, startDate),
      lte(appointments.date, endDate),
      or(
        inArray(appointments.status, completedStatuses),
        eq(appointments.paymentStatus, 'paid')
      )
    ];
    if (clinicId) {
      conditions.push(eq(appointments.clinicId, clinicId));
    }
    
    const rawRevenueAppointments = await db
      .select()
      .from(appointments)
      .where(and(...conditions));
    
    const revenueAppointments = rawRevenueAppointments.filter(a => {
      if (a.status === 'cancelled') {
        if (a.paymentStatus === 'refunded') return false;
        if ((a.notes || '').includes('[Crédito]')) return false;
        return a.paymentStatus === 'paid';
      }
      return true;
    });
    
    // Filter team members by clinic to get correct clinic percentage
    const allTeamMembers = clinicId 
      ? await db.select().from(teamMembers).where(eq(teamMembers.clinicId, clinicId))
      : await db.select().from(teamMembers);
    
    const fees = await this.getPaymentMethodFees(clinicId);
    let clinic: any = null;
    if (clinicId) {
      clinic = await this.getClinic(clinicId);
    }
    
    const doctorMap: Map<string, { grossRevenue: number; feeAmount: number; netRevenue: number; count: number }> = new Map();
    
    for (const apt of revenueAppointments) {
      const existing = doctorMap.get(apt.doctor) || { grossRevenue: 0, feeAmount: 0, netRevenue: 0, count: 0 };
      
      const paymentMethod = apt.paymentMethod?.toLowerCase() || '';
      let feePercentage = 0;
      if (fees) {
        if (paymentMethod === 'credito' || paymentMethod === 'credit' || paymentMethod === 'cartão de crédito') {
          feePercentage = parseFloat(fees.creditFeePercentage?.toString() || '0');
        } else if (paymentMethod === 'debito' || paymentMethod === 'debit' || paymentMethod === 'cartão de débito') {
          feePercentage = parseFloat(fees.debitFeePercentage?.toString() || '0');
        } else if (paymentMethod === 'pix') {
          feePercentage = parseFloat(fees.pixFeePercentage?.toString() || '0');
        }
      }
      if (clinic) {
        if (paymentMethod === 'pix_online') {
          feePercentage = parseFloat(clinic.onlineFeePixPercent?.toString() || '0');
        } else if (paymentMethod === 'credito_online') {
          feePercentage = parseFloat(clinic.onlineFeeCreditPercent?.toString() || '0');
        } else if (paymentMethod === 'debito_online') {
          feePercentage = parseFloat(clinic.onlineFeeDebitPercent?.toString() || '0');
        } else if (paymentMethod === 'apple_pay') {
          feePercentage = parseFloat(clinic.onlineFeeApplePayPercent?.toString() || '0');
        } else if (paymentMethod === 'google_pay') {
          feePercentage = parseFloat(clinic.onlineFeeGooglePayPercent?.toString() || '0');
        }
      }
      const revenue = parseFloat(apt.paymentAmount || '0') || 0;
      const aptFeeAmount = revenue * (feePercentage / 100);
      const aptNetRevenue = revenue - aptFeeAmount;
      
      existing.grossRevenue += revenue;
      existing.feeAmount += aptFeeAmount;
      existing.netRevenue += aptNetRevenue;
      existing.count += 1;
      doctorMap.set(apt.doctor, existing);
    }
    
    const result: {
      doctorName: string;
      profileImage: string | null;
      totalRevenue: number;
      totalFees: number;
      netRevenue: number;
      appointmentCount: number;
      clinicPercentage: number;
      doctorPayout: number;
      clinicShare: number;
    }[] = [];
    
    for (const [doctorName, data] of Array.from(doctorMap.entries())) {
      const teamMember = allTeamMembers.find(
        tm => tm.name.toLowerCase() === doctorName.toLowerCase()
      );
      const clinicPercentage = teamMember ? parseFloat(teamMember.clinicPercentage || '30') : 30;
      const clinicShare = data.netRevenue * (clinicPercentage / 100);
      const doctorPayout = data.netRevenue * ((100 - clinicPercentage) / 100);
      
      result.push({
        doctorName,
        profileImage: teamMember?.avatar || null,
        totalRevenue: data.grossRevenue,
        totalFees: data.feeAmount,
        netRevenue: data.netRevenue,
        appointmentCount: data.count,
        clinicPercentage,
        doctorPayout,
        clinicShare
      });
    }
    
    return result.sort((a, b) => b.totalRevenue - a.totalRevenue);
  }

  async getRevenueByConvenio(clinicId: string | undefined, startDate: string, endDate: string): Promise<{
    convenioId: string | null;
    convenioName: string;
    totalRevenue: number;
    appointmentCount: number;
    averageTicket: number;
  }[]> {
    const completedStatuses = ['completed', 'checkin', 'in-progress'];
    
    const conditions = [
      gte(appointments.date, startDate),
      lte(appointments.date, endDate),
      or(
        inArray(appointments.status, completedStatuses),
        eq(appointments.paymentStatus, 'paid')
      )
    ];
    if (clinicId) {
      conditions.push(eq(appointments.clinicId, clinicId));
    }
    
    const rawRevenueAppointments = await db
      .select()
      .from(appointments)
      .where(and(...conditions));
    
    const revenueAppointments = rawRevenueAppointments.filter(a => {
      if (a.status === 'cancelled') {
        if (a.paymentStatus === 'refunded') return false;
        if ((a.notes || '').includes('[Crédito]')) return false;
        return a.paymentStatus === 'paid';
      }
      return true;
    });
    
    const allConvenios = await db.select().from(convenios);
    
    const convenioMap: Map<string | null, { revenue: number; count: number }> = new Map();
    
    for (const apt of revenueAppointments) {
      const isParticular = apt.paymentType === 'particular' || !apt.convenioId;
      const key = isParticular ? null : apt.convenioId;
      const existing = convenioMap.get(key) || { revenue: 0, count: 0 };
      existing.revenue += parseFloat(apt.paymentAmount || '0') || 0;
      existing.count += 1;
      convenioMap.set(key, existing);
    }
    
    const result: {
      convenioId: string | null;
      convenioName: string;
      totalRevenue: number;
      appointmentCount: number;
      averageTicket: number;
    }[] = [];
    
    for (const [convenioId, data] of Array.from(convenioMap.entries())) {
      let convenioName = 'Particular';
      if (convenioId) {
        const convenio = allConvenios.find(c => c.id === convenioId);
        convenioName = convenio?.name || 'Convênio Desconhecido';
      }
      
      result.push({
        convenioId,
        convenioName,
        totalRevenue: data.revenue,
        appointmentCount: data.count,
        averageTicket: data.count > 0 ? data.revenue / data.count : 0
      });
    }
    
    return result.sort((a, b) => b.totalRevenue - a.totalRevenue);
  }

  async getRevenueByPaymentType(clinicId: string | undefined, startDate: string, endDate: string): Promise<{
    particular: { revenue: number; count: number };
    convenio: { revenue: number; count: number };
  }> {
    const completedStatuses = ['completed', 'checkin', 'in-progress'];
    
    const conditions = [
      gte(appointments.date, startDate),
      lte(appointments.date, endDate),
      or(
        inArray(appointments.status, completedStatuses),
        eq(appointments.paymentStatus, 'paid')
      )
    ];
    if (clinicId) {
      conditions.push(eq(appointments.clinicId, clinicId));
    }
    
    const rawRevenueAppointments = await db
      .select()
      .from(appointments)
      .where(and(...conditions));
    
    const revenueAppointments = rawRevenueAppointments.filter(a => {
      if (a.status === 'cancelled') {
        if (a.paymentStatus === 'refunded') return false;
        if ((a.notes || '').includes('[Crédito]')) return false;
        return a.paymentStatus === 'paid';
      }
      return true;
    });
    
    const result = {
      particular: { revenue: 0, count: 0 },
      convenio: { revenue: 0, count: 0 }
    };
    
    for (const apt of revenueAppointments) {
      const amount = parseFloat(apt.paymentAmount || '0') || 0;
      const isParticular = apt.paymentType === 'particular' || !apt.convenioId;
      
      if (isParticular) {
        result.particular.revenue += amount;
        result.particular.count += 1;
      } else {
        result.convenio.revenue += amount;
        result.convenio.count += 1;
      }
    }
    
    return result;
  }

  async getRevenueByPaymentMethod(clinicId: string | undefined, startDate: string, endDate: string): Promise<Record<string, { revenue: number; count: number }>> {
    const completedStatuses = ['completed', 'checkin', 'in-progress'];
    
    const conditions = [
      gte(appointments.date, startDate),
      lte(appointments.date, endDate),
      or(
        inArray(appointments.status, completedStatuses),
        eq(appointments.paymentStatus, 'paid')
      )
    ];
    if (clinicId) {
      conditions.push(eq(appointments.clinicId, clinicId));
    }
    
    const rawRevenueAppointments = await db
      .select()
      .from(appointments)
      .where(and(...conditions));
    
    const revenueAppointments = rawRevenueAppointments.filter(a => {
      if (a.status === 'cancelled') {
        if (a.paymentStatus === 'refunded') return false;
        if ((a.notes || '').includes('[Crédito]')) return false;
        return a.paymentStatus === 'paid';
      }
      return true;
    });
    
    const result: Record<string, { revenue: number; count: number }> = {
      dinheiro: { revenue: 0, count: 0 },
      credito: { revenue: 0, count: 0 },
      debito: { revenue: 0, count: 0 },
      pix: { revenue: 0, count: 0 },
      pix_online: { revenue: 0, count: 0 },
      credito_online: { revenue: 0, count: 0 },
      debito_online: { revenue: 0, count: 0 },
      apple_pay: { revenue: 0, count: 0 },
      google_pay: { revenue: 0, count: 0 },
      cortesia: { revenue: 0, count: 0 },
      credito_paciente: { revenue: 0, count: 0 }
    };
    
    for (const apt of revenueAppointments) {
      if (apt.paymentType === 'courtesy') {
        result.cortesia.count += 1;
        continue;
      }
      const amount = parseFloat(apt.paymentAmount || '0') || 0;
      let method = (apt.paymentMethod || 'dinheiro').toLowerCase();
      
      if (method === 'cartao-credito' || method === 'cartao_credito' || method === 'cartao credito') {
        method = 'credito';
      } else if (method === 'cartao-debito' || method === 'cartao_debito' || method === 'cartao debito') {
        method = 'debito';
      } else if (method === 'cartao') {
        method = 'credito';
      }
      
      if (result[method]) {
        result[method].revenue += amount;
        result[method].count += 1;
      } else {
        result.dinheiro.revenue += amount;
        result.dinheiro.count += 1;
      }
    }
    
    return result;
  }

  async getCashDrawerSummary(clinicId: string | undefined, startDate: string, endDate: string): Promise<{
    totalCash: number;
    cashCount: number;
    totalChange: number;
    expectedCash: number;
  }> {
    const completedStatuses = ['completed', 'checkin', 'in-progress'];
    
    const conditions = [
      gte(appointments.date, startDate),
      lte(appointments.date, endDate),
      or(
        inArray(appointments.status, completedStatuses),
        eq(appointments.paymentStatus, 'paid')
      ),
      eq(appointments.paymentMethod, 'dinheiro')
    ];
    if (clinicId) {
      conditions.push(eq(appointments.clinicId, clinicId));
    }
    
    const rawCashAppointments = await db
      .select()
      .from(appointments)
      .where(and(...conditions));
    
    const cashAppointments = rawCashAppointments.filter(a => {
      if (a.status === 'cancelled') {
        if (a.paymentStatus === 'refunded') return false;
        if ((a.notes || '').includes('[Crédito]')) return false;
        return a.paymentStatus === 'paid';
      }
      return true;
    });
    
    let totalCash = 0;
    let cashCount = 0;
    
    for (const apt of cashAppointments) {
      const amount = parseFloat(apt.paymentAmount || '0') || 0;
      totalCash += amount;
      cashCount += 1;
    }
    
    return {
      totalCash,
      cashCount,
      totalChange: 0,
      expectedCash: totalCash
    };
  }

  async getRevenueByAppointmentType(clinicId: string | undefined, startDate: string, endDate: string): Promise<{
    consultation: { revenue: number; count: number };
    follow_up: { revenue: number; count: number };
    exam: { revenue: number; count: number };
  }> {
    const completedStatuses = ['completed', 'checkin', 'in-progress'];
    
    const conditions = [
      gte(appointments.date, startDate),
      lte(appointments.date, endDate),
      or(
        inArray(appointments.status, completedStatuses),
        eq(appointments.paymentStatus, 'paid')
      )
    ];
    if (clinicId) {
      conditions.push(eq(appointments.clinicId, clinicId));
    }
    
    const rawRevenueAppointments = await db
      .select()
      .from(appointments)
      .where(and(...conditions));
    
    const revenueAppointments = rawRevenueAppointments.filter(a => {
      if (a.status === 'cancelled') {
        if (a.paymentStatus === 'refunded') return false;
        if ((a.notes || '').includes('[Crédito]')) return false;
        return a.paymentStatus === 'paid';
      }
      return true;
    });
    
    const result = {
      consultation: { revenue: 0, count: 0 },
      follow_up: { revenue: 0, count: 0 },
      exam: { revenue: 0, count: 0 }
    };
    
    for (const apt of revenueAppointments) {
      const amount = parseFloat(apt.paymentAmount || '0') || 0;
      
      if (apt.type === 'consultation') {
        result.consultation.revenue += amount;
        result.consultation.count += 1;
      } else if (apt.type === 'follow-up') {
        result.follow_up.revenue += amount;
        result.follow_up.count += 1;
      } else if (apt.type === 'exam') {
        result.exam.revenue += amount;
        result.exam.count += 1;
      }
    }
    
    return result;
  }

  async getDashboardStats(clinicId?: string, startDate?: string, endDate?: string): Promise<{
    appointments: {
      total: number;
      completed: number;
      cancelled: number;
      noShow: number;
      completionRate: number;
      cancellationRate: number;
      noShowRate: number;
    };
    patients: {
      total: number;
      active: number;
      inactive: number;
      activeRate: number;
    };
    breaks: {
      total: number;
      activeBreaks: number;
    };
    aiUsage: {
      credits: number;
      maxCredits: number;
      usageRate: number;
      totalRecordings: number;
    };
    messageUsage: {
      credits: number;
      maxCredits: number;
      usageRate: number;
      totalSent: number;
    };
    scheduleOccupancy: {
      totalSlots: number;
      scheduled: number;
      occupancyRate: number;
    };
    topSpecialties: Array<{ specialty: string; count: number }>;
    appointmentsByType: {
      consultation: number;
      followUp: number;
      exam: number;
    };
    topPaymentMethods: Array<{ method: string; label: string; count: number; percentage: number }>;
    confirmationChannels: Array<{ channel: string; label: string; count: number; percentage: number }>;
    avgConsultationTime: {
      overall: number;
      byDoctor: Array<{ doctor: string; avgMinutes: number }>;
    };
  }> {
    const now = new Date();
    const brazilOffset = -3 * 60;
    const localNow = new Date(now.getTime() + (brazilOffset - now.getTimezoneOffset()) * 60 * 1000);

    const year = localNow.getFullYear();
    const month = localNow.getMonth();

    let monthStart: string;
    let monthEnd: string;

    if (startDate && endDate) {
      monthStart = startDate;
      const end = new Date(endDate);
      end.setDate(end.getDate() + 1);
      monthEnd = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
    } else {
      monthStart = `${year}-${String(month + 1).padStart(2, '0')}-01`;
      const nextMonth = month === 11 ? 0 : month + 1;
      const nextYear = month === 11 ? year + 1 : year;
      monthEnd = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-01`;
    }
    const today = `${year}-${String(month + 1).padStart(2, '0')}-${String(localNow.getDate()).padStart(2, '0')}`;

    const clinicFilter = clinicId ? sql`AND clinic_id = ${clinicId}` : sql``;

    const apptStatsResult = await db.execute<any>(sql`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status IN ('completed','checkin','in-progress'))::int AS completed,
        COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled,
        COUNT(*) FILTER (WHERE status = 'no-show')::int AS no_show
      FROM appointments
      WHERE date >= ${monthStart} AND date <= ${monthEnd} ${clinicFilter}
    `);
    const apptStats = apptStatsResult.rows?.[0] ?? (apptStatsResult as any)[0];
    const totalAppts = apptStats?.total ?? 0;
    const completedAppts = apptStats?.completed ?? 0;
    const cancelledAppts = apptStats?.cancelled ?? 0;
    const noShowAppts = apptStats?.no_show ?? 0;
    const completionRate = totalAppts > 0 ? (completedAppts / totalAppts) * 100 : 0;
    const cancellationRate = totalAppts > 0 ? (cancelledAppts / totalAppts) * 100 : 0;
    const noShowRate = totalAppts > 0 ? (noShowAppts / totalAppts) * 100 : 0;

    const clientClinicFilter = clinicId ? sql`WHERE clinic_id = ${clinicId}` : sql``;
    const patientStatsResult = await db.execute<any>(sql`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status = 'active')::int AS active,
        COUNT(*) FILTER (WHERE status = 'inactive')::int AS inactive
      FROM clients ${clientClinicFilter}
    `);
    const patientStats = patientStatsResult.rows?.[0] ?? (patientStatsResult as any)[0];
    const totalPatients = patientStats?.total ?? 0;
    const activePatients = patientStats?.active ?? 0;
    const inactivePatients = patientStats?.inactive ?? 0;
    const activeRate = totalPatients > 0 ? (activePatients / totalPatients) * 100 : 0;

    const breaksClinicFilter = clinicId ? sql`AND clinic_id = ${clinicId}` : sql``;
    const breakStatsResult = await db.execute<any>(sql`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE is_active = true)::int AS active_breaks
      FROM doctor_breaks
      WHERE date >= ${monthStart} AND date <= ${monthEnd} ${breaksClinicFilter}
    `);
    const breakStats = breakStatsResult.rows?.[0] ?? (breakStatsResult as any)[0];
    const totalBreaks = breakStats?.total ?? 0;
    const activeBreaks = breakStats?.active_breaks ?? 0;

    let credits = 250, maxCredits = 250, totalRecordings = 0;
    let messageCredits = 100, maxMessageCredits = 100;
    if (clinicId) {
      const [clinic] = await db.select({
        currentCredits: clinics.currentCredits,
        monthlyCredits: clinics.monthlyCredits,
        currentMessageCredits: clinics.currentMessageCredits,
        monthlyMessageCredits: clinics.monthlyMessageCredits,
      }).from(clinics).where(eq(clinics.id, clinicId));
      if (clinic) {
        credits = clinic.currentCredits ?? 250;
        maxCredits = clinic.monthlyCredits ?? 250;
        messageCredits = clinic.currentMessageCredits ?? 100;
        maxMessageCredits = clinic.monthlyMessageCredits ?? 100;
      }
      const recCountResult = await db.execute<any>(sql`
        SELECT COUNT(*)::int AS cnt FROM consultation_recordings cr
        INNER JOIN appointments a ON cr.appointment_id = a.id
        WHERE a.clinic_id = ${clinicId}
          AND cr.created_at >= ${monthStart}::timestamp
          AND cr.created_at <= (${monthEnd} || 'T23:59:59')::timestamp
      `);
      const recCount = recCountResult.rows?.[0] ?? (recCountResult as any)[0];
      totalRecordings = recCount?.cnt ?? 0;
    } else {
      const recCountResult2 = await db.execute<any>(sql`
        SELECT COUNT(*)::int AS cnt FROM consultation_recordings
        WHERE created_at >= ${monthStart}::timestamp
          AND created_at <= (${monthEnd} || 'T23:59:59')::timestamp
      `);
      const recCount2 = recCountResult2.rows?.[0] ?? (recCountResult2 as any)[0];
      totalRecordings = recCount2?.cnt ?? 0;
    }
    const usedCredits = maxCredits - credits;
    const usageRate = maxCredits > 0 ? (usedCredits / maxCredits) * 100 : 0;
    const usedMessageCredits = maxMessageCredits - messageCredits;
    const totalSent = usedMessageCredits;
    const messageUsageRate = maxMessageCredits > 0 ? (usedMessageCredits / maxMessageCredits) * 100 : 0;

    const teamClinicFilter = clinicId ? sql`AND clinic_id = ${clinicId}` : sql``;
    const doctorCountResult = await db.execute<any>(sql`
      SELECT COUNT(*)::int AS cnt FROM team_members WHERE is_active = true ${teamClinicFilter}
    `);
    const doctorCount = doctorCountResult.rows?.[0] ?? (doctorCountResult as any)[0];
    const slotsPerDoctor = 20;
    const totalSlots = (doctorCount?.cnt ?? 0) * slotsPerDoctor;

    const todayStatsResult = await db.execute<any>(sql`
      SELECT COUNT(*)::int AS scheduled FROM appointments
      WHERE date = ${today} AND status != 'cancelled' ${clinicFilter}
    `);
    const todayStats = todayStatsResult.rows?.[0] ?? (todayStatsResult as any)[0];
    const scheduled = todayStats?.scheduled ?? 0;
    const occupancyRate = totalSlots > 0 ? (scheduled / totalSlots) * 100 : 0;

    const specialtyRowsResult = await db.execute<any>(sql`
      SELECT specialty, COUNT(*)::int AS count FROM appointments
      WHERE date >= ${monthStart} AND date <= ${monthEnd} AND specialty IS NOT NULL ${clinicFilter}
      GROUP BY specialty ORDER BY count DESC
    `);
    const specialtyRows = specialtyRowsResult.rows ?? specialtyRowsResult;
    const topSpecialties = (specialtyRows as any[]).map((r: any) => ({ specialty: r.specialty, count: r.count }));

    const typeStatsResult = await db.execute<any>(sql`
      SELECT
        COUNT(*) FILTER (WHERE type = 'consultation')::int AS consultation,
        COUNT(*) FILTER (WHERE type = 'follow-up')::int AS follow_up,
        COUNT(*) FILTER (WHERE type = 'exam')::int AS exam
      FROM appointments
      WHERE date >= ${monthStart} AND date <= ${monthEnd} ${clinicFilter}
    `);
    const typeStats = typeStatsResult.rows?.[0] ?? (typeStatsResult as any)[0];
    const appointmentsByType = {
      consultation: typeStats?.consultation ?? 0,
      followUp: typeStats?.follow_up ?? 0,
      exam: typeStats?.exam ?? 0,
    };

    const paymentRowsResult = await db.execute<any>(sql`
      SELECT LOWER(payment_method) AS method, COUNT(*)::int AS count FROM appointments
      WHERE date >= ${monthStart} AND date <= ${monthEnd} AND payment_method IS NOT NULL ${clinicFilter}
      GROUP BY LOWER(payment_method) ORDER BY count DESC
    `);
    const paymentRows = paymentRowsResult.rows ?? paymentRowsResult;
    const methodNormalize: Record<string, string> = {
      'cash': 'dinheiro', 'debit': 'debito', 'debit_card': 'debito',
      'credit': 'credito', 'credit_card': 'credito', 'card': 'credito_online',
    };
    const paymentMethodLabels: Record<string, string> = {
      'dinheiro': 'Dinheiro', 'cash': 'Dinheiro', 'pix': 'PIX Presencial',
      'pix_online': 'PIX Online', 'credito_online': 'Cartão Crédito Online',
      'debito_online': 'Cartão Débito Online', 'debito': 'Cartão Débito Presencial',
      'debit': 'Cartão Débito Presencial', 'debit_card': 'Cartão Débito Presencial',
      'credito': 'Cartão Crédito Presencial', 'credit': 'Cartão Crédito Presencial',
      'credit_card': 'Cartão Crédito Presencial', 'card': 'Cartão Crédito Online',
    };
    const methodMap = new Map<string, number>();
    let totalPaidCount = 0;
    for (const r of paymentRows as any[]) {
      const normalized = methodNormalize[r.method] || r.method;
      methodMap.set(normalized, (methodMap.get(normalized) || 0) + r.count);
      totalPaidCount += r.count;
    }
    const topPaymentMethods = Array.from(methodMap.entries())
      .map(([method, count]) => ({
        method,
        label: paymentMethodLabels[method] || method,
        count,
        percentage: totalPaidCount > 0 ? (count / totalPaidCount) * 100 : 0,
      }))
      .sort((a, b) => b.count - a.count);

    const channelRowsResult = await db.execute<any>(sql`
      SELECT confirmation_channel AS channel, COUNT(*)::int AS count FROM appointments
      WHERE date >= ${monthStart} AND date <= ${monthEnd} AND confirmation_channel IS NOT NULL ${clinicFilter}
      GROUP BY confirmation_channel ORDER BY count DESC
    `);
    const channelRows = channelRowsResult.rows ?? channelRowsResult;
    const channelLabels: Record<string, string> = {
      'whatsapp': 'WhatsApp', 'presencial': 'Presencial', 'ligacao': 'Ligação',
      'online': 'Online', 'email': 'E-mail',
    };
    const confirmationChannels = (channelRows as any[]).map((r: any) => ({
      channel: r.channel,
      label: channelLabels[r.channel] || r.channel,
      count: r.count,
      percentage: totalAppts > 0 ? (r.count / totalAppts) * 100 : 0,
    }));

    const avgClinicFilter = clinicId ? sql`AND a.clinic_id = ${clinicId}` : sql``;
    const avgRowsResult = await db.execute<any>(sql`
      SELECT a.doctor, ROUND(AVG(ar.attendance_duration) / 60.0)::int AS avg_minutes
      FROM attendance_records ar
      INNER JOIN appointments a ON ar.appointment_id = a.id
      WHERE ar.attendance_duration IS NOT NULL AND ar.attendance_duration > 0 ${avgClinicFilter}
      GROUP BY a.doctor ORDER BY avg_minutes DESC
    `);
    const avgRows = avgRowsResult.rows ?? avgRowsResult;
    const byDoctor = (avgRows as any[]).map((r: any) => ({ doctor: r.doctor, avgMinutes: r.avg_minutes ?? 0 }));
    const overallAvgResult = await db.execute<any>(sql`
      SELECT ROUND(AVG(ar.attendance_duration) / 60.0)::int AS avg_minutes
      FROM attendance_records ar
      INNER JOIN appointments a ON ar.appointment_id = a.id
      WHERE ar.attendance_duration IS NOT NULL AND ar.attendance_duration > 0 ${avgClinicFilter}
    `);
    const overallAvgRow = overallAvgResult.rows?.[0] ?? (overallAvgResult as any)[0];
    const overallAvg = overallAvgRow?.avg_minutes ?? 0;

    return {
      appointments: { total: totalAppts, completed: completedAppts, cancelled: cancelledAppts, noShow: noShowAppts, completionRate, cancellationRate, noShowRate },
      patients: { total: totalPatients, active: activePatients, inactive: inactivePatients, activeRate },
      breaks: { total: totalBreaks, activeBreaks },
      aiUsage: { credits, maxCredits, usageRate, totalRecordings },
      messageUsage: { credits: messageCredits, maxCredits: maxMessageCredits, usageRate: messageUsageRate, totalSent },
      scheduleOccupancy: { totalSlots, scheduled, occupancyRate },
      topSpecialties,
      appointmentsByType,
      topPaymentMethods,
      confirmationChannels,
      avgConsultationTime: { overall: overallAvg, byDoctor },
    };
  }

  // Medication methods
  async getMedications(limit?: number, offset?: number): Promise<Medication[]> {
    let query = db.select().from(medications).orderBy(desc(medications.usageCount));
    if (limit) {
      const safeLimit = Math.min(limit, 100);
      query = query.limit(safeLimit) as any;
      if (offset) query = query.offset(offset) as any;
    }
    return await query;
  }

  async searchMedications(query: string): Promise<Medication[]> {
    if (!query || query.trim().length === 0) {
      return await db.select().from(medications).orderBy(desc(medications.usageCount)).limit(20);
    }
    const searchTerm = `%${query}%`;
    const prefixTerm = `${query}%`;
    return await db
      .select()
      .from(medications)
      .where(
        sql`${ilike(medications.name, searchTerm)} OR ${ilike(medications.activeIngredient, searchTerm)}`
      )
      .orderBy(
        sql`CASE 
          WHEN LOWER(${medications.name}) = LOWER(${query}) THEN 0
          WHEN LOWER(${medications.name}) LIKE LOWER(${prefixTerm}) THEN 1
          WHEN LOWER(${medications.activeIngredient}) = LOWER(${query}) THEN 2
          ELSE 3
        END`,
        desc(medications.usageCount)
      )
      .limit(50);
  }

  async getMedication(id: string): Promise<Medication | undefined> {
    const result = await db.select().from(medications).where(eq(medications.id, id));
    return result[0];
  }

  async createMedication(insertMedication: InsertMedication): Promise<Medication> {
    const result = await db.insert(medications).values(insertMedication).returning();
    return result[0];
  }

  async incrementMedicationUsage(id: string): Promise<void> {
    await db
      .update(medications)
      .set({ usageCount: sql`${medications.usageCount} + 1` })
      .where(eq(medications.id, id));
  }

  // Clinic methods (Master Admin)
  async getClinics(): Promise<Clinic[]> {
    return await db.select().from(clinics).orderBy(desc(clinics.createdAt));
  }

  async getClinic(id: string): Promise<Clinic | undefined> {
    const result = await db.select().from(clinics).where(eq(clinics.id, id));
    return result[0];
  }

  async getClinicBySlug(slug: string): Promise<Clinic | undefined> {
    const result = await db.select().from(clinics).where(eq(clinics.slug, slug));
    return result[0];
  }

  async getClinicByStripeAccountId(stripeAccountId: string): Promise<Clinic | undefined> {
    const result = await db.select().from(clinics).where(eq(clinics.stripeAccountId, stripeAccountId));
    return result[0];
  }

  async createClinic(insertClinic: InsertClinic): Promise<Clinic> {
    // Ensure currentCredits matches monthlyCredits when creating a new clinic
    const dataWithCredits = {
      ...insertClinic,
      currentCredits: insertClinic.monthlyCredits ?? 250,
      currentMessageCredits: insertClinic.monthlyMessageCredits ?? 100,
    };
    const result = await db.insert(clinics).values(dataWithCredits).returning();
    return result[0];
  }

  async updateClinic(id: string, updateData: Partial<InsertClinic>): Promise<Clinic | undefined> {
    const result = await db
      .update(clinics)
      .set(updateData)
      .where(eq(clinics.id, id))
      .returning();
    return result[0];
  }

  async deleteClinic(id: string): Promise<boolean> {
    const result = await db.delete(clinics).where(eq(clinics.id, id)).returning();
    return result.length > 0;
  }

  async getClinicAdmins(clinicId: string): Promise<User[]> {
    return await db
      .select()
      .from(users)
      .where(and(eq(users.clinicId, clinicId), eq(users.role, 'admin')));
  }

  async getClinicRevenues(): Promise<{ clinicId: string; totalRevenue: string }[]> {
    const result = await db
      .select({
        clinicId: appointments.clinicId,
        totalRevenue: sql<string>`COALESCE(SUM(${appointments.paymentAmount}), 0)::text`,
      })
      .from(appointments)
      .where(and(
        sql`${appointments.clinicId} IS NOT NULL`,
        eq(appointments.paymentStatus, 'paid')
      ))
      .groupBy(appointments.clinicId);
    
    return result.map(r => ({
      clinicId: r.clinicId!,
      totalRevenue: r.totalRevenue,
    }));
  }

  // Payment Method Fees methods
  async getPaymentMethodFees(clinicId: string | undefined): Promise<PaymentMethodFees | null> {
    if (!clinicId) return null;
    const result = await db.select().from(paymentMethodFees).where(eq(paymentMethodFees.clinicId, clinicId));
    return result[0] || null;
  }

  async upsertPaymentMethodFees(clinicId: string | undefined, data: InsertPaymentMethodFees): Promise<PaymentMethodFees> {
    const existing = await this.getPaymentMethodFees(clinicId);
    if (existing) {
      const result = await db
        .update(paymentMethodFees)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(paymentMethodFees.id, existing.id))
        .returning();
      return result[0];
    } else {
      const result = await db
        .insert(paymentMethodFees)
        .values({ ...data, clinicId: clinicId! })
        .returning();
      return result[0];
    }
  }

  // WhatsApp API Config methods
  async getWhatsappApiConfig(clinicId: string | undefined): Promise<WhatsappApiConfig | null> {
    if (!clinicId) return null;
    const result = await db.select().from(whatsappApiConfig).where(eq(whatsappApiConfig.clinicId, clinicId));
    return result[0] || null;
  }

  async getFirstWhatsappApiConfig(): Promise<WhatsappApiConfig | null> {
    const result = await db.select().from(whatsappApiConfig).limit(1);
    return result[0] || null;
  }

  async upsertWhatsappApiConfig(clinicId: string | undefined, data: InsertWhatsappApiConfig): Promise<WhatsappApiConfig> {
    const debugLog = (msg: string, obj?: any) => {
      const ts = new Date().toISOString();
      const line = `${ts} [storage.upsertWhatsappApiConfig] ${msg}${obj !== undefined ? ' ' + JSON.stringify(obj) : ''}\n`;
      try { fs.appendFileSync('/tmp/whatsapp-debug.log', line); } catch {}
    };
    const existing = await this.getWhatsappApiConfig(clinicId);
    debugLog('existing config', existing ? { id: existing.id, clinicId: existing.clinicId, confirmationIsActive: existing.confirmationIsActive, confirmationTemplateId: existing.confirmationTemplateId } : null);
    debugLog('data keys received', Object.keys(data));
    debugLog('data confirmation fields', {
      confirmationApiUrl: (data as any).confirmationApiUrl,
      confirmationTemplateId: (data as any).confirmationTemplateId,
      confirmationIsActive: (data as any).confirmationIsActive,
      confirmationDaysBefore: (data as any).confirmationDaysBefore,
    });
    if (existing) {
      const setPayload = { ...data, updatedAt: new Date() };
      debugLog('UPDATE set payload keys', Object.keys(setPayload));
      debugLog('UPDATE set payload confirmation', {
        confirmationApiUrl: (setPayload as any).confirmationApiUrl,
        confirmationTemplateId: (setPayload as any).confirmationTemplateId,
        confirmationIsActive: (setPayload as any).confirmationIsActive,
      });
      const result = await db
        .update(whatsappApiConfig)
        .set(setPayload)
        .where(eq(whatsappApiConfig.id, existing.id))
        .returning();
      debugLog('UPDATE result confirmation', {
        confirmationApiUrl: result[0]?.confirmationApiUrl,
        confirmationTemplateId: result[0]?.confirmationTemplateId,
        confirmationIsActive: result[0]?.confirmationIsActive,
      });
      return result[0];
    } else {
      const result = await db
        .insert(whatsappApiConfig)
        .values({ ...data, clinicId: clinicId! })
        .returning();
      debugLog('INSERT result', { id: result[0]?.id });
      return result[0];
    }
  }

  async deleteWhatsappApiConfig(id: string): Promise<boolean> {
    const result = await db.delete(whatsappApiConfig).where(eq(whatsappApiConfig.id, id)).returning();
    return result.length > 0;
  }

  // WhatsApp Messages methods
  async getWhatsappMessages(clinicId?: string, limit?: number, offset?: number): Promise<WhatsappMessage[]> {
    let query;
    if (clinicId) {
      query = db.select().from(whatsappMessages).where(eq(whatsappMessages.clinicId, clinicId)).orderBy(desc(whatsappMessages.createdAt));
    } else {
      query = db.select().from(whatsappMessages).orderBy(desc(whatsappMessages.createdAt));
    }
    if (limit) {
      const safeLimit = Math.min(limit, 100);
      query = query.limit(safeLimit) as any;
      if (offset) query = query.offset(offset) as any;
    }
    return await query;
  }

  async getWhatsappMessage(id: string, clinicId?: string): Promise<WhatsappMessage | undefined> {
    const conditions: any[] = [eq(whatsappMessages.id, id)];
    if (clinicId) conditions.push(eq(whatsappMessages.clinicId, clinicId));
    const result = await db.select().from(whatsappMessages).where(and(...conditions));
    return result[0];
  }

  async createWhatsappMessage(message: InsertWhatsappMessage): Promise<WhatsappMessage> {
    const result = await db.insert(whatsappMessages).values(message).returning();
    return result[0];
  }

  async updateWhatsappMessage(id: string, data: Partial<WhatsappMessage>, clinicId?: string): Promise<WhatsappMessage | undefined> {
    const conditions: any[] = [eq(whatsappMessages.id, id)];
    if (clinicId) conditions.push(eq(whatsappMessages.clinicId, clinicId));
    const result = await db
      .update(whatsappMessages)
      .set(data)
      .where(and(...conditions))
      .returning();
    return result[0];
  }

  async getWhatsappMessageByNotificationId(notificationId: string): Promise<WhatsappMessage | undefined> {
    const result = await db
      .select()
      .from(whatsappMessages)
      .where(eq(whatsappMessages.notificationId, notificationId));
    return result[0];
  }

  async getWhatsappMessageCountByNotificationId(notificationId: string): Promise<number> {
    const result = await db
      .select()
      .from(whatsappMessages)
      .where(eq(whatsappMessages.notificationId, notificationId));
    return result.length;
  }

  async getAppointmentReminders(clinicId?: string): Promise<AppointmentReminder[]> {
    if (clinicId) {
      return db.select().from(appointmentReminders).where(eq(appointmentReminders.clinicId, clinicId)).orderBy(asc(appointmentReminders.minutesBefore));
    }
    return db.select().from(appointmentReminders).orderBy(asc(appointmentReminders.minutesBefore));
  }

  async getAppointmentReminder(id: string, clinicId?: string): Promise<AppointmentReminder | undefined> {
    const conditions: any[] = [eq(appointmentReminders.id, id)];
    if (clinicId) conditions.push(eq(appointmentReminders.clinicId, clinicId));
    const result = await db.select().from(appointmentReminders).where(and(...conditions));
    return result[0];
  }

  async createAppointmentReminder(reminder: InsertAppointmentReminder): Promise<AppointmentReminder> {
    const result = await db.insert(appointmentReminders).values(reminder).returning();
    return result[0];
  }

  async updateAppointmentReminder(id: string, data: Partial<InsertAppointmentReminder>, clinicId?: string): Promise<AppointmentReminder | undefined> {
    const conditions: any[] = [eq(appointmentReminders.id, id)];
    if (clinicId) conditions.push(eq(appointmentReminders.clinicId, clinicId));
    const result = await db.update(appointmentReminders).set(data).where(and(...conditions)).returning();
    return result[0];
  }

  async deleteAppointmentReminder(id: string, clinicId?: string): Promise<boolean> {
    const conditions: any[] = [eq(appointmentReminders.id, id)];
    if (clinicId) conditions.push(eq(appointmentReminders.clinicId, clinicId));
    const result = await db.delete(appointmentReminders).where(and(...conditions)).returning();
    return result.length > 0;
  }

  async getSentReminders(appointmentId?: string): Promise<SentReminder[]> {
    if (appointmentId) {
      return db.select().from(sentReminders).where(eq(sentReminders.appointmentId, appointmentId)).orderBy(desc(sentReminders.sentAt));
    }
    return db.select().from(sentReminders).orderBy(desc(sentReminders.sentAt));
  }

  async getSentReminder(id: string): Promise<SentReminder | undefined> {
    const result = await db.select().from(sentReminders).where(eq(sentReminders.id, id));
    return result[0];
  }

  async createSentReminder(reminder: InsertSentReminder): Promise<SentReminder> {
    const result = await db.insert(sentReminders).values(reminder).returning();
    return result[0];
  }

  async updateSentReminder(id: string, data: Partial<SentReminder>): Promise<SentReminder | undefined> {
    const result = await db.update(sentReminders).set(data).where(eq(sentReminders.id, id)).returning();
    return result[0];
  }

  async getSentReminderByAppointmentAndReminder(appointmentId: string, reminderId: string): Promise<SentReminder | undefined> {
    const result = await db.select().from(sentReminders).where(
      and(eq(sentReminders.appointmentId, appointmentId), eq(sentReminders.reminderId, reminderId))
    );
    return result[0];
  }

  async getUpcomingAppointmentsForReminders(fromDate: string, toDate: string): Promise<any[]> {
    return db.select().from(appointments).where(
      and(
        gte(appointments.date, fromDate),
        lte(appointments.date, toDate),
        inArray(appointments.status, ['scheduled', 'confirmed'])
      )
    );
  }

  // Doctor Signatures
  async getDoctorSignature(teamMemberId: string, clinicId: string): Promise<DoctorSignature | undefined> {
    const result = await db.select().from(doctorSignatures).where(
      and(
        eq(doctorSignatures.teamMemberId, teamMemberId),
        eq(doctorSignatures.clinicId, clinicId),
        eq(doctorSignatures.isActive, true)
      )
    );
    return result[0];
  }

  async saveDoctorSignature(data: InsertDoctorSignature): Promise<DoctorSignature> {
    const existing = await this.getDoctorSignature(data.teamMemberId, data.clinicId);
    if (existing) {
      await db.update(doctorSignatures).set({ isActive: false }).where(eq(doctorSignatures.id, existing.id));
    }
    const result = await db.insert(doctorSignatures).values(data).returning();
    return result[0];
  }

  async updateDoctorSignature(id: string, data: Partial<InsertDoctorSignature>): Promise<DoctorSignature> {
    const result = await db.update(doctorSignatures).set(data).where(eq(doctorSignatures.id, id)).returning();
    return result[0];
  }

  // Signed Documents
  async createSignedDocument(data: InsertSignedDocument): Promise<SignedDocument> {
    const result = await db.insert(signedDocuments).values(data).returning();
    return result[0];
  }

  async getSignedDocumentByVerificationCode(code: string): Promise<SignedDocument | undefined> {
    const result = await db.select().from(signedDocuments).where(eq(signedDocuments.verificationCode, code));
    return result[0];
  }

  async getSignedDocumentsByMedicalDocument(medicalDocumentId: string): Promise<SignedDocument[]> {
    return db.select().from(signedDocuments).where(eq(signedDocuments.medicalDocumentId, medicalDocumentId));
  }

  async createPendingTelemedicine(data: InsertPendingTelemedicine): Promise<PendingTelemedicineAppointment> {
    const [result] = await db.insert(pendingTelemedicineAppointments).values(data).returning();
    return result;
  }

  async getPendingTelemedicine(id: string): Promise<PendingTelemedicineAppointment | undefined> {
    const [result] = await db.select().from(pendingTelemedicineAppointments).where(eq(pendingTelemedicineAppointments.id, id));
    return result;
  }

  async getPendingTelemedicineBySessionId(sessionId: string): Promise<PendingTelemedicineAppointment | undefined> {
    const [result] = await db.select().from(pendingTelemedicineAppointments).where(eq(pendingTelemedicineAppointments.stripeSessionId, sessionId));
    return result;
  }

  async updatePendingTelemedicineStatus(id: string, status: string): Promise<void> {
    await db.update(pendingTelemedicineAppointments).set({ status }).where(eq(pendingTelemedicineAppointments.id, id));
  }

  async updatePendingTelemedicineSessionId(id: string, sessionId: string): Promise<void> {
    await db.update(pendingTelemedicineAppointments).set({ stripeSessionId: sessionId }).where(eq(pendingTelemedicineAppointments.id, id));
  }

  async getOnlinePaymentsSummary(startDate: string, endDate: string) {
    const onlineMethods = ['pix_online', 'credito_online', 'debito_online', 'apple_pay', 'google_pay'];
    
    const onlineAppointments = await db
      .select()
      .from(appointments)
      .where(and(
        gte(appointments.date, startDate),
        lte(appointments.date, endDate),
        eq(appointments.paymentStatus, 'paid'),
        inArray(appointments.paymentMethod, onlineMethods)
      ));
    
    const allClinics = await db.select().from(clinics);
    const clinicMap = new Map(allClinics.map(c => [c.id, c]));
    
    const clinicSummaries: Record<string, {
      clinicId: string;
      clinicName: string;
      grossAmount: number;
      feeAmount: number;
      netAmount: number;
      appointmentCount: number;
      methodBreakdown: Record<string, { revenue: number; count: number; feePercent: number; feeAmount: number }>;
    }> = {};
    
    for (const apt of onlineAppointments) {
      const cId = apt.clinicId || 'unknown';
      const clinic = clinicMap.get(cId);
      if (!clinic) continue;
      
      if (!clinicSummaries[cId]) {
        clinicSummaries[cId] = {
          clinicId: cId,
          clinicName: clinic.name,
          grossAmount: 0,
          feeAmount: 0,
          netAmount: 0,
          appointmentCount: 0,
          methodBreakdown: {}
        };
      }
      
      const summary = clinicSummaries[cId];
      const amount = parseFloat(apt.paymentAmount || '0') || 0;
      const method = apt.paymentMethod || 'pix_online';
      
      let feePercent = 0;
      if (method === 'pix_online') feePercent = parseFloat(clinic.onlineFeePixPercent?.toString() || '0');
      else if (method === 'credito_online') feePercent = parseFloat(clinic.onlineFeeCreditPercent?.toString() || '0');
      else if (method === 'debito_online') feePercent = parseFloat(clinic.onlineFeeDebitPercent?.toString() || '0');
      else if (method === 'apple_pay') feePercent = parseFloat(clinic.onlineFeeApplePayPercent?.toString() || '0');
      else if (method === 'google_pay') feePercent = parseFloat(clinic.onlineFeeGooglePayPercent?.toString() || '0');
      
      const fee = amount * (feePercent / 100);
      
      summary.grossAmount += amount;
      summary.feeAmount += fee;
      summary.netAmount += (amount - fee);
      summary.appointmentCount += 1;
      
      if (!summary.methodBreakdown[method]) {
        summary.methodBreakdown[method] = { revenue: 0, count: 0, feePercent, feeAmount: 0 };
      }
      summary.methodBreakdown[method].revenue += amount;
      summary.methodBreakdown[method].count += 1;
      summary.methodBreakdown[method].feeAmount += fee;
    }
    
    return Object.values(clinicSummaries);
  }

  async getOnlinePaymentTransactions(clinicId: string, startDate: string, endDate: string) {
    const onlineMethods = ['pix_online', 'credito_online', 'debito_online', 'apple_pay', 'google_pay'];
    
    const results = await db
      .select({
        id: appointments.id,
        patientName: appointments.patientName,
        doctor: appointments.doctor,
        specialty: appointments.specialty,
        date: appointments.date,
        time: appointments.time,
        paymentMethod: appointments.paymentMethod,
        paymentAmount: appointments.paymentAmount,
        attendanceType: appointments.attendanceType,
        source: appointments.source,
      })
      .from(appointments)
      .where(and(
        eq(appointments.clinicId, clinicId),
        gte(appointments.date, startDate),
        lte(appointments.date, endDate),
        eq(appointments.paymentStatus, 'paid'),
        inArray(appointments.paymentMethod, onlineMethods)
      ))
      .orderBy(desc(appointments.date));
    
    return results;
  }

  async createPaymentTransfer(transfer: InsertPaymentTransfer): Promise<PaymentTransfer> {
    const existing = await db
      .select()
      .from(paymentTransfers)
      .where(and(
        eq(paymentTransfers.clinicId, transfer.clinicId),
        eq(paymentTransfers.periodStart, transfer.periodStart),
        eq(paymentTransfers.periodEnd, transfer.periodEnd)
      ));
    
    if (existing.length > 0) {
      throw new Error('Repasse já registrado para esta clínica neste período');
    }
    
    const [result] = await db.insert(paymentTransfers).values(transfer).returning();
    return result;
  }

  async listPaymentTransfers(clinicId?: string, status?: string): Promise<PaymentTransfer[]> {
    const conditions: any[] = [];
    if (clinicId) conditions.push(eq(paymentTransfers.clinicId, clinicId));
    if (status) conditions.push(eq(paymentTransfers.status, status));
    
    return db
      .select()
      .from(paymentTransfers)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(paymentTransfers.createdAt));
  }

  async markTransferPaid(id: string): Promise<PaymentTransfer | undefined> {
    const [result] = await db
      .update(paymentTransfers)
      .set({ status: 'paid', paidAt: new Date() })
      .where(eq(paymentTransfers.id, id))
      .returning();
    return result;
  }

  async createSentConfirmation(data: InsertSentConfirmation): Promise<SentConfirmation> {
    const [result] = await db.insert(sentConfirmations).values(data).returning();
    return result;
  }

  async getSentConfirmationByAppointment(appointmentId: string): Promise<SentConfirmation | undefined> {
    const result = await db.select().from(sentConfirmations).where(eq(sentConfirmations.appointmentId, appointmentId));
    return result[0];
  }

  async updateSentConfirmation(id: string, data: Partial<SentConfirmation>): Promise<void> {
    await db.update(sentConfirmations).set(data).where(eq(sentConfirmations.id, id));
  }

  async getAllWhatsappApiConfigs(): Promise<WhatsappApiConfig[]> {
    return db.select().from(whatsappApiConfig);
  }

  async getTvPanelConfig(clinicId: string): Promise<TvPanelConfig | undefined> {
    const result = await db.select().from(tvPanelConfigs).where(eq(tvPanelConfigs.clinicId, clinicId));
    return result[0];
  }

  async upsertTvPanelConfig(config: InsertTvPanelConfig): Promise<TvPanelConfig> {
    const existing = await this.getTvPanelConfig(config.clinicId);
    if (existing) {
      const result = await db.update(tvPanelConfigs).set(config).where(eq(tvPanelConfigs.clinicId, config.clinicId)).returning();
      return result[0];
    }
    const result = await db.insert(tvPanelConfigs).values(config).returning();
    return result[0];
  }

  async getApiKeys(clinicId: string): Promise<ApiKey[]> {
    return await db.select().from(apiKeys).where(eq(apiKeys.clinicId, clinicId)).orderBy(desc(apiKeys.createdAt));
  }

  async getApiKeyByKey(key: string): Promise<ApiKey | undefined> {
    const result = await db.select().from(apiKeys).where(and(eq(apiKeys.key, key), eq(apiKeys.isActive, true)));
    return result[0];
  }

  async createApiKey(apiKey: InsertApiKey): Promise<ApiKey> {
    const result = await db.insert(apiKeys).values(apiKey).returning();
    return result[0];
  }

  async deleteApiKey(id: string, clinicId?: string): Promise<boolean> {
    const conditions: any[] = [eq(apiKeys.id, id)];
    if (clinicId) conditions.push(eq(apiKeys.clinicId, clinicId));
    const result = await db.delete(apiKeys).where(and(...conditions));
    return (result.rowCount ?? 0) > 0;
  }

  async updateApiKeyLastUsed(id: string): Promise<void> {
    await db.update(apiKeys).set({ lastUsedAt: new Date() }).where(eq(apiKeys.id, id));
  }

  async getPatientCredits(clientId: string, clinicId?: string): Promise<PatientCredit[]> {
    const conditions = [eq(patientCredits.clientId, clientId)];
    if (clinicId) {
      conditions.push(eq(patientCredits.clinicId, clinicId));
    }
    return db.select().from(patientCredits).where(and(...conditions)).orderBy(desc(patientCredits.createdAt));
  }

  async getPatientCreditBalance(clientId: string, clinicId?: string): Promise<number> {
    const credits = await this.getPatientCredits(clientId, clinicId);
    if (credits.length === 0) return 0;
    const latest = credits[0];
    return parseFloat(String(latest.balance)) || 0;
  }

  async createPatientCredit(credit: InsertPatientCredit): Promise<PatientCredit> {
    const result = await db.insert(patientCredits).values(credit).returning();
    return result[0];
  }

  // Atomically appends a patient-credit ledger row, computing the new running
  // balance from the latest row. Serialized per-client with a transaction-scoped
  // PostgreSQL advisory lock so concurrent refunds/top-ups can never read a stale
  // balance — this holds regardless of whether Redis is configured. The optional
  // dedupeDescription makes the operation idempotent (used by the Stripe webhook).
  async addPatientCreditAtomic(input: {
    clinicId: string;
    clientId: string;
    type: string;
    amount: string;
    description: string;
    appointmentId?: string | null;
    refundType?: string | null;
    paymentMethod?: string | null;
    dedupeDescription?: string;
    requireSufficientBalance?: boolean;
    skipIfAppointmentCredit?: {
      type?: string;
      descriptionIncludes?: string;
      descriptionNotIncludes?: string;
    };
  }): Promise<{ created: boolean; credit?: PatientCredit; reason?: 'duplicate' | 'insufficient'; balance?: number }> {
    return db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`patient_credit:${input.clientId}`}))`);

      if (input.dedupeDescription) {
        const existing = await tx
          .select({ id: patientCredits.id })
          .from(patientCredits)
          .where(and(eq(patientCredits.clientId, input.clientId), eq(patientCredits.description, input.dedupeDescription)))
          .limit(1);
        if (existing[0]) return { created: false, reason: 'duplicate' };
      }

      if (input.skipIfAppointmentCredit && input.appointmentId) {
        const rows = await tx
          .select()
          .from(patientCredits)
          .where(eq(patientCredits.appointmentId, input.appointmentId));
        const pred = input.skipIfAppointmentCredit;
        const match = rows.some((c) => {
          if (pred.type && c.type !== pred.type) return false;
          const d = c.description || '';
          if (pred.descriptionIncludes && !d.includes(pred.descriptionIncludes)) return false;
          if (pred.descriptionNotIncludes && d.includes(pred.descriptionNotIncludes)) return false;
          return true;
        });
        if (match) return { created: false, reason: 'duplicate' };
      }

      const latest = await tx
        .select({ balance: patientCredits.balance })
        .from(patientCredits)
        .where(and(eq(patientCredits.clientId, input.clientId), eq(patientCredits.clinicId, input.clinicId)))
        .orderBy(desc(patientCredits.createdAt))
        .limit(1);
      const current = latest[0] ? parseFloat(String(latest[0].balance)) || 0 : 0;
      const delta = parseFloat(input.amount) || 0;

      if (input.requireSufficientBalance && current + delta < -0.005) {
        return { created: false, reason: 'insufficient', balance: current };
      }

      const newBalance = (current + delta).toFixed(2);

      const result = await tx
        .insert(patientCredits)
        .values({
          clinicId: input.clinicId,
          clientId: input.clientId,
          appointmentId: input.appointmentId ?? null,
          type: input.type,
          amount: input.amount,
          balance: newBalance,
          description: input.description,
          refundType: input.refundType ?? null,
          paymentMethod: input.paymentMethod ?? null,
        } as any)
        .returning();
      return { created: true, credit: result[0], balance: parseFloat(newBalance) };
    });
  }

  // Atomically processes a manual refund (single or installment) against the
  // patient credit ledger. The balance check and every ledger row are written
  // inside one transaction-scoped advisory lock so the refund can never exceed
  // the live balance under concurrency, and installment running balances stay
  // consistent. Returns reason='insufficient' when the refund exceeds balance.
  async addPatientRefundAtomic(input: {
    clinicId: string;
    clientId: string;
    refundAmount: number;
    description?: string | null;
    refundType?: string | null;
    installments?: number | null;
  }): Promise<{ ok: boolean; reason?: 'insufficient'; credits: PatientCredit[]; balance: number }> {
    return db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`patient_credit:${input.clientId}`}))`);

      const latest = await tx
        .select({ balance: patientCredits.balance })
        .from(patientCredits)
        .where(and(eq(patientCredits.clientId, input.clientId), eq(patientCredits.clinicId, input.clinicId)))
        .orderBy(desc(patientCredits.createdAt))
        .limit(1);
      const currentBalance = latest[0] ? parseFloat(String(latest[0].balance)) || 0 : 0;

      if (input.refundAmount > currentBalance + 0.005) {
        return { ok: false, reason: 'insufficient', credits: [], balance: currentBalance };
      }

      const createdCredits: PatientCredit[] = [];
      const installments = input.refundType === 'installment' && input.installments && input.installments > 1
        ? input.installments
        : 0;

      if (installments) {
        const installmentAmount = Math.round((input.refundAmount / installments) * 100) / 100;
        let remaining = input.refundAmount;
        let runningBalance = currentBalance;
        for (let i = 1; i <= installments; i++) {
          const thisAmount = i === installments ? remaining : installmentAmount;
          remaining -= thisAmount;
          runningBalance -= thisAmount;
          const r = await tx
            .insert(patientCredits)
            .values({
              clinicId: input.clinicId,
              clientId: input.clientId,
              type: 'refund',
              amount: String(-thisAmount),
              balance: String(Math.round(runningBalance * 100) / 100),
              description: input.description || `Devolução parcelada ${i}/${installments}`,
              refundType: 'installment',
              refundInstallments: installments,
              refundInstallmentNumber: i,
            } as any)
            .returning();
          createdCredits.push(r[0]);
        }
      } else {
        const newBalance = currentBalance - input.refundAmount;
        const r = await tx
          .insert(patientCredits)
          .values({
            clinicId: input.clinicId,
            clientId: input.clientId,
            type: 'refund',
            amount: String(-input.refundAmount),
            balance: String(Math.round(newBalance * 100) / 100),
            description: input.description || (input.refundType === 'total' ? 'Devolução total' : 'Devolução parcial'),
            refundType: input.refundType ?? null,
          } as any)
          .returning();
        createdCredits.push(r[0]);
      }

      const finalBalance = createdCredits.length
        ? parseFloat(String(createdCredits[createdCredits.length - 1].balance)) || 0
        : currentBalance;
      return { ok: true, credits: createdCredits, balance: finalBalance };
    });
  }

  async getPatientCreditsByAppointment(appointmentId: string): Promise<PatientCredit[]> {
    return db.select().from(patientCredits).where(eq(patientCredits.appointmentId, appointmentId)).orderBy(desc(patientCredits.createdAt));
  }

  // ===== NFS-e emissions =====
  async upsertNfseEmission(input: InsertNfseEmission): Promise<NfseEmission> {
    // `ref` is the deterministic idempotency key (Focus NFe is idempotent by ref).
    const [row] = await db
      .insert(nfseEmissions)
      .values(input)
      .onConflictDoUpdate({
        target: nfseEmissions.ref,
        set: { ...input, updatedAt: new Date() },
      })
      .returning();
    return row;
  }

  async getNfseEmissionByRef(ref: string): Promise<NfseEmission | null> {
    const rows = await db.select().from(nfseEmissions).where(eq(nfseEmissions.ref, ref)).limit(1);
    return rows[0] || null;
  }

  async getNfseEmissionsByClinic(clinicId: string): Promise<NfseEmission[]> {
    return db.select().from(nfseEmissions).where(eq(nfseEmissions.clinicId, clinicId)).orderBy(desc(nfseEmissions.createdAt));
  }

  async listPendingNfseEmissions(limit: number): Promise<NfseEmission[]> {
    return db
      .select()
      .from(nfseEmissions)
      .where(eq(nfseEmissions.status, 'processando_autorizacao'))
      .orderBy(nfseEmissions.createdAt)
      .limit(limit);
  }

  async updateNfseEmissionByRef(ref: string, patch: Partial<InsertNfseEmission>): Promise<NfseEmission | null> {
    const [row] = await db
      .update(nfseEmissions)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(nfseEmissions.ref, ref))
      .returning();
    return row || null;
  }

  async getOpenCashSession(clinicId: string | undefined): Promise<CashRegisterSession | null> {
    const conditions: any[] = [eq(cashRegisterSessions.status, 'open')];
    if (clinicId) conditions.push(eq(cashRegisterSessions.clinicId, clinicId));
    const results = await db.select().from(cashRegisterSessions).where(and(...conditions)).orderBy(desc(cashRegisterSessions.openedAt)).limit(1);
    return results[0] || null;
  }

  async getAllOpenCashSessions(): Promise<CashRegisterSession[]> {
    return db.select().from(cashRegisterSessions).where(eq(cashRegisterSessions.status, 'open'));
  }

  async getCashSessions(clinicId: string | undefined, startDate: string, endDate: string): Promise<CashRegisterSession[]> {
    const conditions: any[] = [
      gte(sql`DATE(${cashRegisterSessions.openedAt})`, startDate),
      lte(sql`DATE(${cashRegisterSessions.openedAt})`, endDate),
    ];
    if (clinicId) conditions.push(eq(cashRegisterSessions.clinicId, clinicId));
    return db.select().from(cashRegisterSessions).where(and(...conditions)).orderBy(desc(cashRegisterSessions.openedAt));
  }

  async getCashSession(id: string, clinicId?: string): Promise<CashRegisterSession | null> {
    const conditions: any[] = [eq(cashRegisterSessions.id, id)];
    if (clinicId) conditions.push(eq(cashRegisterSessions.clinicId, clinicId));
    const results = await db.select().from(cashRegisterSessions).where(and(...conditions));
    return results[0] || null;
  }

  async createCashSession(data: InsertCashRegisterSession): Promise<CashRegisterSession> {
    const result = await db.insert(cashRegisterSessions).values(data).returning();
    return result[0];
  }

  async closeCashSession(id: string, data: { closedBy: string; closingBalance: string; expectedBalance: string; difference: string; notes?: string }, clinicId?: string): Promise<CashRegisterSession> {
    const conditions: any[] = [eq(cashRegisterSessions.id, id)];
    if (clinicId) conditions.push(eq(cashRegisterSessions.clinicId, clinicId));
    const result = await db.update(cashRegisterSessions).set({
      closedBy: data.closedBy,
      closedAt: new Date(),
      closingBalance: data.closingBalance,
      expectedBalance: data.expectedBalance,
      difference: data.difference,
      status: 'closed',
      notes: data.notes || null,
    }).where(and(...conditions)).returning();
    return result[0];
  }

  async getCashTransactions(sessionId: string): Promise<CashRegisterTransaction[]> {
    return db.select().from(cashRegisterTransactions).where(eq(cashRegisterTransactions.sessionId, sessionId)).orderBy(desc(cashRegisterTransactions.createdAt));
  }

  async createCashTransaction(data: InsertCashRegisterTransaction): Promise<CashRegisterTransaction> {
    const result = await db.insert(cashRegisterTransactions).values(data).returning();
    return result[0];
  }

  async deleteCashTransaction(id: string, clinicId?: string): Promise<void> {
    const conditions: any[] = [eq(cashRegisterTransactions.id, id)];
    if (clinicId) conditions.push(eq(cashRegisterTransactions.clinicId, clinicId));
    await db.delete(cashRegisterTransactions).where(and(...conditions));
  }
}

export const storage = new DatabaseStorage();

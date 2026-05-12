import type { IStorage } from "./storage";
import type { WaitlistNotification } from "@shared/schema";
import { isWhatsappEnabled } from "./feature-flags";
import { pool } from "./db/pool";
import type { PoolClient } from "pg";

const WAITLIST_LOCK_NS = 8472913; // arbitrary stable namespace for waitlist notif locks

async function acquireNotifLockClient(notificationId: string): Promise<PoolClient | null> {
  let client: PoolClient | null = null;
  try {
    client = await pool.connect();
    const result = await client.query(
      "SELECT pg_try_advisory_lock($1::int, hashtext($2)::int) AS locked",
      [WAITLIST_LOCK_NS, notificationId]
    );
    const locked = result.rows?.[0]?.locked === true;
    if (locked) return client;
    client.release();
    return null;
  } catch (err) {
    console.error("[WhatsApp] Failed to acquire advisory lock:", err);
    if (client) try { client.release(); } catch {}
    return null;
  }
}

async function releaseNotifLockClient(client: PoolClient, notificationId: string): Promise<void> {
  try {
    await client.query(
      "SELECT pg_advisory_unlock($1::int, hashtext($2)::int)",
      [WAITLIST_LOCK_NS, notificationId]
    );
  } catch (err) {
    console.error("[WhatsApp] Failed to release advisory lock:", err);
  } finally {
    try { client.release(); } catch {}
  }
}

async function hasSentMessageForNotification(notificationId: string): Promise<boolean> {
  try {
    const result = await pool.query(
      "SELECT 1 FROM whatsapp_messages WHERE notification_id = $1 AND status = 'sent' LIMIT 1",
      [notificationId]
    );
    return result.rowCount! > 0;
  } catch (err) {
    console.error("[WhatsApp] Failed to check sent status — failing closed to prevent duplicates:", err);
    return true;
  }
}

function formatPhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("55")) {
    return digits;
  }
  return `55${digits}`;
}

export async function sendWhatsAppText(
  apiBaseUrl: string,
  accessToken: string,
  phone: string,
  text: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const formattedPhone = formatPhoneForWhatsApp(phone);
    const sendUrl = apiBaseUrl.replace(/\/send-template$/, "/send");
    console.log("[WhatsApp] Sending text to:", sendUrl, "phone:", formattedPhone);
    const res = await fetch(sendUrl, {
      method: "POST",
      headers: {
        "access-token": accessToken,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify({
        number: formattedPhone,
        forceSend: true,
        verifyContact: false,
        message: text,
      }),
    });
    const data = await res.json();
    console.log("[WhatsApp] Text response:", res.status, JSON.stringify(data));
    if (res.ok) return { success: true };
    return { success: false, error: data?.message || `HTTP ${res.status}` };
  } catch (error: any) {
    console.error("[WhatsApp] Text send error:", error.message);
    return { success: false, error: error.message };
  }
}

export async function sendWhatsAppTemplate(
  apiUrl: string,
  accessToken: string,
  templateId: string,
  phone: string,
  templateComponents: Array<{ type: string; sub_type?: string; index?: number; parameters: Array<{ type: string; text?: string; payload?: string }> }>
): Promise<{ success: boolean; response?: any; error?: string }> {
  if (!isWhatsappEnabled()) {
    return { success: false, error: "WhatsApp desativado via feature flag" };
  }
  try {
    const formattedPhone = formatPhoneForWhatsApp(phone);
    console.log("[WhatsApp] Sending template to:", apiUrl);
    console.log("[WhatsApp] Phone (original):", phone, "-> (formatted):", formattedPhone);
    console.log("[WhatsApp] Body:", JSON.stringify({ forceSend: true, templateId, verifyContact: false, number: formattedPhone, templateComponents }, null, 2));
    const res = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "access-token": accessToken,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify({
        forceSend: true,
        templateId,
        verifyContact: false,
        number: formattedPhone,
        templateComponents,
      }),
    });

    const data = await res.json();
    console.log("[WhatsApp] Response status:", res.status);
    console.log("[WhatsApp] Response body:", JSON.stringify(data));
    if (res.ok) {
      return { success: true, response: data };
    }
    return { success: false, error: data?.message || `HTTP ${res.status}`, response: data };
  } catch (error: any) {
    return { success: false, error: error.message || "Erro ao enviar mensagem" };
  }
}

export async function processWaitlistNotification(
  storage: IStorage,
  notification: WaitlistNotification,
  clinicId: string | undefined
): Promise<{ success: boolean; error?: string }> {
  const lockClient = await acquireNotifLockClient(notification.id);
  if (!lockClient) {
    console.log(`[WhatsApp] Skipping notification ${notification.id} — lock held by another instance`);
    return { success: false, error: "Notificação já está sendo processada por outra instância" };
  }
  try {
    if (await hasSentMessageForNotification(notification.id)) {
      console.log(`[WhatsApp] Notification ${notification.id} already sent — skipping`);
      return { success: true };
    }

    const config = await storage.getWhatsappApiConfig(clinicId);
    if (!config || !config.isActive || !config.autoSendOnAvailability) {
      return { success: false, error: "WhatsApp config not active or auto-send disabled" };
    }

    if (clinicId) {
      const clinic = await storage.getClinic(clinicId);
      if (!clinic || !clinic.moduleAutoConfirmation) {
        return { success: false, error: "Módulo de confirmação automática desativado" };
      }
      if (clinic.currentMessageCredits <= 0) {
        await storage.createWhatsappMessage({
          clinicId: clinicId || null,
          notificationId: notification.id,
          waitingListId: notification.waitingListId,
          patientName: notification.patientName,
          phone: notification.contactPhone,
          message: "Template enviado",
          messageType: "waitlist_availability",
          status: "failed",
          apiResponse: "Créditos de mensagem esgotados",
          sentAt: null,
        });
        return { success: false, error: "Créditos de mensagem esgotados" };
      }
    }

    const [year, month, day] = notification.availableDate.split("-");
    const formattedDate = `${day}/${month}/${year}`;

    const parameterValues = [
      notification.patientName,
      formattedDate,
      notification.availableTime,
      notification.doctorName,
      notification.specialty || "",
    ];

    const templateComponents: Array<{ type: string; sub_type?: string; index?: number; parameters: Array<{ type: string; text?: string; payload?: string }> }> = [
      {
        type: "BODY",
        parameters: parameterValues.map(text => ({ type: "text", text })),
      },
      {
        type: "BUTTON",
        sub_type: "url",
        index: 0,
        parameters: [{ type: "text", text: `?id=${notification.id}` }],
      },
      {
        type: "BUTTON",
        sub_type: "url",
        index: 1,
        parameters: [{ type: "text", text: `?id=${notification.id}` }],
      },
    ];

    const messageDescription = `Template para ${notification.patientName}: ${formattedDate} ${notification.availableTime} - ${notification.doctorName} (${notification.specialty || ""})`;

    const result = await sendWhatsAppTemplate(
      config.apiUrl,
      config.accessToken,
      config.templateId,
      notification.contactPhone,
      templateComponents
    );

    await storage.createWhatsappMessage({
      clinicId: clinicId || null,
      notificationId: notification.id,
      waitingListId: notification.waitingListId,
      patientName: notification.patientName,
      phone: notification.contactPhone,
      message: messageDescription,
      messageType: "waitlist_availability",
      status: result.success ? "sent" : "failed",
      apiResponse: JSON.stringify(result.response || result.error),
      sentAt: result.success ? new Date() : null,
    });

    if (result.success) {
      await storage.updateNotification(notification.id, { status: "contacted", resolvedAt: new Date() } as any);
      if (clinicId) {
        const clinic = await storage.getClinic(clinicId);
        if (clinic && clinic.currentMessageCredits > 0) {
          await storage.updateClinic(clinicId, {
            currentMessageCredits: clinic.currentMessageCredits - 1,
          });
        }
      }
    }

    return { success: result.success, error: result.error };
  } catch (error: any) {
    console.error("Error processing waitlist notification:", error);
    return { success: false, error: error.message || "Erro ao processar notificação" };
  } finally {
    await releaseNotifLockClient(lockClient, notification.id);
  }
}

export async function sendNewAppointmentNotification(
  storage: IStorage,
  appointment: { id: string; clinicId?: string | null; patientName: string; patientPhone?: string | null; date: string; time: string; doctor: string; specialty?: string | null },
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!appointment.patientPhone) {
      return { success: false, error: "Paciente sem telefone cadastrado" };
    }

    const clinicId = appointment.clinicId || undefined;
    const config = await storage.getWhatsappApiConfig(clinicId);
    if (!config) {
      return { success: false, error: "WhatsApp config não encontrada" };
    }
    if (!config.newAppointmentIsActive) {
      return { success: false, error: "Disparo de novo agendamento desativado" };
    }
    if (!config.newAppointmentTemplateId) {
      return { success: false, error: "Template de novo agendamento não configurado" };
    }

    if (clinicId) {
      const clinic = await storage.getClinic(clinicId);
      if (!clinic || !clinic.moduleAutoConfirmation) {
        return { success: false, error: "Módulo de confirmação automática desativado" };
      }
      if (clinic.currentMessageCredits <= 0) {
        return { success: false, error: "Créditos de mensagem esgotados" };
      }
    }

    const apiUrl = config.newAppointmentApiUrl || config.apiUrl;
    let templateComponents: any[];
    try {
      templateComponents = JSON.parse(config.newAppointmentTemplateComponents || '[]');
    } catch {
      templateComponents = [];
    }

    const [year, month, day] = appointment.date.split("-");
    const formattedDate = `${day}/${month}/${year}`;

    templateComponents = templateComponents.map((comp: any) => {
      if (comp.type === "BODY" && comp.parameters) {
        return {
          ...comp,
          parameters: comp.parameters.map((param: any) => {
            if (param.type === "text" && param.text) {
              let text = param.text;
              text = text.replace(/\{nome\}/gi, appointment.patientName);
              text = text.replace(/\{data\}/gi, formattedDate);
              text = text.replace(/\{hora\}/gi, appointment.time);
              text = text.replace(/\{medico\}/gi, appointment.doctor);
              text = text.replace(/\{especialidade\}/gi, appointment.specialty || "");
              text = text.replace(/\{unidade\}/gi, config.clinicName || "");
              text = text.replace(/\{endereco\}/gi, config.clinicAddress || "");
              return { ...param, text };
            }
            return param;
          }),
        };
      }
      return comp;
    });

    const result = await sendWhatsAppTemplate(
      apiUrl,
      config.accessToken,
      config.newAppointmentTemplateId,
      appointment.patientPhone,
      templateComponents
    );

    const messageDescription = `Novo Agendamento: ${appointment.patientName} - ${formattedDate} ${appointment.time} - ${appointment.doctor}`;

    await storage.createWhatsappMessage({
      clinicId: clinicId || null,
      notificationId: null,
      waitingListId: null,
      patientName: appointment.patientName,
      phone: appointment.patientPhone,
      message: messageDescription,
      messageType: "new_appointment",
      status: result.success ? "sent" : "failed",
      apiResponse: JSON.stringify(result.response || result.error),
      sentAt: result.success ? new Date() : null,
    });

    if (result.success && clinicId) {
      const clinic = await storage.getClinic(clinicId);
      if (clinic && clinic.currentMessageCredits > 0) {
        await storage.updateClinic(clinicId, {
          currentMessageCredits: clinic.currentMessageCredits - 1,
        });
      }
    }

    console.log(`[WhatsApp] New appointment notification ${result.success ? 'sent' : 'failed'} for ${appointment.patientName}`);
    return { success: result.success, error: result.error };
  } catch (error: any) {
    console.error("[WhatsApp] Error sending new appointment notification:", error);
    return { success: false, error: error.message || "Erro ao enviar notificação" };
  }
}

export async function sendConfirmationNotification(
  storage: IStorage,
  appointment: { id: string; clinicId?: string | null; patientName: string; patientPhone?: string | null; date: string; time: string; doctor: string; specialty?: string | null },
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!appointment.patientPhone) {
      return { success: false, error: "Paciente sem telefone cadastrado" };
    }

    const clinicId = appointment.clinicId || undefined;
    const config = await storage.getWhatsappApiConfig(clinicId);
    if (!config) {
      return { success: false, error: "WhatsApp config não encontrada" };
    }
    if (!config.confirmationIsActive) {
      return { success: false, error: "Disparo de confirmação desativado" };
    }
    if (!config.confirmationTemplateId) {
      return { success: false, error: "Template de confirmação não configurado" };
    }

    const existing = await storage.getSentConfirmationByAppointment(appointment.id);
    if (existing) {
      return { success: false, error: "Confirmação já enviada" };
    }

    if (clinicId) {
      const clinic = await storage.getClinic(clinicId);
      if (!clinic || !clinic.moduleAutoConfirmation) {
        return { success: false, error: "Módulo de confirmação automática desativado" };
      }
      if (clinic.currentMessageCredits <= 0) {
        return { success: false, error: "Créditos de mensagem esgotados" };
      }
    }

    const apiUrl = config.confirmationApiUrl || config.apiUrl;
    let parsedComponents: any[];
    try {
      parsedComponents = JSON.parse(config.confirmationTemplateComponents || '[]');
    } catch {
      parsedComponents = [];
    }

    const [year, month, day] = appointment.date.split("-");
    const formattedDate = `${day}/${month}/${year}`;

    const unidade = config.clinicName || "";
    const endereco = config.clinicAddress || "";

    const bodyParameters = [
      { type: "text", text: appointment.patientName },
      { type: "text", text: formattedDate },
      { type: "text", text: appointment.time },
      { type: "text", text: appointment.doctor },
      { type: "text", text: unidade },
      { type: "text", text: endereco },
    ];

    const buttonComponent = (index: number) => ({
      type: "BUTTON",
      sub_type: "URL",
      index,
      parameters: [{ type: "text", text: `?id=${appointment.id}` }],
    });

    let templateComponents: any[];

    if (parsedComponents.length > 0) {
      templateComponents = parsedComponents.map((comp: any) => {
        if (comp.type === "BODY") {
          return { ...comp, parameters: bodyParameters };
        }
        if (comp.type === "BUTTON") {
          return {
            ...comp,
            sub_type: "URL",
            parameters: [{ type: "text", text: `?id=${appointment.id}` }],
          };
        }
        return comp;
      });

      const hasBody = templateComponents.some((c: any) => c.type === "BODY");
      if (!hasBody) {
        templateComponents.unshift({ type: "BODY", parameters: bodyParameters });
      }
    } else {
      templateComponents = [
        { type: "BODY", parameters: bodyParameters },
      ];
    }

    const result = await sendWhatsAppTemplate(
      apiUrl,
      config.accessToken,
      config.confirmationTemplateId,
      appointment.patientPhone,
      templateComponents
    );

    const messageDescription = `Confirmação de Consulta: ${appointment.patientName} - ${formattedDate} ${appointment.time} - ${appointment.doctor}`;

    await storage.createWhatsappMessage({
      clinicId: clinicId || null,
      notificationId: null,
      waitingListId: null,
      patientName: appointment.patientName,
      phone: appointment.patientPhone,
      message: messageDescription,
      messageType: "confirmation",
      status: result.success ? "sent" : "failed",
      apiResponse: JSON.stringify(result.response || result.error),
      sentAt: result.success ? new Date() : null,
    });

    if (result.success) {
      await storage.createSentConfirmation({
        clinicId: clinicId || null,
        appointmentId: appointment.id,
        patientName: appointment.patientName,
        patientPhone: appointment.patientPhone,
        appointmentDate: appointment.date,
        appointmentTime: appointment.time,
        doctor: appointment.doctor,
        specialty: appointment.specialty || null,
        status: "sent",
      });
    }

    if (result.success && clinicId) {
      const clinic = await storage.getClinic(clinicId);
      if (clinic && clinic.currentMessageCredits > 0) {
        await storage.updateClinic(clinicId, {
          currentMessageCredits: clinic.currentMessageCredits - 1,
        });
      }
    }

    console.log(`[WhatsApp] Confirmation notification ${result.success ? 'sent' : 'failed'} for ${appointment.patientName}`);
    return { success: result.success, error: result.error };
  } catch (error: any) {
    console.error("[WhatsApp] Error sending confirmation notification:", error);
    return { success: false, error: error.message || "Erro ao enviar confirmação" };
  }
}

export async function sendReminderNotification(
  storage: IStorage,
  appointment: { id: string; clinicId?: string | null; patientName: string; patientPhone?: string | null; date: string; time: string; doctor: string; specialty?: string | null },
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!appointment.patientPhone) {
      return { success: false, error: "Paciente sem telefone cadastrado" };
    }

    const clinicId = appointment.clinicId || undefined;
    const config = await storage.getWhatsappApiConfig(clinicId);
    if (!config) {
      return { success: false, error: "WhatsApp config não encontrada" };
    }
    if (!config.reminderIsActive) {
      return { success: false, error: "Disparo de lembrete desativado" };
    }
    if (!config.reminderTemplateId) {
      return { success: false, error: "Template de lembrete não configurado" };
    }

    const dedupKey = `whatsapp-reminder-${config.id}`;
    const existing = await storage.getSentReminderByAppointmentAndReminder(appointment.id, dedupKey);
    if (existing) {
      return { success: false, error: "Lembrete já enviado" };
    }

    if (clinicId) {
      const clinic = await storage.getClinic(clinicId);
      if (!clinic || !clinic.moduleAutoConfirmation) {
        return { success: false, error: "Módulo de confirmação automática desativado" };
      }
      if (clinic.currentMessageCredits <= 0) {
        return { success: false, error: "Créditos de mensagem esgotados" };
      }
    }

    const apiUrl = config.reminderApiUrl || config.apiUrl;
    let parsedComponents: any[];
    try {
      parsedComponents = JSON.parse(config.reminderTemplateComponents || '[]');
    } catch {
      parsedComponents = [];
    }

    const [year, month, day] = appointment.date.split("-");
    const formattedDate = `${day}/${month}/${year}`;

    const unidade = config.clinicName || "";
    const endereco = config.clinicAddress || "";

    const bodyParameters = [
      { type: "text", text: appointment.patientName },
      { type: "text", text: formattedDate },
      { type: "text", text: appointment.time },
      { type: "text", text: appointment.doctor },
      { type: "text", text: unidade },
      { type: "text", text: endereco },
    ];

    let templateComponents: any[];

    if (parsedComponents.length > 0) {
      templateComponents = parsedComponents
        .filter((comp: any) => comp.type !== "BUTTON")
        .map((comp: any) => {
          if (comp.type === "BODY") {
            return { ...comp, parameters: bodyParameters };
          }
          return comp;
        });

      const hasBody = templateComponents.some((c: any) => c.type === "BODY");
      if (!hasBody) {
        templateComponents.unshift({ type: "BODY", parameters: bodyParameters });
      }
    } else {
      templateComponents = [
        { type: "BODY", parameters: bodyParameters },
      ];
    }

    const result = await sendWhatsAppTemplate(
      apiUrl,
      config.accessToken,
      config.reminderTemplateId,
      appointment.patientPhone,
      templateComponents
    );

    const messageDescription = `Lembrete de Consulta: ${appointment.patientName} - ${formattedDate} ${appointment.time} - ${appointment.doctor}`;

    await storage.createWhatsappMessage({
      clinicId: clinicId || null,
      notificationId: null,
      waitingListId: null,
      patientName: appointment.patientName,
      phone: appointment.patientPhone,
      message: messageDescription,
      messageType: "reminder",
      status: result.success ? "sent" : "failed",
      apiResponse: JSON.stringify(result.response || result.error),
      sentAt: result.success ? new Date() : null,
    });

    if (result.success) {
      await storage.createSentReminder({
        clinicId: clinicId || null,
        appointmentId: appointment.id,
        reminderId: dedupKey,
        patientName: appointment.patientName,
        patientPhone: appointment.patientPhone,
        appointmentDate: appointment.date,
        appointmentTime: appointment.time,
        doctor: appointment.doctor,
        specialty: appointment.specialty || null,
        status: "sent",
      });
    }

    if (result.success && clinicId) {
      const clinic = await storage.getClinic(clinicId);
      if (clinic && clinic.currentMessageCredits > 0) {
        await storage.updateClinic(clinicId, {
          currentMessageCredits: clinic.currentMessageCredits - 1,
        });
      }
    }

    console.log(`[WhatsApp] Reminder notification ${result.success ? 'sent' : 'failed'} for ${appointment.patientName}`);
    return { success: result.success, error: result.error };
  } catch (error: any) {
    console.error("[WhatsApp] Error sending reminder notification:", error);
    return { success: false, error: error.message || "Erro ao enviar lembrete" };
  }
}

export async function processAppointmentReminder(
  storage: IStorage,
  appointment: { id: string; clinicId: string | null; patientName: string; patientPhone: string | null; date: string; time: string; doctor: string; specialty: string | null },
  reminderId: string,
  clinicId: string | undefined
): Promise<{ success: boolean; sentReminderId?: string; error?: string }> {
  try {
    if (!appointment.patientPhone) {
      return { success: false, error: "Paciente sem telefone cadastrado" };
    }

    const config = await storage.getWhatsappApiConfig(clinicId);
    if (!config || !config.isActive) {
      return { success: false, error: "WhatsApp config not active" };
    }

    if (!config.reminderTemplateId) {
      return { success: false, error: "Template de lembrete não configurado" };
    }

    const existing = await storage.getSentReminderByAppointmentAndReminder(appointment.id, reminderId);
    if (existing) {
      return { success: false, error: "Lembrete já enviado" };
    }

    if (clinicId) {
      const clinic = await storage.getClinic(clinicId);
      if (!clinic || !clinic.moduleAutoConfirmation) {
        return { success: false, error: "Módulo de confirmação automática desativado" };
      }
      if (clinic.currentMessageCredits <= 0) {
        return { success: false, error: "Créditos de mensagem esgotados" };
      }
    }

    const [year, month, day] = appointment.date.split("-");
    const formattedDate = `${day}/${month}/${year}`;

    const parameterValues = [
      appointment.patientName,
      formattedDate,
      appointment.time,
      appointment.doctor,
      config.clinicName || "",
      config.clinicAddress || "",
    ];

    const templateComponents: Array<{ type: string; sub_type?: string; index?: number; parameters: Array<{ type: string; text?: string; payload?: string }> }> = [
      {
        type: "BODY",
        parameters: parameterValues.map(text => ({ type: "text", text })),
      },
      {
        type: "BUTTON",
        sub_type: "URL",
        index: 0,
        parameters: [{ type: "text", text: `?id=${appointment.id}` }],
      },
    ];

    const result = await sendWhatsAppTemplate(
      config.apiUrl,
      config.accessToken,
      config.reminderTemplateId,
      appointment.patientPhone,
      templateComponents
    );

    const sentReminder = await storage.createSentReminder({
      clinicId: clinicId || null,
      appointmentId: appointment.id,
      reminderId,
      patientName: appointment.patientName,
      patientPhone: appointment.patientPhone,
      appointmentDate: appointment.date,
      appointmentTime: appointment.time,
      doctor: appointment.doctor,
      specialty: appointment.specialty || null,
      status: result.success ? "sent" : "failed",
    });

    if (result.success && clinicId) {
      const clinic = await storage.getClinic(clinicId);
      if (clinic && clinic.currentMessageCredits > 0) {
        await storage.updateClinic(clinicId, {
          currentMessageCredits: clinic.currentMessageCredits - 1,
        });
      }
    }

    return { success: result.success, sentReminderId: sentReminder.id, error: result.error };
  } catch (error: any) {
    console.error("Error processing appointment reminder:", error);
    return { success: false, error: error.message || "Erro ao enviar lembrete" };
  }
}

// Sends a "we're calling you now" notification when an appointment moves to 'calling' status.
// Uses free-form text (24h conversation window assumed open from earlier reminder/confirmation).
// - presencial: asks the patient to head to the clinic reception
// - telemedicina: includes the video call link
//
// Idempotency: protected by a distributed lock per appointment + a recent-message check
// to prevent duplicate sends from concurrent PATCH requests.
export async function sendCallingNotification(
  storage: IStorage,
  appointment: {
    id: string;
    clinicId?: string | null;
    patientName: string;
    patientPhone?: string | null;
    date: string;
    time: string;
    doctor: string;
    attendanceType?: string | null;
    telemedicineRoomId?: string | null;
  },
): Promise<{ success: boolean; error?: string; skipped?: boolean }> {
  const { withLock } = await import("./utils/distributed-lock");

  try {
    if (!appointment.patientPhone) {
      return { success: false, error: "Paciente sem telefone cadastrado" };
    }

    return await withLock(`calling:notify:${appointment.id}`, 30, async () => {
      // Re-fetch to ensure status is still 'calling' under the lock
      const fresh = await storage.getAppointment(appointment.id, appointment.clinicId || undefined);
      if (!fresh || fresh.status !== 'calling') {
        return { success: false, skipped: true, error: "Status mudou antes do envio" };
      }

      // Dedupe: if a calling_* message was already created for this phone in the last 10 min, skip.
      const clinicId = appointment.clinicId || undefined;
      try {
        const recent = await storage.getWhatsappMessages(clinicId, 50, 0);
        if (recent && Array.isArray(recent)) {
          const tenMinAgo = Date.now() - 10 * 60 * 1000;
          const dup = recent.find((m: any) =>
            m.phone === appointment.patientPhone &&
            typeof m.messageType === 'string' &&
            m.messageType.startsWith('calling_') &&
            m.createdAt && new Date(m.createdAt).getTime() >= tenMinAgo
          );
          if (dup) {
            return { success: true, skipped: true, error: "Mensagem já enviada recentemente" };
          }
        }
      } catch { /* tabela/método ausente: prossegue — lock já cobre o caso comum */ }

      const config = await storage.getWhatsappApiConfig(clinicId);
      if (!config) {
        return { success: false, error: "WhatsApp config não encontrada" };
      }

      if (clinicId) {
        const clinic = await storage.getClinic(clinicId);
        if (!clinic || !clinic.moduleAutoConfirmation) {
          return { success: false, error: "Módulo de notificações desativado" };
        }
        if (clinic.currentMessageCredits <= 0) {
          return { success: false, error: "Créditos de mensagem esgotados" };
        }
      }

      const isTelemedicina = (appointment.attendanceType || 'presencial') === 'telemedicina';
      const firstName = (appointment.patientName || '').split(' ')[0] || appointment.patientName || '';
      const clinicName = config.clinicName || 'a clínica';

      let messageText: string;
      let messageType: string;
      let messageDescription: string;

      if (isTelemedicina) {
        if (!appointment.telemedicineRoomId) {
          return { success: false, error: "Sala de telemedicina não configurada" };
        }
        // Security: never trust request headers for the public URL — derive from trusted
        // sources only (PUBLIC_APP_URL env, or REPLIT_DOMAINS managed by the platform)
        // to avoid host-header injection sending phishing links via WhatsApp.
        const fromEnv = (process.env.PUBLIC_APP_URL || '').trim();
        const fromReplit = (process.env.REPLIT_DOMAINS || '').split(',')[0].trim();
        const rawBase = fromEnv || (fromReplit ? `https://${fromReplit}` : '');
        const base = rawBase.replace(/\/$/, '');
        if (!base) {
          return { success: false, error: "Domínio público não configurado (PUBLIC_APP_URL/REPLIT_DOMAINS)" };
        }
        const videoUrl = `${base}/videochamada/${encodeURIComponent(appointment.telemedicineRoomId)}`;
        messageText =
          `Olá, ${firstName}! Sua teleconsulta com ${appointment.doctor} já vai começar.\n\n` +
          `Acesse o link para entrar na sala de vídeo:\n${videoUrl}\n\n` +
          `${clinicName}`;
        messageType = 'calling_telemedicina';
        messageDescription = `Chamada (Telemedicina): ${appointment.patientName} - ${appointment.doctor}`;
      } else {
        messageText =
          `Olá, ${firstName}! Sua consulta com ${appointment.doctor} está pronta para começar.\n\n` +
          `Por favor, dirija-se à recepção de ${clinicName}.`;
        messageType = 'calling_presencial';
        messageDescription = `Chamada (Presencial): ${appointment.patientName} - ${appointment.doctor}`;
      }

      const apiUrl = config.apiUrl;
      const result = await sendWhatsAppText(apiUrl, config.accessToken, appointment.patientPhone!, messageText);

      await storage.createWhatsappMessage({
        clinicId: clinicId || null,
        notificationId: null,
        waitingListId: null,
        patientName: appointment.patientName,
        phone: appointment.patientPhone!,
        message: messageDescription,
        messageType,
        status: result.success ? 'sent' : 'failed',
        apiResponse: JSON.stringify(result.error || 'ok'),
        sentAt: result.success ? new Date() : null,
      });

      if (result.success && clinicId) {
        const clinic = await storage.getClinic(clinicId);
        if (clinic && clinic.currentMessageCredits > 0) {
          await storage.updateClinic(clinicId, {
            currentMessageCredits: clinic.currentMessageCredits - 1,
          });
        }
      }

      console.log(`[WhatsApp] Calling notification ${result.success ? 'sent' : 'failed'} for ${appointment.patientName} (${messageType})`);
      return { success: result.success, error: result.error };
    });
  } catch (error: any) {
    console.error('[WhatsApp] Error sending calling notification:', error);
    return { success: false, error: error.message || 'Erro ao enviar notificação' };
  }
}

// Sends a "did you arrive?" message asking the patient to confirm in-person check-in by clicking a link.
// The link is HMAC-protected and updates the appointment status to 'checkin' when opened.
// Triggered by a cron when the appointment time arrives. Presencial only.
export async function sendCheckinRequestNotification(
  storage: IStorage,
  appointment: {
    id: string;
    clinicId?: string | null;
    patientName: string;
    patientPhone?: string | null;
    date: string;
    time: string;
    doctor: string;
  },
): Promise<{ success: boolean; error?: string; skipped?: boolean }> {
  const { withLock } = await import("./utils/distributed-lock");
  const { generateCheckinToken } = await import("./middleware/checkin-token");

  try {
    if (!appointment.patientPhone) {
      return { success: false, error: "Paciente sem telefone cadastrado" };
    }

    return await withLock(`checkin:notify:${appointment.id}`, 30, async () => {
      const fresh = await storage.getAppointment(appointment.id, appointment.clinicId || undefined);
      if (!fresh) return { success: false, skipped: true, error: "Agendamento não encontrado" };
      if (!['scheduled', 'confirmed'].includes(fresh.status || '')) {
        return { success: false, skipped: true, error: `Status ${fresh.status} não elegível` };
      }

      const clinicId = appointment.clinicId || undefined;

      // Dedupe: if a checkin_request was already created for this phone today, skip.
      try {
        const recent = await storage.getWhatsappMessages(clinicId, 100, 0);
        if (Array.isArray(recent)) {
          const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
          const dup = recent.find((m: any) =>
            m.phone === appointment.patientPhone &&
            m.messageType === 'checkin_request' &&
            m.createdAt && new Date(m.createdAt).getTime() >= oneDayAgo
          );
          if (dup) return { success: true, skipped: true, error: "Mensagem já enviada" };
        }
      } catch { /* segue */ }

      const config = await storage.getWhatsappApiConfig(clinicId);
      if (!config) return { success: false, error: "WhatsApp config não encontrada" };

      if (clinicId) {
        const clinic = await storage.getClinic(clinicId);
        if (!clinic || !clinic.moduleAutoConfirmation) {
          return { success: false, error: "Módulo de notificações desativado" };
        }
        if (clinic.currentMessageCredits <= 0) {
          return { success: false, error: "Créditos de mensagem esgotados" };
        }
      }

      const fromEnv = (process.env.PUBLIC_APP_URL || '').trim();
      const fromReplit = (process.env.REPLIT_DOMAINS || '').split(',')[0].trim();
      const rawBase = fromEnv || (fromReplit ? `https://${fromReplit}` : '');
      const base = rawBase.replace(/\/$/, '');
      if (!base) return { success: false, error: "Domínio público não configurado" };

      const token = generateCheckinToken(appointment.id);
      const url = `${base}/api/public/checkin/${appointment.id}?t=${token}`;

      const firstName = (appointment.patientName || '').split(' ')[0] || appointment.patientName || '';
      const clinicName = config.clinicName || 'a clínica';
      const messageText =
        `Olá, ${firstName}! Você já chegou para sua consulta com ${appointment.doctor} às ${appointment.time}?\n\n` +
        `Se já estiver em ${clinicName}, confirme sua chegada clicando no link:\n${url}\n\n` +
        `Assim avisamos a equipe que você está aqui.`;

      const result = await sendWhatsAppText(config.apiUrl, config.accessToken, appointment.patientPhone!, messageText);

      await storage.createWhatsappMessage({
        clinicId: clinicId || null,
        notificationId: null,
        waitingListId: null,
        patientName: appointment.patientName,
        phone: appointment.patientPhone!,
        message: `Confirmação de chegada: ${appointment.patientName} - ${appointment.doctor} ${appointment.time}`,
        messageType: 'checkin_request',
        status: result.success ? 'sent' : 'failed',
        apiResponse: JSON.stringify(result.error || 'ok'),
        sentAt: result.success ? new Date() : null,
      });

      if (result.success && clinicId) {
        const clinic = await storage.getClinic(clinicId);
        if (clinic && clinic.currentMessageCredits > 0) {
          await storage.updateClinic(clinicId, {
            currentMessageCredits: clinic.currentMessageCredits - 1,
          });
        }
      }

      console.log(`[WhatsApp] Checkin request ${result.success ? 'sent' : 'failed'} for ${appointment.patientName}`);
      return { success: result.success, error: result.error };
    });
  } catch (error: any) {
    console.error('[WhatsApp] Error sending checkin request:', error);
    return { success: false, error: error.message || 'Erro ao enviar notificação' };
  }
}

// Sends the telemedicine video link automatically (cron-driven, no admin click required).
// Mirrors sendCheckinRequestNotification but for attendanceType='telemedicina'.
// Dedupe: messageType='telemedicine_link' on the same phone within last 24h.
export async function sendTelemedicineLinkNotification(
  storage: IStorage,
  appointment: {
    id: string;
    clinicId?: string | null;
    patientName: string;
    patientPhone?: string | null;
    date: string;
    time: string;
    doctor: string;
    telemedicineRoomId?: string | null;
  },
): Promise<{ success: boolean; error?: string; skipped?: boolean }> {
  const { withLock } = await import("./utils/distributed-lock");

  try {
    if (!appointment.patientPhone) {
      return { success: false, error: "Paciente sem telefone cadastrado" };
    }

    return await withLock(`telelink:notify:${appointment.id}`, 30, async () => {
      const fresh = await storage.getAppointment(appointment.id, appointment.clinicId || undefined);
      if (!fresh) return { success: false, skipped: true, error: "Agendamento não encontrado" };
      if (!['scheduled', 'confirmed'].includes(fresh.status || '')) {
        return { success: false, skipped: true, error: `Status ${fresh.status} não elegível` };
      }

      const clinicId = appointment.clinicId || undefined;

      // Ensure roomId exists; create one if missing.
      let roomId = appointment.telemedicineRoomId || (fresh as any).telemedicineRoomId || null;
      if (!roomId) {
        roomId = `vissmed-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
        await storage.updateAppointment(appointment.id, { telemedicineRoomId: roomId } as any);
      }

      // Dedupe: skip if a telemedicine_link was sent to this phone in the last 24h.
      try {
        const recent = await storage.getWhatsappMessages(clinicId, 100, 0);
        if (Array.isArray(recent)) {
          const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
          const dup = recent.find((m: any) =>
            m.phone === appointment.patientPhone &&
            m.messageType === 'telemedicine_link' &&
            m.createdAt && new Date(m.createdAt).getTime() >= oneDayAgo
          );
          if (dup) return { success: true, skipped: true, error: "Mensagem já enviada" };
        }
      } catch { /* segue */ }

      const config = await storage.getWhatsappApiConfig(clinicId);
      if (!config) return { success: false, error: "WhatsApp config não encontrada" };

      if (clinicId) {
        const clinic = await storage.getClinic(clinicId);
        if (!clinic || !clinic.moduleAutoConfirmation) {
          return { success: false, error: "Módulo de notificações desativado" };
        }
        if (clinic.currentMessageCredits <= 0) {
          return { success: false, error: "Créditos de mensagem esgotados" };
        }
      }

      const fromEnv = (process.env.PUBLIC_APP_URL || '').trim();
      const fromReplit = (process.env.REPLIT_DOMAINS || '').split(',')[0].trim();
      const rawBase = fromEnv || (fromReplit ? `https://${fromReplit}` : '');
      const base = rawBase.replace(/\/$/, '');
      if (!base) return { success: false, error: "Domínio público não configurado" };

      const videoUrl = `${base}/videochamada/${encodeURIComponent(roomId)}`;
      const firstName = (appointment.patientName || '').split(' ')[0] || appointment.patientName || '';
      const clinicName = config.clinicName || 'a clínica';
      const messageText =
        `Olá, ${firstName}! Sua teleconsulta com ${appointment.doctor} às ${appointment.time} está prestes a começar.\n\n` +
        `Acesse o link para entrar na sala de vídeo:\n${videoUrl}\n\n` +
        `${clinicName}`;

      const result = await sendWhatsAppText(config.apiUrl, config.accessToken, appointment.patientPhone!, messageText);

      await storage.createWhatsappMessage({
        clinicId: clinicId || null,
        notificationId: null,
        waitingListId: null,
        patientName: appointment.patientName,
        phone: appointment.patientPhone!,
        message: `Link de telemedicina: ${appointment.patientName} - ${appointment.doctor} ${appointment.time}`,
        messageType: 'telemedicine_link',
        status: result.success ? 'sent' : 'failed',
        apiResponse: JSON.stringify(result.error || 'ok'),
        sentAt: result.success ? new Date() : null,
      });

      if (result.success && clinicId) {
        const clinic = await storage.getClinic(clinicId);
        if (clinic && clinic.currentMessageCredits > 0) {
          await storage.updateClinic(clinicId, {
            currentMessageCredits: clinic.currentMessageCredits - 1,
          });
        }
      }

      console.log(`[WhatsApp] Telemedicine link ${result.success ? 'sent' : 'failed'} for ${appointment.patientName}`);
      return { success: result.success, error: result.error };
    });
  } catch (error: any) {
    console.error('[WhatsApp] Error sending telemedicine link:', error);
    return { success: false, error: error.message || 'Erro ao enviar notificação' };
  }
}

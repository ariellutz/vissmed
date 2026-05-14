import type { IStorage } from "./storage";
import type { WaitlistNotification } from "@shared/schema";
import { isWhatsappEnabled } from "./feature-flags";
import { pool } from "./db/pool";
import type { PoolClient } from "pg";
import { signActionToken } from "./utils/action-token";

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
          clinicId: clinicId!,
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
        parameters: [{ type: "text", text: `?id=${notification.id}&t=${signActionToken("wl", notification.id)}` }],
      },
      {
        type: "BUTTON",
        sub_type: "url",
        index: 1,
        parameters: [{ type: "text", text: `?id=${notification.id}&t=${signActionToken("wl", notification.id)}` }],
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
      clinicId: clinicId!,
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
    // Fallback: se a aba "Novo Agendamento" não estiver configurada, usar a config principal (Fila de Espera)
    const effectiveIsActive = config.newAppointmentIsActive || config.isActive;
    const effectiveTemplateId = config.newAppointmentTemplateId || config.templateId;
    const effectiveApiUrl = config.newAppointmentApiUrl || config.apiUrl;
    const effectiveComponentsJson = config.newAppointmentTemplateComponents && config.newAppointmentTemplateComponents !== '[]'
      ? config.newAppointmentTemplateComponents
      : (config.templateComponents || '[]');
    if (!effectiveIsActive) {
      return { success: false, error: "Disparo de novo agendamento desativado" };
    }
    if (!effectiveTemplateId) {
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

    const apiUrl = effectiveApiUrl;
    let templateComponents: any[];
    try {
      templateComponents = JSON.parse(effectiveComponentsJson);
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

    // Garante BUTTONs URL (template registrado no Meta exige parâmetros dinâmicos para cada botão).
    // O template padrão da Fila de Espera tem 2 botões (confirmar/cancelar).
    const hasButton = templateComponents.some((c: any) => c.type === "BUTTON");
    if (!hasButton) {
      const buttonParam = { type: "text", text: `?id=${appointment.id}&t=${signActionToken("ap", appointment.id)}` };
      templateComponents.push(
        { type: "BUTTON", sub_type: "url", index: 0, parameters: [buttonParam] },
        { type: "BUTTON", sub_type: "url", index: 1, parameters: [buttonParam] },
      );
    }

    const result = await sendWhatsAppTemplate(
      apiUrl,
      config.accessToken,
      effectiveTemplateId,
      appointment.patientPhone,
      templateComponents
    );

    const messageDescription = `Novo Agendamento: ${appointment.patientName} - ${formattedDate} ${appointment.time} - ${appointment.doctor}`;

    await storage.createWhatsappMessage({
      clinicId: clinicId!,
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
    // Fallback: se a aba "Confirmação" não estiver configurada, usar a config principal (Fila de Espera)
    const effectiveIsActive = config.confirmationIsActive || config.isActive;
    const effectiveTemplateId = config.confirmationTemplateId || config.templateId;
    const effectiveApiUrl = config.confirmationApiUrl || config.apiUrl;
    const effectiveComponentsJson = config.confirmationTemplateComponents && config.confirmationTemplateComponents !== '[]'
      ? config.confirmationTemplateComponents
      : (config.templateComponents || '[]');
    if (!effectiveIsActive) {
      return { success: false, error: "Disparo de confirmação desativado" };
    }
    if (!effectiveTemplateId) {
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

    const apiUrl = effectiveApiUrl;
    let parsedComponents: any[];
    try {
      parsedComponents = JSON.parse(effectiveComponentsJson);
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
      parameters: [{ type: "text", text: `?id=${appointment.id}&t=${signActionToken("ap", appointment.id)}` }],
    });

    // Detecta se o template usa placeholders {nome}{data}... (estilo Fila de Espera).
    // Se sim, substitui tokens preservando a ordem/qtd de params do template.
    // Senão, sobrescreve com o array fixo de 6 params (formato dedicado de Confirmação).
    const hasPlaceholders = parsedComponents.some((comp: any) =>
      comp.type === "BODY" && Array.isArray(comp.parameters) &&
      comp.parameters.some((p: any) => typeof p?.text === "string" && /\{(nome|data|hora|medico|especialidade|unidade|endereco)\}/i.test(p.text))
    );

    let templateComponents: any[];

    if (parsedComponents.length > 0 && hasPlaceholders) {
      templateComponents = parsedComponents.map((comp: any) => {
        if (comp.type === "BODY" && Array.isArray(comp.parameters)) {
          return {
            ...comp,
            parameters: comp.parameters.map((param: any) => {
              if (param?.type === "text" && typeof param.text === "string") {
                let text = param.text;
                text = text.replace(/\{nome\}/gi, appointment.patientName);
                text = text.replace(/\{data\}/gi, formattedDate);
                text = text.replace(/\{hora\}/gi, appointment.time);
                text = text.replace(/\{medico\}/gi, appointment.doctor);
                text = text.replace(/\{especialidade\}/gi, appointment.specialty || "");
                text = text.replace(/\{unidade\}/gi, unidade);
                text = text.replace(/\{endereco\}/gi, endereco);
                return { ...param, text };
              }
              return param;
            }),
          };
        }
        return comp;
      });
    } else if (parsedComponents.length > 0) {
      templateComponents = parsedComponents.map((comp: any) => {
        if (comp.type === "BODY") {
          return { ...comp, parameters: bodyParameters };
        }
        if (comp.type === "BUTTON") {
          return {
            ...comp,
            sub_type: "URL",
            parameters: [{ type: "text", text: `?id=${appointment.id}&t=${signActionToken("ap", appointment.id)}` }],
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
      effectiveTemplateId,
      appointment.patientPhone,
      templateComponents
    );

    const messageDescription = `Confirmação de Consulta: ${appointment.patientName} - ${formattedDate} ${appointment.time} - ${appointment.doctor}`;

    await storage.createWhatsappMessage({
      clinicId: clinicId!,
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
        clinicId: clinicId!,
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
    // Fallback: se a aba "Lembrete" não estiver configurada, usar a config principal (Fila de Espera)
    const effectiveIsActive = config.reminderIsActive || config.isActive;
    const effectiveTemplateId = config.reminderTemplateId || config.templateId;
    const effectiveApiUrl = config.reminderApiUrl || config.apiUrl;
    const effectiveComponentsJson = config.reminderTemplateComponents && config.reminderTemplateComponents !== '[]'
      ? config.reminderTemplateComponents
      : (config.templateComponents || '[]');
    if (!effectiveIsActive) {
      return { success: false, error: "Disparo de lembrete desativado" };
    }
    if (!effectiveTemplateId) {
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

    const apiUrl = effectiveApiUrl;
    let parsedComponents: any[];
    try {
      parsedComponents = JSON.parse(effectiveComponentsJson);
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

    // Detecta placeholders estilo Fila de Espera para reutilizar o template via substituição.
    const hasPlaceholders = parsedComponents.some((comp: any) =>
      comp.type === "BODY" && Array.isArray(comp.parameters) &&
      comp.parameters.some((p: any) => typeof p?.text === "string" && /\{(nome|data|hora|medico|especialidade|unidade|endereco)\}/i.test(p.text))
    );

    let templateComponents: any[];

    if (parsedComponents.length > 0 && hasPlaceholders) {
      templateComponents = parsedComponents
        .filter((comp: any) => comp.type !== "BUTTON")
        .map((comp: any) => {
          if (comp.type === "BODY" && Array.isArray(comp.parameters)) {
            return {
              ...comp,
              parameters: comp.parameters.map((param: any) => {
                if (param?.type === "text" && typeof param.text === "string") {
                  let text = param.text;
                  text = text.replace(/\{nome\}/gi, appointment.patientName);
                  text = text.replace(/\{data\}/gi, formattedDate);
                  text = text.replace(/\{hora\}/gi, appointment.time);
                  text = text.replace(/\{medico\}/gi, appointment.doctor);
                  text = text.replace(/\{especialidade\}/gi, appointment.specialty || "");
                  text = text.replace(/\{unidade\}/gi, unidade);
                  text = text.replace(/\{endereco\}/gi, endereco);
                  return { ...param, text };
                }
                return param;
              }),
            };
          }
          return comp;
        });
    } else if (parsedComponents.length > 0) {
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
      effectiveTemplateId,
      appointment.patientPhone,
      templateComponents
    );

    const messageDescription = `Lembrete de Consulta: ${appointment.patientName} - ${formattedDate} ${appointment.time} - ${appointment.doctor}`;

    await storage.createWhatsappMessage({
      clinicId: clinicId!,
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
        clinicId: clinicId!,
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
        parameters: [{ type: "text", text: `?id=${appointment.id}&t=${signActionToken("ap", appointment.id)}` }],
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
      clinicId: clinicId!,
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
        clinicId: clinicId!,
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


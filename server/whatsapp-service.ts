import type { IStorage } from "./storage";
import type { WaitlistNotification } from "@shared/schema";

export async function sendWhatsAppMessage(
  apiUrl: string,
  apiKey: string,
  instanceName: string,
  phone: string,
  message: string,
  scheduleData?: Record<string, any>
): Promise<{ success: boolean; response?: any; error?: string }> {
  try {
    const body: Record<string, any> = { number: phone, text: message };
    if (scheduleData) {
      body.scheduleData = scheduleData;
    }

    const res = await fetch(`${apiUrl}/message/sendText/${instanceName}`, {
      method: "POST",
      headers: {
        "apikey": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = await res.json();

    if (res.ok) {
      return { success: true, response: data };
    }

    return { success: false, error: data?.message || `HTTP ${res.status}`, response: data };
  } catch (error: any) {
    return { success: false, error: error.message || "Erro ao enviar mensagem" };
  }
}

export async function testWhatsAppConnection(
  apiUrl: string,
  apiKey: string,
  instanceName: string
): Promise<{ connected: boolean; state?: string; error?: string }> {
  try {
    const res = await fetch(`${apiUrl}/instance/connectionState/${instanceName}`, {
      method: "GET",
      headers: {
        "apikey": apiKey,
      },
    });

    const data = await res.json();

    if (res.ok) {
      const state = data?.instance?.state || data?.state || "unknown";
      return { connected: state === "open", state };
    }

    return { connected: false, error: data?.message || `HTTP ${res.status}` };
  } catch (error: any) {
    return { connected: false, error: error.message || "Erro ao testar conexão" };
  }
}

export async function processWaitlistNotification(
  storage: IStorage,
  notification: WaitlistNotification,
  clinicId: string | undefined
): Promise<{ success: boolean; error?: string }> {
  try {
    const config = await storage.getWhatsappApiConfig(clinicId);

    if (!config || !config.isActive || !config.autoSendOnAvailability) {
      return { success: false, error: "WhatsApp config not active or auto-send disabled" };
    }

    const [year, month, day] = notification.availableDate.split("-");
    const formattedDate = `${day}/${month}/${year}`;

    const scheduleData = {
      patientName: notification.patientName,
      doctorName: notification.doctorName,
      specialty: notification.specialty || "",
      date: formattedDate,
      time: notification.availableTime,
      originalDate: notification.availableDate,
      contactPhone: notification.contactPhone,
      waitingListId: notification.waitingListId,
      notificationId: notification.id,
    };

    const message = `Olá ${notification.patientName}, um horário ficou disponível: ${formattedDate} às ${notification.availableTime} com ${notification.doctorName} (${notification.specialty || ""}). Responda ${config.confirmationKeyword} para confirmar ou ${config.rejectionKeyword} para recusar.`;

    if (clinicId) {
      const clinic = await storage.getClinic(clinicId);
      if (!clinic || clinic.currentMessageCredits <= 0) {
        await storage.createWhatsappMessage({
          clinicId: clinicId || null,
          notificationId: notification.id,
          waitingListId: notification.waitingListId,
          patientName: notification.patientName,
          phone: notification.contactPhone,
          message,
          status: "failed",
          apiResponse: "Créditos de mensagem esgotados",
          sentAt: null,
        });
        return { success: false, error: "Créditos de mensagem esgotados" };
      }
    }

    const result = await sendWhatsAppMessage(
      config.apiUrl,
      config.apiKey,
      config.instanceName || "",
      notification.contactPhone,
      message,
      scheduleData
    );

    await storage.createWhatsappMessage({
      clinicId: clinicId || null,
      notificationId: notification.id,
      waitingListId: notification.waitingListId,
      patientName: notification.patientName,
      phone: notification.contactPhone,
      message,
      status: result.success ? "sent" : "failed",
      apiResponse: JSON.stringify(result.response || result.error),
      sentAt: result.success ? new Date() : null,
    });

    if (result.success) {
      await storage.updateNotification(notification.id, { status: "contacted" } as any);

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
  }
}

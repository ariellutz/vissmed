import type { IStorage } from "./storage";
import type { WaitlistNotification } from "@shared/schema";

export async function sendWhatsAppTemplate(
  accessToken: string,
  templateId: string,
  phone: string,
  templateComponents: Array<{ type: string; parameters: Array<{ type: string; text: string }> }>
): Promise<{ success: boolean; response?: any; error?: string }> {
  try {
    const res = await fetch("https://api.vissmed.com/core/v2/api/chats/send-template", {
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
        number: phone,
        templateComponents,
      }),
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

    if (clinicId) {
      const clinic = await storage.getClinic(clinicId);
      if (!clinic || clinic.currentMessageCredits <= 0) {
        await storage.createWhatsappMessage({
          clinicId: clinicId || null,
          notificationId: notification.id,
          waitingListId: notification.waitingListId,
          patientName: notification.patientName,
          phone: notification.contactPhone,
          message: "Template enviado",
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

    const templateComponents = [
      {
        type: "BODY",
        parameters: parameterValues.map(text => ({ type: "text", text })),
      }
    ];

    const messageDescription = `Template para ${notification.patientName}: ${formattedDate} ${notification.availableTime} - ${notification.doctorName} (${notification.specialty || ""})`;

    const result = await sendWhatsAppTemplate(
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

import type { IStorage } from "./storage";
import type { WaitlistNotification } from "@shared/schema";

function formatPhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("55")) {
    return digits;
  }
  return `55${digits}`;
}

export async function sendWhatsAppTemplate(
  apiUrl: string,
  accessToken: string,
  templateId: string,
  phone: string,
  templateComponents: Array<{ type: string; sub_type?: string; index?: number; parameters: Array<{ type: string; text?: string; payload?: string }> }>
): Promise<{ success: boolean; response?: any; error?: string }> {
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

    const appBaseUrl = process.env.REPLIT_DEV_DOMAIN
      ? `https://${process.env.REPLIT_DEV_DOMAIN}`
      : (process.env.APP_URL || "https://vissmed.replit.app");

    const confirmUrl = `${appBaseUrl}/confirmar-agenda?id=${notification.id}`;
    const cancelUrl = `${appBaseUrl}/cancelar-agenda?id=${notification.id}`;

    const templateComponents: Array<{ type: string; sub_type?: string; index?: number; parameters: Array<{ type: string; text?: string; payload?: string }> }> = [
      {
        type: "BODY",
        parameters: parameterValues.map(text => ({ type: "text", text })),
      },
      {
        type: "BUTTON",
        sub_type: "url",
        index: 0,
        parameters: [{ type: "text", text: confirmUrl }],
      },
      {
        type: "BUTTON",
        sub_type: "url",
        index: 1,
        parameters: [{ type: "text", text: cancelUrl }],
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
  }
}

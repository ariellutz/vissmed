import type { Express } from "express";
import { storage } from "../storage";
import { sendWhatsAppTemplate } from "../whatsapp-service";
import { z } from "zod";
import fs from "fs";
import { requireAdmin } from "./shared";

export function registerWhatsappRoutes(app: Express) {
  app.get("/api/whatsapp/config", requireAdmin, async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      let config = await storage.getWhatsappApiConfig(clinicId);
      if (!config && req.session.user?.role === 'master') {
        config = await storage.getFirstWhatsappApiConfig();
      }
      if (config) {
        const maskedConfig = {
          ...config,
          accessToken: config.accessToken ? '••••••' + config.accessToken.slice(-4) : ''
        };
        return res.json(maskedConfig);
      }
      res.json(null);
    } catch (error) {
      console.error("Error fetching WhatsApp config:", error);
      res.status(500).json({ error: "Erro ao buscar configuração" });
    }
  });

  // PUT /api/whatsapp/config - Save/Update WhatsApp API config
  app.put("/api/whatsapp/config", requireAdmin, async (req, res) => {
    const debugLog = (msg: string, data?: any) => {
      const ts = new Date().toISOString();
      const line = `${ts} [PUT /api/whatsapp/config] ${msg}${data !== undefined ? ' ' + JSON.stringify(data, null, 2) : ''}\n`;
      try { fs.appendFileSync('/tmp/whatsapp-debug.log', line); } catch {}
    };
    try {
      const clinicId = req.session.user?.clinicId;
      let effectiveClinicId = clinicId;
      debugLog('Session user', { role: req.session.user?.role, clinicId, effectiveClinicId });
      if (!effectiveClinicId && req.session.user?.role === 'master') {
        const existingConfig = await storage.getFirstWhatsappApiConfig();
        if (existingConfig) {
          effectiveClinicId = existingConfig.clinicId || undefined;
        }
      }
      const { 
        apiUrl, accessToken, templateId, templateComponents, isActive, autoSendOnAvailability,
        reminderTemplateId, reminderApiUrl, reminderTemplateComponents, reminderIsActive, reminderHoursBefore,
        newAppointmentApiUrl, newAppointmentTemplateId, newAppointmentTemplateComponents, newAppointmentIsActive,
        confirmationApiUrl, confirmationTemplateId, confirmationTemplateComponents, confirmationIsActive, confirmationDaysBefore,
        telemedConfirmationApiUrl, telemedConfirmationTemplateId, telemedConfirmationTemplateComponents, telemedConfirmationIsActive,
        telemedReminderApiUrl, telemedReminderTemplateId, telemedReminderTemplateComponents, telemedReminderIsActive,
        telemedPreCallApiUrl, telemedPreCallTemplateId, telemedPreCallTemplateComponents, telemedPreCallIsActive, telemedPreCallMinutesBefore,
        clinicName, clinicAddress,
      } = req.body;
      
      debugLog('req.body keys', Object.keys(req.body));
      debugLog('Confirmation fields from req.body', {
        confirmationApiUrl,
        confirmationTemplateId,
        confirmationTemplateComponents: typeof confirmationTemplateComponents === 'string' ? confirmationTemplateComponents.substring(0, 200) : confirmationTemplateComponents,
        confirmationIsActive,
        confirmationDaysBefore,
      });
      
      if (!accessToken) {
        return res.status(400).json({ error: "Access Token é obrigatório" });
      }

      let finalAccessToken = accessToken;
      if (accessToken.startsWith('••••••')) {
        const existing = await storage.getWhatsappApiConfig(effectiveClinicId);
        if (!existing && req.session.user?.role === 'master') {
          const fallback = await storage.getFirstWhatsappApiConfig();
          if (fallback) {
            finalAccessToken = fallback.accessToken;
          }
        } else if (existing) {
          finalAccessToken = existing.accessToken;
        }
      }

      const dataToSave = {
        apiUrl: apiUrl || 'https://api.vissmed.com/core/v2/api/chats/send-template',
        accessToken: finalAccessToken,
        templateId: templateId || '',
        templateComponents: templateComponents || '[]',
        isActive: isActive ?? true,
        autoSendOnAvailability: autoSendOnAvailability ?? true,
        clinicId: effectiveClinicId || null,
        reminderTemplateId: reminderTemplateId || null,
        reminderApiUrl: reminderApiUrl || null,
        reminderTemplateComponents: reminderTemplateComponents || '[]',
        reminderIsActive: reminderIsActive ?? false,
        reminderHoursBefore: reminderHoursBefore ?? 5,
        newAppointmentApiUrl: newAppointmentApiUrl || null,
        newAppointmentTemplateId: newAppointmentTemplateId || null,
        newAppointmentTemplateComponents: newAppointmentTemplateComponents || '[]',
        newAppointmentIsActive: newAppointmentIsActive ?? false,
        confirmationApiUrl: confirmationApiUrl || null,
        confirmationTemplateId: confirmationTemplateId || null,
        confirmationTemplateComponents: confirmationTemplateComponents || '[]',
        confirmationIsActive: confirmationIsActive ?? false,
        confirmationDaysBefore: confirmationDaysBefore ?? 1,
        telemedConfirmationApiUrl: telemedConfirmationApiUrl || null,
        telemedConfirmationTemplateId: telemedConfirmationTemplateId || null,
        telemedConfirmationTemplateComponents: telemedConfirmationTemplateComponents || '[]',
        telemedConfirmationIsActive: telemedConfirmationIsActive ?? false,
        telemedReminderApiUrl: telemedReminderApiUrl || null,
        telemedReminderTemplateId: telemedReminderTemplateId || null,
        telemedReminderTemplateComponents: telemedReminderTemplateComponents || '[]',
        telemedReminderIsActive: telemedReminderIsActive ?? false,
        telemedPreCallApiUrl: telemedPreCallApiUrl || null,
        telemedPreCallTemplateId: telemedPreCallTemplateId || null,
        telemedPreCallTemplateComponents: telemedPreCallTemplateComponents || '[]',
        telemedPreCallIsActive: telemedPreCallIsActive ?? false,
        telemedPreCallMinutesBefore: telemedPreCallMinutesBefore ?? 10,
        clinicName: clinicName || null,
        clinicAddress: clinicAddress || null,
      };
      
      debugLog('dataToSave (all fields)', {
        ...dataToSave,
        accessToken: dataToSave.accessToken ? '***' + dataToSave.accessToken.slice(-4) : null,
      });
      
      if (!effectiveClinicId) return res.status(400).json({ error: "Clínica não identificada." });
      const config = await storage.upsertWhatsappApiConfig(effectiveClinicId, dataToSave as any);
      
      debugLog('Saved result from DB', {
        id: config.id,
        clinicId: config.clinicId,
        confirmationApiUrl: config.confirmationApiUrl,
        confirmationTemplateId: config.confirmationTemplateId,
        confirmationTemplateComponents: config.confirmationTemplateComponents,
        confirmationIsActive: config.confirmationIsActive,
        confirmationDaysBefore: config.confirmationDaysBefore,
        newAppointmentApiUrl: config.newAppointmentApiUrl,
        newAppointmentIsActive: config.newAppointmentIsActive,
        reminderIsActive: config.reminderIsActive,
      });
      
      res.json(config);
    } catch (error) {
      debugLog('ERROR', { message: (error as Error).message, stack: (error as Error).stack });
      console.error("Error saving WhatsApp config:", error);
      res.status(500).json({ error: "Erro ao salvar configuração" });
    }
  });

  // POST /api/whatsapp/test-connection - Test WhatsApp API connection
  app.post("/api/whatsapp/test-connection", requireAdmin, async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      let config = await storage.getWhatsappApiConfig(clinicId);
      if (!config && req.session.user?.role === 'master') {
        config = await storage.getFirstWhatsappApiConfig();
      }
      if (!config || !config.accessToken) {
        return res.json({ connected: false, error: "Configuração não encontrada" });
      }
      return res.json({ connected: true, message: "Configuração encontrada" });
    } catch (error) {
      console.error("Error testing WhatsApp connection:", error);
      res.status(500).json({ error: "Erro ao testar conexão" });
    }
  });

  // POST /api/whatsapp/send-test - Send a test WhatsApp message
  app.post("/api/whatsapp/send-test", requireAdmin, async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      let config = await storage.getWhatsappApiConfig(clinicId);
      if (!config && req.session.user?.role === 'master') {
        config = await storage.getFirstWhatsappApiConfig();
      }
      if (!config) {
        return res.status(404).json({ error: "Configuração não encontrada" });
      }
      
      const { phone, messageType } = req.body;
      if (!phone) {
        return res.status(400).json({ error: "Número de telefone é obrigatório" });
      }
      
      let templateId: string;
      let apiUrl: string;
      let rawComponents: string;

      switch (messageType) {
        case 'new-appointment':
          templateId = config.newAppointmentTemplateId || '';
          apiUrl = config.newAppointmentApiUrl || config.apiUrl;
          rawComponents = config.newAppointmentTemplateComponents || '[]';
          break;
        case 'confirmation':
          templateId = config.confirmationTemplateId || '';
          apiUrl = config.confirmationApiUrl || config.apiUrl;
          rawComponents = config.confirmationTemplateComponents || '[]';
          break;
        case 'reminder':
          templateId = config.reminderTemplateId || '';
          apiUrl = config.reminderApiUrl || config.apiUrl;
          rawComponents = config.reminderTemplateComponents || '[]';
          break;
        case 'telemedicine':
          templateId = config.telemedConfirmationTemplateId || '';
          apiUrl = config.telemedConfirmationApiUrl || config.apiUrl;
          rawComponents = config.telemedConfirmationTemplateComponents || '[]';
          break;
        default:
          templateId = config.templateId;
          apiUrl = config.apiUrl;
          rawComponents = config.templateComponents || '[]';
          break;
      }

      if (!templateId) {
        return res.status(400).json({ error: "Template ID não configurado para este tipo de mensagem" });
      }

      let testComponents;
      try {
        testComponents = JSON.parse(rawComponents);
      } catch {
        testComponents = [];
      }
      const result = await sendWhatsAppTemplate(apiUrl, config.accessToken, templateId, phone, testComponents);
      res.json(result);
    } catch (error) {
      console.error("Error sending test message:", error);
      res.status(500).json({ error: "Erro ao enviar mensagem de teste" });
    }
  });

  // GET /api/whatsapp/messages - Get WhatsApp message history
  app.get("/api/whatsapp/messages", requireAdmin, async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const limit = Math.min(parseInt(req.query.limit as string) || 50, 100);
      const offset = parseInt(req.query.offset as string) || 0;
      const messages = await storage.getWhatsappMessages(clinicId, limit, offset);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching WhatsApp messages:", error);
      res.status(500).json({ error: "Erro ao buscar mensagens" });
    }
  });

  app.get("/api/appointment-reminders", async (req, res) => {
    try {
      const clinicId = req.session?.user?.clinicId;
      const reminders = await storage.getAppointmentReminders(clinicId);
      res.json(reminders);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar lembretes" });
    }
  });

  app.post("/api/appointment-reminders", requireAdmin, async (req, res) => {
    try {
      const clinicId = req.session?.user?.clinicId || null;
      const { name, minutesBefore, templateId, isActive } = req.body;
      if (!name || minutesBefore === undefined) {
        return res.status(400).json({ error: "Nome e tempo são obrigatórios" });
      }
      const reminder = await storage.createAppointmentReminder({
        clinicId: clinicId as any,
        name,
        minutesBefore: Number(minutesBefore),
        templateId: templateId || null,
        isActive: isActive !== false,
      });
      res.json(reminder);
    } catch (error) {
      res.status(500).json({ error: "Erro ao criar lembrete" });
    }
  });

  app.put("/api/appointment-reminders/:id", requireAdmin, async (req, res) => {
    try {
      const { id } = req.params;
      const clinicId = req.session.user?.clinicId;
      const { name, minutesBefore, templateId, isActive } = req.body;
      const updated = await storage.updateAppointmentReminder(id, {
        ...(name !== undefined && { name }),
        ...(minutesBefore !== undefined && { minutesBefore: Number(minutesBefore) }),
        ...(templateId !== undefined && { templateId }),
        ...(isActive !== undefined && { isActive }),
      }, clinicId);
      if (!updated) {
        return res.status(404).json({ error: "Lembrete não encontrado" });
      }
      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: "Erro ao atualizar lembrete" });
    }
  });

  app.delete("/api/appointment-reminders/:id", requireAdmin, async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const deleted = await storage.deleteAppointmentReminder(req.params.id, clinicId);
      if (!deleted) {
        return res.status(404).json({ error: "Lembrete não encontrado" });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Erro ao excluir lembrete" });
    }
  });

  app.get("/api/sent-reminders", requireAdmin, async (req, res) => {
    try {
      const appointmentId = req.query.appointmentId as string | undefined;
      const clinicId = req.session.user?.clinicId;
      if (!appointmentId) {
        return res.status(400).json({ error: "appointmentId é obrigatório" });
      }
      const appointment = await storage.getAppointment(appointmentId, clinicId);
      if (!appointment) {
        return res.status(404).json({ error: "Agendamento não encontrado" });
      }
      const reminders = await storage.getSentReminders(appointmentId);
      res.json(reminders);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar lembretes enviados" });
    }
  });

  app.post("/api/appointment-reminders/seed-defaults", requireAdmin, async (req, res) => {
    try {
      const clinicId = req.session?.user?.clinicId || null;
      const existing = await storage.getAppointmentReminders(clinicId as any);
      if (existing.length > 0) {
        return res.json({ message: "Lembretes padrão já existem", reminders: existing });
      }
      const defaults = [
        { name: "48 horas antes", minutesBefore: 2880, clinicId, isActive: true, templateId: null },
        { name: "24 horas antes", minutesBefore: 1440, clinicId, isActive: true, templateId: null },
        { name: "2 horas antes", minutesBefore: 120, clinicId, isActive: true, templateId: null },
      ];
      const created = [];
      for (const d of defaults) {
        const r = await storage.createAppointmentReminder(d as any);
        created.push(r);
      }
      res.json({ message: "Lembretes padrão criados", reminders: created });
    } catch (error) {
      res.status(500).json({ error: "Erro ao criar lembretes padrão" });
    }
  });
}

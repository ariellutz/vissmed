import type { Express, Request, Response, NextFunction } from "express";
import { storage } from "../storage";
import { insertClinicSchema, appSettings, insertAppSettingsSchema } from "@shared/schema";
import { db } from "../db/drizzle";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { generateSlug } from "./shared";
import { callAi, AiConfig } from "./shared";
import { z } from "zod";
import { audit } from "../audit";
import { getFlags, setFlag, resetFlags } from "../feature-flags";
import { certStatusFromExpiry } from "./nfse-shared";

// Remove campos sensíveis do certificado e recalcula o status na leitura.
// Usar em TODAS as respostas de clínica do master para evitar vazamentos.
function sanitizeClinic(clinic: any) {
  if (!clinic) return clinic;
  const { nfseCertData, nfseCertPassword, ...rest } = clinic;
  return {
    ...rest,
    nfseCertStatus: nfseCertData ? certStatusFromExpiry(rest.nfseCertExpiresAt) : rest.nfseCertStatus,
  };
}

export function registerMasterRoutes(app: Express) {
  const requireMaster = (req: Request, res: Response, next: NextFunction) => {
    if (!req.session.user) {
      return res.status(401).json({ error: "Não autenticado" });
    }
    if (req.session.user.role !== 'master') {
      return res.status(403).json({ error: "Acesso negado. Apenas Master Admin pode acessar este recurso." });
    }
    next();
  };

  // GET /api/master/clinics - List all clinics
  app.get("/api/master/clinics", requireMaster, async (req, res) => {
    try {
      const clinics = await storage.getClinics();
      // Nunca expõe o certificado/senha ao frontend; só metadados de status.
      res.json(clinics.map(sanitizeClinic));
    } catch (error) {
      console.error("Error fetching clinics:", error);
      res.status(500).json({ error: "Erro ao buscar clínicas" });
    }
  });

  // GET /api/master/clinics/revenues - Get total revenue for all clinics
  app.get("/api/master/clinics/revenues", requireMaster, async (req, res) => {
    try {
      const revenues = await storage.getClinicRevenues();
      res.json(revenues);
    } catch (error) {
      console.error("Error fetching clinic revenues:", error);
      res.status(500).json({ error: "Erro ao buscar receitas das clínicas" });
    }
  });

  // GET /api/master/clinics/:id - Get clinic details with admins
  app.get("/api/master/clinics/:id", requireMaster, async (req, res) => {
    try {
      const clinic = await storage.getClinic(req.params.id);
      if (!clinic) {
        return res.status(404).json({ error: "Clínica não encontrada" });
      }
      const admins = await storage.getClinicAdmins(req.params.id);
      // Nunca expõe o certificado/senha ao frontend; só metadados de status.
      res.json({ ...sanitizeClinic(clinic), admins });
    } catch (error) {
      console.error("Error fetching clinic:", error);
      res.status(500).json({ error: "Erro ao buscar clínica" });
    }
  });

  // GET /api/master/clinics/:id/nfse-certificate/download - baixa o .pfx da clínica
  app.get("/api/master/clinics/:id/nfse-certificate/download", requireMaster, async (req, res) => {
    try {
      const clinic = await storage.getClinic(req.params.id);
      if (!clinic?.nfseCertData) {
        return res.status(404).json({ error: "Certificado não encontrado" });
      }
      const buf = Buffer.from(clinic.nfseCertData, "base64");
      res.setHeader("Content-Type", "application/x-pkcs12");
      res.setHeader("Content-Disposition", `attachment; filename="${clinic.nfseCertFilename || "certificado.pfx"}"`);
      res.send(buf);
    } catch (error) {
      console.error("Error downloading clinic certificate:", error);
      res.status(500).json({ error: "Erro ao baixar certificado" });
    }
  });

  // POST /api/master/clinics - Create clinic with admin (transaction)
  app.post("/api/master/clinics", requireMaster, async (req, res) => {
    try {
      const { clinic: clinicData, admin: adminData } = req.body;
      
      if (!clinicData || !adminData) {
        return res.status(400).json({ error: "Dados da clínica e do administrador são obrigatórios" });
      }

      if (!adminData.username || !adminData.password || !adminData.name) {
        return res.status(400).json({ error: "Nome, usuário e senha do administrador são obrigatórios" });
      }

      if (!clinicData.name) {
        return res.status(400).json({ error: "Nome da clínica é obrigatório" });
      }

      // Check if admin username already exists
      const existingUser = await storage.getUserByUsername(adminData.username);
      if (existingUser) {
        return res.status(400).json({ error: "Este nome de usuário já está em uso" });
      }

      const validatedClinicData = insertClinicSchema.parse(clinicData);

      if (validatedClinicData.name && !validatedClinicData.slug) {
        validatedClinicData.slug = generateSlug(validatedClinicData.name);
      }

      // Apply system-wide default AI tokens when clinic doesn't provide them
      try {
        const [defaults] = await db.select().from(appSettings).where(eq(appSettings.id, 'default')).limit(1);
        if (defaults) {
          if (!validatedClinicData.aiConsultationToken && defaults.defaultAiConsultationToken) {
            validatedClinicData.aiConsultationProvider = defaults.defaultAiConsultationProvider ?? validatedClinicData.aiConsultationProvider;
            validatedClinicData.aiConsultationToken = defaults.defaultAiConsultationToken;
            validatedClinicData.aiConsultationModel = defaults.defaultAiConsultationModel ?? validatedClinicData.aiConsultationModel;
            validatedClinicData.aiConsultationBaseUrl = defaults.defaultAiConsultationBaseUrl ?? validatedClinicData.aiConsultationBaseUrl;
          }
          if (!validatedClinicData.aiPsychologyToken && defaults.defaultAiPsychologyToken) {
            validatedClinicData.aiPsychologyProvider = defaults.defaultAiPsychologyProvider ?? validatedClinicData.aiPsychologyProvider;
            validatedClinicData.aiPsychologyToken = defaults.defaultAiPsychologyToken;
            validatedClinicData.aiPsychologyModel = defaults.defaultAiPsychologyModel ?? validatedClinicData.aiPsychologyModel;
            validatedClinicData.aiPsychologyBaseUrl = defaults.defaultAiPsychologyBaseUrl ?? validatedClinicData.aiPsychologyBaseUrl;
          }
          if (!validatedClinicData.focusNfeToken && defaults.defaultFocusNfeToken) {
            validatedClinicData.focusNfeToken = defaults.defaultFocusNfeToken;
          }
        }
      } catch (err) {
        console.error("[master] failed to load default AI settings:", err);
      }

      const clinic = await storage.createClinic(validatedClinicData);
      audit(req, "CREATE", "clinics", clinic.id, { newData: clinic as any });

      const hashedPassword = await bcrypt.hash(adminData.password, 10);
      const admin = await storage.createUser({
        username: adminData.username,
        password: hashedPassword,
        name: adminData.name,
        role: 'admin',
        clinicId: clinic.id,
        clinicName: clinic.name
      });
      audit(req, "CREATE", "users", admin.id, { newData: { id: admin.id, username: admin.username, name: admin.name, role: admin.role, clinicId: admin.clinicId } });

      res.status(201).json({
        ...sanitizeClinic(clinic),
        admin: {
          id: admin.id,
          username: admin.username,
          name: admin.name,
          role: admin.role
        }
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Dados da clínica inválidos", details: error.errors });
      }
      console.error("Error creating clinic:", error);
      res.status(500).json({ error: "Erro ao criar clínica" });
    }
  });

  // GET /api/master/app-settings - Read system-wide defaults (AI tokens etc)
  app.get("/api/master/app-settings", requireMaster, async (_req, res) => {
    try {
      const [row] = await db.select().from(appSettings).where(eq(appSettings.id, 'default')).limit(1);
      res.json(row || {
        id: 'default',
        defaultAiConsultationProvider: null,
        defaultAiConsultationToken: null,
        defaultAiConsultationModel: null,
        defaultAiConsultationBaseUrl: null,
        defaultAiPsychologyProvider: null,
        defaultAiPsychologyToken: null,
        defaultAiPsychologyModel: null,
        defaultAiPsychologyBaseUrl: null,
        defaultFocusNfeToken: null,
      });
    } catch (error) {
      console.error("Error fetching app settings:", error);
      res.status(500).json({ error: "Erro ao buscar configurações" });
    }
  });

  // PUT /api/master/app-settings - Upsert system-wide defaults
  app.put("/api/master/app-settings", requireMaster, async (req, res) => {
    try {
      const parsed = insertAppSettingsSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Dados inválidos", details: parsed.error.flatten() });
      }
      const values = { ...parsed.data, id: 'default', updatedAt: new Date() };
      const [existing] = await db.select().from(appSettings).where(eq(appSettings.id, 'default')).limit(1);
      let row;
      if (existing) {
        [row] = await db.update(appSettings).set(values).where(eq(appSettings.id, 'default')).returning();
      } else {
        [row] = await db.insert(appSettings).values(values as any).returning();
      }
      audit(req, "UPDATE", "app_settings", 'default', { newData: { ...row, defaultAiConsultationToken: row.defaultAiConsultationToken ? '[REDACTED]' : null, defaultAiPsychologyToken: row.defaultAiPsychologyToken ? '[REDACTED]' : null, defaultFocusNfeToken: row.defaultFocusNfeToken ? '[REDACTED]' : null } });
      res.json(row);
    } catch (error) {
      console.error("Error saving app settings:", error);
      res.status(500).json({ error: "Erro ao salvar configurações" });
    }
  });

  // POST /api/master/validate-ai-token - Validate an AI token by making a test call
  app.post("/api/master/validate-ai-token", requireMaster, async (req, res) => {
    const { token, provider, baseUrl } = req.body;
    if (!token) return res.status(400).json({ valid: false, error: "Token não informado" });
    const resolvedProvider = provider || (
      token.startsWith('AIza') ? 'gemini' :
      token.startsWith('sk-ant-') ? 'anthropic' :
      token.startsWith('sk-') ? 'openai' : 'gemini'
    );
    try {
      const config: AiConfig = { provider: resolvedProvider, token, baseUrl };
      await callAi(config, "Responda apenas: ok");
      res.json({ valid: true, provider: resolvedProvider });
    } catch (error: any) {
      const msg = error?.message || String(error);
      const isAuth = /api.key|unauthorized|invalid.key|authentication|403|401/i.test(msg);
      res.json({ valid: false, provider: resolvedProvider, error: isAuth ? "Token inválido ou sem permissão" : "Erro ao conectar com o provedor de IA" });
    }
  });

  app.put("/api/master/clinics/:id", requireMaster, async (req, res) => {
    try {
      const partialSchema = insertClinicSchema.partial();
      const validatedData = partialSchema.parse(req.body);
      
      if (validatedData.name) {
        validatedData.slug = generateSlug(validatedData.name);
      }

      const clinic = await storage.updateClinic(req.params.id, validatedData);
      if (!clinic) {
        return res.status(404).json({ error: "Clínica não encontrada" });
      }
      // Nunca expõe o certificado/senha ao frontend; só metadados de status.
      res.json(sanitizeClinic(clinic));
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Dados da clínica inválidos", details: error.errors });
      }
      console.error("Error updating clinic:", error);
      res.status(500).json({ error: "Erro ao atualizar clínica" });
    }
  });

  // DELETE /api/master/clinics/:id - Delete clinic
  app.delete("/api/master/clinics/:id", requireMaster, async (req, res) => {
    try {
      const success = await storage.deleteClinic(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Clínica não encontrada" });
      }
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting clinic:", error);
      res.status(500).json({ error: "Erro ao excluir clínica" });
    }
  });

  // POST /api/master/clinics/:id/impersonate - Master logs in as clinic admin
  app.post("/api/master/clinics/:id/impersonate", requireMaster, async (req, res) => {
    try {
      const clinicId = req.params.id;
      const clinic = await storage.getClinic(clinicId);
      if (!clinic) {
        return res.status(404).json({ error: "Clínica não encontrada" });
      }

      // Find the admin user for this clinic
      const admins = await storage.getClinicAdmins(clinicId);
      if (!admins || admins.length === 0) {
        return res.status(404).json({ error: "Administrador da clínica não encontrado" });
      }

      const admin = admins[0];
      
      // Set session as if admin logged in
      req.session.userId = admin.id;
      req.session.user = { 
        id: admin.id, 
        username: admin.username, 
        name: admin.name, 
        role: admin.role,
        clinicId: admin.clinicId || undefined
      };
      
      res.json({ 
        id: admin.id, 
        username: admin.username, 
        name: admin.name, 
        role: admin.role,
        clinicId: admin.clinicId || undefined,
        clinicName: clinic.name
      });
    } catch (error) {
      console.error("Error impersonating clinic admin:", error);
      res.status(500).json({ error: "Erro ao acessar clínica" });
    }
  });

  // POST /api/master/clinics/:id/reset-admin-password - Master resets clinic admin password
  app.post("/api/master/clinics/:id/reset-admin-password", requireMaster, async (req, res) => {
    try {
      const { newPassword } = req.body;
      if (!newPassword || newPassword.length < 6) {
        return res.status(400).json({ error: "Nova senha deve ter pelo menos 6 caracteres" });
      }

      const clinicId = req.params.id;
      const clinic = await storage.getClinic(clinicId);
      if (!clinic) {
        return res.status(404).json({ error: "Clínica não encontrada" });
      }

      // Find the admin user for this clinic
      const admins = await storage.getClinicAdmins(clinicId);
      if (!admins || admins.length === 0) {
        return res.status(404).json({ error: "Administrador da clínica não encontrado" });
      }

      const admin = admins[0];
      const hashedPassword = await bcrypt.hash(newPassword, 10);
      await storage.updateUser(admin.id, { password: hashedPassword });
      
      res.json({ success: true, message: "Senha do administrador alterada com sucesso" });
    } catch (error) {
      console.error("Error resetting admin password:", error);
      res.status(500).json({ error: "Erro ao alterar senha do administrador" });
    }
  });

  app.get("/api/master/online-payments/summary", requireMaster, async (req, res) => {
    try {
      const { start, end } = req.query;
      if (!start || !end) {
        return res.status(400).json({ message: "start and end dates required" });
      }
      const summary = await storage.getOnlinePaymentsSummary(start as string, end as string);
      res.json(summary);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/master/online-payments/transactions", requireMaster, async (req, res) => {
    try {
      const { clinicId, start, end } = req.query;
      if (!clinicId || !start || !end) {
        return res.status(400).json({ message: "clinicId, start and end dates required" });
      }
      const transactions = await storage.getOnlinePaymentTransactions(clinicId as string, start as string, end as string);
      res.json(transactions);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/master/payment-transfers", requireMaster, async (req, res) => {
    try {
      const { clinicId, clinicName, periodStart, periodEnd, grossAmount, feeAmount, netAmount, appointmentCount, methodBreakdown, status, paidAt, notes } = req.body;
      
      if (!clinicId || !clinicName || !periodStart || !periodEnd) {
        return res.status(400).json({ message: "Campos obrigatórios: clinicId, clinicName, periodStart, periodEnd" });
      }
      
      const transfer = await storage.createPaymentTransfer({
        clinicId,
        clinicName,
        periodStart,
        periodEnd,
        grossAmount: grossAmount || '0',
        feeAmount: feeAmount || '0',
        netAmount: netAmount || '0',
        appointmentCount: appointmentCount || 0,
        methodBreakdown: methodBreakdown || null,
        status: status || 'pending',
        paidAt: paidAt ? new Date(paidAt) : null,
        notes: notes || null,
      });
      res.json(transfer);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.patch("/api/master/payment-transfers/:id/pay", requireMaster, async (req, res) => {
    try {
      const result = await storage.markTransferPaid(req.params.id);
      if (!result) {
        return res.status(404).json({ message: "Transfer not found" });
      }
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/master/payment-transfers", requireMaster, async (req, res) => {
    try {
      const { clinicId, status } = req.query;
      const transfers = await storage.listPaymentTransfers(
        clinicId as string | undefined,
        status as string | undefined
      );
      res.json(transfers);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/master/feature-flags", requireMaster, async (_req, res) => {
    res.json(getFlags());
  });

  app.put("/api/master/feature-flags", requireMaster, async (req, res) => {
    try {
      const { key, value } = req.body;
      const flags = getFlags();
      if (!(key in flags)) {
        return res.status(400).json({ error: `Flag '${key}' não existe` });
      }
      await setFlag(key as keyof typeof flags, value);
      audit(req, "UPDATE", "clinics", null, { metadata: { featureFlag: key, value } });
      res.json(getFlags());
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/master/feature-flags/reset", requireMaster, async (req, res) => {
    await resetFlags();
    audit(req, "UPDATE", "clinics", null, { metadata: { featureFlags: "reset" } });
    res.json(getFlags());
  });
}

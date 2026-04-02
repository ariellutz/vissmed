import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage, db } from "./storage";
import { registerApiV1Routes } from "./api-v1";
import { emitUpdate } from "./index";
import bcrypt from "bcryptjs";
import { authLimiter, authLimiterByUsername, aiLimiter, publicLimiter } from "./middleware/rate-limiter";
import { requireAuth } from "./middleware/require-auth";
import { insertAppointmentSchema, insertTeamMemberSchema, insertWorkSchedulePresetSchema, insertConvenioSchema, insertWaitingListSchema, insertClientSchema, insertPatientNoteSchema, insertUserSchema, insertMedicalDocumentSchema, insertAttendanceRecordSchema, insertConsultationRecordingSchema, insertDoctorBreakSchema, insertMedicationSchema, insertClinicSchema, insertPaymentMethodFeesSchema, insertSignedDocumentSchema, insertTvPanelConfigSchema, clinics, appointments } from "@shared/schema";
import { eq, and, inArray } from "drizzle-orm";
import { ai } from "./replit_integrations/image/client";
import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";
import { textToSpeech } from "./replit_integrations/audio/client";
import { z } from "zod";
import { sendWhatsAppTemplate, processWaitlistNotification, sendNewAppointmentNotification, sendConfirmationNotification } from "./whatsapp-service";
import multer from "multer";

interface AiConfig {
  provider: string;
  token: string;
  model?: string;
  baseUrl?: string;
}

async function callAi(config: AiConfig, prompt: string, audioData?: { mimeType: string; base64: string }): Promise<string> {
  const model = config.model || getDefaultModel(config.provider);

  if (config.provider === 'gemini') {
    const gemini = new GoogleGenAI({ apiKey: config.token });
    const parts: any[] = [];
    if (audioData) {
      parts.push({ inlineData: { mimeType: audioData.mimeType, data: audioData.base64 } });
    }
    parts.push({ text: prompt });
    const response = await gemini.models.generateContent({
      model,
      contents: [{ role: "user", parts }],
    });
    return response.candidates?.[0]?.content?.parts?.[0]?.text || '';
  }

  if (config.provider === 'openai' || config.provider === 'openai-compatible' || config.provider === 'anthropic') {
    const openaiConfig: any = { apiKey: config.token };
    if (config.provider === 'openai-compatible' && config.baseUrl) {
      openaiConfig.baseURL = config.baseUrl;
    } else if (config.provider === 'anthropic') {
      openaiConfig.baseURL = 'https://api.anthropic.com/v1';
      openaiConfig.defaultHeaders = { 'anthropic-version': '2023-06-01' };
    }
    const client = new OpenAI(openaiConfig);

    // When audio is provided and provider is OpenAI-compatible, use Whisper for transcription
    if (audioData) {
      if (config.provider === 'anthropic') {
        throw new Error('Anthropic não suporta transcrição de áudio. Use Gemini ou OpenAI para essa funcionalidade.');
      }
      // Convert base64 to Buffer and create a File for Whisper API
      const audioBuffer = Buffer.from(audioData.base64, 'base64');
      const ext = audioData.mimeType.includes('wav') ? 'wav' : audioData.mimeType.includes('mp4') ? 'mp4' : audioData.mimeType.includes('ogg') ? 'ogg' : 'webm';
      const audioFile = new File([audioBuffer], `audio.${ext}`, { type: audioData.mimeType });
      const whisperClient = config.provider === 'openai-compatible' && config.baseUrl
        ? new OpenAI({ apiKey: config.token, baseURL: config.baseUrl })
        : new OpenAI({ apiKey: config.token });
      const transcription = await whisperClient.audio.transcriptions.create({
        file: audioFile,
        model: 'whisper-1',
        language: 'pt',
      });
      return transcription.text || '';
    }

    const messages: any[] = [{ role: "user", content: prompt }];
    const response = await client.chat.completions.create({
      model,
      messages,
    });
    return response.choices?.[0]?.message?.content || '';
  }

  throw new Error(`Provedor de IA não suportado: ${config.provider}`);
}

function getDefaultModel(provider: string): string {
  switch (provider) {
    case 'gemini': return 'gemini-2.5-flash';
    case 'openai': return 'gpt-4o';
    case 'anthropic': return 'claude-sonnet-4-20250514';
    default: return 'gpt-4o';
  }
}
import path from "path";
import fs from "fs";
import { WebhookHandlers } from './webhookHandlers';

function generateSlug(name: string): string {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function sanitizeAiField(value: any): string | null {
  if (!value) return null;
  if (Array.isArray(value)) {
    return value.filter(Boolean).join('\n');
  }
  if (typeof value === 'string') {
    return value
      .replace(/\{""\s*,?\s*"?"?\}/g, '')
      .replace(/\{["']?,?\s*["']?\}/g, '')
      .replace(/^\s*[\[{]\s*"?|"?\s*[\]}]\s*$/g, '')
      .replace(/"\s*,\s*"/g, '\n')
      .trim();
  }
  return String(value);
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  WebhookHandlers.setCheckoutCompletedCallback(async (session) => {
    if (session.payment_status !== 'paid') {
      console.log(`Checkout: payment_status is ${session.payment_status}, waiting for async confirmation`);
      return;
    }

    if (session.metadata?.type === 'appointment_payment' && session.metadata?.appointmentId) {
      const appointmentId = session.metadata.appointmentId;
      try {
        const existing = await storage.getAppointment(appointmentId);
        if (!existing || existing.paymentStatus === 'paid') return;

        let paymentMethod = session.payment_method_types?.includes('pix') ? 'pix_online' : 'credito_online';
        
        try {
          if (session.payment_intent) {
            const { getUncachableStripeClient } = await import('./stripeClient');
            const stripe = await getUncachableStripeClient();
            const paymentIntent = await stripe.paymentIntents.retrieve(session.payment_intent, {
              expand: ['latest_charge.payment_method_details'],
            });
            const charge = (paymentIntent as any).latest_charge;
            const walletType = charge?.payment_method_details?.card?.wallet?.type;
            if (walletType === 'apple_pay') {
              paymentMethod = 'apple_pay';
            } else if (walletType === 'google_pay') {
              paymentMethod = 'google_pay';
            }
          }
        } catch (walletErr) {
          console.error('Error detecting wallet type:', walletErr);
        }
        
        const paymentAmount = session.amount_total ? (session.amount_total / 100).toFixed(2) : existing.paymentAmount;

        await storage.updateAppointment(appointmentId, {
          paymentStatus: 'paid',
          paymentMethod,
          paymentAmount: paymentAmount || undefined,
        });

        // Credit is NOT created here on payment - it will be created only if the appointment is cancelled later
        console.log(`Appointment ${appointmentId} paid via Stripe (${paymentMethod})`);
        emitUpdate('appointments:updated');
      } catch (err) {
        console.error('Error updating appointment from webhook:', err);
      }
      return;
    }

    const pendingId = session.metadata?.pendingTelemedicineId;
    if (!pendingId) return;

    const pending = await storage.getPendingTelemedicine(pendingId);
    if (!pending || pending.status === 'paid') return;

    try {
      const appointmentData = JSON.parse(pending.appointmentData);

      appointmentData.paymentStatus = 'paid';
      let telePaymentMethod = session.payment_method_types?.includes('pix') ? 'pix_online' : 'credito_online';
      
      try {
        if (session.payment_intent) {
          const { getUncachableStripeClient } = await import('./stripeClient');
          const stripe = await getUncachableStripeClient();
          const paymentIntent = await stripe.paymentIntents.retrieve(session.payment_intent, {
            expand: ['latest_charge.payment_method_details'],
          });
          const charge = (paymentIntent as any).latest_charge;
          const walletType = charge?.payment_method_details?.card?.wallet?.type;
          if (walletType === 'apple_pay') {
            telePaymentMethod = 'apple_pay';
          } else if (walletType === 'google_pay') {
            telePaymentMethod = 'google_pay';
          }
        }
      } catch (walletErr) {
        console.error('Error detecting wallet type for telemedicine:', walletErr);
      }
      
      appointmentData.paymentMethod = telePaymentMethod;

      if (session.amount_total) {
        appointmentData.paymentAmount = (session.amount_total / 100).toFixed(2);
      }

      const appointment = await storage.createAppointment(appointmentData);
      await storage.updatePendingTelemedicineStatus(pending.id, 'paid');

      console.log(`Telemedicine appointment created from payment: ${appointment.id}`);

      emitUpdate('appointments:created');

      if (appointment.patientPhone && appointment.doctor && appointment.date && appointment.time) {
        sendNewAppointmentNotification(storage, {
          id: appointment.id,
          clinicId: appointment.clinicId,
          patientName: appointment.patientName,
          patientPhone: appointment.patientPhone,
          date: appointment.date,
          time: appointment.time,
          doctor: appointment.doctor,
          specialty: appointment.specialty,
        }).catch(err => console.error("[WhatsApp] Error sending new appointment notification from webhook:", err));
      }
    } catch (err) {
      console.error('Error creating appointment from webhook:', err);
    }
  });

  app.use(requireAuth);

  // Serve downloadable files (PDF/DOCX) from client/public
  app.get("/formulario-cadastro-clinica.pdf", (_req, res) => {
    const filePath = path.resolve(process.cwd(), "client/public/formulario-cadastro-clinica.pdf");
    if (fs.existsSync(filePath)) {
      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", "attachment; filename=formulario-cadastro-clinica.pdf");
      return res.sendFile(filePath);
    }
    res.status(404).json({ error: "Arquivo não encontrado" });
  });

  app.get("/formulario-cadastro-clinica.docx", (_req, res) => {
    const filePath = path.resolve(process.cwd(), "client/public/formulario-cadastro-clinica.docx");
    if (fs.existsSync(filePath)) {
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
      res.setHeader("Content-Disposition", "attachment; filename=formulario-cadastro-clinica.docx");
      return res.sendFile(filePath);
    }
    res.status(404).json({ error: "Arquivo não encontrado" });
  });

  // Authentication Routes
  app.post("/api/auth/login", authLimiter, authLimiterByUsername, async (req, res) => {
    try {
      const { username, password } = req.body;
      if (!username || !password) {
        return res.status(400).json({ error: "Usuário e senha são obrigatórios" });
      }
      
      // First try to find user in users table
      const user = await storage.getUserByUsername(username);
      if (user) {
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
          return res.status(401).json({ error: "Usuário ou senha incorretos" });
        }
        
        // Check clinic status for non-master users
        if (user.role !== 'master' && user.clinicId) {
          const clinic = await storage.getClinic(user.clinicId);
          if (clinic) {
            if (clinic.status === 'suspended') {
              return res.status(403).json({ 
                error: "Acesso suspenso", 
                message: "A conta da sua clínica está suspensa. Entre em contato com o suporte para mais informações." 
              });
            }
            if (clinic.status === 'cancelled') {
              return res.status(403).json({ 
                error: "Conta cancelada", 
                message: "A conta da sua clínica foi cancelada. Entre em contato com o suporte para reativação." 
              });
            }
          }
        }
        
        req.session.userId = user.id;
        req.session.user = { id: user.id, username: user.username, name: user.name, role: user.role, clinicId: user.clinicId || undefined };
        return res.json({ 
          id: user.id, 
          username: user.username, 
          name: user.name, 
          role: user.role,
          avatar: user.avatar || undefined,
          clinicName: user.clinicName || undefined,
          clinicId: user.clinicId || undefined
        });
      }
      
      // If not found in users, check teamMembers table for staff login
      const teamMember = await storage.getTeamMemberByUsername(username);
      if (teamMember && teamMember.hasLogin && teamMember.password) {
        const validPassword = await bcrypt.compare(password, teamMember.password);
        if (!validPassword) {
          return res.status(401).json({ error: "Usuário ou senha incorretos" });
        }
        
        // Check clinic status for team members
        if (teamMember.clinicId) {
          const clinic = await storage.getClinic(teamMember.clinicId);
          if (clinic) {
            if (clinic.status === 'suspended') {
              return res.status(403).json({ 
                error: "Acesso suspenso", 
                message: "A conta da sua clínica está suspensa. Entre em contato com o suporte para mais informações." 
              });
            }
            if (clinic.status === 'cancelled') {
              return res.status(403).json({ 
                error: "Conta cancelada", 
                message: "A conta da sua clínica foi cancelada. Entre em contato com o suporte para reativação." 
              });
            }
          }
        }
        
        // Map teamMember.role to session role
        // medico -> doctor, recepcao -> recepcao, gerente -> gerente
        const sessionRole = teamMember.role === 'medico' ? 'doctor' : teamMember.role;
        req.session.userId = teamMember.id;
        req.session.user = { 
          id: teamMember.id, 
          username: teamMember.username!, 
          name: teamMember.name, 
          role: sessionRole || 'doctor',
          teamMemberId: teamMember.id,
          clinicId: teamMember.clinicId || undefined
        };
        return res.json({ 
          id: teamMember.id, 
          username: teamMember.username, 
          name: teamMember.name, 
          role: sessionRole || 'doctor',
          teamMemberId: teamMember.id,
          clinicId: teamMember.clinicId || undefined
        });
      }
      
      return res.status(401).json({ error: "Usuário ou senha incorretos" });
    } catch (error) {
      console.error("Error during login:", error);
      res.status(500).json({ error: "Erro ao fazer login" });
    }
  });

  app.get("/api/auth/me", async (req, res) => {
    if (!req.session.user) {
      return res.status(401).json({ error: "Não autenticado" });
    }
    
    // Check clinic status for non-master users
    const userRole = req.session.user.role;
    const clinicId = (req.session.user as any).clinicId;
    
    if (userRole !== 'master' && clinicId) {
      try {
        const clinic = await storage.getClinic(clinicId);
        if (clinic) {
          if (clinic.status === 'suspended') {
            req.session.destroy(() => {});
            return res.status(403).json({ 
              error: "Acesso suspenso", 
              message: "A conta da sua clínica está suspensa. Entre em contato com o suporte para mais informações.",
              clinicSuspended: true
            });
          }
          if (clinic.status === 'cancelled') {
            req.session.destroy(() => {});
            return res.status(403).json({ 
              error: "Conta cancelada", 
              message: "A conta da sua clínica foi cancelada. Entre em contato com o suporte para reativação.",
              clinicCancelled: true
            });
          }
        }
      } catch (error) {
        console.error("Error checking clinic status:", error);
      }
    }
    
    // For admin/master users, fetch avatar and clinicName from database
    if (['admin', 'master'].includes(userRole)) {
      try {
        const user = await storage.getUser(req.session.user.id);
        if (user) {
          return res.json({
            ...req.session.user,
            avatar: user.avatar || undefined,
            clinicName: user.clinicName || undefined,
            clinicId: user.clinicId || undefined
          });
        }
      } catch (error) {
        console.error("Error fetching user data:", error);
      }
    }
    
    res.json(req.session.user);
  });

  app.get("/api/auth/check-users", async (req, res) => {
    try {
      const users = await storage.getUsers();
      res.json({ hasUsers: users.length > 0 });
    } catch (error) {
      res.status(500).json({ error: "Erro ao verificar usuarios" });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ error: "Erro ao fazer logout" });
      }
      res.json({ success: true });
    });
  });

  app.use("/api", async (req, res, next) => {
    if (req.path.startsWith("/auth") || req.path.startsWith("/master") || req.path.startsWith("/public") || req.path.startsWith("/stripe/webhook") || req.path.startsWith("/v1/") || req.path.startsWith("/videochamada/") || req.path === "/cancel-appointment-reminder") {
      return next();
    }
    
    if (!req.session?.user) {
      return next();
    }
    
    if (req.session.user.role === 'master') {
      return next();
    }
    
    const clinicId = (req.session.user as any).clinicId;
    if (clinicId) {
      try {
        const clinic = await storage.getClinic(clinicId);
        if (clinic) {
          if (clinic.status === 'suspended') {
            req.session.destroy(() => {});
            return res.status(403).json({ 
              error: "Acesso suspenso", 
              message: "A conta da sua clínica está suspensa. Entre em contato com o suporte para mais informações.",
              clinicSuspended: true
            });
          }
          if (clinic.status === 'cancelled') {
            req.session.destroy(() => {});
            return res.status(403).json({ 
              error: "Conta cancelada", 
              message: "A conta da sua clínica foi cancelada. Entre em contato com o suporte para reativação.",
              clinicCancelled: true
            });
          }
        }
      } catch (error) {
        console.error("Error checking clinic status:", error);
      }
    }
    
    next();
  });

  // GET /api/clinic-settings - Get global clinic settings (clinic name)
  app.get("/api/clinic-settings", async (req, res) => {
    try {
      // If user is not logged in, return null
      if (!req.session.user) {
        return res.json({ clinicName: null });
      }
      
      // For master users, return "Vissmed"
      if (req.session.user.role === 'master') {
        return res.json({ clinicName: 'Vissmed' });
      }
      
      // Check if clinicId is in session (for team members like recepcao, gerente, doctor)
      const sessionClinicId = (req.session.user as any).clinicId;
      if (sessionClinicId) {
        const clinic = await storage.getClinic(sessionClinicId);
        if (clinic) {
          return res.json({ 
            clinicName: clinic.name,
            name: clinic.name,
            planTier: clinic.planTier || 'basic',
            logo: clinic.logo || null,
            cep: clinic.cep || '',
            address: clinic.address || '',
            addressNumber: clinic.addressNumber || '',
            city: clinic.city || '',
            state: clinic.state || '',
            phone: clinic.phone || '',
            cnpj: clinic.cnpj || '',
            inscricaoMunicipal: clinic.inscricaoMunicipal || '',
            codigoMunicipio: clinic.codigoMunicipio || '',
            bankName: clinic.bankName || '',
            bankAgency: clinic.bankAgency || '',
            bankAccount: clinic.bankAccount || '',
            bankAccountType: clinic.bankAccountType || '',
            pixKeyType: clinic.pixKeyType || '',
            pixKey: clinic.pixKey || '',
            accountHolder: clinic.accountHolder || '',
            accountHolderCpfCnpj: clinic.accountHolderCpfCnpj || '',
            moduleOnlinePayments: clinic.moduleOnlinePayments ?? false,
            onlineFeePixPercent: clinic.onlineFeePixPercent || '0',
            onlineFeeCreditPercent: clinic.onlineFeeCreditPercent || '0',
            onlineFeeDebitPercent: clinic.onlineFeeDebitPercent || '0',
            onlineFeeApplePayPercent: clinic.onlineFeeApplePayPercent || '0',
            onlineFeeGooglePayPercent: clinic.onlineFeeGooglePayPercent || '0',
            maxTeamMembers: clinic.maxTeamMembers ?? 999,
            maxAdminUsers: clinic.maxAdminUsers ?? 999,
            maxConvenios: clinic.maxConvenios ?? 999,
            maxApiKeys: clinic.maxApiKeys ?? 999,
          });
        }
      }
      
      // For admin users, get the clinic name from the users table
      const user = await storage.getUser(req.session.user.id);
      if (user && user.clinicId) {
        const clinic = await storage.getClinic(user.clinicId);
        if (clinic) {
          return res.json({ 
            clinicName: clinic.name,
            name: clinic.name,
            planTier: clinic.planTier || 'basic',
            logo: clinic.logo || null,
            cep: clinic.cep || '',
            address: clinic.address || '',
            addressNumber: clinic.addressNumber || '',
            city: clinic.city || '',
            state: clinic.state || '',
            phone: clinic.phone || '',
            cnpj: clinic.cnpj || '',
            inscricaoMunicipal: clinic.inscricaoMunicipal || '',
            codigoMunicipio: clinic.codigoMunicipio || '',
            bankName: clinic.bankName || '',
            bankAgency: clinic.bankAgency || '',
            bankAccount: clinic.bankAccount || '',
            bankAccountType: clinic.bankAccountType || '',
            pixKeyType: clinic.pixKeyType || '',
            pixKey: clinic.pixKey || '',
            accountHolder: clinic.accountHolder || '',
            accountHolderCpfCnpj: clinic.accountHolderCpfCnpj || '',
            moduleOnlinePayments: clinic.moduleOnlinePayments ?? false,
            onlineFeePixPercent: clinic.onlineFeePixPercent || '0',
            onlineFeeCreditPercent: clinic.onlineFeeCreditPercent || '0',
            onlineFeeDebitPercent: clinic.onlineFeeDebitPercent || '0',
            onlineFeeApplePayPercent: clinic.onlineFeeApplePayPercent || '0',
            onlineFeeGooglePayPercent: clinic.onlineFeeGooglePayPercent || '0',
            maxTeamMembers: clinic.maxTeamMembers ?? 999,
            maxAdminUsers: clinic.maxAdminUsers ?? 999,
            maxConvenios: clinic.maxConvenios ?? 999,
            maxApiKeys: clinic.maxApiKeys ?? 999,
          });
        }
      }
      
      // Fallback to user's clinicName field if no clinic found
      res.json({ clinicName: user?.clinicName || null, planTier: 'basic', logo: null, cep: '', address: '', addressNumber: '', city: '', state: '', phone: '', cnpj: '', bankName: '', bankAgency: '', bankAccount: '', bankAccountType: '', pixKeyType: '', pixKey: '', accountHolder: '', accountHolderCpfCnpj: '', moduleOnlinePayments: false, onlineFeePixPercent: '0', onlineFeeCreditPercent: '0', onlineFeeDebitPercent: '0', onlineFeeApplePayPercent: '0', onlineFeeGooglePayPercent: '0', maxTeamMembers: 999, maxAdminUsers: 999, maxConvenios: 999, maxApiKeys: 999 });
    } catch (error) {
      console.error("Error fetching clinic settings:", error);
      res.status(500).json({ error: "Erro ao buscar configurações da clínica" });
    }
  });

  // GET /api/clinic-modules - Get enabled modules for the logged-in user's clinic
  app.get("/api/clinic-modules", async (req, res) => {
    // Se usuário não está logado, retorna módulos padrão (todos habilitados)
    if (!req.session.user) {
      return res.json({
        moduleWaitlist: true,
        moduleAiTranscription: true,
        moduleTelemedicine: true,
        moduleAutoConfirmation: true,
        moduleOnlinePayments: true,
        modulePublicBooking: true,
        monthlyCredits: 150,
        monthlyPrice: "59.90"
      });
    }
    
    // Se é master, retorna todos habilitados
    if (req.session.user.role === 'master') {
      return res.json({
        moduleWaitlist: true,
        moduleAiTranscription: true,
        moduleTelemedicine: true,
        moduleAutoConfirmation: true,
        moduleOnlinePayments: true,
        modulePublicBooking: true,
        monthlyCredits: 999,
        monthlyPrice: "0"
      });
    }
    
    // Para outros usuários, busca a clínica pelo clinicId
    try {
      // Check if clinicId is in session (for team members like recepcao, gerente, doctor)
      const sessionClinicId = (req.session.user as any).clinicId;
      if (sessionClinicId) {
        const clinic = await storage.getClinic(sessionClinicId);
        if (clinic) {
          return res.json({
            moduleWaitlist: clinic.moduleWaitlist ?? true,
            moduleAiTranscription: clinic.moduleAiTranscription ?? true,
            moduleTelemedicine: clinic.moduleTelemedicine ?? true,
            moduleAutoConfirmation: clinic.moduleAutoConfirmation ?? true,
            moduleOnlinePayments: clinic.moduleOnlinePayments ?? false,
            modulePublicBooking: clinic.modulePublicBooking ?? true,
            monthlyCredits: clinic.monthlyCredits ?? 150,
            monthlyPrice: clinic.monthlyPrice ?? "59.90"
          });
        }
      }
      
      // For admin users
      const user = await storage.getUser(req.session.user.id);
      if (user && user.clinicId) {
        const clinic = await storage.getClinic(user.clinicId);
        if (clinic) {
          return res.json({
            moduleWaitlist: clinic.moduleWaitlist ?? true,
            moduleAiTranscription: clinic.moduleAiTranscription ?? true,
            moduleTelemedicine: clinic.moduleTelemedicine ?? true,
            moduleAutoConfirmation: clinic.moduleAutoConfirmation ?? true,
            moduleOnlinePayments: clinic.moduleOnlinePayments ?? false,
            modulePublicBooking: clinic.modulePublicBooking ?? true,
            monthlyCredits: clinic.monthlyCredits ?? 150,
            monthlyPrice: clinic.monthlyPrice ?? "59.90"
          });
        }
      }
      // Fallback para módulos padrão
      return res.json({
        moduleWaitlist: true,
        moduleAiTranscription: true,
        moduleTelemedicine: true,
        moduleAutoConfirmation: true,
        moduleOnlinePayments: false,
        modulePublicBooking: true,
        monthlyCredits: 150,
        monthlyPrice: "59.90"
      });
    } catch (error) {
      console.error("Error fetching clinic modules:", error);
      res.status(500).json({ error: "Erro ao buscar módulos" });
    }
  });

  // POST /api/auth/register - Create initial admin user (only if no users exist)
  app.post("/api/auth/register", authLimiter, async (req, res) => {
    try {
      const users = await storage.getUsers();
      if (users.length > 0) {
        return res.status(403).json({ error: "Registro não permitido" });
      }
      const { username, password, name } = req.body;
      if (!username || !password || !name) {
        return res.status(400).json({ error: "Dados incompletos" });
      }
      const hashedPassword = await bcrypt.hash(password, 10);
      const user = await storage.createUser({ username, password: hashedPassword, name, role: 'admin' });
      req.session.userId = user.id;
      req.session.user = { id: user.id, username: user.username, name: user.name, role: user.role };
      res.status(201).json({ id: user.id, username: user.username, name: user.name, role: user.role });
    } catch (error) {
      console.error("Error during registration:", error);
      res.status(500).json({ error: "Erro ao registrar" });
    }
  });

  // Change Password Route
  app.post("/api/auth/change-password", authLimiter, async (req, res) => {
    try {
      if (!req.session.user) {
        return res.status(401).json({ error: "Não autenticado" });
      }

      const { currentPassword, newPassword } = req.body;
      if (!currentPassword || !newPassword) {
        return res.status(400).json({ error: "Senha atual e nova senha são obrigatórias" });
      }

      if (newPassword.length < 6) {
        return res.status(400).json({ error: "A nova senha deve ter pelo menos 6 caracteres" });
      }

      const userId = req.session.user.id;
      const userRole = req.session.user.role;

      // Check if user is from teamMembers table (doctor, recepcao, gerente) or users table (admin, master)
      const teamMemberRoles = ['doctor', 'recepcao', 'gerente'];
      if (teamMemberRoles.includes(userRole)) {
        const teamMember = await storage.getTeamMember(userId);
        if (!teamMember || !teamMember.password) {
          return res.status(404).json({ error: "Usuário não encontrado" });
        }

        const validPassword = await bcrypt.compare(currentPassword, teamMember.password);
        if (!validPassword) {
          return res.status(401).json({ error: "Senha atual incorreta" });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await storage.updateTeamMember(userId, { password: hashedPassword });
      } else {
        const user = await storage.getUser(userId);
        if (!user) {
          return res.status(404).json({ error: "Usuário não encontrado" });
        }

        const validPassword = await bcrypt.compare(currentPassword, user.password);
        if (!validPassword) {
          return res.status(401).json({ error: "Senha atual incorreta" });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await storage.updateUser(userId, { password: hashedPassword });
      }

      res.json({ success: true, message: "Senha alterada com sucesso" });
    } catch (error) {
      console.error("Error changing password:", error);
      res.status(500).json({ error: "Erro ao alterar senha" });
    }
  });

  // PUT /api/user/profile - Update admin/master user profile
  app.put("/api/user/profile", async (req, res) => {
    try {
      if (!req.session.user) {
        return res.status(401).json({ error: "Não autenticado" });
      }

      const { name, username, clinicName, cep, address, addressNumber, city, state, phone, cnpj, inscricaoMunicipal, codigoMunicipio, bankName, bankAgency, bankAccount, bankAccountType, pixKeyType, pixKey, accountHolder, accountHolderCpfCnpj } = req.body;
      if (!name || name.trim().length < 2) {
        return res.status(400).json({ error: "Nome deve ter pelo menos 2 caracteres" });
      }
      if (username && username.trim().length < 3) {
        return res.status(400).json({ error: "Usuário deve ter pelo menos 3 caracteres" });
      }

      const userId = req.session.user.id;
      const userRole = req.session.user.role;

      // Only allow admin/master to update their profile through this endpoint
      if (!['admin', 'master'].includes(userRole)) {
        return res.status(403).json({ error: "Acesso negado" });
      }

      // Check if username is being changed and if it's already taken
      if (username && username.trim() !== req.session.user.username) {
        const existingUser = await storage.getUserByUsername(username.trim());
        if (existingUser && existingUser.id !== userId) {
          return res.status(400).json({ error: "Este nome de usuário já está em uso" });
        }
      }

      const updateData: { name: string; username?: string; clinicName?: string } = { name: name.trim() };
      if (username !== undefined) {
        updateData.username = username.trim();
      }
      if (clinicName !== undefined) {
        updateData.clinicName = clinicName.trim();
      }
      
      // Always update the clinic in the clinics table (name, cep, address, addressNumber, city, state, phone, cnpj)
      const user = await storage.getUser(userId);
      if (user?.clinicId) {
        const clinicUpdate: { name?: string; cep?: string; address?: string; addressNumber?: string; city?: string; state?: string; phone?: string; cnpj?: string; inscricaoMunicipal?: string; codigoMunicipio?: string; bankName?: string; bankAgency?: string; bankAccount?: string; bankAccountType?: string; pixKeyType?: string; pixKey?: string; accountHolder?: string; accountHolderCpfCnpj?: string } = {};
        if (clinicName !== undefined && clinicName.trim()) {
          clinicUpdate.name = clinicName.trim();
          (clinicUpdate as any).slug = generateSlug(clinicName.trim());
        }
        if (cep !== undefined) {
          clinicUpdate.cep = cep.trim();
        }
        if (address !== undefined) {
          clinicUpdate.address = address.trim();
        }
        if (addressNumber !== undefined) {
          clinicUpdate.addressNumber = addressNumber.trim();
        }
        if (city !== undefined) {
          clinicUpdate.city = city.trim();
        }
        if (state !== undefined) {
          clinicUpdate.state = state.trim();
        }
        if (phone !== undefined) {
          clinicUpdate.phone = phone.trim();
        }
        if (cnpj !== undefined) {
          clinicUpdate.cnpj = cnpj.trim();
        }
        if (inscricaoMunicipal !== undefined) {
          clinicUpdate.inscricaoMunicipal = inscricaoMunicipal.trim();
        }
        if (codigoMunicipio !== undefined) {
          clinicUpdate.codigoMunicipio = codigoMunicipio.trim();
        }
        if (bankName !== undefined) clinicUpdate.bankName = bankName.trim();
        if (bankAgency !== undefined) clinicUpdate.bankAgency = bankAgency.trim();
        if (bankAccount !== undefined) clinicUpdate.bankAccount = bankAccount.trim();
        if (bankAccountType !== undefined) clinicUpdate.bankAccountType = bankAccountType.trim();
        if (pixKeyType !== undefined) clinicUpdate.pixKeyType = pixKeyType.trim();
        if (pixKey !== undefined) clinicUpdate.pixKey = pixKey.trim();
        if (accountHolder !== undefined) clinicUpdate.accountHolder = accountHolder.trim();
        if (accountHolderCpfCnpj !== undefined) clinicUpdate.accountHolderCpfCnpj = accountHolderCpfCnpj.trim();
        // Only update if there's something to update
        if (Object.keys(clinicUpdate).length > 0) {
          await storage.updateClinic(user.clinicId, clinicUpdate);
        }
      }

      const updatedUser = await storage.updateUser(userId, updateData);
      if (!updatedUser) {
        return res.status(404).json({ error: "Usuário não encontrado" });
      }

      // Update session with new data
      req.session.user.name = updatedUser.name;
      req.session.user.username = updatedUser.username;
      (req.session.user as any).clinicName = updatedUser.clinicName;

      res.json({ success: true, user: { id: updatedUser.id, name: updatedUser.name, username: updatedUser.username, role: updatedUser.role, avatar: updatedUser.avatar, clinicName: updatedUser.clinicName } });
    } catch (error) {
      console.error("Error updating profile:", error);
      res.status(500).json({ error: "Erro ao atualizar perfil" });
    }
  });

  // Configure multer for admin avatar uploads
  const avatarUpload = multer({ storage: multer.memoryStorage() });

  // POST /api/user/avatar - Upload admin avatar
  app.post("/api/user/avatar", avatarUpload.single('avatar'), async (req, res) => {
    try {
      if (!req.session.user) {
        return res.status(401).json({ error: "Não autenticado" });
      }

      const userRole = req.session.user.role;
      if (!['admin', 'master'].includes(userRole)) {
        return res.status(403).json({ error: "Acesso negado" });
      }

      if (!req.file) {
        return res.status(400).json({ error: "Nenhum arquivo enviado" });
      }

      // Convert file to base64 data URL
      const base64 = req.file.buffer.toString('base64');
      const mimeType = req.file.mimetype;
      const dataUrl = `data:${mimeType};base64,${base64}`;

      // Update user avatar
      const userId = req.session.user.id;
      const updatedUser = await storage.updateUser(userId, { avatar: dataUrl });
      if (!updatedUser) {
        return res.status(404).json({ error: "Usuário não encontrado" });
      }

      res.json({ success: true, avatar: updatedUser.avatar });
    } catch (error) {
      console.error("Error uploading avatar:", error);
      res.status(500).json({ error: "Erro ao fazer upload do avatar" });
    }
  });

  // POST /api/clinic/logo - Upload clinic logo
  app.post("/api/clinic/logo", avatarUpload.single('logo'), async (req, res) => {
    try {
      if (!req.session.user) {
        return res.status(401).json({ error: "Não autenticado" });
      }

      const userRole = req.session.user.role;
      if (!['admin', 'master'].includes(userRole)) {
        return res.status(403).json({ error: "Acesso negado" });
      }

      if (!req.file) {
        return res.status(400).json({ error: "Nenhum arquivo enviado" });
      }

      const base64 = req.file.buffer.toString('base64');
      const mimeType = req.file.mimetype;
      const dataUrl = `data:${mimeType};base64,${base64}`;

      let clinicId = (req.session.user as any).clinicId;
      if (!clinicId) {
        const user = await storage.getUser(req.session.user.id);
        clinicId = user?.clinicId;
      }
      if (!clinicId) {
        return res.status(400).json({ error: "Clínica não encontrada" });
      }

      const updatedClinic = await storage.updateClinic(clinicId, { logo: dataUrl });
      if (!updatedClinic) {
        return res.status(404).json({ error: "Clínica não encontrada" });
      }

      res.json({ success: true, logo: updatedClinic.logo });
    } catch (error) {
      console.error("Error uploading clinic logo:", error);
      res.status(500).json({ error: "Erro ao fazer upload do logo" });
    }
  });

  // Appointment Routes
  
  // GET /api/appointments - List appointments with optional filters
  app.get("/api/appointments", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { date, doctor, search, clientId, startDate, endDate } = req.query;
      const appointments = await storage.getAppointments(
        clinicId,
        date as string | undefined,
        doctor as string | undefined,
        search as string | undefined,
        clientId as string | undefined,
        startDate as string | undefined,
        endDate as string | undefined
      );
      res.json(appointments);
    } catch (error) {
      console.error("Error fetching appointments:", error);
      res.status(500).json({ error: "Erro ao buscar agendamentos" });
    }
  });

  // GET /api/appointments/:id - Get single appointment
  app.get("/api/appointments/:id", async (req, res) => {
    try {
      const appointment = await storage.getAppointment(req.params.id);
      if (!appointment) {
        return res.status(404).json({ error: "Agendamento não encontrado" });
      }
      res.json(appointment);
    } catch (error) {
      console.error("Error fetching appointment:", error);
      res.status(500).json({ error: "Erro ao buscar agendamento" });
    }
  });

  // POST /api/appointments - Create new appointment
  app.post("/api/appointments", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const dataWithRoom = { ...req.body, clinicId };
      if (dataWithRoom.attendanceType === 'telemedicina' && !dataWithRoom.telemedicineRoomId) {
        dataWithRoom.telemedicineRoomId = `vissmed-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
      }

      if (!dataWithRoom.clientId && dataWithRoom.patientName && clinicId) {
        const existingClient = await storage.findClientByNameOrPhone(
          dataWithRoom.patientName,
          dataWithRoom.patientPhone || undefined,
          clinicId
        );
        if (existingClient) {
          dataWithRoom.clientId = existingClient.id;
        }
      }

      if (dataWithRoom.paymentAmount && typeof dataWithRoom.paymentAmount === 'string') {
        dataWithRoom.paymentAmount = dataWithRoom.paymentAmount.replace(',', '.');
      }

      const creditAppliedAmount = dataWithRoom.creditAppliedAmount ? parseFloat(String(dataWithRoom.creditAppliedAmount)) : 0;
      delete dataWithRoom.creditAppliedAmount;

      const validatedData = insertAppointmentSchema.parse(dataWithRoom);

      // Validate that the time slot is not during a doctor's break
      if (validatedData.doctor && validatedData.date && validatedData.time) {
        const teamMembers = await storage.getTeamMembers();
        const doctor = teamMembers.find(m => m.name === validatedData.doctor);
        if (doctor) {
          const isDuringBreak = await storage.isTimeDuringBreak(doctor.id, validatedData.date, validatedData.time);
          if (isDuringBreak) {
            return res.status(400).json({ error: "Este horário está durante uma pausa programada do médico. Escolha outro horário." });
          }
        }
      }

      const appointment = await storage.createAppointment(validatedData);

      if (creditAppliedAmount > 0 && appointment.clientId) {
        try {
          const currentBalance = await storage.getPatientCreditBalance(appointment.clientId, appointment.clinicId || undefined);
          if (currentBalance >= creditAppliedAmount) {
            const newBalance = currentBalance - creditAppliedAmount;
            await storage.createPatientCredit({
              clinicId: appointment.clinicId,
              clientId: appointment.clientId,
              appointmentId: appointment.id,
              type: 'consumption',
              amount: String(-creditAppliedAmount),
              balance: String(newBalance),
              description: `Crédito utilizado ${appointment.doctor} - ${appointment.date}`,
              paymentMethod: appointment.paymentMethod || 'credito_paciente',
            });
            console.log(`[Credits] Consumed credit of R$${creditAppliedAmount} for patient ${appointment.clientId} on appointment creation`);
          } else {
            console.warn(`[Credits] Insufficient credit balance (${currentBalance}) for amount ${creditAppliedAmount}`);
          }
        } catch (creditError) {
          console.error('[Credits] Error consuming credit on creation:', creditError);
        }
      }

      if (appointment.doctor && appointment.date && appointment.time && appointment.status !== 'cancelled') {
        const dismissed = await storage.dismissNotificationsForSlot(appointment.doctor, appointment.date, appointment.time, undefined, clinicId);
        if (dismissed > 0) {
          console.log(`[Waitlist] Auto-dismissed ${dismissed} notification(s) for slot ${appointment.doctor} ${appointment.date} ${appointment.time}`);
          emitUpdate('notifications:updated');
        }
      }

      // Cash register integration: auto-register payment on appointment creation
      if (appointment.paymentStatus === 'paid' && clinicId) {
        try {
          const openCashSession = await storage.getOpenCashSession(clinicId);
          if (openCashSession) {
            const paymentAmount = parseFloat(String(appointment.paymentAmount || '0'));
            if (paymentAmount > 0) {
              const isCredit = (appointment.paymentMethod === 'credito_paciente' || appointment.paymentMethod === 'credito');
              const notesCreditFull = (appointment.notes || '').includes('[Crédito] Consulta coberta integralmente');
              if (!isCredit && !notesCreditFull) {
                const PAYMENT_LABELS: Record<string, string> = {
                  dinheiro: 'Dinheiro', credito: 'Cartão Crédito', debito: 'Cartão Débito', pix: 'PIX',
                  pix_online: 'PIX Online', credito_online: 'Crédito Online', debito_online: 'Débito Online',
                };
                const methodLabel = PAYMENT_LABELS[appointment.paymentMethod || ''] || appointment.paymentMethod || '';
                const userName = req.session.user?.name || req.session.user?.username || 'Sistema';
                await storage.createCashTransaction({
                  clinicId,
                  sessionId: openCashSession.id,
                  type: 'entry',
                  amount: String(paymentAmount),
                  description: `${appointment.patientName} - ${appointment.doctor} (${methodLabel})`,
                  category: 'pagamento_consulta',
                  createdBy: userName,
                  paymentMethod: appointment.paymentMethod,
                  appointmentId: appointment.id,
                });
                console.log(`[CashRegister] Auto-entry R$${paymentAmount} for new appointment ${appointment.id}`);
              }
            }
          }
        } catch (cashError) {
          console.error('[CashRegister] Error auto-registering on creation:', cashError);
        }
      }

      emitUpdate('appointments:created');

      if (appointment.patientPhone && appointment.doctor && appointment.date && appointment.time) {
        sendNewAppointmentNotification(storage, {
          id: appointment.id,
          clinicId: appointment.clinicId,
          patientName: appointment.patientName,
          patientPhone: appointment.patientPhone,
          date: appointment.date,
          time: appointment.time,
          doctor: appointment.doctor,
          specialty: appointment.specialty,
        }).catch(err => console.error("[WhatsApp] Error sending new appointment notification:", err));
      }

      res.status(201).json(appointment);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Dados de agendamento inválidos", details: error.errors });
      }
      console.error("Error creating appointment:", error);
      res.status(500).json({ error: "Erro ao criar agendamento" });
    }
  });

  // PATCH /api/appointments/:id - Update appointment
  app.patch("/api/appointments/:id", async (req, res) => {
    try {
      // Get original appointment to check if status is changing to cancelled
      const originalAppointment = await storage.getAppointment(req.params.id);
      if (!originalAppointment) {
        return res.status(404).json({ error: "Agendamento não encontrado" });
      }

      const updateData = { ...req.body };
      if (updateData.paymentAmount && typeof updateData.paymentAmount === 'string') {
        updateData.paymentAmount = updateData.paymentAmount.replace(',', '.');
      }

      const appointment = await storage.updateAppointment(req.params.id, updateData);
      if (!appointment) {
        return res.status(404).json({ error: "Agendamento não encontrado" });
      }

      // Credit system: consume credit when paying via patient credit
      const notesCreditUsed = (appointment.notes || '').includes('[Crédito]');
      const methodIsCredit = appointment.paymentMethod === 'credito_paciente' || appointment.paymentMethod === 'credito';
      if (updateData.paymentStatus === 'paid' && originalAppointment.paymentStatus !== 'paid' && appointment.clientId && (methodIsCredit || notesCreditUsed)) {
        try {
          const paymentAmount = parseFloat(String(appointment.paymentAmount || '0'));
          if (paymentAmount > 0) {
            const existingCredits = await storage.getPatientCreditsByAppointment(appointment.id);
            const hasConsumption = existingCredits.some(c => c.type === 'consumption');
            if (!hasConsumption) {
              const currentBalance = await storage.getPatientCreditBalance(appointment.clientId, appointment.clinicId || undefined);
              if (currentBalance >= paymentAmount) {
                const newBalance = currentBalance - paymentAmount;
                await storage.createPatientCredit({
                  clinicId: appointment.clinicId,
                  clientId: appointment.clientId,
                  appointmentId: appointment.id,
                  type: 'consumption',
                  amount: String(-paymentAmount),
                  balance: String(newBalance),
                  description: `Crédito utilizado ${appointment.doctor} - ${appointment.date}`,
                  paymentMethod: 'credito_paciente',
                });
                console.log(`[Credits] Consumed credit of R$${paymentAmount} for patient ${appointment.clientId} via credito_paciente`);
              } else {
                console.warn(`[Credits] Insufficient credit balance (${currentBalance}) for amount ${paymentAmount}`);
              }
            }
          }
        } catch (creditError) {
          console.error('[Credits] Error consuming credit:', creditError);
        }
      }

      // Credit system: when cancelling, restore consumed credit AND create credit for cash portion
      if (updateData.status === 'cancelled' && originalAppointment.status !== 'cancelled' && appointment.clientId) {
        try {
          const existingCredits = await storage.getPatientCreditsByAppointment(appointment.id);

          if (appointment.paymentStatus !== 'refunded') {
            const consumptionCredits = existingCredits.filter(c => c.type === 'consumption');
            for (const consumption of consumptionCredits) {
              const consumedAmount = Math.abs(parseFloat(String(consumption.amount || '0')));
              if (consumedAmount > 0) {
                const hasRestoration = existingCredits.some(c => c.type === 'payment' && c.description?.includes('Crédito restaurado'));
                if (!hasRestoration) {
                  const currentBalance = await storage.getPatientCreditBalance(appointment.clientId, appointment.clinicId || undefined);
                  const newBalance = currentBalance + consumedAmount;
                  await storage.createPatientCredit({
                    clinicId: appointment.clinicId,
                    clientId: appointment.clientId,
                    appointmentId: appointment.id,
                    type: 'payment',
                    amount: String(consumedAmount),
                    balance: String(newBalance),
                    description: `Crédito restaurado (cancelamento) - ${appointment.doctor} - ${appointment.date}`,
                    paymentMethod: 'credito_paciente',
                  });
                  console.log(`[Credits] Restored credit of R$${consumedAmount} for patient ${appointment.clientId} (cancelled appointment with consumed credit)`);
                }
              }
            }
          } else {
            console.log(`[Credits] Skipping credit restoration - payment was refunded for patient ${appointment.clientId}`);
          }

          const wasPaidWithCredit = methodIsCredit || (appointment.notes || '').includes('[Crédito] Consulta coberta integralmente');
          if (appointment.paymentStatus === 'paid' && !wasPaidWithCredit) {
            const paymentAmount = parseFloat(String(appointment.paymentAmount || '0'));
            if (paymentAmount > 0) {
              const hasPaymentCredit = existingCredits.some(c => c.type === 'payment' && !c.description?.includes('Crédito restaurado'));
              if (!hasPaymentCredit) {
                const currentBalance = await storage.getPatientCreditBalance(appointment.clientId, appointment.clinicId || undefined);
                const newBalance = currentBalance + paymentAmount;
                let creditDescription = `Consulta cancelada - ${appointment.doctor} - ${appointment.date}`;
                if (appointment.paymentType === 'convenio' && appointment.convenioId) {
                  const convenio = await storage.getConvenio(appointment.convenioId);
                  if (convenio?.discountPercentage) {
                    const convPct = parseFloat(String(convenio.discountPercentage));
                    const patientPct = Math.round((100 - convPct) * 100) / 100;
                    creditDescription = `Consulta cancelada (${patientPct}% paciente) - ${appointment.doctor} - ${appointment.date}`;
                  }
                }
                await storage.createPatientCredit({
                  clinicId: appointment.clinicId,
                  clientId: appointment.clientId,
                  appointmentId: appointment.id,
                  type: 'payment',
                  amount: String(paymentAmount),
                  balance: String(newBalance),
                  description: creditDescription,
                  paymentMethod: appointment.paymentMethod,
                });
                console.log(`[Credits] Created credit of R$${paymentAmount} for patient ${appointment.clientId} (cancelled paid appointment)`);
              }
            }
          }
        } catch (creditError) {
          console.error('[Credits] Error handling cancellation credits:', creditError);
        }
      }
      
      // If appointment was cancelled, check for waiting list entries
      if (req.body.status === 'cancelled' && originalAppointment.status !== 'cancelled') {
        const teamMembers = await storage.getTeamMembers();
        const doctor = teamMembers.find(m => m.name === appointment.doctor);
        if (doctor) {
          const createdNotifications = await storage.checkAndCreateWaitlistNotifications(doctor.id, appointment.date, appointment.time);
          for (const notification of createdNotifications) {
            try {
              if (sendingNotifications.has(notification.id)) continue;
              sendingNotifications.add(notification.id);
              console.log(`[WhatsApp Auto] Sending to ${notification.patientName} (${notification.contactPhone}) for slot ${appointment.date} ${appointment.time}`);
              const clinicId = req.session.user?.clinicId;
              await processWaitlistNotification(storage, notification, clinicId);
              sendingNotifications.delete(notification.id);
            } catch (whatsappError) {
              sendingNotifications.delete(notification.id);
              console.error("[WhatsApp Auto] Error:", whatsappError);
            }
          }
        }
      }
      
      // Cash register integration: auto-register payment entries when cash register is open
      const clinicId = appointment.clinicId || req.session.user?.clinicId;
      if (clinicId) {
        try {
          const openCashSession = await storage.getOpenCashSession(clinicId);
          if (openCashSession) {
            const userName = req.session.user?.name || req.session.user?.username || 'Sistema';
            const paymentAmount = parseFloat(String(appointment.paymentAmount || '0'));
            const PAYMENT_LABELS: Record<string, string> = {
              dinheiro: 'Dinheiro', credito: 'Cartão Crédito', debito: 'Cartão Débito', pix: 'PIX',
              credito_paciente: 'Crédito Paciente', cortesia: 'Cortesia',
              pix_online: 'PIX Online', credito_online: 'Crédito Online', debito_online: 'Débito Online',
            };
            const methodLabel = PAYMENT_LABELS[appointment.paymentMethod || ''] || appointment.paymentMethod || '';

            // 1) Payment registered (not credit-based) => entry in cash register
            if (updateData.paymentStatus === 'paid' && originalAppointment.paymentStatus !== 'paid' && paymentAmount > 0) {
              const isCredit = (appointment.paymentMethod === 'credito_paciente' || appointment.paymentMethod === 'credito');
              const notesCreditFull = (appointment.notes || '').includes('[Crédito] Consulta coberta integralmente');
              if (!isCredit && !notesCreditFull) {
                await storage.createCashTransaction({
                  clinicId,
                  sessionId: openCashSession.id,
                  type: 'entry',
                  amount: String(paymentAmount),
                  description: `${appointment.patientName} - ${appointment.doctor} (${methodLabel})`,
                  category: 'pagamento_consulta',
                  createdBy: userName,
                  paymentMethod: appointment.paymentMethod,
                  appointmentId: appointment.id,
                });
                console.log(`[CashRegister] Auto-entry R$${paymentAmount} for appointment ${appointment.id}`);
              }
            }

            // 2) Cancellation of paid appointment => withdrawal (credit given to patient)
            // Entry + Withdrawal cancel out, showing full history but correct balance
            if (updateData.status === 'cancelled' && originalAppointment.status !== 'cancelled' 
                && appointment.paymentStatus === 'paid' && paymentAmount > 0 && appointment.clientId) {
              const wasPaidWithCredit = (appointment.paymentMethod === 'credito_paciente' || appointment.paymentMethod === 'credito')
                || (appointment.notes || '').includes('[Crédito] Consulta coberta integralmente');
              if (!wasPaidWithCredit) {
                await storage.createCashTransaction({
                  clinicId,
                  sessionId: openCashSession.id,
                  type: 'withdrawal',
                  amount: String(paymentAmount),
                  description: `Crédito gerado (cancelamento) - ${appointment.patientName} - ${appointment.doctor}`,
                  category: 'credito_paciente',
                  createdBy: userName,
                  appointmentId: appointment.id,
                });
                console.log(`[CashRegister] Auto-withdrawal R$${paymentAmount} for credit (cancelled apt ${appointment.id})`);
              }
            }

            // 3) Refund => withdrawal
            if (updateData.paymentStatus === 'refunded' && originalAppointment.paymentStatus !== 'refunded' && paymentAmount > 0) {
              await storage.createCashTransaction({
                clinicId,
                sessionId: openCashSession.id,
                type: 'withdrawal',
                amount: String(paymentAmount),
                description: `Estorno - ${appointment.patientName} - ${appointment.doctor} (${methodLabel})`,
                category: 'estorno',
                createdBy: userName,
                appointmentId: appointment.id,
              });
              console.log(`[CashRegister] Auto-withdrawal R$${paymentAmount} for refund (apt ${appointment.id})`);
            }
          }
        } catch (cashError) {
          console.error('[CashRegister] Error auto-registering transaction:', cashError);
        }
      }

      emitUpdate('appointments:updated');
      res.json(appointment);
    } catch (error) {
      console.error("Error updating appointment:", error);
      res.status(500).json({ error: "Erro ao atualizar agendamento" });
    }
  });

  app.post("/api/appointments/:id/checkout", async (req, res) => {
    try {
      const appointment = await storage.getAppointment(req.params.id);
      if (!appointment) {
        return res.status(404).json({ error: "Agendamento não encontrado" });
      }

      if (appointment.paymentStatus === 'paid') {
        return res.status(400).json({ error: "Este agendamento já foi pago" });
      }

      const clinicId = appointment.clinicId || req.session.user?.clinicId;
      if (!clinicId) {
        return res.status(400).json({ error: "Clínica não encontrada" });
      }

      const clinic = await storage.getClinic(clinicId);
      if (!clinic) {
        return res.status(404).json({ error: "Clínica não encontrada" });
      }

      if (!clinic.moduleOnlinePayments) {
        return res.status(400).json({ message: 'Esta clínica não aceita pagamentos online' });
      }

      let unitAmount = 10000;
      if (appointment.paymentAmount) {
        const parsed = parseFloat(String(appointment.paymentAmount));
        if (!isNaN(parsed) && parsed > 0) {
          unitAmount = Math.round(parsed * 100);
        }
      } else {
        const teamMembers = await storage.getTeamMembers();
        const doctor = teamMembers.find(m => m.name === appointment.doctor);
        if (doctor?.consultationPrice) {
          const price = parseFloat(String(doctor.consultationPrice));
          if (!isNaN(price) && price > 0) {
            unitAmount = Math.round(price * 100);
          }
        }
      }

      const { getUncachableStripeClient } = await import('./stripeClient');
      const stripe = await getUncachableStripeClient();

      const customDomain = process.env.CUSTOM_DOMAIN;
      const baseUrl = customDomain ? `https://${customDomain}` : `https://${process.env.REPLIT_DOMAINS?.split(',')[0]}`;

      const checkoutParams: any = {
        locale: 'pt-BR',
        payment_method_types: ['card', 'pix'],
        line_items: [{
          price_data: {
            currency: 'brl',
            product_data: {
              name: `Consulta - ${appointment.doctor}`,
              description: `${appointment.specialty || 'Consulta'} em ${appointment.date} às ${appointment.time}`,
            },
            unit_amount: unitAmount,
          },
          quantity: 1,
        }],
        mode: 'payment',
        success_url: `${baseUrl}/pagamento-confirmado?session_id={CHECKOUT_SESSION_ID}&appointment_id=${appointment.id}`,
        cancel_url: `${baseUrl}`,
        metadata: {
          appointmentId: appointment.id,
          clinicId,
          type: 'appointment_payment',
        },
        expires_at: Math.floor(Date.now() / 1000) + 3600,
      };

      let session;
      try {
        session = await stripe.checkout.sessions.create(checkoutParams);
      } catch (pixError: any) {
        if (pixError.message?.includes('pix')) {
          checkoutParams.payment_method_types = ['card'];
          session = await stripe.checkout.sessions.create(checkoutParams);
        } else {
          throw pixError;
        }
      }

      res.json({ url: session.url });
    } catch (error: any) {
      console.error("Error creating appointment checkout:", error);
      res.status(500).json({ error: "Erro ao criar sessão de pagamento" });
    }
  });

  // DELETE /api/appointments/:id - Delete appointment
  app.delete("/api/appointments/:id", async (req, res) => {
    try {
      // Get the appointment before deleting to trigger waitlist notifications
      const appointment = await storage.getAppointment(req.params.id);
      if (!appointment) {
        return res.status(404).json({ error: "Agendamento não encontrado" });
      }
      
      const success = await storage.deleteAppointment(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Agendamento não encontrado" });
      }
      
      // Check for waiting list entries that could take this slot
      if (appointment.status !== 'cancelled' && appointment.status !== 'completed') {
        const teamMembers = await storage.getTeamMembers();
        const doctor = teamMembers.find(m => m.name === appointment.doctor);
        if (doctor) {
          const createdNotifications = await storage.checkAndCreateWaitlistNotifications(doctor.id, appointment.date, appointment.time);
          for (const notification of createdNotifications) {
            try {
              if (sendingNotifications.has(notification.id)) continue;
              sendingNotifications.add(notification.id);
              console.log(`[WhatsApp Auto] Sending to ${notification.patientName} (${notification.contactPhone}) for slot ${appointment.date} ${appointment.time}`);
              const clinicId = req.session.user?.clinicId;
              await processWaitlistNotification(storage, notification, clinicId);
              sendingNotifications.delete(notification.id);
            } catch (whatsappError) {
              sendingNotifications.delete(notification.id);
              console.error("[WhatsApp Auto] Error:", whatsappError);
            }
          }
        }
      }
      
      emitUpdate('appointments:deleted');
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting appointment:", error);
      res.status(500).json({ error: "Erro ao excluir agendamento" });
    }
  });

  // Team Member Routes
  
  // GET /api/team - List team members
  app.get("/api/team", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { activeOnly } = req.query;
      const members = await storage.getTeamMembers(clinicId, activeOnly === 'true');
      res.json(members);
    } catch (error) {
      console.error("Error fetching team members:", error);
      res.status(500).json({ error: "Failed to fetch team members" });
    }
  });

  // GET /api/team/:id - Get single team member
  app.get("/api/team/:id", async (req, res) => {
    try {
      const member = await storage.getTeamMember(req.params.id);
      if (!member) {
        return res.status(404).json({ error: "Team member not found" });
      }
      res.json(member);
    } catch (error) {
      console.error("Error fetching team member:", error);
      res.status(500).json({ error: "Failed to fetch team member" });
    }
  });

  // POST /api/team - Create new team member
  app.post("/api/team", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      
      if (clinicId) {
        const clinic = await storage.getClinic(clinicId);
        if (clinic) {
          const existingMembers = await storage.getTeamMembers(clinicId);
          const activeCount = existingMembers.filter(m => m.isActive).length;
          const planName = clinic.planTier === 'basic' ? 'Básico' : clinic.planTier === 'premium' ? 'Premium' : 'Enterprise';

          if (clinic.maxTeamMembers && clinic.maxTeamMembers > 0 && activeCount >= clinic.maxTeamMembers) {
            return res.status(403).json({ 
              error: "PLAN_LIMIT_REACHED",
              message: `Limite de profissionais atingido. Seu plano ${planName} permite no máximo ${clinic.maxTeamMembers >= 999 ? 'ilimitados' : clinic.maxTeamMembers} profissional(is).`,
              limit: clinic.maxTeamMembers,
              current: activeCount,
              planTier: clinic.planTier
            });
          }

          if (req.body.role === 'gerente' && clinic.maxAdminUsers && clinic.maxAdminUsers > 0 && clinic.maxAdminUsers < 999) {
            const gerenteCount = existingMembers.filter(m => m.isActive && m.role === 'gerente').length;
            if (gerenteCount >= clinic.maxAdminUsers) {
              return res.status(403).json({
                error: "PLAN_LIMIT_REACHED",
                message: `Limite de usuários admin (gerência) atingido. Seu plano ${planName} permite no máximo ${clinic.maxAdminUsers} profissional(is) com cargo de gerência.`,
                limit: clinic.maxAdminUsers,
                current: gerenteCount,
                planTier: clinic.planTier
              });
            }
          }
        }
      }

      const validatedData = insertTeamMemberSchema.parse({ ...req.body, clinicId });
      
      if (validatedData.hasLogin && validatedData.password) {
        validatedData.password = await bcrypt.hash(validatedData.password, 10);
      }
      
      const member = await storage.createTeamMember(validatedData);
      emitUpdate('team:created');
      res.status(201).json(member);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid team member data", details: error.errors });
      }
      console.error("Error creating team member:", error);
      res.status(500).json({ error: "Failed to create team member" });
    }
  });

  // PATCH /api/team/:id - Update team member
  app.patch("/api/team/:id", async (req, res) => {
    try {
      const partialSchema = insertTeamMemberSchema.partial();
      const validatedData = partialSchema.parse(req.body);

      if (validatedData.role === 'gerente') {
        const existingMember = await storage.getTeamMember(req.params.id);
        if (existingMember && existingMember.role !== 'gerente') {
          const clinicId = existingMember.clinicId;
          if (clinicId) {
            const clinic = await storage.getClinic(clinicId);
            if (clinic && clinic.maxAdminUsers && clinic.maxAdminUsers > 0 && clinic.maxAdminUsers < 999) {
              const allMembers = await storage.getTeamMembers(clinicId);
              const gerenteCount = allMembers.filter(m => m.isActive && m.role === 'gerente').length;
              if (gerenteCount >= clinic.maxAdminUsers) {
                const planName = clinic.planTier === 'basic' ? 'Básico' : clinic.planTier === 'premium' ? 'Premium' : 'Enterprise';
                return res.status(403).json({
                  error: "PLAN_LIMIT_REACHED",
                  message: `Limite de usuários admin (gerência) atingido. Seu plano ${planName} permite no máximo ${clinic.maxAdminUsers} profissional(is) com cargo de gerência.`,
                  limit: clinic.maxAdminUsers,
                  current: gerenteCount,
                  planTier: clinic.planTier
                });
              }
            }
          }
        }
      }
      
      // Hash password if provided
      if (validatedData.password) {
        validatedData.password = await bcrypt.hash(validatedData.password, 10);
      }
      
      // If hasLogin is false, clear username and password
      if (validatedData.hasLogin === false) {
        validatedData.username = null;
        validatedData.password = null;
      }
      
      const member = await storage.updateTeamMember(req.params.id, validatedData);
      if (!member) {
        return res.status(404).json({ error: "Team member not found" });
      }
      emitUpdate('team:updated');
      res.json(member);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid team member data", details: error.errors });
      }
      console.error("Error updating team member:", error);
      res.status(500).json({ error: "Failed to update team member" });
    }
  });

  // DELETE /api/team/:id - Delete team member
  app.delete("/api/team/:id", async (req, res) => {
    try {
      const success = await storage.deleteTeamMember(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Team member not found" });
      }
      emitUpdate('team:deleted');
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting team member:", error);
      res.status(500).json({ error: "Failed to delete team member" });
    }
  });

  // Work Schedule Preset Routes
  
  // GET /api/schedule-presets - List all presets
  app.get("/api/schedule-presets", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const presets = await storage.getWorkSchedulePresets(clinicId);
      res.json(presets);
    } catch (error) {
      console.error("Error fetching schedule presets:", error);
      res.status(500).json({ error: "Failed to fetch schedule presets" });
    }
  });

  // POST /api/schedule-presets - Create new preset
  app.post("/api/schedule-presets", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const validatedData = insertWorkSchedulePresetSchema.parse({ ...req.body, clinicId });
      const preset = await storage.createWorkSchedulePreset(validatedData);
      emitUpdate('presets:created');
      res.status(201).json(preset);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid preset data", details: error.errors });
      }
      console.error("Error creating schedule preset:", error);
      res.status(500).json({ error: "Failed to create schedule preset" });
    }
  });

  // PATCH /api/schedule-presets/:id - Update preset
  app.patch("/api/schedule-presets/:id", async (req, res) => {
    try {
      const partialSchema = insertWorkSchedulePresetSchema.partial();
      const validatedData = partialSchema.parse(req.body);
      const preset = await storage.updateWorkSchedulePreset(req.params.id, validatedData);
      if (!preset) {
        return res.status(404).json({ error: "Preset not found" });
      }
      emitUpdate('presets:updated');
      res.json(preset);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid preset data", details: error.errors });
      }
      console.error("Error updating schedule preset:", error);
      res.status(500).json({ error: "Failed to update schedule preset" });
    }
  });

  // DELETE /api/schedule-presets/:id - Delete preset
  app.delete("/api/schedule-presets/:id", async (req, res) => {
    try {
      const success = await storage.deleteWorkSchedulePreset(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Preset not found" });
      }
      emitUpdate('presets:deleted');
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting schedule preset:", error);
      res.status(500).json({ error: "Failed to delete schedule preset" });
    }
  });

  // Convenio Routes
  
  // GET /api/convenios - List convenios
  app.get("/api/convenios", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { activeOnly } = req.query;
      const conveniosList = await storage.getConvenios(clinicId, activeOnly === 'true');
      res.json(conveniosList);
    } catch (error) {
      console.error("Error fetching convenios:", error);
      res.status(500).json({ error: "Failed to fetch convenios" });
    }
  });

  // GET /api/convenios/:id - Get single convenio
  app.get("/api/convenios/:id", async (req, res) => {
    try {
      const convenio = await storage.getConvenio(req.params.id);
      if (!convenio) {
        return res.status(404).json({ error: "Convenio not found" });
      }
      res.json(convenio);
    } catch (error) {
      console.error("Error fetching convenio:", error);
      res.status(500).json({ error: "Failed to fetch convenio" });
    }
  });

  // GET /api/convenios/:id/usage-count - Get usage count for a convenio
  app.get("/api/convenios/:id/usage-count", async (req, res) => {
    try {
      const count = await storage.getConvenioUsageCount(req.params.id);
      res.json({ count });
    } catch (error) {
      console.error("Error fetching convenio usage count:", error);
      res.status(500).json({ error: "Failed to fetch usage count" });
    }
  });

  // GET /api/convenios/:id/appointments - Get appointments for a convenio with optional date range
  app.get("/api/convenios/:id/appointments", async (req, res) => {
    try {
      const { startDate, endDate } = req.query;
      const appointments = await storage.getConvenioAppointments(
        req.params.id,
        startDate as string | undefined,
        endDate as string | undefined
      );
      res.json(appointments);
    } catch (error) {
      console.error("Error fetching convenio appointments:", error);
      res.status(500).json({ error: "Failed to fetch appointments" });
    }
  });

  // POST /api/convenios - Create new convenio
  app.post("/api/convenios", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;

      if (clinicId) {
        const clinic = await storage.getClinic(clinicId);
        if (clinic && clinic.maxConvenios && clinic.maxConvenios > 0 && clinic.maxConvenios < 999) {
          const existingConvenios = await storage.getConvenios(clinicId);
          const activeCount = existingConvenios.filter(c => c.isActive).length;
          if (activeCount >= clinic.maxConvenios) {
            const planName = clinic.planTier === 'basic' ? 'Básico' : clinic.planTier === 'premium' ? 'Premium' : 'Enterprise';
            return res.status(403).json({
              error: "PLAN_LIMIT_REACHED",
              message: `Limite de convênios atingido. Seu plano ${planName} permite no máximo ${clinic.maxConvenios} convênio(s).`,
              limit: clinic.maxConvenios,
              current: activeCount,
              planTier: clinic.planTier
            });
          }
        }
      }

      const validatedData = insertConvenioSchema.parse({ ...req.body, clinicId });
      const convenio = await storage.createConvenio(validatedData);
      emitUpdate('convenios:created');
      res.status(201).json(convenio);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid convenio data", details: error.errors });
      }
      console.error("Error creating convenio:", error);
      res.status(500).json({ error: "Failed to create convenio" });
    }
  });

  // PATCH /api/convenios/:id - Update convenio
  app.patch("/api/convenios/:id", async (req, res) => {
    try {
      const partialSchema = insertConvenioSchema.partial();
      const validatedData = partialSchema.parse(req.body);
      const convenio = await storage.updateConvenio(req.params.id, validatedData);
      if (!convenio) {
        return res.status(404).json({ error: "Convenio not found" });
      }
      emitUpdate('convenios:updated');
      res.json(convenio);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid convenio data", details: error.errors });
      }
      console.error("Error updating convenio:", error);
      res.status(500).json({ error: "Failed to update convenio" });
    }
  });

  // DELETE /api/convenios/:id - Delete convenio
  app.delete("/api/convenios/:id", async (req, res) => {
    try {
      const success = await storage.deleteConvenio(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Convenio not found" });
      }
      emitUpdate('convenios:deleted');
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting convenio:", error);
      res.status(500).json({ error: "Failed to delete convenio" });
    }
  });

  // Doctor Availability Routes
  
  // GET /api/availability - Get available time slots for a doctor on a date
  app.get("/api/availability", async (req, res) => {
    try {
      const { doctorId, date, duration, overrideStart, overrideEnd } = req.query;
      if (!doctorId || !date) {
        return res.status(400).json({ error: "doctorId and date are required" });
      }
      let durationMinutes = duration ? parseInt(duration as string) : 30;
      if (isNaN(durationMinutes) || durationMinutes < 5 || durationMinutes > 480) {
        durationMinutes = 30;
      }
      const availability = await storage.getDoctorAvailability(
        doctorId as string, 
        date as string, 
        durationMinutes,
        overrideStart as string | undefined,
        overrideEnd as string | undefined
      );
      res.json(availability);
    } catch (error) {
      console.error("Error fetching availability:", error);
      res.status(500).json({ error: "Failed to fetch availability" });
    }
  });

  // Waiting List Routes
  
  // GET /api/waitlist - List waiting list entries
  app.get("/api/waitlist", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { doctorId } = req.query;
      const entries = await storage.getWaitingList(clinicId, doctorId as string | undefined);
      res.json(entries);
    } catch (error) {
      console.error("Error fetching waiting list:", error);
      res.status(500).json({ error: "Failed to fetch waiting list" });
    }
  });

  // Lock to prevent concurrent retry processing and track in-flight sends
  let retryInProgress = false;
  const sendingNotifications = new Set<string>();

  // GET /api/waitlist/notifications - Get pending notifications (MUST be before :id route)
  app.get("/api/waitlist/notifications", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const notifications = await storage.getPendingNotifications(clinicId);
      res.json(notifications);

      // Fire-and-forget: retry sending for any pending notifications without a WhatsApp message
      if (retryInProgress) return;
      retryInProgress = true;
      (async () => {
        try {
          const pendingOnly = notifications.filter(n => n.status === 'pending');
          if (pendingOnly.length === 0) return;
          const effectiveClinicId = clinicId || undefined;
          let config = await storage.getWhatsappApiConfig(effectiveClinicId);
          if (!config) config = await storage.getFirstWhatsappApiConfig();
          if (!config || !config.isActive || !config.autoSendOnAvailability) return;

          const MAX_RETRIES = 3;
          let sentCount = 0;
          for (const notification of pendingOnly) {
            try {
              if (sendingNotifications.has(notification.id)) continue;
              const alreadySent = await storage.getWhatsappMessageByNotificationId(notification.id);
              if (alreadySent && alreadySent.status === 'sent') continue;
              const attemptCount = await storage.getWhatsappMessageCountByNotificationId(notification.id);
              if (attemptCount >= MAX_RETRIES) {
                console.log(`[WhatsApp Retry] Max retries (${MAX_RETRIES}) reached for ${notification.patientName}, skipping`);
                continue;
              }
              sendingNotifications.add(notification.id);
              console.log(`[WhatsApp Retry] Sending to ${notification.patientName} (${notification.contactPhone}) for ${notification.availableDate} ${notification.availableTime} (attempt ${attemptCount + 1}/${MAX_RETRIES})`);
              const result = await processWaitlistNotification(storage, notification, notification.clinicId || effectiveClinicId);
              sendingNotifications.delete(notification.id);
              if (result.success) {
                sentCount++;
              }
            } catch (err) {
              sendingNotifications.delete(notification.id);
              console.error(`[WhatsApp Retry] Error for ${notification.patientName}:`, err);
            }
          }
          if (sentCount > 0) {
            emitUpdate('notifications:updated');
          }
        } catch (retryErr) {
          console.error("[WhatsApp Retry] Background retry error:", retryErr);
        } finally {
          retryInProgress = false;
        }
      })();
    } catch (error) {
      console.error("Error fetching notifications:", error);
      res.status(500).json({ error: "Failed to fetch notifications" });
    }
  });

  // GET /api/waitlist/availability - Check availability for all active waitlist entries
  app.get("/api/waitlist/availability", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const results = await storage.checkAllWaitlistAvailability(clinicId);
      res.json(results);
    } catch (error) {
      console.error("Error checking waitlist availability:", error);
      res.status(500).json({ error: "Failed to check waitlist availability" });
    }
  });

  // GET /api/waitlist/:id - Get single waiting list entry
  app.get("/api/waitlist/:id", async (req, res) => {
    try {
      const entry = await storage.getWaitingListEntry(req.params.id);
      if (!entry) {
        return res.status(404).json({ error: "Waiting list entry not found" });
      }
      res.json(entry);
    } catch (error) {
      console.error("Error fetching waiting list entry:", error);
      res.status(500).json({ error: "Failed to fetch waiting list entry" });
    }
  });

  // POST /api/waitlist - Add to waiting list
  app.post("/api/waitlist", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const validatedData = insertWaitingListSchema.parse({ ...req.body, clinicId });
      const entry = await storage.createWaitingListEntry(validatedData);
      emitUpdate('waitlist:created');
      res.status(201).json(entry);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid waiting list data", details: error.errors });
      }
      console.error("Error creating waiting list entry:", error);
      res.status(500).json({ error: "Failed to create waiting list entry" });
    }
  });

  // PATCH /api/waitlist/:id - Update waiting list entry
  app.patch("/api/waitlist/:id", async (req, res) => {
    try {
      const entry = await storage.updateWaitingListEntry(req.params.id, req.body);
      if (!entry) {
        return res.status(404).json({ error: "Waiting list entry not found" });
      }
      if (req.body.status === 'scheduled' || req.body.status === 'cancelled') {
        await storage.dismissNotificationsForWaitlistEntry(req.params.id);
        emitUpdate('notifications:updated');
      }
      emitUpdate('waitlist:updated');
      res.json(entry);
    } catch (error) {
      console.error("Error updating waiting list entry:", error);
      res.status(500).json({ error: "Failed to update waiting list entry" });
    }
  });

  // DELETE /api/waitlist/:id - Remove from waiting list
  app.delete("/api/waitlist/:id", async (req, res) => {
    try {
      const success = await storage.deleteWaitingListEntry(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Waiting list entry not found" });
      }
      emitUpdate('waitlist:deleted');
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting waiting list entry:", error);
      res.status(500).json({ error: "Failed to delete waiting list entry" });
    }
  });

  // Waitlist Notification Routes
  
  const syncingWaitlistIds = new Set<string>();
  
  // POST /api/waitlist/notifications/sync - Create notifications for entries with availability
  app.post("/api/waitlist/notifications/sync", async (req, res) => {
    const idsToProcess: string[] = [];
    try {
      const { availabilities } = req.body; // Array of { waitlistId, date, time, doctorId, doctorName }
      
      if (!Array.isArray(availabilities)) {
        return res.status(400).json({ error: "availabilities must be an array" });
      }
      
      const candidates = availabilities
        .map(a => a.waitlistId as string)
        .filter(id => !syncingWaitlistIds.has(id));
      
      if (candidates.length === 0) {
        return res.json({ created: 0, sent: 0, skipped: true });
      }
      
      idsToProcess.push(...candidates);
      for (const id of idsToProcess) {
        syncingWaitlistIds.add(id);
      }
      
      const filteredAvailabilities = availabilities.filter(a => idsToProcess.includes(a.waitlistId));
      
      const createdNotifications = [];
      
      for (const avail of filteredAvailabilities) {
        const entry = await storage.getWaitingListEntry(avail.waitlistId);
        if (!entry || entry.status !== 'waiting') continue;
        
        // Check if the doctor has an active break covering this time slot
        const isDuringBreak = await storage.isTimeDuringBreak(avail.doctorId || entry.doctorId, avail.date, avail.time);
        if (isDuringBreak) continue;
        
        // Check if notification already exists for this exact slot (any status)
        const exists = await storage.notificationExists(avail.waitlistId, avail.date, avail.time);
        
        if (!exists) {
          const notification = await storage.createNotification({
            clinicId: entry.clinicId || undefined,
            waitingListId: entry.id,
            patientName: entry.patientName,
            contactPhone: entry.contactPhone,
            doctorId: avail.doctorId || entry.doctorId,
            doctorName: avail.doctorName || entry.doctorName,
            specialty: entry.specialty || undefined,
            availableDate: avail.date,
            availableTime: avail.time,
            status: 'pending'
          });
          createdNotifications.push(notification);
        }
      }
      
      if (createdNotifications.length > 0) {
        emitUpdate('notifications:updated');
      }
      
      // Auto-send WhatsApp only for newly created notifications to avoid duplicates
      let sentCount = 0;
      for (const notification of createdNotifications) {
        try {
          if (sendingNotifications.has(notification.id)) continue;
          const clinicId = notification.clinicId || undefined;
          const config = await storage.getWhatsappApiConfig(clinicId);
          if (!config || !config.isActive || !config.autoSendOnAvailability) continue;

          const alreadySent = await storage.getWhatsappMessageByNotificationId(notification.id);
          if (alreadySent) continue;

          sendingNotifications.add(notification.id);
          console.log(`[WhatsApp Auto Sync] Sending to ${notification.patientName} (${notification.contactPhone}) for ${notification.availableDate} ${notification.availableTime}`);
          await processWaitlistNotification(storage, notification, clinicId);
          sendingNotifications.delete(notification.id);
          sentCount++;
        } catch (whatsappError) {
          sendingNotifications.delete(notification.id);
          console.error("[WhatsApp Auto Sync] Error:", whatsappError);
        }
      }
      
      if (sentCount > 0) {
        emitUpdate('notifications:updated');
      }
      
      res.json({ created: createdNotifications.length, sent: sentCount });
    } catch (error) {
      console.error("Error syncing notifications:", error);
      res.status(500).json({ error: "Failed to sync notifications" });
    } finally {
      for (const id of idsToProcess) {
        syncingWaitlistIds.delete(id);
      }
    }
  });
  
  // POST /api/waitlist/notifications/:id/confirm - Confirm a notification (slot taken)
  app.post("/api/waitlist/notifications/:id/confirm", async (req, res) => {
    try {
      const notification = await storage.confirmNotification(req.params.id);
      if (!notification) {
        return res.status(404).json({ error: "Notification not found" });
      }
      // Mark the waiting list entry as scheduled
      await storage.updateWaitingListEntry(notification.waitingListId, { status: 'scheduled' });
      emitUpdate('notifications:updated');
      res.json(notification);
    } catch (error) {
      console.error("Error confirming notification:", error);
      res.status(500).json({ error: "Failed to confirm notification" });
    }
  });

  // POST /api/waitlist/notifications/:id/dismiss - Dismiss a notification
  app.post("/api/waitlist/notifications/:id/dismiss", async (req, res) => {
    try {
      const notification = await storage.dismissNotification(req.params.id);
      if (!notification) {
        return res.status(404).json({ error: "Notification not found" });
      }
      emitUpdate('notifications:updated');
      res.json(notification);
    } catch (error) {
      console.error("Error dismissing notification:", error);
      res.status(500).json({ error: "Failed to dismiss notification" });
    }
  });

  // Trigger waitlist check when appointment is cancelled
  app.post("/api/appointments/:id/cancel", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const appointment = await storage.getAppointment(req.params.id);
      if (!appointment) {
        return res.status(404).json({ error: "Agendamento não encontrado" });
      }
      
      // Get the doctor to find their ID
      const teamMembers = await storage.getTeamMembers(clinicId);
      const doctor = teamMembers.find(m => m.name === appointment.doctor);
      
      // Update appointment to cancelled
      const updated = await storage.updateAppointment(req.params.id, { status: 'cancelled' });
      
      // Check for waiting list entries that could take this slot
      if (doctor) {
        const createdNotifications = await storage.checkAndCreateWaitlistNotifications(doctor.id, appointment.date, appointment.time);
        for (const notification of createdNotifications) {
          try {
            if (sendingNotifications.has(notification.id)) continue;
            sendingNotifications.add(notification.id);
            console.log(`[WhatsApp Auto] Sending to ${notification.patientName} (${notification.contactPhone}) for slot ${appointment.date} ${appointment.time}`);
            await processWaitlistNotification(storage, notification, clinicId);
            sendingNotifications.delete(notification.id);
          } catch (whatsappError) {
            sendingNotifications.delete(notification.id);
            console.error("[WhatsApp Auto] Error:", whatsappError);
          }
        }
      }
      
      emitUpdate('appointments:updated');
      res.json(updated);
    } catch (error) {
      console.error("Error cancelling appointment:", error);
      res.status(500).json({ error: "Failed to cancel appointment" });
    }
  });

  // Client Routes
  
  // GET /api/clients - Search clients by name or phone
  app.get("/api/clients", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { search } = req.query;
      if (search && typeof search === 'string') {
        const clients = await storage.searchClients(clinicId, search);
        return res.json(clients);
      }
      const clients = await storage.getClients(clinicId);
      res.json(clients);
    } catch (error) {
      console.error("Error fetching clients:", error);
      res.status(500).json({ error: "Failed to fetch clients" });
    }
  });

  // GET /api/clients/:id - Get single client
  app.get("/api/clients/:id", async (req, res) => {
    try {
      const client = await storage.getClient(req.params.id);
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }
      res.json(client);
    } catch (error) {
      console.error("Error fetching client:", error);
      res.status(500).json({ error: "Failed to fetch client" });
    }
  });

  // GET /api/clients/:id/history - Get client appointment history
  app.get("/api/clients/:id/history", async (req, res) => {
    try {
      const client = await storage.getClient(req.params.id);
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }
      const history = await storage.getClientHistory(req.params.id);
      res.json(history);
    } catch (error) {
      console.error("Error fetching client history:", error);
      res.status(500).json({ error: "Failed to fetch client history" });
    }
  });

  // POST /api/clients - Create new client
  app.post("/api/clients", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const validatedData = insertClientSchema.parse({ ...req.body, clinicId });
      const client = await storage.createClient(validatedData);
      emitUpdate('clients:created');
      res.status(201).json(client);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid client data", details: error.errors });
      }
      console.error("Error creating client:", error);
      res.status(500).json({ error: "Failed to create client" });
    }
  });

  // PATCH /api/clients/:id - Update client
  app.patch("/api/clients/:id", async (req, res) => {
    try {
      const partialSchema = insertClientSchema.partial();
      const validatedData = partialSchema.parse(req.body);
      const client = await storage.updateClient(req.params.id, validatedData);
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }
      emitUpdate('clients:updated');
      res.json(client);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid client data", details: error.errors });
      }
      console.error("Error updating client:", error);
      res.status(500).json({ error: "Failed to update client" });
    }
  });

  // Patient Notes Routes
  
  // GET /api/clients/:clientId/notes - Get patient notes
  app.get("/api/clients/:clientId/notes", async (req, res) => {
    try {
      const client = await storage.getClient(req.params.clientId);
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }
      const notes = await storage.getPatientNotes(req.params.clientId);
      res.json(notes);
    } catch (error) {
      console.error("Error fetching patient notes:", error);
      res.status(500).json({ error: "Failed to fetch patient notes" });
    }
  });

  // POST /api/clients/:clientId/notes - Create patient note
  app.post("/api/clients/:clientId/notes", async (req, res) => {
    try {
      const client = await storage.getClient(req.params.clientId);
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }
      const validatedData = insertPatientNoteSchema.parse({
        ...req.body,
        clientId: req.params.clientId
      });
      const note = await storage.createPatientNote(validatedData);
      emitUpdate('notes:created');
      res.status(201).json(note);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid patient note data", details: error.errors });
      }
      console.error("Error creating patient note:", error);
      res.status(500).json({ error: "Failed to create patient note" });
    }
  });

  // PATCH /api/clients/:clientId/notes/:id - Update patient note
  app.patch("/api/clients/:clientId/notes/:id", async (req, res) => {
    try {
      const partialSchema = insertPatientNoteSchema.partial();
      const validatedData = partialSchema.parse(req.body);
      const note = await storage.updatePatientNote(req.params.id, validatedData);
      if (!note) {
        return res.status(404).json({ error: "Patient note not found" });
      }
      emitUpdate('notes:updated');
      res.json(note);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid patient note data", details: error.errors });
      }
      console.error("Error updating patient note:", error);
      res.status(500).json({ error: "Failed to update patient note" });
    }
  });

  // DELETE /api/clients/:clientId/notes/:id - Delete patient note
  app.delete("/api/clients/:clientId/notes/:id", async (req, res) => {
    try {
      const success = await storage.deletePatientNote(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Patient note not found" });
      }
      emitUpdate('notes:deleted');
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting patient note:", error);
      res.status(500).json({ error: "Failed to delete patient note" });
    }
  });

  // Medical Documents Routes
  
  // GET /api/medical-documents/download/:id - Download a specific document's file data (must be before :clientId route)
  app.get("/api/medical-documents/download/:id", async (req, res) => {
    try {
      const document = await storage.getMedicalDocumentById(req.params.id);
      if (!document) {
        return res.status(404).json({ error: "Documento não encontrado" });
      }
      if (!document.fileData) {
        return res.status(404).json({ error: "Arquivo não encontrado" });
      }
      res.json({ fileData: document.fileData, mimeType: document.mimeType, fileName: document.fileName });
    } catch (error) {
      console.error("Error downloading medical document:", error);
      res.status(500).json({ error: "Erro ao baixar documento médico" });
    }
  });

  // GET /api/medical-documents/:clientId - Get medical documents for a client (without fileData for performance)
  app.get("/api/medical-documents/:clientId", async (req, res) => {
    try {
      const documents = await storage.getMedicalDocuments(req.params.clientId);
      const documentsWithoutFileData = documents.map(({ fileData, ...rest }) => ({
        ...rest,
        hasFile: !!fileData,
      }));
      res.json(documentsWithoutFileData);
    } catch (error) {
      console.error("Error fetching medical documents:", error);
      res.status(500).json({ error: "Erro ao buscar documentos médicos" });
    }
  });

  // POST /api/medical-documents - Create medical document
  app.post("/api/medical-documents", async (req, res) => {
    try {
      const validatedData = insertMedicalDocumentSchema.parse(req.body);
      const document = await storage.createMedicalDocument(validatedData);
      emitUpdate('documents:created');
      res.status(201).json(document);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Dados de documento inválidos", details: error.errors });
      }
      console.error("Error creating medical document:", error);
      res.status(500).json({ error: "Erro ao criar documento médico" });
    }
  });

  // DELETE /api/medical-documents/:id - Delete medical document
  app.delete("/api/medical-documents/:id", async (req, res) => {
    try {
      const success = await storage.deleteMedicalDocument(req.params.id);
      if (!success) {
        return res.status(404).json({ error: "Documento não encontrado" });
      }
      emitUpdate('documents:deleted');
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting medical document:", error);
      res.status(500).json({ error: "Erro ao excluir documento médico" });
    }
  });

  // Attendance Records Routes

  // GET /api/attendance-records/count-sessions/:clientId - Count completed psychology sessions for a patient
  app.get("/api/attendance-records/count-sessions/:clientId", async (req, res) => {
    try {
      const clientId = req.params.clientId;
      const currentAppointmentId = req.query.currentAppointmentId as string | undefined;
      const allAppointments = await storage.getAppointments(undefined, undefined, undefined, undefined, clientId);
      const psychologyAppointmentIds = allAppointments
        .filter(a => a.specialty?.toLowerCase() === 'psicologia')
        .map(a => a.id);
      
      if (psychologyAppointmentIds.length === 0) {
        return res.json({ count: 0 });
      }
      
      const records = await storage.getAttendanceRecordsByClientId(clientId);
      // Only count sessions that belong to COMPLETED psychology appointments (exclude current)
      const completedPsychologyAppointmentIds = allAppointments
        .filter(a => a.specialty?.toLowerCase() === 'psicologia' && a.status === 'completed' && a.id !== (currentAppointmentId || undefined))
        .map(a => a.id);
      const psychologySessions = records.filter(r => 
        completedPsychologyAppointmentIds.includes(r.appointmentId)
      );
      res.json({ count: psychologySessions.length });
    } catch (error) {
      res.status(500).json({ message: "Error counting sessions" });
    }
  });

  // GET /api/attendance-records/last-session/:clientId - Get last psychology session record for a patient
  app.get("/api/attendance-records/last-session/:clientId", async (req, res) => {
    try {
      const clientId = req.params.clientId;
      const allAppointments = await storage.getAppointments(undefined, undefined, undefined, undefined, clientId);
      const psychologyAppointments = allAppointments
        .filter(a => a.specialty?.toLowerCase() === 'psicologia' && a.status === 'completed')
        .sort((a, b) => {
          const dateCompare = b.date.localeCompare(a.date);
          if (dateCompare !== 0) return dateCompare;
          return (b.time || '').localeCompare(a.time || '');
        });
      
      if (psychologyAppointments.length === 0) {
        return res.json(null);
      }

      const records = await storage.getAttendanceRecordsByClientId(clientId);
      for (const apt of psychologyAppointments) {
        const record = records.find(r => r.appointmentId === apt.id);
        if (record) {
          return res.json(record);
        }
      }
      
      res.json(null);
    } catch (error) {
      res.status(500).json({ message: "Error fetching last session" });
    }
  });

  // GET /api/attendance-records/:appointmentId - Get attendance record for an appointment
  app.get("/api/attendance-records/:appointmentId", async (req, res) => {
    try {
      const record = await storage.getAttendanceRecord(req.params.appointmentId);
      if (!record) {
        return res.status(404).json({ error: "Registro de atendimento não encontrado" });
      }
      res.json(record);
    } catch (error) {
      console.error("Error fetching attendance record:", error);
      res.status(500).json({ error: "Erro ao buscar registro de atendimento" });
    }
  });

  // POST /api/attendance-records - Create attendance record
  app.post("/api/attendance-records", async (req, res) => {
    try {
      const createSchema = insertAttendanceRecordSchema.extend({
        startedAt: z.union([z.date(), z.string().transform(s => new Date(s))]).optional().nullable(),
        finishedAt: z.union([z.date(), z.string().transform(s => new Date(s))]).optional().nullable(),
      });
      const validatedData = createSchema.parse(req.body);
      const record = await storage.createAttendanceRecord(validatedData);
      emitUpdate('attendance:created');
      res.status(201).json(record);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Dados de atendimento inválidos", details: error.errors });
      }
      console.error("Error creating attendance record:", error);
      res.status(500).json({ error: "Erro ao criar registro de atendimento" });
    }
  });

  // PUT/PATCH /api/attendance-records/:id - Update attendance record
  app.put("/api/attendance-records/:id", async (req, res) => {
    try {
      const updateSchema = insertAttendanceRecordSchema.partial().extend({
        startedAt: z.union([z.date(), z.string().transform(s => new Date(s))]).optional().nullable(),
        finishedAt: z.union([z.date(), z.string().transform(s => new Date(s))]).optional().nullable(),
      });
      const validatedData = updateSchema.parse(req.body);
      const record = await storage.updateAttendanceRecord(req.params.id, validatedData);
      if (!record) {
        return res.status(404).json({ error: "Registro de atendimento não encontrado" });
      }
      emitUpdate('attendance:updated');
      res.json(record);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Dados de atendimento inválidos", details: error.errors });
      }
      console.error("Error updating attendance record:", error);
      res.status(500).json({ error: "Erro ao atualizar registro de atendimento" });
    }
  });

  app.patch("/api/attendance-records/:id", async (req, res) => {
    try {
      const updateSchema = insertAttendanceRecordSchema.partial().extend({
        startedAt: z.union([z.date(), z.string().transform(s => new Date(s))]).optional().nullable(),
        finishedAt: z.union([z.date(), z.string().transform(s => new Date(s))]).optional().nullable(),
      });
      const validatedData = updateSchema.parse(req.body);
      const record = await storage.updateAttendanceRecord(req.params.id, validatedData);
      if (!record) {
        return res.status(404).json({ error: "Registro de atendimento não encontrado" });
      }
      emitUpdate('attendance:updated');
      res.json(record);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Dados de atendimento inválidos", details: error.errors });
      }
      console.error("Error updating attendance record:", error);
      res.status(500).json({ error: "Erro ao atualizar registro de atendimento" });
    }
  });

  const psychologyProgressCache = new Map<string, { data: any; sessionCount: number; timestamp: number }>();

  // POST /api/psychology-progress/:clientId - Analyze psychology progress with AI
  app.post("/api/psychology-progress/:clientId", aiLimiter, async (req, res) => {
    if (!req.session?.user) {
      return res.status(401).json({ error: "Não autenticado" });
    }

    try {
      const { clientId } = req.params;
      const clinicId = req.session.user.clinicId;

      console.log(`[psychology-progress] clientId=${clientId} clinicId=${clinicId} user=${req.session.user.username}`);

      let psychAiConfig: AiConfig | null = null;
      if (clinicId) {
        const clinic = await storage.getClinic(clinicId);
        console.log(`[psychology-progress] clinic found=${!!clinic} hasToken=${!!clinic?.aiPsychologyToken} provider=${clinic?.aiPsychologyProvider}`);
        if (clinic?.aiPsychologyToken) {
          psychAiConfig = { provider: clinic.aiPsychologyProvider || 'gemini', token: clinic.aiPsychologyToken, model: clinic.aiPsychologyModel || undefined, baseUrl: clinic.aiPsychologyBaseUrl || undefined };
        }
      }
      if (!psychAiConfig) {
        console.log(`[psychology-progress] no AI config found for clinicId=${clinicId}`);
        return res.status(400).json({ error: "Token de IA para psicologia não configurado. Solicite ao administrador master." });
      }

      const allRecords = await storage.getAttendanceRecordsByClientId(clientId);
      const psychologyRecords = allRecords.filter(r => r.recordType === 'psicologia');

      console.log(`[psychology-progress] total records=${allRecords.length} psychology records=${psychologyRecords.length}`);

      if (psychologyRecords.length === 0) {
        return res.status(400).json({ error: "Nenhum registro psicológico encontrado" });
      }

      // Filter out sessions with no clinical data (all fields null/empty)
      const clinicalFields = ['demandDescription','mainComplaint','emotionalState','moodAppearance','cognitiveAssessment','behavioralObservations','familyDynamics','socialRelationships','riskAssessment','therapeuticTechniques','therapeuticObjectives','sessionEvolution','diagnosis','treatmentPlan','homeworkAssignments','observations'] as const;
      const recordsWithData = psychologyRecords.filter(r =>
        clinicalFields.some(field => r[field] && String(r[field]).trim().length > 0)
      );

      console.log(`[psychology-progress] records with data=${recordsWithData.length}`);

      if (recordsWithData.length === 0) {
        return res.status(400).json({ error: "Nenhuma sessão com dados clínicos preenchidos encontrada. Preencha ao menos uma sessão para gerar a análise." });
      }

      const cached = psychologyProgressCache.get(clientId);
      const cacheValidDuration = 24 * 60 * 60 * 1000;
      if (cached && cached.sessionCount === recordsWithData.length && (Date.now() - cached.timestamp) < cacheValidDuration) {
        return res.json(cached.data);
      }

      const credits = await storage.useRecordingCredit(clinicId);
      if (!credits) {
        return res.status(400).json({ error: "Sem créditos disponíveis" });
      }

      const sessionsData = recordsWithData.map((r, index) => ({
        sessionNumber: r.sessionNumber || (index + 1),
        demandDescription: r.demandDescription || '',
        mainComplaint: r.mainComplaint || '',
        emotionalState: r.emotionalState || '',
        moodAppearance: r.moodAppearance || '',
        cognitiveAssessment: r.cognitiveAssessment || '',
        behavioralObservations: r.behavioralObservations || '',
        familyDynamics: r.familyDynamics || '',
        socialRelationships: r.socialRelationships || '',
        riskAssessment: r.riskAssessment || '',
        therapeuticTechniques: r.therapeuticTechniques || '',
        therapeuticObjectives: r.therapeuticObjectives || '',
        diagnosis: r.diagnosis || '',
        treatmentPlan: r.treatmentPlan || '',
        sessionEvolution: r.sessionEvolution || '',
        homeworkAssignments: r.homeworkAssignments || '',
        observations: r.observations || '',
        date: r.createdAt,
      }));

      const prompt = `Você é um psicólogo clínico especialista em análise de progresso terapêutico. Analise os dados das sessões de psicologia abaixo e forneça uma avaliação clínica completa.

${recordsWithData.length === 1 ? 'ATENÇÃO: Há apenas 1 sessão com dados clínicos registrada. Faça a análise com os dados disponíveis, mas note que é uma avaliação inicial.' : `DADOS DE ${recordsWithData.length} SESSÕES COM INFORMAÇÕES CLÍNICAS.`}

DADOS DAS SESSÕES:
${JSON.stringify(sessionsData, null, 2)}

Analise TODOS os campos de cada sessão: sessionNumber, demandDescription, mainComplaint, emotionalState, moodAppearance, cognitiveAssessment, behavioralObservations, familyDynamics, socialRelationships, riskAssessment, therapeuticTechniques, therapeuticObjectives, diagnosis, treatmentPlan, sessionEvolution, homeworkAssignments, observations.

INSTRUÇÕES IMPORTANTES PARA OS SCORES:

1. "overallProgress" (0-100): Nível geral de bem-estar e funcionamento psicológico ATUAL do paciente. NÃO é o quanto ele melhorou, mas sim ONDE ele está agora. Exemplos calibrados:
   - Paciente em crise aguda (ideação suicida, surto, incapacidade funcional): 10-20%
   - Paciente com transtorno severo em início de tratamento (dependência ativa, comprometimento grave): 25-40%
   - Paciente com quadro moderado, funcional mas com sofrimento significativo: 40-55%
   - Paciente em evolução positiva, com ganhos terapêuticos visíveis: 55-70%
   - Paciente com bom funcionamento, manutenção de ganhos: 70-85%

2. "emotionalEvolution" (0-10 por sessão): Estado emocional observado EM CADA SESSÃO. Paciente ansioso mas funcional: 4-5. Paciente em sofrimento moderado: 3-4. Use a mesma escala calibrada acima adaptada para 0-10.

3. "areas" com "score" (0-100): NÍVEL ATUAL DE FUNCIONAMENTO em cada área. O score deve refletir como o paciente está AGORA naquela dimensão:
   - Score 15-30%: Comprometimento severo (ex: dívidas graves com incapacidade de gestão, relações rompidas, impulsos sem controle)
   - Score 30-50%: Comprometimento moderado (ex: dificuldade financeira mas ciente, relações tensas mas existentes, algum controle parcial)
   - Score 50-65%: Funcionamento razoável com dificuldades pontuais
   - Score 65-80%: Bom funcionamento com ajustes necessários
   - Score 80-100%: Funcionamento saudável/ótimo

   IMPORTANTE: Os scores das áreas devem ser COERENTES entre si e com o quadro clínico:
   - Se o paciente tem dependência de jogo ATIVA com dívidas, "Controle de Impulsos" e "Manejo Financeiro" devem refletir a gravidade real (15-30%)
   - Se busca ajuda e tem consciência do problema, "Motivação para Mudança" deve ser mais alta (45-60%)
   - A diferença entre áreas deve fazer sentido clínico

4. "status" das áreas:
${recordsWithData.length === 1 ? `   - Com APENAS 1 SESSÃO COM DADOS, use status que indica a GRAVIDADE ATUAL da área:
     - "crítico": área com comprometimento severo que requer atenção prioritária (score abaixo de 30%)
     - "atenção": área com comprometimento moderado (score 30-50%)
     - "adequado": área com funcionamento razoável ou bom (score acima de 50%)` : `   - Com MÚLTIPLAS SESSÕES COM DADOS, compare a evolução entre sessões:
     - "melhorando": houve progresso visível entre as sessões
     - "estável": sem mudança significativa entre sessões (use com parcimônia — pacientes com quadro ativo raramente ficam estáveis em TODAS as áreas)
     - "piorando": houve regressão entre sessões
     - "crítico": área com comprometimento severo independente da tendência (score abaixo de 30%)
     - "atenção": área com comprometimento moderado (score 30-50%)
     
     IMPORTANTE: Evite classificar TODAS as áreas como "estável". Considere o estágio do tratamento, a gravidade do quadro e as nuances de cada área.`}

5. "therapeuticAdherence" (0-100): Baseado na presença, cumprimento de tarefas, engajamento. Paciente que comparece e se engaja: mínimo 60%.

Retorne APENAS um objeto JSON válido com esta estrutura exata:
{
  "overallProgress": (número de 0 a 100 — nível atual de funcionamento),
  "sessionCount": (número total de sessões),
  "summary": "(resumo clínico do estado atual do paciente em português, 2-3 frases objetivas)",
  "narration": "(texto completo para narração em áudio, avaliação técnica detalhada com 3 a 5 parágrafos em português, linguagem profissional clínica, referenciando dados concretos das sessões e justificando cada avaliação)",
  "emotionalEvolution": [
    { "session": 1, "score": (0-10), "label": "Sessão 1" }
  ],
  "areas": [
    { "name": "(nome da área)", "score": (0-100), "status": "${recordsWithData.length === 1 ? 'crítico|atenção|adequado' : 'melhorando|estável|piorando|crítico|atenção'}" }
  ],
  "strengths": ["(pontos fortes observados no paciente)"],
  "improvements": ["(áreas que necessitam maior atenção terapêutica)"],
  "riskLevel": "baixo|moderado|alto",
  "therapeuticAdherence": (número de 0 a 100, mínimo 60 se comparece),
  "recommendations": ["(recomendações terapêuticas específicas e acionáveis)"]
}

Responda APENAS com o JSON, sem texto adicional, sem markdown.`;

      const responseText = await callAi(psychAiConfig, prompt);

      let analysisData;
      try {
        const jsonCleanMatch = responseText.match(/```json\s*([\s\S]*?)```/);
        const jsonText = jsonCleanMatch ? jsonCleanMatch[1].trim() : responseText.trim();
        const jsonMatch = jsonText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          analysisData = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error("No JSON found in AI response");
        }
      } catch (parseError) {
        console.error("Error parsing psychology progress AI response:", parseError);
        return res.status(500).json({ error: "Erro ao processar resposta da IA" });
      }

      psychologyProgressCache.set(clientId, {
        data: analysisData,
        sessionCount: recordsWithData.length,
        timestamp: Date.now(),
      });

      res.json(analysisData);
    } catch (error: any) {
      console.error("[psychology-progress] Error:", error?.message || error);
      const userMessage = error?.message?.includes('insufficient_quota') ? 'Cota da API esgotada. Verifique sua conta OpenAI.'
        : error?.message?.includes('invalid_api_key') || error?.message?.includes('Incorrect API key') ? 'API Key inválida. Verifique o token configurado.'
        : error?.message?.includes('model_not_found') ? 'Modelo não encontrado. Verifique o modelo configurado.'
        : 'Erro ao analisar progresso psicológico';
      res.status(500).json({ error: userMessage });
    }
  });

  app.post("/api/tts", aiLimiter, async (req, res) => {
    if (!req.session?.user) {
      return res.status(401).json({ error: "Não autenticado" });
    }
    const { text } = req.body;
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
      return res.status(400).json({ error: "Texto é obrigatório" });
    }
    try {
      const audioBuffer = await textToSpeech(text, "onyx", "mp3");
      res.set({
        'Content-Type': 'audio/mpeg',
        'Content-Length': audioBuffer.length.toString(),
        'Cache-Control': 'no-cache',
      });
      res.send(audioBuffer);
    } catch (error) {
      console.error("Error generating TTS:", error);
      res.status(500).json({ error: "Erro ao gerar áudio" });
    }
  });

  // Consultation Recording Routes
  
  // Configure multer for audio file uploads
  const audioUpload = multer({ storage: multer.memoryStorage() });
  
  // POST /api/consultation-recordings - Create a new recording
  app.post("/api/consultation-recordings", async (req, res) => {
    try {
      const validatedData = insertConsultationRecordingSchema.parse(req.body);
      const recording = await storage.createConsultationRecording(validatedData);
      emitUpdate('recordings:created');
      res.status(201).json(recording);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Dados de gravação inválidos", details: error.errors });
      }
      console.error("Error creating consultation recording:", error);
      res.status(500).json({ error: "Erro ao criar gravação de consulta" });
    }
  });

  // POST /api/consultation-recordings/transcribe-audio - Upload audio, transcribe, and analyze with AI
  app.post("/api/consultation-recordings/transcribe-audio", aiLimiter, (req, res, next) => {
    audioUpload.single('audio')(req, res, (err) => {
      if (err) {
        console.error("Multer error:", err);
        return res.status(400).json({ error: "Erro no upload do arquivo de áudio: " + err.message });
      }
      next();
    });
  }, async (req, res) => {
    try {
      const audioFile = req.file;
      if (!audioFile) {
        return res.status(400).json({ error: "Arquivo de áudio é obrigatório" });
      }

      const clinicId = req.session?.user?.clinicId;
      let consultAiConfig: AiConfig | null = null;
      if (clinicId) {
        const clinic = await storage.getClinic(clinicId);
        if (clinic?.aiConsultationToken) {
          consultAiConfig = { provider: clinic.aiConsultationProvider || 'gemini', token: clinic.aiConsultationToken, model: clinic.aiConsultationModel || undefined, baseUrl: clinic.aiConsultationBaseUrl || undefined };
        }
      }
      if (!consultAiConfig) {
        return res.status(400).json({ error: "Token de IA para gravação não configurado. Solicite ao administrador master." });
      }

      const { clientId, appointmentId, duration } = req.body;

      const audioBase64 = audioFile.buffer.toString('base64');
      let mimeType = audioFile.mimetype || 'audio/webm';
      const originalMimeType = mimeType;
      if (!mimeType.startsWith('audio/')) {
        mimeType = 'audio/webm';
      }
      const geminiMimeType = mimeType.includes(';') ? mimeType.split(';')[0].trim() : mimeType;
      
      // Validate audio file size - minimum 5KB for valid audio
      if (audioFile.buffer.length < 5000) {
        console.log(`Audio file too small: ${audioFile.buffer.length} bytes`);
        return res.status(400).json({ error: "Arquivo de áudio muito pequeno. Grave por mais tempo." });
      }
      
      console.log(`Processing audio: ${audioFile.buffer.length} bytes, mimetype: ${mimeType}, geminiMimeType: ${geminiMimeType}, original mimetype: ${originalMimeType}`);

      let recording;
      try {
        recording = await storage.createConsultationRecording({
          clientId: clientId || null,
          appointmentId: appointmentId || null,
          audioUrl: `data:${geminiMimeType};base64,${audioBase64}`,
          audioDuration: duration ? parseInt(duration) : null,
          status: 'processing',
        });
      } catch (dbError) {
        console.error("Error creating recording in database:", dbError);
        return res.status(500).json({ error: "Erro ao salvar gravação no banco de dados" });
      }

      let transcriptionText = '';
      try {
        transcriptionText = await callAi(
          consultAiConfig,
          `Transcreva o áudio acima em português brasileiro. Inclua tudo que conseguir entender, mesmo que parcialmente. Use [inaudível] para trechos que não conseguir compreender. Se não houver absolutamente nenhuma fala humana (apenas silêncio total), responda: [AUDIO_VAZIO]. Retorne apenas o texto transcrito.`,
          { mimeType: geminiMimeType, base64: audioBase64 }
        );
      } catch (aiError) {
        console.error("AI transcription error:", aiError);
        await storage.updateConsultationRecording(recording.id, { status: 'error' });
        return res.status(500).json({ error: "Erro ao transcrever áudio com IA" });
      }
      
      console.log(`Transcription result (${transcriptionText.length} chars): "${transcriptionText.substring(0, 200)}"`);
      
      const emptyAudioMarkers = ['[AUDIO_VAZIO]', '[audio vazio]'];
      const isEmptyAudio = !transcriptionText.trim() || 
        emptyAudioMarkers.some(marker => transcriptionText.trim().toLowerCase() === marker.toLowerCase()) ||
        transcriptionText.trim().length < 3;
      
      if (isEmptyAudio) {
        console.log(`Empty audio detected. Transcription: "${transcriptionText}"`);
        await storage.updateConsultationRecording(recording.id, { 
          transcription: transcriptionText || '[áudio sem fala detectada]',
          status: 'completed' 
        });
        return res.status(400).json({ error: "Não foi possível detectar fala no áudio. Verifique seu microfone e grave novamente falando claramente." });
      }

      const analysisPrompt = `Você é um assistente médico especializado em análise de consultas. Analise a seguinte transcrição de uma consulta médica e forneça uma análise estruturada.

Transcrição da consulta:
${transcriptionText}

Por favor, forneça sua análise no seguinte formato JSON:
{
  "ai_summary": "Um resumo conciso da consulta em 2-3 parágrafos",
  "main_complaint": "A queixa principal do paciente",
  "symptoms": "Lista dos sintomas mencionados, separados por vírgula",
  "suggested_diagnosis": "Possíveis diagnósticos baseados nos sintomas descritos",
  "suggested_treatment": "Sugestões de tratamento ou próximos passos recomendados",
  "suggested_prescriptions": "Com base no diagnóstico e sintomas identificados, sugira medicamentos comumente prescritos para essa condição. Para cada medicamento, inclua: nome (genérico ou comercial), concentração, posologia e duração. IMPORTANTE: Retorne como STRING DE TEXTO SIMPLES com quebras de linha (\\n), NÃO como array JSON. Exemplo correto: '1. Paracetamol 500mg - Tomar 1 comprimido a cada 6 horas por 3 dias\\n2. Ibuprofeno 400mg - Tomar 1 comprimido a cada 8 horas por 5 dias'. Sempre sugira pelo menos um medicamento sintomático quando houver queixas.",
  "suggested_exams": "Sugira exames laboratoriais ou de imagem que seriam úteis para confirmar o diagnóstico ou investigar melhor a condição. IMPORTANTE: Retorne como STRING DE TEXTO SIMPLES com quebras de linha (\\n). Exemplo: '1. Hemograma completo\\n2. Glicemia de jejum\\n3. Raio-X de tórax'. Se não houver necessidade de exames, retorne string vazia."
}

Responda APENAS com o JSON, sem texto adicional.`;

      let analysisData;
      try {
        const analysisText = await callAi(consultAiConfig, analysisPrompt);
        
        const jsonMatch = analysisText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          analysisData = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error("No JSON found in response");
        }
      } catch (parseError) {
        console.error("Error parsing AI response:", parseError);
        const updatedRecording = await storage.updateConsultationRecording(recording.id, {
          transcription: transcriptionText,
          status: 'completed',
        });
        emitUpdate('recordings:updated');
        return res.json(updatedRecording);
      }

      const updatedRecording = await storage.updateConsultationRecording(recording.id, {
        transcription: transcriptionText,
        aiSummary: sanitizeAiField(analysisData.ai_summary),
        mainComplaint: sanitizeAiField(analysisData.main_complaint),
        symptoms: sanitizeAiField(analysisData.symptoms),
        suggestedDiagnosis: sanitizeAiField(analysisData.suggested_diagnosis),
        suggestedTreatment: sanitizeAiField(analysisData.suggested_treatment),
        suggestedPrescriptions: sanitizeAiField(analysisData.suggested_prescriptions),
        suggestedExams: sanitizeAiField(analysisData.suggested_exams),
        status: 'completed',
      });

      emitUpdate('recordings:updated');
      res.status(201).json(updatedRecording);
    } catch (error) {
      console.error("Error processing audio transcription:", error);
      res.status(500).json({ error: "Erro ao processar transcrição de áudio" });
    }
  });

  // GET /api/consultation-recordings/client/:clientId - Get recordings by client
  app.get("/api/consultation-recordings/client/:clientId", async (req, res) => {
    try {
      const recordings = await storage.getConsultationRecordings(req.params.clientId);
      res.json(recordings);
    } catch (error) {
      console.error("Error fetching consultation recordings:", error);
      res.status(500).json({ error: "Erro ao buscar gravações de consulta" });
    }
  });

  // GET /api/consultation-recordings/:id - Get a recording by ID
  app.get("/api/consultation-recordings/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: "ID inválido" });
      }
      const recording = await storage.getConsultationRecording(id);
      if (!recording) {
        return res.status(404).json({ error: "Gravação não encontrada" });
      }
      res.json(recording);
    } catch (error) {
      console.error("Error fetching consultation recording:", error);
      res.status(500).json({ error: "Erro ao buscar gravação de consulta" });
    }
  });

  // POST /api/consultation-recordings/:id/transcribe - Process transcription with Gemini AI
  app.post("/api/consultation-recordings/:id/transcribe", aiLimiter, async (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: "ID inválido" });
      }

      const clinicId = req.session?.user?.clinicId;
      let consultAiConfig2: AiConfig | null = null;
      if (clinicId) {
        const clinic = await storage.getClinic(clinicId);
        if (clinic?.aiConsultationToken) {
          consultAiConfig2 = { provider: clinic.aiConsultationProvider || 'gemini', token: clinic.aiConsultationToken, model: clinic.aiConsultationModel || undefined, baseUrl: clinic.aiConsultationBaseUrl || undefined };
        }
      }
      if (!consultAiConfig2) {
        return res.status(400).json({ error: "Token de IA para gravação não configurado. Solicite ao administrador master." });
      }

      const recording = await storage.getConsultationRecording(id);
      if (!recording) {
        return res.status(404).json({ error: "Gravação não encontrada" });
      }

      const transcriptionText = req.body.transcription || recording.transcription;
      if (!transcriptionText) {
        return res.status(400).json({ error: "Texto de transcrição é obrigatório" });
      }

      await storage.updateConsultationRecording(id, { status: 'processing' });

      const prompt = `Você é um assistente médico especializado em análise de consultas. Analise a seguinte transcrição de uma consulta médica e forneça uma análise estruturada.

Transcrição da consulta:
${transcriptionText}

Por favor, forneça sua análise no seguinte formato JSON:
{
  "ai_summary": "Um resumo conciso da consulta em 2-3 parágrafos",
  "main_complaint": "A queixa principal do paciente",
  "symptoms": "Lista dos sintomas mencionados, separados por vírgula",
  "suggested_diagnosis": "Possíveis diagnósticos baseados nos sintomas descritos",
  "suggested_treatment": "Sugestões de tratamento ou próximos passos recomendados",
  "suggested_prescriptions": "Com base no diagnóstico e sintomas identificados, sugira medicamentos comumente prescritos para essa condição. Para cada medicamento, inclua: nome (genérico ou comercial), concentração, posologia e duração. IMPORTANTE: Retorne como STRING DE TEXTO SIMPLES com quebras de linha (\\n), NÃO como array JSON. Exemplo correto: '1. Paracetamol 500mg - Tomar 1 comprimido a cada 6 horas por 3 dias\\n2. Ibuprofeno 400mg - Tomar 1 comprimido a cada 8 horas por 5 dias'. Sempre sugira pelo menos um medicamento sintomático quando houver queixas.",
  "suggested_exams": "Sugira exames laboratoriais ou de imagem que seriam úteis para confirmar o diagnóstico ou investigar melhor a condição. IMPORTANTE: Retorne como STRING DE TEXTO SIMPLES com quebras de linha (\\n). Exemplo: '1. Hemograma completo\\n2. Glicemia de jejum\\n3. Raio-X de tórax'. Se não houver necessidade de exames, retorne string vazia."
}

Responda APENAS com o JSON, sem texto adicional.`;

      const responseText = await callAi(consultAiConfig2, prompt);
      
      let analysisData;
      try {
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          analysisData = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error("No JSON found in response");
        }
      } catch (parseError) {
        console.error("Error parsing AI response:", parseError);
        await storage.updateConsultationRecording(id, { status: 'error' });
        return res.status(500).json({ error: "Erro ao processar resposta da IA" });
      }

      const updatedRecording = await storage.updateConsultationRecording(id, {
        transcription: transcriptionText,
        aiSummary: sanitizeAiField(analysisData.ai_summary),
        mainComplaint: sanitizeAiField(analysisData.main_complaint),
        symptoms: sanitizeAiField(analysisData.symptoms),
        suggestedDiagnosis: sanitizeAiField(analysisData.suggested_diagnosis),
        suggestedTreatment: sanitizeAiField(analysisData.suggested_treatment),
        suggestedPrescriptions: sanitizeAiField(analysisData.suggested_prescriptions),
        suggestedExams: sanitizeAiField(analysisData.suggested_exams),
        status: 'completed',
      });

      emitUpdate('recordings:updated');
      res.json(updatedRecording);
    } catch (error) {
      console.error("Error processing transcription:", error);
      const id = parseInt(req.params.id, 10);
      if (!isNaN(id)) {
        await storage.updateConsultationRecording(id, { status: 'error' });
      }
      res.status(500).json({ error: "Erro ao processar transcrição" });
    }
  });

  // Doctor Breaks Routes
  
  // GET /api/doctor-breaks - Get all breaks for a doctor or date
  app.get("/api/doctor-breaks", async (req, res) => {
    try {
      const doctorId = req.query.doctorId as string | undefined;
      const date = req.query.date as string | undefined;
      const breaks = await storage.getDoctorBreaks(doctorId, date);
      res.json(breaks);
    } catch (error) {
      console.error("Error fetching doctor breaks:", error);
      res.status(500).json({ error: "Erro ao buscar pausas" });
    }
  });

  // GET /api/doctor-breaks/:id - Get a specific break
  app.get("/api/doctor-breaks/:id", async (req, res) => {
    try {
      const breakData = await storage.getDoctorBreak(req.params.id);
      if (!breakData) {
        return res.status(404).json({ error: "Pausa não encontrada" });
      }
      res.json(breakData);
    } catch (error) {
      console.error("Error fetching doctor break:", error);
      res.status(500).json({ error: "Erro ao buscar pausa" });
    }
  });

  // POST /api/doctor-breaks - Create a new break
  app.post("/api/doctor-breaks", async (req, res) => {
    try {
      const validatedData = insertDoctorBreakSchema.parse(req.body);
      const newBreak = await storage.createDoctorBreak(validatedData);
      emitUpdate('doctor-breaks:created');
      res.status(201).json(newBreak);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Dados de pausa inválidos", details: error.errors });
      }
      console.error("Error creating doctor break:", error);
      res.status(500).json({ error: "Erro ao criar pausa" });
    }
  });

  // PATCH /api/doctor-breaks/:id - Update a break
  app.patch("/api/doctor-breaks/:id", async (req, res) => {
    try {
      const updatedBreak = await storage.updateDoctorBreak(req.params.id, req.body);
      if (!updatedBreak) {
        return res.status(404).json({ error: "Pausa não encontrada" });
      }
      emitUpdate('doctor-breaks:updated');
      res.json(updatedBreak);
    } catch (error) {
      console.error("Error updating doctor break:", error);
      res.status(500).json({ error: "Erro ao atualizar pausa" });
    }
  });

  // DELETE /api/doctor-breaks/:id - Delete a break
  app.delete("/api/doctor-breaks/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteDoctorBreak(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Pausa não encontrada" });
      }
      emitUpdate('doctor-breaks:deleted');
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting doctor break:", error);
      res.status(500).json({ error: "Erro ao deletar pausa" });
    }
  });

  // Recording Credits Routes
  
  // GET /api/recording-credits - Get current month's credits
  app.get("/api/recording-credits", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const credits = await storage.getRecordingCredits(clinicId);
      res.json(credits || { credits: 0, maxCredits: 250 });
    } catch (error) {
      console.error("Error fetching recording credits:", error);
      res.status(500).json({ error: "Erro ao buscar créditos" });
    }
  });

  // POST /api/recording-credits/use - Use one credit
  app.post("/api/recording-credits/use", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const credits = await storage.useRecordingCredit(clinicId);
      if (!credits) {
        return res.status(400).json({ error: "Sem créditos disponíveis" });
      }
      res.json(credits);
    } catch (error) {
      console.error("Error using recording credit:", error);
      res.status(500).json({ error: "Erro ao usar crédito" });
    }
  });

  // Financial Routes
  
  // GET /api/finance/summary - Get financial summary for date range
  app.get("/api/finance/summary", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate e endDate são obrigatórios" });
      }
      const summary = await storage.getFinancialSummary(clinicId, startDate as string, endDate as string);
      res.json(summary);
    } catch (error) {
      console.error("Error fetching financial summary:", error);
      res.status(500).json({ error: "Erro ao buscar resumo financeiro" });
    }
  });

  // GET /api/finance/by-doctor - Get revenue breakdown by doctor
  app.get("/api/finance/by-doctor", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate e endDate são obrigatórios" });
      }
      const revenueByDoctor = await storage.getRevenueByDoctor(clinicId, startDate as string, endDate as string);
      res.json(revenueByDoctor);
    } catch (error) {
      console.error("Error fetching revenue by doctor:", error);
      res.status(500).json({ error: "Erro ao buscar receita por médico" });
    }
  });

  // GET /api/finance/by-convenio - Get revenue breakdown by convenio
  app.get("/api/finance/by-convenio", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate e endDate são obrigatórios" });
      }
      const revenueByConvenio = await storage.getRevenueByConvenio(clinicId, startDate as string, endDate as string);
      res.json(revenueByConvenio);
    } catch (error) {
      console.error("Error fetching revenue by convenio:", error);
      res.status(500).json({ error: "Erro ao buscar receita por convênio" });
    }
  });

  // GET /api/finance/by-payment-type - Get revenue breakdown by payment type
  app.get("/api/finance/by-payment-type", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate e endDate são obrigatórios" });
      }
      const revenueByPaymentType = await storage.getRevenueByPaymentType(clinicId, startDate as string, endDate as string);
      res.json(revenueByPaymentType);
    } catch (error) {
      console.error("Error fetching revenue by payment type:", error);
      res.status(500).json({ error: "Erro ao buscar receita por tipo de pagamento" });
    }
  });

  // GET /api/finance/by-payment-method - Get revenue breakdown by payment method
  app.get("/api/finance/by-payment-method", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate e endDate são obrigatórios" });
      }
      const revenueByPaymentMethod = await storage.getRevenueByPaymentMethod(clinicId, startDate as string, endDate as string);
      res.json(revenueByPaymentMethod);
    } catch (error) {
      console.error("Error fetching revenue by payment method:", error);
      res.status(500).json({ error: "Erro ao buscar receita por forma de pagamento" });
    }
  });

  // GET /api/finance/cash-drawer - Get cash drawer summary
  app.get("/api/finance/cash-drawer", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate e endDate são obrigatórios" });
      }
      const cashDrawerSummary = await storage.getCashDrawerSummary(clinicId, startDate as string, endDate as string);
      res.json(cashDrawerSummary);
    } catch (error) {
      console.error("Error fetching cash drawer summary:", error);
      res.status(500).json({ error: "Erro ao buscar resumo do caixa" });
    }
  });

  // ==================== Cash Register (Fluxo de Caixa) ====================

  async function syncCashRegisterWithAppointments(session: any, clinicId: string) {
    try {
      const existingTransactions = await storage.getCashTransactions(session.id);

      const today = new Date().toISOString().split('T')[0];
      const appointments = await storage.getAppointments(clinicId, undefined, undefined, undefined, undefined, today, today);
      
      const PAYMENT_LABELS: Record<string, string> = {
        dinheiro: 'Dinheiro', credito: 'Cartão Crédito', debito: 'Cartão Débito', pix: 'PIX',
        credito_paciente: 'Crédito Paciente', cortesia: 'Cortesia',
        pix_online: 'PIX Online', credito_online: 'Crédito Online', debito_online: 'Débito Online',
      };

      let synced = 0;

      const existingByAptAndCategory = new Set(
        existingTransactions.filter(t => t.appointmentId).map(t => `${t.appointmentId}:${t.category}`)
      );

      for (const apt of appointments) {
        const paymentAmount = parseFloat(String(apt.paymentAmount || '0'));
        if (paymentAmount <= 0) continue;

        const methodLabel = PAYMENT_LABELS[apt.paymentMethod || ''] || apt.paymentMethod || '';
        const isPaidWithCredit = (apt.paymentMethod === 'credito_paciente' || apt.paymentMethod === 'credito');
        const notesCreditFull = (apt.notes || '').includes('[Crédito] Consulta coberta integralmente');
        if (isPaidWithCredit || notesCreditFull) continue;

        const isCancelled = apt.status === 'cancelled';
        const isRefunded = apt.paymentStatus === 'refunded';

        if (apt.paymentStatus === 'paid' || isRefunded) {
          if (!existingByAptAndCategory.has(`${apt.id}:pagamento_consulta`)) {
            await storage.createCashTransaction({
              clinicId,
              sessionId: session.id,
              type: 'entry',
              amount: String(paymentAmount),
              description: `${apt.patientName} - ${apt.doctor} (${methodLabel})`,
              category: 'pagamento_consulta',
              createdBy: 'Sistema (sync)',
              paymentMethod: apt.paymentMethod,
              appointmentId: apt.id,
            });
            synced++;
          }
        }

        if (isCancelled && apt.paymentStatus === 'paid' && apt.clientId) {
          if (!existingByAptAndCategory.has(`${apt.id}:credito_paciente`)) {
            await storage.createCashTransaction({
              clinicId,
              sessionId: session.id,
              type: 'withdrawal',
              amount: String(paymentAmount),
              description: `Crédito gerado (cancelamento) - ${apt.patientName} - ${apt.doctor}`,
              category: 'credito_paciente',
              createdBy: 'Sistema (sync)',
              appointmentId: apt.id,
            });
            synced++;
          }
        }

        if (isRefunded) {
          if (!existingByAptAndCategory.has(`${apt.id}:estorno`)) {
            await storage.createCashTransaction({
              clinicId,
              sessionId: session.id,
              type: 'withdrawal',
              amount: String(paymentAmount),
              description: `Estorno - ${apt.patientName} - ${apt.doctor} (${methodLabel})`,
              category: 'estorno',
              createdBy: 'Sistema (sync)',
              appointmentId: apt.id,
            });
            synced++;
          }
        }
      }

      if (synced > 0) {
        console.log(`[CashRegister] Synced ${synced} appointment transactions for session ${session.id}`);
      }
      return synced;
    } catch (err) {
      console.error('[CashRegister] Sync error:', err);
      return 0;
    }
  }

  const cashSyncTimestamps = new Map<string, number>();

  app.get("/api/cash-register/current", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const session = await storage.getOpenCashSession(clinicId);
      if (!session) return res.json(null);
      if (clinicId) {
        const lastSync = cashSyncTimestamps.get(session.id) || 0;
        const now = Date.now();
        if (now - lastSync > 10000) {
          await syncCashRegisterWithAppointments(session, clinicId);
          cashSyncTimestamps.set(session.id, now);
        }
      }
      const transactions = await storage.getCashTransactions(session.id);
      res.json({ ...session, transactions });
    } catch (error) {
      console.error("Error fetching current cash session:", error);
      res.status(500).json({ error: "Erro ao buscar sessão do caixa" });
    }
  });

  app.get("/api/cash-register/sessions", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) return res.status(400).json({ error: "startDate e endDate são obrigatórios" });
      const sessions = await storage.getCashSessions(clinicId, startDate as string, endDate as string);
      res.json(sessions);
    } catch (error) {
      console.error("Error fetching cash sessions:", error);
      res.status(500).json({ error: "Erro ao buscar sessões do caixa" });
    }
  });

  app.get("/api/cash-register/sessions/:id", async (req, res) => {
    try {
      const session = await storage.getCashSession(req.params.id);
      if (!session) return res.status(404).json({ error: "Sessão não encontrada" });
      const transactions = await storage.getCashTransactions(session.id);
      res.json({ ...session, transactions });
    } catch (error) {
      console.error("Error fetching cash session:", error);
      res.status(500).json({ error: "Erro ao buscar sessão" });
    }
  });

  app.post("/api/cash-register/open", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const existing = await storage.getOpenCashSession(clinicId);
      if (existing) return res.status(400).json({ error: "Já existe um caixa aberto. Feche o caixa atual antes de abrir outro." });
      const { openingBalance, notes } = req.body;
      const userName = req.session.user?.name || req.session.user?.username || 'Sistema';
      const session = await storage.createCashSession({
        clinicId: clinicId || null,
        openedBy: userName,
        openingBalance: String(openingBalance || 0),
        status: 'open',
        notes: notes || null,
      });
      if (parseFloat(String(openingBalance)) > 0) {
        await storage.createCashTransaction({
          clinicId: clinicId || null,
          sessionId: session.id,
          type: 'entry',
          amount: String(openingBalance),
          description: 'Troco inicial / Fundo de caixa',
          category: 'abertura',
          createdBy: userName,
        });
      }
      const transactions = await storage.getCashTransactions(session.id);
      res.json({ ...session, transactions });
    } catch (error) {
      console.error("Error opening cash register:", error);
      res.status(500).json({ error: "Erro ao abrir caixa" });
    }
  });

  app.post("/api/cash-register/close", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const session = await storage.getOpenCashSession(clinicId);
      if (!session) return res.status(400).json({ error: "Nenhum caixa aberto para fechar." });
      const { closingBalance, notes } = req.body;
      const transactions = await storage.getCashTransactions(session.id);
      const openingBal = parseFloat(String(session.openingBalance)) || 0;
      let expectedBalance = openingBal;
      for (const tx of transactions) {
        const amt = parseFloat(String(tx.amount)) || 0;
        if (tx.type === 'entry') expectedBalance += amt;
        else if (tx.type === 'withdrawal') expectedBalance -= amt;
      }
      const closingBal = parseFloat(String(closingBalance)) || 0;
      const difference = closingBal - expectedBalance;
      const userName = req.session.user?.name || req.session.user?.username || 'Sistema';
      const closed = await storage.closeCashSession(session.id, {
        closedBy: userName,
        closingBalance: String(closingBal),
        expectedBalance: String(expectedBalance),
        difference: String(difference),
        notes: notes || undefined,
      });
      res.json({ ...closed, transactions });
    } catch (error) {
      console.error("Error closing cash register:", error);
      res.status(500).json({ error: "Erro ao fechar caixa" });
    }
  });

  app.post("/api/cash-register/transaction", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const session = await storage.getOpenCashSession(clinicId);
      if (!session) return res.status(400).json({ error: "Nenhum caixa aberto. Abra o caixa antes de registrar movimentações." });
      const { type, amount, description, category, paymentMethod } = req.body;
      if (!type || !amount || !category) return res.status(400).json({ error: "type, amount e category são obrigatórios" });
      const userName = req.session.user?.name || req.session.user?.username || 'Sistema';
      const transaction = await storage.createCashTransaction({
        clinicId: clinicId || null,
        sessionId: session.id,
        type,
        amount: String(amount),
        description: description || null,
        category,
        createdBy: userName,
        paymentMethod: paymentMethod || null,
      });
      res.json(transaction);
    } catch (error) {
      console.error("Error creating cash transaction:", error);
      res.status(500).json({ error: "Erro ao registrar movimentação" });
    }
  });

  app.delete("/api/cash-register/transaction/:id", async (req, res) => {
    try {
      await storage.deleteCashTransaction(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting cash transaction:", error);
      res.status(500).json({ error: "Erro ao excluir movimentação" });
    }
  });

  // ==================== FOCUS NFE INTEGRATION ====================

  const FOCUS_NFE_BASE = 'https://homologacao.focusnfe.com.br/v2';

  app.post("/api/nfse/emit", async (req, res) => {
    try {
      let clinicId = req.session.user?.clinicId;

      const {
        transactionId,
        cpf_cnpj_tomador,
        razao_social_tomador,
        email_tomador,
        discriminacao,
        valor_servicos,
        codigo_servico_municipal,
        aliquota_iss,
      } = req.body;

      if (!cpf_cnpj_tomador || !razao_social_tomador || !valor_servicos || !discriminacao) {
        return res.status(400).json({ error: "Campos obrigatórios: CPF/CNPJ, Nome, Valor e Descrição do serviço" });
      }

      if (!clinicId && transactionId) {
        try {
          const txResult = await db.execute(sql`SELECT appointment_id FROM cash_register_transactions WHERE id = ${transactionId}`);
          const rows = (txResult as any).rows || txResult;
          const appointmentId = rows?.[0]?.appointment_id;
          if (appointmentId) {
            const apt = await storage.getAppointment(appointmentId);
            if (apt?.clinicId) clinicId = apt.clinicId;
          }
        } catch (e) {
          console.error("[NFS-e] Error fetching transaction:", e);
        }
      }

      if (!clinicId) {
        const allClinics = await storage.getClinics();
        if (allClinics.length === 1) clinicId = allClinics[0].id;
      }

      if (!clinicId) return res.status(400).json({ error: "Não foi possível identificar a clínica. Faça login como admin da clínica." });

      let clinic = await storage.getClinic(clinicId);
      if (!clinic) {
        const allClinics = await storage.getClinics();
        clinic = allClinics.find(c => c.id === clinicId) || allClinics[0];
      }
      if (!clinic) return res.status(404).json({ error: "Clínica não encontrada" });

      if (!clinic.cnpj) {
        return res.status(400).json({ error: "CNPJ da clínica não cadastrado. Configure nas Configurações da clínica." });
      }

      const clinicNfeToken = clinic.focusNfeToken;
      if (!clinicNfeToken) {
        return res.status(400).json({ error: "Token Focus NFe não configurado para esta clínica. Solicite ao administrador master." });
      }

      const ref = `nfse-${clinicId.slice(0,8)}-${transactionId ? transactionId.slice(0,8) : Date.now()}`;

      const payload: any = {
        data_emissao: new Date().toISOString(),
        prestador: {
          cnpj: clinic.cnpj.replace(/\D/g, ''),
          inscricao_municipal: clinic.inscricaoMunicipal || "",
          codigo_municipio: clinic.codigoMunicipio || "",
        },
        tomador: {
          cpf_cnpj: cpf_cnpj_tomador.replace(/\D/g, ''),
          razao_social: razao_social_tomador,
          email: email_tomador || undefined,
        },
        servico: {
          aliquota: parseFloat(aliquota_iss || '0') || 5,
          discriminacao: discriminacao,
          iss_retido: false,
          item_lista_servico: codigo_servico_municipal || "0801",
          valor_servicos: parseFloat(valor_servicos).toFixed(2),
        },
      };

      const authToken = Buffer.from(`${clinicNfeToken}:`).toString('base64');

      const response = await fetch(`${FOCUS_NFE_BASE}/nfse?ref=${ref}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Basic ${authToken}`,
        },
        body: JSON.stringify(payload),
      });

      const responseText = await response.text();
      let result: any;
      try {
        result = JSON.parse(responseText);
      } catch {
        console.error("Focus NFe non-JSON response:", responseText);
        return res.status(response.status).json({ 
          error: `Erro na API Focus NFe (${response.status}): ${responseText.substring(0, 200)}`,
        });
      }

      if (!response.ok) {
        console.error("Focus NFe error:", result);
        return res.status(response.status).json({ 
          error: result.mensagem || result.message || "Erro ao emitir NFS-e",
          details: result
        });
      }

      res.json({ 
        success: true, 
        ref, 
        status: result.status || 'processando_autorizacao',
        data: result 
      });

    } catch (error: any) {
      console.error("Error emitting NFS-e:", error);
      res.status(500).json({ error: "Erro ao emitir NFS-e: " + (error.message || "erro desconhecido") });
    }
  });

  app.get("/api/nfse/status/:ref", async (req, res) => {
    try {
      let clinicId = req.session.user?.clinicId;
      if (!clinicId) {
        const allClinics = await storage.getClinics();
        if (allClinics.length === 1) clinicId = allClinics[0].id;
      }
      const clinic = clinicId ? await storage.getClinic(clinicId) : null;
      const nfeToken = clinic?.focusNfeToken;
      if (!nfeToken) {
        return res.status(400).json({ error: "Token Focus NFe não configurado para esta clínica." });
      }

      const authToken = Buffer.from(`${nfeToken}:`).toString('base64');

      const response = await fetch(`${FOCUS_NFE_BASE}/nfse/${req.params.ref}`, {
        method: 'GET',
        headers: {
          'Authorization': `Basic ${authToken}`,
        },
      });

      const result = await response.json();
      res.json(result);

    } catch (error: any) {
      console.error("Error checking NFS-e status:", error);
      res.status(500).json({ error: "Erro ao consultar NFS-e" });
    }
  });

  // ==================== END FOCUS NFE ====================

  // GET /api/finance/by-appointment-type - Get revenue breakdown by appointment type
  app.get("/api/finance/by-appointment-type", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate e endDate são obrigatórios" });
      }
      const revenueByAppointmentType = await storage.getRevenueByAppointmentType(clinicId, startDate as string, endDate as string);
      res.json(revenueByAppointmentType);
    } catch (error) {
      console.error("Error fetching revenue by appointment type:", error);
      res.status(500).json({ error: "Erro ao buscar receita por tipo de consulta" });
    }
  });

  // GET /api/finance/payment-fees - Get payment method fees for clinic
  app.get("/api/finance/payment-fees", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const fees = await storage.getPaymentMethodFees(clinicId);
      res.json(fees);
    } catch (error) {
      console.error("Error fetching payment method fees:", error);
      res.status(500).json({ error: "Erro ao buscar taxas de pagamento" });
    }
  });

  // POST /api/finance/payment-fees - Create/update payment method fees
  app.post("/api/finance/payment-fees", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const validatedData = insertPaymentMethodFeesSchema.parse(req.body);
      const fees = await storage.upsertPaymentMethodFees(clinicId, validatedData);
      res.json(fees);
    } catch (error) {
      console.error("Error updating payment method fees:", error);
      res.status(500).json({ error: "Erro ao atualizar taxas de pagamento" });
    }
  });

  // GET /api/dashboard/stats - Get comprehensive dashboard statistics
  app.get("/api/dashboard/stats", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { startDate, endDate } = req.query;
      const stats = await storage.getDashboardStats(clinicId, startDate as string | undefined, endDate as string | undefined);
      res.json(stats);
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
      res.status(500).json({ error: "Erro ao buscar estatísticas do dashboard" });
    }
  });

  // Medication Routes
  
  // GET /api/medications/search?q=dipir - Search medications
  app.get("/api/medications/search", async (req, res) => {
    try {
      const { q } = req.query;
      const medications = await storage.searchMedications(q as string || '');
      res.json(medications);
    } catch (error) {
      console.error("Error searching medications:", error);
      res.status(500).json({ error: "Erro ao buscar medicamentos" });
    }
  });

  // POST /api/medications - Create new medication
  app.post("/api/medications", async (req, res) => {
    try {
      const validatedData = insertMedicationSchema.parse({
        ...req.body,
        isCustom: true
      });
      const medication = await storage.createMedication(validatedData);
      res.status(201).json(medication);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Dados de medicamento inválidos", details: error.errors });
      }
      console.error("Error creating medication:", error);
      res.status(500).json({ error: "Erro ao criar medicamento" });
    }
  });

  // POST /api/medications/:id/use - Increment medication usage count
  app.post("/api/medications/:id/use", async (req, res) => {
    try {
      await storage.incrementMedicationUsage(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error incrementing medication usage:", error);
      res.status(500).json({ error: "Erro ao atualizar uso do medicamento" });
    }
  });

  // POST /api/medications/validate - Validate medication name using Gemini AI
  app.post("/api/medications/validate", aiLimiter, async (req, res) => {
    try {
      const { name } = req.body;
      if (!name || typeof name !== 'string') {
        return res.status(400).json({ error: "Nome do medicamento é obrigatório" });
      }

      const clinicId = req.session?.user?.clinicId;
      let medAiToken: string | null = null;
      if (clinicId) {
        const clinic = await storage.getClinic(clinicId);
        medAiToken = clinic?.aiConsultationToken || null;
      }
      if (!medAiToken) {
        return res.json({ validatedName: name });
      }
      const medAi = new GoogleGenAI({ apiKey: medAiToken });

      const prompt = `Você é um farmacêutico especialista. O usuário digitou o medicamento: "${name}". Corrija erros de digitação e retorne o nome correto do medicamento em português brasileiro. Se o nome estiver correto, retorne o mesmo. Retorne apenas o nome corrigido, sem explicações.`;

      const response = await medAi.models.generateContent({
        model: "gemini-2.5-flash",
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      });

      const validatedName = response.text?.trim() || name;
      res.json({ validatedName });
    } catch (error) {
      console.error("Error validating medication:", error);
      res.status(500).json({ error: "Erro ao validar medicamento", validatedName: req.body.name });
    }
  });

  // Master Admin Routes (role: master)
  // ============================================

  // Middleware to verify master role
  const requireMaster = (req: any, res: any, next: any) => {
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
      res.json(clinics);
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
      res.json({ ...clinic, admins });
    } catch (error) {
      console.error("Error fetching clinic:", error);
      res.status(500).json({ error: "Erro ao buscar clínica" });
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

      const clinic = await storage.createClinic(validatedClinicData);

      // Hash admin password and create admin user
      const hashedPassword = await bcrypt.hash(adminData.password, 10);
      const admin = await storage.createUser({
        username: adminData.username,
        password: hashedPassword,
        name: adminData.name,
        role: 'admin',
        clinicId: clinic.id,
        clinicName: clinic.name
      });

      res.status(201).json({
        ...clinic,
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
      res.json(clinic);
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

  app.get("/api/ice-servers", async (_req, res) => {
    try {
      const apiKey = process.env.METERED_API_KEY;
      
      if (apiKey) {
        const response = await fetch(
          `https://vissmed.metered.live/api/v1/turn/credentials?apiKey=${apiKey}`
        );
        
        if (response.ok) {
          const iceServers = await response.json();
          return res.json({ iceServers });
        }
        console.error("Metered API error:", response.status);
      }
      
      res.json({
        iceServers: [
          { urls: "stun:stun.l.google.com:19302" },
          { urls: "stun:stun1.l.google.com:19302" },
          { urls: "stun:stun2.l.google.com:19302" },
          { urls: "stun:stun3.l.google.com:19302" },
          { urls: "stun:stun4.l.google.com:19302" },
        ]
      });
    } catch (error) {
      console.error("Error fetching ICE servers:", error);
      res.json({
        iceServers: [
          { urls: "stun:stun.l.google.com:19302" },
          { urls: "stun:stun1.l.google.com:19302" },
        ]
      });
    }
  });

  // Public endpoint to get appointment info for video call (no auth required)
  app.get("/api/videochamada/:roomId/info", async (req, res) => {
    try {
      const { roomId } = req.params;
      
      const appointment = await storage.getAppointmentByRoomId(roomId);
      if (!appointment) {
        return res.status(404).json({ error: "Agendamento não encontrado" });
      }
      
      const callEndedAt = appointment.telemedicineCallEndedAt;
      const isExpired = callEndedAt && (Date.now() - new Date(callEndedAt).getTime() > 24 * 60 * 60 * 1000);

      if (isExpired) {
        return res.status(410).json({ error: "Link expirado", expired: true });
      }

      res.json({
        doctorName: appointment.doctor || "Médico",
        specialty: appointment.specialty || "",
        date: appointment.date,
        time: appointment.time,
        callEnded: appointment.telemedicineCallEnded || false,
        callEndedAt: appointment.telemedicineCallEndedAt || null,
        status: appointment.status
      });
    } catch (error) {
      console.error("Error fetching video call info:", error);
      res.status(500).json({ error: "Erro ao buscar informações" });
    }
  });

  app.post("/api/videochamada/:roomId/end-call", async (req, res) => {
    try {
      if (!req.session?.userId) {
        return res.status(401).json({ error: "Não autorizado" });
      }

      const { roomId } = req.params;
      const appointment = await storage.getAppointmentByRoomId(roomId);
      if (!appointment) {
        return res.status(404).json({ error: "Agendamento não encontrado" });
      }
      await storage.updateAppointment(appointment.id, { telemedicineCallEnded: true, telemedicineCallEndedAt: new Date() });
      emitUpdate('appointments:updated');
      const io = req.app.get('io');
      if (io) {
        io.to(roomId).emit("call-ended");
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Error ending video call:", error);
      res.status(500).json({ error: "Erro ao encerrar chamada" });
    }
  });

  // Public endpoint for patient video call check-in (no auth required)
  // Uses roomId (telemedicineRoomId) to find the appointment
  app.post("/api/videochamada/:roomId/checkin", async (req, res) => {
    try {
      const { roomId } = req.params;
      
      // Find appointment by telemedicineRoomId
      const appointment = await storage.getAppointmentByRoomId(roomId);
      if (!appointment) {
        console.log(`[Videochamada] Appointment not found for roomId: ${roomId}`);
        return res.status(404).json({ error: "Agendamento não encontrado" });
      }

      const checkinEndedAt = appointment.telemedicineCallEndedAt;
      if (checkinEndedAt && (Date.now() - new Date(checkinEndedAt).getTime() > 24 * 60 * 60 * 1000)) {
        return res.status(410).json({ error: "Link expirado", expired: true });
      }
      
      // Only update if status is scheduled or confirmed (not already in progress or completed)
      if (appointment.status === 'scheduled' || appointment.status === 'confirmed') {
        const updated = await storage.updateAppointment(appointment.id, { status: 'checkin' });
        console.log(`[Videochamada] Patient checked in for appointment ${appointment.id} (room: ${roomId})`);
        
        // Emit real-time update to all connected clients
        emitUpdate('appointments:updated');
        
        return res.json({ success: true, appointment: updated });
      }
      
      // Already checked in or in another state
      res.json({ success: true, appointment, message: "Status já atualizado" });
    } catch (error) {
      console.error("Error during video call check-in:", error);
      res.status(500).json({ error: "Erro ao fazer check-in" });
    }
  });

  // Public endpoint for patient to get documents generated during video call
  app.get("/api/videochamada/:roomId/documents", async (req, res) => {
    try {
      const { roomId } = req.params;
      const appointment = await storage.getAppointmentByRoomId(roomId);
      if (!appointment) {
        return res.status(404).json({ error: "Agendamento não encontrado" });
      }
      
      const callEndedAt = appointment.telemedicineCallEndedAt;
      const isExpired = callEndedAt && (Date.now() - new Date(callEndedAt).getTime() > 24 * 60 * 60 * 1000);

      if (isExpired) {
        return res.status(410).json({ error: "Link expirado", expired: true });
      }

      const documents = await storage.getMedicalDocumentsByAppointmentId(appointment.id);
      const documentList = documents.map(doc => ({
        id: doc.id,
        name: doc.name,
        type: doc.type,
        fileName: doc.fileName,
        mimeType: doc.mimeType,
        createdAt: doc.createdAt,
        doctorName: doc.doctorName,
      }));
      res.json(documentList);
    } catch (error) {
      console.error("Error fetching video call documents:", error);
      res.status(500).json({ error: "Erro ao buscar documentos" });
    }
  });

  // Public endpoint for patient to download a specific document
  app.get("/api/videochamada/:roomId/documents/:docId/download", async (req, res) => {
    try {
      const { roomId, docId } = req.params;
      const appointment = await storage.getAppointmentByRoomId(roomId);
      if (!appointment) {
        return res.status(404).json({ error: "Agendamento não encontrado" });
      }

      const callEndedAt = appointment.telemedicineCallEndedAt;
      const isExpired = callEndedAt && (Date.now() - new Date(callEndedAt).getTime() > 24 * 60 * 60 * 1000);

      if (isExpired) {
        return res.status(410).json({ error: "Link expirado", expired: true });
      }
      
      const documents = await storage.getMedicalDocumentsByAppointmentId(appointment.id);
      const doc = documents.find(d => d.id === docId);
      if (!doc || !doc.fileData) {
        return res.status(404).json({ error: "Documento não encontrado" });
      }
      
      const buffer = Buffer.from(doc.fileData, 'base64');
      res.setHeader('Content-Type', doc.mimeType || 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${doc.fileName}"`);
      res.send(buffer);
    } catch (error) {
      console.error("Error downloading document:", error);
      res.status(500).json({ error: "Erro ao baixar documento" });
    }
  });

  // WhatsApp API Configuration Routes

  // GET /api/whatsapp/config - Get WhatsApp API config for current clinic
  app.get("/api/whatsapp/config", async (req, res) => {
    try {
      if (!req.session.user || !['admin', 'master'].includes(req.session.user.role)) {
        return res.status(403).json({ error: "Acesso negado" });
      }
      const clinicId = (req.session.user as any).clinicId;
      let config = await storage.getWhatsappApiConfig(clinicId);
      if (!config && req.session.user.role === 'master') {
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
  app.put("/api/whatsapp/config", async (req, res) => {
    const debugLog = (msg: string, data?: any) => {
      const ts = new Date().toISOString();
      const line = `${ts} [PUT /api/whatsapp/config] ${msg}${data !== undefined ? ' ' + JSON.stringify(data, null, 2) : ''}\n`;
      try { fs.appendFileSync('/tmp/whatsapp-debug.log', line); } catch {}
    };
    try {
      if (!req.session.user || !['admin', 'master'].includes(req.session.user.role)) {
        return res.status(403).json({ error: "Acesso negado" });
      }
      const clinicId = (req.session.user as any).clinicId;
      let effectiveClinicId = clinicId;
      debugLog('Session user', { role: req.session.user.role, clinicId, effectiveClinicId });
      if (!effectiveClinicId && req.session.user.role === 'master') {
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
        if (!existing && req.session.user.role === 'master') {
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
        clinicName: clinicName || null,
        clinicAddress: clinicAddress || null,
      };
      
      debugLog('dataToSave (all fields)', {
        ...dataToSave,
        accessToken: dataToSave.accessToken ? '***' + dataToSave.accessToken.slice(-4) : null,
      });
      
      const config = await storage.upsertWhatsappApiConfig(effectiveClinicId, dataToSave);
      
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
  app.post("/api/whatsapp/test-connection", async (req, res) => {
    try {
      if (!req.session.user || !['admin', 'master'].includes(req.session.user.role)) {
        return res.status(403).json({ error: "Acesso negado" });
      }
      const clinicId = (req.session.user as any).clinicId;
      let config = await storage.getWhatsappApiConfig(clinicId);
      if (!config && req.session.user.role === 'master') {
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
  app.post("/api/whatsapp/send-test", async (req, res) => {
    try {
      if (!req.session.user || !['admin', 'master'].includes(req.session.user.role)) {
        return res.status(403).json({ error: "Acesso negado" });
      }
      const clinicId = (req.session.user as any).clinicId;
      let config = await storage.getWhatsappApiConfig(clinicId);
      if (!config && req.session.user.role === 'master') {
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
  app.get("/api/whatsapp/messages", async (req, res) => {
    try {
      if (!req.session.user || !['admin', 'master'].includes(req.session.user.role)) {
        return res.status(403).json({ error: "Acesso negado" });
      }
      const clinicId = (req.session.user as any).clinicId;
      const messages = await storage.getWhatsappMessages(clinicId);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching WhatsApp messages:", error);
      res.status(500).json({ error: "Erro ao buscar mensagens" });
    }
  });

  app.get("/api/appointment-reminders", async (req, res) => {
    try {
      const clinicId = (req as any).session?.clinicId;
      const reminders = await storage.getAppointmentReminders(clinicId);
      res.json(reminders);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar lembretes" });
    }
  });

  app.post("/api/appointment-reminders", async (req, res) => {
    try {
      const clinicId = (req as any).session?.clinicId || null;
      const { name, minutesBefore, templateId, isActive } = req.body;
      if (!name || minutesBefore === undefined) {
        return res.status(400).json({ error: "Nome e tempo são obrigatórios" });
      }
      const reminder = await storage.createAppointmentReminder({
        clinicId,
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

  app.put("/api/appointment-reminders/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const { name, minutesBefore, templateId, isActive } = req.body;
      const updated = await storage.updateAppointmentReminder(id, {
        ...(name !== undefined && { name }),
        ...(minutesBefore !== undefined && { minutesBefore: Number(minutesBefore) }),
        ...(templateId !== undefined && { templateId }),
        ...(isActive !== undefined && { isActive }),
      });
      if (!updated) {
        return res.status(404).json({ error: "Lembrete não encontrado" });
      }
      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: "Erro ao atualizar lembrete" });
    }
  });

  app.delete("/api/appointment-reminders/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteAppointmentReminder(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Lembrete não encontrado" });
      }
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Erro ao excluir lembrete" });
    }
  });

  app.get("/api/sent-reminders", async (req, res) => {
    try {
      const appointmentId = req.query.appointmentId as string | undefined;
      const reminders = await storage.getSentReminders(appointmentId);
      res.json(reminders);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar lembretes enviados" });
    }
  });

  app.post("/api/appointment-reminders/seed-defaults", async (req, res) => {
    try {
      const clinicId = (req as any).session?.clinicId || null;
      const existing = await storage.getAppointmentReminders(clinicId);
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
        const r = await storage.createAppointmentReminder(d);
        created.push(r);
      }
      res.json({ message: "Lembretes padrão criados", reminders: created });
    } catch (error) {
      res.status(500).json({ error: "Erro ao criar lembretes padrão" });
    }
  });

  app.use("/api/public", publicLimiter);

  app.get("/api/public/clinic/:clinicId", async (req, res) => {
    try {
      const clinic = await storage.getClinic(req.params.clinicId);
      if (!clinic || clinic.status !== 'active') {
        return res.status(404).json({ error: "Clínica não encontrada" });
      }
      let clinicSlug = clinic.slug;
      if (!clinicSlug && clinic.name) {
        clinicSlug = generateSlug(clinic.name);
        await storage.updateClinic(clinic.id, { slug: clinicSlug });
      }
      res.json({
        id: clinic.id,
        name: clinic.name,
        slug: clinicSlug,
        logo: clinic.logo,
        phone: clinic.phone,
        address: clinic.address,
        addressNumber: clinic.addressNumber,
        city: clinic.city,
        state: clinic.state,
        moduleTelemedicine: clinic.moduleTelemedicine ?? true,
        moduleOnlinePayments: clinic.moduleOnlinePayments ?? false,
      });
    } catch (error) {
      console.error("Error fetching public clinic:", error);
      res.status(500).json({ error: "Erro ao buscar dados da clínica" });
    }
  });

  app.get("/api/public/clinic-by-slug/:slug", async (req, res) => {
    try {
      const param = req.params.slug;
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(param);
      let clinic;
      if (isUuid) {
        clinic = await storage.getClinic(param);
      } else {
        clinic = await storage.getClinicBySlug(param);
      }
      if (!clinic || clinic.status !== 'active') {
        return res.status(404).json({ error: "Clínica não encontrada" });
      }
      let clinicSlug = clinic.slug;
      if (!clinicSlug && clinic.name) {
        clinicSlug = generateSlug(clinic.name);
        await storage.updateClinic(clinic.id, { slug: clinicSlug });
      }
      res.json({
        id: clinic.id,
        name: clinic.name,
        slug: clinicSlug,
        logo: clinic.logo,
        phone: clinic.phone,
        address: clinic.address,
        addressNumber: clinic.addressNumber,
        city: clinic.city,
        state: clinic.state,
        moduleTelemedicine: clinic.moduleTelemedicine ?? true,
        moduleOnlinePayments: clinic.moduleOnlinePayments ?? false,
      });
    } catch (error) {
      console.error("Error fetching public clinic by slug:", error);
      res.status(500).json({ error: "Erro ao buscar dados da clínica" });
    }
  });

  app.get("/api/public/team/:clinicId", async (req, res) => {
    try {
      const clinic = await storage.getClinic(req.params.clinicId);
      if (!clinic || clinic.status !== 'active') {
        return res.status(404).json({ error: "Clínica não encontrada" });
      }
      const members = await storage.getTeamMembers(req.params.clinicId, true);
      const publicMembers = members.map(m => ({
        id: m.id,
        name: m.name,
        specialties: m.specialties,
        specialtyDurations: m.specialtyDurations,
        avatar: m.avatar,
        consultationPrice: m.consultationPrice,
        attendsInPerson: m.attendsInPerson,
        attendsTelemedicine: m.attendsTelemedicine,
        workDays: m.workDays,
        acceptedConvenios: m.acceptedConvenios,
      }));
      res.json(publicMembers);
    } catch (error) {
      console.error("Error fetching public team:", error);
      res.status(500).json({ error: "Erro ao buscar equipe" });
    }
  });

  app.get("/api/public/convenios/:clinicId", async (req, res) => {
    try {
      const clinic = await storage.getClinic(req.params.clinicId);
      if (!clinic || clinic.status !== 'active') {
        return res.status(404).json({ error: "Clínica não encontrada" });
      }
      const convenios = await storage.getConvenios(req.params.clinicId);
      const activeConvenios = convenios.filter(c => c.isActive);
      const publicConvenios = activeConvenios.map(c => ({
        id: c.id,
        name: c.name,
        discountPercentage: c.discountPercentage,
      }));
      res.json(publicConvenios);
    } catch (error) {
      console.error("Error fetching public convenios:", error);
      res.status(500).json({ error: "Erro ao buscar convênios" });
    }
  });

  app.get("/api/public/clients/:clinicId", async (req, res) => {
    try {
      const { clinicId } = req.params;
      const { search } = req.query;
      if (!search || typeof search !== 'string' || search.length < 2) {
        return res.json([]);
      }
      const clinic = await storage.getClinic(clinicId);
      if (!clinic || clinic.status !== 'active') {
        return res.json([]);
      }
      const results = await storage.searchClients(clinicId, search);
      const publicResults = results.map(c => ({
        id: c.id,
        fullName: c.fullName,
        phone: c.phone || null,
        birthDate: c.birthDate || null,
        convenioId: c.convenioId || null,
        convenioNumber: c.convenioNumber || null,
      }));
      res.json(publicResults);
    } catch (error) {
      console.error("Error searching public clients:", error);
      res.json([]);
    }
  });

  app.post("/api/public/waitlist", async (req, res) => {
    try {
      const { clinicId, patientName, contactPhone, doctorId, doctorName, specialty, acceptAnyDoctor, preferredWeekdays, preferredTimeStart, preferredTimeEnd, attendanceType } = req.body;
      if (!clinicId || !patientName || !contactPhone || !doctorId || !doctorName) {
        return res.status(400).json({ error: "Campos obrigatórios: clinicId, patientName, contactPhone, doctorId, doctorName" });
      }
      const clinic = await storage.getClinic(clinicId);
      if (!clinic || clinic.status !== 'active') {
        return res.status(404).json({ error: "Clínica não encontrada" });
      }
      const entry = await storage.createWaitingListEntry({
        clinicId,
        patientName,
        contactPhone,
        doctorId,
        doctorName,
        specialty: specialty || undefined,
        acceptAnyDoctor: acceptAnyDoctor || false,
        preferredDates: [],
        preferredWeekdays: preferredWeekdays || undefined,
        preferredTimeStart: preferredTimeStart || undefined,
        preferredTimeEnd: preferredTimeEnd || undefined,
        attendanceType: attendanceType || 'presencial',
        status: 'waiting',
      });
      emitUpdate('waitlist:created');
      res.status(201).json(entry);
    } catch (error) {
      console.error("Error creating public waitlist entry:", error);
      res.status(500).json({ error: "Erro ao adicionar à lista de espera" });
    }
  });

  app.get("/api/public/availability", async (req, res) => {
    try {
      const { doctorId, date, duration } = req.query;
      if (!doctorId || !date) {
        return res.status(400).json({ error: "doctorId e date são obrigatórios" });
      }
      let durationMinutes = duration ? parseInt(duration as string) : 30;
      if (isNaN(durationMinutes) || durationMinutes < 5 || durationMinutes > 480) {
        durationMinutes = 30;
      }
      const availability = await storage.getDoctorAvailability(doctorId as string, date as string, durationMinutes);
      res.json(availability);
    } catch (error) {
      console.error("Error fetching public availability:", error);
      res.status(500).json({ error: "Erro ao buscar disponibilidade" });
    }
  });

  app.post("/api/public/appointments", async (req, res) => {
    try {
      const { clinicId } = req.body;
      if (!clinicId) {
        return res.status(400).json({ error: "clinicId é obrigatório" });
      }
      const clinic = await storage.getClinic(clinicId);
      if (!clinic || clinic.status !== 'active') {
        return res.status(404).json({ error: "Clínica não encontrada" });
      }
      
      let clientId = req.body.clientId;
      if (!clientId && req.body.patientName) {
        let birthDate: string | null = null;
        if (req.body.patientAge) {
          const age = parseInt(req.body.patientAge);
          if (!isNaN(age)) {
            const birthYear = new Date().getFullYear() - age;
            birthDate = `${birthYear}-01-01`;
          }
        }
        
        const existingClient = await storage.findClientByNameOrPhone(
          req.body.patientName, 
          req.body.patientPhone || undefined,
          clinicId
        );
        
        if (existingClient) {
          clientId = existingClient.id;
          const clientUpdates: any = {};
          if (req.body.convenioId && !existingClient.convenioId) clientUpdates.convenioId = req.body.convenioId;
          if (req.body.convenioNumber && !existingClient.convenioNumber) clientUpdates.convenioNumber = req.body.convenioNumber;
          if (req.body.patientCpf && !existingClient.cpf) clientUpdates.cpf = req.body.patientCpf.replace(/\D/g, '');
          if (req.body.patientPhone && !existingClient.phone) clientUpdates.phone = req.body.patientPhone;
          if (Object.keys(clientUpdates).length > 0) {
            await storage.updateClient(existingClient.id, clientUpdates);
          }
        } else {
          const clientResponse = await storage.createClient({
            fullName: req.body.patientName,
            phone: req.body.patientPhone || null,
            birthDate: birthDate,
            clinicId: clinicId,
            cpf: req.body.patientCpf ? req.body.patientCpf.replace(/\D/g, '') : null,
            convenioId: req.body.convenioId || null,
            convenioNumber: req.body.convenioNumber || null,
          });
          clientId = clientResponse.id;
        }
      }
      
      const telemedicineRoomId = req.body.attendanceType === 'telemedicina'
        ? `vissmed-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`
        : null;

      const appointmentData = {
        clinicId,
        clientId,
        patientName: req.body.patientName,
        patientPhone: req.body.patientPhone || null,
        patientAge: req.body.patientAge ? parseInt(req.body.patientAge) : null,
        date: req.body.date,
        time: req.body.time,
        duration: req.body.duration || 30,
        type: req.body.type || 'consultation',
        status: 'scheduled',
        doctor: req.body.doctor,
        specialty: req.body.specialty || null,
        attendanceType: req.body.attendanceType || 'presencial',
        paymentType: req.body.paymentType || 'particular',
        paymentStatus: 'pending',
        convenioId: req.body.convenioId || null,
        convenioNumber: req.body.convenioNumber || null,
        telemedicineRoomId,
        source: 'online',
        notes: req.body.notes || null,
      };

      // Validate that the time slot is not during a doctor's break
      if (appointmentData.doctor && appointmentData.date && appointmentData.time) {
        const teamMembers = await storage.getTeamMembers();
        const doctor = teamMembers.find(m => m.name === appointmentData.doctor);
        if (doctor) {
          const isDuringBreak = await storage.isTimeDuringBreak(doctor.id, appointmentData.date, appointmentData.time);
          if (isDuringBreak) {
            return res.status(400).json({ error: "Este horário está durante uma pausa programada do médico. Escolha outro horário." });
          }
        }
      }

      const validatedData = insertAppointmentSchema.parse(appointmentData);
      const appointment = await storage.createAppointment(validatedData);

      emitUpdate('appointments:created');

      if (appointment.patientPhone && appointment.doctor && appointment.date && appointment.time) {
        sendNewAppointmentNotification(storage, {
          id: appointment.id,
          clinicId: appointment.clinicId,
          patientName: appointment.patientName,
          patientPhone: appointment.patientPhone,
          date: appointment.date,
          time: appointment.time,
          doctor: appointment.doctor,
          specialty: appointment.specialty,
        }).catch(err => console.error("[WhatsApp] Error sending new appointment notification:", err));
      }

      res.status(201).json(appointment);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Dados de agendamento inválidos", details: error.errors });
      }
      console.error("Error creating public appointment:", error);
      res.status(500).json({ error: "Erro ao criar agendamento" });
    }
  });

  app.post("/api/public/checkout-telemedicine", async (req, res) => {
    try {
      const { clinicId, patientName, patientPhone, patientAge, date, time, duration, type, doctor, specialty, attendanceType, paymentType, convenioId, convenioNumber, notes, consultationPrice } = req.body;

      if (!clinicId || !patientName || !date || !time || !doctor) {
        return res.status(400).json({ error: "Dados obrigatórios ausentes" });
      }

      const clinic = await storage.getClinic(clinicId);
      if (!clinic || clinic.status !== 'active') {
        return res.status(404).json({ error: "Clínica não encontrada" });
      }

      if (!clinic.moduleOnlinePayments) {
        return res.status(400).json({ message: 'Esta clínica não aceita pagamentos online' });
      }

      let clientId = req.body.clientId;
      if (!clientId && patientName) {
        let birthDate: string | null = null;
        if (patientAge) {
          const age = parseInt(patientAge);
          if (!isNaN(age)) {
            const birthYear = new Date().getFullYear() - age;
            birthDate = `${birthYear}-01-01`;
          }
        }

        const existingClient = await storage.findClientByNameOrPhone(
          patientName,
          patientPhone || undefined,
          clinicId
        );

        if (existingClient) {
          clientId = existingClient.id;
        } else {
          const clientResponse = await storage.createClient({
            fullName: patientName,
            phone: patientPhone || null,
            birthDate: birthDate,
            clinicId: clinicId,
            convenioId: convenioId || null,
            convenioNumber: convenioNumber || null,
          });
          clientId = clientResponse.id;
        }
      }

      const telemedicineRoomId = `vissmed-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;

      const appointmentPayload = {
        clinicId,
        clientId,
        patientName,
        patientPhone: patientPhone || null,
        patientAge: patientAge ? parseInt(patientAge) : null,
        date,
        time,
        duration: duration || 30,
        type: type || 'consultation',
        status: 'scheduled',
        doctor,
        specialty: specialty || null,
        attendanceType: attendanceType || 'telemedicina',
        paymentType: paymentType || 'particular',
        paymentStatus: 'pending',
        paymentMethod: null,
        convenioId: convenioId || null,
        convenioNumber: convenioNumber || null,
        telemedicineRoomId: attendanceType === 'telemedicina' ? telemedicineRoomId : null,
        source: 'online',
        notes: notes || null,
      };

      const pending = await storage.createPendingTelemedicine({
        clinicId,
        appointmentData: JSON.stringify(appointmentPayload),
        status: 'pending',
      });

      let unitAmount = 10000;
      if (consultationPrice) {
        const parsed = parseFloat(consultationPrice);
        if (!isNaN(parsed) && parsed > 0) {
          unitAmount = Math.round(parsed * 100);
        }
      }

      const { getUncachableStripeClient } = await import('./stripeClient');
      const stripe = await getUncachableStripeClient();

      const customDomain = process.env.CUSTOM_DOMAIN;
      const baseUrl = customDomain ? `https://${customDomain}` : `https://${process.env.REPLIT_DOMAINS?.split(',')[0]}`;

      const checkoutParams: any = {
        locale: 'pt-BR',
        payment_method_types: ['card', 'pix'],
        line_items: [{
          price_data: {
            currency: 'brl',
            product_data: {
              name: `${attendanceType === 'telemedicina' ? 'Consulta Telemedicina' : 'Consulta'} - ${doctor}`,
              description: `${specialty || 'Consulta'} em ${date} às ${time}`,
            },
            unit_amount: unitAmount,
          },
          quantity: 1,
        }],
        mode: 'payment',
        success_url: `${baseUrl}/pagamento-confirmado?session_id={CHECKOUT_SESSION_ID}&pending_id=${pending.id}`,
        cancel_url: `${baseUrl}/agendar/${clinic.slug || clinicId}?cancelled=true`,
        metadata: {
          pendingTelemedicineId: pending.id,
          clinicId,
        },
        expires_at: Math.floor(Date.now() / 1000) + 3600,
      };

      let session;
      try {
        session = await stripe.checkout.sessions.create(checkoutParams);
      } catch (pixError: any) {
        if (pixError.message?.includes('pix')) {
          checkoutParams.payment_method_types = ['card'];
          session = await stripe.checkout.sessions.create(checkoutParams);
        } else {
          throw pixError;
        }
      }

      await storage.updatePendingTelemedicineSessionId(pending.id, session.id!);

      res.json({ url: session.url });
    } catch (error: any) {
      console.error("Error creating telemedicine checkout:", error);
      res.status(500).json({ error: "Erro ao criar sessão de pagamento" });
    }
  });

  app.get("/api/public/appointment-payment-status/:id", async (req, res) => {
    try {
      const appointment = await storage.getAppointment(req.params.id);
      if (!appointment) {
        return res.status(404).json({ error: "Não encontrado" });
      }
      res.json({ paid: appointment.paymentStatus === 'paid' });
    } catch (error) {
      res.status(500).json({ error: "Erro interno" });
    }
  });

  app.get("/api/public/pending-telemedicine/:id", async (req, res) => {
    try {
      const sessionId = req.query.session_id as string;
      const pending = await storage.getPendingTelemedicine(req.params.id);
      if (!pending) {
        return res.status(404).json({ error: "Não encontrado" });
      }
      if (sessionId && pending.stripeSessionId && sessionId !== pending.stripeSessionId) {
        return res.status(403).json({ error: "Acesso negado" });
      }
      const data = JSON.parse(pending.appointmentData);
      res.json({
        status: pending.status,
        appointmentData: {
          doctor: data.doctor,
          specialty: data.specialty,
          date: data.date,
          time: data.time,
          attendanceType: data.attendanceType,
        }
      });
    } catch (error) {
      console.error("Error fetching pending telemedicine:", error);
      res.status(500).json({ error: "Erro interno" });
    }
  });

  app.get("/confirmar-agenda", async (req, res) => {
    const id = req.query.id as string;
    if (!id) {
      return res.send(generateResponseHtml("error", "Link inválido", "O link não contém as informações necessárias."));
    }

    try {
      const notification = await storage.getNotification(id);

      if (notification) {
        if (notification.status === 'confirmed') {
          const [y, m, d] = notification.availableDate.split("-");
          return res.send(generateResponseHtml("info", "Já confirmado", `Sua consulta para ${d}/${m}/${y} às ${notification.availableTime} com ${notification.doctorName} já estava confirmada.`));
        }

        if (notification.status === 'dismissed') {
          return res.send(generateResponseHtml("info", "Cancelado anteriormente", "Esta vaga já foi cancelada anteriormente."));
        }

        const existingAppointments = await storage.getAppointments(
          notification.clinicId || undefined,
          notification.availableDate,
          notification.doctorName
        );
        const slotTaken = existingAppointments.some(
          a => a.time === notification.availableTime && 
               a.status !== 'cancelled'
        );

        if (slotTaken) {
          await storage.updateNotification(id, { status: 'dismissed', resolvedAt: new Date() } as any);
          return res.send(generateResponseHtml("error", "Horário indisponível", "Infelizmente este horário já foi preenchido por outro paciente."));
        }

        const waitlistEntry = await storage.getWaitingListEntry(notification.waitingListId);
        const client = waitlistEntry ? await storage.findClientByNameOrPhone(notification.patientName, notification.contactPhone, notification.clinicId || undefined) : null;

        const confirmAttendanceType = waitlistEntry?.attendanceType || 'presencial';
        const newAppointment = await storage.createAppointment({
          clinicId: notification.clinicId || undefined,
          clientId: client?.id || undefined,
          patientName: notification.patientName,
          patientPhone: notification.contactPhone,
          date: notification.availableDate,
          time: notification.availableTime,
          duration: 30,
          type: "consultation",
          attendanceType: confirmAttendanceType,
          telemedicineRoomId: confirmAttendanceType === 'telemedicina'
            ? `vissmed-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`
            : undefined,
          status: "confirmed",
          doctor: notification.doctorName,
          specialty: notification.specialty || undefined,
          confirmationChannel: "whatsapp",
          notes: "Agendado via confirmação WhatsApp (lista de espera)",
        });

        await storage.confirmNotification(id);

        const dismissed = await storage.dismissNotificationsForSlot(
          notification.doctorName, notification.availableDate, notification.availableTime, id, notification.clinicId || undefined
        );
        if (dismissed > 0) {
          console.log(`[Waitlist] Auto-dismissed ${dismissed} other notification(s) for slot ${notification.doctorName} ${notification.availableDate} ${notification.availableTime}`);
        }

        if (notification.waitingListId) {
          await storage.updateWaitingListEntry(notification.waitingListId, { status: 'scheduled' });
        }

        const whatsappMsg = await storage.getWhatsappMessageByNotificationId(id);
        if (whatsappMsg) {
          await storage.updateWhatsappMessage(whatsappMsg.id, { confirmedAt: new Date() });
        }

        emitUpdate('appointments:updated');
        emitUpdate('notifications:updated');

        const [y, m, d] = notification.availableDate.split("-");
        return res.send(generateResponseHtml(
          "success",
          "Consulta confirmada!",
          `Sua consulta foi agendada com sucesso.<br><br>
          <strong>Médico:</strong> ${notification.doctorName}<br>
          <strong>Especialidade:</strong> ${notification.specialty || '-'}<br>
          <strong>Data:</strong> ${d}/${m}/${y}<br>
          <strong>Horário:</strong> ${notification.availableTime}<br><br>
          Obrigado por confirmar!`
        ));
      }

      const appointment = await storage.getAppointment(id);
      if (appointment) {
        if (appointment.status === 'cancelled') {
          return res.send(generateResponseHtml("info", "Já cancelado", "Esta consulta já foi cancelada anteriormente."));
        }
        if (appointment.status === 'completed' || appointment.status === 'in-progress') {
          return res.send(generateResponseHtml("info", "Consulta realizada", "Esta consulta já foi realizada ou está em andamento."));
        }
        if (appointment.status === 'confirmed') {
          const [y, m, d] = appointment.date.split("-");
          const formattedDate = `${d}/${m}/${y}`;
          return res.send(generateResponseHtml("info", "Já confirmado", `Sua consulta para ${formattedDate} às ${appointment.time} com ${appointment.doctor} já estava confirmada.`));
        }

        await storage.updateAppointment(id, { status: 'confirmed' });

        const sentConfirmation = await storage.getSentConfirmationByAppointment(id);
        if (sentConfirmation) {
          await storage.updateSentConfirmation(sentConfirmation.id, {
            status: 'confirmed',
            confirmedAt: new Date(),
          });
        }

        emitUpdate('appointments:updated');

        const [y, m, d] = appointment.date.split("-");
        const formattedDate = `${d}/${m}/${y}`;

        return res.send(generateResponseHtml(
          "success",
          "Consulta Confirmada!",
          `Sua consulta para ${formattedDate} às ${appointment.time} com ${appointment.doctor} foi confirmada com sucesso.`
        ));
      }

      return res.send(generateResponseHtml("error", "Não encontrado", "Este link não é válido ou já expirou."));
    } catch (error) {
      console.error("Error confirming via WhatsApp link:", error);
      return res.send(generateResponseHtml("error", "Erro", "Ocorreu um erro ao processar sua confirmação. Tente novamente ou entre em contato com a clínica."));
    }
  });

  app.get("/cancelar-agenda", async (req, res) => {
    const id = req.query.id as string;
    if (!id) {
      return res.send(generateResponseHtml("error", "Link inválido", "O link não contém as informações necessárias."));
    }

    try {
      const notification = await storage.getNotification(id);

      if (notification) {
        if (notification.status === 'dismissed') {
          return res.send(generateResponseHtml("info", "Já cancelado", "Esta vaga já foi cancelada anteriormente."));
        }

        if (notification.status === 'confirmed') {
          return res.send(generateResponseHtml("info", "Já confirmado", "Esta consulta já foi confirmada. Para cancelar, entre em contato com a clínica."));
        }

        await storage.dismissNotification(id);

        if (notification.waitingListId) {
          const waitlistEntry = await storage.getWaitingListEntry(notification.waitingListId);
          if (waitlistEntry && (waitlistEntry.status === 'contacted' || waitlistEntry.status === 'waiting')) {
            await storage.updateWaitingListEntry(notification.waitingListId, { status: 'waiting' });
          }
        }

        emitUpdate('notifications:updated');

        return res.send(generateResponseHtml(
          "cancelled",
          "Vaga recusada",
          "Você recusou esta vaga. Você continuará na lista de espera e será notificado quando outro horário estiver disponível."
        ));
      }

      const appointment = await storage.getAppointment(id);
      if (appointment) {
        if (appointment.status === 'cancelled') {
          return res.send(generateResponseHtml("info", "Já cancelado", "Esta consulta já foi cancelada anteriormente."));
        }
        if (appointment.status === 'completed' || appointment.status === 'in-progress') {
          return res.send(generateResponseHtml("info", "Consulta realizada", "Esta consulta já foi realizada e não pode ser cancelada."));
        }

        const [y, m, d] = appointment.date.split("-");
        const formattedDate = `${d}/${m}/${y}`;

        return res.send(generateCancelFormHtml(id, appointment.patientName, formattedDate, appointment.time, appointment.doctor, appointment.specialty || ""));
      }

      return res.send(generateResponseHtml("error", "Não encontrado", "Este link não é válido ou já expirou."));
    } catch (error) {
      console.error("Error cancelling via WhatsApp link:", error);
      return res.send(generateResponseHtml("error", "Erro", "Ocorreu um erro ao processar sua solicitação. Tente novamente ou entre em contato com a clínica."));
    }
  });

  app.post("/api/cancel-appointment-reminder", async (req, res) => {
    const { appointmentId, reason } = req.body;
    if (!appointmentId) {
      return res.status(400).json({ error: "ID do agendamento é obrigatório" });
    }

    try {
      const appointment = await storage.getAppointment(appointmentId);
      if (!appointment) {
        return res.status(404).json({ error: "Agendamento não encontrado" });
      }

      if (appointment.status === 'cancelled') {
        return res.status(400).json({ error: "Consulta já cancelada" });
      }

      if (appointment.status === 'completed' || appointment.status === 'in-progress') {
        return res.status(400).json({ error: "Consulta já realizada" });
      }

      const cancelNote = reason ? `Cancelado pelo paciente via WhatsApp: ${reason}` : "Cancelado pelo paciente via WhatsApp";
      const existingNotes = appointment.notes ? `${appointment.notes}\n${cancelNote}` : cancelNote;

      await storage.updateAppointment(appointmentId, {
        status: 'cancelled',
        notes: existingNotes,
      });

      const sentReminders = await storage.getSentReminders(appointmentId);
      for (const sr of sentReminders) {
        if (sr.status === 'sent') {
          await storage.updateSentReminder(sr.id, {
            status: 'cancelled',
            cancelledAt: new Date(),
            cancelReason: reason || null,
          });
        }
      }

      const sentConfirmation = await storage.getSentConfirmationByAppointment(appointmentId);
      if (sentConfirmation) {
        await storage.updateSentConfirmation(sentConfirmation.id, {
          status: 'cancelled',
          cancelledAt: new Date(),
          cancelReason: reason || 'Cancelado pelo paciente',
        });
      }

      emitUpdate('appointments:updated');

      return res.json({ success: true });
    } catch (error) {
      console.error("Error cancelling appointment via reminder:", error);
      return res.status(500).json({ error: "Erro ao cancelar consulta" });
    }
  });

  // ==================== Doctor Signatures ====================

  // GET /api/signatures/me - Get active signature for logged-in doctor
  app.get("/api/signatures/me", async (req, res) => {
    try {
      if (!req.session?.userId) {
        return res.status(401).json({ error: "Não autenticado" });
      }

      let teamMemberId: string | undefined;
      const userRole = req.session.user?.role;

      if (userRole === 'doctor') {
        teamMemberId = (req.session.user as any)?.teamMemberId;
      } else {
        teamMemberId = req.query.teamMemberId as string | undefined;
      }

      if (!teamMemberId) {
        return res.status(400).json({ error: "teamMemberId não encontrado" });
      }

      const clinicId = (req.session.user as any)?.clinicId;
      if (!clinicId) {
        return res.status(400).json({ error: "clinicId não encontrado" });
      }

      const signature = await storage.getDoctorSignature(teamMemberId, clinicId);
      if (!signature) {
        return res.status(404).json({ error: "Assinatura não encontrada" });
      }

      res.json(signature);
    } catch (error) {
      console.error("Error fetching doctor signature:", error);
      res.status(500).json({ error: "Erro ao buscar assinatura" });
    }
  });

  // POST /api/signatures - Save doctor signature
  app.post("/api/signatures", async (req, res) => {
    try {
      if (!req.session?.userId) {
        return res.status(401).json({ error: "Não autenticado" });
      }

      const { teamMemberId, signatureData } = req.body;
      if (!teamMemberId || !signatureData) {
        return res.status(400).json({ error: "teamMemberId e signatureData são obrigatórios" });
      }

      const clinicId = (req.session.user as any)?.clinicId;
      if (!clinicId) {
        return res.status(400).json({ error: "clinicId não encontrado" });
      }

      const signature = await storage.saveDoctorSignature({
        teamMemberId,
        signatureData,
        clinicId,
      });

      res.status(201).json(signature);
    } catch (error) {
      console.error("Error saving doctor signature:", error);
      res.status(500).json({ error: "Erro ao salvar assinatura" });
    }
  });

  // POST /api/signed-documents - Create signed document record
  app.post("/api/signed-documents", async (req, res) => {
    try {
      if (!req.session?.userId) {
        return res.status(401).json({ error: "Não autenticado" });
      }

      const clinicId = (req.session.user as any)?.clinicId;
      if (!clinicId) {
        return res.status(400).json({ error: "clinicId não encontrado" });
      }

      const parsed = insertSignedDocumentSchema.safeParse({ ...req.body, clinicId });
      if (!parsed.success) {
        return res.status(400).json({ error: "Dados inválidos", details: parsed.error.errors });
      }

      const signedDocument = await storage.createSignedDocument(parsed.data);
      return res.status(201).json(signedDocument);
    } catch (error) {
      console.error("Error creating signed document:", error);
      res.status(500).json({ error: "Erro ao criar documento assinado" });
    }
  });

  // GET /api/verify/:code - Public verification of signed documents
  app.get("/api/verify/:code", async (req, res) => {
    try {
      const { code } = req.params;
      const signedDocument = await storage.getSignedDocumentByVerificationCode(code);

      if (!signedDocument) {
        return res.json({ valid: false });
      }

      res.json({
        valid: true,
        doctorName: signedDocument.doctorName,
        crm: signedDocument.crm,
        crmUf: signedDocument.crmUf,
        documentType: signedDocument.documentType,
        signedAt: signedDocument.signedAt,
        signatureProvider: signedDocument.signatureProvider,
        signatureLevel: signedDocument.signatureLevel,
        patientName: signedDocument.patientName,
      });
    } catch (error) {
      console.error("Error verifying document:", error);
      res.status(500).json({ error: "Erro ao verificar documento" });
    }
  });

  app.get("/api/tv-panel-config", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      if (!clinicId) return res.status(401).json({ error: "Não autorizado" });
      const config = await storage.getTvPanelConfig(clinicId);
      res.json(config || null);
    } catch (error) {
      console.error("Error fetching TV panel config:", error);
      res.status(500).json({ error: "Erro ao buscar configuração do painel" });
    }
  });

  app.put("/api/tv-panel-config", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      if (!clinicId) return res.status(401).json({ error: "Não autorizado" });
      const parsed = insertTvPanelConfigSchema.parse({ ...req.body, clinicId });
      const config = await storage.upsertTvPanelConfig(parsed);
      res.json(config);
    } catch (error) {
      console.error("Error saving TV panel config:", error);
      res.status(500).json({ error: "Erro ao salvar configuração do painel" });
    }
  });

  app.patch("/api/appointments/:id/recall", async (req, res) => {
    if (!req.session?.user) return res.status(401).json({ error: "Not authenticated" });
    try {
      const { id } = req.params;
      const appointment = await db.select().from(appointments).where(eq(appointments.id, id));
      if (!appointment[0]) return res.status(404).json({ error: "Appointment not found" });
      const currentCount = appointment[0].callingCount || 1;
      const updated = await db.update(appointments)
        .set({ callingCount: currentCount + 1 })
        .where(eq(appointments.id, id))
        .returning();
      const io = req.app.get('io');
      if (io) {
        io.emit('appointments:updated');
      }
      res.json(updated[0]);
    } catch (error) {
      console.error("Error recalling patient:", error);
      res.status(500).json({ error: "Erro ao rechamar paciente" });
    }
  });

  app.get("/api/public/painel/:clinicId", async (req, res) => {
    try {
      const { clinicId } = req.params;
      const config = await storage.getTvPanelConfig(clinicId);
      
      const clinic = await db.select({
        name: clinics.name,
        logo: clinics.logo,
      }).from(clinics).where(eq(clinics.id, clinicId));
      
      const today = new Date().toISOString().split('T')[0];
      const queueAppointments = await db.select({
        id: appointments.id,
        patientName: appointments.patientName,
        doctor: appointments.doctor,
        specialty: appointments.specialty,
        time: appointments.time,
        status: appointments.status,
        callingRoom: appointments.callingRoom,
        callingCount: appointments.callingCount,
      }).from(appointments).where(
        and(
          eq(appointments.clinicId, clinicId),
          eq(appointments.date, today),
          inArray(appointments.status, ['checkin', 'calling', 'in-progress'])
        )
      ).orderBy(appointments.time);

      const maskName = (name: string) => {
        const parts = name.trim().split(/\s+/);
        if (parts.length <= 1) return parts[0];
        return `${parts[0]} ${parts[1]}`;
      };

      res.json({
        config: config || null,
        clinic: clinic[0] || null,
        queue: queueAppointments.map((apt, idx) => ({
          order: idx + 1,
          patientName: maskName(apt.patientName),
          doctor: apt.doctor,
          specialty: apt.specialty,
          time: apt.time,
          status: apt.status,
          callingRoom: apt.callingRoom,
          callingCount: apt.callingCount,
        })),
      });
    } catch (error) {
      console.error("Error fetching TV panel data:", error);
      res.status(500).json({ error: "Erro ao buscar dados do painel" });
    }
  });

  // Patient Credits Routes
  app.get("/api/patient-credits/:clientId", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const credits = await storage.getPatientCredits(req.params.clientId, clinicId);
      const balance = credits.length > 0 ? parseFloat(String(credits[0].balance)) : 0;
      res.json({ credits, balance });
    } catch (error) {
      console.error("Error fetching patient credits:", error);
      res.status(500).json({ error: "Erro ao buscar créditos do paciente" });
    }
  });

  app.get("/api/patient-credits/balance/:clientId", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const balance = await storage.getPatientCreditBalance(req.params.clientId, clinicId);
      res.json({ balance });
    } catch (error) {
      console.error("Error fetching patient credit balance:", error);
      res.status(500).json({ error: "Erro ao buscar saldo de créditos" });
    }
  });

  app.post("/api/patient-credits/refund", async (req, res) => {
    try {
      const { clientId, amount, refundType, installments, description } = req.body;
      if (!clientId || !amount || !refundType) {
        return res.status(400).json({ error: "clientId, amount e refundType são obrigatórios" });
      }

      const clinicId = req.session.user?.clinicId;
      const refundAmount = parseFloat(amount);
      if (isNaN(refundAmount) || refundAmount <= 0) {
        return res.status(400).json({ error: "Valor de devolução inválido" });
      }

      const currentBalance = await storage.getPatientCreditBalance(clientId, clinicId);
      if (refundAmount > currentBalance) {
        return res.status(400).json({ error: "Valor de devolução excede o saldo disponível" });
      }

      const createdCredits = [];

      if (refundType === 'installment' && installments && installments > 1) {
        const installmentAmount = Math.round((refundAmount / installments) * 100) / 100;
        let remaining = refundAmount;
        let runningBalance = currentBalance;

        for (let i = 1; i <= installments; i++) {
          const thisAmount = i === installments ? remaining : installmentAmount;
          remaining -= thisAmount;
          runningBalance -= thisAmount;

          const credit = await storage.createPatientCredit({
            clinicId,
            clientId,
            type: 'refund',
            amount: String(-thisAmount),
            balance: String(Math.round(runningBalance * 100) / 100),
            description: description || `Devolução parcelada ${i}/${installments}`,
            refundType: 'installment',
            refundInstallments: installments,
            refundInstallmentNumber: i,
          });
          createdCredits.push(credit);
        }
      } else {
        const newBalance = currentBalance - refundAmount;
        const credit = await storage.createPatientCredit({
          clinicId,
          clientId,
          type: 'refund',
          amount: String(-refundAmount),
          balance: String(Math.round(newBalance * 100) / 100),
          description: description || (refundType === 'total' ? 'Devolução total' : 'Devolução parcial'),
          refundType,
        });
        createdCredits.push(credit);
      }

      const newBalance = await storage.getPatientCreditBalance(clientId, clinicId);
      res.json({ credits: createdCredits, balance: newBalance });
    } catch (error) {
      console.error("Error processing refund:", error);
      res.status(500).json({ error: "Erro ao processar devolução" });
    }
  });

  registerApiV1Routes(app);

  return httpServer;
}

function generateResponseHtml(type: "success" | "error" | "info" | "cancelled", title: string, message: string): string {
  const icons: Record<string, string> = {
    success: `<svg width="56" height="56" viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="28" cy="28" r="28" fill="#4a9f91" fill-opacity="0.12"/>
      <circle cx="28" cy="28" r="20" fill="#4a9f91" fill-opacity="0.18"/>
      <path d="M19 28.5L24.5 34L37 22" stroke="#4a9f91" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`,
    error: `<svg width="56" height="56" viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="28" cy="28" r="28" fill="#ef4444" fill-opacity="0.10"/>
      <circle cx="28" cy="28" r="20" fill="#ef4444" fill-opacity="0.15"/>
      <path d="M22 22L34 34M34 22L22 34" stroke="#ef4444" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,
    info: `<svg width="56" height="56" viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="28" cy="28" r="28" fill="#4a9f91" fill-opacity="0.10"/>
      <circle cx="28" cy="28" r="20" fill="#4a9f91" fill-opacity="0.15"/>
      <path d="M28 22v2M28 28v6" stroke="#4a9f91" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,
    cancelled: `<svg width="56" height="56" viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="28" cy="28" r="28" fill="#f59e0b" fill-opacity="0.10"/>
      <circle cx="28" cy="28" r="20" fill="#f59e0b" fill-opacity="0.15"/>
      <path d="M28 20v10M28 34v2" stroke="#f59e0b" stroke-width="2.5" stroke-linecap="round"/>
    </svg>`,
  };
  const accentColors: Record<string, string> = {
    success: "#4a9f91",
    error: "#ef4444",
    info: "#4a9f91",
    cancelled: "#f59e0b",
  };
  const accent = accentColors[type];
  const icon = icons[type];

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Vissmed - ${title}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background-image: url('/med-bg.jpg');
      background-size: cover;
      background-position: center;
      background-repeat: no-repeat;
      background-color: #d4eeea;
    }
    .card {
      background: rgba(255,255,255,0.82);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border-radius: 24px;
      padding: 44px 36px 36px;
      max-width: 420px;
      width: 100%;
      text-align: center;
      box-shadow: 0 8px 40px rgba(0,76,72,0.10), 0 2px 8px rgba(0,0,0,0.06);
    }
    .icon-wrap { display: flex; justify-content: center; margin-bottom: 20px; }
    .title {
      font-size: 22px;
      font-weight: 700;
      color: #1a2e2c;
      margin-bottom: 14px;
      letter-spacing: -0.3px;
    }
    .message {
      font-size: 15px;
      color: #4b5563;
      line-height: 1.7;
    }
    .message strong { color: #1a2e2c; font-weight: 600; }
    .divider {
      height: 1px;
      background: rgba(0,0,0,0.07);
      margin: 28px 0 18px;
    }
    .logo {
      font-size: 12px;
      font-weight: 600;
      color: ${accent};
      letter-spacing: 1.5px;
      text-transform: uppercase;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon-wrap">${icon}</div>
    <div class="title">${title}</div>
    <div class="message">${message}</div>
    <div class="divider"></div>
    <div class="logo">Vissmed</div>
  </div>
</body>
</html>`;
}

function generateCancelFormHtml(appointmentId: string, patientName: string, date: string, time: string, doctor: string, specialty: string): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Vissmed - Cancelar Consulta</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background-image: url('/med-bg.jpg');
      background-size: cover;
      background-position: center;
      background-repeat: no-repeat;
      background-color: #d4eeea;
    }
    .card {
      background: rgba(255,255,255,0.82);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border-radius: 24px;
      padding: 36px 28px 28px;
      max-width: 420px;
      width: 100%;
      box-shadow: 0 8px 40px rgba(0,76,72,0.10), 0 2px 8px rgba(0,0,0,0.06);
    }
    .icon-wrap { display: flex; justify-content: center; margin-bottom: 16px; }
    .title {
      font-size: 20px;
      font-weight: 700;
      color: #1a2e2c;
      text-align: center;
      margin-bottom: 18px;
      letter-spacing: -0.3px;
    }
    .info {
      background: rgba(74,159,145,0.07);
      border-radius: 14px;
      padding: 14px 16px;
      margin-bottom: 20px;
    }
    .info-row {
      display: flex;
      justify-content: space-between;
      padding: 5px 0;
      font-size: 14px;
      color: #4b5563;
      border-bottom: 1px solid rgba(0,0,0,0.05);
    }
    .info-row:last-child { border-bottom: none; }
    .info-row strong { color: #1a2e2c; font-weight: 600; }
    .label {
      font-size: 13px;
      font-weight: 600;
      color: #374151;
      margin-bottom: 8px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    textarea {
      width: 100%;
      min-height: 80px;
      border: 1.5px solid rgba(0,0,0,0.10);
      border-radius: 14px;
      padding: 10px 14px;
      font-size: 14px;
      font-family: inherit;
      resize: vertical;
      margin-bottom: 16px;
      background: rgba(255,255,255,0.7);
      color: #1a2e2c;
    }
    textarea:focus { outline: none; border-color: #4a9f91; background: rgba(255,255,255,0.9); }
    .btn {
      width: 100%;
      padding: 13px;
      border: none;
      border-radius: 9999px;
      font-size: 15px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
    }
    .btn-cancel {
      background: #ef4444;
      color: white;
      margin-bottom: 10px;
    }
    .btn-cancel:hover { background: #dc2626; }
    .btn-cancel:disabled { background: #9ca3af; cursor: not-allowed; }
    .btn-back {
      background: rgba(0,0,0,0.05);
      color: #374151;
    }
    .btn-back:hover { background: rgba(0,0,0,0.09); }
    .success-msg {
      display: none;
      text-align: center;
      padding: 10px 0 6px;
    }
    .success-msg .success-icon { display: flex; justify-content: center; margin-bottom: 16px; }
    .success-msg .s-title { font-size: 20px; font-weight: 700; color: #1a2e2c; margin-bottom: 10px; }
    .success-msg .desc { font-size: 14px; color: #4b5563; line-height: 1.6; }
    .error-msg {
      display: none;
      background: rgba(239,68,68,0.08);
      color: #dc2626;
      padding: 10px 14px;
      border-radius: 10px;
      font-size: 13px;
      margin-bottom: 12px;
      text-align: center;
    }
    .divider { height: 1px; background: rgba(0,0,0,0.07); margin: 22px 0 16px; }
    .logo {
      font-size: 12px;
      font-weight: 600;
      color: #4a9f91;
      text-align: center;
      letter-spacing: 1.5px;
      text-transform: uppercase;
    }
  </style>
</head>
<body>
  <div class="card">
    <div id="form-section">
      <div class="icon-wrap">
        <svg width="52" height="52" viewBox="0 0 52 52" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="26" cy="26" r="26" fill="#ef4444" fill-opacity="0.10"/>
          <circle cx="26" cy="26" r="18" fill="#ef4444" fill-opacity="0.15"/>
          <path d="M26 16v11M26 31v2" stroke="#ef4444" stroke-width="2.5" stroke-linecap="round"/>
        </svg>
      </div>
      <div class="title">Cancelar Consulta</div>
      <div class="info">
        <div class="info-row"><span>Paciente</span><strong>${patientName}</strong></div>
        <div class="info-row"><span>Médico</span><strong>${doctor}</strong></div>
        ${specialty ? `<div class="info-row"><span>Especialidade</span><strong>${specialty}</strong></div>` : ''}
        <div class="info-row"><span>Data</span><strong>${date}</strong></div>
        <div class="info-row"><span>Horário</span><strong>${time}</strong></div>
      </div>
      <div class="label">Motivo do cancelamento (opcional)</div>
      <textarea id="reason" placeholder="Informe o motivo do cancelamento..."></textarea>
      <div id="error-msg" class="error-msg"></div>
      <button class="btn btn-cancel" id="btn-cancel" onclick="cancelAppointment()">Confirmar Cancelamento</button>
      <button class="btn btn-back" onclick="window.close()">Voltar</button>
    </div>
    <div id="success-section" class="success-msg">
      <div class="success-icon">
        <svg width="56" height="56" viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="28" cy="28" r="28" fill="#4a9f91" fill-opacity="0.12"/>
          <circle cx="28" cy="28" r="20" fill="#4a9f91" fill-opacity="0.18"/>
          <path d="M19 28.5L24.5 34L37 22" stroke="#4a9f91" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>
      <div class="s-title">Consulta Cancelada</div>
      <div class="desc">Sua consulta foi cancelada com sucesso.<br>Entre em contato com a clínica para reagendar.</div>
    </div>
    <div class="divider"></div>
    <div class="logo">Vissmed</div>
  </div>
  <script>
    async function cancelAppointment() {
      const btn = document.getElementById('btn-cancel');
      const reason = document.getElementById('reason').value.trim();
      const errorMsg = document.getElementById('error-msg');
      btn.disabled = true;
      btn.textContent = 'Cancelando...';
      errorMsg.style.display = 'none';
      try {
        const res = await fetch('/api/cancel-appointment-reminder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ appointmentId: '${appointmentId}', reason })
        });
        const data = await res.json();
        if (res.ok && data.success) {
          document.getElementById('form-section').style.display = 'none';
          document.getElementById('success-section').style.display = 'block';
        } else {
          errorMsg.textContent = data.error || 'Erro ao cancelar. Tente novamente.';
          errorMsg.style.display = 'block';
          btn.disabled = false;
          btn.textContent = 'Confirmar Cancelamento';
        }
      } catch (e) {
        errorMsg.textContent = 'Erro de conexão. Tente novamente.';
        errorMsg.style.display = 'block';
        btn.disabled = false;
        btn.textContent = 'Confirmar Cancelamento';
      }
    }
  </script>
</body>
</html>`;
}

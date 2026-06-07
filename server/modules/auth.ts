import type { Express, Request, Response, NextFunction } from "express";
import { storage } from "../storage";
import bcrypt from "bcryptjs";
import { authLimiter, authLimiterByUsername } from "../middleware/rate-limiter";
import multer from "multer";
import path from "path";
import fs from "fs";
import { generateSlug } from "./shared";
import { certStatusFromExpiry } from "./nfse-shared";
import { audit } from "../audit";
import { sendWhatsAppText } from "../whatsapp-service";

interface ResetCodeEntry {
  code: string;
  phone: string;
  expiresAt: number;
  userType: "user" | "team";
  userId: string;
  clinicId: string | null;
  attempts: number;
}

const resetCodes = new Map<string, ResetCodeEntry>();

function cleanupExpiredCodes() {
  const now = Date.now();
  for (const [key, entry] of resetCodes) {
    if (entry.expiresAt < now) resetCodes.delete(key);
  }
}

setInterval(cleanupExpiredCodes, 60_000);

function generateCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 6) return "***";
  return `(${digits.slice(0, 2)}) •••••-${digits.slice(-4)}`;
}

export function registerAuthRoutes(app: Express) {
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
        audit(req, "LOGIN", "session", user.id, {
          clinicId: user.clinicId,
          userId: user.id,
          userName: user.name,
          userRole: user.role,
          metadata: { loginType: "users" },
        });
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
        audit(req, "LOGIN", "session", teamMember.id, {
          clinicId: teamMember.clinicId,
          userId: teamMember.id,
          userName: teamMember.name,
          userRole: sessionRole || 'doctor',
          metadata: { loginType: "team_members" },
        });
        return res.json({ 
          id: teamMember.id, 
          username: teamMember.username, 
          name: teamMember.name, 
          role: sessionRole || 'doctor',
          teamMemberId: teamMember.id,
          clinicId: teamMember.clinicId || undefined
        });
      }
      
      audit(req, "LOGIN_FAILED", "session", null, {
        metadata: { username },
      });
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
    const clinicId = req.session.user?.clinicId;
    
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
    const user = req.session?.user;
    if (user) {
      audit(req, "LOGOUT", "session", user.id);
    }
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
    
    const clinicId = req.session.user?.clinicId;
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
      const sessionClinicId = req.session.user?.clinicId;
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
            nfseAmbiente: clinic.nfseAmbiente || 'homologacao',
            nfseAliquotaIss: clinic.nfseAliquotaIss || '5',
            nfseItemListaServico: clinic.nfseItemListaServico || '0801',
            nfseCodigoTributarioMunicipio: clinic.nfseCodigoTributarioMunicipio || '',
            nfseCertHasCertificate: !!clinic.nfseCertData,
            nfseCertFilename: clinic.nfseCertFilename || '',
            nfseCertExpiresAt: clinic.nfseCertExpiresAt || null,
            nfseCertStatus: clinic.nfseCertData ? (certStatusFromExpiry(clinic.nfseCertExpiresAt) || '') : '',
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
            nfseAmbiente: clinic.nfseAmbiente || 'homologacao',
            nfseAliquotaIss: clinic.nfseAliquotaIss || '5',
            nfseItemListaServico: clinic.nfseItemListaServico || '0801',
            nfseCodigoTributarioMunicipio: clinic.nfseCodigoTributarioMunicipio || '',
            nfseCertHasCertificate: !!clinic.nfseCertData,
            nfseCertFilename: clinic.nfseCertFilename || '',
            nfseCertExpiresAt: clinic.nfseCertExpiresAt || null,
            nfseCertStatus: clinic.nfseCertData ? (certStatusFromExpiry(clinic.nfseCertExpiresAt) || '') : '',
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
      const sessionClinicId = req.session.user?.clinicId;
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
        const teamMember = await storage.getTeamMember(userId, req.session.user.clinicId);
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

      const { name, username, clinicName, cep, address, addressNumber, city, state, phone, cnpj, inscricaoMunicipal, codigoMunicipio, nfseAmbiente, nfseAliquotaIss, nfseItemListaServico, nfseCodigoTributarioMunicipio, bankName, bankAgency, bankAccount, bankAccountType, pixKeyType, pixKey, accountHolder, accountHolderCpfCnpj } = req.body;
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
        const clinicUpdate: { name?: string; cep?: string; address?: string; addressNumber?: string; city?: string; state?: string; phone?: string; cnpj?: string; inscricaoMunicipal?: string; codigoMunicipio?: string; nfseAmbiente?: string; nfseAliquotaIss?: string; nfseItemListaServico?: string; nfseCodigoTributarioMunicipio?: string; bankName?: string; bankAgency?: string; bankAccount?: string; bankAccountType?: string; pixKeyType?: string; pixKey?: string; accountHolder?: string; accountHolderCpfCnpj?: string } = {};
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
        if (nfseAmbiente !== undefined && ['homologacao', 'producao'].includes(nfseAmbiente)) {
          if (nfseAmbiente === 'producao') {
            const clinicForCert = await storage.getClinic(user.clinicId);
            const certOk = !!clinicForCert?.nfseCertData && certStatusFromExpiry(clinicForCert?.nfseCertExpiresAt) === 'valido';
            if (!certOk) {
              return res.status(400).json({ error: "Para ativar o ambiente de Produção, envie um certificado digital A1 (.pfx) válido e não expirado." });
            }
          }
          clinicUpdate.nfseAmbiente = nfseAmbiente;
        }
        if (nfseAliquotaIss !== undefined) {
          clinicUpdate.nfseAliquotaIss = String(nfseAliquotaIss).trim();
        }
        if (nfseItemListaServico !== undefined) {
          clinicUpdate.nfseItemListaServico = String(nfseItemListaServico).trim();
        }
        if (nfseCodigoTributarioMunicipio !== undefined) {
          clinicUpdate.nfseCodigoTributarioMunicipio = String(nfseCodigoTributarioMunicipio).trim();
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
      req.session.user!.clinicName = updatedUser.clinicName ?? undefined;

      res.json({ success: true, user: { id: updatedUser.id, name: updatedUser.name, username: updatedUser.username, role: updatedUser.role, avatar: updatedUser.avatar, clinicName: updatedUser.clinicName } });
    } catch (error) {
      console.error("Error updating profile:", error);
      res.status(500).json({ error: "Erro ao atualizar perfil" });
    }
  });

  const avatarUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
  });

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

      let clinicId = req.session.user?.clinicId;
      if (!clinicId) {
        const user = await storage.getUser(req.session.user!.id);
        clinicId = user?.clinicId ?? undefined;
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

  app.post("/api/auth/forgot-password", authLimiter, async (req, res) => {
    try {
      const { username } = req.body;
      if (!username) {
        return res.status(400).json({ error: "Informe o nome de usuario" });
      }

      let phone: string | null = null;
      let userId: string = "";
      let userType: "user" | "team" = "user";
      let clinicId: string | null = null;

      const user = await storage.getUserByUsername(username);
      if (user) {
        userId = user.id;
        clinicId = user.clinicId || null;
        userType = "user";
        if (clinicId) {
          const team = await storage.getTeamMembers(clinicId);
          const match = team.find(
            (m) => m.email === user.username || m.username === user.username
          );
          if (match?.phone) phone = match.phone;
        }
        if (!phone) {
          const clinic = clinicId ? await storage.getClinic(clinicId) : null;
          if (clinic?.phone) phone = clinic.phone;
        }
      } else {
        const member = await storage.getTeamMemberByUsername(username);
        if (member && member.hasLogin && member.phone) {
          userId = member.id;
          clinicId = member.clinicId || null;
          userType = "team";
          phone = member.phone;
        }
      }

      if (!phone || !userId) {
        return res.json({
          sent: true,
          maskedPhone: "(••) •••••-••••",
          message: "Se o usuario existir e tiver telefone cadastrado, um codigo sera enviado",
        });
      }

      const code = generateCode();
      const key = username.toLowerCase().trim();
      resetCodes.set(key, {
        code,
        phone,
        expiresAt: Date.now() + 10 * 60 * 1000,
        userType,
        userId,
        clinicId,
        attempts: 0,
      });

      let whatsappConfig = clinicId
        ? await storage.getWhatsappApiConfig(clinicId)
        : null;
      if (!whatsappConfig) {
        whatsappConfig = await storage.getFirstWhatsappApiConfig();
      }

      if (whatsappConfig?.accessToken && whatsappConfig?.apiUrl) {
        const text = `Vissmed - Codigo de recuperacao de senha: ${code}\n\nEsse codigo expira em 10 minutos. Se voce nao solicitou, ignore esta mensagem.`;
        const result = await sendWhatsAppText(
          whatsappConfig.apiUrl,
          whatsappConfig.accessToken,
          phone,
          text
        );
        if (!result.success) {
          console.error("[PasswordReset] WhatsApp send failed:", result.error);
        }
      } else {
        console.error("[PasswordReset] No WhatsApp config available to send reset code");
      }

      console.log(`[PasswordReset] Code generated for user: ${username}`);

      res.json({
        sent: true,
        maskedPhone: maskPhone(phone),
        message: "Codigo enviado via WhatsApp",
      });
    } catch (error) {
      console.error("Error in forgot-password:", error);
      res.status(500).json({ error: "Erro ao processar solicitacao" });
    }
  });

  app.post("/api/auth/verify-reset-code", authLimiter, async (req, res) => {
    try {
      const { username, code } = req.body;
      if (!username || !code) {
        return res.status(400).json({ error: "Dados incompletos" });
      }

      const key = username.toLowerCase().trim();
      const entry = resetCodes.get(key);

      if (!entry || entry.expiresAt < Date.now()) {
        resetCodes.delete(key);
        return res
          .status(400)
          .json({ error: "Codigo expirado ou invalido. Solicite um novo." });
      }

      if (entry.attempts >= 5) {
        resetCodes.delete(key);
        return res
          .status(429)
          .json({ error: "Muitas tentativas. Solicite um novo codigo." });
      }

      entry.attempts++;

      if (entry.code !== code.trim()) {
        return res.status(400).json({ error: "Codigo incorreto" });
      }

      res.json({ valid: true });
    } catch (error) {
      console.error("Error verifying reset code:", error);
      res.status(500).json({ error: "Erro ao verificar codigo" });
    }
  });

  app.post("/api/auth/reset-password", authLimiter, async (req, res) => {
    try {
      const { username, code, newPassword } = req.body;
      if (!username || !code || !newPassword) {
        return res.status(400).json({ error: "Dados incompletos" });
      }

      if (newPassword.length < 4) {
        return res
          .status(400)
          .json({ error: "A senha deve ter pelo menos 4 caracteres" });
      }

      const key = username.toLowerCase().trim();
      const entry = resetCodes.get(key);

      if (!entry || entry.expiresAt < Date.now() || entry.code !== code.trim()) {
        resetCodes.delete(key);
        return res
          .status(400)
          .json({ error: "Codigo expirado ou invalido. Solicite um novo." });
      }

      const hashed = await bcrypt.hash(newPassword, 10);

      if (entry.userType === "user") {
        await storage.updateUser(entry.userId, { password: hashed });
      } else {
        await storage.updateTeamMember(entry.userId, { password: hashed });
      }

      resetCodes.delete(key);
      console.log(`[PasswordReset] Password reset successful for user: ${username}`);
      res.json({ success: true, message: "Senha redefinida com sucesso" });
    } catch (error) {
      console.error("Error resetting password:", error);
      res.status(500).json({ error: "Erro ao redefinir senha" });
    }
  });
}

import type { Express, Request } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { eq, and, gt, sql, desc } from "drizzle-orm";
import { db } from "../../db/drizzle";
import {
  patientEmailOtps,
  clients,
  type Client,
} from "@shared/schema";
import { audit } from "../../audit";
import { sendEmail, otpEmailTemplate, passwordResetEmailTemplate, welcomeEmailTemplate } from "../../mailer";
import {
  patientOtpLimiter,
  patientAuthLimiter,
} from "../../middleware/rate-limiter";
import { requirePatientAuth, requirePatientPending } from "../../middleware/require-patient-auth";
import {
  normalizeEmail,
  normalizeCpf,
  normalizeUsername,
  isValidEmail,
  isValidCpf,
  isValidUsername,
  isStrongPassword,
  getClinicByIdOrSlug,
  clinicIsActive,
  getClientByPortalUsername,
  getClientByPortalEmail,
  suggestUsername,
  findUniqueUsername,
} from "./helpers";

const OTP_TTL_MIN = 10;
const OTP_MAX_ATTEMPTS = 5;
const PENDING_TTL_MS = 15 * 60 * 1000; // 15 min after OTP verify
const LGPD_VERSION = "v1.0";

function generate6DigitCode(): string {
  // Cryptographically secure 6-digit code (100000–999999).
  return String(crypto.randomInt(100000, 1000000));
}

async function patientAuditFor(req: Request, action: string, entity: string, entityId: string | null, metadata?: any) {
  const patient = req.session?.patient;
  audit(req, action as any, entity as any, entityId, {
    clinicId: patient?.clinicId || metadata?.clinicId || null,
    userId: patient?.clientId || null,
    userName: patient?.name || metadata?.name || "patient",
    userRole: "patient",
    metadata,
  });
}

function setPatientSession(req: Request, client: Client) {
  req.session.patient = {
    clientId: client.id,
    clinicId: client.clinicId,
    name: client.fullName,
    email: client.portalEmail || client.email || "",
    loggedInAt: Date.now(),
  };
  delete req.session.patientPending;
}

async function consumeOtp(opts: { email: string; clinicId: string; code: string; purpose: string }): Promise<"ok" | "invalid" | "expired"> {
  const e = normalizeEmail(opts.email);
  const rows = await db
    .select()
    .from(patientEmailOtps)
    .where(
      and(
        eq(patientEmailOtps.email, e),
        eq(patientEmailOtps.clinicId, opts.clinicId),
        eq(patientEmailOtps.purpose, opts.purpose),
        eq(patientEmailOtps.consumed, false),
      ),
    )
    .orderBy(desc(patientEmailOtps.createdAt))
    .limit(1);
  const row = rows[0];
  if (!row) return "invalid";
  if (row.expiresAt < new Date()) return "expired";
  if (row.attempts >= OTP_MAX_ATTEMPTS) return "expired";
  const ok = await bcrypt.compare(opts.code, row.codeHash);
  if (!ok) {
    await db.update(patientEmailOtps).set({ attempts: row.attempts + 1 }).where(eq(patientEmailOtps.id, row.id));
    return "invalid";
  }
  await db.update(patientEmailOtps).set({ consumed: true, attempts: row.attempts + 1 }).where(eq(patientEmailOtps.id, row.id));
  return "ok";
}

async function issueOtp(opts: { email: string; clinicId: string; purpose: string; ip?: string }) {
  const code = generate6DigitCode();
  const codeHash = await bcrypt.hash(code, 10);
  await db.insert(patientEmailOtps).values({
    email: normalizeEmail(opts.email),
    clinicId: opts.clinicId,
    codeHash,
    purpose: opts.purpose,
    expiresAt: new Date(Date.now() + OTP_TTL_MIN * 60 * 1000),
    ipAddress: opts.ip || null,
  });
  return code;
}

export function registerPatientPortalAuthRoutes(app: Express) {
  // ===== Public (no patient auth) =====

  // GET clinic info (lookup by slug) for the login screen
  app.get("/api/patient-portal/clinic/:slugOrId", async (req, res) => {
    try {
      const clinic = await getClinicByIdOrSlug(req.params.slugOrId);
      if (!clinic || !clinicIsActive(clinic)) {
        return res.status(404).json({ error: "Clínica não encontrada" });
      }
      res.json({
        id: clinic.id,
        name: clinic.name,
        slug: clinic.slug,
        logo: clinic.logo,
        phone: clinic.phone,
        moduleTelemedicine: clinic.moduleTelemedicine,
        moduleOnlinePayments: clinic.moduleOnlinePayments,
      });
    } catch (err) {
      console.error("[patient-portal] clinic lookup", err);
      res.status(500).json({ error: "Erro ao buscar clínica" });
    }
  });

  // Send OTP to email (anti-enumeration: always 200 if input is valid)
  app.post("/api/patient-portal/auth/otp/start", patientOtpLimiter, async (req, res) => {
    try {
      const email = normalizeEmail(req.body?.email);
      const clinicId = (req.body?.clinicId || "").toString();
      if (!isValidEmail(email) || !clinicId) {
        return res.status(400).json({ error: "E-mail e clínica são obrigatórios" });
      }
      const clinic = await getClinicByIdOrSlug(clinicId);
      if (!clinic || !clinicIsActive(clinic)) {
        // Always 200 for anti-enumeration, but skip mailer
        return res.json({ ok: true });
      }
      const code = await issueOtp({ email, clinicId: clinic.id, purpose: "login_start", ip: req.ip });
      const tpl = otpEmailTemplate({ code, clinicName: clinic.name, minutesValid: OTP_TTL_MIN });
      const result = await sendEmail({ to: email, ...tpl });
      audit(req, "OTP_SENT" as any, "patient_email_otps" as any, null, {
        clinicId: clinic.id,
        userRole: "patient",
        metadata: { email, purpose: "login_start", provider: result.provider, simulated: result.simulated || false },
      });
      res.json({ ok: true });
    } catch (err) {
      console.error("[patient-portal] otp/start", err);
      res.status(500).json({ error: "Erro ao enviar código" });
    }
  });

  // CPF-first OTP start: lookup patient by CPF + clinic, send OTP to email on file.
  app.post("/api/patient-portal/auth/cpf-start", patientOtpLimiter, async (req, res) => {
    try {
      const cpf = normalizeCpf(req.body?.cpf);
      const clinicIdInput = (req.body?.clinicId || "").toString();
      if (!isValidCpf(cpf) || !clinicIdInput) {
        return res.status(400).json({ error: "CPF e clínica são obrigatórios" });
      }
      const clinic = await getClinicByIdOrSlug(clinicIdInput);
      if (!clinic || !clinicIsActive(clinic)) {
        // Neutral response, consistent with the anti-enumeration posture of
        // /otp/start (the public clinic-lookup endpoint already gates existence).
        return res.json({ status: "not_found" });
      }
      const rows = await db
        .select()
        .from(clients)
        .where(and(eq(clients.clinicId, clinic.id), eq(clients.cpf, cpf)))
        .limit(1);
      const client = rows[0];
      if (!client) {
        return res.json({ status: "not_found" });
      }
      if (client.portalAccessEnabled === false) {
        audit(req, "PORTAL_ACCESS_BLOCKED" as any, "clients" as any, client.id, {
          clinicId: clinic.id,
          userRole: "patient",
          metadata: { reason: "portal_disabled" },
        });
        return res.status(403).json({ error: "Portal desativado para este paciente. Procure a clínica." });
      }
      const email = normalizeEmail(client.portalEmail || client.email || "");
      if (!email) {
        return res.json({ status: "no_email" });
      }
      const code = await issueOtp({ email, clinicId: clinic.id, purpose: "login_start", ip: req.ip });
      const tpl = otpEmailTemplate({ code, clinicName: clinic.name, minutesValid: OTP_TTL_MIN });
      const result = await sendEmail({ to: email, ...tpl });
      req.session.patientPreOtp = {
        cpf,
        clinicId: clinic.id,
        email,
        expiresAt: Date.now() + OTP_TTL_MIN * 60 * 1000,
      };
      audit(req, "OTP_SENT" as any, "patient_email_otps" as any, null, {
        clinicId: clinic.id,
        userRole: "patient",
        metadata: { email, purpose: "login_start_by_cpf", provider: result.provider, simulated: result.simulated || false },
      });
      const [user, domain] = email.split("@");
      const masked = user.length <= 2 ? user[0] + "***" : user.slice(0, 2) + "***";
      return res.json({ status: "sent", emailHint: `${masked}@${domain}` });
    } catch (err) {
      console.error("[patient-portal] cpf-start", err);
      res.status(500).json({ error: "Erro ao enviar código" });
    }
  });

  // Verify OTP from CPF flow (uses session-stored email)
  app.post("/api/patient-portal/auth/cpf-otp/verify", patientAuthLimiter, async (req, res) => {
    try {
      const code = (req.body?.code || "").toString().trim();
      const pre = req.session.patientPreOtp;
      if (!pre || pre.expiresAt < Date.now()) {
        return res.status(400).json({ error: "Sessão expirada. Reinicie o login." });
      }
      if (!/^\d{6}$/.test(code)) {
        return res.status(400).json({ error: "Código inválido" });
      }
      const clinic = await getClinicByIdOrSlug(pre.clinicId);
      if (!clinic || !clinicIsActive(clinic)) {
        return res.status(400).json({ error: "Código inválido ou expirado" });
      }
      const status = await consumeOtp({ email: pre.email, clinicId: clinic.id, code, purpose: "login_start" });
      if (status !== "ok") {
        return res.status(400).json({ error: "Código inválido ou expirado" });
      }
      const rows = await db
        .select()
        .from(clients)
        .where(and(eq(clients.clinicId, clinic.id), eq(clients.cpf, pre.cpf)))
        .limit(1);
      const client = rows[0];
      if (!client) {
        delete req.session.patientPreOtp;
        return res.status(404).json({ error: "Paciente não encontrado" });
      }
      // Existing account → login
      if (client.portalAccessEnabled !== false && client.portalPasswordHash) {
        setPatientSession(req, client);
        delete req.session.patientPreOtp;
        await db.update(clients).set({ portalLastAccess: new Date(), portalEmailVerified: true }).where(eq(clients.id, client.id));
        audit(req, "LOGIN" as any, "patient_session" as any, client.id, {
          clinicId: clinic.id,
          userId: client.id,
          userName: client.fullName,
          userRole: "patient",
          metadata: { method: "otp_by_cpf" },
        });
        return res.json({ status: "logged_in", patient: { id: client.id, name: client.fullName } });
      }
      // No account yet → setup credentials path (use pending session)
      req.session.patientPending = {
        email: pre.email,
        clinicId: clinic.id,
        verifiedAt: Date.now(),
        expiresAt: Date.now() + PENDING_TTL_MS,
      };
      delete req.session.patientPreOtp;
      const suggestion = await findUniqueUsername(clinic.id, client.fullName);
      audit(req, "OTP_VERIFIED" as any, "patient_email_otps" as any, null, {
        clinicId: clinic.id,
        userRole: "patient",
        metadata: { email: pre.email, method: "cpf" },
      });
      return res.json({
        status: "setup_required",
        patient: {
          name: client.fullName,
          phone: client.phone,
          birthDate: client.birthDate,
          suggestedUsername: suggestion,
        },
        cpf: pre.cpf,
      });
    } catch (err) {
      console.error("[patient-portal] cpf-otp/verify", err);
      res.status(500).json({ error: "Erro ao validar código" });
    }
  });

  // Verify OTP -> create temporary "pending" session
  app.post("/api/patient-portal/auth/otp/verify", patientAuthLimiter, async (req, res) => {
    try {
      const email = normalizeEmail(req.body?.email);
      const clinicIdInput = (req.body?.clinicId || "").toString();
      const code = (req.body?.code || "").toString().trim();
      if (!isValidEmail(email) || !clinicIdInput || !/^\d{6}$/.test(code)) {
        return res.status(400).json({ error: "Dados inválidos" });
      }
      const clinic = await getClinicByIdOrSlug(clinicIdInput);
      if (!clinic || !clinicIsActive(clinic)) {
        return res.status(400).json({ error: "Código inválido ou expirado" });
      }
      const status = await consumeOtp({ email, clinicId: clinic.id, code, purpose: "login_start" });
      if (status !== "ok") {
        return res.status(400).json({ error: "Código inválido ou expirado" });
      }
      // If client already has account on this email, log them straight in (passwordless).
      const existingByEmail = await getClientByPortalEmail(clinic.id, email);
      if (existingByEmail && existingByEmail.portalAccessEnabled && existingByEmail.portalEmailVerified && existingByEmail.portalPasswordHash) {
        setPatientSession(req, existingByEmail);
        await db.update(clients).set({ portalLastAccess: new Date() }).where(eq(clients.id, existingByEmail.id));
        audit(req, "LOGIN" as any, "patient_session" as any, existingByEmail.id, {
          clinicId: clinic.id,
          userId: existingByEmail.id,
          userName: existingByEmail.fullName,
          userRole: "patient",
          metadata: { method: "otp" },
        });
        return res.json({ status: "logged_in", patient: { id: existingByEmail.id, name: existingByEmail.fullName } });
      }

      req.session.patientPending = {
        email,
        clinicId: clinic.id,
        verifiedAt: Date.now(),
        expiresAt: Date.now() + PENDING_TTL_MS,
      };
      audit(req, "OTP_VERIFIED" as any, "patient_email_otps" as any, null, {
        clinicId: clinic.id,
        userRole: "patient",
        metadata: { email },
      });
      res.json({ status: "verified" });
    } catch (err) {
      console.error("[patient-portal] otp/verify", err);
      res.status(500).json({ error: "Erro ao validar código" });
    }
  });

  // CPF check: requires pending session, returns whether client exists in this clinic
  app.post("/api/patient-portal/auth/cpf-check", patientAuthLimiter, requirePatientPending, async (req, res) => {
    try {
      const cpf = normalizeCpf(req.body?.cpf);
      if (!isValidCpf(cpf)) return res.status(400).json({ error: "CPF inválido" });
      const pending = req.session.patientPending!;
      const rows = await db
        .select()
        .from(clients)
        .where(and(eq(clients.clinicId, pending.clinicId), eq(clients.cpf, cpf)))
        .limit(1);
      const client = rows[0];
      if (!client) {
        return res.json({ status: "new" });
      }
      // Block if portal disabled by admin
      if (client.portalAccessEnabled === false) {
        audit(req, "PORTAL_ACCESS_BLOCKED" as any, "clients" as any, client.id, {
          clinicId: pending.clinicId,
          userRole: "patient",
          metadata: { reason: "portal_disabled" },
        });
        return res.status(403).json({ error: "Portal desativado para este paciente. Procure a clínica." });
      }
      if (client.portalPasswordHash && client.portalUsername) {
        return res.json({
          status: "existing_account",
          patient: { name: client.fullName, portalUsername: client.portalUsername },
        });
      }
      // Anti-takeover: only allow setup-credentials if the OTP email already
      // matches an email previously registered for this patient by the clinic.
      const onFile = [normalizeEmail(client.email || ""), normalizeEmail(client.portalEmail || "")].filter(Boolean);
      if (!onFile.includes(pending.email)) {
        audit(req, "PORTAL_ACCESS_BLOCKED" as any, "clients" as any, client.id, {
          clinicId: pending.clinicId,
          userRole: "patient",
          metadata: { reason: "email_mismatch_setup" },
        });
        return res.json({
          status: "existing_email_mismatch",
          patient: { name: client.fullName },
        });
      }
      const suggestion = await findUniqueUsername(pending.clinicId, client.fullName);
      return res.json({
        status: "existing_no_account",
        patient: {
          name: client.fullName,
          phone: client.phone,
          birthDate: client.birthDate,
          suggestedUsername: suggestion,
        },
      });
    } catch (err) {
      console.error("[patient-portal] cpf-check", err);
      res.status(500).json({ error: "Erro ao verificar CPF" });
    }
  });

  // Signup: brand-new client + portal credentials
  app.post("/api/patient-portal/auth/signup", patientAuthLimiter, requirePatientPending, async (req, res) => {
    try {
      const pending = req.session.patientPending!;
      const cpf = normalizeCpf(req.body?.cpf);
      const name = (req.body?.name || "").toString().trim();
      const phone = (req.body?.phone || "").toString().trim();
      const birthDate = (req.body?.birthDate || "").toString().trim() || null;
      const username = normalizeUsername(req.body?.username);
      const password = (req.body?.password || "").toString();
      const lgpdConsent = req.body?.lgpdConsent === true;

      if (!isValidCpf(cpf)) return res.status(400).json({ error: "CPF inválido" });
      if (name.length < 3) return res.status(400).json({ error: "Nome muito curto" });
      if (!isValidUsername(username)) return res.status(400).json({ error: "Usuário inválido (4-32 caracteres, somente letras minúsculas, números, ., _ ou -)" });
      if (!isStrongPassword(password)) return res.status(400).json({ error: "Senha deve ter ao menos 8 caracteres" });
      if (!lgpdConsent) return res.status(400).json({ error: "É necessário aceitar os termos de uso e privacidade" });

      // Re-check no client exists with this CPF
      const existing = await db
        .select()
        .from(clients)
        .where(and(eq(clients.clinicId, pending.clinicId), eq(clients.cpf, cpf)))
        .limit(1);
      if (existing[0]) {
        return res.status(409).json({ error: "Já existe um cadastro com este CPF. Use a opção 'Já tenho cadastro'." });
      }
      // Username must be unique
      const usernameInUse = await getClientByPortalUsername(pending.clinicId, username);
      if (usernameInUse) return res.status(409).json({ error: "Usuário já em uso. Escolha outro." });
      const emailInUse = await getClientByPortalEmail(pending.clinicId, pending.email);
      if (emailInUse) return res.status(409).json({ error: "E-mail já vinculado a outra conta." });

      const passwordHash = await bcrypt.hash(password, 12);
      const inserted = await db
        .insert(clients)
        .values({
          clinicId: pending.clinicId,
          fullName: name,
          cpf,
          phone: phone || null,
          email: pending.email,
          birthDate: birthDate || null,
          status: "active",
          portalEmail: pending.email,
          portalEmailVerified: true,
          portalUsername: username,
          portalPasswordHash: passwordHash,
          portalAccessEnabled: true,
          portalLgpdAcceptedAt: new Date(),
          portalLgpdVersion: LGPD_VERSION,
          portalLastAccess: new Date(),
        } as any)
        .returning();
      const client = inserted[0];

      setPatientSession(req, client);
      audit(req, "CREATE" as any, "clients" as any, client.id, {
        clinicId: pending.clinicId,
        userId: client.id,
        userName: client.fullName,
        userRole: "patient",
        newData: { source: "patient_portal_signup", lgpdVersion: LGPD_VERSION },
      });
      audit(req, "LOGIN" as any, "patient_session" as any, client.id, {
        clinicId: pending.clinicId,
        userId: client.id,
        userName: client.fullName,
        userRole: "patient",
        metadata: { method: "signup" },
      });

      // Send welcome email (best-effort)
      const clinic = await getClinicByIdOrSlug(pending.clinicId);
      const baseUrl = (process.env.CUSTOM_DOMAIN ? `https://${process.env.CUSTOM_DOMAIN}` : `https://${process.env.REPLIT_DOMAINS?.split(",")[0] || "vissmed.com.br"}`);
      const portalUrl = `${baseUrl}/p/${clinic?.slug || pending.clinicId}/portal`;
      const tpl = welcomeEmailTemplate({ name: client.fullName, clinicName: clinic?.name || "Vissmed", portalUrl });
      sendEmail({ to: pending.email, ...tpl }).catch(() => {});

      res.json({ status: "logged_in", patient: { id: client.id, name: client.fullName } });
    } catch (err) {
      console.error("[patient-portal] signup", err);
      res.status(500).json({ error: "Erro ao criar conta" });
    }
  });

  // Setup credentials for existing patient (no portal account yet)
  app.post("/api/patient-portal/auth/setup-credentials", patientAuthLimiter, requirePatientPending, async (req, res) => {
    try {
      const pending = req.session.patientPending!;
      const cpf = normalizeCpf(req.body?.cpf);
      const username = normalizeUsername(req.body?.username);
      const password = (req.body?.password || "").toString();
      const lgpdConsent = req.body?.lgpdConsent === true;
      if (!isValidCpf(cpf)) return res.status(400).json({ error: "CPF inválido" });
      if (!isValidUsername(username)) return res.status(400).json({ error: "Usuário inválido" });
      if (!isStrongPassword(password)) return res.status(400).json({ error: "Senha deve ter ao menos 8 caracteres" });
      if (!lgpdConsent) return res.status(400).json({ error: "É necessário aceitar os termos" });

      const rows = await db
        .select()
        .from(clients)
        .where(and(eq(clients.clinicId, pending.clinicId), eq(clients.cpf, cpf)))
        .limit(1);
      const client = rows[0];
      if (!client) return res.status(404).json({ error: "CPF não encontrado nesta clínica" });
      // Anti-takeover: enforce email-on-file match (defense-in-depth, even if
      // cpf-check was bypassed)
      const onFile = [normalizeEmail(client.email || ""), normalizeEmail(client.portalEmail || "")].filter(Boolean);
      if (!onFile.includes(pending.email)) {
        audit(req, "PORTAL_ACCESS_BLOCKED" as any, "clients" as any, client.id, {
          clinicId: pending.clinicId,
          userRole: "patient",
          metadata: { reason: "email_mismatch_setup" },
        });
        return res.status(403).json({ error: "Para criar sua conta, utilize o e-mail já cadastrado na clínica. Procure a recepção se necessário." });
      }
      if (client.portalAccessEnabled === false) {
        return res.status(403).json({ error: "Portal desativado para este paciente. Procure a clínica." });
      }
      if (client.portalPasswordHash) {
        return res.status(409).json({ error: "Conta já configurada. Use seu usuário e senha para entrar." });
      }
      const usernameInUse = await getClientByPortalUsername(pending.clinicId, username);
      if (usernameInUse && usernameInUse.id !== client.id) {
        return res.status(409).json({ error: "Usuário já em uso. Escolha outro." });
      }
      const emailInUse = await getClientByPortalEmail(pending.clinicId, pending.email);
      if (emailInUse && emailInUse.id !== client.id) {
        return res.status(409).json({ error: "E-mail já vinculado a outra conta." });
      }
      const passwordHash = await bcrypt.hash(password, 12);
      const updatedRows = await db
        .update(clients)
        .set({
          portalEmail: pending.email,
          portalEmailVerified: true,
          portalUsername: username,
          portalPasswordHash: passwordHash,
          portalAccessEnabled: true,
          portalLgpdAcceptedAt: new Date(),
          portalLgpdVersion: LGPD_VERSION,
          portalLastAccess: new Date(),
          updatedAt: new Date(),
          email: client.email || pending.email,
        } as any)
        .where(eq(clients.id, client.id))
        .returning();
      const updated = updatedRows[0];
      setPatientSession(req, updated);
      audit(req, "UPDATE" as any, "clients" as any, updated.id, {
        clinicId: updated.clinicId,
        userId: updated.id,
        userName: updated.fullName,
        userRole: "patient",
        metadata: { action: "setup_portal_credentials" },
      });
      audit(req, "LOGIN" as any, "patient_session" as any, updated.id, {
        clinicId: updated.clinicId,
        userId: updated.id,
        userName: updated.fullName,
        userRole: "patient",
        metadata: { method: "setup" },
      });
      res.json({ status: "logged_in", patient: { id: updated.id, name: updated.fullName } });
    } catch (err) {
      console.error("[patient-portal] setup-credentials", err);
      res.status(500).json({ error: "Erro ao configurar credenciais" });
    }
  });

  // Standard login: clinicId + username + password
  app.post("/api/patient-portal/auth/login", patientAuthLimiter, async (req, res) => {
    try {
      const clinicIdInput = (req.body?.clinicId || "").toString();
      const username = normalizeUsername(req.body?.username);
      const password = (req.body?.password || "").toString();
      if (!clinicIdInput || !username || !password) {
        return res.status(400).json({ error: "Dados obrigatórios ausentes" });
      }
      const clinic = await getClinicByIdOrSlug(clinicIdInput);
      if (!clinic || !clinicIsActive(clinic)) {
        return res.status(401).json({ error: "Usuário ou senha incorretos" });
      }
      const client = await getClientByPortalUsername(clinic.id, username);
      if (!client || !client.portalPasswordHash) {
        audit(req, "LOGIN_FAILED" as any, "patient_session" as any, null, {
          clinicId: clinic.id,
          userRole: "patient",
          metadata: { username, reason: "no_account" },
        });
        return res.status(401).json({ error: "Usuário ou senha incorretos" });
      }
      if (client.portalAccessEnabled === false) {
        audit(req, "PORTAL_ACCESS_BLOCKED" as any, "clients" as any, client.id, {
          clinicId: clinic.id,
          userRole: "patient",
          metadata: { reason: "portal_disabled" },
        });
        return res.status(403).json({ error: "Portal desativado. Procure a clínica." });
      }
      const ok = await bcrypt.compare(password, client.portalPasswordHash);
      if (!ok) {
        audit(req, "LOGIN_FAILED" as any, "patient_session" as any, client.id, {
          clinicId: clinic.id,
          userRole: "patient",
          metadata: { username, reason: "bad_password" },
        });
        return res.status(401).json({ error: "Usuário ou senha incorretos" });
      }
      setPatientSession(req, client);
      await db.update(clients).set({ portalLastAccess: new Date() }).where(eq(clients.id, client.id));
      audit(req, "LOGIN" as any, "patient_session" as any, client.id, {
        clinicId: clinic.id,
        userId: client.id,
        userName: client.fullName,
        userRole: "patient",
        metadata: { method: "password" },
      });
      res.json({ status: "logged_in", patient: { id: client.id, name: client.fullName } });
    } catch (err) {
      console.error("[patient-portal] login", err);
      res.status(500).json({ error: "Erro ao entrar" });
    }
  });

  // Logout
  app.post("/api/patient-portal/auth/logout", async (req, res) => {
    const patient = req.session?.patient;
    if (patient) {
      audit(req, "LOGOUT" as any, "patient_session" as any, patient.clientId, {
        clinicId: patient.clinicId,
        userId: patient.clientId,
        userName: patient.name,
        userRole: "patient",
      });
    }
    delete req.session.patient;
    delete req.session.patientPending;
    res.json({ ok: true });
  });

  // Forgot password: anti-enumeration; sends OTP if account exists
  app.post("/api/patient-portal/auth/forgot-password", patientOtpLimiter, async (req, res) => {
    try {
      const clinicIdInput = (req.body?.clinicId || "").toString();
      const username = normalizeUsername(req.body?.username);
      if (!clinicIdInput || !username) return res.json({ ok: true });
      const clinic = await getClinicByIdOrSlug(clinicIdInput);
      if (!clinic || !clinicIsActive(clinic)) return res.json({ ok: true });
      const client = await getClientByPortalUsername(clinic.id, username);
      if (!client || !client.portalEmail || !client.portalAccessEnabled) return res.json({ ok: true });
      // Anti-takeover: only send password reset OTP when the portal email has
      // been verified by the patient. Otherwise an attacker could change the
      // email via clinic side and immediately recover the password.
      if (!client.portalEmailVerified) {
        audit(req, "PORTAL_ACCESS_BLOCKED" as any, "clients" as any, client.id, {
          clinicId: clinic.id,
          userRole: "patient",
          metadata: { reason: "email_not_verified_forgot" },
        });
        return res.json({ ok: true });
      }
      const code = await issueOtp({ email: client.portalEmail, clinicId: clinic.id, purpose: "password_reset", ip: req.ip });
      const tpl = passwordResetEmailTemplate({ code, clinicName: clinic.name, minutesValid: OTP_TTL_MIN });
      await sendEmail({ to: client.portalEmail, ...tpl });
      audit(req, "OTP_SENT" as any, "patient_email_otps" as any, null, {
        clinicId: clinic.id,
        userRole: "patient",
        metadata: { purpose: "password_reset", username },
      });
      res.json({ ok: true, emailHint: maskEmail(client.portalEmail) });
    } catch (err) {
      console.error("[patient-portal] forgot-password", err);
      res.json({ ok: true });
    }
  });

  app.post("/api/patient-portal/auth/reset-password", patientAuthLimiter, async (req, res) => {
    try {
      const clinicIdInput = (req.body?.clinicId || "").toString();
      const username = normalizeUsername(req.body?.username);
      const code = (req.body?.code || "").toString().trim();
      const newPassword = (req.body?.newPassword || "").toString();
      if (!clinicIdInput || !username || !/^\d{6}$/.test(code) || !isStrongPassword(newPassword)) {
        return res.status(400).json({ error: "Dados inválidos" });
      }
      const clinic = await getClinicByIdOrSlug(clinicIdInput);
      if (!clinic) return res.status(400).json({ error: "Código inválido ou expirado" });
      const client = await getClientByPortalUsername(clinic.id, username);
      if (!client || !client.portalEmail) return res.status(400).json({ error: "Código inválido ou expirado" });
      const status = await consumeOtp({ email: client.portalEmail, clinicId: clinic.id, code, purpose: "password_reset" });
      if (status !== "ok") return res.status(400).json({ error: "Código inválido ou expirado" });
      const passwordHash = await bcrypt.hash(newPassword, 12);
      await db.update(clients).set({ portalPasswordHash: passwordHash, updatedAt: new Date() } as any).where(eq(clients.id, client.id));
      audit(req, "UPDATE" as any, "clients" as any, client.id, {
        clinicId: clinic.id,
        userId: client.id,
        userName: client.fullName,
        userRole: "patient",
        metadata: { action: "password_reset" },
      });
      res.json({ ok: true });
    } catch (err) {
      console.error("[patient-portal] reset-password", err);
      res.status(500).json({ error: "Erro ao redefinir senha" });
    }
  });

  // Whoami (used to bootstrap the patient SPA)
  app.get("/api/patient-portal/auth/me", async (req, res) => {
    const p = req.session?.patient;
    if (!p) return res.status(401).json({ error: "Não autenticado" });
    const rows = await db.select().from(clients).where(eq(clients.id, p.clientId)).limit(1);
    const client = rows[0];
    if (!client || client.clinicId !== p.clinicId) {
      delete req.session.patient;
      return res.status(401).json({ error: "Sessão inválida" });
    }
    if (client.portalAccessEnabled === false) {
      delete req.session.patient;
      return res.status(403).json({ error: "Portal desativado" });
    }
    const clinic = await getClinicByIdOrSlug(client.clinicId);
    res.json({
      patient: { id: client.id, name: client.fullName, portalUsername: client.portalUsername, portalEmail: client.portalEmail },
      clinic: clinic ? { id: clinic.id, name: clinic.name, slug: clinic.slug, logo: clinic.logo, moduleTelemedicine: clinic.moduleTelemedicine, moduleOnlinePayments: clinic.moduleOnlinePayments } : null,
    });
  });
}

function maskEmail(e: string): string {
  const [u, d] = e.split("@");
  if (!u || !d) return "***";
  const visible = u.length <= 2 ? u[0] + "*" : u.slice(0, 2) + "***";
  return `${visible}@${d}`;
}

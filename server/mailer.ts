/**
 * Mailer abstraction — pluggable email sender.
 *
 * Default adapter: "console" (logs to stdout). When EMAIL_PROVIDER=resend and
 * RESEND_API_KEY is set, sends via Resend HTTP API. SendGrid adapter included
 * for future use.
 *
 * Required env to send real emails:
 *   EMAIL_PROVIDER=resend|sendgrid|console
 *   EMAIL_FROM="Vissmed <no-reply@yourdomain.com>"
 *   RESEND_API_KEY=...   (or SENDGRID_API_KEY=...)
 */
import { logger } from "./logger";

export interface SendEmailParams {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
}

export interface SendEmailResult {
  ok: boolean;
  provider: string;
  messageId?: string;
  error?: string;
  /** True when no real provider was configured and the email was only logged. */
  simulated?: boolean;
}

function getProvider(): "resend" | "sendgrid" | "console" {
  const p = (process.env.EMAIL_PROVIDER || "").toLowerCase().trim();
  if (p === "resend" || p === "sendgrid" || p === "console") return p;
  if (process.env.RESEND_API_KEY) return "resend";
  if (process.env.SENDGRID_API_KEY) return "sendgrid";
  return "console";
}

function getFrom(): string {
  return process.env.EMAIL_FROM?.trim() || "Vissmed <no-reply@vissmed.com.br>";
}

async function sendViaResend(p: SendEmailParams): Promise<SendEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { ok: false, provider: "resend", error: "RESEND_API_KEY ausente" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from: getFrom(),
        to: [p.to],
        subject: p.subject,
        html: p.html,
        text: p.text,
        reply_to: p.replyTo,
      }),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, provider: "resend", error: data?.message || `HTTP ${res.status}` };
    }
    return { ok: true, provider: "resend", messageId: data?.id };
  } catch (err: any) {
    return { ok: false, provider: "resend", error: err?.message || "erro desconhecido" };
  }
}

async function sendViaSendgrid(p: SendEmailParams): Promise<SendEmailResult> {
  const apiKey = process.env.SENDGRID_API_KEY;
  if (!apiKey) {
    return { ok: false, provider: "sendgrid", error: "SENDGRID_API_KEY ausente" };
  }
  try {
    // SendGrid wants from as { email, name }
    const fromRaw = getFrom();
    const m = fromRaw.match(/^(.*)<(.+)>$/);
    const fromObj = m ? { email: m[2].trim(), name: m[1].trim() } : { email: fromRaw };
    const res = await fetch("https://api.sendgrid.com/v3/mail/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: p.to }] }],
        from: fromObj,
        subject: p.subject,
        content: [
          ...(p.text ? [{ type: "text/plain", value: p.text }] : []),
          { type: "text/html", value: p.html },
        ],
        ...(p.replyTo ? { reply_to: { email: p.replyTo } } : {}),
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      return { ok: false, provider: "sendgrid", error: `HTTP ${res.status}: ${body.slice(0, 200)}` };
    }
    return { ok: true, provider: "sendgrid", messageId: res.headers.get("x-message-id") || undefined };
  } catch (err: any) {
    return { ok: false, provider: "sendgrid", error: err?.message || "erro desconhecido" };
  }
}

function sendViaConsole(p: SendEmailParams): SendEmailResult {
  logger.info(
    `[MAILER:console] To=${p.to} Subject="${p.subject}" — provider not configured. ` +
      `Set EMAIL_PROVIDER + RESEND_API_KEY (or SENDGRID_API_KEY) and EMAIL_FROM to enable real delivery.`,
    "mailer",
  );
  // Surface a stripped text version in the logs so admins can read OTP codes during setup.
  const previewText = (p.text || p.html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim().slice(0, 500);
  logger.info(`[MAILER:console] BODY: ${previewText}`, "mailer");
  return { ok: true, provider: "console", simulated: true };
}

export async function sendEmail(p: SendEmailParams): Promise<SendEmailResult> {
  if (!p.to || !p.subject || !p.html) {
    return { ok: false, provider: "none", error: "Parâmetros inválidos (to/subject/html)" };
  }
  const provider = getProvider();
  if (provider === "resend") return sendViaResend(p);
  if (provider === "sendgrid") return sendViaSendgrid(p);
  return sendViaConsole(p);
}

export function isMailerConfigured(): boolean {
  return getProvider() !== "console";
}

// =====================================================================
// Templates
// =====================================================================

const BRAND_TEAL = "#4a9f91";

function shell(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html><html lang="pt-BR"><head>
  <meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f4f6;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.06);">
        <tr><td style="background:${BRAND_TEAL};padding:24px 28px;color:#fff;font-weight:700;font-size:18px;letter-spacing:0.3px;">Vissmed</td></tr>
        <tr><td style="padding:32px 28px;color:#1f2937;font-size:15px;line-height:1.6;">${bodyHtml}</td></tr>
        <tr><td style="padding:18px 28px;background:#f9fafb;color:#6b7280;font-size:12px;line-height:1.5;border-top:1px solid #e5e7eb;">
          Esta mensagem foi enviada automaticamente. Se você não solicitou, pode ignorá-la com segurança.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`;
}

export function otpEmailTemplate(opts: { code: string; clinicName: string; minutesValid: number }) {
  const html = shell(
    "Código de acesso",
    `<div style="font-size:16px;font-weight:600;color:#0f172a;margin-bottom:12px;">Seu código de acesso</div>
     <div style="color:#4b5563;margin-bottom:24px;">Olá! Use o código abaixo para entrar no portal da <strong>${opts.clinicName}</strong>.</div>
     <div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:12px;padding:18px;text-align:center;font-size:34px;font-weight:700;letter-spacing:8px;color:${BRAND_TEAL};margin-bottom:20px;">${opts.code}</div>
     <div style="color:#6b7280;font-size:13px;">O código expira em ${opts.minutesValid} minutos. Não compartilhe com ninguém.</div>`,
  );
  const text = `Seu código de acesso ao portal ${opts.clinicName}: ${opts.code}\nExpira em ${opts.minutesValid} minutos.`;
  return { subject: `Seu código de acesso: ${opts.code}`, html, text };
}

export function passwordResetEmailTemplate(opts: { code: string; clinicName: string; minutesValid: number }) {
  const html = shell(
    "Recuperação de senha",
    `<div style="font-size:16px;font-weight:600;color:#0f172a;margin-bottom:12px;">Recuperação de senha</div>
     <div style="color:#4b5563;margin-bottom:24px;">Recebemos uma solicitação para redefinir sua senha no portal da <strong>${opts.clinicName}</strong>. Use o código abaixo para continuar:</div>
     <div style="background:#f0fdfa;border:1px solid #99f6e4;border-radius:12px;padding:18px;text-align:center;font-size:34px;font-weight:700;letter-spacing:8px;color:${BRAND_TEAL};margin-bottom:20px;">${opts.code}</div>
     <div style="color:#6b7280;font-size:13px;">Se não foi você, ignore este e-mail. O código expira em ${opts.minutesValid} minutos.</div>`,
  );
  const text = `Código de redefinição de senha: ${opts.code}\nExpira em ${opts.minutesValid} minutos.`;
  return { subject: `Recuperação de senha: ${opts.code}`, html, text };
}

export function welcomeEmailTemplate(opts: { name: string; clinicName: string; portalUrl: string }) {
  const html = shell(
    "Bem-vindo",
    `<div style="font-size:16px;font-weight:600;color:#0f172a;margin-bottom:12px;">Bem-vindo(a), ${opts.name}!</div>
     <div style="color:#4b5563;margin-bottom:24px;">Sua conta no portal da <strong>${opts.clinicName}</strong> foi criada com sucesso. A partir de agora, você pode acompanhar consultas, documentos, pagamentos e muito mais.</div>
     <div style="text-align:center;margin:24px 0;"><a href="${opts.portalUrl}" style="display:inline-block;background:${BRAND_TEAL};color:#fff;text-decoration:none;padding:12px 28px;border-radius:9999px;font-weight:600;">Acessar portal</a></div>`,
  );
  const text = `Bem-vindo(a), ${opts.name}! Sua conta no portal ${opts.clinicName} foi criada. Acesse: ${opts.portalUrl}`;
  return { subject: `Bem-vindo(a) ao portal ${opts.clinicName}`, html, text };
}

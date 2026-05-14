import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";
import type { Request, Response, NextFunction } from "express";
import { getRedisClient } from "../redis";
import { auditSuspiciousAccess } from "../audit";

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const user = req.session.user;
  if (!user) return res.status(401).json({ error: "Não autenticado" });
  if (user.role !== "admin" && user.role !== "master" && user.role !== "gerente") {
    auditSuspiciousAccess(req, "users", req.params.id || "_", "ROLE_DENIED");
    return res.status(403).json({ error: "Acesso negado" });
  }
  next();
}

const sendingNotificationsFallback = new Set<string>();
const NOTIF_LOCK_TTL = 300;

export const sendingNotifications = {
  async has(id: string): Promise<boolean> {
    const redis = getRedisClient();
    if (redis) {
      try {
        const exists = await redis.exists(`notif:lock:${id}`);
        return exists === 1;
      } catch {
        return sendingNotificationsFallback.has(id);
      }
    }
    return sendingNotificationsFallback.has(id);
  },
  async add(id: string): Promise<boolean> {
    const redis = getRedisClient();
    if (redis) {
      try {
        const result = await redis.set(`notif:lock:${id}`, "1", "EX", NOTIF_LOCK_TTL, "NX");
        return result === "OK";
      } catch {
        sendingNotificationsFallback.add(id);
        return true;
      }
    }
    sendingNotificationsFallback.add(id);
    return true;
  },
  async delete(id: string): Promise<void> {
    const redis = getRedisClient();
    if (redis) {
      try {
        await redis.del(`notif:lock:${id}`);
      } catch {
        sendingNotificationsFallback.delete(id);
      }
      return;
    }
    sendingNotificationsFallback.delete(id);
  },
};

export const RESOURCE_NOT_FOUND = { error: "Recurso não encontrado" };

export interface AiConfig {
  provider: string;
  token: string;
  model?: string;
  baseUrl?: string;
}

export async function callAi(config: AiConfig, prompt: string, audioData?: { mimeType: string; base64: string }): Promise<string> {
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

    if (audioData) {
      if (config.provider === 'anthropic') {
        throw new Error('Anthropic não suporta transcrição de áudio. Use Gemini ou OpenAI para essa funcionalidade.');
      }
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

export function getDefaultModel(provider: string): string {
  switch (provider) {
    case 'gemini': return 'gemini-2.5-flash';
    case 'openai': return 'gpt-4o';
    case 'anthropic': return 'claude-sonnet-4-20250514';
    default: return 'gpt-4o';
  }
}

export function generateSlug(name: string): string {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function sanitizeAiField(value: any): string | null {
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

export function generateResponseHtml(type: "success" | "error" | "info" | "cancelled", title: string, message: string): string {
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

export function generateCancelFormHtml(appointmentId: string, patientName: string, date: string, time: string, doctor: string, specialty: string, token: string = ""): string {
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
          body: JSON.stringify({ appointmentId: '${appointmentId}', token: '${token}', reason })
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

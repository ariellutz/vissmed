import type { Express } from "express";
import { storage } from "../storage";
import { emitUpdate } from "../index";
import { aiLimiter } from "../middleware/rate-limiter";
import multer from "multer";
import path from "path";
import fs from "fs";
import { insertAttendanceRecordSchema, insertConsultationRecordingSchema, insertDoctorBreakSchema } from "@shared/schema";
import { z } from "zod";
import { callAi, AiConfig, sanitizeAiField, RESOURCE_NOT_FOUND } from "./shared";
import { textToSpeech } from "../replit_integrations/audio/client";
import { audit, auditSuspiciousAccess } from "../audit";
import { getRedisClient } from "../redis";
import { isAiEnabled } from "../feature-flags";
import { addJob, getJobStatus, isQueueAvailable } from "../queue/index";

const psychologyProgressCacheFallback = new Map<string, { data: any; sessionCount: number; timestamp: number }>();
const PSYCH_CACHE_TTL = 24 * 60 * 60;

async function getPsychCache(clientId: string): Promise<{ data: any; sessionCount: number; timestamp: number } | null> {
  const redis = getRedisClient();
  if (redis) {
    try {
      const raw = await redis.get(`psych:cache:${clientId}`);
      if (raw) return JSON.parse(raw);
      return null;
    } catch {
      return psychologyProgressCacheFallback.get(clientId) || null;
    }
  }
  return psychologyProgressCacheFallback.get(clientId) || null;
}

async function setPsychCache(clientId: string, data: any, sessionCount: number): Promise<void> {
  const entry = { data, sessionCount, timestamp: Date.now() };
  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.set(`psych:cache:${clientId}`, JSON.stringify(entry), "EX", PSYCH_CACHE_TTL);
      return;
    } catch {}
  }
  psychologyProgressCacheFallback.set(clientId, entry);
}

const uploadDir = '/tmp/uploads';
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const audioUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${path.extname(file.originalname)}`),
  }),
  limits: { fileSize: 50 * 1024 * 1024 },
});

export function registerClinicalRoutes(app: Express) {
  app.get("/api/attendance-records/count-sessions/:clientId", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const clientId = req.params.clientId;
      if (clinicId) {
        const client = await storage.getClient(clientId, clinicId);
        if (!client) {
          auditSuspiciousAccess(req, "clients", clientId, "OWNERSHIP_FAILED");
          return res.status(404).json(RESOURCE_NOT_FOUND);
        }
      }
      const currentAppointmentId = req.query.currentAppointmentId as string | undefined;
      const allAppointments = await storage.getAppointments(clinicId, undefined, undefined, undefined, clientId);
      const psychologyAppointmentIds = allAppointments
        .filter(a => a.specialty?.toLowerCase() === 'psicologia')
        .map(a => a.id);
      
      if (psychologyAppointmentIds.length === 0) {
        return res.json({ count: 0 });
      }
      
      const records = await storage.getAttendanceRecordsByClientId(clientId);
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

  app.get("/api/attendance-records/last-session/:clientId", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const clientId = req.params.clientId;
      if (clinicId) {
        const client = await storage.getClient(clientId, clinicId);
        if (!client) {
          auditSuspiciousAccess(req, "clients", clientId, "OWNERSHIP_FAILED");
          return res.status(404).json(RESOURCE_NOT_FOUND);
        }
      }
      audit(req, "VIEW", "attendance_records", clientId, { metadata: { scope: "last_session" } });
      const allAppointments = await storage.getAppointments(clinicId, undefined, undefined, undefined, clientId);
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

  app.get("/api/attendance-records/:appointmentId", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const appointment = await storage.getAppointment(req.params.appointmentId, clinicId);
      if (!appointment) {
        if (clinicId) auditSuspiciousAccess(req, "attendance_records", req.params.appointmentId, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      const record = await storage.getAttendanceRecord(req.params.appointmentId);
      if (!record) {
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      audit(req, "VIEW", "attendance_records", record.id);
      res.json(record);
    } catch (error) {
      console.error("Error fetching attendance record:", error);
      res.status(500).json({ error: "Erro ao buscar registro de atendimento" });
    }
  });

  app.post("/api/attendance-records", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const createSchema = insertAttendanceRecordSchema.extend({
        startedAt: z.union([z.date(), z.string().transform(s => new Date(s))]).optional().nullable(),
        finishedAt: z.union([z.date(), z.string().transform(s => new Date(s))]).optional().nullable(),
      });
      const validatedData = createSchema.parse(req.body);
      if (clinicId && validatedData.appointmentId) {
        const appointment = await storage.getAppointment(validatedData.appointmentId, clinicId);
        if (!appointment) {
          auditSuspiciousAccess(req, "appointments", validatedData.appointmentId, "OWNERSHIP_FAILED");
          return res.status(404).json(RESOURCE_NOT_FOUND);
        }
        if (validatedData.clientId && appointment.clientId && appointment.clientId !== validatedData.clientId) {
          auditSuspiciousAccess(req, "attendance_records", validatedData.appointmentId, "OWNERSHIP_MISMATCH");
          return res.status(404).json(RESOURCE_NOT_FOUND);
        }
      }
      if (clinicId && validatedData.clientId) {
        const client = await storage.getClient(validatedData.clientId, clinicId);
        if (!client) {
          auditSuspiciousAccess(req, "clients", validatedData.clientId, "OWNERSHIP_FAILED");
          return res.status(404).json(RESOURCE_NOT_FOUND);
        }
      }
      // Garante que doctorId só persiste se for um team_member válido (evita FK violation
      // quando um admin/master sem registro em team_members está logado).
      if (validatedData.doctorId) {
        const teamMember = await storage.getTeamMember(validatedData.doctorId, clinicId);
        if (!teamMember) {
          validatedData.doctorId = null;
        }
      }
      const record = await storage.createAttendanceRecord(validatedData);
      audit(req, "CREATE", "attendance_records", record.id, { newData: record as any });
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

  app.put("/api/attendance-records/:id", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      if (clinicId) {
        const existing = await storage.getAttendanceRecordById(req.params.id);
        if (!existing) return res.status(404).json(RESOURCE_NOT_FOUND);
        const appointment = await storage.getAppointment(existing.appointmentId, clinicId);
        if (!appointment) {
          auditSuspiciousAccess(req, "attendance_records", req.params.id, "OWNERSHIP_FAILED");
          return res.status(404).json(RESOURCE_NOT_FOUND);
        }
      }
      const updateSchema = insertAttendanceRecordSchema.partial().extend({
        startedAt: z.union([z.date(), z.string().transform(s => new Date(s))]).optional().nullable(),
        finishedAt: z.union([z.date(), z.string().transform(s => new Date(s))]).optional().nullable(),
      });
      // SEGURANÇA: clinicId e appointmentId são imutáveis (isolamento multi-tenant)
      const { clinicId: _stripClinicId, appointmentId: _stripAppointmentId, ...bodyWithoutTenantKeys } = req.body || {};
      const validatedData = updateSchema.parse(bodyWithoutTenantKeys);
      if (validatedData.doctorId) {
        const teamMember = await storage.getTeamMember(validatedData.doctorId, clinicId);
        if (!teamMember) {
          validatedData.doctorId = null;
        }
      }
      const record = await storage.updateAttendanceRecord(req.params.id, validatedData);
      if (!record) {
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      audit(req, "UPDATE", "attendance_records", record.id, { newData: record as any });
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
      const clinicId = req.session.user?.clinicId;
      if (clinicId) {
        const existing = await storage.getAttendanceRecordById(req.params.id);
        if (!existing) return res.status(404).json(RESOURCE_NOT_FOUND);
        const appointment = await storage.getAppointment(existing.appointmentId, clinicId);
        if (!appointment) {
          auditSuspiciousAccess(req, "attendance_records", req.params.id, "OWNERSHIP_FAILED");
          return res.status(404).json(RESOURCE_NOT_FOUND);
        }
      }
      const updateSchema = insertAttendanceRecordSchema.partial().extend({
        startedAt: z.union([z.date(), z.string().transform(s => new Date(s))]).optional().nullable(),
        finishedAt: z.union([z.date(), z.string().transform(s => new Date(s))]).optional().nullable(),
      });
      // SEGURANÇA: clinicId e appointmentId são imutáveis (isolamento multi-tenant)
      const { clinicId: _stripClinicId, appointmentId: _stripAppointmentId, ...bodyWithoutTenantKeys } = req.body || {};
      const validatedData = updateSchema.parse(bodyWithoutTenantKeys);
      if (validatedData.doctorId) {
        const teamMember = await storage.getTeamMember(validatedData.doctorId, clinicId);
        if (!teamMember) {
          validatedData.doctorId = null;
        }
      }
      const record = await storage.updateAttendanceRecord(req.params.id, validatedData);
      if (!record) {
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      audit(req, "UPDATE", "attendance_records", record.id, { newData: record as any });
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

  app.post("/api/psychology-progress/:clientId", aiLimiter, async (req, res) => {
    if (!isAiEnabled()) {
      return res.status(503).json({ error: "Funcionalidade de IA temporariamente desativada." });
    }
    if (!req.session?.user) {
      return res.status(401).json({ error: "Não autenticado" });
    }

    try {
      const { clientId } = req.params;
      const clinicId = req.session.user.clinicId;

      console.log(`[psychology-progress] processing request for clinicId=${clinicId}`);

      let psychAiConfig: AiConfig | null = null;
      if (clinicId) {
        const clinic = await storage.getClinic(clinicId);
        console.log(`[psychology-progress] clinic found=${!!clinic} hasToken=${!!clinic?.aiPsychologyToken}`);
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

      const clinicalFields = ['demandDescription','mainComplaint','emotionalState','moodAppearance','cognitiveAssessment','behavioralObservations','familyDynamics','socialRelationships','riskAssessment','therapeuticTechniques','therapeuticObjectives','sessionEvolution','diagnosis','treatmentPlan','homeworkAssignments','observations'] as const;
      const recordsWithData = psychologyRecords.filter(r =>
        clinicalFields.some(field => r[field] && String(r[field]).trim().length > 0)
      );

      console.log(`[psychology-progress] records with data=${recordsWithData.length}`);

      if (recordsWithData.length === 0) {
        return res.status(400).json({ error: "Nenhuma sessão com dados clínicos preenchidos encontrada. Preencha ao menos uma sessão para gerar a análise." });
      }

      const cached = await getPsychCache(clientId);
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

      await setPsychCache(clientId, analysisData, recordsWithData.length);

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
    if (!isAiEnabled()) {
      return res.status(503).json({ error: "Funcionalidade de IA temporariamente desativada." });
    }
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

  app.post("/api/consultation-recordings", async (req, res) => {
    try {
      const validatedData = insertConsultationRecordingSchema.parse(req.body);
      const clinicId = req.session.user?.clinicId;
      if (clinicId && validatedData.clientId) {
        const client = await storage.getClient(validatedData.clientId, clinicId);
        if (!client) {
          auditSuspiciousAccess(req, "clients", validatedData.clientId, "OWNERSHIP_FAILED");
          return res.status(404).json(RESOURCE_NOT_FOUND);
        }
      }
      if (clinicId && validatedData.appointmentId) {
        const appointment = await storage.getAppointment(validatedData.appointmentId, clinicId);
        if (!appointment) {
          auditSuspiciousAccess(req, "appointments", validatedData.appointmentId, "OWNERSHIP_FAILED");
          return res.status(404).json(RESOURCE_NOT_FOUND);
        }
        if (validatedData.clientId && appointment.clientId && appointment.clientId !== validatedData.clientId) {
          auditSuspiciousAccess(req, "consultation_recordings", validatedData.appointmentId, "OWNERSHIP_MISMATCH");
          return res.status(404).json(RESOURCE_NOT_FOUND);
        }
      }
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

  app.post("/api/consultation-recordings/transcribe-audio", aiLimiter, (req, res, next) => {
    if (!isAiEnabled()) {
      return res.status(503).json({ error: "Funcionalidade de IA temporariamente desativada." });
    }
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

      if (clinicId && clientId) {
        const client = await storage.getClient(clientId, clinicId);
        if (!client) {
          auditSuspiciousAccess(req, "clients", clientId, "OWNERSHIP_FAILED");
          return res.status(404).json(RESOURCE_NOT_FOUND);
        }
      }
      if (clinicId && appointmentId) {
        const appointment = await storage.getAppointment(appointmentId, clinicId);
        if (!appointment) {
          auditSuspiciousAccess(req, "appointments", appointmentId, "OWNERSHIP_FAILED");
          return res.status(404).json(RESOURCE_NOT_FOUND);
        }
        if (clientId && appointment.clientId && appointment.clientId !== clientId) {
          auditSuspiciousAccess(req, "consultation_recordings", appointmentId, "OWNERSHIP_MISMATCH");
          return res.status(404).json(RESOURCE_NOT_FOUND);
        }
      }

      const audioBuffer = fs.readFileSync(audioFile.path);
      const audioBase64 = audioBuffer.toString('base64');
      fs.unlink(audioFile.path, () => {});
      let mimeType = audioFile.mimetype || 'audio/webm';
      const originalMimeType = mimeType;
      if (!mimeType.startsWith('audio/')) {
        mimeType = 'audio/webm';
      }
      const geminiMimeType = mimeType.includes(';') ? mimeType.split(';')[0].trim() : mimeType;
      
      if (audioBuffer.length < 5000) {
        console.log(`Audio file too small: ${audioBuffer.length} bytes`);
        return res.status(400).json({ error: "Arquivo de áudio muito pequeno. Grave por mais tempo." });
      }
      
      console.log(`Processing audio: ${audioBuffer.length} bytes, mimetype: ${geminiMimeType}`);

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

      if (isQueueAvailable()) {
        try {
          const jobId = await addJob("ai:transcription", {
            audioBase64,
            mimeType: geminiMimeType,
            clientId: clientId || null,
            appointmentId: appointmentId || null,
            duration: duration ? parseInt(duration) : null,
            recordingId: recording.id,
            aiConfig: consultAiConfig,
          });
          if (jobId) {
            return res.status(202).json({ jobId, recordingId: recording.id, status: "processing" });
          }
        } catch (queueError) {
          console.warn("[Queue] Failed to enqueue transcription job, falling back to sync:", queueError);
        }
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
      
      console.log(`Transcription result: ${transcriptionText.length} chars`);
      
      const emptyAudioMarkers = ['[AUDIO_VAZIO]', '[audio vazio]'];
      const isEmptyAudio = !transcriptionText.trim() || 
        emptyAudioMarkers.some(marker => transcriptionText.trim().toLowerCase() === marker.toLowerCase()) ||
        transcriptionText.trim().length < 3;
      
      if (isEmptyAudio) {
        console.log(`Empty audio detected (${transcriptionText.length} chars)`);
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

  app.get("/api/jobs/:queueName/:jobId", async (req, res) => {
    try {
      const { queueName, jobId } = req.params;
      const status = await getJobStatus(queueName, jobId);
      if (!status) return res.status(404).json({ error: "Job não encontrado" });
      res.json(status);
    } catch (error) {
      res.status(500).json({ error: "Erro ao consultar status do job" });
    }
  });

  app.get("/api/consultation-recordings/client/:clientId", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const client = await storage.getClient(req.params.clientId, clinicId);
      if (!client) {
        if (clinicId) auditSuspiciousAccess(req, "clients", req.params.clientId, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      audit(req, "VIEW", "clients", req.params.clientId, { metadata: { scope: "consultation_recordings" } });
      const recordings = await storage.getConsultationRecordings(req.params.clientId);
      res.json(recordings);
    } catch (error) {
      console.error("Error fetching consultation recordings:", error);
      res.status(500).json({ error: "Erro ao buscar gravações de consulta" });
    }
  });

  app.get("/api/consultation-recordings/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id)) {
        return res.status(400).json({ error: "ID inválido" });
      }
      const recording = await storage.getConsultationRecording(id);
      if (!recording) {
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      const clinicId = req.session.user?.clinicId;
      if (clinicId) {
        const checks: boolean[] = [];
        if (recording.clientId) {
          const client = await storage.getClient(recording.clientId, clinicId);
          checks.push(!!client);
        }
        if (recording.appointmentId) {
          const appointment = await storage.getAppointment(recording.appointmentId, clinicId);
          checks.push(!!appointment);
        }
        // Se algum FK existe, todos devem pertencer ao tenant atual (AND).
        // Registros órfãos (ambos nulos) são inacessíveis para usuários com clinicId.
        if (checks.length === 0 || checks.some(ok => !ok)) {
          auditSuspiciousAccess(req, "consultation_recordings", String(id), "OWNERSHIP_FAILED");
          return res.status(404).json(RESOURCE_NOT_FOUND);
        }
      }
      audit(req, "VIEW", "attendance_records", String(id), { metadata: { scope: "consultation_recording" } });
      res.json(recording);
    } catch (error) {
      console.error("Error fetching consultation recording:", error);
      res.status(500).json({ error: "Erro ao buscar gravação de consulta" });
    }
  });

  app.post("/api/consultation-recordings/:id/transcribe", aiLimiter, async (req, res) => {
    if (!isAiEnabled()) {
      return res.status(503).json({ error: "Funcionalidade de IA temporariamente desativada." });
    }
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
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      if (clinicId) {
        const checks: boolean[] = [];
        if (recording.clientId) {
          const client = await storage.getClient(recording.clientId, clinicId);
          checks.push(!!client);
        }
        if (recording.appointmentId) {
          const appointment = await storage.getAppointment(recording.appointmentId, clinicId);
          checks.push(!!appointment);
        }
        if (checks.length === 0 || checks.some(ok => !ok)) {
          auditSuspiciousAccess(req, "consultation_recordings", String(id), "OWNERSHIP_FAILED");
          return res.status(404).json(RESOURCE_NOT_FOUND);
        }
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

  app.get("/api/doctor-breaks", async (req, res) => {
    try {
      const clinicId = req.session?.user?.clinicId;
      const doctorId = req.query.doctorId as string | undefined;
      const date = req.query.date as string | undefined;
      const breaks = await storage.getDoctorBreaks(doctorId, date, clinicId);
      res.json(breaks);
    } catch (error) {
      console.error("Error fetching doctor breaks:", error);
      res.status(500).json({ error: "Erro ao buscar pausas" });
    }
  });

  app.get("/api/doctor-breaks/:id", async (req, res) => {
    try {
      const clinicId = req.session?.user?.clinicId;
      const breakData = await storage.getDoctorBreak(req.params.id, clinicId);
      if (!breakData) {
        auditSuspiciousAccess(req, "doctor_breaks", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      res.json(breakData);
    } catch (error) {
      console.error("Error fetching doctor break:", error);
      res.status(500).json({ error: "Erro ao buscar pausa" });
    }
  });

  app.post("/api/doctor-breaks", async (req, res) => {
    try {
      const clinicId = req.session?.user?.clinicId;
      if (clinicId) {
        const doctor = await storage.getTeamMember(req.body.doctorId, clinicId);
        if (!doctor) {
          auditSuspiciousAccess(req, "doctor_breaks", req.body.doctorId, "OWNERSHIP_FAILED");
          return res.status(404).json(RESOURCE_NOT_FOUND);
        }
      }
      const validatedData = insertDoctorBreakSchema.parse({ ...req.body, clinicId });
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

  app.patch("/api/doctor-breaks/:id", async (req, res) => {
    try {
      const clinicId = req.session?.user?.clinicId;
      const { clinicId: _, doctorId: newDoctorId, ...safeUpdate } = req.body;
      if (newDoctorId && clinicId) {
        const doctor = await storage.getTeamMember(newDoctorId, clinicId);
        if (!doctor) {
          auditSuspiciousAccess(req, "doctor_breaks", newDoctorId, "OWNERSHIP_FAILED");
          return res.status(404).json(RESOURCE_NOT_FOUND);
        }
        (safeUpdate as any).doctorId = newDoctorId;
        (safeUpdate as any).doctorName = doctor.name;
      }
      const updatedBreak = await storage.updateDoctorBreak(req.params.id, safeUpdate, clinicId);
      if (!updatedBreak) {
        auditSuspiciousAccess(req, "doctor_breaks", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      emitUpdate('doctor-breaks:updated');
      res.json(updatedBreak);
    } catch (error) {
      console.error("Error updating doctor break:", error);
      res.status(500).json({ error: "Erro ao atualizar pausa" });
    }
  });

  app.delete("/api/doctor-breaks/:id", async (req, res) => {
    try {
      const clinicId = req.session?.user?.clinicId;
      const deleted = await storage.deleteDoctorBreak(req.params.id, clinicId);
      if (!deleted) {
        auditSuspiciousAccess(req, "doctor_breaks", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      emitUpdate('doctor-breaks:deleted');
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting doctor break:", error);
      res.status(500).json({ error: "Erro ao deletar pausa" });
    }
  });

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
}

import { registerWorker } from "./index";
import { storage } from "../storage";
import { callAi, AiConfig } from "../modules/shared";
import { textToSpeech } from "../replit_integrations/audio/client";
import { logger } from "../logger";
import fs from "fs";

export function initWorkers() {
  registerWorker("ai:transcription", async (job) => {
    const { audioBase64, mimeType, clientId, appointmentId, duration, recordingId, aiConfig } = job.data;

    let transcriptionText = "";
    try {
      transcriptionText = await callAi(
        aiConfig as AiConfig,
        `Transcreva o áudio acima em português brasileiro. Inclua tudo que conseguir entender, mesmo que parcialmente. Use [inaudível] para trechos que não conseguir compreender. Se não houver absolutamente nenhuma fala humana (apenas silêncio total), responda: [AUDIO_VAZIO]. Retorne apenas o texto transcrito.`,
        { mimeType, base64: audioBase64 }
      );
    } catch (err: any) {
      await storage.updateConsultationRecording(recordingId, { status: "error" });
      throw new Error(`AI transcription failed: ${err.message}`);
    }

    const emptyAudioMarkers = ["[AUDIO_VAZIO]", "[audio vazio]"];
    if (emptyAudioMarkers.some((m) => transcriptionText.includes(m))) {
      await storage.updateConsultationRecording(recordingId, { status: "error" });
      return { error: "empty_audio", recordingId };
    }

    let aiSummary = "",
      mainComplaint = "",
      symptoms = "",
      suggestedDiagnosis = "",
      suggestedTreatment = "",
      speakerDiarization = "",
      suggestedPrescriptions = "";
    try {
      const analysisResult = await callAi(
        aiConfig as AiConfig,
        `Analise esta transcrição de consulta médica e retorne um JSON com os campos:
{
  "resumo": "resumo objetivo",
  "queixa_principal": "queixa principal",
  "sintomas": "sintomas identificados",
  "diagnostico_sugerido": "hipótese diagnóstica",
  "tratamento_sugerido": "plano terapêutico",
  "diarizacao": "Médico: ... \\nPaciente: ...",
  "prescricoes_sugeridas": "medicamentos sugeridos"
}
Transcrição: ${transcriptionText}`
      );
      try {
        const jsonMatch = analysisResult.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          aiSummary = parsed.resumo || "";
          mainComplaint = parsed.queixa_principal || "";
          symptoms = parsed.sintomas || "";
          suggestedDiagnosis = parsed.diagnostico_sugerido || "";
          suggestedTreatment = parsed.tratamento_sugerido || "";
          speakerDiarization = parsed.diarizacao || "";
          suggestedPrescriptions = parsed.prescricoes_sugeridas || "";
        }
      } catch {}
    } catch (err: any) {
      logger.error(`AI analysis failed for recording ${recordingId}: ${err.message}`, "queue");
    }

    await storage.updateConsultationRecording(recordingId, {
      transcription: transcriptionText,
      aiSummary,
      mainComplaint,
      symptoms,
      suggestedDiagnosis,
      suggestedTreatment,
      speakerDiarization,
      suggestedPrescriptions,
      status: "completed",
      processedAt: new Date(),
    });

    return { recordingId, status: "completed" };
  }, 2);

  registerWorker("ai:tts", async (job) => {
    const { text, aiConfig } = job.data;
    const audioBuffer = await textToSpeech(text);
    return { audio: audioBuffer.toString("base64") };
  }, 2);

  logger.info("BullMQ workers initialized", "queue");
}

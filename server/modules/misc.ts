import type { Express, Request, Response } from "express";
import { storage } from "../storage";
import { emitUpdate } from "../index";
import { insertSignedDocumentSchema, insertTvPanelConfigSchema } from "@shared/schema";
import { RESOURCE_NOT_FOUND, requireAdmin } from "./shared";
import { z } from "zod";
import { audit, auditSuspiciousAccess } from "../audit";
import { validateVideoToken, generateVideoToken } from "../middleware/video-token";

export function registerMiscRoutes(app: Express) {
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

  app.get("/api/videochamada/token/:roomId", async (req, res) => {
    if (!req.session?.userId) {
      return res.status(401).json({ error: "Não autorizado" });
    }
    const clinicId = req.session.user?.clinicId;
    const appointment = await storage.getAppointmentByRoomId(req.params.roomId);
    if (!appointment || appointment.clinicId !== clinicId) {
      return res.status(404).json(RESOURCE_NOT_FOUND);
    }
    const token = generateVideoToken(req.params.roomId);
    res.json({ token });
  });

  app.get("/api/videochamada/:roomId/info", validateVideoToken, async (req, res) => {
    try {
      const { roomId } = req.params;
      
      const appointment = await storage.getAppointmentByRoomId(roomId);
      if (!appointment) {
        return res.status(404).json(RESOURCE_NOT_FOUND);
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

  app.post("/api/videochamada/:roomId/end-call", validateVideoToken, async (req, res) => {
    try {
      if (!req.session?.userId) {
        return res.status(401).json({ error: "Não autorizado" });
      }

      const { roomId } = req.params;
      const appointment = await storage.getAppointmentByRoomId(roomId);
      if (!appointment) {
        return res.status(404).json(RESOURCE_NOT_FOUND);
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

  app.post("/api/videochamada/:roomId/checkin", validateVideoToken, async (req, res) => {
    try {
      const { roomId } = req.params;
      
      const appointment = await storage.getAppointmentByRoomId(roomId);
      if (!appointment) {
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }

      const checkinEndedAt = appointment.telemedicineCallEndedAt;
      if (checkinEndedAt && (Date.now() - new Date(checkinEndedAt).getTime() > 24 * 60 * 60 * 1000)) {
        return res.status(410).json({ error: "Link expirado", expired: true });
      }
      
      if (appointment.status === 'scheduled' || appointment.status === 'confirmed') {
        const updated = await storage.updateAppointment(appointment.id, { status: 'checkin' });
        console.log(`[Videochamada] Patient checked in for appointment ${appointment.id} (room: ${roomId})`);
        
        emitUpdate('appointments:updated');
        
        return res.json({ success: true, appointment: updated });
      }
      
      res.json({ success: true, appointment, message: "Status já atualizado" });
    } catch (error) {
      console.error("Error during video call check-in:", error);
      res.status(500).json({ error: "Erro ao fazer check-in" });
    }
  });

  app.get("/api/videochamada/:roomId/documents", validateVideoToken, async (req, res) => {
    try {
      const { roomId } = req.params;
      const appointment = await storage.getAppointmentByRoomId(roomId);
      if (!appointment) {
        return res.status(404).json(RESOURCE_NOT_FOUND);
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

  app.get("/api/videochamada/:roomId/documents/:docId/download", validateVideoToken, async (req, res) => {
    try {
      const { roomId, docId } = req.params;
      const appointment = await storage.getAppointmentByRoomId(roomId);
      if (!appointment) {
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }

      const callEndedAt = appointment.telemedicineCallEndedAt;
      const isExpired = callEndedAt && (Date.now() - new Date(callEndedAt).getTime() > 24 * 60 * 60 * 1000);

      if (isExpired) {
        return res.status(410).json({ error: "Link expirado", expired: true });
      }
      
      const documents = await storage.getMedicalDocumentsByAppointmentId(appointment.id);
      const doc = documents.find(d => d.id === docId);
      if (!doc || !doc.fileData) {
        return res.status(404).json(RESOURCE_NOT_FOUND);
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

  app.get("/api/signatures/me", async (req, res) => {
    try {
      if (!req.session?.userId) {
        return res.status(401).json({ error: "Não autenticado" });
      }

      let teamMemberId: string | undefined;
      const userRole = req.session.user?.role;

      if (userRole === 'doctor') {
        teamMemberId = req.session.user?.teamMemberId;
      } else {
        teamMemberId = req.query.teamMemberId as string | undefined;
      }

      if (!teamMemberId) {
        return res.status(400).json({ error: "teamMemberId não encontrado" });
      }

      const clinicId = req.session.user?.clinicId;
      if (!clinicId) {
        return res.status(400).json({ error: "clinicId não encontrado" });
      }

      const signature = await storage.getDoctorSignature(teamMemberId, clinicId);
      if (!signature) {
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }

      res.json(signature);
    } catch (error) {
      console.error("Error fetching doctor signature:", error);
      res.status(500).json({ error: "Erro ao buscar assinatura" });
    }
  });

  app.post("/api/signatures", async (req, res) => {
    try {
      if (!req.session?.userId) {
        return res.status(401).json({ error: "Não autenticado" });
      }

      const { teamMemberId, signatureData } = req.body;
      if (!teamMemberId || !signatureData) {
        return res.status(400).json({ error: "teamMemberId e signatureData são obrigatórios" });
      }

      const clinicId = req.session.user?.clinicId;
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

  app.post("/api/signed-documents", async (req, res) => {
    try {
      if (!req.session?.userId) {
        return res.status(401).json({ error: "Não autenticado" });
      }

      const clinicId = req.session.user?.clinicId;
      if (!clinicId) {
        return res.status(400).json({ error: "clinicId não encontrado" });
      }

      const parsed = insertSignedDocumentSchema.safeParse({ ...req.body, clinicId });
      if (!parsed.success) {
        return res.status(400).json({ error: "Dados inválidos", details: parsed.error.errors });
      }

      const signedDocument = await storage.createSignedDocument(parsed.data);
      audit(req, "CREATE", "signed_documents", signedDocument.id, { newData: { ...signedDocument as any, signatureData: undefined } });
      return res.status(201).json(signedDocument);
    } catch (error) {
      console.error("Error creating signed document:", error);
      res.status(500).json({ error: "Erro ao criar documento assinado" });
    }
  });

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

  app.put("/api/tv-panel-config", requireAdmin, async (req, res) => {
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

  app.get("/api/patient-credits/:clientId", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      if (clinicId) {
        const client = await storage.getClient(req.params.clientId, clinicId);
        if (!client) return res.status(404).json(RESOURCE_NOT_FOUND);
      }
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
      if (clinicId) {
        const client = await storage.getClient(req.params.clientId, clinicId);
        if (!client) return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      const balance = await storage.getPatientCreditBalance(req.params.clientId, clinicId);
      res.json({ balance });
    } catch (error) {
      console.error("Error fetching patient credit balance:", error);
      res.status(500).json({ error: "Erro ao buscar saldo de créditos" });
    }
  });

  app.post("/api/patient-credits/refund", requireAdmin, async (req, res) => {
    try {
      const { clientId, amount, refundType, installments, description } = req.body;
      if (!clientId || !amount || !refundType) {
        return res.status(400).json({ error: "clientId, amount e refundType são obrigatórios" });
      }

      const clinicId = req.session.user?.clinicId;
      if (clinicId) {
        const client = await storage.getClient(clientId, clinicId);
        if (!client) return res.status(404).json(RESOURCE_NOT_FOUND);
      }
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
            clinicId: clinicId!,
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
          clinicId: clinicId!,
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
}

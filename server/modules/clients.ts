import type { Express } from "express";
import { storage } from "../storage";
import { emitUpdate } from "../index";
import { insertClientSchema, insertPatientNoteSchema, insertMedicalDocumentSchema, clients as clientsTable } from "@shared/schema";
import { RESOURCE_NOT_FOUND, requireAdmin } from "./shared";
import { z } from "zod";
import { audit, auditSuspiciousAccess } from "../audit";
import { db } from "../db/drizzle";
import { and, eq, ne, sql } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { normalizeEmail, normalizeUsername, findUniqueUsername } from "./patient-portal/helpers";

export function registerClientRoutes(app: Express) {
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
      const clinicId = req.session.user?.clinicId;
      const client = await storage.getClient(req.params.id, clinicId);
      if (!client) {
        if (clinicId) auditSuspiciousAccess(req, "clients", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      audit(req, "VIEW", "clients", client.id);
      res.json(client);
    } catch (error) {
      console.error("Error fetching client:", error);
      res.status(500).json({ error: "Failed to fetch client" });
    }
  });

  // GET /api/clients/:id/history - Get client appointment history
  app.get("/api/clients/:id/history", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const client = await storage.getClient(req.params.id, clinicId);
      if (!client) {
        if (clinicId) auditSuspiciousAccess(req, "clients", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      audit(req, "VIEW", "clients", client.id, { metadata: { scope: "history" } });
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
      audit(req, "CREATE", "clients", client.id, { newData: client as any });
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
      const clinicId = req.session.user?.clinicId;
      const oldClient = await storage.getClient(req.params.id, clinicId);
      if (!oldClient && clinicId) {
        auditSuspiciousAccess(req, "clients", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      const partialSchema = insertClientSchema.partial();
      const { clinicId: _stripClinicId, ...bodyWithoutClinicId } = req.body || {};
      const validatedData = partialSchema.parse(bodyWithoutClinicId);
      const client = await storage.updateClient(req.params.id, validatedData, clinicId);
      if (!client) {
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      audit(req, "UPDATE", "clients", client.id, { oldData: oldClient as any, newData: client as any });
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

  // ============================================================================
  // Patient Portal Access Management (admin/clinic side)
  // ============================================================================

  // GET /api/clients/:id/portal-access — current portal status for the patient
  app.get("/api/clients/:id/portal-access", requireAdmin, async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const client = await storage.getClient(req.params.id, clinicId);
      if (!client) {
        if (clinicId) auditSuspiciousAccess(req, "clients", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      audit(req, "VIEW", "clients", client.id, { metadata: { scope: "portal_access" } });
      res.json({
        portalEmail: client.portalEmail || client.email || null,
        portalUsername: client.portalUsername || null,
        portalAccessEnabled: client.portalAccessEnabled !== false,
        portalEmailVerified: client.portalEmailVerified === true,
        hasPassword: !!client.portalPasswordHash,
        portalLastAccess: client.portalLastAccess || null,
        portalLgpdAcceptedAt: client.portalLgpdAcceptedAt || null,
      });
    } catch (error) {
      console.error("Error fetching portal access:", error);
      res.status(500).json({ error: "Failed to fetch portal access" });
    }
  });

  // PATCH /api/clients/:id/portal-access — update portal email/username/enabled
  app.patch("/api/clients/:id/portal-access", requireAdmin, async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const oldClient = await storage.getClient(req.params.id, clinicId);
      if (!oldClient) {
        if (clinicId) auditSuspiciousAccess(req, "clients", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }

      const schema = z.object({
        portalEmail: z.string().email("E-mail inválido").optional().nullable(),
        portalUsername: z.string().min(3, "Usuário muito curto").max(40).optional().nullable(),
        portalAccessEnabled: z.boolean().optional(),
      });
      const data = schema.parse(req.body);
      const updates: Record<string, any> = {};

      if (data.portalEmail !== undefined) {
        const newEmail = data.portalEmail ? normalizeEmail(data.portalEmail) : null;
        if (newEmail) {
          // Uniqueness within clinic (matches portal signup/setup behavior)
          const dupe = await db
            .select({ id: clientsTable.id })
            .from(clientsTable)
            .where(and(
              eq(clientsTable.clinicId, oldClient.clinicId!),
              eq(clientsTable.portalEmail, newEmail),
              ne(clientsTable.id, oldClient.id),
            ))
            .limit(1);
          if (dupe.length > 0) {
            return res.status(409).json({ error: "Este e-mail já está em uso por outro paciente nesta clínica" });
          }
        }
        updates.portalEmail = newEmail;
        // Re-verification required when email changes
        if (newEmail !== oldClient.portalEmail) {
          updates.portalEmailVerified = false;
        }
      }
      if (data.portalUsername !== undefined) {
        const u = data.portalUsername ? normalizeUsername(data.portalUsername) : null;
        if (u) {
          // Uniqueness within clinic
          const existing = await db
            .select({ id: clientsTable.id })
            .from(clientsTable)
            .where(and(
              eq(clientsTable.clinicId, oldClient.clinicId!),
              eq(clientsTable.portalUsername, u),
              ne(clientsTable.id, oldClient.id),
            ))
            .limit(1);
          if (existing.length > 0) {
            return res.status(409).json({ error: "Este usuário já está em uso nesta clínica" });
          }
        }
        updates.portalUsername = u;
      }
      if (data.portalAccessEnabled !== undefined) {
        updates.portalAccessEnabled = data.portalAccessEnabled;
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: "Nenhum campo informado" });
      }
      updates.updatedAt = new Date();

      await db.update(clientsTable).set(updates).where(eq(clientsTable.id, oldClient.id));
      const updated = await storage.getClient(oldClient.id, clinicId);

      audit(req, "UPDATE", "clients", oldClient.id, {
        oldData: {
          portalEmail: oldClient.portalEmail,
          portalUsername: oldClient.portalUsername,
          portalAccessEnabled: oldClient.portalAccessEnabled,
        } as any,
        newData: updates as any,
        metadata: { scope: "portal_access" },
      });
      emitUpdate('clients:updated');

      res.json({
        portalEmail: updated?.portalEmail || updated?.email || null,
        portalUsername: updated?.portalUsername || null,
        portalAccessEnabled: updated?.portalAccessEnabled !== false,
        portalEmailVerified: updated?.portalEmailVerified === true,
        hasPassword: !!updated?.portalPasswordHash,
        portalLastAccess: updated?.portalLastAccess || null,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors[0]?.message || "Dados inválidos" });
      }
      console.error("Error updating portal access:", error);
      res.status(500).json({ error: "Falha ao atualizar acesso ao portal" });
    }
  });

  // POST /api/clients/:id/portal-access/reset-password — set a new password (clinic side)
  app.post("/api/clients/:id/portal-access/reset-password", requireAdmin, async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const client = await storage.getClient(req.params.id, clinicId);
      if (!client) {
        if (clinicId) auditSuspiciousAccess(req, "clients", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }

      const schema = z.object({
        newPassword: z.string().min(8, "Senha deve ter ao menos 8 caracteres").max(128),
        ensureUsername: z.boolean().optional(), // if true, auto-suggest username when none set
      });
      const { newPassword, ensureUsername } = schema.parse(req.body);

      const updates: Record<string, any> = {
        portalPasswordHash: await bcrypt.hash(newPassword, 12),
        portalAccessEnabled: true,
        updatedAt: new Date(),
      };

      let assignedUsername: string | null = client.portalUsername || null;
      if (!assignedUsername && ensureUsername) {
        assignedUsername = await findUniqueUsername(client.clinicId!, client.fullName || "paciente");
        updates.portalUsername = assignedUsername;
      }

      if (!assignedUsername) {
        return res.status(400).json({
          error: "Defina um nome de usuário antes de redefinir a senha",
        });
      }

      await db.update(clientsTable).set(updates).where(eq(clientsTable.id, client.id));

      audit(req, "UPDATE", "clients", client.id, {
        newData: { portalPasswordHash: "[REDACTED]", portalUsername: updates.portalUsername } as any,
        metadata: { scope: "portal_password_reset" },
      });

      res.json({ ok: true, portalUsername: assignedUsername });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors[0]?.message || "Dados inválidos" });
      }
      console.error("Error resetting portal password:", error);
      res.status(500).json({ error: "Falha ao redefinir senha" });
    }
  });

  // POST /api/clients/:id/portal-access/revoke — clear credentials and disable access
  app.post("/api/clients/:id/portal-access/revoke", requireAdmin, async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const client = await storage.getClient(req.params.id, clinicId);
      if (!client) {
        if (clinicId) auditSuspiciousAccess(req, "clients", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }

      await db.update(clientsTable).set({
        portalPasswordHash: null,
        portalAccessEnabled: false,
        updatedAt: new Date(),
      }).where(eq(clientsTable.id, client.id));

      audit(req, "PORTAL_ACCESS_BLOCKED" as any, "clients" as any, client.id, {
        metadata: { scope: "revoke_by_clinic" },
      });

      res.json({ ok: true });
    } catch (error) {
      console.error("Error revoking portal access:", error);
      res.status(500).json({ error: "Falha ao revogar acesso" });
    }
  });

  // Patient Notes Routes
  
  // GET /api/clients/:clientId/notes - Get patient notes
  app.get("/api/clients/:clientId/notes", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const client = await storage.getClient(req.params.clientId, clinicId);
      if (!client) {
        if (clinicId) auditSuspiciousAccess(req, "clients", req.params.clientId, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      audit(req, "VIEW", "patient_notes", req.params.clientId, { metadata: { scope: "list" } });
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
      const clinicId = req.session.user?.clinicId;
      const client = await storage.getClient(req.params.clientId, clinicId);
      if (!client) {
        if (clinicId) auditSuspiciousAccess(req, "clients", req.params.clientId, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      const validatedData = insertPatientNoteSchema.parse({
        ...req.body,
        clientId: req.params.clientId
      });
      const note = await storage.createPatientNote(validatedData);
      audit(req, "CREATE", "patient_notes", note.id, { newData: note as any });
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
      const clinicId = req.session.user?.clinicId;
      const client = await storage.getClient(req.params.clientId, clinicId);
      if (!client) {
        if (clinicId) auditSuspiciousAccess(req, "clients", req.params.clientId, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      const partialSchema = insertPatientNoteSchema.partial();
      const validatedData = partialSchema.parse(req.body);
      const note = await storage.updatePatientNote(req.params.id, validatedData, req.params.clientId);
      if (!note) {
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      audit(req, "UPDATE", "patient_notes", note.id, { newData: note as any });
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
      const clinicId = req.session.user?.clinicId;
      const client = await storage.getClient(req.params.clientId, clinicId);
      if (!client) {
        if (clinicId) auditSuspiciousAccess(req, "clients", req.params.clientId, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      const success = await storage.deletePatientNote(req.params.id, req.params.clientId);
      if (!success) {
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      audit(req, "DELETE", "patient_notes", req.params.id);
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
      const clinicId = req.session.user?.clinicId;
      const document = await storage.getMedicalDocumentById(req.params.id);
      if (!document) {
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      if (clinicId) {
        const client = await storage.getClient(document.clientId, clinicId);
        if (!client) {
          auditSuspiciousAccess(req, "medical_documents", req.params.id, "OWNERSHIP_FAILED");
          return res.status(404).json(RESOURCE_NOT_FOUND);
        }
      }
      if (!document.fileData) {
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      audit(req, "VIEW", "medical_documents", document.id, { metadata: { scope: "download" } });
      res.json({ fileData: document.fileData, mimeType: document.mimeType, fileName: document.fileName });
    } catch (error) {
      console.error("Error downloading medical document:", error);
      res.status(500).json({ error: "Erro ao baixar documento médico" });
    }
  });

  // GET /api/medical-documents/:clientId - Get medical documents for a client (without fileData for performance)
  app.get("/api/medical-documents/:clientId", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const client = await storage.getClient(req.params.clientId, clinicId);
      if (!client) {
        if (clinicId) auditSuspiciousAccess(req, "clients", req.params.clientId, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      audit(req, "VIEW", "medical_documents", req.params.clientId, { metadata: { scope: "list" } });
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
          auditSuspiciousAccess(req, "medical_documents", validatedData.appointmentId, "OWNERSHIP_MISMATCH");
          return res.status(404).json(RESOURCE_NOT_FOUND);
        }
      }
      const document = await storage.createMedicalDocument(validatedData);
      audit(req, "CREATE", "medical_documents", document.id, { newData: { ...document as any, fileData: undefined } });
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
      const clinicId = req.session.user?.clinicId;
      const document = await storage.getMedicalDocumentById(req.params.id);
      if (document && clinicId) {
        const client = await storage.getClient(document.clientId, clinicId);
        if (!client) {
          auditSuspiciousAccess(req, "medical_documents", req.params.id, "OWNERSHIP_FAILED");
          return res.status(404).json(RESOURCE_NOT_FOUND);
        }
      }
      const success = await storage.deleteMedicalDocument(req.params.id);
      if (!success) {
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      audit(req, "DELETE", "medical_documents", req.params.id);
      emitUpdate('documents:deleted');
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting medical document:", error);
      res.status(500).json({ error: "Erro ao excluir documento médico" });
    }
  });
}

import type { Express } from "express";
import { storage } from "../storage";
import { emitUpdate } from "../index";
import { insertClientSchema, insertPatientNoteSchema, insertMedicalDocumentSchema } from "@shared/schema";
import { RESOURCE_NOT_FOUND } from "./shared";
import { z } from "zod";
import { audit, auditSuspiciousAccess } from "../audit";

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
      const validatedData = partialSchema.parse(req.body);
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

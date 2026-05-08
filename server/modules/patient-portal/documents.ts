import type { Express } from "express";
import { eq, desc } from "drizzle-orm";
import { db } from "../../db/drizzle";
import { medicalDocuments } from "@shared/schema";
import { audit, auditSuspiciousAccess } from "../../audit";
import { requirePatientAuth } from "../../middleware/require-patient-auth";

// Only document categories visible to the patient via the portal
const PATIENT_VISIBLE_TYPES = new Set(["receituario", "atestado", "laudo", "exame", "exam", "prescription", "report", "certificate"]);

export function registerPatientPortalDocumentsRoutes(app: Express) {
  // GET list of medical documents (filtered by allowed types)
  app.get("/api/patient-portal/documents", requirePatientAuth, async (req, res) => {
    const p = req.session.patient!;
    const rows = await db
      .select({
        id: medicalDocuments.id,
        name: medicalDocuments.name,
        type: medicalDocuments.type,
        category: medicalDocuments.category,
        description: medicalDocuments.description,
        fileName: medicalDocuments.fileName,
        fileSize: medicalDocuments.fileSize,
        mimeType: medicalDocuments.mimeType,
        doctorName: medicalDocuments.doctorName,
        documentDate: medicalDocuments.documentDate,
        appointmentId: medicalDocuments.appointmentId,
        createdAt: medicalDocuments.createdAt,
      })
      .from(medicalDocuments)
      .where(eq(medicalDocuments.clientId, p.clientId))
      .orderBy(desc(medicalDocuments.createdAt));
    const filtered = rows.filter((r) => PATIENT_VISIBLE_TYPES.has((r.type || "").toLowerCase()));
    audit(req, "VIEW" as any, "medical_documents" as any, null, {
      clinicId: p.clinicId,
      userId: p.clientId,
      userName: p.name,
      userRole: "patient",
      metadata: { scope: "list", count: filtered.length },
    });
    res.json(filtered);
  });

  // GET document download (returns base64 fileData with mime)
  app.get("/api/patient-portal/documents/:id/download", requirePatientAuth, async (req, res) => {
    const p = req.session.patient!;
    const rows = await db
      .select()
      .from(medicalDocuments)
      .where(eq(medicalDocuments.id, req.params.id))
      .limit(1);
    const doc = rows[0];
    if (!doc || doc.clientId !== p.clientId) {
      auditSuspiciousAccess(req, "medical_documents", req.params.id, "OWNERSHIP_FAILED");
      return res.status(404).json({ error: "Recurso não encontrado" });
    }
    if (!PATIENT_VISIBLE_TYPES.has((doc.type || "").toLowerCase())) {
      auditSuspiciousAccess(req, "medical_documents", req.params.id, "OWNERSHIP_FAILED");
      return res.status(404).json({ error: "Recurso não encontrado" });
    }
    if (!doc.fileData) {
      return res.status(404).json({ error: "Arquivo não disponível" });
    }
    audit(req, "VIEW" as any, "medical_documents" as any, doc.id, {
      clinicId: p.clinicId,
      userId: p.clientId,
      userName: p.name,
      userRole: "patient",
      metadata: { scope: "download" },
    });
    const buffer = Buffer.from(doc.fileData, "base64");
    res.setHeader("Content-Type", doc.mimeType || "application/octet-stream");
    res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(doc.fileName)}"`);
    res.send(buffer);
  });

}

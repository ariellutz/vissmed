import type { Express } from "express";
import { and, eq, desc } from "drizzle-orm";
import { db } from "../../db/drizzle";
import {
  clients,
  appointments,
  medicalDocuments,
  patientCredits,
  cashRegisterTransactions,
  auditLogs,
  patientLgpdRequests,
  insertPatientLgpdRequestSchema,
} from "@shared/schema";
import { audit } from "../../audit";
import { requirePatientAuth } from "../../middleware/require-patient-auth";

export function registerPatientPortalLgpdRoutes(app: Express) {
  // GET access log: who/when accessed this patient's data
  app.get("/api/patient-portal/lgpd/access-log", requirePatientAuth, async (req, res) => {
    const p = req.session.patient!;
    const limit = Math.min(parseInt((req.query.limit as string) || "100", 10), 200);
    const rows = await db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        entity: auditLogs.entity,
        entityId: auditLogs.entityId,
        userName: auditLogs.userName,
        userRole: auditLogs.userRole,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.clinicId, p.clinicId),
          eq(auditLogs.entityId, p.clientId),
        ),
      )
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit);
    audit(req, "VIEW" as any, "audit_logs" as any, null, {
      clinicId: p.clinicId,
      userId: p.clientId,
      userName: p.name,
      userRole: "patient",
      metadata: { scope: "self_access_log", count: rows.length },
    });
    res.json(rows);
  });

  // GET own consents
  app.get("/api/patient-portal/lgpd/consents", requirePatientAuth, async (req, res) => {
    const p = req.session.patient!;
    const rows = await db.select().from(clients).where(eq(clients.id, p.clientId)).limit(1);
    const c = rows[0];
    if (!c) return res.status(404).json({ error: "Não encontrado" });
    res.json({
      lgpdAcceptedAt: c.portalLgpdAcceptedAt,
      lgpdVersion: c.portalLgpdVersion,
      portalEmailVerified: c.portalEmailVerified,
      portalAccessEnabled: c.portalAccessEnabled,
    });
  });

  // POST data export request
  app.post("/api/patient-portal/lgpd/export-request", requirePatientAuth, async (req, res) => {
    const p = req.session.patient!;
    // Check there isn't a pending export already
    const pending = await db
      .select()
      .from(patientLgpdRequests)
      .where(and(
        eq(patientLgpdRequests.clientId, p.clientId),
        eq(patientLgpdRequests.type, "export"),
        eq(patientLgpdRequests.status, "pending"),
      ))
      .limit(1);
    if (pending[0]) {
      return res.status(409).json({ error: "Já existe uma solicitação de exportação em andamento" });
    }
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 500) : null;
    const inserted = await db.insert(patientLgpdRequests).values({
      clinicId: p.clinicId,
      clientId: p.clientId,
      type: "export",
      reason,
    } as any).returning();
    audit(req, "CREATE" as any, "patient_lgpd_requests" as any, inserted[0].id, {
      clinicId: p.clinicId,
      userId: p.clientId,
      userName: p.name,
      userRole: "patient",
      metadata: { type: "export" },
    });
    res.json({ ok: true, request: inserted[0] });
  });

  // POST account deletion request
  app.post("/api/patient-portal/lgpd/deletion-request", requirePatientAuth, async (req, res) => {
    const p = req.session.patient!;
    const pending = await db
      .select()
      .from(patientLgpdRequests)
      .where(and(
        eq(patientLgpdRequests.clientId, p.clientId),
        eq(patientLgpdRequests.type, "deletion"),
        eq(patientLgpdRequests.status, "pending"),
      ))
      .limit(1);
    if (pending[0]) {
      return res.status(409).json({ error: "Já existe uma solicitação de exclusão em andamento" });
    }
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim().slice(0, 500) : null;
    const inserted = await db.insert(patientLgpdRequests).values({
      clinicId: p.clinicId,
      clientId: p.clientId,
      type: "deletion",
      reason,
    } as any).returning();
    audit(req, "CREATE" as any, "patient_lgpd_requests" as any, inserted[0].id, {
      clinicId: p.clinicId,
      userId: p.clientId,
      userName: p.name,
      userRole: "patient",
      metadata: { type: "deletion" },
    });
    res.json({ ok: true, request: inserted[0] });
  });

  // GET own LGPD requests history
  app.get("/api/patient-portal/lgpd/requests", requirePatientAuth, async (req, res) => {
    const p = req.session.patient!;
    const rows = await db
      .select()
      .from(patientLgpdRequests)
      .where(eq(patientLgpdRequests.clientId, p.clientId))
      .orderBy(desc(patientLgpdRequests.requestedAt));
    res.json(rows);
  });

  // GET full self-data export (JSON snapshot, served immediately)
  app.get("/api/patient-portal/lgpd/export-download", requirePatientAuth, async (req, res) => {
    const p = req.session.patient!;
    const cli = await db.select().from(clients).where(eq(clients.id, p.clientId)).limit(1);
    const appts = await db.select().from(appointments).where(eq(appointments.clientId, p.clientId)).orderBy(desc(appointments.date));
    const docs = await db.select({
      id: medicalDocuments.id,
      name: medicalDocuments.name,
      type: medicalDocuments.type,
      fileName: medicalDocuments.fileName,
      mimeType: medicalDocuments.mimeType,
      doctorName: medicalDocuments.doctorName,
      documentDate: medicalDocuments.documentDate,
      createdAt: medicalDocuments.createdAt,
    }).from(medicalDocuments).where(eq(medicalDocuments.clientId, p.clientId));
    const credits = await db.select().from(patientCredits).where(eq(patientCredits.clientId, p.clientId));
    const payments = await db.select().from(cashRegisterTransactions)
      .innerJoin(appointments, eq(appointments.id, cashRegisterTransactions.appointmentId))
      .where(and(eq(cashRegisterTransactions.clinicId, p.clinicId), eq(appointments.clientId, p.clientId)));

    const sanitized = cli[0] ? { ...cli[0], portalPasswordHash: undefined } : null;

    audit(req, "VIEW" as any, "clients" as any, p.clientId, {
      clinicId: p.clinicId,
      userId: p.clientId,
      userName: p.name,
      userRole: "patient",
      metadata: { scope: "lgpd_export_download" },
    });

    res.setHeader("Content-Type", "application/json");
    res.setHeader("Content-Disposition", `attachment; filename="vissmed-meus-dados-${Date.now()}.json"`);
    res.send(JSON.stringify({
      generatedAt: new Date().toISOString(),
      clinic: { id: p.clinicId },
      patient: sanitized,
      appointments: appts,
      documents: docs,
      credits,
      payments: payments.map(r => r.cash_register_transactions),
    }, null, 2));
  });
}

import type { Express } from "express";
import { and, eq, desc, inArray, sql } from "drizzle-orm";
import { db } from "../../db/drizzle";
import { appointments, appointmentRatings, clients, patientCredits, teamMembers } from "@shared/schema";
import { audit, auditSuspiciousAccess } from "../../audit";
import { requirePatientAuth } from "../../middleware/require-patient-auth";
import { storage } from "../../storage";
import { emitUpdate } from "../../index";
import { withLock } from "../../utils/distributed-lock";

export function registerPatientPortalAppointmentsRoutes(app: Express) {
  // GET list of patient appointments — augmented with patient's own rating per appointment
  app.get("/api/patient-portal/appointments", requirePatientAuth, async (req, res) => {
    const p = req.session.patient!;
    const rows = await db
      .select()
      .from(appointments)
      .where(and(eq(appointments.clientId, p.clientId), eq(appointments.clinicId, p.clinicId)))
      .orderBy(desc(appointments.date), desc(appointments.time));

    let ratingByAppt = new Map<string, { stars: number; comment: string | null }>();
    if (rows.length) {
      const ids = rows.map((r) => r.id);
      const ratings = await db
        .select()
        .from(appointmentRatings)
        .where(and(eq(appointmentRatings.clientId, p.clientId), inArray(appointmentRatings.appointmentId, ids)));
      ratingByAppt = new Map(ratings.map((r) => [r.appointmentId, { stars: r.stars, comment: r.comment }]));
    }

    const enriched = rows.map((r) => ({ ...r, rating: ratingByAppt.get(r.id) || null }));

    audit(req, "VIEW" as any, "appointments" as any, null, {
      clinicId: p.clinicId,
      userId: p.clientId,
      userName: p.name,
      userRole: "patient",
      metadata: { scope: "list", count: rows.length },
    });
    res.json(enriched);
  });

  // POST/UPSERT rating for a completed appointment
  app.post("/api/patient-portal/appointments/:id/rating", requirePatientAuth, async (req, res) => {
    const p = req.session.patient!;
    const stars = Number(req.body?.stars);
    const comment = typeof req.body?.comment === "string" ? req.body.comment.slice(0, 500) : null;
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
      return res.status(400).json({ error: "Avaliação deve ter entre 1 e 5 estrelas." });
    }

    const rows = await db
      .select()
      .from(appointments)
      .where(and(eq(appointments.id, req.params.id), eq(appointments.clinicId, p.clinicId)))
      .limit(1);
    const appt = rows[0];
    if (!appt || appt.clientId !== p.clientId) {
      auditSuspiciousAccess(req, "appointments", req.params.id, "OWNERSHIP_FAILED");
      return res.status(404).json({ error: "Recurso não encontrado" });
    }
    if (appt.status !== "completed") {
      return res.status(400).json({ error: "Só é possível avaliar consultas concluídas." });
    }

    // Resolve doctorId from doctor name within the clinic
    const doctorRows = await db
      .select()
      .from(teamMembers)
      .where(and(eq(teamMembers.clinicId, p.clinicId), eq(teamMembers.name, appt.doctor)))
      .limit(1);
    const doctorId = doctorRows[0]?.id;
    if (!doctorId) {
      return res.status(400).json({ error: "Profissional desta consulta não encontrado." });
    }

    const existing = await db
      .select()
      .from(appointmentRatings)
      .where(eq(appointmentRatings.appointmentId, appt.id))
      .limit(1);

    let saved;
    if (existing[0]) {
      const upd = await db
        .update(appointmentRatings)
        .set({ stars, comment } as any)
        .where(eq(appointmentRatings.id, existing[0].id))
        .returning();
      saved = upd[0];
      audit(req, "UPDATE" as any, "appointment_ratings" as any, saved.id, {
        clinicId: p.clinicId,
        userId: p.clientId,
        userName: p.name,
        userRole: "patient",
        oldData: { stars: existing[0].stars },
        newData: { stars, comment: !!comment },
      });
    } else {
      const ins = await db
        .insert(appointmentRatings)
        .values({
          clinicId: p.clinicId,
          doctorId,
          appointmentId: appt.id,
          clientId: p.clientId,
          stars,
          comment,
        } as any)
        .returning();
      saved = ins[0];
      audit(req, "CREATE" as any, "appointment_ratings" as any, saved.id, {
        clinicId: p.clinicId,
        userId: p.clientId,
        userName: p.name,
        userRole: "patient",
        newData: { stars, comment: !!comment, doctorId },
      });
    }

    emitUpdate("ratings:updated");
    res.json({ stars: saved.stars, comment: saved.comment });
  });

  app.get("/api/patient-portal/appointments/:id", requirePatientAuth, async (req, res) => {
    const p = req.session.patient!;
    const rows = await db
      .select()
      .from(appointments)
      .where(and(eq(appointments.id, req.params.id), eq(appointments.clinicId, p.clinicId)))
      .limit(1);
    const appt = rows[0];
    if (!appt || appt.clientId !== p.clientId) {
      auditSuspiciousAccess(req, "appointments", req.params.id, "OWNERSHIP_FAILED");
      return res.status(404).json({ error: "Recurso não encontrado" });
    }
    audit(req, "VIEW" as any, "appointments" as any, appt.id, {
      clinicId: p.clinicId,
      userId: p.clientId,
      userName: p.name,
      userRole: "patient",
      metadata: { scope: "detail" },
    });
    res.json(appt);
  });

  // Patient confirms an appointment (sets status to "confirmed")
  app.post("/api/patient-portal/appointments/:id/confirm", requirePatientAuth, async (req, res) => {
    const p = req.session.patient!;
    const rows = await db
      .select()
      .from(appointments)
      .where(and(eq(appointments.id, req.params.id), eq(appointments.clinicId, p.clinicId)))
      .limit(1);
    const appt = rows[0];
    if (!appt || appt.clientId !== p.clientId) {
      auditSuspiciousAccess(req, "appointments", req.params.id, "OWNERSHIP_FAILED");
      return res.status(404).json({ error: "Recurso não encontrado" });
    }
    if (appt.status === "cancelled" || appt.status === "completed" || appt.status === "no-show") {
      return res.status(400).json({ error: "Esta consulta não pode mais ser confirmada" });
    }
    const updated = await db
      .update(appointments)
      .set({ status: "confirmed", confirmationChannel: "portal" } as any)
      .where(eq(appointments.id, appt.id))
      .returning();
    audit(req, "UPDATE" as any, "appointments" as any, appt.id, {
      clinicId: p.clinicId,
      userId: p.clientId,
      userName: p.name,
      userRole: "patient",
      oldData: { status: appt.status },
      newData: { status: "confirmed" },
      metadata: { action: "patient_confirm" },
    });
    emitUpdate("appointments:updated");
    res.json(updated[0]);
  });

  // Patient cancels an appointment. If it was paid, credits are issued back.
  app.post("/api/patient-portal/appointments/:id/cancel", requirePatientAuth, async (req, res) => {
    const p = req.session.patient!;
    const rows = await db
      .select()
      .from(appointments)
      .where(and(eq(appointments.id, req.params.id), eq(appointments.clinicId, p.clinicId)))
      .limit(1);
    const appt = rows[0];
    if (!appt || appt.clientId !== p.clientId) {
      auditSuspiciousAccess(req, "appointments", req.params.id, "OWNERSHIP_FAILED");
      return res.status(404).json({ error: "Recurso não encontrado" });
    }
    if (appt.status === "cancelled" || appt.status === "completed") {
      return res.status(400).json({ error: "Esta consulta não pode mais ser cancelada" });
    }
    // Block cancellations < 4h before start
    try {
      const [y, mo, d] = appt.date.split("-").map(Number);
      const [h, mi] = appt.time.split(":").map(Number);
      const apptMs = Date.UTC(y, mo - 1, d, h - (-3), mi); // BRT is UTC-3 -> apptMs reflects UTC of appt
      if (apptMs - Date.now() < 4 * 60 * 60 * 1000) {
        return res.status(400).json({ error: "Cancelamentos só podem ser feitos com mais de 4 horas de antecedência. Entre em contato com a clínica." });
      }
    } catch {}

    await db.update(appointments).set({ status: "cancelled" } as any).where(eq(appointments.id, appt.id));
    audit(req, "UPDATE" as any, "appointments" as any, appt.id, {
      clinicId: p.clinicId,
      userId: p.clientId,
      userName: p.name,
      userRole: "patient",
      oldData: { status: appt.status },
      newData: { status: "cancelled" },
      metadata: { action: "patient_cancel" },
    });

    // If appointment was paid, refund full amount as patient credit
    if (appt.paymentStatus === "paid" && appt.paymentAmount) {
      const amount = parseFloat(String(appt.paymentAmount));
      if (!isNaN(amount) && amount > 0) {
        await withLock(`credit:lock:${p.clientId}`, 10, async () => {
          const currentBalance = await storage.getPatientCreditBalance(p.clientId, p.clinicId);
          await db.insert(patientCredits).values({
            clinicId: p.clinicId,
            clientId: p.clientId,
            appointmentId: appt.id,
            type: "refund",
            amount: amount.toFixed(2),
            balance: (currentBalance + amount).toFixed(2),
            description: `Cancelamento de consulta de ${appt.date} ${appt.time} (via portal do paciente)`,
            refundType: "total",
          } as any);
        });
        audit(req, "CREATE" as any, "patient_credits" as any, appt.id, {
          clinicId: p.clinicId,
          userId: p.clientId,
          userName: p.name,
          userRole: "patient",
          metadata: { action: "auto_refund", amount },
        });
      }
    }

    emitUpdate("appointments:updated");
    res.json({ ok: true });
  });
}

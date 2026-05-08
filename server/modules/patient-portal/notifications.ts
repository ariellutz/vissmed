import type { Express } from "express";
import { eq, and, desc, sql } from "drizzle-orm";
import { db } from "../../db/drizzle";
import { whatsappMessages, clients } from "@shared/schema";
import { audit } from "../../audit";
import { requirePatientAuth } from "../../middleware/require-patient-auth";

export function registerPatientPortalNotificationsRoutes(app: Express) {
  app.get("/api/patient-portal/notifications", requirePatientAuth, async (req, res) => {
    const p = req.session.patient!;
    // Match notifications by patient phone (whatsappMessages doesn't have a direct
    // FK to clients). We use the client's stored phone normalized to digits.
    const cli = await db.select({ phone: clients.phone, name: clients.fullName }).from(clients).where(eq(clients.id, p.clientId)).limit(1);
    const phone = (cli[0]?.phone || "").replace(/\D/g, "");
    if (!phone) {
      audit(req, "VIEW" as any, "whatsapp_messages" as any, null, {
        clinicId: p.clinicId,
        userId: p.clientId,
        userName: p.name,
        userRole: "patient",
        metadata: { scope: "list", count: 0, reason: "no_phone" },
      });
      return res.json([]);
    }
    const rows = await db
      .select({
        id: whatsappMessages.id,
        message: whatsappMessages.message,
        status: whatsappMessages.status,
        sentAt: whatsappMessages.sentAt,
        createdAt: whatsappMessages.createdAt,
      })
      .from(whatsappMessages)
      .where(
        and(
          eq(whatsappMessages.clinicId, p.clinicId),
          sql`regexp_replace(${whatsappMessages.phone}, '[^0-9]', '', 'g') = ${phone}`,
        ),
      )
      .orderBy(desc(whatsappMessages.createdAt))
      .limit(100);
    audit(req, "VIEW" as any, "whatsapp_messages" as any, null, {
      clinicId: p.clinicId,
      userId: p.clientId,
      userName: p.name,
      userRole: "patient",
      metadata: { scope: "list", count: rows.length },
    });
    res.json(rows);
  });
}

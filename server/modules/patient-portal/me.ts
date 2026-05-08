import type { Express } from "express";
import bcrypt from "bcryptjs";
import { eq, and } from "drizzle-orm";
import { db } from "../../db/drizzle";
import { clients } from "@shared/schema";
import { audit } from "../../audit";
import { requirePatientAuth } from "../../middleware/require-patient-auth";
import {
  isStrongPassword,
  isValidUsername,
  normalizeUsername,
  publicPatientShape,
  getClientByPortalUsername,
} from "./helpers";

// Map request body field name → actual schema column name. Anything not listed
// is silently ignored (server-side allowlist + rename).
const FIELD_MAP: Record<string, string> = {
  phone: "phone",
  address: "address",
  addressNumber: "addressNumber",
  city: "city",
  state: "state",
  cep: "zipCode",
  zipCode: "zipCode",
};

export function registerPatientPortalMeRoutes(app: Express) {
  app.get("/api/patient-portal/me", requirePatientAuth, async (req, res) => {
    const p = req.session.patient!;
    const rows = await db.select().from(clients).where(eq(clients.id, p.clientId)).limit(1);
    const client = rows[0];
    if (!client || client.clinicId !== p.clinicId) return res.status(404).json({ error: "Não encontrado" });
    audit(req, "VIEW" as any, "clients" as any, client.id, {
      clinicId: p.clinicId,
      userId: p.clientId,
      userName: p.name,
      userRole: "patient",
      metadata: { scope: "self" },
    });
    res.json(publicPatientShape(client));
  });

  app.patch("/api/patient-portal/me", requirePatientAuth, async (req, res) => {
    try {
      const p = req.session.patient!;
      const updates: Record<string, any> = {};
      for (const [reqField, col] of Object.entries(FIELD_MAP)) {
        const v = req.body?.[reqField];
        if (typeof v === "string") updates[col] = v.trim() || null;
      }
      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: "Nenhum campo para atualizar" });
      }
      updates.updatedAt = new Date();
      const updated = await db
        .update(clients)
        .set(updates as any)
        .where(and(eq(clients.id, p.clientId), eq(clients.clinicId, p.clinicId)))
        .returning();
      if (!updated[0]) return res.status(404).json({ error: "Não encontrado" });
      audit(req, "UPDATE" as any, "clients" as any, p.clientId, {
        clinicId: p.clinicId,
        userId: p.clientId,
        userName: p.name,
        userRole: "patient",
        newData: updates,
      });
      res.json(publicPatientShape(updated[0]));
    } catch (err) {
      console.error("[patient-portal] PATCH /me", err);
      res.status(500).json({ error: "Erro ao atualizar" });
    }
  });

  // Change username and/or password (requires current password)
  app.patch("/api/patient-portal/me/credentials", requirePatientAuth, async (req, res) => {
    try {
      const p = req.session.patient!;
      const currentPassword = (req.body?.currentPassword || "").toString();
      const newUsername = req.body?.newUsername ? normalizeUsername(req.body.newUsername) : undefined;
      const newPassword = req.body?.newPassword ? req.body.newPassword.toString() : undefined;

      if (!currentPassword) return res.status(400).json({ error: "Senha atual obrigatória" });
      if (!newUsername && !newPassword) return res.status(400).json({ error: "Informe novo usuário ou nova senha" });

      const rows = await db.select().from(clients).where(eq(clients.id, p.clientId)).limit(1);
      const client = rows[0];
      if (!client || !client.portalPasswordHash) return res.status(404).json({ error: "Conta não encontrada" });

      const ok = await bcrypt.compare(currentPassword, client.portalPasswordHash);
      if (!ok) return res.status(401).json({ error: "Senha atual incorreta" });

      const updates: Record<string, any> = { updatedAt: new Date() };

      if (newUsername) {
        if (!isValidUsername(newUsername)) return res.status(400).json({ error: "Usuário inválido" });
        if (newUsername !== client.portalUsername) {
          const used = await getClientByPortalUsername(p.clinicId, newUsername);
          if (used && used.id !== client.id) return res.status(409).json({ error: "Usuário já em uso" });
          updates.portalUsername = newUsername;
        }
      }
      if (newPassword) {
        if (!isStrongPassword(newPassword)) return res.status(400).json({ error: "Senha deve ter ao menos 8 caracteres" });
        updates.portalPasswordHash = await bcrypt.hash(newPassword, 12);
      }

      const updated = await db
        .update(clients)
        .set(updates as any)
        .where(and(eq(clients.id, p.clientId), eq(clients.clinicId, p.clinicId)))
        .returning();

      audit(req, "UPDATE" as any, "clients" as any, p.clientId, {
        clinicId: p.clinicId,
        userId: p.clientId,
        userName: p.name,
        userRole: "patient",
        metadata: { action: "credentials_change", changedUsername: !!newUsername, changedPassword: !!newPassword },
      });
      res.json({ ok: true, patient: publicPatientShape(updated[0]) });
    } catch (err) {
      console.error("[patient-portal] PATCH /me/credentials", err);
      res.status(500).json({ error: "Erro ao atualizar credenciais" });
    }
  });
}

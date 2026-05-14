import type { Express, Request, Response, NextFunction } from "express";
import { storage } from "../storage";
import { emitUpdate } from "../index";
import { insertTeamMemberSchema, insertWorkSchedulePresetSchema, insertConvenioSchema, appointmentRatings } from "@shared/schema";
import { RESOURCE_NOT_FOUND } from "./shared";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { audit, auditSuspiciousAccess } from "../audit";
import { db } from "../db/drizzle";
import { inArray, sql, eq } from "drizzle-orm";

function requireTeamAdmin(req: Request, res: Response, next: NextFunction) {
  const user = req.session.user;
  if (!user) return res.status(401).json({ error: "Não autenticado" });
  if (user.role !== "admin" && user.role !== "master" && user.role !== "gerente") {
    auditSuspiciousAccess(req, "team_members", req.params.id || "_", "ROLE_DENIED");
    return res.status(403).json({ error: "Acesso negado" });
  }
  next();
}

export async function getRatingAggregatesByDoctorIds(doctorIds: string[]): Promise<Map<string, { avg: number; count: number }>> {
  const map = new Map<string, { avg: number; count: number }>();
  if (!doctorIds.length) return map;
  const rows = await db
    .select({
      doctorId: appointmentRatings.doctorId,
      avg: sql<string>`avg(${appointmentRatings.stars})`,
      count: sql<number>`count(*)::int`,
    })
    .from(appointmentRatings)
    .where(inArray(appointmentRatings.doctorId, doctorIds))
    .groupBy(appointmentRatings.doctorId);
  for (const r of rows) {
    map.set(r.doctorId, { avg: parseFloat(r.avg as any) || 0, count: Number(r.count) || 0 });
  }
  return map;
}

export function registerTeamRoutes(app: Express) {
  app.get("/api/team", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { activeOnly } = req.query;
      const members = await storage.getTeamMembers(clinicId, activeOnly === 'true');
      const ratingMap = await getRatingAggregatesByDoctorIds(members.map(m => m.id));
      const enriched = members.map(m => {
        const r = ratingMap.get(m.id);
        return { ...m, ratingAvg: r?.avg ?? 0, ratingCount: r?.count ?? 0 };
      });
      res.json(enriched);
    } catch (error) {
      console.error("Error fetching team members:", error);
      res.status(500).json({ error: "Failed to fetch team members" });
    }
  });

  // GET /api/team/:id - Get single team member
  app.get("/api/team/:id", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const member = await storage.getTeamMember(req.params.id, clinicId);
      if (!member) {
        if (clinicId) auditSuspiciousAccess(req, "team_members", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      res.json(member);
    } catch (error) {
      console.error("Error fetching team member:", error);
      res.status(500).json({ error: "Failed to fetch team member" });
    }
  });

  // POST /api/team - Create new team member
  app.post("/api/team", requireTeamAdmin, async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      
      if (clinicId) {
        const clinic = await storage.getClinic(clinicId);
        if (clinic) {
          const existingMembers = await storage.getTeamMembers(clinicId);
          const activeCount = existingMembers.filter(m => m.isActive).length;
          const planName = clinic.planTier === 'basic' ? 'Básico' : clinic.planTier === 'premium' ? 'Premium' : 'Enterprise';

          if (clinic.maxTeamMembers && clinic.maxTeamMembers > 0 && activeCount >= clinic.maxTeamMembers) {
            return res.status(403).json({ 
              error: "PLAN_LIMIT_REACHED",
              message: `Limite de profissionais atingido. Seu plano ${planName} permite no máximo ${clinic.maxTeamMembers >= 999 ? 'ilimitados' : clinic.maxTeamMembers} profissional(is).`,
              limit: clinic.maxTeamMembers,
              current: activeCount,
              planTier: clinic.planTier
            });
          }

          if (req.body.role === 'gerente' && clinic.maxAdminUsers && clinic.maxAdminUsers > 0 && clinic.maxAdminUsers < 999) {
            const gerenteCount = existingMembers.filter(m => m.isActive && m.role === 'gerente').length;
            if (gerenteCount >= clinic.maxAdminUsers) {
              return res.status(403).json({
                error: "PLAN_LIMIT_REACHED",
                message: `Limite de usuários admin (gerência) atingido. Seu plano ${planName} permite no máximo ${clinic.maxAdminUsers} profissional(is) com cargo de gerência.`,
                limit: clinic.maxAdminUsers,
                current: gerenteCount,
                planTier: clinic.planTier
              });
            }
          }
        }
      }

      const validatedData = insertTeamMemberSchema.parse({ ...req.body, clinicId });
      
      if (validatedData.hasLogin && validatedData.password) {
        validatedData.password = await bcrypt.hash(validatedData.password, 10);
      }
      
      const member = await storage.createTeamMember(validatedData);
      audit(req, "CREATE", "team_members", member.id, { newData: member as any });
      emitUpdate('team:created');
      res.status(201).json(member);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid team member data", details: error.errors });
      }
      console.error("Error creating team member:", error);
      res.status(500).json({ error: "Failed to create team member" });
    }
  });

  // PATCH /api/team/:id - Update team member
  app.patch("/api/team/:id", requireTeamAdmin, async (req, res) => {
    try {
      const partialSchema = insertTeamMemberSchema.partial();
      const { clinicId: _stripClinicId, ...bodyWithoutClinicId } = req.body || {};
      const validatedData = partialSchema.parse(bodyWithoutClinicId);

      const clinicId = req.session.user?.clinicId;
      if (validatedData.role === 'gerente') {
        const existingMember = await storage.getTeamMember(req.params.id, clinicId);
        if (existingMember && existingMember.role !== 'gerente') {
          const clinicId = existingMember.clinicId;
          if (clinicId) {
            const clinic = await storage.getClinic(clinicId);
            if (clinic && clinic.maxAdminUsers && clinic.maxAdminUsers > 0 && clinic.maxAdminUsers < 999) {
              const allMembers = await storage.getTeamMembers(clinicId);
              const gerenteCount = allMembers.filter(m => m.isActive && m.role === 'gerente').length;
              if (gerenteCount >= clinic.maxAdminUsers) {
                const planName = clinic.planTier === 'basic' ? 'Básico' : clinic.planTier === 'premium' ? 'Premium' : 'Enterprise';
                return res.status(403).json({
                  error: "PLAN_LIMIT_REACHED",
                  message: `Limite de usuários admin (gerência) atingido. Seu plano ${planName} permite no máximo ${clinic.maxAdminUsers} profissional(is) com cargo de gerência.`,
                  limit: clinic.maxAdminUsers,
                  current: gerenteCount,
                  planTier: clinic.planTier
                });
              }
            }
          }
        }
      }
      
      // Hash password if provided
      if (validatedData.password) {
        validatedData.password = await bcrypt.hash(validatedData.password, 10);
      }
      
      // If hasLogin is false, clear username and password
      if (validatedData.hasLogin === false) {
        validatedData.username = null;
        validatedData.password = null;
      }
      
      const member = await storage.updateTeamMember(req.params.id, validatedData, clinicId);
      if (!member) {
        if (clinicId) auditSuspiciousAccess(req, "team_members", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      audit(req, "UPDATE", "team_members", member.id, { newData: member as any });
      emitUpdate('team:updated');
      res.json(member);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid team member data", details: error.errors });
      }
      console.error("Error updating team member:", error);
      res.status(500).json({ error: "Failed to update team member" });
    }
  });

  // DELETE /api/team/:id - Delete team member
  app.delete("/api/team/:id", requireTeamAdmin, async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const success = await storage.deleteTeamMember(req.params.id, clinicId);
      if (!success) {
        if (clinicId) auditSuspiciousAccess(req, "team_members", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      audit(req, "DELETE", "team_members", req.params.id);
      emitUpdate('team:deleted');
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting team member:", error);
      res.status(500).json({ error: "Failed to delete team member" });
    }
  });

  // Work Schedule Preset Routes
  
  // GET /api/schedule-presets - List all presets
  app.get("/api/schedule-presets", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const presets = await storage.getWorkSchedulePresets(clinicId);
      res.json(presets);
    } catch (error) {
      console.error("Error fetching schedule presets:", error);
      res.status(500).json({ error: "Failed to fetch schedule presets" });
    }
  });

  // POST /api/schedule-presets - Create new preset
  app.post("/api/schedule-presets", requireTeamAdmin, async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const validatedData = insertWorkSchedulePresetSchema.parse({ ...req.body, clinicId });
      const preset = await storage.createWorkSchedulePreset(validatedData);
      emitUpdate('presets:created');
      res.status(201).json(preset);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid preset data", details: error.errors });
      }
      console.error("Error creating schedule preset:", error);
      res.status(500).json({ error: "Failed to create schedule preset" });
    }
  });

  // PATCH /api/schedule-presets/:id - Update preset
  app.patch("/api/schedule-presets/:id", requireTeamAdmin, async (req, res) => {
    try {
      const partialSchema = insertWorkSchedulePresetSchema.partial();
      const { clinicId: _stripClinicId, ...bodyWithoutClinicId } = req.body || {};
      const validatedData = partialSchema.parse(bodyWithoutClinicId);
      const clinicId = req.session.user?.clinicId;
      const preset = await storage.updateWorkSchedulePreset(req.params.id, validatedData, clinicId);
      if (!preset) {
        if (clinicId) auditSuspiciousAccess(req, "work_schedule_presets", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      emitUpdate('presets:updated');
      res.json(preset);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid preset data", details: error.errors });
      }
      console.error("Error updating schedule preset:", error);
      res.status(500).json({ error: "Failed to update schedule preset" });
    }
  });

  // DELETE /api/schedule-presets/:id - Delete preset
  app.delete("/api/schedule-presets/:id", requireTeamAdmin, async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const success = await storage.deleteWorkSchedulePreset(req.params.id, clinicId);
      if (!success) {
        if (clinicId) auditSuspiciousAccess(req, "work_schedule_presets", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      emitUpdate('presets:deleted');
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting schedule preset:", error);
      res.status(500).json({ error: "Failed to delete schedule preset" });
    }
  });

  // Convenio Routes
  
  // GET /api/convenios - List convenios
  app.get("/api/convenios", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { activeOnly } = req.query;
      const conveniosList = await storage.getConvenios(clinicId, activeOnly === 'true');
      res.json(conveniosList);
    } catch (error) {
      console.error("Error fetching convenios:", error);
      res.status(500).json({ error: "Failed to fetch convenios" });
    }
  });

  // GET /api/convenios/:id - Get single convenio
  app.get("/api/convenios/:id", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const convenio = await storage.getConvenio(req.params.id, clinicId);
      if (!convenio) {
        if (clinicId) auditSuspiciousAccess(req, "convenios", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      res.json(convenio);
    } catch (error) {
      console.error("Error fetching convenio:", error);
      res.status(500).json({ error: "Failed to fetch convenio" });
    }
  });

  // GET /api/convenios/:id/usage-count - Get usage count for a convenio
  app.get("/api/convenios/:id/usage-count", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      if (clinicId) {
        const convenio = await storage.getConvenio(req.params.id, clinicId);
        if (!convenio) {
          auditSuspiciousAccess(req, "convenios", req.params.id, "OWNERSHIP_FAILED");
          return res.status(404).json(RESOURCE_NOT_FOUND);
        }
      }
      const count = await storage.getConvenioUsageCount(req.params.id);
      res.json({ count });
    } catch (error) {
      console.error("Error fetching convenio usage count:", error);
      res.status(500).json({ error: "Failed to fetch usage count" });
    }
  });

  // GET /api/convenios/:id/appointments - Get appointments for a convenio with optional date range
  app.get("/api/convenios/:id/appointments", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      if (clinicId) {
        const convenio = await storage.getConvenio(req.params.id, clinicId);
        if (!convenio) {
          auditSuspiciousAccess(req, "convenios", req.params.id, "OWNERSHIP_FAILED");
          return res.status(404).json(RESOURCE_NOT_FOUND);
        }
      }
      const { startDate, endDate } = req.query;
      const appointments = await storage.getConvenioAppointments(
        req.params.id,
        startDate as string | undefined,
        endDate as string | undefined
      );
      res.json(appointments);
    } catch (error) {
      console.error("Error fetching convenio appointments:", error);
      res.status(500).json({ error: "Failed to fetch appointments" });
    }
  });

  // POST /api/convenios - Create new convenio
  app.post("/api/convenios", requireTeamAdmin, async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;

      if (clinicId) {
        const clinic = await storage.getClinic(clinicId);
        if (clinic && clinic.maxConvenios && clinic.maxConvenios > 0 && clinic.maxConvenios < 999) {
          const existingConvenios = await storage.getConvenios(clinicId);
          const activeCount = existingConvenios.filter(c => c.isActive).length;
          if (activeCount >= clinic.maxConvenios) {
            const planName = clinic.planTier === 'basic' ? 'Básico' : clinic.planTier === 'premium' ? 'Premium' : 'Enterprise';
            return res.status(403).json({
              error: "PLAN_LIMIT_REACHED",
              message: `Limite de convênios atingido. Seu plano ${planName} permite no máximo ${clinic.maxConvenios} convênio(s).`,
              limit: clinic.maxConvenios,
              current: activeCount,
              planTier: clinic.planTier
            });
          }
        }
      }

      const validatedData = insertConvenioSchema.parse({ ...req.body, clinicId });
      const convenio = await storage.createConvenio(validatedData);
      emitUpdate('convenios:created');
      res.status(201).json(convenio);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid convenio data", details: error.errors });
      }
      console.error("Error creating convenio:", error);
      res.status(500).json({ error: "Failed to create convenio" });
    }
  });

  // PATCH /api/convenios/:id - Update convenio
  app.patch("/api/convenios/:id", requireTeamAdmin, async (req, res) => {
    try {
      const partialSchema = insertConvenioSchema.partial();
      const { clinicId: _stripClinicId, ...bodyWithoutClinicId } = req.body || {};
      const validatedData = partialSchema.parse(bodyWithoutClinicId);
      const clinicId = req.session.user?.clinicId;
      const convenio = await storage.updateConvenio(req.params.id, validatedData, clinicId);
      if (!convenio) {
        if (clinicId) auditSuspiciousAccess(req, "convenios", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      emitUpdate('convenios:updated');
      res.json(convenio);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid convenio data", details: error.errors });
      }
      console.error("Error updating convenio:", error);
      res.status(500).json({ error: "Failed to update convenio" });
    }
  });

  // DELETE /api/convenios/:id - Delete convenio
  app.delete("/api/convenios/:id", requireTeamAdmin, async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const success = await storage.deleteConvenio(req.params.id, clinicId);
      if (!success) {
        if (clinicId) auditSuspiciousAccess(req, "convenios", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      emitUpdate('convenios:deleted');
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting convenio:", error);
      res.status(500).json({ error: "Failed to delete convenio" });
    }
  });

  // Doctor Availability Routes
  
  // GET /api/availability - Get available time slots for a doctor on a date
  app.get("/api/availability", async (req, res) => {
    try {
      const { doctorId, date, duration, overrideStart, overrideEnd } = req.query;
      if (!doctorId || !date) {
        return res.status(400).json({ error: "doctorId and date are required" });
      }
      let durationMinutes = duration ? parseInt(duration as string) : 30;
      if (isNaN(durationMinutes) || durationMinutes < 5 || durationMinutes > 480) {
        durationMinutes = 30;
      }
      const availability = await storage.getDoctorAvailability(
        doctorId as string, 
        date as string, 
        durationMinutes,
        overrideStart as string | undefined,
        overrideEnd as string | undefined
      );
      res.json(availability);
    } catch (error) {
      console.error("Error fetching availability:", error);
      res.status(500).json({ error: "Failed to fetch availability" });
    }
  });
}

import type { Express, Request, Response, NextFunction } from "express";
import { storage } from "./storage";
import crypto from "crypto";

async function apiKeyAuth(req: Request, res: Response, next: NextFunction) {
  const apiKey = req.headers["x-api-key"] as string;
  if (!apiKey) {
    return res.status(401).json({ error: "API key required. Send X-API-Key header." });
  }
  const keyRecord = await storage.getApiKeyByKey(apiKey);
  if (!keyRecord || !keyRecord.isActive) {
    return res.status(403).json({ error: "Invalid or inactive API key." });
  }
  (req as any).clinicId = keyRecord.clinicId;
  (req as any).apiKeyId = keyRecord.id;
  storage.updateApiKeyLastUsed(keyRecord.id).catch(() => {});
  next();
}

export function registerApiV1Routes(app: Express) {

  // ===== API KEY MANAGEMENT (authenticated via session) =====
  app.get("/api/v1/keys", async (req, res) => {
    if (!req.session?.user) return res.status(401).json({ error: "Not authenticated" });
    const clinicId = req.session.user.clinicId as string;
    const keys = await storage.getApiKeys(clinicId);
    res.json(keys.map(k => ({ ...k, key: k.key.slice(0, 8) + "..." + k.key.slice(-4) })));
  });

  app.post("/api/v1/keys", async (req, res) => {
    if (!req.session?.user) return res.status(401).json({ error: "Not authenticated" });
    const clinicId = req.session.user.clinicId as string;
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: "Name is required" });
    const key = "vk_" + crypto.randomBytes(32).toString("hex");
    const created = await storage.createApiKey({ clinicId, name, key, isActive: true });
    res.json(created);
  });

  app.delete("/api/v1/keys/:id", async (req, res) => {
    if (!req.session?.user) return res.status(401).json({ error: "Not authenticated" });
    const clinicId = req.session.user.clinicId as string;
    const keys = await storage.getApiKeys(clinicId);
    const keyBelongsToClinic = keys.some(k => k.id === req.params.id);
    if (!keyBelongsToClinic) return res.status(404).json({ error: "Key not found" });
    await storage.deleteApiKey(req.params.id);
    res.json({ success: true });
  });

  // ===== PUBLIC API ENDPOINTS (authenticated via API key) =====

  // -- APPOINTMENTS --
  app.get("/api/v1/appointments", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = (req as any).clinicId;
      const { date, doctor, search, clientId, startDate, endDate } = req.query;
      const appointments = await storage.getAppointments(
        clinicId,
        date as string,
        doctor as string,
        search as string,
        clientId as string,
        startDate as string,
        endDate as string
      );
      res.json(appointments);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar agendamentos" });
    }
  });

  app.get("/api/v1/appointments/:id", apiKeyAuth, async (req, res) => {
    try {
      const appointment = await storage.getAppointment(req.params.id);
      if (!appointment) return res.status(404).json({ error: "Agendamento não encontrado" });
      if (appointment.clinicId !== (req as any).clinicId) return res.status(404).json({ error: "Agendamento não encontrado" });
      res.json(appointment);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar agendamento" });
    }
  });

  app.post("/api/v1/appointments", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = (req as any).clinicId;
      const appointment = await storage.createAppointment({ ...req.body, clinicId });
      res.status(201).json(appointment);
    } catch (error) {
      res.status(500).json({ error: "Erro ao criar agendamento" });
    }
  });

  app.patch("/api/v1/appointments/:id", apiKeyAuth, async (req, res) => {
    try {
      const existing = await storage.getAppointment(req.params.id);
      if (!existing) return res.status(404).json({ error: "Agendamento não encontrado" });
      if (existing.clinicId !== (req as any).clinicId) return res.status(404).json({ error: "Agendamento não encontrado" });
      const { clinicId: _, ...updateData } = req.body;
      const appointment = await storage.updateAppointment(req.params.id, updateData);
      if (!appointment) return res.status(404).json({ error: "Agendamento não encontrado" });
      res.json(appointment);
    } catch (error) {
      res.status(500).json({ error: "Erro ao atualizar agendamento" });
    }
  });

  app.delete("/api/v1/appointments/:id", apiKeyAuth, async (req, res) => {
    try {
      const existing = await storage.getAppointment(req.params.id);
      if (!existing) return res.status(404).json({ error: "Agendamento não encontrado" });
      if (existing.clinicId !== (req as any).clinicId) return res.status(404).json({ error: "Agendamento não encontrado" });
      const deleted = await storage.deleteAppointment(req.params.id);
      if (!deleted) return res.status(404).json({ error: "Agendamento não encontrado" });
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Erro ao deletar agendamento" });
    }
  });

  // -- PATIENTS --
  app.get("/api/v1/patients", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = (req as any).clinicId;
      const { search } = req.query;
      const patients = search
        ? await storage.searchClients(clinicId, search as string)
        : await storage.getClients(clinicId);
      res.json(patients);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar pacientes" });
    }
  });

  app.get("/api/v1/patients/:id", apiKeyAuth, async (req, res) => {
    try {
      const patient = await storage.getClient(req.params.id);
      if (!patient) return res.status(404).json({ error: "Paciente não encontrado" });
      if (patient.clinicId !== (req as any).clinicId) return res.status(404).json({ error: "Paciente não encontrado" });
      res.json(patient);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar paciente" });
    }
  });

  app.post("/api/v1/patients", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = (req as any).clinicId;
      const patient = await storage.createClient({ ...req.body, clinicId });
      res.status(201).json(patient);
    } catch (error) {
      res.status(500).json({ error: "Erro ao criar paciente" });
    }
  });

  app.patch("/api/v1/patients/:id", apiKeyAuth, async (req, res) => {
    try {
      const existing = await storage.getClient(req.params.id);
      if (!existing) return res.status(404).json({ error: "Paciente não encontrado" });
      if (existing.clinicId !== (req as any).clinicId) return res.status(404).json({ error: "Paciente não encontrado" });
      const { clinicId: _, ...updateData } = req.body;
      const patient = await storage.updateClient(req.params.id, updateData);
      if (!patient) return res.status(404).json({ error: "Paciente não encontrado" });
      res.json(patient);
    } catch (error) {
      res.status(500).json({ error: "Erro ao atualizar paciente" });
    }
  });

  app.get("/api/v1/patients/:id/history", apiKeyAuth, async (req, res) => {
    try {
      const patient = await storage.getClient(req.params.id);
      if (!patient || patient.clinicId !== (req as any).clinicId) return res.status(404).json({ error: "Paciente não encontrado" });
      const history = await storage.getClientHistory(req.params.id);
      res.json(history);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar histórico" });
    }
  });

  app.get("/api/v1/patients/:id/records", apiKeyAuth, async (req, res) => {
    try {
      const patient = await storage.getClient(req.params.id);
      if (!patient || patient.clinicId !== (req as any).clinicId) return res.status(404).json({ error: "Paciente não encontrado" });
      const records = await storage.getAttendanceRecordsByClientId(req.params.id);
      res.json(records);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar prontuários" });
    }
  });

  // -- TEAM --
  app.get("/api/v1/team", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = (req as any).clinicId;
      const { activeOnly } = req.query;
      const team = await storage.getTeamMembers(clinicId, activeOnly === "true");
      res.json(team);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar equipe" });
    }
  });

  app.get("/api/v1/team/:id", apiKeyAuth, async (req, res) => {
    try {
      const member = await storage.getTeamMember(req.params.id);
      if (!member) return res.status(404).json({ error: "Membro não encontrado" });
      if (member.clinicId !== (req as any).clinicId) return res.status(404).json({ error: "Membro não encontrado" });
      res.json(member);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar membro" });
    }
  });

  app.post("/api/v1/team", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = (req as any).clinicId;
      const member = await storage.createTeamMember({ ...req.body, clinicId });
      res.status(201).json(member);
    } catch (error) {
      res.status(500).json({ error: "Erro ao criar membro" });
    }
  });

  app.patch("/api/v1/team/:id", apiKeyAuth, async (req, res) => {
    try {
      const existing = await storage.getTeamMember(req.params.id);
      if (!existing) return res.status(404).json({ error: "Membro não encontrado" });
      if (existing.clinicId !== (req as any).clinicId) return res.status(404).json({ error: "Membro não encontrado" });
      const { clinicId: _, ...updateData } = req.body;
      const member = await storage.updateTeamMember(req.params.id, updateData);
      if (!member) return res.status(404).json({ error: "Membro não encontrado" });
      res.json(member);
    } catch (error) {
      res.status(500).json({ error: "Erro ao atualizar membro" });
    }
  });

  app.delete("/api/v1/team/:id", apiKeyAuth, async (req, res) => {
    try {
      const existing = await storage.getTeamMember(req.params.id);
      if (!existing) return res.status(404).json({ error: "Membro não encontrado" });
      if (existing.clinicId !== (req as any).clinicId) return res.status(404).json({ error: "Membro não encontrado" });
      const deleted = await storage.deleteTeamMember(req.params.id);
      if (!deleted) return res.status(404).json({ error: "Membro não encontrado" });
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Erro ao deletar membro" });
    }
  });

  // -- CONVENIOS --
  app.get("/api/v1/convenios", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = (req as any).clinicId;
      const { activeOnly } = req.query;
      const convenios = await storage.getConvenios(clinicId, activeOnly === "true");
      res.json(convenios);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar convênios" });
    }
  });

  app.get("/api/v1/convenios/:id", apiKeyAuth, async (req, res) => {
    try {
      const convenio = await storage.getConvenio(req.params.id);
      if (!convenio) return res.status(404).json({ error: "Convênio não encontrado" });
      if (convenio.clinicId !== (req as any).clinicId) return res.status(404).json({ error: "Convênio não encontrado" });
      res.json(convenio);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar convênio" });
    }
  });

  app.post("/api/v1/convenios", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = (req as any).clinicId;
      const convenio = await storage.createConvenio({ ...req.body, clinicId });
      res.status(201).json(convenio);
    } catch (error) {
      res.status(500).json({ error: "Erro ao criar convênio" });
    }
  });

  app.patch("/api/v1/convenios/:id", apiKeyAuth, async (req, res) => {
    try {
      const existing = await storage.getConvenio(req.params.id);
      if (!existing) return res.status(404).json({ error: "Convênio não encontrado" });
      if (existing.clinicId !== (req as any).clinicId) return res.status(404).json({ error: "Convênio não encontrado" });
      const { clinicId: _, ...updateData } = req.body;
      const convenio = await storage.updateConvenio(req.params.id, updateData);
      if (!convenio) return res.status(404).json({ error: "Convênio não encontrado" });
      res.json(convenio);
    } catch (error) {
      res.status(500).json({ error: "Erro ao atualizar convênio" });
    }
  });

  app.delete("/api/v1/convenios/:id", apiKeyAuth, async (req, res) => {
    try {
      const existing = await storage.getConvenio(req.params.id);
      if (!existing) return res.status(404).json({ error: "Convênio não encontrado" });
      if (existing.clinicId !== (req as any).clinicId) return res.status(404).json({ error: "Convênio não encontrado" });
      const deleted = await storage.deleteConvenio(req.params.id);
      if (!deleted) return res.status(404).json({ error: "Convênio não encontrado" });
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Erro ao deletar convênio" });
    }
  });

  // -- AVAILABILITY --
  app.get("/api/v1/availability", apiKeyAuth, async (req, res) => {
    try {
      const { doctorId, date, duration } = req.query;
      if (!doctorId || !date) return res.status(400).json({ error: "doctorId and date are required" });
      const slots = await storage.getDoctorAvailability(
        doctorId as string,
        date as string,
        duration ? parseInt(duration as string) : undefined
      );
      res.json(slots);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar disponibilidade" });
    }
  });

  // -- WAITING LIST --
  app.get("/api/v1/waitlist", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = (req as any).clinicId;
      const { doctorId } = req.query;
      const waitlist = await storage.getWaitingList(clinicId, doctorId as string);
      res.json(waitlist);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar fila de espera" });
    }
  });

  app.post("/api/v1/waitlist", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = (req as any).clinicId;
      const entry = await storage.createWaitingListEntry({ ...req.body, clinicId });
      res.status(201).json(entry);
    } catch (error) {
      res.status(500).json({ error: "Erro ao adicionar à fila de espera" });
    }
  });

  app.patch("/api/v1/waitlist/:id", apiKeyAuth, async (req, res) => {
    try {
      const entry = await storage.updateWaitingListEntry(req.params.id, req.body);
      if (!entry) return res.status(404).json({ error: "Entrada não encontrada" });
      res.json(entry);
    } catch (error) {
      res.status(500).json({ error: "Erro ao atualizar entrada" });
    }
  });

  app.delete("/api/v1/waitlist/:id", apiKeyAuth, async (req, res) => {
    try {
      const deleted = await storage.deleteWaitingListEntry(req.params.id);
      if (!deleted) return res.status(404).json({ error: "Entrada não encontrada" });
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Erro ao deletar entrada" });
    }
  });

  // -- DASHBOARD STATS --
  app.get("/api/v1/dashboard", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = (req as any).clinicId;
      const today = new Date().toISOString().split("T")[0];
      const [todayAppts, allPatients, team, waitlist] = await Promise.all([
        storage.getAppointments(clinicId, today),
        storage.getClients(clinicId),
        storage.getTeamMembers(clinicId, true),
        storage.getWaitingList(clinicId),
      ]);
      
      const statusCounts: Record<string, number> = {};
      todayAppts.forEach(a => {
        statusCounts[a.status] = (statusCounts[a.status] || 0) + 1;
      });

      res.json({
        today: {
          total: todayAppts.length,
          byStatus: statusCounts,
        },
        patients: { total: allPatients.length },
        team: { total: team.length },
        waitlist: { total: waitlist.length },
      });
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar dashboard" });
    }
  });

  // -- PAYMENT METHODS & FEES --
  app.get("/api/v1/payment-fees", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = (req as any).clinicId;
      const fees = await storage.getPaymentMethodFees(clinicId);
      res.json(fees);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar taxas" });
    }
  });

  app.put("/api/v1/payment-fees", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = (req as any).clinicId;
      const fees = await storage.upsertPaymentMethodFees(clinicId, req.body);
      res.json(fees);
    } catch (error) {
      res.status(500).json({ error: "Erro ao atualizar taxas" });
    }
  });

  // -- WORK SCHEDULES --
  app.get("/api/v1/schedules", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = (req as any).clinicId;
      const schedules = await storage.getWorkSchedulePresets(clinicId);
      res.json(schedules);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar escalas" });
    }
  });

  app.post("/api/v1/schedules", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = (req as any).clinicId;
      const schedule = await storage.createWorkSchedulePreset({ ...req.body, clinicId });
      res.status(201).json(schedule);
    } catch (error) {
      res.status(500).json({ error: "Erro ao criar escala" });
    }
  });

  app.patch("/api/v1/schedules/:id", apiKeyAuth, async (req, res) => {
    try {
      const schedule = await storage.updateWorkSchedulePreset(req.params.id, req.body);
      if (!schedule) return res.status(404).json({ error: "Escala não encontrada" });
      res.json(schedule);
    } catch (error) {
      res.status(500).json({ error: "Erro ao atualizar escala" });
    }
  });

  app.delete("/api/v1/schedules/:id", apiKeyAuth, async (req, res) => {
    try {
      const deleted = await storage.deleteWorkSchedulePreset(req.params.id);
      if (!deleted) return res.status(404).json({ error: "Escala não encontrada" });
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Erro ao deletar escala" });
    }
  });

  // -- MEDICATIONS --
  app.get("/api/v1/medications", apiKeyAuth, async (req, res) => {
    try {
      const { search } = req.query;
      const meds = search
        ? await storage.searchMedications(search as string)
        : await storage.getMedications();
      res.json(meds);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar medicamentos" });
    }
  });

  app.post("/api/v1/medications", apiKeyAuth, async (req, res) => {
    try {
      const med = await storage.createMedication(req.body);
      res.status(201).json(med);
    } catch (error) {
      res.status(500).json({ error: "Erro ao criar medicamento" });
    }
  });

  // -- DOCTOR BREAKS --
  app.get("/api/v1/breaks", apiKeyAuth, async (req, res) => {
    try {
      const { doctorId, date } = req.query;
      const breaks = await storage.getDoctorBreaks(doctorId as string, date as string);
      res.json(breaks);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar intervalos" });
    }
  });

  app.post("/api/v1/breaks", apiKeyAuth, async (req, res) => {
    try {
      const breakData = await storage.createDoctorBreak(req.body);
      res.status(201).json(breakData);
    } catch (error) {
      res.status(500).json({ error: "Erro ao criar intervalo" });
    }
  });

  app.delete("/api/v1/breaks/:id", apiKeyAuth, async (req, res) => {
    try {
      const deleted = await storage.deleteDoctorBreak(req.params.id);
      if (!deleted) return res.status(404).json({ error: "Intervalo não encontrado" });
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Erro ao deletar intervalo" });
    }
  });

  // -- ATTENDANCE RECORDS --
  app.get("/api/v1/records/:appointmentId", apiKeyAuth, async (req, res) => {
    try {
      const record = await storage.getAttendanceRecord(req.params.appointmentId);
      if (!record) return res.status(404).json({ error: "Prontuário não encontrado" });
      res.json(record);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar prontuário" });
    }
  });

  app.post("/api/v1/records", apiKeyAuth, async (req, res) => {
    try {
      const record = await storage.createAttendanceRecord(req.body);
      res.status(201).json(record);
    } catch (error) {
      res.status(500).json({ error: "Erro ao criar prontuário" });
    }
  });

  app.patch("/api/v1/records/:id", apiKeyAuth, async (req, res) => {
    try {
      const record = await storage.updateAttendanceRecord(req.params.id, req.body);
      if (!record) return res.status(404).json({ error: "Prontuário não encontrado" });
      res.json(record);
    } catch (error) {
      res.status(500).json({ error: "Erro ao atualizar prontuário" });
    }
  });

  // -- PATIENT NOTES --
  app.get("/api/v1/patients/:id/notes", apiKeyAuth, async (req, res) => {
    try {
      const patient = await storage.getClient(req.params.id);
      if (!patient || patient.clinicId !== (req as any).clinicId) return res.status(404).json({ error: "Paciente não encontrado" });
      const notes = await storage.getPatientNotes(req.params.id);
      res.json(notes);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar anotações" });
    }
  });

  app.post("/api/v1/patients/:id/notes", apiKeyAuth, async (req, res) => {
    try {
      const patient = await storage.getClient(req.params.id);
      if (!patient || patient.clinicId !== (req as any).clinicId) return res.status(404).json({ error: "Paciente não encontrado" });
      const note = await storage.createPatientNote({ ...req.body, clientId: req.params.id });
      res.status(201).json(note);
    } catch (error) {
      res.status(500).json({ error: "Erro ao criar anotação" });
    }
  });
}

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

  // ===== API DOCUMENTATION =====
  app.get("/api/v1/docs", (req, res) => {
    res.json({
      version: "v1",
      auth: "Header X-API-Key com a chave da clínica",
      baseUrl: "/api/v1",
      endpoints: {
        patients: {
          "GET /patients": { description: "Listar todos os pacientes", params: { search: "Filtrar por nome ou telefone (opcional)" } },
          "GET /patients/:id": { description: "Buscar paciente por ID" },
          "POST /patients": {
            description: "Criar paciente",
            body: {
              "fullName (ou name)": { type: "string", required: true, description: "Nome completo do paciente" },
              phone: { type: "string", required: false, description: "Telefone com DDD. Ex: (51) 99999-9999" },
              email: { type: "string", required: false, description: "E-mail do paciente" },
              cpf: { type: "string", required: false, description: "CPF. Ex: 123.456.789-00" },
              rg: { type: "string", required: false, description: "RG do paciente" },
              birthDate: { type: "string", required: false, description: "Data nascimento (YYYY-MM-DD). Ex: 1990-05-15" },
              gender: { type: "string", required: false, description: "Sexo: male, female, other" },
              address: { type: "string", required: false, description: "Endereço (rua/avenida)" },
              addressNumber: { type: "string", required: false, description: "Número do endereço" },
              city: { type: "string", required: false, description: "Cidade" },
              state: { type: "string", required: false, description: "Estado (sigla). Ex: RS, SP" },
              zipCode: { type: "string", required: false, description: "CEP. Ex: 01234-567" },
              bloodType: { type: "string", required: false, description: "Tipo sanguíneo: A+, A-, B+, B-, AB+, AB-, O+, O-" },
              allergies: { type: "string[]", required: false, description: "Alergias. Ex: [\"Penicilina\"]" },
              chronicConditions: { type: "string[]", required: false, description: "Condições crônicas. Ex: [\"Hipertensão\"]" },
              medications: { type: "string[]", required: false, description: "Medicamentos. Ex: [\"Losartana 50mg\"]" },
              emergencyContactName: { type: "string", required: false, description: "Nome contato emergência" },
              emergencyContactPhone: { type: "string", required: false, description: "Telefone contato emergência" },
              convenioId: { type: "string", required: false, description: "ID do convênio" },
              convenioNumber: { type: "string", required: false, description: "Número carteirinha convênio" },
              tags: { type: "string[]", required: false, description: "Tags. Ex: [\"VIP\", \"Gestante\"]" },
              notes: { type: "string", required: false, description: "Observações gerais" },
            },
          },
          "PATCH /patients/:id": { description: "Atualizar paciente (mesmos campos do POST, todos opcionais)" },
          "GET /patients/:id/history": { description: "Histórico de consultas do paciente" },
          "GET /patients/:id/records": { description: "Prontuários do paciente" },
          "GET /patients/:id/notes": { description: "Anotações do paciente" },
          "POST /patients/:id/notes": { description: "Criar anotação", body: { content: { type: "string", required: true }, type: { type: "string", required: false, description: "general, clinical, administrative" } } },
        },
        appointments: {
          "GET /appointments": { description: "Listar agendamentos", params: { date: "Filtrar por data (YYYY-MM-DD)", doctor: "Filtrar por médico", startDate: "Data início período", endDate: "Data fim período", clientId: "Filtrar por paciente" } },
          "GET /appointments/:id": { description: "Buscar agendamento por ID" },
          "POST /appointments": {
            description: "Criar agendamento",
            body: {
              patientName: { type: "string", required: true, description: "Nome do paciente" },
              patientPhone: { type: "string", required: false, description: "Telefone. Ex: (51) 99999-9999" },
              date: { type: "string", required: true, description: "Data (YYYY-MM-DD). Ex: 2026-03-15" },
              time: { type: "string", required: true, description: "Horário (HH:MM). Ex: 14:30" },
              duration: { type: "number", required: false, description: "Duração minutos (padrão: 30)" },
              doctor: { type: "string", required: true, description: "Nome do médico. Ex: Dr. Carlos Mendes" },
              specialty: { type: "string", required: false, description: "Especialidade. Ex: Cardiologia" },
              type: { type: "string", required: false, description: "consultation, return, exam, procedure" },
              attendanceType: { type: "string", required: false, description: "presencial ou telemedicina" },
              status: { type: "string", required: false, description: "scheduled, checkin, in-progress, completed, cancelled, no-show" },
              notes: { type: "string", required: false, description: "Observações" },
              clientId: { type: "string", required: false, description: "ID do paciente cadastrado" },
              paymentType: { type: "string", required: false, description: "particular ou convenio" },
              paymentStatus: { type: "string", required: false, description: "pending, paid, refunded" },
              paymentMethod: { type: "string", required: false, description: "dinheiro, pix, credito, debito" },
              paymentAmount: { type: "string", required: false, description: "Valor. Ex: 250.00" },
              convenioId: { type: "string", required: false, description: "ID do convênio" },
            },
          },
          "PATCH /appointments/:id": { description: "Atualizar agendamento" },
          "DELETE /appointments/:id": { description: "Deletar agendamento" },
        },
        team: {
          "GET /team": { description: "Listar equipe médica", params: { activeOnly: "true para só ativos" } },
          "GET /team/:id": { description: "Buscar membro por ID" },
          "POST /team": { description: "Criar membro da equipe" },
          "PATCH /team/:id": { description: "Atualizar membro" },
          "DELETE /team/:id": { description: "Remover membro" },
        },
        convenios: {
          "GET /convenios": { description: "Listar convênios", params: { activeOnly: "true para só ativos" } },
          "GET /convenios/:id": { description: "Buscar convênio por ID" },
          "POST /convenios": { description: "Criar convênio" },
          "PATCH /convenios/:id": { description: "Atualizar convênio" },
          "DELETE /convenios/:id": { description: "Deletar convênio" },
        },
        availability: {
          "GET /availability": { description: "Horários disponíveis do médico", params: { doctorId: "ID do médico (obrigatório)", date: "Data YYYY-MM-DD (obrigatório)", duration: "Duração minutos (opcional)" } },
        },
        waitlist: {
          "GET /waitlist": { description: "Listar fila de espera" },
          "POST /waitlist": { description: "Adicionar à fila" },
          "PATCH /waitlist/:id": { description: "Atualizar entrada" },
          "DELETE /waitlist/:id": { description: "Remover da fila" },
        },
        dashboard: {
          "GET /dashboard": { description: "Resumo do dia (agendamentos, pacientes, equipe, fila)" },
        },
        other: {
          "GET /schedules": { description: "Escalas de trabalho" },
          "GET /medications": { description: "Medicamentos", params: { search: "Buscar por nome" } },
          "GET /breaks": { description: "Intervalos dos médicos", params: { doctorId: "ID do médico", date: "Data" } },
          "GET /payment-fees": { description: "Taxas de pagamento" },
          "GET /records/:appointmentId": { description: "Prontuário de uma consulta" },
        },
      },
      examples: {
        createPatient: {
          method: "POST",
          url: "/api/v1/patients",
          headers: { "X-API-Key": "sua_chave", "Content-Type": "application/json" },
          body: { name: "João da Silva", phone: "(51) 99999-9999", email: "joao@email.com", cpf: "123.456.789-00", birthDate: "1990-05-15", gender: "male" },
        },
        createAppointment: {
          method: "POST",
          url: "/api/v1/appointments",
          headers: { "X-API-Key": "sua_chave", "Content-Type": "application/json" },
          body: { patientName: "João da Silva", patientPhone: "(51) 99999-9999", date: "2026-03-15", time: "14:30", duration: 30, doctor: "Dr. Carlos Mendes", specialty: "Clínica Geral", type: "consultation", attendanceType: "presencial" },
        },
      },
    });
  });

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
      const body = { ...req.body };
      const missing: string[] = [];
      if (!body.patientName) missing.push("patientName");
      if (!body.date) missing.push("date");
      if (!body.time) missing.push("time");
      if (!body.doctor) missing.push("doctor");
      if (missing.length > 0) {
        return res.status(400).json({
          error: `Campos obrigatórios ausentes: ${missing.join(", ")}`,
          fields: {
            "patientName": { type: "string", required: true, description: "Nome do paciente" },
            "patientPhone": { type: "string", required: false, description: "Telefone do paciente. Ex: (51) 99999-9999" },
            "date": { type: "string", required: true, description: "Data da consulta (YYYY-MM-DD). Ex: 2026-03-15" },
            "time": { type: "string", required: true, description: "Horário da consulta (HH:MM). Ex: 14:30" },
            "duration": { type: "number", required: false, description: "Duração em minutos (padrão: 30). Ex: 30, 45, 60" },
            "doctor": { type: "string", required: true, description: "Nome do médico. Ex: Dr. Carlos Mendes" },
            "specialty": { type: "string", required: false, description: "Especialidade. Ex: Cardiologia, Clínica Geral" },
            "type": { type: "string", required: false, description: "Tipo: consultation (padrão), return, exam, procedure" },
            "attendanceType": { type: "string", required: false, description: "Tipo de atendimento: presencial (padrão) ou telemedicina" },
            "status": { type: "string", required: false, description: "Status: scheduled (padrão), checkin, in-progress, completed, cancelled, no-show" },
            "notes": { type: "string", required: false, description: "Observações sobre a consulta" },
            "clientId": { type: "string", required: false, description: "ID do paciente cadastrado (obtido via GET /api/v1/patients)" },
            "paymentType": { type: "string", required: false, description: "Tipo pagamento: particular, convenio" },
            "paymentStatus": { type: "string", required: false, description: "Status pagamento: pending (padrão), paid, refunded" },
            "paymentMethod": { type: "string", required: false, description: "Método: dinheiro, pix, credito, debito, pix_online, credito_online" },
            "paymentAmount": { type: "string", required: false, description: "Valor em reais. Ex: 250.00" },
            "convenioId": { type: "string", required: false, description: "ID do convênio (obtido via GET /api/v1/convenios)" },
            "source": { type: "string", required: false, description: "Origem: manual (padrão), online, api" },
          }
        });
      }
      if (!body.source) body.source = "api";
      const appointment = await storage.createAppointment({ ...body, clinicId });
      res.status(201).json(appointment);
    } catch (error: any) {
      res.status(500).json({ error: "Erro ao criar agendamento", details: error?.message });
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
      const body = { ...req.body };
      if (body.name && !body.fullName) {
        body.fullName = body.name;
        delete body.name;
      }

      const PATIENT_FIELDS_DOC = {
        "fullName (ou name)": { type: "string", required: true, description: "Nome completo do paciente" },
        "phone": { type: "string", required: false, description: "Telefone com DDD. Ex: (51) 99999-9999 ou 5551999999999" },
        "email": { type: "string", required: false, description: "E-mail do paciente" },
        "cpf": { type: "string", required: false, description: "CPF do paciente. Ex: 123.456.789-00 ou 12345678900" },
        "rg": { type: "string", required: false, description: "RG do paciente" },
        "birthDate": { type: "string", required: false, description: "Data de nascimento. Aceita: YYYY-MM-DD, DD-MM-YYYY ou DD/MM/YYYY. Ex: 1990-05-15, 15-05-1990, 15/05/1990" },
        "gender": { type: "string", required: false, description: "Sexo: male (masculino), female (feminino) ou other (outro). Também aceita: masculino, feminino, M, F" },
        "address": { type: "string", required: false, description: "Endereço (rua/avenida)" },
        "addressNumber": { type: "string", required: false, description: "Número do endereço" },
        "city": { type: "string", required: false, description: "Cidade" },
        "state": { type: "string", required: false, description: "Estado (sigla). Ex: RS, SP" },
        "zipCode": { type: "string", required: false, description: "CEP. Ex: 01234-567" },
        "bloodType": { type: "string", required: false, description: "Tipo sanguíneo: A+, A-, B+, B-, AB+, AB-, O+, O-" },
        "allergies": { type: "string[]", required: false, description: "Lista de alergias. Ex: [\"Penicilina\", \"Dipirona\"]" },
        "chronicConditions": { type: "string[]", required: false, description: "Condições crônicas. Ex: [\"Hipertensão\", \"Diabetes\"]" },
        "medications": { type: "string[]", required: false, description: "Medicamentos em uso. Ex: [\"Losartana 50mg\"]" },
        "emergencyContactName": { type: "string", required: false, description: "Nome do contato de emergência" },
        "emergencyContactPhone": { type: "string", required: false, description: "Telefone do contato de emergência" },
        "convenioId": { type: "string", required: false, description: "ID do convênio (obtido via GET /api/v1/convenios)" },
        "convenioNumber": { type: "string", required: false, description: "Número da carteirinha do convênio" },
        "tags": { type: "string[]", required: false, description: "Tags do paciente. Ex: [\"VIP\", \"Gestante\"]" },
        "notes": { type: "string", required: false, description: "Observações gerais sobre o paciente" },
      };

      if (!body.fullName) {
        return res.status(400).json({ 
          error: "Campo obrigatório ausente: fullName (ou name)",
          fields: PATIENT_FIELDS_DOC,
        });
      }

      const errors: string[] = [];

      if (body.birthDate) {
        const dateStr = String(body.birthDate).trim();
        const ddmmyyyyDash = dateStr.match(/^(\d{2})-(\d{2})-(\d{4})$/);
        const ddmmyyyySlash = dateStr.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        const yyyymmdd = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        
        if (ddmmyyyyDash) {
          body.birthDate = `${ddmmyyyyDash[3]}-${ddmmyyyyDash[2]}-${ddmmyyyyDash[1]}`;
        } else if (ddmmyyyySlash) {
          body.birthDate = `${ddmmyyyySlash[3]}-${ddmmyyyySlash[2]}-${ddmmyyyySlash[1]}`;
        } else if (yyyymmdd) {
          body.birthDate = dateStr;
        } else {
          errors.push("birthDate: formato inválido. Use YYYY-MM-DD, DD-MM-YYYY ou DD/MM/YYYY. Ex: 1990-05-15, 15-05-1990, 15/05/1990");
        }

        if (!errors.length && body.birthDate) {
          const [y, m, d] = body.birthDate.split('-').map(Number);
          const testDate = new Date(y, m - 1, d);
          if (testDate.getFullYear() !== y || testDate.getMonth() !== m - 1 || testDate.getDate() !== d) {
            errors.push("birthDate: data inválida. Verifique dia/mês/ano.");
          }
        }
      }

      if (body.gender) {
        const genderMap: Record<string, string> = {
          'male': 'male', 'masculino': 'male', 'm': 'male',
          'female': 'female', 'feminino': 'female', 'f': 'female',
          'other': 'other', 'outro': 'other',
        };
        const normalized = genderMap[String(body.gender).toLowerCase().trim()];
        if (!normalized) {
          errors.push("gender: valor inválido. Aceita: male (masculino, M), female (feminino, F), other (outro)");
        } else {
          body.gender = normalized;
        }
      }

      if (body.bloodType) {
        const validBlood = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
        if (!validBlood.includes(body.bloodType)) {
          errors.push(`bloodType: valor inválido. Aceita: ${validBlood.join(', ')}`);
        }
      }

      if (errors.length > 0) {
        return res.status(400).json({ error: "Erro de validação", validation_errors: errors, fields: PATIENT_FIELDS_DOC });
      }

      if (body.phone) {
        body.phoneDigits = body.phone.replace(/\D/g, '');
      }
      const patient = await storage.createClient({ ...body, clinicId });
      res.status(201).json(patient);
    } catch (error: any) {
      res.status(500).json({ error: "Erro ao criar paciente", details: error?.message });
    }
  });

  app.patch("/api/v1/patients/:id", apiKeyAuth, async (req, res) => {
    try {
      const existing = await storage.getClient(req.params.id);
      if (!existing) return res.status(404).json({ error: "Paciente não encontrado" });
      if (existing.clinicId !== (req as any).clinicId) return res.status(404).json({ error: "Paciente não encontrado" });
      const body = { ...req.body };
      if (body.name && !body.fullName) {
        body.fullName = body.name;
        delete body.name;
      }

      const errors: string[] = [];

      if (body.birthDate) {
        const dateStr = String(body.birthDate).trim();
        const ddmmyyyyDash = dateStr.match(/^(\d{2})-(\d{2})-(\d{4})$/);
        const ddmmyyyySlash = dateStr.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        const yyyymmdd = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (ddmmyyyyDash) {
          body.birthDate = `${ddmmyyyyDash[3]}-${ddmmyyyyDash[2]}-${ddmmyyyyDash[1]}`;
        } else if (ddmmyyyySlash) {
          body.birthDate = `${ddmmyyyySlash[3]}-${ddmmyyyySlash[2]}-${ddmmyyyySlash[1]}`;
        } else if (yyyymmdd) {
          body.birthDate = dateStr;
        } else {
          errors.push("birthDate: formato inválido. Use YYYY-MM-DD, DD-MM-YYYY ou DD/MM/YYYY");
        }
      }

      if (body.gender) {
        const genderMap: Record<string, string> = {
          'male': 'male', 'masculino': 'male', 'm': 'male',
          'female': 'female', 'feminino': 'female', 'f': 'female',
          'other': 'other', 'outro': 'other',
        };
        const normalized = genderMap[String(body.gender).toLowerCase().trim()];
        if (!normalized) {
          errors.push("gender: valor inválido. Aceita: male, female, other (ou masculino, feminino, M, F)");
        } else {
          body.gender = normalized;
        }
      }

      if (errors.length > 0) {
        return res.status(400).json({ error: "Erro de validação", validation_errors: errors });
      }

      if (body.phone) {
        body.phoneDigits = body.phone.replace(/\D/g, '');
      }
      const { clinicId: _, ...updateData } = body;
      const patient = await storage.updateClient(req.params.id, updateData);
      if (!patient) return res.status(404).json({ error: "Paciente não encontrado" });
      res.json(patient);
    } catch (error: any) {
      res.status(500).json({ error: "Erro ao atualizar paciente", details: error?.message });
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

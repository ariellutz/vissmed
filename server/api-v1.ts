import type { Express, Request, Response, NextFunction } from "express";
import { storage } from "./storage";
import crypto from "crypto";

const VALID_PATIENT_FIELDS = new Set([
  'fullName', 'name', 'phone', 'email', 'cpf', 'rg',
  'birthDate', 'gender', 'address', 'addressNumber',
  'city', 'state', 'zipCode', 'bloodType',
  'allergies', 'chronicConditions', 'medications',
  'emergencyContactName', 'emergencyContactPhone',
  'preferredDoctorId', 'convenioId', 'convenioNumber',
  'status', 'tags', 'notes', 'avatar',
]);

function sanitizePatientBody(body: Record<string, any>): Record<string, any> {
  const clean: Record<string, any> = {};
  for (const key of Object.keys(body)) {
    if (VALID_PATIENT_FIELDS.has(key)) {
      clean[key] = body[key];
    }
  }
  return clean;
}

function normalizePatientFields(body: Record<string, any>): { data: Record<string, any>; errors: string[] } {
  const errors: string[] = [];

  if (body.name && !body.fullName) {
    body.fullName = body.name;
    delete body.name;
  }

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
      errors.push("birthDate: formato inválido. Use YYYY-MM-DD, DD-MM-YYYY ou DD/MM/YYYY. Exemplos: 1990-05-15, 15-05-1990, 15/05/1990");
    }
    if (!errors.length && body.birthDate) {
      const [y, m, d] = body.birthDate.split('-').map(Number);
      const testDate = new Date(y, m - 1, d);
      if (testDate.getFullYear() !== y || testDate.getMonth() !== m - 1 || testDate.getDate() !== d) {
        errors.push("birthDate: data inválida. Verifique se dia/mês/ano estão corretos.");
      }
    }
  }

  if (body.gender) {
    const genderMap: Record<string, string> = {
      'male': 'male', 'masculino': 'male', 'm': 'male', 'masc': 'male',
      'female': 'female', 'feminino': 'female', 'f': 'female', 'fem': 'female',
      'other': 'other', 'outro': 'other', 'outros': 'other',
    };
    const normalized = genderMap[String(body.gender).toLowerCase().trim()];
    if (!normalized) {
      errors.push("gender: valor inválido '" + body.gender + "'. Valores aceitos: male, female, other (ou em português: masculino, feminino, outro, M, F)");
    } else {
      body.gender = normalized;
    }
  }

  if (body.bloodType) {
    const validBlood = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
    if (!validBlood.includes(body.bloodType)) {
      errors.push(`bloodType: valor inválido '${body.bloodType}'. Valores aceitos: ${validBlood.join(', ')}`);
    }
  }

  if (body.status) {
    const validStatus = ['active', 'inactive', 'blocked'];
    if (!validStatus.includes(body.status)) {
      errors.push(`status: valor inválido '${body.status}'. Valores aceitos: active, inactive, blocked`);
    }
  }

  if (body.phone) {
    body.phoneDigits = body.phone.replace(/\D/g, '');
  }

  return { data: body, errors };
}

const PATIENT_FIELDS_DOC = {
  "fullName": { type: "string", required: true, description: "Nome completo do paciente. Também aceita o campo 'name' como alias." },
  "phone": { type: "string", required: false, description: "Telefone com DDD. Aceita qualquer formato: (51) 99999-9999, 5551999999999, +55 51 99999-9999" },
  "email": { type: "string", required: false, description: "E-mail do paciente. Ex: paciente@email.com" },
  "cpf": { type: "string", required: false, description: "CPF do paciente. Aceita com ou sem formatação: 123.456.789-00 ou 12345678900" },
  "rg": { type: "string", required: false, description: "RG do paciente (documento de identidade)" },
  "birthDate": { type: "string", required: false, description: "Data de nascimento. Aceita 3 formatos: YYYY-MM-DD (1990-05-15), DD-MM-YYYY (15-05-1990) ou DD/MM/YYYY (15/05/1990). A API converte automaticamente para YYYY-MM-DD." },
  "gender": { type: "string", required: false, description: "Sexo do paciente. Valores aceitos: male, female, other. Também aceita em português: masculino, feminino, outro, M, F. A API normaliza automaticamente para male/female/other." },
  "address": { type: "string", required: false, description: "Endereço (rua, avenida, etc). Ex: Rua das Flores" },
  "addressNumber": { type: "string", required: false, description: "Número do endereço. Ex: 123, S/N" },
  "city": { type: "string", required: false, description: "Cidade. Ex: Porto Alegre" },
  "state": { type: "string", required: false, description: "Estado (sigla com 2 letras). Ex: RS, SP, RJ, MG" },
  "zipCode": { type: "string", required: false, description: "CEP. Ex: 90000-000 ou 90000000" },
  "bloodType": { type: "string", required: false, description: "Tipo sanguíneo. Valores aceitos: A+, A-, B+, B-, AB+, AB-, O+, O-" },
  "allergies": { type: "string[]", required: false, description: "Lista de alergias (array de strings). Ex: [\"Penicilina\", \"Dipirona\", \"Latex\"]" },
  "chronicConditions": { type: "string[]", required: false, description: "Lista de condições crônicas (array de strings). Ex: [\"Hipertensão\", \"Diabetes Tipo 2\", \"Asma\"]" },
  "medications": { type: "string[]", required: false, description: "Lista de medicamentos em uso (array de strings). Ex: [\"Losartana 50mg\", \"Metformina 850mg\"]" },
  "emergencyContactName": { type: "string", required: false, description: "Nome do contato de emergência. Ex: Maria da Silva" },
  "emergencyContactPhone": { type: "string", required: false, description: "Telefone do contato de emergência. Ex: (51) 98888-7777" },
  "convenioId": { type: "string", required: false, description: "ID do convênio do paciente (UUID). Obtenha a lista de convênios via GET /api/v1/convenios" },
  "convenioNumber": { type: "string", required: false, description: "Número da carteirinha do convênio. Ex: 123456789" },
  "status": { type: "string", required: false, description: "Status do paciente. Valores aceitos: active (padrão), inactive, blocked. Se não informado, será 'active'." },
  "tags": { type: "string[]", required: false, description: "Tags para categorizar o paciente (array de strings). Ex: [\"VIP\", \"Gestante\", \"Idoso\"]" },
  "notes": { type: "string", required: false, description: "Observações gerais sobre o paciente. Texto livre." },
};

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
      titulo: "Vissmed API v1 - Documentação Completa",
      versao: "v1",
      autenticacao: {
        descricao: "Todas as requisições devem incluir o header X-API-Key com a chave da clínica.",
        header: "X-API-Key",
        exemplo: "X-API-Key: vk_sua_chave_aqui",
        como_obter: "Acesse o sistema Vissmed → Menu → Integrações → API Keys → Gerar nova chave",
      },
      base_url: "/api/v1",
      content_type: "application/json",

      endpoints: {

        "1_pacientes": {
          "GET /api/v1/patients": {
            descricao: "Listar todos os pacientes da clínica",
            parametros_query: {
              search: { obrigatorio: false, descricao: "Texto para buscar por nome ou telefone. Ex: ?search=João" },
            },
            resposta: "Array de objetos de pacientes",
          },

          "GET /api/v1/patients/:id": {
            descricao: "Buscar um paciente específico pelo ID (UUID)",
            parametros_url: { id: "UUID do paciente. Ex: ae9b86db-98cb-47b6-803c-82d29b89319e" },
            resposta: "Objeto do paciente ou 404 se não encontrado",
          },

          "POST /api/v1/patients": {
            descricao: "Criar um novo paciente",
            campos: PATIENT_FIELDS_DOC,
            exemplo_requisicao: {
              method: "POST",
              url: "/api/v1/patients",
              headers: { "X-API-Key": "vk_sua_chave", "Content-Type": "application/json" },
              body: {
                name: "João da Silva",
                phone: "(51) 99999-9999",
                email: "joao@email.com",
                cpf: "123.456.789-00",
                birthDate: "15-05-1990",
                gender: "masculino",
                city: "Porto Alegre",
                state: "RS",
              },
            },
            notas: [
              "O campo 'name' é aceito como alias de 'fullName' - pode usar qualquer um dos dois",
              "birthDate aceita 3 formatos: YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY - é convertido automaticamente",
              "gender aceita em português (masculino, feminino, outro, M, F) - é normalizado automaticamente para male/female/other",
              "phone aceita qualquer formato - o sistema extrai apenas os dígitos internamente",
              "cpf aceita com ou sem formatação (123.456.789-00 ou 12345678900)",
            ],
          },

          "PATCH /api/v1/patients/:id": {
            descricao: "Atualizar dados de um paciente existente. Envie apenas os campos que deseja alterar.",
            parametros_url: { id: "UUID do paciente" },
            campos: "Mesmos campos do POST /patients, todos opcionais",
            exemplo_requisicao: {
              method: "PATCH",
              url: "/api/v1/patients/ae9b86db-98cb-47b6-803c-82d29b89319e",
              body: { phone: "(51) 98888-7777", city: "Canoas" },
            },
          },

          "GET /api/v1/patients/:id/history": {
            descricao: "Histórico de consultas do paciente (todos os agendamentos passados)",
            parametros_url: { id: "UUID do paciente" },
            resposta: "Array de agendamentos do paciente",
          },

          "GET /api/v1/patients/:id/records": {
            descricao: "Prontuários médicos do paciente",
            parametros_url: { id: "UUID do paciente" },
            resposta: "Array de prontuários (registros médicos)",
          },

          "GET /api/v1/patients/:id/notes": {
            descricao: "Anotações sobre o paciente",
            parametros_url: { id: "UUID do paciente" },
          },

          "POST /api/v1/patients/:id/notes": {
            descricao: "Criar uma anotação sobre o paciente",
            parametros_url: { id: "UUID do paciente" },
            campos: {
              content: { type: "string", obrigatorio: true, descricao: "Texto da anotação" },
              type: { type: "string", obrigatorio: false, descricao: "Tipo da anotação. Valores aceitos: general (geral), clinical (clínica), administrative (administrativa). Padrão: general" },
            },
          },
        },

        "2_agendamentos": {
          "GET /api/v1/appointments": {
            descricao: "Listar agendamentos da clínica",
            parametros_query: {
              date: { obrigatorio: false, descricao: "Filtrar por data específica (YYYY-MM-DD). Ex: ?date=2026-03-15" },
              doctor: { obrigatorio: false, descricao: "Filtrar por nome do médico. Ex: ?doctor=Dr. Carlos" },
              search: { obrigatorio: false, descricao: "Buscar por nome do paciente. Ex: ?search=João" },
              clientId: { obrigatorio: false, descricao: "Filtrar por ID do paciente (UUID). Ex: ?clientId=ae9b86db-..." },
              startDate: { obrigatorio: false, descricao: "Data início do período (YYYY-MM-DD). Use com endDate para consultar um período." },
              endDate: { obrigatorio: false, descricao: "Data fim do período (YYYY-MM-DD). Use com startDate." },
            },
          },

          "GET /api/v1/appointments/:id": {
            descricao: "Buscar um agendamento específico pelo ID",
            parametros_url: { id: "UUID do agendamento" },
          },

          "POST /api/v1/appointments": {
            descricao: "Criar um novo agendamento",
            campos: {
              patientName: { type: "string", obrigatorio: true, descricao: "Nome do paciente. Ex: João da Silva" },
              patientPhone: { type: "string", obrigatorio: false, descricao: "Telefone do paciente. Ex: (51) 99999-9999 ou 5551999999999" },
              date: { type: "string", obrigatorio: true, descricao: "Data da consulta no formato YYYY-MM-DD. Ex: 2026-03-15" },
              time: { type: "string", obrigatorio: true, descricao: "Horário da consulta no formato HH:MM (24h). Ex: 14:30, 09:00" },
              duration: { type: "number", obrigatorio: false, descricao: "Duração da consulta em minutos. Padrão: 30. Valores comuns: 15, 30, 45, 60" },
              doctor: { type: "string", obrigatorio: true, descricao: "Nome completo do médico. Ex: Dr. Carlos Mendes. Deve corresponder a um membro da equipe cadastrado." },
              specialty: { type: "string", obrigatorio: false, descricao: "Especialidade médica. Ex: Cardiologia, Dermatologia, Clínica Geral, Pediatria" },
              type: { type: "string", obrigatorio: false, descricao: "Tipo de atendimento. Valores aceitos: consultation (consulta, padrão), return (retorno), exam (exame), procedure (procedimento)" },
              attendanceType: { type: "string", obrigatorio: false, descricao: "Modalidade. Valores aceitos: presencial (padrão), telemedicina" },
              status: { type: "string", obrigatorio: false, descricao: "Status do agendamento. Valores aceitos: scheduled (agendado, padrão), checkin (check-in feito), in-progress (em atendimento), completed (concluído), cancelled (cancelado), no-show (não compareceu)" },
              notes: { type: "string", obrigatorio: false, descricao: "Observações sobre a consulta. Texto livre." },
              clientId: { type: "string", obrigatorio: false, descricao: "UUID do paciente cadastrado. Obtido via GET /api/v1/patients. Se informado, vincula o agendamento ao cadastro do paciente." },
              paymentType: { type: "string", obrigatorio: false, descricao: "Tipo de pagamento. Valores aceitos: particular (particular), convenio (convênio), courtesy (cortesia)" },
              paymentStatus: { type: "string", obrigatorio: false, descricao: "Status do pagamento. Valores aceitos: pending (pendente, padrão), paid (pago), refunded (estornado)" },
              paymentMethod: { type: "string", obrigatorio: false, descricao: "Método de pagamento. Valores aceitos: dinheiro, pix, credito (cartão de crédito), debito (cartão de débito), pix_online, credito_online, debito_online" },
              paymentAmount: { type: "string", obrigatorio: false, descricao: "Valor do pagamento em reais (como string). Ex: '250.00', '150.50'. Use ponto como separador decimal." },
              convenioId: { type: "string", obrigatorio: false, descricao: "UUID do convênio. Obtido via GET /api/v1/convenios. Necessário quando paymentType é 'convenio'." },
              source: { type: "string", obrigatorio: false, descricao: "Origem do agendamento. Valores aceitos: manual, online, api. Padrão para API: 'api'" },
            },
            exemplo_requisicao: {
              method: "POST",
              url: "/api/v1/appointments",
              headers: { "X-API-Key": "vk_sua_chave", "Content-Type": "application/json" },
              body: {
                patientName: "João da Silva",
                patientPhone: "(51) 99999-9999",
                date: "2026-03-15",
                time: "14:30",
                duration: 30,
                doctor: "Dr. Carlos Mendes",
                specialty: "Clínica Geral",
                type: "consultation",
                attendanceType: "presencial",
                paymentType: "particular",
                paymentAmount: "250.00",
              },
            },
          },

          "PATCH /api/v1/appointments/:id": {
            descricao: "Atualizar um agendamento. Envie apenas os campos que deseja alterar.",
            parametros_url: { id: "UUID do agendamento" },
            campos: "Mesmos campos do POST /appointments, todos opcionais",
            exemplo_requisicao: {
              method: "PATCH",
              url: "/api/v1/appointments/uuid-aqui",
              body: { status: "completed", notes: "Consulta realizada com sucesso" },
            },
          },

          "DELETE /api/v1/appointments/:id": {
            descricao: "Deletar um agendamento permanentemente",
            parametros_url: { id: "UUID do agendamento" },
            resposta: "{ success: true }",
          },
        },

        "3_equipe_medica": {
          "GET /api/v1/team": {
            descricao: "Listar todos os membros da equipe médica",
            parametros_query: {
              activeOnly: { obrigatorio: false, descricao: "Envie 'true' para listar apenas membros ativos. Ex: ?activeOnly=true" },
            },
            resposta: "Array de objetos da equipe (médicos, enfermeiros, etc.)",
          },
          "GET /api/v1/team/:id": { descricao: "Buscar membro por ID", parametros_url: { id: "UUID do membro" } },
          "POST /api/v1/team": { descricao: "Criar membro da equipe" },
          "PATCH /api/v1/team/:id": { descricao: "Atualizar membro", parametros_url: { id: "UUID do membro" } },
          "DELETE /api/v1/team/:id": { descricao: "Remover membro da equipe", parametros_url: { id: "UUID do membro" } },
        },

        "4_convenios": {
          "GET /api/v1/convenios": {
            descricao: "Listar todos os convênios cadastrados",
            parametros_query: {
              activeOnly: { obrigatorio: false, descricao: "Envie 'true' para listar apenas convênios ativos. Ex: ?activeOnly=true" },
            },
            resposta: "Array de convênios com campos: id, name, discountPercentage, isActive, etc.",
          },
          "GET /api/v1/convenios/:id": { descricao: "Buscar convênio por ID", parametros_url: { id: "UUID do convênio" } },
          "POST /api/v1/convenios": { descricao: "Criar um novo convênio" },
          "PATCH /api/v1/convenios/:id": { descricao: "Atualizar convênio", parametros_url: { id: "UUID do convênio" } },
          "DELETE /api/v1/convenios/:id": { descricao: "Deletar convênio", parametros_url: { id: "UUID do convênio" } },
        },

        "5_disponibilidade": {
          "GET /api/v1/availability": {
            descricao: "Consultar horários disponíveis de um médico em uma data específica",
            parametros_query: {
              doctorId: { obrigatorio: true, descricao: "UUID do médico. Obtido via GET /api/v1/team. Ex: ?doctorId=uuid-aqui" },
              date: { obrigatorio: true, descricao: "Data para consultar disponibilidade (YYYY-MM-DD). Ex: ?date=2026-03-15" },
              duration: { obrigatorio: false, descricao: "Duração desejada em minutos. Padrão: 30. Ex: ?duration=60" },
            },
            resposta: "Array de horários disponíveis. Ex: ['08:00', '08:30', '09:00', ...]",
          },
        },

        "6_fila_de_espera": {
          "GET /api/v1/waitlist": { descricao: "Listar a fila de espera da clínica" },
          "POST /api/v1/waitlist": { descricao: "Adicionar paciente à fila de espera" },
          "PATCH /api/v1/waitlist/:id": { descricao: "Atualizar entrada na fila", parametros_url: { id: "UUID da entrada" } },
          "DELETE /api/v1/waitlist/:id": { descricao: "Remover da fila de espera", parametros_url: { id: "UUID da entrada" } },
        },

        "7_dashboard": {
          "GET /api/v1/dashboard": {
            descricao: "Resumo geral do dia da clínica",
            resposta: "Objeto com: totalAppointments (total agendamentos do dia), totalPatients (total pacientes), totalTeam (total equipe), totalWaitlist (total na fila)",
          },
        },

        "8_outros": {
          "GET /api/v1/schedules": { descricao: "Listar escalas de trabalho dos médicos" },
          "GET /api/v1/medications": {
            descricao: "Buscar medicamentos cadastrados",
            parametros_query: { search: { obrigatorio: false, descricao: "Buscar por nome do medicamento. Ex: ?search=losartana" } },
          },
          "GET /api/v1/breaks": {
            descricao: "Listar intervalos/bloqueios dos médicos",
            parametros_query: {
              doctorId: { obrigatorio: false, descricao: "UUID do médico" },
              date: { obrigatorio: false, descricao: "Data (YYYY-MM-DD)" },
            },
          },
          "GET /api/v1/payment-fees": { descricao: "Consultar taxas de pagamento configuradas para a clínica" },
          "GET /api/v1/records/:appointmentId": { descricao: "Buscar prontuário de uma consulta específica", parametros_url: { appointmentId: "UUID do agendamento" } },
        },
      },

      codigos_de_resposta: {
        "200": "OK - Requisição bem-sucedida",
        "201": "Created - Recurso criado com sucesso (POST)",
        "400": "Bad Request - Dados inválidos. Verifique os campos enviados. A resposta inclui detalhes do erro e lista de campos aceitos.",
        "401": "Unauthorized - API Key ausente. Envie o header X-API-Key.",
        "403": "Forbidden - API Key inválida ou inativa.",
        "404": "Not Found - Recurso não encontrado ou não pertence à sua clínica.",
        "500": "Internal Server Error - Erro interno. Tente novamente ou contate o suporte.",
      },

      exemplos_curl: {
        listar_pacientes: "curl -H 'X-API-Key: vk_sua_chave' https://sistema.vissmed.com.br/api/v1/patients",
        criar_paciente: "curl -X POST -H 'X-API-Key: vk_sua_chave' -H 'Content-Type: application/json' -d '{\"name\":\"João da Silva\",\"phone\":\"(51) 99999-9999\",\"email\":\"joao@email.com\",\"birthDate\":\"15-05-1990\",\"gender\":\"masculino\"}' https://sistema.vissmed.com.br/api/v1/patients",
        buscar_paciente: "curl -H 'X-API-Key: vk_sua_chave' https://sistema.vissmed.com.br/api/v1/patients/UUID_AQUI",
        atualizar_paciente: "curl -X PATCH -H 'X-API-Key: vk_sua_chave' -H 'Content-Type: application/json' -d '{\"phone\":\"(51) 98888-7777\"}' https://sistema.vissmed.com.br/api/v1/patients/UUID_AQUI",
        listar_agendamentos_do_dia: "curl -H 'X-API-Key: vk_sua_chave' 'https://sistema.vissmed.com.br/api/v1/appointments?date=2026-03-15'",
        criar_agendamento: "curl -X POST -H 'X-API-Key: vk_sua_chave' -H 'Content-Type: application/json' -d '{\"patientName\":\"João\",\"date\":\"2026-03-15\",\"time\":\"14:30\",\"doctor\":\"Dr. Carlos\"}' https://sistema.vissmed.com.br/api/v1/appointments",
        listar_equipe: "curl -H 'X-API-Key: vk_sua_chave' 'https://sistema.vissmed.com.br/api/v1/team?activeOnly=true'",
        listar_convenios: "curl -H 'X-API-Key: vk_sua_chave' 'https://sistema.vissmed.com.br/api/v1/convenios?activeOnly=true'",
        ver_disponibilidade: "curl -H 'X-API-Key: vk_sua_chave' 'https://sistema.vissmed.com.br/api/v1/availability?doctorId=UUID&date=2026-03-15'",
        ver_documentacao: "curl https://sistema.vissmed.com.br/api/v1/docs",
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
      const body = sanitizePatientBody(req.body);
      const { data, errors } = normalizePatientFields(body);

      if (!data.fullName) {
        return res.status(400).json({ 
          error: "Campo obrigatório ausente: 'fullName' (ou 'name'). Envie o nome completo do paciente.",
          exemplo: { name: "João da Silva", phone: "(51) 99999-9999", birthDate: "15-05-1990", gender: "masculino" },
          campos_aceitos: PATIENT_FIELDS_DOC,
        });
      }

      if (errors.length > 0) {
        return res.status(400).json({ error: "Erro de validação", validation_errors: errors, campos_aceitos: PATIENT_FIELDS_DOC });
      }

      const patient = await storage.createClient({ ...data, clinicId } as any);
      res.status(201).json(patient);
    } catch (error: any) {
      console.error('[API v1] Erro ao criar paciente:', error);
      res.status(500).json({ error: "Erro ao criar paciente", details: error?.message });
    }
  });

  app.patch("/api/v1/patients/:id", apiKeyAuth, async (req, res) => {
    try {
      const existing = await storage.getClient(req.params.id);
      if (!existing) return res.status(404).json({ error: "Paciente não encontrado" });
      if (existing.clinicId !== (req as any).clinicId) return res.status(404).json({ error: "Paciente não encontrado" });
      const body = sanitizePatientBody(req.body);
      const { data, errors } = normalizePatientFields(body);

      if (errors.length > 0) {
        return res.status(400).json({ error: "Erro de validação", validation_errors: errors, campos_aceitos: PATIENT_FIELDS_DOC });
      }

      const { clinicId: _, ...updateData } = data;
      const patient = await storage.updateClient(req.params.id, updateData);
      if (!patient) return res.status(404).json({ error: "Paciente não encontrado" });
      res.json(patient);
    } catch (error: any) {
      console.error('[API v1] Erro ao atualizar paciente:', error);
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

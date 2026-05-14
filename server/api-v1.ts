import type { Express, Request, Response, NextFunction } from "express";
import { storage } from "./storage";
import crypto from "crypto";
import { apiV1Limiter, apiV1WriteLimiter } from "./middleware/rate-limiter";
import { auditSuspiciousAccess } from "./audit";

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
  req.apiKeyClinicId = keyRecord.clinicId;
  req.apiKeyId = keyRecord.id;
  storage.updateApiKeyLastUsed(keyRecord.id).catch(() => {});
  next();
}

function generateDocsHtml(): string {
  const e = (s: string) => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Vissmed API v1 - Documentação</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#0f172a;color:#e2e8f0;line-height:1.6}
.top-bar{background:linear-gradient(135deg,#0d2b26,#134e45);border-bottom:1px solid #4a9f9133;padding:20px 0}
.top-bar .inner{max-width:1100px;margin:0 auto;padding:0 24px;display:flex;align-items:center;gap:16px;flex-wrap:wrap}
.top-bar h1{font-size:24px;color:#fff;font-weight:700}
.top-bar .badge{background:#4a9f91;color:#fff;font-size:11px;font-weight:700;padding:3px 10px;border-radius:20px;text-transform:uppercase;letter-spacing:1px}
.container{max-width:1100px;margin:0 auto;padding:24px}
.auth-box{background:#1e293b;border:1px solid #334155;border-radius:12px;padding:20px 24px;margin-bottom:32px}
.auth-box h2{color:#4a9f91;font-size:16px;margin-bottom:12px;display:flex;align-items:center;gap:8px}
.auth-box code{background:#0f172a;color:#00e5ff;padding:2px 8px;border-radius:6px;font-size:13px;font-family:'Fira Code',monospace}
.auth-box p{font-size:14px;color:#94a3b8;margin-top:6px}
.section{margin-bottom:32px}
.section-title{font-size:18px;font-weight:700;color:#fff;margin-bottom:16px;padding-bottom:8px;border-bottom:2px solid #4a9f9144;display:flex;align-items:center;gap:10px}
.section-title .icon{width:28px;height:28px;background:#4a9f9122;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:14px}
.endpoint{background:#1e293b;border:1px solid #334155;border-radius:12px;margin-bottom:12px;overflow:hidden;transition:border-color .2s}
.endpoint:hover{border-color:#4a9f9166}
.ep-header{padding:14px 20px;cursor:pointer;display:flex;align-items:center;gap:12px;user-select:none}
.ep-header:hover{background:#ffffff06}
.method{font-size:11px;font-weight:700;padding:4px 10px;border-radius:6px;font-family:'Fira Code',monospace;min-width:56px;text-align:center;letter-spacing:.5px}
.method.get{background:#064e3b;color:#34d399}
.method.post{background:#1e3a5f;color:#60a5fa}
.method.patch{background:#4a3728;color:#fbbf24}
.method.delete{background:#4a1e1e;color:#f87171}
.ep-path{font-family:'Fira Code',monospace;font-size:14px;color:#e2e8f0;flex:1}
.ep-desc{font-size:13px;color:#94a3b8}
.ep-toggle{color:#64748b;font-size:18px;transition:transform .2s}
.ep-toggle.open{transform:rotate(180deg)}
.ep-body{display:none;padding:0 20px 20px;border-top:1px solid #334155}
.ep-body.open{display:block}
.sub-title{font-size:12px;font-weight:600;color:#4a9f91;text-transform:uppercase;letter-spacing:1px;margin:16px 0 8px}
table{width:100%;border-collapse:collapse;font-size:13px}
th{text-align:left;padding:8px 12px;background:#0f172a;color:#94a3b8;font-weight:600;font-size:11px;text-transform:uppercase;letter-spacing:.5px}
td{padding:8px 12px;border-top:1px solid #1e293b}
td:first-child{font-family:'Fira Code',monospace;color:#00e5ff;white-space:nowrap;font-size:12px}
.req{color:#f87171;font-size:10px;font-weight:700;background:#4a1e1e;padding:1px 6px;border-radius:4px}
.opt{color:#64748b;font-size:10px}
.curl-box{background:#0f172a;border:1px solid #334155;border-radius:8px;padding:14px 16px;font-family:'Fira Code',monospace;font-size:12px;color:#94a3b8;overflow-x:auto;position:relative;line-height:1.7;white-space:pre-wrap;word-break:break-all}
.curl-box .kw{color:#c084fc}
.curl-box .str{color:#34d399}
.curl-box .flag{color:#60a5fa}
.copy-btn{position:absolute;top:8px;right:8px;background:#334155;border:none;color:#94a3b8;padding:4px 10px;border-radius:6px;cursor:pointer;font-size:11px;transition:all .2s}
.copy-btn:hover{background:#4a9f91;color:#fff}
.note{background:#4a9f9111;border-left:3px solid #4a9f91;padding:10px 14px;border-radius:0 8px 8px 0;font-size:13px;color:#94a3b8;margin-top:12px}
.note strong{color:#4a9f91}
.codes{display:grid;grid-template-columns:80px 1fr;gap:4px 12px;font-size:13px}
.codes .code{font-family:'Fira Code',monospace;font-weight:700;padding:2px 8px;border-radius:4px;text-align:center}
.codes .c2{background:#064e3b;color:#34d399}
.codes .c4{background:#4a3728;color:#fbbf24}
.codes .c5{background:#4a1e1e;color:#f87171}
.nav{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:24px}
.nav a{color:#94a3b8;text-decoration:none;font-size:13px;padding:6px 14px;border-radius:20px;background:#1e293b;border:1px solid #334155;transition:all .2s}
.nav a:hover,.nav a.active{background:#4a9f9122;border-color:#4a9f91;color:#4a9f91}
.footer{text-align:center;padding:32px;color:#475569;font-size:13px;border-top:1px solid #1e293b;margin-top:40px}
@media(max-width:640px){.top-bar .inner{flex-direction:column;align-items:flex-start}.ep-header{flex-wrap:wrap}.ep-desc{width:100%;margin-top:4px}}
</style>
</head>
<body>
<div class="top-bar"><div class="inner">
<h1>Vissmed API</h1>
<span class="badge">v1</span>
<span style="color:#94a3b8;font-size:14px;margin-left:auto">Documentação de Integração</span>
</div></div>
<div class="container">

<div class="auth-box">
<h2>&#128274; Autenticação</h2>
<p>Todas as requisições (exceto esta documentação) devem incluir o header:</p>
<p style="margin-top:10px"><code>X-API-Key: vk_sua_chave_aqui</code></p>
<p style="margin-top:8px"><strong style="color:#e2e8f0">Como obter:</strong> Acesse o sistema Vissmed &rarr; Menu &rarr; Integrações &rarr; API Keys &rarr; Gerar nova chave</p>
<p style="margin-top:4px"><strong style="color:#e2e8f0">Content-Type:</strong> <code>application/json</code></p>
</div>

<div class="nav">
<a href="#pacientes">Pacientes</a>
<a href="#agendamentos">Agendamentos</a>
<a href="#equipe">Equipe Médica</a>
<a href="#especialidades">Especialidades</a>
<a href="#convenios">Convênios</a>
<a href="#disponibilidade">Disponibilidade</a>
<a href="#fila">Fila de Espera</a>
<a href="#dashboard">Dashboard</a>
<a href="#escalas">Escalas</a>
<a href="#medicamentos">Medicamentos</a>
<a href="#intervalos">Intervalos</a>
<a href="#taxas">Taxas</a>
<a href="#prontuarios">Prontuários</a>
<a href="#codigos">Códigos HTTP</a>
</div>

<!-- PACIENTES -->
<div class="section" id="pacientes">
<div class="section-title"><span class="icon">&#128100;</span> Pacientes</div>

${endpointCard('GET', '/api/v1/patients', 'Listar todos os pacientes da clínica', `
<div class="sub-title">Parâmetros Query (opcionais)</div>
<table><tr><th>Parâmetro</th><th>Descrição</th></tr>
<tr><td>search</td><td>Buscar por nome ou telefone. Ex: <code>?search=João</code></td></tr>
</table>
`)}

${endpointCard('GET', '/api/v1/patients/:id', 'Buscar paciente por ID (UUID)', `
<div class="sub-title">Parâmetros URL</div>
<table><tr><th>Parâmetro</th><th>Descrição</th></tr>
<tr><td>id</td><td>UUID do paciente. Ex: <code>ae9b86db-98cb-47b6-803c-82d29b89319e</code></td></tr>
</table>
`)}

${endpointCard('GET', '/api/v1/patients/by-cpf/:cpf', 'Buscar paciente por CPF', `
<div class="sub-title">Parâmetros URL</div>
<table><tr><th>Parâmetro</th><th>Descrição</th></tr>
<tr><td>cpf</td><td>CPF do paciente (com ou sem formatação). Ex: <code>12345678900</code> ou <code>123.456.789-00</code></td></tr>
</table>
<div class="sub-title">Exemplo cURL</div>
<div class="curl-box"><button class="copy-btn" onclick="copyCode(this)">Copiar</button><span class="kw">curl</span> <span class="flag">-H</span> <span class="str">'X-API-Key: vk_sua_chave'</span> \\
  https://sistema.vissmed.com.br/api/v1/patients/by-cpf/12345678900</div>
<div class="note"><strong>Nota:</strong> O CPF deve conter exatamente 11 dígitos. A formatação é removida automaticamente.</div>
`)}

${endpointCard('POST', '/api/v1/patients', 'Criar um novo paciente', `
<div class="sub-title">Campos do Body (JSON)</div>
<table>
<tr><th>Campo</th><th>Tipo</th><th>Obrig.</th><th>Descrição</th></tr>
<tr><td>fullName</td><td>string</td><td><span class="req">SIM</span></td><td>Nome completo. Também aceita <code>name</code> como alias.</td></tr>
<tr><td>phone</td><td>string</td><td><span class="opt">não</span></td><td>Telefone com DDD. Aceita qualquer formato: <code>(51) 99999-9999</code>, <code>5551999999999</code></td></tr>
<tr><td>email</td><td>string</td><td><span class="opt">não</span></td><td>E-mail do paciente</td></tr>
<tr><td>cpf</td><td>string</td><td><span class="opt">não</span></td><td>CPF. Aceita com ou sem formatação: <code>123.456.789-00</code> ou <code>12345678900</code></td></tr>
<tr><td>rg</td><td>string</td><td><span class="opt">não</span></td><td>RG (documento de identidade)</td></tr>
<tr><td>birthDate</td><td>string</td><td><span class="opt">não</span></td><td>Data de nascimento. Aceita: <code>YYYY-MM-DD</code>, <code>DD-MM-YYYY</code>, <code>DD/MM/YYYY</code>. Conversão automática.</td></tr>
<tr><td>gender</td><td>string</td><td><span class="opt">não</span></td><td>Valores: <code>male</code>, <code>female</code>, <code>other</code>. Aceita PT-BR: <code>masculino</code>, <code>feminino</code>, <code>outro</code>, <code>M</code>, <code>F</code></td></tr>
<tr><td>address</td><td>string</td><td><span class="opt">não</span></td><td>Endereço (rua/avenida). Ex: <code>Rua das Flores</code></td></tr>
<tr><td>addressNumber</td><td>string</td><td><span class="opt">não</span></td><td>Número do endereço. Ex: <code>123</code></td></tr>
<tr><td>city</td><td>string</td><td><span class="opt">não</span></td><td>Cidade. Ex: <code>Porto Alegre</code></td></tr>
<tr><td>state</td><td>string</td><td><span class="opt">não</span></td><td>Estado (sigla). Ex: <code>RS</code>, <code>SP</code>, <code>RJ</code></td></tr>
<tr><td>zipCode</td><td>string</td><td><span class="opt">não</span></td><td>CEP. Ex: <code>90000-000</code></td></tr>
<tr><td>bloodType</td><td>string</td><td><span class="opt">não</span></td><td>Tipo sanguíneo: <code>A+</code> <code>A-</code> <code>B+</code> <code>B-</code> <code>AB+</code> <code>AB-</code> <code>O+</code> <code>O-</code></td></tr>
<tr><td>allergies</td><td>string[]</td><td><span class="opt">não</span></td><td>Lista de alergias. Ex: <code>["Penicilina", "Dipirona"]</code></td></tr>
<tr><td>chronicConditions</td><td>string[]</td><td><span class="opt">não</span></td><td>Condições crônicas. Ex: <code>["Hipertensão", "Diabetes"]</code></td></tr>
<tr><td>medications</td><td>string[]</td><td><span class="opt">não</span></td><td>Medicamentos em uso. Ex: <code>["Losartana 50mg"]</code></td></tr>
<tr><td>emergencyContactName</td><td>string</td><td><span class="opt">não</span></td><td>Nome do contato de emergência</td></tr>
<tr><td>emergencyContactPhone</td><td>string</td><td><span class="opt">não</span></td><td>Telefone do contato de emergência</td></tr>
<tr><td>convenioId</td><td>string</td><td><span class="opt">não</span></td><td>UUID do convênio (via <code>GET /api/v1/convenios</code>)</td></tr>
<tr><td>convenioNumber</td><td>string</td><td><span class="opt">não</span></td><td>Número da carteirinha do convênio</td></tr>
<tr><td>status</td><td>string</td><td><span class="opt">não</span></td><td>Status: <code>active</code> (padrão), <code>inactive</code>, <code>blocked</code></td></tr>
<tr><td>tags</td><td>string[]</td><td><span class="opt">não</span></td><td>Tags. Ex: <code>["VIP", "Gestante"]</code></td></tr>
<tr><td>notes</td><td>string</td><td><span class="opt">não</span></td><td>Observações gerais (texto livre)</td></tr>
</table>
<div class="sub-title">Exemplo cURL</div>
<div class="curl-box"><button class="copy-btn" onclick="copyCode(this)">Copiar</button><span class="kw">curl</span> <span class="flag">-X POST</span> \\
  <span class="flag">-H</span> <span class="str">'X-API-Key: vk_sua_chave'</span> \\
  <span class="flag">-H</span> <span class="str">'Content-Type: application/json'</span> \\
  <span class="flag">-d</span> <span class="str">'{"name":"João da Silva","phone":"(51) 99999-9999","email":"joao@email.com","cpf":"123.456.789-00","birthDate":"15-05-1990","gender":"masculino","city":"Porto Alegre","state":"RS"}'</span> \\
  https://sistema.vissmed.com.br/api/v1/patients</div>
<div class="note"><strong>Notas:</strong> O campo <code>name</code> é alias de <code>fullName</code>. Datas e gênero são normalizados automaticamente. Telefone e CPF aceitam qualquer formatação.</div>
`)}

${endpointCard('PATCH', '/api/v1/patients/:id', 'Atualizar paciente (envie apenas campos a alterar)', `
<div class="sub-title">Exemplo cURL</div>
<div class="curl-box"><button class="copy-btn" onclick="copyCode(this)">Copiar</button><span class="kw">curl</span> <span class="flag">-X PATCH</span> \\
  <span class="flag">-H</span> <span class="str">'X-API-Key: vk_sua_chave'</span> \\
  <span class="flag">-H</span> <span class="str">'Content-Type: application/json'</span> \\
  <span class="flag">-d</span> <span class="str">'{"phone":"(51) 98888-7777","city":"Canoas"}'</span> \\
  https://sistema.vissmed.com.br/api/v1/patients/UUID_AQUI</div>
`)}

${endpointCard('GET', '/api/v1/patients/:id/history', 'Histórico de consultas do paciente', '')}
${endpointCard('GET', '/api/v1/patients/:id/records', 'Prontuários médicos do paciente', '')}
${endpointCard('GET', '/api/v1/patients/:id/notes', 'Anotações sobre o paciente', '')}
${endpointCard('POST', '/api/v1/patients/:id/notes', 'Criar anotação sobre o paciente', `
<div class="sub-title">Campos do Body</div>
<table>
<tr><th>Campo</th><th>Tipo</th><th>Obrig.</th><th>Descrição</th></tr>
<tr><td>content</td><td>string</td><td><span class="req">SIM</span></td><td>Texto da anotação</td></tr>
<tr><td>type</td><td>string</td><td><span class="opt">não</span></td><td>Tipo: <code>general</code> (padrão), <code>clinical</code>, <code>administrative</code></td></tr>
</table>
`)}
</div>

<!-- AGENDAMENTOS -->
<div class="section" id="agendamentos">
<div class="section-title"><span class="icon">&#128197;</span> Agendamentos</div>

${endpointCard('GET', '/api/v1/appointments', 'Listar agendamentos da clínica', `
<div class="sub-title">Parâmetros Query (todos opcionais)</div>
<table><tr><th>Parâmetro</th><th>Descrição</th></tr>
<tr><td>date</td><td>Filtrar por data (YYYY-MM-DD). Ex: <code>?date=2026-03-15</code></td></tr>
<tr><td>doctor</td><td>Filtrar por nome do médico. Ex: <code>?doctor=Dr. Carlos</code></td></tr>
<tr><td>search</td><td>Buscar por nome do paciente</td></tr>
<tr><td>clientId</td><td>Filtrar por UUID do paciente</td></tr>
<tr><td>startDate</td><td>Início do período (YYYY-MM-DD). Use com endDate.</td></tr>
<tr><td>endDate</td><td>Fim do período (YYYY-MM-DD). Use com startDate.</td></tr>
</table>
`)}

${endpointCard('GET', '/api/v1/appointments/:id', 'Buscar agendamento por ID', '')}

${endpointCard('POST', '/api/v1/appointments', 'Criar agendamento — paciente pode não ter cadastro prévio', `
<div class="note" style="margin-bottom:12px"><strong>&#127775; Criação automática de cadastro:</strong> Não é necessário que o paciente esteja cadastrado. Informe <code>cpf</code> + <code>patientName</code> e, se o paciente não existir, o cadastro é criado automaticamente. Sem CPF, o agendamento é criado como avulso (sem vínculo a um paciente cadastrado). A resposta inclui <code>"_patientCreated": true</code> quando um novo cadastro foi criado.</div>
<div class="sub-title">Campos do Body (JSON)</div>
<table>
<tr><th>Campo</th><th>Tipo</th><th>Obrig.</th><th>Descrição</th></tr>
<tr><td>patientName</td><td>string</td><td><span class="req">SIM</span></td><td>Nome do paciente. Não precisa ter cadastro prévio.</td></tr>
<tr><td>date</td><td>string</td><td><span class="req">SIM</span></td><td>Data (YYYY-MM-DD). Ex: <code>2026-03-15</code></td></tr>
<tr><td>time</td><td>string</td><td><span class="req">SIM</span></td><td>Horário 24h (HH:MM). Ex: <code>14:30</code></td></tr>
<tr><td>doctor</td><td>string</td><td><span class="req">SIM</span></td><td>Nome do médico cadastrado. Ex: <code>Dr. Carlos Mendes</code></td></tr>
<tr><td>cpf</td><td>string</td><td><span class="opt">não</span></td><td>CPF do paciente (11 dígitos). Se informado, busca o cadastro existente. Se não encontrar, <strong>cria o cadastro automaticamente</strong> usando os dados do body. Ex: <code>123.456.789-00</code></td></tr>
<tr><td>patientPhone</td><td>string</td><td><span class="opt">não</span></td><td>Telefone do paciente. Salvo no cadastro automático quando CPF é informado.</td></tr>
<tr><td>patientEmail</td><td>string</td><td><span class="opt">não</span></td><td>E-mail do paciente. Salvo no cadastro automático quando CPF é informado.</td></tr>
<tr><td>birthDate</td><td>string</td><td><span class="opt">não</span></td><td>Data de nascimento. Aceita: <code>YYYY-MM-DD</code>, <code>DD-MM-YYYY</code>, <code>DD/MM/YYYY</code>. Salvo no cadastro automático.</td></tr>
<tr><td>gender</td><td>string</td><td><span class="opt">não</span></td><td>Sexo: <code>male</code>, <code>female</code>, <code>other</code> (aceita PT: <code>masculino</code>, <code>feminino</code>). Salvo no cadastro automático.</td></tr>
<tr><td>clientId</td><td>string</td><td><span class="opt">não</span></td><td>UUID do paciente já cadastrado (via <code>GET /api/v1/patients</code>). Alternativa ao <code>cpf</code></td></tr>
<tr><td>duration</td><td>number</td><td><span class="opt">não</span></td><td>Duração em minutos. Padrão: <code>30</code>. Valores: 15, 30, 45, 60</td></tr>
<tr><td>specialty</td><td>string</td><td><span class="opt">não</span></td><td>Especialidade. Ex: <code>Cardiologia</code>, <code>Clínica Geral</code></td></tr>
<tr><td>type</td><td>string</td><td><span class="opt">não</span></td><td><code>consultation</code> (padrão), <code>return</code>, <code>exam</code>, <code>procedure</code></td></tr>
<tr><td>attendanceType</td><td>string</td><td><span class="opt">não</span></td><td><code>presencial</code> (padrão) ou <code>telemedicina</code></td></tr>
<tr><td>status</td><td>string</td><td><span class="opt">não</span></td><td><code>scheduled</code> (padrão), <code>checkin</code>, <code>in-progress</code>, <code>completed</code>, <code>cancelled</code>, <code>no-show</code></td></tr>
<tr><td>paymentType</td><td>string</td><td><span class="opt">não</span></td><td><code>particular</code>, <code>convenio</code>, <code>courtesy</code></td></tr>
<tr><td>paymentStatus</td><td>string</td><td><span class="opt">não</span></td><td><code>pending</code> (padrão), <code>paid</code>, <code>refunded</code></td></tr>
<tr><td>paymentMethod</td><td>string</td><td><span class="opt">não</span></td><td><code>dinheiro</code>, <code>pix</code>, <code>credito</code>, <code>debito</code>, <code>pix_online</code>, <code>credito_online</code></td></tr>
<tr><td>paymentAmount</td><td>string</td><td><span class="opt">não</span></td><td>Valor em reais. Ex: <code>250.00</code> (use ponto decimal)</td></tr>
<tr><td>convenioId</td><td>string</td><td><span class="opt">não</span></td><td>UUID do convênio (quando paymentType = convenio)</td></tr>
<tr><td>notes</td><td>string</td><td><span class="opt">não</span></td><td>Observações (texto livre)</td></tr>
</table>
<div class="sub-title">Exemplo 1: Paciente sem cadastro (agendamento avulso)</div>
<div class="curl-box"><button class="copy-btn" onclick="copyCode(this)">Copiar</button><span class="kw">curl</span> <span class="flag">-X POST</span> \\
  <span class="flag">-H</span> <span class="str">'X-API-Key: vk_sua_chave'</span> \\
  <span class="flag">-H</span> <span class="str">'Content-Type: application/json'</span> \\
  <span class="flag">-d</span> <span class="str">'{"patientName":"João da Silva","patientPhone":"(51) 99999-9999","date":"2026-03-15","time":"14:30","doctor":"Dr. Carlos Mendes","specialty":"Clínica Geral"}'</span> \\
  https://sistema.vissmed.com.br/api/v1/appointments</div>
<div class="sub-title" style="margin-top:12px">Exemplo 2: Com CPF — cria o cadastro automaticamente se não existir</div>
<div class="curl-box"><button class="copy-btn" onclick="copyCode(this)">Copiar</button><span class="kw">curl</span> <span class="flag">-X POST</span> \\
  <span class="flag">-H</span> <span class="str">'X-API-Key: vk_sua_chave'</span> \\
  <span class="flag">-H</span> <span class="str">'Content-Type: application/json'</span> \\
  <span class="flag">-d</span> <span class="str">'{"patientName":"João da Silva","cpf":"123.456.789-00","patientPhone":"(51) 99999-9999","birthDate":"15-05-1990","gender":"masculino","date":"2026-03-15","time":"14:30","doctor":"Dr. Carlos Mendes"}'</span> \\
  https://sistema.vissmed.com.br/api/v1/appointments</div>
`)}

${endpointCard('PATCH', '/api/v1/appointments/:id', 'Atualizar agendamento (envie apenas campos a alterar)', `
<div class="sub-title">Exemplo cURL</div>
<div class="curl-box"><button class="copy-btn" onclick="copyCode(this)">Copiar</button><span class="kw">curl</span> <span class="flag">-X PATCH</span> \\
  <span class="flag">-H</span> <span class="str">'X-API-Key: vk_sua_chave'</span> \\
  <span class="flag">-H</span> <span class="str">'Content-Type: application/json'</span> \\
  <span class="flag">-d</span> <span class="str">'{"status":"completed","notes":"Consulta realizada"}'</span> \\
  https://sistema.vissmed.com.br/api/v1/appointments/UUID_AQUI</div>
`)}

${endpointCard('DELETE', '/api/v1/appointments/:id', 'Deletar agendamento permanentemente', '')}

${endpointCard('GET', '/api/v1/appointments/by-cpf/:cpf', 'Buscar agendamentos por CPF do paciente', `
<div class="sub-title">Parâmetros URL</div>
<table><tr><th>Parâmetro</th><th>Descrição</th></tr>
<tr><td>cpf</td><td>CPF do paciente (11 dígitos). Ex: <code>12345678900</code></td></tr>
</table>
<div class="sub-title">Parâmetros Query (opcionais)</div>
<table><tr><th>Parâmetro</th><th>Descrição</th></tr>
<tr><td>date</td><td>Filtrar por data (YYYY-MM-DD)</td></tr>
<tr><td>startDate</td><td>Início do período (YYYY-MM-DD)</td></tr>
<tr><td>endDate</td><td>Fim do período (YYYY-MM-DD)</td></tr>
<tr><td>status</td><td>Filtrar por status: <code>scheduled</code>, <code>completed</code>, etc.</td></tr>
</table>
<div class="sub-title">Resposta</div>
<div class="curl-box">{ "patient": { "id": "uuid", "name": "João da Silva", "cpf": "12345678900" }, "appointments": [...] }</div>
`)}

${endpointCard('PATCH', '/api/v1/appointments/by-cpf/:cpf/:appointmentId', 'Atualizar agendamento usando CPF do paciente', `
<div class="sub-title">Parâmetros URL</div>
<table><tr><th>Parâmetro</th><th>Descrição</th></tr>
<tr><td>cpf</td><td>CPF do paciente (11 dígitos)</td></tr>
<tr><td>appointmentId</td><td>UUID do agendamento</td></tr>
</table>
<div class="note"><strong>Nota:</strong> O agendamento deve pertencer ao paciente com o CPF informado.</div>
`)}

${endpointCard('POST', '/api/v1/appointments/by-cpf/:cpf/cancel/:appointmentId', 'Cancelar agendamento usando CPF do paciente', `
<div class="sub-title">Parâmetros URL</div>
<table><tr><th>Parâmetro</th><th>Descrição</th></tr>
<tr><td>cpf</td><td>CPF do paciente (11 dígitos)</td></tr>
<tr><td>appointmentId</td><td>UUID do agendamento</td></tr>
</table>
<div class="sub-title">Campos do Body (opcionais)</div>
<table>
<tr><th>Campo</th><th>Tipo</th><th>Descrição</th></tr>
<tr><td>reason</td><td>string</td><td>Motivo do cancelamento. Padrão: "Cancelado via API"</td></tr>
</table>
<div class="sub-title">Exemplo cURL</div>
<div class="curl-box"><button class="copy-btn" onclick="copyCode(this)">Copiar</button><span class="kw">curl</span> <span class="flag">-X POST</span> \\
  <span class="flag">-H</span> <span class="str">'X-API-Key: vk_sua_chave'</span> \\
  <span class="flag">-H</span> <span class="str">'Content-Type: application/json'</span> \\
  <span class="flag">-d</span> <span class="str">'{"reason":"Paciente remarcou"}'</span> \\
  https://sistema.vissmed.com.br/api/v1/appointments/by-cpf/12345678900/cancel/UUID_AQUI</div>
`)}
</div>

<!-- EQUIPE -->
<div class="section" id="equipe">
<div class="section-title"><span class="icon">&#129657;</span> Equipe Médica</div>
${endpointCard('GET', '/api/v1/team', 'Listar equipe médica', `
<div class="sub-title">Parâmetros Query</div>
<table><tr><th>Parâmetro</th><th>Descrição</th></tr>
<tr><td>activeOnly</td><td><code>true</code> para listar apenas membros ativos</td></tr>
</table>
`)}
${endpointCard('GET', '/api/v1/team/:id', 'Buscar membro por ID', '')}
${endpointCard('POST', '/api/v1/team', 'Criar membro da equipe', '')}
${endpointCard('PATCH', '/api/v1/team/:id', 'Atualizar membro', '')}
${endpointCard('DELETE', '/api/v1/team/:id', 'Remover membro', '')}
</div>

<!-- ESPECIALIDADES -->
<div class="section" id="especialidades">
<div class="section-title"><span class="icon">&#127973;</span> Especialidades</div>
${endpointCard('GET', '/api/v1/specialties', 'Listar todas as especialidades disponíveis na clínica', `
<div class="sub-title">Resposta</div>
<div class="curl-box">["Cardiologia", "Clínica Geral", "Dermatologia", "Ortopedia", ...]</div>
<div class="sub-title">Exemplo cURL</div>
<div class="curl-box"><button class="copy-btn" onclick="copyCode(this)">Copiar</button><span class="kw">curl</span> <span class="flag">-H</span> <span class="str">'X-API-Key: vk_sua_chave'</span> \\
  https://sistema.vissmed.com.br/api/v1/specialties</div>
<div class="note"><strong>Nota:</strong> Retorna um array com os nomes das especialidades dos médicos ativos da clínica, em ordem alfabética.</div>
`)}

${endpointCard('GET', '/api/v1/doctors/by-specialty/:specialty', 'Buscar médicos por especialidade', `
<div class="sub-title">Parâmetros URL</div>
<table><tr><th>Parâmetro</th><th>Descrição</th></tr>
<tr><td>specialty</td><td>Nome da especialidade (URL encoded). Ex: <code>Cardiologia</code>, <code>Cl%C3%ADnica%20Geral</code></td></tr>
</table>
<div class="sub-title">Resposta</div>
<div class="curl-box">[
  { "id": "uuid", "name": "Dr. Carlos Mendes", "specialties": ["Cardiologia"], "crm": "12345/RS", "avatar": null, "isActive": true },
  ...
]</div>
<div class="sub-title">Exemplo cURL</div>
<div class="curl-box"><button class="copy-btn" onclick="copyCode(this)">Copiar</button><span class="kw">curl</span> <span class="flag">-H</span> <span class="str">'X-API-Key: vk_sua_chave'</span> \\
  https://sistema.vissmed.com.br/api/v1/doctors/by-specialty/Cardiologia</div>
`)}
</div>

<!-- CONVENIOS -->
<div class="section" id="convenios">
<div class="section-title"><span class="icon">&#128196;</span> Convênios</div>
${endpointCard('GET', '/api/v1/convenios', 'Listar convênios cadastrados', `
<div class="sub-title">Parâmetros Query</div>
<table><tr><th>Parâmetro</th><th>Descrição</th></tr>
<tr><td>activeOnly</td><td><code>true</code> para listar apenas convênios ativos</td></tr>
</table>
`)}
${endpointCard('GET', '/api/v1/convenios/:id', 'Buscar convênio por ID', '')}
${endpointCard('POST', '/api/v1/convenios', 'Criar convênio', '')}
${endpointCard('PATCH', '/api/v1/convenios/:id', 'Atualizar convênio', '')}
${endpointCard('DELETE', '/api/v1/convenios/:id', 'Deletar convênio', '')}
</div>

<!-- DISPONIBILIDADE -->
<div class="section" id="disponibilidade">
<div class="section-title"><span class="icon">&#128336;</span> Disponibilidade</div>
${endpointCard('GET', '/api/v1/availability', 'Consultar horários disponíveis de um médico', `
<div class="sub-title">Parâmetros Query</div>
<table><tr><th>Parâmetro</th><th>Obrig.</th><th>Descrição</th></tr>
<tr><td>doctorId</td><td><span class="req">SIM</span></td><td>UUID do médico (via <code>GET /api/v1/team</code>)</td></tr>
<tr><td>date</td><td><span class="req">SIM</span></td><td>Data (YYYY-MM-DD). Ex: <code>2026-03-15</code></td></tr>
<tr><td>duration</td><td><span class="opt">não</span></td><td>Duração em minutos. Padrão: 30</td></tr>
</table>
<div class="sub-title">Resposta</div>
<div class="curl-box">["08:00", "08:30", "09:00", "09:30", "10:00", ...]</div>
`)}
</div>

<!-- FILA DE ESPERA -->
<div class="section" id="fila">
<div class="section-title"><span class="icon">&#128203;</span> Fila de Espera</div>
${endpointCard('GET', '/api/v1/waitlist', 'Listar fila de espera', '')}
${endpointCard('POST', '/api/v1/waitlist', 'Adicionar à fila de espera', '')}
${endpointCard('PATCH', '/api/v1/waitlist/:id', 'Atualizar entrada na fila', '')}
${endpointCard('DELETE', '/api/v1/waitlist/:id', 'Remover da fila', '')}
</div>

<!-- DASHBOARD -->
<div class="section" id="dashboard">
<div class="section-title"><span class="icon">&#128202;</span> Dashboard</div>
${endpointCard('GET', '/api/v1/dashboard', 'Resumo geral do dia da clínica', `
<div class="sub-title">Resposta</div>
<div class="curl-box">{
  "totalAppointments": 12,
  "totalPatients": 458,
  "totalTeam": 8,
  "totalWaitlist": 3
}</div>
`)}
</div>

<!-- ESCALAS -->
<div class="section" id="escalas">
<div class="section-title"><span class="icon">&#128197;</span> Escalas de Trabalho</div>
${endpointCard('GET', '/api/v1/schedules', 'Listar escalas de trabalho dos médicos', '')}
${endpointCard('POST', '/api/v1/schedules', 'Criar nova escala de trabalho', '')}
${endpointCard('PATCH', '/api/v1/schedules/:id', 'Atualizar escala de trabalho', '')}
${endpointCard('DELETE', '/api/v1/schedules/:id', 'Deletar escala de trabalho', '')}
</div>

<!-- MEDICAMENTOS -->
<div class="section" id="medicamentos">
<div class="section-title"><span class="icon">&#128138;</span> Medicamentos</div>
${endpointCard('GET', '/api/v1/medications', 'Buscar medicamentos cadastrados', `
<div class="sub-title">Parâmetros Query</div>
<table><tr><th>Parâmetro</th><th>Descrição</th></tr>
<tr><td>search</td><td>Buscar por nome. Ex: <code>?search=losartana</code></td></tr>
</table>
`)}
${endpointCard('POST', '/api/v1/medications', 'Cadastrar novo medicamento', '')}
</div>

<!-- INTERVALOS -->
<div class="section" id="intervalos">
<div class="section-title"><span class="icon">&#9202;</span> Intervalos / Bloqueios</div>
${endpointCard('GET', '/api/v1/breaks', 'Listar intervalos/bloqueios dos médicos', `
<div class="sub-title">Parâmetros Query</div>
<table><tr><th>Parâmetro</th><th>Descrição</th></tr>
<tr><td>doctorId</td><td>UUID do médico</td></tr>
<tr><td>date</td><td>Data (YYYY-MM-DD)</td></tr>
</table>
`)}
${endpointCard('POST', '/api/v1/breaks', 'Criar intervalo/bloqueio de horário', '')}
${endpointCard('DELETE', '/api/v1/breaks/:id', 'Deletar intervalo/bloqueio', '')}
</div>

<!-- TAXAS -->
<div class="section" id="taxas">
<div class="section-title"><span class="icon">&#128176;</span> Taxas de Pagamento</div>
${endpointCard('GET', '/api/v1/payment-fees', 'Consultar taxas de pagamento da clínica', '')}
${endpointCard('PUT', '/api/v1/payment-fees', 'Atualizar taxas de pagamento da clínica', '')}
</div>

<!-- PRONTUARIOS -->
<div class="section" id="prontuarios">
<div class="section-title"><span class="icon">&#128203;</span> Prontuários</div>
${endpointCard('GET', '/api/v1/records/:appointmentId', 'Buscar prontuário de uma consulta específica', '')}
${endpointCard('POST', '/api/v1/records', 'Criar prontuário de atendimento', '')}
${endpointCard('PATCH', '/api/v1/records/:id', 'Atualizar prontuário de atendimento', '')}
</div>

<!-- CODIGOS HTTP -->
<div class="section" id="codigos">
<div class="section-title"><span class="icon">&#128220;</span> Códigos de Resposta HTTP</div>
<div style="background:#1e293b;border:1px solid #334155;border-radius:12px;padding:20px 24px">
<div class="codes">
<span class="code c2">200</span><span>OK - Requisição bem-sucedida</span>
<span class="code c2">201</span><span>Created - Recurso criado com sucesso (POST)</span>
<span class="code c4">400</span><span>Bad Request - Dados inválidos. A resposta inclui detalhes do erro e campos aceitos.</span>
<span class="code c4">401</span><span>Unauthorized - API Key ausente. Envie o header X-API-Key.</span>
<span class="code c4">403</span><span>Forbidden - API Key inválida ou inativa.</span>
<span class="code c4">404</span><span>Not Found - Recurso não encontrado ou não pertence à sua clínica.</span>
<span class="code c5">500</span><span>Internal Server Error - Erro interno. Tente novamente ou contate o suporte.</span>
</div>
</div>
</div>

<div class="footer">Vissmed API v1 &mdash; Documentação gerada automaticamente</div>
</div>

<script>
document.querySelectorAll('.ep-header').forEach(h=>{
  h.addEventListener('click',()=>{
    const body=h.nextElementSibling;
    const toggle=h.querySelector('.ep-toggle');
    if(body&&body.classList.contains('ep-body')){
      body.classList.toggle('open');
      if(toggle)toggle.classList.toggle('open');
    }
  });
});
function copyCode(btn){
  const box=btn.parentElement;
  const text=box.innerText.replace('Copiar','').trim();
  navigator.clipboard.writeText(text).then(()=>{btn.textContent='Copiado!';setTimeout(()=>btn.textContent='Copiar',1500)});
}
</script>
</body></html>`;
}

function endpointCard(method: string, path: string, desc: string, details: string): string {
  const m = method.toLowerCase();
  const hasDetails = details.trim().length > 0;
  return `<div class="endpoint">
<div class="ep-header">
<span class="method ${m}">${method}</span>
<span class="ep-path">${path}</span>
<span class="ep-desc">${desc}</span>
${hasDetails ? '<span class="ep-toggle">&#9660;</span>' : ''}
</div>
${hasDetails ? `<div class="ep-body">${details}</div>` : ''}
</div>`;
}

export function registerApiV1Routes(app: Express) {

  app.use("/api/v1", apiV1Limiter);
  app.use("/api/v1", (req, _res, next) => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
      return apiV1WriteLimiter(req, _res, next);
    }
    next();
  });

  // ===== API DOCUMENTATION =====
  app.get("/api/v1/docs", (req, res) => {
    const accept = req.headers.accept || '';
    if (accept.includes('text/html') && !accept.includes('application/json')) {
      return res.send(generateDocsHtml());
    }
    res.json({ message: "Acesse /api/v1/docs no navegador para ver a documentação visual, ou use ?format=json", url: "https://sistema.vissmed.com.br/api/v1/docs" });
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
    await storage.deleteApiKey(req.params.id, clinicId);
    res.json({ success: true });
  });

  // ===== PUBLIC API ENDPOINTS (authenticated via API key) =====

  // -- APPOINTMENTS --
  app.get("/api/v1/appointments", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
      const { date, doctor, search, clientId, cpf, startDate, endDate } = req.query;

      if (cpf) {
        const cpfStr = String(cpf).replace(/\D/g, '');
        if (cpfStr.length !== 11) {
          return res.status(400).json({ error: "CPF inválido. Informe 11 dígitos. Ex: 12345678900 ou 123.456.789-00" });
        }
        const patient = await storage.getClientByCpf(cpfStr, clinicId!);
        if (!patient) {
          return res.json([]);
        }
        const appointments = await storage.getAppointments(
          clinicId, date as string, doctor as string, undefined, patient.id, startDate as string, endDate as string
        );
        return res.json(appointments);
      }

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

  app.get("/api/v1/appointments/by-cpf/:cpf", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
      const cpfStr = req.params.cpf.replace(/\D/g, '');
      if (cpfStr.length !== 11) {
        return res.status(400).json({ error: "CPF inválido. Informe 11 dígitos. Ex: 12345678900" });
      }
      const patient = await storage.getClientByCpf(cpfStr, clinicId!);
      if (!patient) {
        return res.status(404).json({ error: "Paciente não encontrado com este CPF" });
      }
      const { date, startDate, endDate, status } = req.query;
      const appointments = await storage.getAppointments(
        clinicId, date as string, undefined, undefined, patient.id, startDate as string, endDate as string
      );
      const filtered = status
        ? appointments.filter(a => a.status === status)
        : appointments;
      res.json({ patient: { id: patient.id, name: patient.fullName, cpf: patient.cpf }, appointments: filtered });
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar agendamentos por CPF" });
    }
  });

  app.patch("/api/v1/appointments/by-cpf/:cpf/:appointmentId", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
      const cpfStr = req.params.cpf.replace(/\D/g, '');
      if (cpfStr.length !== 11) {
        return res.status(400).json({ error: "CPF inválido. Informe 11 dígitos. Ex: 12345678900" });
      }
      const patient = await storage.getClientByCpf(cpfStr, clinicId!);
      if (!patient) {
        return res.status(404).json({ error: "Paciente não encontrado com este CPF" });
      }
      const existing = await storage.getAppointment(req.params.appointmentId);
      if (!existing) return res.status(404).json({ error: "Agendamento não encontrado" });
      if (existing.clinicId !== clinicId) return res.status(404).json({ error: "Agendamento não encontrado" });
      if (existing.clientId !== patient.id) {
        return res.status(403).json({ error: "Este agendamento não pertence ao paciente com o CPF informado" });
      }
      const { clinicId: _, cpf: __, ...updateData } = req.body;
      if (updateData.convenioId) {
        const cv = await storage.getConvenio(updateData.convenioId, clinicId);
        if (!cv) {
          auditSuspiciousAccess(req, "convenios", updateData.convenioId, "OWNERSHIP_FAILED");
          return res.status(404).json({ error: "convenioId não pertence a esta clínica" });
        }
      }
      const appointment = await storage.updateAppointment(req.params.appointmentId, updateData);
      if (!appointment) return res.status(404).json({ error: "Agendamento não encontrado" });
      res.json(appointment);
    } catch (error) {
      res.status(500).json({ error: "Erro ao atualizar agendamento" });
    }
  });

  app.post("/api/v1/appointments/by-cpf/:cpf/cancel/:appointmentId", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
      const cpfStr = req.params.cpf.replace(/\D/g, '');
      if (cpfStr.length !== 11) {
        return res.status(400).json({ error: "CPF inválido. Informe 11 dígitos. Ex: 12345678900" });
      }
      const patient = await storage.getClientByCpf(cpfStr, clinicId!);
      if (!patient) {
        return res.status(404).json({ error: "Paciente não encontrado com este CPF" });
      }
      const existing = await storage.getAppointment(req.params.appointmentId);
      if (!existing) return res.status(404).json({ error: "Agendamento não encontrado" });
      if (existing.clinicId !== clinicId) return res.status(404).json({ error: "Agendamento não encontrado" });
      if (existing.clientId !== patient.id) {
        return res.status(403).json({ error: "Este agendamento não pertence ao paciente com o CPF informado" });
      }
      if (existing.status === 'cancelled') {
        return res.status(400).json({ error: "Este agendamento já está cancelado" });
      }
      const reason = req.body?.reason || "Cancelado via API";
      const appointment = await storage.updateAppointment(req.params.appointmentId, {
        status: "cancelled",
        notes: existing.notes ? `${existing.notes}\n[Cancelamento API] ${reason}` : `[Cancelamento API] ${reason}`
      });
      if (!appointment) return res.status(404).json({ error: "Agendamento não encontrado" });
      res.json({ success: true, appointment });
    } catch (error) {
      res.status(500).json({ error: "Erro ao cancelar agendamento" });
    }
  });

  app.get("/api/v1/appointments/:id", apiKeyAuth, async (req, res) => {
    try {
      const appointment = await storage.getAppointment(req.params.id);
      if (!appointment) return res.status(404).json({ error: "Agendamento não encontrado" });
      if (appointment.clinicId !== req.apiKeyClinicId) return res.status(404).json({ error: "Agendamento não encontrado" });
      res.json(appointment);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar agendamento" });
    }
  });

  app.post("/api/v1/appointments", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
      const body = { ...req.body };

      let patientCreated = false;

      if (body.cpf && !body.clientId) {
        const cpfStr = String(body.cpf).replace(/\D/g, '');
        if (cpfStr.length !== 11) {
          return res.status(400).json({ error: "CPF inválido. Informe 11 dígitos. Ex: 12345678900 ou 123.456.789-00" });
        }
        let patient = await storage.getClientByCpf(cpfStr, clinicId!);
        if (!patient) {
          // Auto-create patient from appointment data
          const patientName = body.patientName || body.name;
          if (!patientName) {
            return res.status(400).json({ error: "Para criar automaticamente o cadastro do paciente, informe também 'patientName' junto com o CPF." });
          }
          const { data: normalizedData, errors: normErrors } = normalizePatientFields({
            fullName: patientName,
            cpf: cpfStr,
            phone: body.patientPhone || body.phone,
            email: body.patientEmail || body.email,
            birthDate: body.birthDate,
            gender: body.gender,
          });
          if (normErrors.length > 0) {
            return res.status(400).json({ error: "Erro ao criar cadastro automático do paciente", validation_errors: normErrors });
          }
          patient = await storage.createClient({ ...normalizedData, clinicId } as any);
          patientCreated = true;
        }
        body.clientId = patient.id;
        if (!body.patientName) body.patientName = patient.fullName;
        if (!body.patientPhone) body.patientPhone = patient.phone;
        delete body.cpf;
      }

      if (body.clientId) {
        const client = await storage.getClient(body.clientId, clinicId);
        if (!client) {
          return res.status(403).json({ error: "clientId não pertence a esta clínica" });
        }
        if (!body.patientName) body.patientName = client.fullName;
        if (!body.patientPhone) body.patientPhone = client.phone;
      }

      if (body.convenioId) {
        const cv = await storage.getConvenio(body.convenioId, clinicId);
        if (!cv) {
          auditSuspiciousAccess(req, "convenios", body.convenioId, "OWNERSHIP_FAILED");
          return res.status(404).json({ error: "convenioId não pertence a esta clínica" });
        }
      }

      const missing: string[] = [];
      if (!body.patientName) missing.push("patientName");
      if (!body.date) missing.push("date");
      if (!body.time) missing.push("time");
      if (!body.doctor) missing.push("doctor");
      if (missing.length > 0) {
        return res.status(400).json({
          error: `Campos obrigatórios ausentes: ${missing.join(", ")}`,
          fields: {
            "patientName": { type: "string", required: true, description: "Nome do paciente. Não é necessário ter cadastro prévio." },
            "cpf": { type: "string", required: false, description: "CPF do paciente (11 dígitos). Se fornecido, busca o cadastro existente. Se não encontrar, cria automaticamente o paciente com os dados informados. Ex: 123.456.789-00 ou 12345678900" },
            "patientPhone": { type: "string", required: false, description: "Telefone do paciente. Ex: (51) 99999-9999." },
            "patientEmail": { type: "string", required: false, description: "E-mail do paciente. Usado no cadastro automático quando CPF é informado." },
            "birthDate": { type: "string", required: false, description: "Data de nascimento. Aceita: YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY. Usado no cadastro automático." },
            "gender": { type: "string", required: false, description: "Sexo: male, female, other (ou em PT: masculino, feminino, outro). Usado no cadastro automático." },
            "date": { type: "string", required: true, description: "Data da consulta (YYYY-MM-DD). Ex: 2026-03-15" },
            "time": { type: "string", required: true, description: "Horário da consulta (HH:MM). Ex: 14:30" },
            "duration": { type: "number", required: false, description: "Duração em minutos (padrão: 30). Ex: 30, 45, 60" },
            "doctor": { type: "string", required: true, description: "Nome do médico. Ex: Dr. Carlos Mendes" },
            "specialty": { type: "string", required: false, description: "Especialidade. Ex: Cardiologia, Clínica Geral" },
            "type": { type: "string", required: false, description: "Tipo: consultation (padrão), return, exam, procedure" },
            "attendanceType": { type: "string", required: false, description: "Tipo de atendimento: presencial (padrão) ou telemedicina" },
            "status": { type: "string", required: false, description: "Status: scheduled (padrão), checkin, in-progress, completed, cancelled, no-show" },
            "notes": { type: "string", required: false, description: "Observações sobre a consulta" },
            "clientId": { type: "string", required: false, description: "ID do paciente cadastrado (obtido via GET /api/v1/patients). Alternativa ao 'cpf'" },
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
      res.status(201).json({ ...appointment, _patientCreated: patientCreated });
    } catch (error: any) {
      res.status(500).json({ error: "Erro ao criar agendamento", details: error?.message });
    }
  });

  app.patch("/api/v1/appointments/:id", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
      const existing = await storage.getAppointment(req.params.id);
      if (!existing) return res.status(404).json({ error: "Agendamento não encontrado" });
      if (existing.clinicId !== clinicId) return res.status(404).json({ error: "Agendamento não encontrado" });
      const { clinicId: _, ...updateData } = req.body;
      if (updateData.convenioId) {
        const cv = await storage.getConvenio(updateData.convenioId, clinicId);
        if (!cv) {
          auditSuspiciousAccess(req, "convenios", updateData.convenioId, "OWNERSHIP_FAILED");
          return res.status(404).json({ error: "convenioId não pertence a esta clínica" });
        }
      }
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
      if (existing.clinicId !== req.apiKeyClinicId) return res.status(404).json({ error: "Agendamento não encontrado" });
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
      const clinicId = req.apiKeyClinicId;
      const { search } = req.query;
      const patients = search
        ? await storage.searchClients(clinicId, search as string)
        : await storage.getClients(clinicId);
      res.json(patients);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar pacientes" });
    }
  });

  app.get("/api/v1/patients/by-cpf/:cpf", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
      const cpfStr = req.params.cpf.replace(/\D/g, '');
      if (cpfStr.length !== 11) {
        return res.status(400).json({ error: "CPF inválido. Informe 11 dígitos. Ex: 12345678900" });
      }
      const patient = await storage.getClientByCpf(cpfStr, clinicId!);
      if (!patient) {
        return res.status(404).json({ error: "Paciente não encontrado com este CPF" });
      }
      res.json(patient);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar paciente por CPF" });
    }
  });

  app.get("/api/v1/patients/:id", apiKeyAuth, async (req, res) => {
    try {
      const patient = await storage.getClient(req.params.id);
      if (!patient) return res.status(404).json({ error: "Paciente não encontrado" });
      if (patient.clinicId !== req.apiKeyClinicId) return res.status(404).json({ error: "Paciente não encontrado" });
      res.json(patient);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar paciente" });
    }
  });

  app.post("/api/v1/patients", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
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

      if ((data as any).convenioId) {
        const cv = await storage.getConvenio((data as any).convenioId, clinicId);
        if (!cv) {
          auditSuspiciousAccess(req, "convenios", (data as any).convenioId, "OWNERSHIP_FAILED");
          return res.status(404).json({ error: "convenioId não pertence a esta clínica" });
        }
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
      const clinicId = req.apiKeyClinicId;
      const existing = await storage.getClient(req.params.id);
      if (!existing) return res.status(404).json({ error: "Paciente não encontrado" });
      if (existing.clinicId !== clinicId) return res.status(404).json({ error: "Paciente não encontrado" });
      const body = sanitizePatientBody(req.body);
      const { data, errors } = normalizePatientFields(body);

      if (errors.length > 0) {
        return res.status(400).json({ error: "Erro de validação", validation_errors: errors, campos_aceitos: PATIENT_FIELDS_DOC });
      }

      const { clinicId: _, ...updateData } = data;
      if ((updateData as any).convenioId) {
        const cv = await storage.getConvenio((updateData as any).convenioId, clinicId);
        if (!cv) {
          auditSuspiciousAccess(req, "convenios", (updateData as any).convenioId, "OWNERSHIP_FAILED");
          return res.status(404).json({ error: "convenioId não pertence a esta clínica" });
        }
      }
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
      if (!patient || patient.clinicId !== req.apiKeyClinicId) return res.status(404).json({ error: "Paciente não encontrado" });
      const history = await storage.getClientHistory(req.params.id);
      res.json(history);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar histórico" });
    }
  });

  app.get("/api/v1/patients/:id/records", apiKeyAuth, async (req, res) => {
    try {
      const patient = await storage.getClient(req.params.id);
      if (!patient || patient.clinicId !== req.apiKeyClinicId) return res.status(404).json({ error: "Paciente não encontrado" });
      const records = await storage.getAttendanceRecordsByClientId(req.params.id);
      res.json(records);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar prontuários" });
    }
  });

  // -- TEAM --
  // Strip base64 avatar from team member (avatars stored as data URLs are too large for API responses)
  function sanitizeTeamMember(member: any) {
    const { avatar, ...rest } = member;
    const isBase64 = typeof avatar === 'string' && avatar.startsWith('data:');
    return { ...rest, avatar: isBase64 ? null : (avatar ?? null) };
  }

  app.get("/api/v1/team", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
      const { activeOnly } = req.query;
      const team = await storage.getTeamMembers(clinicId, activeOnly === "true");
      res.json(team.map(sanitizeTeamMember));
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar equipe" });
    }
  });

  app.get("/api/v1/team/:id", apiKeyAuth, async (req, res) => {
    try {
      const member = await storage.getTeamMember(req.params.id);
      if (!member) return res.status(404).json({ error: "Membro não encontrado" });
      if (member.clinicId !== req.apiKeyClinicId) return res.status(404).json({ error: "Membro não encontrado" });
      res.json(sanitizeTeamMember(member));
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar membro" });
    }
  });

  app.post("/api/v1/team", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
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
      if (existing.clinicId !== req.apiKeyClinicId) return res.status(404).json({ error: "Membro não encontrado" });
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
      if (existing.clinicId !== req.apiKeyClinicId) return res.status(404).json({ error: "Membro não encontrado" });
      const deleted = await storage.deleteTeamMember(req.params.id);
      if (!deleted) return res.status(404).json({ error: "Membro não encontrado" });
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Erro ao deletar membro" });
    }
  });

  // -- SPECIALTIES --
  app.get("/api/v1/specialties", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
      const team = await storage.getTeamMembers(clinicId, true);
      const specialtiesSet = new Set<string>();
      team.forEach(member => {
        if (member.specialties && Array.isArray(member.specialties)) {
          member.specialties.forEach(s => { if (s) specialtiesSet.add(s); });
        }
      });
      const specialties = Array.from(specialtiesSet).sort();
      res.json(specialties);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar especialidades" });
    }
  });

  app.get("/api/v1/doctors/by-specialty/:specialty", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
      const specialty = decodeURIComponent(req.params.specialty).toLowerCase();
      const team = await storage.getTeamMembers(clinicId, true);
      const doctors = team.filter(member =>
        member.role === 'medico' &&
        member.specialties &&
        Array.isArray(member.specialties) &&
        member.specialties.some(s => s && s.toLowerCase() === specialty)
      ).map(doc => sanitizeTeamMember({
        id: doc.id,
        name: doc.name,
        specialties: doc.specialties,
        crm: doc.crm,
        avatar: doc.avatar,
        isActive: doc.isActive,
      }));
      res.json(doctors);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar médicos por especialidade" });
    }
  });

  // -- CONVENIOS --
  app.get("/api/v1/convenios", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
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
      if (convenio.clinicId !== req.apiKeyClinicId) return res.status(404).json({ error: "Convênio não encontrado" });
      res.json(convenio);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar convênio" });
    }
  });

  app.post("/api/v1/convenios", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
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
      if (existing.clinicId !== req.apiKeyClinicId) return res.status(404).json({ error: "Convênio não encontrado" });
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
      if (existing.clinicId !== req.apiKeyClinicId) return res.status(404).json({ error: "Convênio não encontrado" });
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
      const clinicId = req.apiKeyClinicId;
      const { doctorId } = req.query;
      const waitlist = await storage.getWaitingList(clinicId, doctorId as string);
      res.json(waitlist);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar fila de espera" });
    }
  });

  app.post("/api/v1/waitlist", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
      const entry = await storage.createWaitingListEntry({ ...req.body, clinicId });
      res.status(201).json(entry);
    } catch (error) {
      res.status(500).json({ error: "Erro ao adicionar à fila de espera" });
    }
  });

  app.patch("/api/v1/waitlist/:id", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
      const existing = await storage.getWaitingListEntry(req.params.id, clinicId);
      if (!existing) {
        auditSuspiciousAccess(req, "waiting_list", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json({ error: "Entrada não encontrada" });
      }
      const { clinicId: _strip, ...updateData } = req.body || {};
      const entry = await storage.updateWaitingListEntry(req.params.id, updateData, clinicId);
      if (!entry) return res.status(404).json({ error: "Entrada não encontrada" });
      res.json(entry);
    } catch (error) {
      res.status(500).json({ error: "Erro ao atualizar entrada" });
    }
  });

  app.delete("/api/v1/waitlist/:id", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
      const existing = await storage.getWaitingListEntry(req.params.id, clinicId);
      if (!existing) {
        auditSuspiciousAccess(req, "waiting_list", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json({ error: "Entrada não encontrada" });
      }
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
      const clinicId = req.apiKeyClinicId;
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
      const clinicId = req.apiKeyClinicId;
      const fees = await storage.getPaymentMethodFees(clinicId);
      res.json(fees);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar taxas" });
    }
  });

  app.put("/api/v1/payment-fees", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
      const fees = await storage.upsertPaymentMethodFees(clinicId, req.body);
      res.json(fees);
    } catch (error) {
      res.status(500).json({ error: "Erro ao atualizar taxas" });
    }
  });

  // -- WORK SCHEDULES --
  app.get("/api/v1/schedules", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
      const schedules = await storage.getWorkSchedulePresets(clinicId);
      res.json(schedules);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar escalas" });
    }
  });

  app.post("/api/v1/schedules", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
      const schedule = await storage.createWorkSchedulePreset({ ...req.body, clinicId });
      res.status(201).json(schedule);
    } catch (error) {
      res.status(500).json({ error: "Erro ao criar escala" });
    }
  });

  app.patch("/api/v1/schedules/:id", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
      const existing = await storage.getWorkSchedulePreset(req.params.id, clinicId);
      if (!existing) {
        auditSuspiciousAccess(req, "work_schedule_presets", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json({ error: "Escala não encontrada" });
      }
      const { clinicId: _, ...updateData } = req.body || {};
      const schedule = await storage.updateWorkSchedulePreset(req.params.id, updateData, clinicId);
      if (!schedule) return res.status(404).json({ error: "Escala não encontrada" });
      res.json(schedule);
    } catch (error) {
      res.status(500).json({ error: "Erro ao atualizar escala" });
    }
  });

  app.delete("/api/v1/schedules/:id", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
      const existing = await storage.getWorkSchedulePreset(req.params.id, clinicId);
      if (!existing) {
        auditSuspiciousAccess(req, "work_schedule_presets", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json({ error: "Escala não encontrada" });
      }
      const deleted = await storage.deleteWorkSchedulePreset(req.params.id, clinicId);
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
      const breaks = await storage.getDoctorBreaks(doctorId as string, date as string, req.apiKeyClinicId);
      res.json(breaks);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar intervalos" });
    }
  });

  app.post("/api/v1/breaks", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
      if (req.body.doctorId) {
        const doctor = await storage.getTeamMember(req.body.doctorId, clinicId);
        if (!doctor) return res.status(404).json({ error: "Médico não encontrado nesta clínica" });
      }
      const breakData = await storage.createDoctorBreak({ ...req.body, clinicId });
      res.status(201).json(breakData);
    } catch (error) {
      res.status(500).json({ error: "Erro ao criar intervalo" });
    }
  });

  app.delete("/api/v1/breaks/:id", apiKeyAuth, async (req, res) => {
    try {
      const deleted = await storage.deleteDoctorBreak(req.params.id, req.apiKeyClinicId);
      if (!deleted) return res.status(404).json({ error: "Intervalo não encontrado" });
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Erro ao deletar intervalo" });
    }
  });

  // -- ATTENDANCE RECORDS --
  app.get("/api/v1/records/:appointmentId", apiKeyAuth, async (req, res) => {
    try {
      const appointment = await storage.getAppointment(req.params.appointmentId, req.apiKeyClinicId);
      if (!appointment) return res.status(404).json({ error: "Agendamento não encontrado" });
      const record = await storage.getAttendanceRecord(req.params.appointmentId);
      if (!record) return res.status(404).json({ error: "Prontuário não encontrado" });
      res.json(record);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar prontuário" });
    }
  });

  app.post("/api/v1/records", apiKeyAuth, async (req, res) => {
    try {
      if (req.body.appointmentId) {
        const appointment = await storage.getAppointment(req.body.appointmentId, req.apiKeyClinicId);
        if (!appointment) return res.status(404).json({ error: "Agendamento não encontrado" });
      }
      const record = await storage.createAttendanceRecord(req.body);
      res.status(201).json(record);
    } catch (error) {
      res.status(500).json({ error: "Erro ao criar prontuário" });
    }
  });

  app.patch("/api/v1/records/:id", apiKeyAuth, async (req, res) => {
    try {
      const clinicId = req.apiKeyClinicId;
      const existing = await storage.getAttendanceRecordById(req.params.id);
      if (!existing) {
        auditSuspiciousAccess(req, "attendance_records", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json({ error: "Prontuário não encontrado" });
      }
      // appointmentId é NOT NULL no schema; valida ownership sempre
      if (!existing.appointmentId) {
        auditSuspiciousAccess(req, "attendance_records", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json({ error: "Prontuário não encontrado" });
      }
      const appointment = await storage.getAppointment(existing.appointmentId, clinicId);
      if (!appointment) {
        auditSuspiciousAccess(req, "attendance_records", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json({ error: "Prontuário não encontrado" });
      }
      const { clinicId: _strip, appointmentId: _appt, ...updateData } = req.body || {};
      const record = await storage.updateAttendanceRecord(req.params.id, updateData);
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
      if (!patient || patient.clinicId !== req.apiKeyClinicId) return res.status(404).json({ error: "Paciente não encontrado" });
      const notes = await storage.getPatientNotes(req.params.id);
      res.json(notes);
    } catch (error) {
      res.status(500).json({ error: "Erro ao buscar anotações" });
    }
  });

  app.post("/api/v1/patients/:id/notes", apiKeyAuth, async (req, res) => {
    try {
      const patient = await storage.getClient(req.params.id);
      if (!patient || patient.clinicId !== req.apiKeyClinicId) return res.status(404).json({ error: "Paciente não encontrado" });
      const note = await storage.createPatientNote({ ...req.body, clientId: req.params.id });
      res.status(201).json(note);
    } catch (error) {
      res.status(500).json({ error: "Erro ao criar anotação" });
    }
  });
}

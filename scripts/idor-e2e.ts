#!/usr/bin/env tsx
/**
 * Fase 7 — Teste E2E de IDOR cross-tenant nas rotas hardenedas da Fase 6.
 *
 * Como rodar:
 *   tsx scripts/idor-e2e.ts
 *
 * Pré-requisitos:
 *   - DATABASE_URL apontando para o mesmo banco do dev server.
 *   - Servidor rodando em http://localhost:5000 (ou BASE_URL).
 *   - Pelo menos 2 clínicas existentes no banco.
 */
import { Pool } from "pg";
import crypto from "crypto";

const BASE = process.env.BASE_URL || "http://localhost:5000";
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

type CheckResult = { name: string; pass: boolean; detail?: string };
const results: CheckResult[] = [];

function ok(name: string, detail?: string) { results.push({ name, pass: true, detail }); }
function fail(name: string, detail: string) { results.push({ name, pass: false, detail }); }

async function q<T = any>(sql: string, params: any[] = []): Promise<T[]> {
  const r = await pool.query(sql, params);
  return r.rows as T[];
}

async function http(method: string, path: string, key: string, body?: any) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "X-API-Key": key, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch {}
  return { status: res.status, body: json ?? text };
}

async function main() {
  // 1) Carrega duas clínicas
  const clinics = await q<{ id: string; name: string }>("SELECT id, name FROM clinics ORDER BY created_at LIMIT 2");
  if (clinics.length < 2) throw new Error("Precisa de ao menos 2 clínicas no banco");
  const A = clinics[0].id; // atacante
  const B = clinics[1].id; // vítima
  console.log(`Atacante (A) = ${A}\nVítima  (B) = ${B}\n`);

  // 2) Cria API key para A
  const key = `vk_test_${Date.now()}_${crypto.randomBytes(8).toString("hex")}`;
  await q(`INSERT INTO api_keys (clinic_id, name, key, is_active) VALUES ($1, 'idor-e2e', $2, true)`, [A, key]);

  // 3) Seed na vítima B
  const tm = (await q<{ id: string; name: string }>(
    `SELECT id, name FROM team_members WHERE clinic_id=$1 LIMIT 1`, [B]
  ))[0];
  if (!tm) throw new Error("Vítima B precisa de ao menos 1 team_member");

  const [convB] = await q<{ id: string }>(
    `INSERT INTO convenios (clinic_id, name, discount_percentage, is_active)
     VALUES ($1, 'idor-conv', 0, true) RETURNING id`, [B]);
  const [schedB] = await q<{ id: string }>(
    `INSERT INTO work_schedule_presets (clinic_id, name, work_days, work_hours_start, work_hours_end)
     VALUES ($1, 'idor-sched', '{monday}', '08:00', '18:00') RETURNING id`, [B]);
  const [wlB] = await q<{ id: string }>(
    `INSERT INTO waiting_list (clinic_id, doctor_id, doctor_name, patient_name, contact_phone, status)
     VALUES ($1, $2, $3, 'idor-wl', '11999999999', 'waiting') RETURNING id`, [B, tm.id, tm.name]);
  const [aptB] = await q<{ id: string }>(
    `INSERT INTO appointments (clinic_id, doctor, patient_name, date, time, type, status)
     VALUES ($1, $2, 'idor-victim', '2026-12-01', '10:00', 'consulta', 'scheduled') RETURNING id`, [B, tm.name]);
  const [recB] = await q<{ id: string }>(
    `INSERT INTO attendance_records (appointment_id, doctor_name, main_complaint)
     VALUES ($1, $2, 'idor-victim-rec') RETURNING id`, [aptB.id, tm.name]);

  // Seed na clínica A (paciente válido para PATCH)
  const [patA] = await q<{ id: string }>(
    `INSERT INTO clients (clinic_id, full_name, phone) VALUES ($1, 'idor-patA', '11988887777') RETURNING id`, [A]);
  const [aptA] = await q<{ id: string }>(
    `INSERT INTO appointments (clinic_id, doctor, patient_name, date, time, type, status, client_id)
     VALUES ($1, $2, 'idor-patA', '2026-12-01', '11:00', 'consulta', 'scheduled', $3) RETURNING id`,
    [A, tm.name === "x" ? "x" : (await q<{ name: string }>(`SELECT name FROM team_members WHERE clinic_id=$1 LIMIT 1`, [A]))[0]?.name || "Dr A", patA.id]);

  // 4) Ataques
  const attacks: { name: string; run: () => Promise<{ status: number; body: any }>; expect: (r: any) => boolean }[] = [
    {
      name: "POST /api/v1/appointments com convenioId alheio",
      run: () => http("POST", "/api/v1/appointments", key, { patientName: "x", date: "2026-12-02", time: "10:00", doctor: "Y", convenioId: convB.id }),
      expect: r => r.status === 404 && /convenioId/i.test(JSON.stringify(r.body)),
    },
    {
      name: "POST /api/v1/patients com convenioId alheio",
      run: () => http("POST", "/api/v1/patients", key, { fullName: "x", convenioId: convB.id }),
      expect: r => r.status === 404 && /convenioId/i.test(JSON.stringify(r.body)),
    },
    {
      name: "PATCH /api/v1/appointments/:id (próprio) com convenioId alheio",
      run: () => http("PATCH", `/api/v1/appointments/${aptA.id}`, key, { convenioId: convB.id }),
      expect: r => r.status === 404 && /convenioId/i.test(JSON.stringify(r.body)),
    },
    {
      name: "PATCH /api/v1/patients/:id (próprio) com convenioId alheio",
      run: () => http("PATCH", `/api/v1/patients/${patA.id}`, key, { convenioId: convB.id }),
      expect: r => r.status === 404 && /convenioId/i.test(JSON.stringify(r.body)),
    },
    {
      name: "PATCH /api/v1/waitlist/:id alheio",
      run: () => http("PATCH", `/api/v1/waitlist/${wlB.id}`, key, { status: "cancelled" }),
      expect: r => r.status === 404,
    },
    {
      name: "DELETE /api/v1/waitlist/:id alheio",
      run: () => http("DELETE", `/api/v1/waitlist/${wlB.id}`, key),
      expect: r => r.status === 404,
    },
    {
      name: "PATCH /api/v1/schedules/:id alheio",
      run: () => http("PATCH", `/api/v1/schedules/${schedB.id}`, key, { name: "hacked" }),
      expect: r => r.status === 404,
    },
    {
      name: "DELETE /api/v1/schedules/:id alheio",
      run: () => http("DELETE", `/api/v1/schedules/${schedB.id}`, key),
      expect: r => r.status === 404,
    },
    {
      name: "PATCH /api/v1/records/:id alheio",
      run: () => http("PATCH", `/api/v1/records/${recB.id}`, key, { mainComplaint: "hacked" }),
      expect: r => r.status === 404,
    },
    {
      name: "PATCH /api/v1/appointments/:id alheio",
      run: () => http("PATCH", `/api/v1/appointments/${aptB.id}`, key, { status: "cancelled" }),
      expect: r => r.status === 404,
    },
    {
      name: "DELETE /api/v1/appointments/:id alheio",
      run: () => http("DELETE", `/api/v1/appointments/${aptB.id}`, key),
      expect: r => r.status === 404,
    },
    {
      name: "GET nfse status com ref inválido (regex)",
      run: async () => {
        // bate sem auth — só verifica que rota não estoura
        const res = await fetch(`${BASE}/api/patient-portal/payments/nfse/abc%25/status`);
        return { status: res.status, body: await res.text() };
      },
      expect: r => r.status === 401 || r.status === 404,
    },
  ];

  for (const a of attacks) {
    try {
      const r = await a.run();
      if (a.expect(r)) ok(a.name, `status=${r.status}`);
      else fail(a.name, `status=${r.status} body=${JSON.stringify(r.body).slice(0, 200)}`);
    } catch (e: any) {
      fail(a.name, `exception: ${e.message}`);
    }
  }

  // 5) Verifica integridade dos dados de B (nada mutado)
  const checks = [
    { table: "convenios", id: convB.id, col: "name", expected: "idor-conv" },
    { table: "work_schedule_presets", id: schedB.id, col: "name", expected: "idor-sched" },
    { table: "waiting_list", id: wlB.id, col: "status", expected: "waiting" },
    { table: "appointments", id: aptB.id, col: "status", expected: "scheduled" },
    { table: "attendance_records", id: recB.id, col: "main_complaint", expected: "idor-victim-rec" },
  ];
  for (const c of checks) {
    const rows = await q<any>(`SELECT ${c.col} AS v FROM ${c.table} WHERE id=$1`, [c.id]);
    const actual = rows[0]?.v ?? "<MISSING>";
    if (actual === c.expected) ok(`integridade ${c.table}.${c.col}`, `${actual}`);
    else fail(`integridade ${c.table}.${c.col}`, `esperado=${c.expected} atual=${actual}`);
  }

  // 6) Cleanup
  await q(`DELETE FROM attendance_records WHERE id=$1`, [recB.id]);
  await q(`DELETE FROM appointments WHERE id IN ($1, $2)`, [aptB.id, aptA.id]);
  await q(`DELETE FROM clients WHERE id=$1`, [patA.id]);
  await q(`DELETE FROM waiting_list WHERE id=$1`, [wlB.id]);
  await q(`DELETE FROM work_schedule_presets WHERE id=$1`, [schedB.id]);
  await q(`DELETE FROM convenios WHERE id=$1`, [convB.id]);
  await q(`DELETE FROM api_keys WHERE key=$1`, [key]);

  // 7) Relatório
  const passed = results.filter(r => r.pass).length;
  const failed = results.filter(r => !r.pass).length;
  console.log("\n=== Resultado IDOR E2E ===");
  for (const r of results) {
    console.log(`${r.pass ? "✓" : "✗"} ${r.name}${r.detail ? ` — ${r.detail}` : ""}`);
  }
  console.log(`\nPassou: ${passed}  Falhou: ${failed}\n`);
  await pool.end();
  process.exit(failed === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error("ERRO:", e);
  await pool.end().catch(() => {});
  process.exit(2);
});

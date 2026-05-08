import { db } from "../../db/drizzle";
import { clinics, clients, type Clinic, type Client } from "@shared/schema";
import { and, eq, sql } from "drizzle-orm";

const CPF_RX = /^\d{11}$/;
const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RX = /^[a-z0-9._-]{4,32}$/;

export function normalizeEmail(email: string | undefined | null): string {
  return (email || "").toString().trim().toLowerCase();
}

export function normalizeCpf(cpf: string | undefined | null): string {
  return (cpf || "").toString().replace(/\D/g, "");
}

export function normalizeUsername(u: string | undefined | null): string {
  return (u || "").toString().trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return EMAIL_RX.test(email);
}

export function isValidCpf(cpf: string): boolean {
  if (!CPF_RX.test(cpf)) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += parseInt(cpf[i]) * (10 - i);
  let r = (sum * 10) % 11;
  if (r === 10) r = 0;
  if (r !== parseInt(cpf[9])) return false;
  sum = 0;
  for (let i = 0; i < 10; i++) sum += parseInt(cpf[i]) * (11 - i);
  r = (sum * 10) % 11;
  if (r === 10) r = 0;
  return r === parseInt(cpf[10]);
}

export function isValidUsername(u: string): boolean {
  return USERNAME_RX.test(u);
}

export function isStrongPassword(p: string): boolean {
  return typeof p === "string" && p.length >= 8 && p.length <= 200;
}

export async function getClinicByIdOrSlug(idOrSlug: string): Promise<Clinic | undefined> {
  if (!idOrSlug) return undefined;
  const rows = await db
    .select()
    .from(clinics)
    .where(sql`${clinics.id} = ${idOrSlug} OR ${clinics.slug} = ${idOrSlug}`)
    .limit(1);
  return rows[0];
}

export function clinicIsActive(clinic: Clinic | undefined): clinic is Clinic {
  if (!clinic) return false;
  if (clinic.status === "suspended" || clinic.status === "cancelled") return false;
  return true;
}

export async function getClientByPortalUsername(clinicId: string, username: string): Promise<Client | undefined> {
  const u = normalizeUsername(username);
  if (!u) return undefined;
  const rows = await db
    .select()
    .from(clients)
    .where(and(eq(clients.clinicId, clinicId), eq(clients.portalUsername, u)))
    .limit(1);
  return rows[0];
}

export async function getClientByPortalEmail(clinicId: string, email: string): Promise<Client | undefined> {
  const e = normalizeEmail(email);
  if (!e) return undefined;
  const rows = await db
    .select()
    .from(clients)
    .where(and(eq(clients.clinicId, clinicId), eq(clients.portalEmail, e)))
    .limit(1);
  return rows[0];
}

/**
 * Given a name, propose a username slug like "joaosilva". Strips accents, removes
 * spaces, trims to 24 chars. Caller must ensure uniqueness.
 */
export function suggestUsername(name: string): string {
  const ascii = (name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 24);
  return ascii || "paciente";
}

export async function findUniqueUsername(clinicId: string, base: string): Promise<string> {
  const slug = suggestUsername(base);
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? slug : `${slug}${i + 1}`;
    const existing = await getClientByPortalUsername(clinicId, candidate);
    if (!existing) return candidate;
  }
  return `${slug}${Date.now().toString(36)}`;
}

export function publicPatientShape(client: Client) {
  return {
    id: client.id,
    name: client.fullName,
    cpf: client.cpf,
    email: client.email,
    phone: client.phone,
    birthDate: client.birthDate,
    gender: client.gender,
    address: client.address,
    addressNumber: client.addressNumber,
    city: client.city,
    state: client.state,
    cep: client.zipCode,
    portalEmail: client.portalEmail,
    portalUsername: client.portalUsername,
    portalLgpdAcceptedAt: client.portalLgpdAcceptedAt,
  };
}

export function publicClinicShape(clinic: Clinic) {
  return {
    id: clinic.id,
    name: clinic.name,
    slug: clinic.slug,
    logo: clinic.logo,
    phone: clinic.phone,
    address: clinic.address,
    city: clinic.city,
    state: clinic.state,
    moduleTelemedicine: clinic.moduleTelemedicine,
    moduleOnlinePayments: clinic.moduleOnlinePayments,
    modulePublicBooking: clinic.modulePublicBooking,
  };
}

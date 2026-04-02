import { db } from "./db/drizzle";
import { clinics } from "@shared/schema";
import { eq } from "drizzle-orm";
import { logger } from "./logger";

interface GlobalFlags {
  maintenanceMode: boolean;
  disableAi: boolean;
  disableWhatsapp: boolean;
  disablePublicBooking: boolean;
  maxRequestsPerMinute: number;
}

const defaults: GlobalFlags = {
  maintenanceMode: false,
  disableAi: false,
  disableWhatsapp: false,
  disablePublicBooking: false,
  maxRequestsPerMinute: 200,
};

let globalFlags: GlobalFlags = { ...defaults };

export function getFlags(): GlobalFlags {
  return { ...globalFlags };
}

export function setFlag<K extends keyof GlobalFlags>(key: K, value: GlobalFlags[K]): void {
  globalFlags[key] = value;
  logger.info(`Feature flag changed: ${key} = ${JSON.stringify(value)}`, "flags");
}

export function resetFlags(): void {
  globalFlags = { ...defaults };
  logger.info("Feature flags reset to defaults", "flags");
}

export function isMaintenanceMode(): boolean {
  return globalFlags.maintenanceMode;
}

export function isAiEnabled(): boolean {
  return !globalFlags.disableAi;
}

export function isWhatsappEnabled(): boolean {
  return !globalFlags.disableWhatsapp;
}

export function isPublicBookingEnabled(): boolean {
  return !globalFlags.disablePublicBooking;
}

export async function getClinicFlags(clinicId: string): Promise<{ aiEnabled: boolean }> {
  try {
    const [clinic] = await db.select({ aiConsultationToken: clinics.aiConsultationToken, aiPsychologyToken: clinics.aiPsychologyToken }).from(clinics).where(eq(clinics.id, clinicId));
    return { aiEnabled: !!(clinic?.aiConsultationToken || clinic?.aiPsychologyToken) };
  } catch {
    return { aiEnabled: false };
  }
}

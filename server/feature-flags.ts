import { db } from "./db/drizzle";
import { clinics } from "@shared/schema";
import { eq } from "drizzle-orm";
import { logger } from "./logger";
import { getRedisClient } from "./redis";

interface GlobalFlags {
  maintenanceMode: boolean;
  disableAi: boolean;
  disableWhatsapp: boolean;
  disablePublicBooking: boolean;
}

const REDIS_KEY = "app:feature_flags";
const LOCAL_CACHE_TTL_MS = 5000;

const defaults: GlobalFlags = {
  maintenanceMode: false,
  disableAi: false,
  disableWhatsapp: false,
  disablePublicBooking: false,
};

let localCache: GlobalFlags = { ...defaults };
let lastCacheUpdate = 0;

function isCacheStale(): boolean {
  return Date.now() - lastCacheUpdate > LOCAL_CACHE_TTL_MS;
}

async function loadFromRedis(): Promise<GlobalFlags | null> {
  const redis = getRedisClient();
  if (!redis) return null;
  try {
    const raw = await redis.hgetall(REDIS_KEY);
    if (!raw || Object.keys(raw).length === 0) return null;
    return {
      maintenanceMode: raw.maintenanceMode === "true",
      disableAi: raw.disableAi === "true",
      disableWhatsapp: raw.disableWhatsapp === "true",
      disablePublicBooking: raw.disablePublicBooking === "true",
    };
  } catch (err) {
    logger.error(`Failed to load feature flags from Redis: ${err}`, "flags");
    return null;
  }
}

async function saveAllToRedis(flags: GlobalFlags): Promise<void> {
  const redis = getRedisClient();
  if (!redis) return;
  try {
    await redis.hset(REDIS_KEY,
      "maintenanceMode", String(flags.maintenanceMode),
      "disableAi", String(flags.disableAi),
      "disableWhatsapp", String(flags.disableWhatsapp),
      "disablePublicBooking", String(flags.disablePublicBooking),
    );
  } catch (err) {
    logger.error(`Failed to save feature flags to Redis: ${err}`, "flags");
  }
}

async function saveFlagToRedis(key: string, value: boolean): Promise<void> {
  const redis = getRedisClient();
  if (!redis) return;
  try {
    await redis.hset(REDIS_KEY, key, String(value));
  } catch (err) {
    logger.error(`Failed to save feature flag ${key} to Redis: ${err}`, "flags");
  }
}

async function refreshCache(): Promise<void> {
  const redisFlags = await loadFromRedis();
  if (redisFlags) {
    localCache = redisFlags;
  }
  lastCacheUpdate = Date.now();
}

export function getFlags(): GlobalFlags {
  if (isCacheStale()) {
    refreshCache().catch(() => {});
  }
  return { ...localCache };
}

export async function getFlagsAsync(): Promise<GlobalFlags> {
  if (isCacheStale()) {
    await refreshCache();
  }
  return { ...localCache };
}

export async function setFlag<K extends keyof GlobalFlags>(key: K, value: GlobalFlags[K]): Promise<void> {
  localCache[key] = value;
  lastCacheUpdate = Date.now();
  await saveFlagToRedis(key, value as boolean);
  logger.info(`Feature flag changed: ${key} = ${JSON.stringify(value)}`, "flags");
}

export async function resetFlags(): Promise<void> {
  localCache = { ...defaults };
  lastCacheUpdate = Date.now();
  await saveAllToRedis(localCache);
  logger.info("Feature flags reset to defaults", "flags");
}

export function isMaintenanceMode(): boolean {
  if (isCacheStale()) {
    refreshCache().catch(() => {});
  }
  return localCache.maintenanceMode;
}

export function isAiEnabled(): boolean {
  if (isCacheStale()) {
    refreshCache().catch(() => {});
  }
  return !localCache.disableAi;
}

export function isWhatsappEnabled(): boolean {
  if (isCacheStale()) {
    refreshCache().catch(() => {});
  }
  return !localCache.disableWhatsapp;
}

export function isPublicBookingEnabled(): boolean {
  if (isCacheStale()) {
    refreshCache().catch(() => {});
  }
  return !localCache.disablePublicBooking;
}

export async function initFlags(): Promise<void> {
  const redisFlags = await loadFromRedis();
  if (redisFlags) {
    localCache = redisFlags;
    logger.info("Feature flags loaded from Redis", "flags");
  } else {
    await saveAllToRedis(defaults);
    logger.info("Feature flags initialized with defaults", "flags");
  }
  lastCacheUpdate = Date.now();
}

export async function getClinicFlags(clinicId: string): Promise<{ aiEnabled: boolean }> {
  try {
    const [clinic] = await db.select({ aiConsultationToken: clinics.aiConsultationToken, aiPsychologyToken: clinics.aiPsychologyToken }).from(clinics).where(eq(clinics.id, clinicId));
    return { aiEnabled: !!(clinic?.aiConsultationToken || clinic?.aiPsychologyToken) };
  } catch {
    return { aiEnabled: false };
  }
}

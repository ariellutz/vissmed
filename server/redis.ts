import Redis from "ioredis";

let redisClient: Redis | null = null;
let redisPub: Redis | null = null;
let redisSub: Redis | null = null;

export function getRedisUrl(): string | undefined {
  return process.env.REDIS_URL;
}

export function isRedisEnabled(): boolean {
  return !!getRedisUrl();
}

export function getRedisClient(): Redis | null {
  if (!redisClient && isRedisEnabled()) {
    redisClient = new Redis(getRedisUrl()!, {
      maxRetriesPerRequest: 3,
      retryStrategy(times) {
        if (times > 5) return null;
        return Math.min(times * 200, 2000);
      },
      lazyConnect: true,
    });
    redisClient.on("error", (err) => console.error("[Redis] Client error:", err.message));
    redisClient.on("connect", () => console.log("[Redis] Client connected"));
    redisClient.connect().catch((err) => {
      console.error("[Redis] Failed to connect:", err.message);
      redisClient = null;
    });
  }
  return redisClient;
}

export function getRedisPub(): Redis | null {
  if (!redisPub && isRedisEnabled()) {
    redisPub = new Redis(getRedisUrl()!, { lazyConnect: true });
    redisPub.on("error", (err) => console.error("[Redis] Pub error:", err.message));
    redisPub.connect().catch(() => { redisPub = null; });
  }
  return redisPub;
}

export function getRedisSub(): Redis | null {
  if (!redisSub && isRedisEnabled()) {
    redisSub = new Redis(getRedisUrl()!, { lazyConnect: true });
    redisSub.on("error", (err) => console.error("[Redis] Sub error:", err.message));
    redisSub.connect().catch(() => { redisSub = null; });
  }
  return redisSub;
}

export async function closeRedis(): Promise<void> {
  const clients = [redisClient, redisPub, redisSub].filter(Boolean) as Redis[];
  await Promise.allSettled(clients.map((c) => c.quit()));
  redisClient = null;
  redisPub = null;
  redisSub = null;
}

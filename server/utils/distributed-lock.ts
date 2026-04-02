import { getRedisClient } from "../redis";
import crypto from "crypto";

const RELEASE_LUA = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`;

export async function withLock<T>(
  key: string,
  ttlSeconds: number,
  fn: () => Promise<T>
): Promise<T> {
  const redis = getRedisClient();
  if (!redis) {
    return fn();
  }

  let token: string;
  try {
    token = crypto.randomUUID();
    const acquired = await redis.set(key, token, "EX", ttlSeconds, "NX");
    if (!acquired) {
      await new Promise((r) => setTimeout(r, 50 + Math.random() * 100));
      const retry = await redis.set(key, token, "EX", ttlSeconds, "NX");
      if (!retry) {
        console.warn(`[lock] Failed to acquire lock after retry: ${key}, proceeding without lock`);
        return fn();
      }
    }
  } catch (err) {
    console.warn(`[lock] Redis error acquiring lock ${key}, proceeding without lock:`, err);
    return fn();
  }

  try {
    return await fn();
  } finally {
    try {
      await redis.eval(RELEASE_LUA, 1, key, token);
    } catch {}
  }
}

import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import type { Request } from 'express';
import { getRedisClient, isRedisEnabled } from '../redis';

function createStore(prefix: string) {
  const redis = getRedisClient();
  if (redis) {
    return new RedisStore({
      sendCommand: ((...args: string[]) => redis.call(...(args as [string, ...string[]]))) as any,
      prefix: `rl:${prefix}:`,
    });
  }
  return undefined;
}

const passOnStoreError = isRedisEnabled();

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Muitas tentativas de autenticação. Aguarde 15 minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('auth'),
  passOnStoreError,
  validate: { xForwardedForHeader: false },
});

export const authLimiterByUsername = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { error: 'Conta temporariamente bloqueada por excesso de tentativas. Aguarde 15 minutos.' },
  standardHeaders: false,
  legacyHeaders: false,
  store: createStore('authUser'),
  passOnStoreError,
  keyGenerator: (req: Request) => {
    const username = req.body?.username;
    if (username && typeof username === 'string') return `user:${username.toLowerCase().trim()}`;
    return req.ip || 'unknown';
  },
  validate: { xForwardedForHeader: false, keyGeneratorIpFallback: false },
  skipFailedRequests: false,
  skipSuccessfulRequests: true,
});

export const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 15,
  message: { error: 'Limite de requisições de IA atingido. Aguarde 1 minuto.' },
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('ai'),
  passOnStoreError,
  keyGenerator: (req: Request) => {
    const clinicId = req.session?.user?.clinicId;
    if (clinicId) return `clinic:${clinicId}`;
    return req.ip || 'unknown';
  },
  validate: { xForwardedForHeader: false, keyGeneratorIpFallback: false },
});

export const publicLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 20,
  message: { error: 'Muitas requisições. Aguarde alguns minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('public'),
  passOnStoreError,
});

export const apiV1Limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  message: { error: 'API rate limit exceeded. Wait 1 minute.' },
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('apiv1'),
  passOnStoreError,
  keyGenerator: (req: Request) => {
    const apiKey = req.headers['x-api-key'];
    if (apiKey && typeof apiKey === 'string') return `key:${apiKey}`;
    return req.ip || 'unknown';
  },
  validate: { xForwardedForHeader: false, keyGeneratorIpFallback: false },
});

export const apiV1WriteLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: { error: 'API write rate limit exceeded. Wait 1 minute.' },
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('apiv1w'),
  passOnStoreError,
  keyGenerator: (req: Request) => {
    const apiKey = req.headers['x-api-key'];
    if (apiKey && typeof apiKey === 'string') return `key:${apiKey}`;
    return req.ip || 'unknown';
  },
  validate: { xForwardedForHeader: false, keyGeneratorIpFallback: false },
});

export const clinicLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  message: { error: 'Limite de requisições da clínica atingido. Aguarde 1 minuto.' },
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('clinic'),
  passOnStoreError,
  keyGenerator: (req: Request) => {
    const clinicId = req.session?.user?.clinicId;
    if (clinicId) return `clinic:${clinicId}`;
    return req.ip || 'unknown';
  },
  validate: { xForwardedForHeader: false, keyGeneratorIpFallback: false },
});

// ===== Patient Portal limiters =====

export const patientOtpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5, // 5 OTPs per 15 min per IP+email
  message: { error: "Muitas solicitações de código. Aguarde alguns minutos." },
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('patOtp'),
  passOnStoreError,
  keyGenerator: (req: Request) => {
    const email = (req.body?.email || "").toString().toLowerCase().trim();
    const ip = req.ip || "unknown";
    return email ? `${ip}|${email}` : ip;
  },
  validate: { xForwardedForHeader: false, keyGeneratorIpFallback: false },
});

export const patientAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: "Muitas tentativas. Aguarde 15 minutos." },
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('patAuth'),
  passOnStoreError,
  validate: { xForwardedForHeader: false },
});

export const patientApiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  message: { error: "Muitas requisições. Aguarde um momento." },
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('patApi'),
  passOnStoreError,
  keyGenerator: (req: Request) => {
    const cid = req.session?.patient?.clientId;
    if (cid) return `pat:${cid}`;
    return req.ip || "unknown";
  },
  validate: { xForwardedForHeader: false, keyGeneratorIpFallback: false },
});

export const globalApiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 200,
  message: { error: 'Limite de requisições atingido. Aguarde 1 minuto.' },
  standardHeaders: true,
  legacyHeaders: false,
  store: createStore('global'),
  passOnStoreError,
  validate: { xForwardedForHeader: false },
  skip: (req: Request) => {
    return req.path === '/api/stripe/webhook' || req.path.startsWith('/stripe/webhook');
  },
});

import rateLimit from 'express-rate-limit';
import type { Request } from 'express';

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Muitas tentativas de autenticação. Aguarde 15 minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
});

export const authLimiterByUsername = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { error: 'Conta temporariamente bloqueada por excesso de tentativas. Aguarde 15 minutos.' },
  standardHeaders: false,
  legacyHeaders: false,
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
});

export const publicLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 20,
  message: { error: 'Muitas requisições. Aguarde alguns minutos.' },
  standardHeaders: true,
  legacyHeaders: false,
});

export const apiV1Limiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  message: { error: 'API rate limit exceeded. Wait 1 minute.' },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: Request) => {
    const apiKey = req.headers['x-api-key'];
    if (apiKey && typeof apiKey === 'string') return apiKey;
    return req.ip || 'unknown';
  },
  validate: { xForwardedForHeader: false, keyGeneratorIpFallback: false },
});

export const globalApiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 200,
  message: { error: 'Limite de requisições atingido. Aguarde 1 minuto.' },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req: Request) => {
    return req.path === '/api/stripe/webhook' || req.path.startsWith('/stripe/webhook');
  },
});

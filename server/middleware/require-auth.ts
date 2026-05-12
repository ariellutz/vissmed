import type { Request, Response, NextFunction } from 'express';

const PUBLIC_PATH_PREFIXES = [
  '/api/auth/',
  '/api/public/',
  '/api/stripe/webhook',
  '/api/v1/',
  '/confirmar-agenda',
  '/cancelar-agenda',
  '/api/cancel-appointment-reminder',
  '/api/videochamada/',
  // Patient portal: protected internally by require-patient-auth.ts.
  '/api/patient-portal/',
];

const PUBLIC_EXACT_PATHS = [
  '/api/auth/login',
  '/api/auth/logout',
  '/api/auth/register',
  '/api/auth/me',
  '/api/auth/check-users',
  '/api/auth/change-password',
  '/api/v1/docs',
  '/api/newsletter/subscribe',
  '/api/site-plans',
];

function isPublicPath(path: string): boolean {
  for (const prefix of PUBLIC_PATH_PREFIXES) {
    if (path.startsWith(prefix)) return true;
  }
  for (const exact of PUBLIC_EXACT_PATHS) {
    if (path === exact) return true;
  }
  return false;
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const path = req.path.toLowerCase();

  if (path === '/healthz' || path === '/readyz' || path === '/metrics' || path === '/metrics/prometheus') {
    next();
    return;
  }

  if (!path.startsWith('/api') &&
      !path.startsWith('/confirmar-agenda') &&
      !path.startsWith('/cancelar-agenda')) {
    next();
    return;
  }

  if (path.startsWith('/s/')) {
    next();
    return;
  }

  if (isPublicPath(path)) {
    next();
    return;
  }

  if (!req.session?.user) {
    console.warn(`[AUTH] Blocked unauthenticated access: ${req.method} ${req.path} from ${req.ip}`);
    res.status(401).json({ error: 'Não autenticado. Faça login para continuar.' });
    return;
  }

  next();
}

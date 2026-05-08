import type { Request, Response, NextFunction } from "express";

/**
 * Middleware that requires a logged-in patient (req.session.patient).
 * Use only on routes inside /api/patient-portal/* that should be private.
 */
export function requirePatientAuth(req: Request, res: Response, next: NextFunction): void {
  const patient = req.session?.patient;
  if (!patient || !patient.clientId || !patient.clinicId) {
    res.status(401).json({ error: "Não autenticado" });
    return;
  }
  next();
}

/**
 * Middleware that requires a verified-OTP "pending" session (after OTP verify,
 * before account is created). Used by the CPF-check / signup / setup endpoints.
 */
export function requirePatientPending(req: Request, res: Response, next: NextFunction): void {
  const pending = req.session?.patientPending;
  if (!pending || !pending.email || !pending.clinicId || pending.expiresAt < Date.now()) {
    res.status(401).json({ error: "Verificação expirada. Refaça o login." });
    return;
  }
  next();
}

import 'express-session';
import 'express-serve-static-core';

export interface SessionUser {
  id: string;
  username: string;
  name: string;
  role: string;
  clinicId?: string;
  clinicName?: string;
  teamMemberId?: string;
}

export interface SessionPatient {
  clientId: string;
  clinicId: string;
  name: string;
  email: string;
  loggedInAt: number;
}

export interface SessionPatientPending {
  email: string;
  clinicId: string;
  verifiedAt: number;
  expiresAt: number;
}

export interface SessionPatientPreOtp {
  cpf: string;
  clinicId: string;
  email: string;
  expiresAt: number;
}

declare module 'express-session' {
  interface SessionData {
    user?: SessionUser;
    userId?: string;
    patient?: SessionPatient;
    patientPending?: SessionPatientPending;
    patientPreOtp?: SessionPatientPreOtp;
  }
}

declare module 'express-serve-static-core' {
  interface Request {
    apiKeyClinicId?: string;
    apiKeyId?: string;
  }
}

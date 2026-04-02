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

declare module 'express-session' {
  interface SessionData {
    user?: SessionUser;
    userId?: string;
  }
}

declare module 'express-serve-static-core' {
  interface Request {
    apiKeyClinicId?: string;
    apiKeyId?: string;
  }
}

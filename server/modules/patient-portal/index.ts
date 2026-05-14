import type { Express } from "express";
import { patientApiLimiter } from "../../middleware/rate-limiter";
import { registerPatientPortalAuthRoutes } from "./auth";
import { registerPatientPortalMeRoutes } from "./me";
import { registerPatientPortalAppointmentsRoutes } from "./appointments";
import { registerPatientPortalDocumentsRoutes } from "./documents";
import { registerPatientPortalFinanceRoutes } from "./finance";
import { registerPatientPortalCreditsRoutes } from "./credits";
import { registerPatientPortalNotificationsRoutes } from "./notifications";
import { registerPatientPortalLgpdRoutes } from "./lgpd";
import { registerPatientPortalImpostoRendaRoutes } from "./imposto-renda";

export { applyPatientCreditTopup } from "./credits";

export function registerPatientPortalRoutes(app: Express) {
  // Apply patient API limiter only on patient portal routes
  app.use("/api/patient-portal", patientApiLimiter);

  registerPatientPortalAuthRoutes(app);
  registerPatientPortalMeRoutes(app);
  registerPatientPortalAppointmentsRoutes(app);
  registerPatientPortalDocumentsRoutes(app);
  registerPatientPortalFinanceRoutes(app);
  registerPatientPortalCreditsRoutes(app);
  registerPatientPortalNotificationsRoutes(app);
  registerPatientPortalLgpdRoutes(app);
  registerPatientPortalImpostoRendaRoutes(app);
}

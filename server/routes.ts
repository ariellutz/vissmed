import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { registerApiV1Routes } from "./api-v1";
import { emitUpdate } from "./index";
import { requireAuth } from "./middleware/require-auth";
import { WebhookHandlers } from './webhookHandlers';
import { sendNewAppointmentNotification } from "./whatsapp-service";
import { queryAuditLogs } from "./audit";

import { registerAuthRoutes } from "./modules/auth";
import { registerAppointmentRoutes } from "./modules/appointments";
import { registerTeamRoutes } from "./modules/team";
import { registerClientRoutes } from "./modules/clients";
import { registerClinicalRoutes } from "./modules/clinical";
import { registerWaitlistRoutes } from "./modules/waitlist";
import { registerFinanceRoutes } from "./modules/finance";
import { registerMasterRoutes } from "./modules/master";
import { registerWhatsappRoutes } from "./modules/whatsapp";
import { registerPublicRoutes } from "./modules/public";
import { registerStripeConnectRoutes, syncClinicByStripeAccount } from "./modules/stripe-connect";
import { registerMiscRoutes } from "./modules/misc";
import { registerShortLinkRoutes } from "./modules/short-links";
import { registerNewsletterRoutes } from "./modules/newsletter";
import { registerSitePlansRoutes } from "./modules/site-plans";
import { registerPatientPortalRoutes, applyPatientCreditTopup } from "./modules/patient-portal";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  WebhookHandlers.setCheckoutCompletedCallback(async (session) => {
    if (session.payment_status !== 'paid') {
      console.log(`Checkout: payment_status is ${session.payment_status}, waiting for async confirmation`);
      return;
    }

    if (session.metadata?.type === 'patient_credit_topup' && session.metadata?.clientId && session.metadata?.clinicId) {
      try {
        await applyPatientCreditTopup({
          sessionId: session.id,
          clinicId: session.metadata.clinicId,
          clientId: session.metadata.clientId,
          amountCents: session.amount_total || 0,
          paymentMethodTypes: session.payment_method_types || [],
        });
        console.log(`Patient credit topup applied for client ${session.metadata.clientId} (${session.amount_total ? (session.amount_total / 100).toFixed(2) : '0.00'} BRL)`);
      } catch (err) {
        console.error("Error applying patient credit topup:", err);
      }
      return;
    }

    if (session.metadata?.type === 'appointment_payment' && session.metadata?.appointmentId) {
      const appointmentId = session.metadata.appointmentId;
      try {
        const existing = await storage.getAppointment(appointmentId);
        if (!existing || existing.paymentStatus === 'paid') return;

        let paymentMethod = session.payment_method_types?.includes('pix') ? 'pix_online' : 'credito_online';
        
        try {
          if (session.payment_intent) {
            const { getUncachableStripeClient } = await import('./stripeClient');
            const stripe = await getUncachableStripeClient();
            const paymentIntent = await stripe.paymentIntents.retrieve(session.payment_intent, {
              expand: ['latest_charge.payment_method_details'],
            });
            const charge = (paymentIntent as any).latest_charge;
            const walletType = charge?.payment_method_details?.card?.wallet?.type;
            if (walletType === 'apple_pay') {
              paymentMethod = 'apple_pay';
            } else if (walletType === 'google_pay') {
              paymentMethod = 'google_pay';
            }
          }
        } catch (walletErr) {
          console.error('Error detecting wallet type:', walletErr);
        }
        
        const paymentAmount = session.amount_total ? (session.amount_total / 100).toFixed(2) : existing.paymentAmount;

        await storage.updateAppointment(appointmentId, {
          paymentStatus: 'paid',
          paymentMethod,
          paymentAmount: paymentAmount || undefined,
          stripePaymentIntentId: session.payment_intent || undefined,
        } as any);

        console.log(`Appointment ${appointmentId} paid via Stripe (${paymentMethod})`);
        emitUpdate('appointments:updated');
      } catch (err) {
        console.error('Error updating appointment from webhook:', err);
      }
      return;
    }

    const pendingId = session.metadata?.pendingTelemedicineId;
    if (!pendingId) return;

    const pending = await storage.getPendingTelemedicine(pendingId);
    if (!pending || pending.status === 'paid') return;

    try {
      const appointmentData = JSON.parse(pending.appointmentData);

      appointmentData.paymentStatus = 'paid';
      let telePaymentMethod = session.payment_method_types?.includes('pix') ? 'pix_online' : 'credito_online';
      
      try {
        if (session.payment_intent) {
          const { getUncachableStripeClient } = await import('./stripeClient');
          const stripe = await getUncachableStripeClient();
          const paymentIntent = await stripe.paymentIntents.retrieve(session.payment_intent, {
            expand: ['latest_charge.payment_method_details'],
          });
          const charge = (paymentIntent as any).latest_charge;
          const walletType = charge?.payment_method_details?.card?.wallet?.type;
          if (walletType === 'apple_pay') {
            telePaymentMethod = 'apple_pay';
          } else if (walletType === 'google_pay') {
            telePaymentMethod = 'google_pay';
          }
        }
      } catch (walletErr) {
        console.error('Error detecting wallet type for telemedicine:', walletErr);
      }
      
      appointmentData.paymentMethod = telePaymentMethod;

      if (session.amount_total) {
        appointmentData.paymentAmount = (session.amount_total / 100).toFixed(2);
      }

      if (session.payment_intent) {
        appointmentData.stripePaymentIntentId = session.payment_intent;
      }

      const appointment = await storage.createAppointment(appointmentData);
      await storage.updatePendingTelemedicineStatus(pending.id, 'paid');

      console.log(`Telemedicine appointment created from payment: ${appointment.id}`);

      emitUpdate('appointments:created');

      if (appointment.patientPhone && appointment.doctor && appointment.date && appointment.time) {
        sendNewAppointmentNotification(storage, {
          id: appointment.id,
          clinicId: appointment.clinicId,
          patientName: appointment.patientName,
          patientPhone: appointment.patientPhone,
          date: appointment.date,
          time: appointment.time,
          doctor: appointment.doctor,
          specialty: appointment.specialty,
        }).catch(err => console.error("[WhatsApp] Error sending new appointment notification from webhook:", err));
      }
    } catch (err) {
      console.error('Error creating appointment from webhook:', err);
    }
  });

  app.use(requireAuth);

  registerAuthRoutes(app);
  registerAppointmentRoutes(app);
  registerTeamRoutes(app);
  registerWaitlistRoutes(app);
  registerClientRoutes(app);
  registerClinicalRoutes(app);
  registerFinanceRoutes(app);
  registerMasterRoutes(app);
  registerMiscRoutes(app);
  registerWhatsappRoutes(app);
  registerPublicRoutes(app);
  registerStripeConnectRoutes(app);
  registerShortLinkRoutes(app);
  registerNewsletterRoutes(app);
  registerSitePlansRoutes(app);
  registerPatientPortalRoutes(app);

  registerApiV1Routes(app);

  app.get("/api/audit-logs", async (req, res) => {
    try {
      const user = req.session?.user;
      if (!user) return res.status(401).json({ error: "Não autenticado" });
      const role = user.role;
      if (role !== "admin" && role !== "master") {
        return res.status(403).json({ error: "Acesso negado" });
      }

      const filters: any = {};
      if (user.clinicId) filters.clinicId = user.clinicId;
      if (req.query.entity) filters.entity = req.query.entity as string;
      if (req.query.entityId) filters.entityId = req.query.entityId as string;
      if (req.query.action) filters.action = req.query.action as string;
      if (req.query.userId) filters.userId = req.query.userId as string;
      if (req.query.startDate) filters.startDate = new Date(req.query.startDate as string);
      if (req.query.endDate) filters.endDate = new Date(req.query.endDate as string);
      filters.limit = Math.min(parseInt(req.query.limit as string) || 50, 200);
      filters.offset = parseInt(req.query.offset as string) || 0;

      const logs = await queryAuditLogs(filters);
      res.json(logs);
    } catch (error) {
      console.error("Error querying audit logs:", error);
      res.status(500).json({ error: "Erro ao buscar logs de auditoria" });
    }
  });

  return httpServer;
}

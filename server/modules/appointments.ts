import type { Express } from "express";
import { storage } from "../storage";
import { emitUpdate } from "../index";
import { insertAppointmentSchema } from "@shared/schema";
import { z } from "zod";
import { sendNewAppointmentNotification, sendConfirmationNotification, sendCallingNotification } from "../whatsapp-service";
import { processWaitlistNotification } from "../whatsapp-service";
import { sendingNotifications, RESOURCE_NOT_FOUND } from "./shared";
import { audit, auditSuspiciousAccess } from "../audit";
import { withLock } from "../utils/distributed-lock";
import { getRedisClient } from "../redis";

async function invalidateDashboardCache(clinicId?: string | null) {
  const redis = getRedisClient();
  if (!redis) return;
  try {
    const pattern = `dashboard:${clinicId || '*'}:*`;
    const keys = await redis.keys(pattern);
    if (keys.length > 0) await redis.del(...keys);
  } catch {}
}


export function registerAppointmentRoutes(app: Express) {
  app.get("/api/appointments", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const { date, doctor, search, clientId, startDate, endDate } = req.query;
      const appointments = await storage.getAppointments(
        clinicId,
        date as string | undefined,
        doctor as string | undefined,
        search as string | undefined,
        clientId as string | undefined,
        startDate as string | undefined,
        endDate as string | undefined
      );
      res.json(appointments);
    } catch (error) {
      console.error("Error fetching appointments:", error);
      res.status(500).json({ error: "Erro ao buscar agendamentos" });
    }
  });

  // GET /api/appointments/:id - Get single appointment
  app.get("/api/appointments/:id", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const appointment = await storage.getAppointment(req.params.id, clinicId);
      if (!appointment) {
        if (clinicId) auditSuspiciousAccess(req, "appointments", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      res.json(appointment);
    } catch (error) {
      console.error("Error fetching appointment:", error);
      res.status(500).json({ error: "Erro ao buscar agendamento" });
    }
  });

  // POST /api/appointments - Create new appointment
  app.post("/api/appointments", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const dataWithRoom = { ...req.body, clinicId };
      // SEGURANÇA: nunca aceitar campos Stripe via POST. Esses campos só são
      // populados internamente (webhook checkout.session.completed após pagamento)
      // ou pelo endpoint dedicado /api/stripe/refund. Aceitar via POST permitiria
      // criar appointment vinculado a um PI alheio.
      delete dataWithRoom.stripePaymentIntentId;
      delete dataWithRoom.stripeRefundId;
      delete dataWithRoom.stripeRefundedAt;

      // Multi-tenant ownership: rejeitar FKs de outra clínica
      if (clinicId) {
        if (dataWithRoom.clientId) {
          const c = await storage.getClient(dataWithRoom.clientId, clinicId);
          if (!c) {
            auditSuspiciousAccess(req, "clients", dataWithRoom.clientId, "OWNERSHIP_FAILED");
            return res.status(404).json(RESOURCE_NOT_FOUND);
          }
        }
        if (dataWithRoom.convenioId) {
          const cv = await storage.getConvenio(dataWithRoom.convenioId, clinicId);
          if (!cv) {
            auditSuspiciousAccess(req, "convenios", dataWithRoom.convenioId, "OWNERSHIP_FAILED");
            return res.status(404).json(RESOURCE_NOT_FOUND);
          }
        }
        if (dataWithRoom.doctorId) {
          const dm = await storage.getTeamMember(dataWithRoom.doctorId, clinicId);
          if (!dm) {
            auditSuspiciousAccess(req, "team_members", dataWithRoom.doctorId, "OWNERSHIP_FAILED");
            return res.status(404).json(RESOURCE_NOT_FOUND);
          }
        }
      }

      if (dataWithRoom.attendanceType === 'telemedicina' && !dataWithRoom.telemedicineRoomId) {
        dataWithRoom.telemedicineRoomId = `vissmed-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
      }

      if (!dataWithRoom.clientId && dataWithRoom.patientName && clinicId) {
        const existingClient = await storage.findClientByNameOrPhone(
          dataWithRoom.patientName,
          dataWithRoom.patientPhone || undefined,
          clinicId
        );
        if (existingClient) {
          dataWithRoom.clientId = existingClient.id;
          const clientUpdates: any = {};
          if (dataWithRoom.convenioId && !existingClient.convenioId) clientUpdates.convenioId = dataWithRoom.convenioId;
          if (dataWithRoom.convenioNumber && !existingClient.convenioNumber) clientUpdates.convenioNumber = dataWithRoom.convenioNumber;
          if (dataWithRoom.patientCpf && !existingClient.cpf) clientUpdates.cpf = String(dataWithRoom.patientCpf).replace(/\D/g, '');
          if (dataWithRoom.patientPhone && !existingClient.phone) clientUpdates.phone = dataWithRoom.patientPhone;
          if (Object.keys(clientUpdates).length > 0) {
            try {
              const updated = await storage.updateClient(existingClient.id, clientUpdates);
              if (updated) {
                audit(req, "UPDATE", "clients", existingClient.id, { oldData: existingClient as any, newData: updated as any, metadata: { source: "appointment_auto" } });
                emitUpdate('clients:updated');
              }
            } catch (e) { console.error('[Appointments] updateClient failed:', e); }
          }
        } else {
          let birthDate: string | null = null;
          if (dataWithRoom.patientAge) {
            const age = parseInt(String(dataWithRoom.patientAge));
            if (!isNaN(age)) {
              const birthYear = new Date().getFullYear() - age;
              birthDate = `${birthYear}-01-01`;
            }
          }
          try {
            const created = await storage.createClient({
              fullName: dataWithRoom.patientName,
              phone: dataWithRoom.patientPhone || null,
              birthDate,
              clinicId,
              cpf: dataWithRoom.patientCpf ? String(dataWithRoom.patientCpf).replace(/\D/g, '') : null,
              convenioId: dataWithRoom.convenioId || null,
              convenioNumber: dataWithRoom.convenioNumber || null,
            });
            dataWithRoom.clientId = created.id;
            audit(req, "CREATE", "clients", created.id, { newData: created as any, metadata: { source: "appointment_auto" } });
            emitUpdate('clients:created');
          } catch (e) {
            console.error('[Appointments] Auto-create client failed:', e);
          }
        }
      }

      if (dataWithRoom.paymentAmount && typeof dataWithRoom.paymentAmount === 'string') {
        dataWithRoom.paymentAmount = dataWithRoom.paymentAmount.replace(',', '.');
      }

      const creditAppliedAmount = dataWithRoom.creditAppliedAmount ? parseFloat(String(dataWithRoom.creditAppliedAmount)) : 0;
      delete dataWithRoom.creditAppliedAmount;

      const validatedData = insertAppointmentSchema.parse(dataWithRoom);

      // Validate that the time slot is not during a doctor's break
      if (validatedData.doctor && validatedData.date && validatedData.time) {
        const teamMembers = await storage.getTeamMembers();
        const doctor = teamMembers.find(m => m.name === validatedData.doctor);
        if (doctor) {
          const isDuringBreak = await storage.isTimeDuringBreak(doctor.id, validatedData.date, validatedData.time);
          if (isDuringBreak) {
            return res.status(400).json({ error: "Este horário está durante uma pausa programada do médico. Escolha outro horário." });
          }
        }
      }

      const appointment = await storage.createAppointment(validatedData);
      audit(req, "CREATE", "appointments", appointment.id, { newData: appointment as any });

      if (creditAppliedAmount > 0 && appointment.clientId) {
        try {
          await withLock(`credit:lock:${appointment.clientId}`, 10, async () => {
            const currentBalance = await storage.getPatientCreditBalance(appointment.clientId!, appointment.clinicId || undefined);
            if (currentBalance >= creditAppliedAmount) {
              const newBalance = currentBalance - creditAppliedAmount;
              await storage.createPatientCredit({
                clinicId: appointment.clinicId,
                clientId: appointment.clientId!,
                appointmentId: appointment.id,
                type: 'consumption',
                amount: String(-creditAppliedAmount),
                balance: String(newBalance),
                description: `Crédito utilizado ${appointment.doctor} - ${appointment.date}`,
                paymentMethod: appointment.paymentMethod || 'credito_paciente',
              });
              console.log(`[Credits] Consumed credit of R$${creditAppliedAmount} for patient ${appointment.clientId} on appointment creation`);
            } else {
              console.warn(`[Credits] Insufficient credit balance (${currentBalance}) for amount ${creditAppliedAmount}`);
            }
          });
        } catch (creditError) {
          console.error('[Credits] Error consuming credit on creation:', creditError);
        }
      }

      if (appointment.doctor && appointment.date && appointment.time && appointment.status !== 'cancelled') {
        const dismissed = await storage.dismissNotificationsForSlot(appointment.doctor, appointment.date, appointment.time, undefined, clinicId);
        if (dismissed > 0) {
          console.log(`[Waitlist] Auto-dismissed ${dismissed} notification(s) for slot ${appointment.doctor} ${appointment.date} ${appointment.time}`);
          emitUpdate('notifications:updated');
        }
      }

      // Cash register integration: auto-register payment on appointment creation
      if (appointment.paymentStatus === 'paid' && clinicId) {
        try {
          const openCashSession = await storage.getOpenCashSession(clinicId);
          if (openCashSession) {
            const paymentAmount = parseFloat(String(appointment.paymentAmount || '0'));
            if (paymentAmount > 0) {
              const isCredit = (appointment.paymentMethod === 'credito_paciente' || appointment.paymentMethod === 'credito');
              const notesCreditFull = (appointment.notes || '').includes('[Crédito] Consulta coberta integralmente');
              if (!isCredit && !notesCreditFull) {
                const PAYMENT_LABELS: Record<string, string> = {
                  dinheiro: 'Dinheiro', credito: 'Cartão Crédito', debito: 'Cartão Débito', pix: 'PIX',
                  pix_online: 'PIX Online', credito_online: 'Crédito Online', debito_online: 'Débito Online',
                };
                const methodLabel = PAYMENT_LABELS[appointment.paymentMethod || ''] || appointment.paymentMethod || '';
                const userName = req.session.user?.name || req.session.user?.username || 'Sistema';
                await storage.createCashTransaction({
                  clinicId,
                  sessionId: openCashSession.id,
                  type: 'entry',
                  amount: String(paymentAmount),
                  description: `${appointment.patientName} - ${appointment.doctor} (${methodLabel})`,
                  category: 'pagamento_consulta',
                  createdBy: userName,
                  paymentMethod: appointment.paymentMethod,
                  appointmentId: appointment.id,
                });
                console.log(`[CashRegister] Auto-entry R$${paymentAmount} for new appointment ${appointment.id}`);
              }
            }
          }
        } catch (cashError) {
          console.error('[CashRegister] Error auto-registering on creation:', cashError);
        }
      }

      emitUpdate('appointments:created');
      invalidateDashboardCache(clinicId);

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
        }).catch(err => console.error("[WhatsApp] Error sending new appointment notification:", err));
      }

      res.status(201).json(appointment);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Dados de agendamento inválidos", details: error.errors });
      }
      console.error("Error creating appointment:", error);
      res.status(500).json({ error: "Erro ao criar agendamento" });
    }
  });

  // PATCH /api/appointments/:id - Update appointment
  app.patch("/api/appointments/:id", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      // Get original appointment to check if status is changing to cancelled
      const originalAppointment = await storage.getAppointment(req.params.id, clinicId);
      if (!originalAppointment) {
        if (clinicId) auditSuspiciousAccess(req, "appointments", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }

      const updateData = { ...req.body };
      // SEGURANÇA: clinicId nunca pode ser alterado via body (isolamento multi-tenant)
      delete updateData.clinicId;
      // SEGURANÇA: campos financeiros Stripe só podem ser alterados pelo webhook ou
      // pelo endpoint dedicado /api/stripe/refund. Bloquear injeção via PATCH evita
      // que admin malicioso force "estornado" sem chamar Stripe ou injete um PI
      // alheio pra disparar refund indevido.
      delete updateData.stripePaymentIntentId;
      delete updateData.stripeRefundId;
      delete updateData.stripeRefundedAt;
      // Bloquear marcar como 'refunded' via PATCH SEMPRE que a consulta tem PI Stripe.
      // A única forma legítima de marcar refunded nesse caso é via endpoint dedicado
      // (/api/stripe/refund após succeeded) ou via webhook (charge.refunded). Isso
      // previne admin de forçar "refunded" enquanto refund está pending no Stripe.
      if (
        updateData.paymentStatus === 'refunded' &&
        (originalAppointment as any).stripePaymentIntentId
      ) {
        return res.status(400).json({
          error: "Esta consulta foi paga via Stripe. Use POST /api/stripe/refund para estornar.",
        });
      }
      if (updateData.paymentAmount && typeof updateData.paymentAmount === 'string') {
        updateData.paymentAmount = updateData.paymentAmount.replace(',', '.');
      }

      const appointment = await storage.updateAppointment(req.params.id, updateData, clinicId);
      if (!appointment) {
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      audit(req, "UPDATE", "appointments", appointment.id, { oldData: originalAppointment as any, newData: appointment as any });

      // Credit system: consume credit when paying via patient credit
      const notesCreditUsed = (appointment.notes || '').includes('[Crédito]');
      const methodIsCredit = appointment.paymentMethod === 'credito_paciente' || appointment.paymentMethod === 'credito';
      if (updateData.paymentStatus === 'paid' && originalAppointment.paymentStatus !== 'paid' && appointment.clientId && (methodIsCredit || notesCreditUsed)) {
        try {
          await withLock(`credit:lock:${appointment.clientId}`, 10, async () => {
            const paymentAmount = parseFloat(String(appointment.paymentAmount || '0'));
            if (paymentAmount > 0) {
              const existingCredits = await storage.getPatientCreditsByAppointment(appointment.id);
              const hasConsumption = existingCredits.some(c => c.type === 'consumption');
              if (!hasConsumption) {
                const currentBalance = await storage.getPatientCreditBalance(appointment.clientId!, appointment.clinicId || undefined);
                if (currentBalance >= paymentAmount) {
                  const newBalance = currentBalance - paymentAmount;
                  await storage.createPatientCredit({
                    clinicId: appointment.clinicId,
                    clientId: appointment.clientId!,
                    appointmentId: appointment.id,
                    type: 'consumption',
                    amount: String(-paymentAmount),
                    balance: String(newBalance),
                    description: `Crédito utilizado ${appointment.doctor} - ${appointment.date}`,
                    paymentMethod: 'credito_paciente',
                  });
                  console.log(`[Credits] Consumed credit of R$${paymentAmount} for patient ${appointment.clientId} via credito_paciente`);
                } else {
                  console.warn(`[Credits] Insufficient credit balance (${currentBalance}) for amount ${paymentAmount}`);
                }
              }
            }
          });
        } catch (creditError) {
          console.error('[Credits] Error consuming credit:', creditError);
        }
      }

      // Credit system: when cancelling, restore consumed credit AND create credit for cash portion
      if (updateData.status === 'cancelled' && originalAppointment.status !== 'cancelled' && appointment.clientId) {
        try {
          await withLock(`credit:lock:${appointment.clientId}`, 10, async () => {
            const existingCredits = await storage.getPatientCreditsByAppointment(appointment.id);

            if (appointment.paymentStatus !== 'refunded') {
              const consumptionCredits = existingCredits.filter(c => c.type === 'consumption');
              for (const consumption of consumptionCredits) {
                const consumedAmount = Math.abs(parseFloat(String(consumption.amount || '0')));
                if (consumedAmount > 0) {
                  const hasRestoration = existingCredits.some(c => c.type === 'payment' && c.description?.includes('Crédito restaurado'));
                  if (!hasRestoration) {
                    const currentBalance = await storage.getPatientCreditBalance(appointment.clientId!, appointment.clinicId || undefined);
                    const newBalance = currentBalance + consumedAmount;
                    await storage.createPatientCredit({
                      clinicId: appointment.clinicId,
                      clientId: appointment.clientId!,
                      appointmentId: appointment.id,
                      type: 'payment',
                      amount: String(consumedAmount),
                      balance: String(newBalance),
                      description: `Crédito restaurado (cancelamento) - ${appointment.doctor} - ${appointment.date}`,
                      paymentMethod: 'credito_paciente',
                    });
                    console.log(`[Credits] Restored credit of R$${consumedAmount} for patient ${appointment.clientId} (cancelled appointment with consumed credit)`);
                  }
                }
              }
            } else {
              console.log(`[Credits] Skipping credit restoration - payment was refunded for patient ${appointment.clientId}`);
            }

            const wasPaidWithCredit = methodIsCredit || (appointment.notes || '').includes('[Crédito] Consulta coberta integralmente');
            if (appointment.paymentStatus === 'paid' && !wasPaidWithCredit) {
              const paymentAmount = parseFloat(String(appointment.paymentAmount || '0'));
              if (paymentAmount > 0) {
                const hasPaymentCredit = existingCredits.some(c => c.type === 'payment' && !c.description?.includes('Crédito restaurado'));
                if (!hasPaymentCredit) {
                  const currentBalance = await storage.getPatientCreditBalance(appointment.clientId!, appointment.clinicId || undefined);
                  const newBalance = currentBalance + paymentAmount;
                  let creditDescription = `Consulta cancelada - ${appointment.doctor} - ${appointment.date}`;
                  if (appointment.paymentType === 'convenio' && appointment.convenioId) {
                    const convenio = await storage.getConvenio(appointment.convenioId, clinicId);
                    if (convenio?.discountPercentage) {
                      const convPct = parseFloat(String(convenio.discountPercentage));
                      const patientPct = Math.round((100 - convPct) * 100) / 100;
                      creditDescription = `Consulta cancelada (${patientPct}% paciente) - ${appointment.doctor} - ${appointment.date}`;
                    }
                  }
                  await storage.createPatientCredit({
                    clinicId: appointment.clinicId,
                    clientId: appointment.clientId!,
                    appointmentId: appointment.id,
                    type: 'payment',
                    amount: String(paymentAmount),
                    balance: String(newBalance),
                    description: creditDescription,
                    paymentMethod: appointment.paymentMethod,
                  });
                  console.log(`[Credits] Created credit of R$${paymentAmount} for patient ${appointment.clientId} (cancelled paid appointment)`);
                }
              }
            }
          });
        } catch (creditError) {
          console.error('[Credits] Error handling cancellation credits:', creditError);
        }
      }
      
      // If status changed to 'calling', notify the patient via WhatsApp.
      // - presencial: pede que se dirija à recepção
      // - telemedicina: envia o link da sala de vídeo
      // A dedupe (lock + recent message check) é feita dentro de sendCallingNotification.
      if (req.body.status === 'calling' && originalAppointment.status !== 'calling') {
        // fire-and-forget: não bloqueia a resposta
        (async () => {
          try {
            const result = await sendCallingNotification(storage, {
              id: appointment.id,
              clinicId: appointment.clinicId,
              patientName: appointment.patientName,
              patientPhone: appointment.patientPhone,
              date: appointment.date,
              time: appointment.time,
              doctor: appointment.doctor,
              attendanceType: appointment.attendanceType,
              telemedicineRoomId: appointment.telemedicineRoomId,
            });
            if (!result.success && !result.skipped) {
              console.warn(`[WhatsApp Calling] Falha ao notificar paciente ${appointment.patientName}: ${result.error}`);
            }
          } catch (err) {
            console.error('[WhatsApp Calling] Erro inesperado:', err);
          }
        })();
      }

      // If appointment was cancelled, check for waiting list entries
      if (req.body.status === 'cancelled' && originalAppointment.status !== 'cancelled') {
        const teamMembers = await storage.getTeamMembers();
        const doctor = teamMembers.find(m => m.name === appointment.doctor);
        if (doctor) {
          const createdNotifications = await storage.checkAndCreateWaitlistNotifications(doctor.id, appointment.date, appointment.time);
          for (const notification of createdNotifications) {
            try {
              const acquired = await sendingNotifications.add(notification.id);
              if (!acquired) continue;
              console.log(`[WhatsApp Auto] Sending to ${notification.patientName} (${notification.contactPhone}) for slot ${appointment.date} ${appointment.time}`);
              const clinicId = req.session.user?.clinicId;
              await processWaitlistNotification(storage, notification, clinicId);
              await sendingNotifications.delete(notification.id);
            } catch (whatsappError) {
              await sendingNotifications.delete(notification.id);
              console.error("[WhatsApp Auto] Error:", whatsappError);
            }
          }
        }
      }
      
      // Cash register integration: auto-register payment entries when cash register is open
      const cashClinicId = appointment.clinicId || clinicId;
      if (cashClinicId) {
        try {
          const openCashSession = await storage.getOpenCashSession(cashClinicId);
          if (openCashSession) {
            const userName = req.session.user?.name || req.session.user?.username || 'Sistema';
            const paymentAmount = parseFloat(String(appointment.paymentAmount || '0'));
            const PAYMENT_LABELS: Record<string, string> = {
              dinheiro: 'Dinheiro', credito: 'Cartão Crédito', debito: 'Cartão Débito', pix: 'PIX',
              credito_paciente: 'Crédito Paciente', cortesia: 'Cortesia',
              pix_online: 'PIX Online', credito_online: 'Crédito Online', debito_online: 'Débito Online',
            };
            const methodLabel = PAYMENT_LABELS[appointment.paymentMethod || ''] || appointment.paymentMethod || '';

            // 1) Payment registered (not credit-based) => entry in cash register
            if (updateData.paymentStatus === 'paid' && originalAppointment.paymentStatus !== 'paid' && paymentAmount > 0) {
              const isCredit = (appointment.paymentMethod === 'credito_paciente' || appointment.paymentMethod === 'credito');
              const notesCreditFull = (appointment.notes || '').includes('[Crédito] Consulta coberta integralmente');
              if (!isCredit && !notesCreditFull) {
                await storage.createCashTransaction({
                  clinicId: cashClinicId,
                  sessionId: openCashSession.id,
                  type: 'entry',
                  amount: String(paymentAmount),
                  description: `${appointment.patientName} - ${appointment.doctor} (${methodLabel})`,
                  category: 'pagamento_consulta',
                  createdBy: userName,
                  paymentMethod: appointment.paymentMethod,
                  appointmentId: appointment.id,
                });
                console.log(`[CashRegister] Auto-entry R$${paymentAmount} for appointment ${appointment.id}`);
              }
            }

            // 2) Cancellation of paid appointment => withdrawal (credit given to patient)
            // Entry + Withdrawal cancel out, showing full history but correct balance
            if (updateData.status === 'cancelled' && originalAppointment.status !== 'cancelled' 
                && appointment.paymentStatus === 'paid' && paymentAmount > 0 && appointment.clientId) {
              const wasPaidWithCredit = (appointment.paymentMethod === 'credito_paciente' || appointment.paymentMethod === 'credito')
                || (appointment.notes || '').includes('[Crédito] Consulta coberta integralmente');
              if (!wasPaidWithCredit) {
                await storage.createCashTransaction({
                  clinicId: cashClinicId,
                  sessionId: openCashSession.id,
                  type: 'withdrawal',
                  amount: String(paymentAmount),
                  description: `Crédito gerado (cancelamento) - ${appointment.patientName} - ${appointment.doctor}`,
                  category: 'credito_paciente',
                  createdBy: userName,
                  appointmentId: appointment.id,
                });
                console.log(`[CashRegister] Auto-withdrawal R$${paymentAmount} for credit (cancelled apt ${appointment.id})`);
              }
            }

            // 3) Refund => withdrawal
            if (updateData.paymentStatus === 'refunded' && originalAppointment.paymentStatus !== 'refunded' && paymentAmount > 0) {
              await storage.createCashTransaction({
                clinicId: cashClinicId,
                sessionId: openCashSession.id,
                type: 'withdrawal',
                amount: String(paymentAmount),
                description: `Estorno - ${appointment.patientName} - ${appointment.doctor} (${methodLabel})`,
                category: 'estorno',
                createdBy: userName,
                appointmentId: appointment.id,
              });
              console.log(`[CashRegister] Auto-withdrawal R$${paymentAmount} for refund (apt ${appointment.id})`);
            }
          }
        } catch (cashError) {
          console.error('[CashRegister] Error auto-registering transaction:', cashError);
        }
      }

      emitUpdate('appointments:updated');
      invalidateDashboardCache(clinicId);
      res.json(appointment);
    } catch (error) {
      console.error("Error updating appointment:", error);
      res.status(500).json({ error: "Erro ao atualizar agendamento" });
    }
  });

  app.post("/api/appointments/:id/checkout", async (req, res) => {
    try {
      const checkoutClinicId = req.session.user?.clinicId;
      const appointment = await storage.getAppointment(req.params.id, checkoutClinicId);
      if (!appointment) {
        if (checkoutClinicId) auditSuspiciousAccess(req, "appointments", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }

      if (appointment.paymentStatus === 'paid') {
        return res.status(400).json({ error: "Este agendamento já foi pago" });
      }

      const clinicId = appointment.clinicId || req.session.user?.clinicId;
      if (!clinicId) {
        return res.status(400).json({ error: "Clínica não encontrada" });
      }

      const clinic = await storage.getClinic(clinicId);
      if (!clinic) {
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }

      if (!clinic.moduleOnlinePayments) {
        return res.status(400).json({ message: 'Esta clínica não aceita pagamentos online' });
      }

      let unitAmount = 10000;
      if (appointment.paymentAmount) {
        const parsed = parseFloat(String(appointment.paymentAmount));
        if (!isNaN(parsed) && parsed > 0) {
          unitAmount = Math.round(parsed * 100);
        }
      } else {
        const teamMembers = await storage.getTeamMembers();
        const doctor = teamMembers.find(m => m.name === appointment.doctor);
        if (doctor?.consultationPrice) {
          const price = parseFloat(String(doctor.consultationPrice));
          if (!isNaN(price) && price > 0) {
            unitAmount = Math.round(price * 100);
          }
        }
      }

      const { getUncachableStripeClient } = await import('../stripeClient');
      const { buildConnectCheckoutExtras, StripeConnectNotReady } = await import('../utils/stripe-connect-fee');
      const stripe = await getUncachableStripeClient();

      const customDomain = process.env.CUSTOM_DOMAIN;
      const baseUrl = customDomain ? `https://${customDomain}` : `https://${process.env.REPLIT_DOMAINS?.split(',')[0]}`;

      let connectExtras: any;
      try {
        connectExtras = buildConnectCheckoutExtras(clinic, unitAmount);
      } catch (e) {
        if (e instanceof StripeConnectNotReady) {
          return res.status(400).json({ message: e.reason });
        }
        throw e;
      }

      const checkoutParams: any = {
        locale: 'pt-BR',
        payment_method_types: ['card', 'pix'],
        line_items: [{
          price_data: {
            currency: 'brl',
            product_data: {
              name: `Consulta - ${appointment.doctor}`,
              description: `${appointment.specialty || 'Consulta'} em ${appointment.date} às ${appointment.time}`,
            },
            unit_amount: unitAmount,
          },
          quantity: 1,
        }],
        mode: 'payment',
        success_url: `${baseUrl}/pagamento-confirmado?session_id={CHECKOUT_SESSION_ID}&appointment_id=${appointment.id}`,
        cancel_url: `${baseUrl}`,
        metadata: {
          appointmentId: appointment.id,
          clinicId,
          type: 'appointment_payment',
        },
        expires_at: Math.floor(Date.now() / 1000) + 3600,
        ...connectExtras,
      };

      let session;
      try {
        session = await stripe.checkout.sessions.create(checkoutParams);
      } catch (pixError: any) {
        if (pixError.message?.includes('pix')) {
          checkoutParams.payment_method_types = ['card'];
          session = await stripe.checkout.sessions.create(checkoutParams);
        } else {
          throw pixError;
        }
      }

      res.json({ url: session.url });
    } catch (error: any) {
      console.error("Error creating appointment checkout:", error);
      res.status(500).json({ error: "Erro ao criar sessão de pagamento" });
    }
  });

  // DELETE /api/appointments/:id - Delete appointment
  app.delete("/api/appointments/:id", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      // Get the appointment before deleting to trigger waitlist notifications
      const appointment = await storage.getAppointment(req.params.id, clinicId);
      if (!appointment) {
        if (clinicId) auditSuspiciousAccess(req, "appointments", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      
      const success = await storage.deleteAppointment(req.params.id, clinicId);
      if (!success) {
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      audit(req, "DELETE", "appointments", req.params.id, { oldData: appointment as any });
      
      // Check for waiting list entries that could take this slot
      if (appointment.status !== 'cancelled' && appointment.status !== 'completed') {
        const teamMembers = await storage.getTeamMembers();
        const doctor = teamMembers.find(m => m.name === appointment.doctor);
        if (doctor) {
          const createdNotifications = await storage.checkAndCreateWaitlistNotifications(doctor.id, appointment.date, appointment.time);
          for (const notification of createdNotifications) {
            try {
              const acquired = await sendingNotifications.add(notification.id);
              if (!acquired) continue;
              console.log(`[WhatsApp Auto] Sending to ${notification.patientName} (${notification.contactPhone}) for slot ${appointment.date} ${appointment.time}`);
              const clinicId = req.session.user?.clinicId;
              await processWaitlistNotification(storage, notification, clinicId);
              await sendingNotifications.delete(notification.id);
            } catch (whatsappError) {
              await sendingNotifications.delete(notification.id);
              console.error("[WhatsApp Auto] Error:", whatsappError);
            }
          }
        }
      }
      
      emitUpdate('appointments:deleted');
      invalidateDashboardCache(clinicId);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting appointment:", error);
      res.status(500).json({ error: "Erro ao excluir agendamento" });
    }
  });

  // Trigger waitlist check when appointment is cancelled
  app.post("/api/appointments/:id/cancel", async (req, res) => {
    try {
      const clinicId = req.session.user?.clinicId;
      const appointment = await storage.getAppointment(req.params.id, clinicId);
      if (!appointment) {
        if (clinicId) auditSuspiciousAccess(req, "appointments", req.params.id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      
      // Get the doctor to find their ID
      const teamMembers = await storage.getTeamMembers(clinicId);
      const doctor = teamMembers.find(m => m.name === appointment.doctor);
      
      const updated = await storage.updateAppointment(req.params.id, { status: 'cancelled' }, clinicId);
      audit(req, "UPDATE", "appointments", req.params.id, {
        oldData: { status: appointment.status },
        newData: { status: "cancelled" },
        metadata: { action: "cancel" },
      });
      
      // Check for waiting list entries that could take this slot
      if (doctor) {
        const createdNotifications = await storage.checkAndCreateWaitlistNotifications(doctor.id, appointment.date, appointment.time);
        for (const notification of createdNotifications) {
          try {
            const acquired = await sendingNotifications.add(notification.id);
            if (!acquired) continue;
            console.log(`[WhatsApp Auto] Sending to ${notification.patientName} (${notification.contactPhone}) for slot ${appointment.date} ${appointment.time}`);
            await processWaitlistNotification(storage, notification, clinicId);
            await sendingNotifications.delete(notification.id);
          } catch (whatsappError) {
            await sendingNotifications.delete(notification.id);
            console.error("[WhatsApp Auto] Error:", whatsappError);
          }
        }
      }
      
      emitUpdate('appointments:updated');
      res.json(updated);
    } catch (error) {
      console.error("Error cancelling appointment:", error);
      res.status(500).json({ error: "Failed to cancel appointment" });
    }
  });

  app.patch("/api/appointments/:id/recall", async (req, res) => {
    if (!req.session?.user) return res.status(401).json({ error: "Not authenticated" });
    try {
      const { id } = req.params;
      const clinicId = req.session.user.clinicId;
      const existing = await storage.getAppointment(id, clinicId);
      if (!existing) {
        if (clinicId) auditSuspiciousAccess(req, "appointments", id, "OWNERSHIP_FAILED");
        return res.status(404).json(RESOURCE_NOT_FOUND);
      }
      const currentCount = existing.callingCount || 1;
      const updated = await storage.updateAppointment(id, { callingCount: currentCount + 1 });
      const io = req.app.get('io');
      if (io) {
        io.emit('appointments:updated');
      }
      res.json(updated);
    } catch (error) {
      console.error("Error recalling patient:", error);
      res.status(500).json({ error: "Erro ao rechamar paciente" });
    }
  });
}

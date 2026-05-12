import type { Express, Request, Response } from "express";
import { storage } from "../storage";
import { emitUpdate } from "../index";
import { publicLimiter } from "../middleware/rate-limiter";
import { z } from "zod";
import { generateResponseHtml, generateCancelFormHtml, generateSlug } from "./shared";
import { sendNewAppointmentNotification, sendConfirmationNotification } from "../whatsapp-service";
import { verifyCheckinToken } from "../middleware/checkin-token";
import { insertAppointmentSchema } from "@shared/schema";
import { isPublicBookingEnabled, isMaintenanceMode } from "../feature-flags";

export function registerPublicRoutes(app: Express) {
  app.use("/api/public", publicLimiter);

  app.get("/api/public/clinic/:clinicId", async (req, res) => {
    try {
      const clinic = await storage.getClinic(req.params.clinicId);
      if (!clinic || clinic.status !== 'active') {
        return res.status(404).json({ error: "Clínica não encontrada" });
      }
      let clinicSlug = clinic.slug;
      if (!clinicSlug && clinic.name) {
        clinicSlug = generateSlug(clinic.name);
        await storage.updateClinic(clinic.id, { slug: clinicSlug });
      }
      res.json({
        id: clinic.id,
        name: clinic.name,
        slug: clinicSlug,
        logo: clinic.logo,
        phone: clinic.phone,
        address: clinic.address,
        addressNumber: clinic.addressNumber,
        city: clinic.city,
        state: clinic.state,
        moduleTelemedicine: clinic.moduleTelemedicine ?? true,
        moduleOnlinePayments: clinic.moduleOnlinePayments ?? false,
      });
    } catch (error) {
      console.error("Error fetching public clinic:", error);
      res.status(500).json({ error: "Erro ao buscar dados da clínica" });
    }
  });

  app.get("/api/public/clinic-by-slug/:slug", async (req, res) => {
    try {
      const param = req.params.slug;
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(param);
      let clinic;
      if (isUuid) {
        clinic = await storage.getClinic(param);
      } else {
        clinic = await storage.getClinicBySlug(param);
      }
      if (!clinic || clinic.status !== 'active') {
        return res.status(404).json({ error: "Clínica não encontrada" });
      }
      let clinicSlug = clinic.slug;
      if (!clinicSlug && clinic.name) {
        clinicSlug = generateSlug(clinic.name);
        await storage.updateClinic(clinic.id, { slug: clinicSlug });
      }
      res.json({
        id: clinic.id,
        name: clinic.name,
        slug: clinicSlug,
        logo: clinic.logo,
        phone: clinic.phone,
        address: clinic.address,
        addressNumber: clinic.addressNumber,
        city: clinic.city,
        state: clinic.state,
        moduleTelemedicine: clinic.moduleTelemedicine ?? true,
        moduleOnlinePayments: clinic.moduleOnlinePayments ?? false,
      });
    } catch (error) {
      console.error("Error fetching public clinic by slug:", error);
      res.status(500).json({ error: "Erro ao buscar dados da clínica" });
    }
  });

  app.get("/api/public/team/:clinicId", async (req, res) => {
    try {
      const clinic = await storage.getClinic(req.params.clinicId);
      if (!clinic || clinic.status !== 'active') {
        return res.status(404).json({ error: "Clínica não encontrada" });
      }
      const members = await storage.getTeamMembers(req.params.clinicId, true);
      const { getRatingAggregatesByDoctorIds } = await import("./team");
      const ratingMap = await getRatingAggregatesByDoctorIds(members.map(m => m.id));
      const publicMembers = members.map(m => {
        const r = ratingMap.get(m.id);
        return {
          id: m.id,
          name: m.name,
          specialties: m.specialties,
          specialtyDurations: m.specialtyDurations,
          avatar: m.avatar,
          consultationPrice: m.consultationPrice,
          attendsInPerson: m.attendsInPerson,
          attendsTelemedicine: m.attendsTelemedicine,
          workDays: m.workDays,
          acceptedConvenios: m.acceptedConvenios,
          ratingAvg: r?.avg ?? 0,
          ratingCount: r?.count ?? 0,
        };
      });
      res.json(publicMembers);
    } catch (error) {
      console.error("Error fetching public team:", error);
      res.status(500).json({ error: "Erro ao buscar equipe" });
    }
  });

  app.get("/api/public/convenios/:clinicId", async (req, res) => {
    try {
      const clinic = await storage.getClinic(req.params.clinicId);
      if (!clinic || clinic.status !== 'active') {
        return res.status(404).json({ error: "Clínica não encontrada" });
      }
      const convenios = await storage.getConvenios(req.params.clinicId);
      const activeConvenios = convenios.filter(c => c.isActive);
      const publicConvenios = activeConvenios.map(c => ({
        id: c.id,
        name: c.name,
        discountPercentage: c.discountPercentage,
      }));
      res.json(publicConvenios);
    } catch (error) {
      console.error("Error fetching public convenios:", error);
      res.status(500).json({ error: "Erro ao buscar convênios" });
    }
  });

  app.post("/api/public/waitlist", async (req, res) => {
    try {
      const { clinicId, patientName, contactPhone, doctorId, doctorName, specialty, acceptAnyDoctor, preferredWeekdays, preferredTimeStart, preferredTimeEnd, attendanceType } = req.body;
      if (!clinicId || !patientName || !contactPhone || !doctorId || !doctorName) {
        return res.status(400).json({ error: "Campos obrigatórios: clinicId, patientName, contactPhone, doctorId, doctorName" });
      }
      const clinic = await storage.getClinic(clinicId);
      if (!clinic || clinic.status !== 'active') {
        return res.status(404).json({ error: "Clínica não encontrada" });
      }
      const entry = await storage.createWaitingListEntry({
        clinicId,
        patientName,
        contactPhone,
        doctorId,
        doctorName,
        specialty: specialty || undefined,
        acceptAnyDoctor: acceptAnyDoctor || false,
        preferredDates: [],
        preferredWeekdays: preferredWeekdays || undefined,
        preferredTimeStart: preferredTimeStart || undefined,
        preferredTimeEnd: preferredTimeEnd || undefined,
        attendanceType: attendanceType || 'presencial',
        status: 'waiting',
      });
      emitUpdate('waitlist:created');
      res.status(201).json(entry);
    } catch (error) {
      console.error("Error creating public waitlist entry:", error);
      res.status(500).json({ error: "Erro ao adicionar à lista de espera" });
    }
  });

  app.get("/api/public/availability", async (req, res) => {
    try {
      const { doctorId, date, duration } = req.query;
      if (!doctorId || !date) {
        return res.status(400).json({ error: "doctorId e date são obrigatórios" });
      }
      let durationMinutes = duration ? parseInt(duration as string) : 30;
      if (isNaN(durationMinutes) || durationMinutes < 5 || durationMinutes > 480) {
        durationMinutes = 30;
      }
      const availability = await storage.getDoctorAvailability(doctorId as string, date as string, durationMinutes);
      res.json(availability);
    } catch (error) {
      console.error("Error fetching public availability:", error);
      res.status(500).json({ error: "Erro ao buscar disponibilidade" });
    }
  });

  app.post("/api/public/appointments", async (req, res) => {
    try {
      if (isMaintenanceMode()) {
        return res.status(503).json({ error: "Sistema em manutenção. Tente novamente em alguns minutos." });
      }
      if (!isPublicBookingEnabled()) {
        return res.status(503).json({ error: "Agendamento online temporariamente indisponível." });
      }
      const { clinicId } = req.body;
      if (!clinicId) {
        return res.status(400).json({ error: "clinicId é obrigatório" });
      }
      const clinic = await storage.getClinic(clinicId);
      if (!clinic || clinic.status !== 'active') {
        return res.status(404).json({ error: "Clínica não encontrada" });
      }
      
      let clientId = req.body.clientId;
      if (!clientId && req.body.patientName) {
        let birthDate: string | null = null;
        if (req.body.patientAge) {
          const age = parseInt(req.body.patientAge);
          if (!isNaN(age)) {
            const birthYear = new Date().getFullYear() - age;
            birthDate = `${birthYear}-01-01`;
          }
        }
        
        const existingClient = await storage.findClientByNameOrPhone(
          req.body.patientName, 
          req.body.patientPhone || undefined,
          clinicId
        );
        
        if (existingClient) {
          clientId = existingClient.id;
          const clientUpdates: any = {};
          if (req.body.convenioId && !existingClient.convenioId) clientUpdates.convenioId = req.body.convenioId;
          if (req.body.convenioNumber && !existingClient.convenioNumber) clientUpdates.convenioNumber = req.body.convenioNumber;
          if (req.body.patientCpf && !existingClient.cpf) clientUpdates.cpf = req.body.patientCpf.replace(/\D/g, '');
          if (req.body.patientPhone && !existingClient.phone) clientUpdates.phone = req.body.patientPhone;
          if (Object.keys(clientUpdates).length > 0) {
            await storage.updateClient(existingClient.id, clientUpdates);
          }
        } else {
          const clientResponse = await storage.createClient({
            fullName: req.body.patientName,
            phone: req.body.patientPhone || null,
            birthDate: birthDate,
            clinicId: clinicId,
            cpf: req.body.patientCpf ? req.body.patientCpf.replace(/\D/g, '') : null,
            convenioId: req.body.convenioId || null,
            convenioNumber: req.body.convenioNumber || null,
          });
          clientId = clientResponse.id;
        }
      }
      
      const telemedicineRoomId = req.body.attendanceType === 'telemedicina'
        ? `vissmed-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`
        : null;

      const appointmentData = {
        clinicId,
        clientId,
        patientName: req.body.patientName,
        patientPhone: req.body.patientPhone || null,
        patientAge: req.body.patientAge ? parseInt(req.body.patientAge) : null,
        date: req.body.date,
        time: req.body.time,
        duration: req.body.duration || 30,
        type: req.body.type || 'consultation',
        status: 'scheduled',
        doctor: req.body.doctor,
        specialty: req.body.specialty || null,
        attendanceType: req.body.attendanceType || 'presencial',
        paymentType: req.body.paymentType || 'particular',
        paymentStatus: 'pending',
        convenioId: req.body.convenioId || null,
        convenioNumber: req.body.convenioNumber || null,
        telemedicineRoomId,
        source: 'online',
        notes: req.body.notes || null,
      };

      if (appointmentData.doctor && appointmentData.date && appointmentData.time) {
        const teamMembers = await storage.getTeamMembers();
        const doctor = teamMembers.find(m => m.name === appointmentData.doctor);
        if (doctor) {
          const isDuringBreak = await storage.isTimeDuringBreak(doctor.id, appointmentData.date, appointmentData.time);
          if (isDuringBreak) {
            return res.status(400).json({ error: "Este horário está durante uma pausa programada do médico. Escolha outro horário." });
          }
        }
      }

      const validatedData = insertAppointmentSchema.parse(appointmentData);
      const appointment = await storage.createAppointment(validatedData);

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
        }).catch(err => console.error("[WhatsApp] Error sending new appointment notification:", err));
      }

      res.status(201).json(appointment);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Dados de agendamento inválidos", details: error.errors });
      }
      console.error("Error creating public appointment:", error);
      res.status(500).json({ error: "Erro ao criar agendamento" });
    }
  });

  app.post("/api/public/checkout-telemedicine", async (req, res) => {
    try {
      if (isMaintenanceMode()) {
        return res.status(503).json({ error: "Sistema em manutenção. Tente novamente em alguns minutos." });
      }
      if (!isPublicBookingEnabled()) {
        return res.status(503).json({ error: "Agendamento online temporariamente indisponível." });
      }
      const { clinicId, patientName, patientPhone, patientAge, date, time, duration, type, doctor, specialty, attendanceType, paymentType, convenioId, convenioNumber, notes, consultationPrice } = req.body;

      if (!clinicId || !patientName || !date || !time || !doctor) {
        return res.status(400).json({ error: "Dados obrigatórios ausentes" });
      }

      const clinic = await storage.getClinic(clinicId);
      if (!clinic || clinic.status !== 'active') {
        return res.status(404).json({ error: "Clínica não encontrada" });
      }

      if (!clinic.moduleOnlinePayments) {
        return res.status(400).json({ message: 'Esta clínica não aceita pagamentos online' });
      }

      let clientId = req.body.clientId;
      if (!clientId && patientName) {
        let birthDate: string | null = null;
        if (patientAge) {
          const age = parseInt(patientAge);
          if (!isNaN(age)) {
            const birthYear = new Date().getFullYear() - age;
            birthDate = `${birthYear}-01-01`;
          }
        }

        const existingClient = await storage.findClientByNameOrPhone(
          patientName,
          patientPhone || undefined,
          clinicId
        );

        if (existingClient) {
          clientId = existingClient.id;
        } else {
          const clientResponse = await storage.createClient({
            fullName: patientName,
            phone: patientPhone || null,
            birthDate: birthDate,
            clinicId: clinicId,
            convenioId: convenioId || null,
            convenioNumber: convenioNumber || null,
          });
          clientId = clientResponse.id;
        }
      }

      const telemedicineRoomId = `vissmed-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;

      const appointmentPayload = {
        clinicId,
        clientId,
        patientName,
        patientPhone: patientPhone || null,
        patientAge: patientAge ? parseInt(patientAge) : null,
        date,
        time,
        duration: duration || 30,
        type: type || 'consultation',
        status: 'scheduled',
        doctor,
        specialty: specialty || null,
        attendanceType: attendanceType || 'telemedicina',
        paymentType: paymentType || 'particular',
        paymentStatus: 'pending',
        paymentMethod: null,
        convenioId: convenioId || null,
        convenioNumber: convenioNumber || null,
        telemedicineRoomId: attendanceType === 'telemedicina' ? telemedicineRoomId : null,
        source: 'online',
        notes: notes || null,
      };

      const pending = await storage.createPendingTelemedicine({
        clinicId,
        appointmentData: JSON.stringify(appointmentPayload),
        status: 'pending',
      });

      let unitAmount = 10000;
      if (consultationPrice) {
        const parsed = parseFloat(consultationPrice);
        if (!isNaN(parsed) && parsed > 0) {
          unitAmount = Math.round(parsed * 100);
        }
      }

      const { getUncachableStripeClient } = await import('../stripeClient');
      const stripe = await getUncachableStripeClient();

      const customDomain = process.env.CUSTOM_DOMAIN;
      const baseUrl = customDomain ? `https://${customDomain}` : `https://${process.env.REPLIT_DOMAINS?.split(',')[0]}`;

      const checkoutParams: any = {
        locale: 'pt-BR',
        payment_method_types: ['card', 'pix'],
        line_items: [{
          price_data: {
            currency: 'brl',
            product_data: {
              name: `${attendanceType === 'telemedicina' ? 'Consulta Telemedicina' : 'Consulta'} - ${doctor}`,
              description: `${specialty || 'Consulta'} em ${date} às ${time}`,
            },
            unit_amount: unitAmount,
          },
          quantity: 1,
        }],
        mode: 'payment',
        success_url: `${baseUrl}/pagamento-confirmado?session_id={CHECKOUT_SESSION_ID}&pending_id=${pending.id}`,
        cancel_url: `${baseUrl}/agendar/${clinic.slug || clinicId}?cancelled=true`,
        metadata: {
          pendingTelemedicineId: pending.id,
          clinicId,
        },
        expires_at: Math.floor(Date.now() / 1000) + 3600,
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

      await storage.updatePendingTelemedicineSessionId(pending.id, session.id!);

      res.json({ url: session.url });
    } catch (error: any) {
      console.error("Error creating telemedicine checkout:", error);
      res.status(500).json({ error: "Erro ao criar sessão de pagamento" });
    }
  });

  app.get("/api/public/appointment-payment-status/:id", async (req, res) => {
    try {
      const sessionId = req.query.session_id as string;
      if (!sessionId) {
        return res.status(400).json({ error: "session_id é obrigatório" });
      }
      const pending = await storage.getPendingTelemedicineBySessionId(sessionId);
      if (!pending) {
        return res.status(404).json({ error: "Não encontrado" });
      }
      const appointment = await storage.getAppointment(req.params.id);
      if (!appointment || appointment.clinicId !== pending.clinicId) {
        return res.status(404).json({ error: "Não encontrado" });
      }
      res.json({ paid: appointment.paymentStatus === 'paid' });
    } catch (error) {
      res.status(500).json({ error: "Erro interno" });
    }
  });

  app.get("/api/public/pending-telemedicine/:id", async (req, res) => {
    try {
      const sessionId = req.query.session_id as string;
      if (!sessionId) {
        return res.status(400).json({ error: "session_id é obrigatório" });
      }
      const pending = await storage.getPendingTelemedicine(req.params.id);
      if (!pending) {
        return res.status(404).json({ error: "Não encontrado" });
      }
      if (pending.stripeSessionId && sessionId !== pending.stripeSessionId) {
        return res.status(403).json({ error: "Acesso negado" });
      }
      const data = JSON.parse(pending.appointmentData);
      res.json({
        status: pending.status,
        appointmentData: {
          doctor: data.doctor,
          specialty: data.specialty,
          date: data.date,
          time: data.time,
          attendanceType: data.attendanceType,
        }
      });
    } catch (error) {
      console.error("Error fetching pending telemedicine:", error);
      res.status(500).json({ error: "Erro interno" });
    }
  });

  app.get("/confirmar-agenda", async (req, res) => {
    const id = req.query.id as string;
    if (!id) {
      return res.send(generateResponseHtml("error", "Link inválido", "O link não contém as informações necessárias."));
    }

    try {
      const notification = await storage.getNotification(id);

      if (notification) {
        if (notification.status === 'confirmed') {
          const [y, m, d] = notification.availableDate.split("-");
          return res.send(generateResponseHtml("info", "Já confirmado", `Sua consulta para ${d}/${m}/${y} às ${notification.availableTime} com ${notification.doctorName} já estava confirmada.`));
        }

        if (notification.status === 'dismissed') {
          return res.send(generateResponseHtml("info", "Cancelado anteriormente", "Esta vaga já foi cancelada anteriormente."));
        }

        const existingAppointments = await storage.getAppointments(
          notification.clinicId || undefined,
          notification.availableDate,
          notification.doctorName
        );
        const slotTaken = existingAppointments.some(
          a => a.time === notification.availableTime && 
               a.status !== 'cancelled'
        );

        if (slotTaken) {
          await storage.updateNotification(id, { status: 'dismissed', resolvedAt: new Date() } as any);
          return res.send(generateResponseHtml("error", "Horário indisponível", "Infelizmente este horário já foi preenchido por outro paciente."));
        }

        const waitlistEntry = await storage.getWaitingListEntry(notification.waitingListId);
        const client = waitlistEntry ? await storage.findClientByNameOrPhone(notification.patientName, notification.contactPhone, notification.clinicId || undefined) : null;

        const confirmAttendanceType = waitlistEntry?.attendanceType || 'presencial';
        const newAppointment = await storage.createAppointment({
          clinicId: notification.clinicId || undefined,
          clientId: client?.id || undefined,
          patientName: notification.patientName,
          patientPhone: notification.contactPhone,
          date: notification.availableDate,
          time: notification.availableTime,
          duration: 30,
          type: "consultation",
          attendanceType: confirmAttendanceType,
          telemedicineRoomId: confirmAttendanceType === 'telemedicina'
            ? `vissmed-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`
            : undefined,
          status: "confirmed",
          doctor: notification.doctorName,
          specialty: notification.specialty || undefined,
          confirmationChannel: "whatsapp",
          notes: "Agendado via confirmação WhatsApp (lista de espera)",
        });

        await storage.confirmNotification(id);

        const dismissed = await storage.dismissNotificationsForSlot(
          notification.doctorName, notification.availableDate, notification.availableTime, id, notification.clinicId || undefined
        );
        if (dismissed > 0) {
          console.log(`[Waitlist] Auto-dismissed ${dismissed} other notification(s) for slot ${notification.doctorName} ${notification.availableDate} ${notification.availableTime}`);
        }

        if (notification.waitingListId) {
          await storage.updateWaitingListEntry(notification.waitingListId, { status: 'scheduled' });
        }

        const whatsappMsg = await storage.getWhatsappMessageByNotificationId(id);
        if (whatsappMsg) {
          await storage.updateWhatsappMessage(whatsappMsg.id, { confirmedAt: new Date() });
        }

        emitUpdate('appointments:updated');
        emitUpdate('notifications:updated');

        const [y, m, d] = notification.availableDate.split("-");
        return res.send(generateResponseHtml(
          "success",
          "Consulta confirmada!",
          `Sua consulta foi agendada com sucesso.<br><br>
          <strong>Médico:</strong> ${notification.doctorName}<br>
          <strong>Especialidade:</strong> ${notification.specialty || '-'}<br>
          <strong>Data:</strong> ${d}/${m}/${y}<br>
          <strong>Horário:</strong> ${notification.availableTime}<br><br>
          Obrigado por confirmar!`
        ));
      }

      const appointment = await storage.getAppointment(id);
      if (appointment) {
        if (appointment.status === 'cancelled') {
          return res.send(generateResponseHtml("info", "Já cancelado", "Esta consulta já foi cancelada anteriormente."));
        }
        if (appointment.status === 'completed' || appointment.status === 'in-progress') {
          return res.send(generateResponseHtml("info", "Consulta realizada", "Esta consulta já foi realizada ou está em andamento."));
        }
        if (appointment.status === 'confirmed') {
          const [y, m, d] = appointment.date.split("-");
          const formattedDate = `${d}/${m}/${y}`;
          return res.send(generateResponseHtml("info", "Já confirmado", `Sua consulta para ${formattedDate} às ${appointment.time} com ${appointment.doctor} já estava confirmada.`));
        }

        await storage.updateAppointment(id, { status: 'confirmed' });

        const sentConfirmation = await storage.getSentConfirmationByAppointment(id);
        if (sentConfirmation) {
          await storage.updateSentConfirmation(sentConfirmation.id, {
            status: 'confirmed',
            confirmedAt: new Date(),
          });
        }

        emitUpdate('appointments:updated');

        const [y, m, d] = appointment.date.split("-");
        const formattedDate = `${d}/${m}/${y}`;

        return res.send(generateResponseHtml(
          "success",
          "Consulta Confirmada!",
          `Sua consulta para ${formattedDate} às ${appointment.time} com ${appointment.doctor} foi confirmada com sucesso.`
        ));
      }

      return res.send(generateResponseHtml("error", "Não encontrado", "Este link não é válido ou já expirou."));
    } catch (error) {
      console.error("Error confirming via WhatsApp link:", error);
      return res.send(generateResponseHtml("error", "Erro", "Ocorreu um erro ao processar sua confirmação. Tente novamente ou entre em contato com a clínica."));
    }
  });

  app.get("/cancelar-agenda", async (req, res) => {
    const id = req.query.id as string;
    if (!id) {
      return res.send(generateResponseHtml("error", "Link inválido", "O link não contém as informações necessárias."));
    }

    try {
      const notification = await storage.getNotification(id);

      if (notification) {
        if (notification.status === 'dismissed') {
          return res.send(generateResponseHtml("info", "Já cancelado", "Esta vaga já foi cancelada anteriormente."));
        }

        if (notification.status === 'confirmed') {
          return res.send(generateResponseHtml("info", "Já confirmado", "Esta consulta já foi confirmada. Para cancelar, entre em contato com a clínica."));
        }

        await storage.dismissNotification(id);

        if (notification.waitingListId) {
          const waitlistEntry = await storage.getWaitingListEntry(notification.waitingListId);
          if (waitlistEntry && (waitlistEntry.status === 'contacted' || waitlistEntry.status === 'waiting')) {
            await storage.updateWaitingListEntry(notification.waitingListId, { status: 'waiting' });
          }
        }

        emitUpdate('notifications:updated');

        return res.send(generateResponseHtml(
          "cancelled",
          "Vaga recusada",
          "Você recusou esta vaga. Você continuará na lista de espera e será notificado quando outro horário estiver disponível."
        ));
      }

      const appointment = await storage.getAppointment(id);
      if (appointment) {
        if (appointment.status === 'cancelled') {
          return res.send(generateResponseHtml("info", "Já cancelado", "Esta consulta já foi cancelada anteriormente."));
        }
        if (appointment.status === 'completed' || appointment.status === 'in-progress') {
          return res.send(generateResponseHtml("info", "Consulta realizada", "Esta consulta já foi realizada e não pode ser cancelada."));
        }

        const [y, m, d] = appointment.date.split("-");
        const formattedDate = `${d}/${m}/${y}`;

        return res.send(generateCancelFormHtml(id, appointment.patientName, formattedDate, appointment.time, appointment.doctor, appointment.specialty || ""));
      }

      return res.send(generateResponseHtml("error", "Não encontrado", "Este link não é válido ou já expirou."));
    } catch (error) {
      console.error("Error cancelling via WhatsApp link:", error);
      return res.send(generateResponseHtml("error", "Erro", "Ocorreu um erro ao processar sua solicitação. Tente novamente ou entre em contato com a clínica."));
    }
  });

  app.post("/api/cancel-appointment-reminder", async (req, res) => {
    const { appointmentId, reason } = req.body;
    if (!appointmentId) {
      return res.status(400).json({ error: "ID do agendamento é obrigatório" });
    }

    try {
      const appointment = await storage.getAppointment(appointmentId);
      if (!appointment) {
        return res.status(404).json({ error: "Agendamento não encontrado" });
      }

      if (appointment.status === 'cancelled') {
        return res.status(400).json({ error: "Consulta já cancelada" });
      }

      if (appointment.status === 'completed' || appointment.status === 'in-progress') {
        return res.status(400).json({ error: "Consulta já realizada" });
      }

      const cancelNote = reason ? `Cancelado pelo paciente via WhatsApp: ${reason}` : "Cancelado pelo paciente via WhatsApp";
      const existingNotes = appointment.notes ? `${appointment.notes}\n${cancelNote}` : cancelNote;

      await storage.updateAppointment(appointmentId, {
        status: 'cancelled',
        notes: existingNotes,
      });

      const sentReminders = await storage.getSentReminders(appointmentId);
      for (const sr of sentReminders) {
        if (sr.status === 'sent') {
          await storage.updateSentReminder(sr.id, {
            status: 'cancelled',
            cancelledAt: new Date(),
            cancelReason: reason || null,
          });
        }
      }

      const sentConfirmation = await storage.getSentConfirmationByAppointment(appointmentId);
      if (sentConfirmation) {
        await storage.updateSentConfirmation(sentConfirmation.id, {
          status: 'cancelled',
          cancelledAt: new Date(),
          cancelReason: reason || 'Cancelado pelo paciente',
        });
      }

      emitUpdate('appointments:updated');

      return res.json({ success: true });
    } catch (error) {
      console.error("Error cancelling appointment via reminder:", error);
      return res.status(500).json({ error: "Erro ao cancelar consulta" });
    }
  });

  app.get("/api/public/painel/:clinicId", async (req, res) => {
    try {
      const { clinicId } = req.params;
      const clinic = await storage.getClinic(clinicId);
      if (!clinic || clinic.status !== 'active') {
        return res.status(404).json({ error: "Não encontrado" });
      }
      const config = await storage.getTvPanelConfig(clinicId);
      if (!config) {
        return res.status(404).json({ error: "Painel não configurado" });
      }
      const clinicInfo = [{ name: clinic.name, logo: clinic.logo }];
      
      const today = new Date().toISOString().split('T')[0];
      const allAppointments = await storage.getAppointments(clinicId, today);
      const queueAppointments = allAppointments
        .filter(a => ['checkin', 'calling', 'in-progress'].includes(a.status))
        .map(a => ({
          id: a.id,
          patientName: a.patientName,
          doctor: a.doctor,
          specialty: a.specialty,
          time: a.time,
          status: a.status,
          callingRoom: a.callingRoom,
          callingCount: a.callingCount,
        }));

      const maskName = (name: string) => {
        const parts = name.trim().split(/\s+/);
        if (parts.length <= 1) return parts[0];
        return `${parts[0]} ${parts[1]}`;
      };

      res.json({
        config: config || null,
        clinic: clinicInfo[0] || null,
        queue: queueAppointments.map((apt, idx) => ({
          order: idx + 1,
          patientName: maskName(apt.patientName),
          doctor: apt.doctor,
          specialty: apt.specialty,
          time: apt.time,
          status: apt.status,
          callingRoom: apt.callingRoom,
          callingCount: apt.callingCount,
        })),
      });
    } catch (error) {
      console.error("Error fetching TV panel data:", error);
      res.status(500).json({ error: "Erro ao buscar dados do painel" });
    }
  });

  // Public check-in confirmation flow (link sent to patient via WhatsApp).
  // - GET  /api/public/checkin/:appointmentId?t=<hmac-token>  → renders confirm page (NO mutation,
  //   safe against link previews, antivirus and prefetch)
  // - POST /api/public/checkin/:appointmentId  with body { t: <token> } → mutates status to 'checkin'
  const renderCheckinPage = (
    res: Response,
    opts: {
      kind: 'confirm' | 'success' | 'already' | 'error';
      title: string;
      message: string;
      appointmentId?: string;
      token?: string;
    },
  ) => {
    const color = opts.kind === 'error' ? '#dc2626' : '#4a9f91';
    const icon = opts.kind === 'error' ? '!' : (opts.kind === 'confirm' ? '?' : '✓');
    const showButton = opts.kind === 'confirm' && opts.appointmentId && opts.token;
    const buttonHtml = showButton
      ? `<form method="POST" action="/api/public/checkin/${encodeURIComponent(opts.appointmentId!)}" style="margin-top:24px">
           <input type="hidden" name="t" value="${opts.token}" />
           <button type="submit" style="background:#4a9f91;color:#fff;border:0;padding:14px 32px;border-radius:9999px;font-size:16px;font-weight:600;cursor:pointer;width:100%">Confirmar chegada</button>
         </form>`
      : '';
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(`<!doctype html>
<html lang="pt-BR"><head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex,nofollow" />
  <meta name="referrer" content="no-referrer" />
  <title>${opts.title}</title>
  <style>
    *{box-sizing:border-box}
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#f8fafc;padding:24px}
    .card{background:#fff;max-width:420px;width:100%;border-radius:24px;padding:40px 28px;box-shadow:0 10px 40px rgba(0,0,0,.06);text-align:center}
    .icon{width:72px;height:72px;border-radius:50%;background:${color};color:#fff;display:flex;align-items:center;justify-content:center;margin:0 auto 20px;font-size:36px;font-weight:700}
    h1{margin:0 0 12px;font-size:22px;color:#0f172a}
    p{margin:0;color:#475569;line-height:1.5;font-size:15px}
  </style>
</head><body>
  <div class="card">
    <div class="icon">${icon}</div>
    <h1>${opts.title}</h1>
    <p>${opts.message}</p>
    ${buttonHtml}
  </div>
</body></html>`);
  };

  app.get("/api/public/checkin/:appointmentId", async (req, res) => {
    try {
      const { appointmentId } = req.params;
      const token = (req.query.t as string) || '';

      if (!verifyCheckinToken(appointmentId, token)) {
        return renderCheckinPage(res, { kind: 'error', title: 'Link inválido ou expirado', message: 'Este link de confirmação não é mais válido. Procure a recepção da clínica.' });
      }

      const appointment = await storage.getAppointment(appointmentId);
      if (!appointment) {
        return renderCheckinPage(res, { kind: 'error', title: 'Agendamento não encontrado', message: 'Não foi possível localizar este agendamento.' });
      }

      if (['checkin', 'calling', 'in-progress'].includes(appointment.status || '')) {
        return renderCheckinPage(res, { kind: 'already', title: 'Chegada já registrada', message: 'A equipe já foi avisada da sua chegada. Aguarde ser chamado.' });
      }

      if (!['scheduled', 'confirmed'].includes(appointment.status || '')) {
        return renderCheckinPage(res, { kind: 'error', title: 'Não foi possível confirmar', message: 'Este agendamento não pode receber confirmação de chegada.' });
      }

      // Render the confirmation page with a button — no state mutation on GET.
      return renderCheckinPage(res, {
        kind: 'confirm',
        title: 'Confirmar sua chegada',
        message: `Você chegou para sua consulta com ${appointment.doctor} às ${appointment.time}? Toque no botão abaixo para avisar a equipe.`,
        appointmentId,
        token,
      });
    } catch (error) {
      console.error('[Public Checkin GET] Error:', error);
      return renderCheckinPage(res, { kind: 'error', title: 'Erro', message: 'Ocorreu um erro inesperado. Procure a recepção da clínica.' });
    }
  });

  app.post("/api/public/checkin/:appointmentId", async (req, res) => {
    try {
      const { appointmentId } = req.params;
      const token = (req.body?.t as string) || (req.query.t as string) || '';

      if (!verifyCheckinToken(appointmentId, token)) {
        return renderCheckinPage(res, { kind: 'error', title: 'Link inválido ou expirado', message: 'Este link de confirmação não é mais válido. Procure a recepção da clínica.' });
      }

      const appointment = await storage.getAppointment(appointmentId);
      if (!appointment) {
        return renderCheckinPage(res, { kind: 'error', title: 'Agendamento não encontrado', message: 'Não foi possível localizar este agendamento.' });
      }

      if (['checkin', 'calling', 'in-progress'].includes(appointment.status || '')) {
        return renderCheckinPage(res, { kind: 'already', title: 'Chegada já registrada', message: 'A equipe já foi avisada. Aguarde ser chamado.' });
      }

      if (!['scheduled', 'confirmed'].includes(appointment.status || '')) {
        return renderCheckinPage(res, { kind: 'error', title: 'Não foi possível confirmar', message: 'Este agendamento não pode receber confirmação de chegada.' });
      }

      await storage.updateAppointment(appointmentId, { status: 'checkin' });
      emitUpdate('appointments:updated');

      return renderCheckinPage(res, { kind: 'success', title: 'Chegada confirmada!', message: 'A equipe foi avisada da sua chegada. Em instantes você será chamado.' });
    } catch (error) {
      console.error('[Public Checkin POST] Error:', error);
      return renderCheckinPage(res, { kind: 'error', title: 'Erro', message: 'Ocorreu um erro inesperado. Procure a recepção da clínica.' });
    }
  });
}

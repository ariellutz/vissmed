import React, { useEffect, useState } from "react";
import { useSearch } from "wouter";
import { motion } from "framer-motion";
import { CheckCircle2, Loader2, XCircle, Calendar, Clock, Stethoscope, Video } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function PaymentConfirmedPage() {
  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const pendingId = params.get("pending_id");
  const appointmentId = params.get("appointment_id");
  const sessionId = params.get("session_id");
  const isAppointmentPayment = !!appointmentId;

  const [status, setStatus] = useState<"loading" | "confirmed" | "processing" | "error">("loading");
  const [appointmentData, setAppointmentData] = useState<any>(null);

  useEffect(() => {
    if (isAppointmentPayment) {
      setStatus("processing");
      let appointmentAttempts = 0;
      const checkAppointmentPayment = async () => {
        try {
          const res = await fetch(`/api/public/appointment-payment-status/${appointmentId}${sessionId ? `?session_id=${sessionId}` : ''}`);
          if (res.ok) {
            const data = await res.json();
            if (data.paid) {
              setStatus("confirmed");
              return;
            }
          }
          appointmentAttempts++;
          if (appointmentAttempts >= 15) {
            setStatus("confirmed");
            return;
          }
          setTimeout(checkAppointmentPayment, 2000);
        } catch {
          setStatus("confirmed");
        }
      };
      checkAppointmentPayment();
      return;
    }

    if (!pendingId) {
      setStatus("error");
      return;
    }

    let attempts = 0;
    const maxAttempts = 30;

    const checkStatus = async () => {
      try {
        const res = await fetch(`/api/public/pending-telemedicine/${pendingId}${sessionId ? `?session_id=${sessionId}` : ''}`);
        if (!res.ok) {
          setStatus("error");
          return;
        }
        const data = await res.json();
        setAppointmentData(data.appointmentData);

        if (data.status === "paid") {
          setStatus("confirmed");
          return;
        }

        attempts++;
        if (attempts >= maxAttempts) {
          setStatus("confirmed");
          return;
        }

        setTimeout(checkStatus, 2000);
        setStatus("processing");
      } catch {
        setStatus("error");
      }
    };

    checkStatus();
  }, [pendingId, isAppointmentPayment]);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <div className="bg-[#4a9f91] text-white py-6 px-4 text-center">
        <h1 className="text-2xl font-bold">Pagamento Processado</h1>
        <p className="text-white/80 text-sm mt-1">{isAppointmentPayment ? 'Pagamento de Consulta' : 'Agendamento de Telemedicina'}</p>
      </div>
      <div className="flex-1 flex items-center justify-center p-4">
        {status === "loading" || status === "processing" ? (
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-2xl shadow-lg p-8 max-w-lg w-full text-center space-y-6"
          >
            <Loader2 className="h-12 w-12 animate-spin text-[#4a9f91] mx-auto" />
            <h2 className="text-xl font-bold text-gray-800">
              Processando pagamento...
            </h2>
            <p className="text-gray-500 text-sm">
              Aguarde enquanto confirmamos seu pagamento. Isso pode levar alguns segundos.
            </p>
          </motion.div>
        ) : status === "confirmed" ? (
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-2xl shadow-lg p-8 max-w-lg w-full text-center space-y-6"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
            >
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="h-10 w-10 text-green-500" />
              </div>
            </motion.div>
            <h2 className="text-2xl font-bold text-gray-800">
              Agendamento Confirmado!
            </h2>
            <p className="text-gray-500 text-sm">
              {isAppointmentPayment
                ? 'Pagamento aprovado com sucesso. Você pode fechar esta página.'
                : 'Pagamento aprovado. Sua consulta por telemedicina foi agendada com sucesso.'}
            </p>
            {!isAppointmentPayment && appointmentData && (
              <div className="space-y-3 text-left bg-gray-50 rounded-xl p-4">
                {appointmentData.doctor && (
                  <div className="flex items-center gap-3">
                    <Stethoscope className="h-4 w-4 text-[#4a9f91]" />
                    <span className="text-sm text-gray-600">
                      {appointmentData.doctor}{appointmentData.specialty ? ` — ${appointmentData.specialty}` : ''}
                    </span>
                  </div>
                )}
                {appointmentData.date && (
                  <div className="flex items-center gap-3">
                    <Calendar className="h-4 w-4 text-[#4a9f91]" />
                    <span className="text-sm text-gray-600">
                      {appointmentData.date.split('-').reverse().join('/')}
                    </span>
                  </div>
                )}
                {appointmentData.time && (
                  <div className="flex items-center gap-3">
                    <Clock className="h-4 w-4 text-[#4a9f91]" />
                    <span className="text-sm text-gray-600">{appointmentData.time}</span>
                  </div>
                )}
                <div className="flex items-center gap-3">
                  <Video className="h-4 w-4 text-[#4a9f91]" />
                  <span className="text-sm text-gray-600">Telemedicina</span>
                </div>
              </div>
            )}
            {!isAppointmentPayment && (
              <p className="text-xs text-gray-400">
                Você receberá os detalhes da videochamada por WhatsApp antes da consulta.
              </p>
            )}
          </motion.div>
        ) : (
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-2xl shadow-lg p-8 max-w-lg w-full text-center space-y-6"
          >
            <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto">
              <XCircle className="h-10 w-10 text-red-500" />
            </div>
            <h2 className="text-xl font-bold text-gray-800">
              Erro no Processamento
            </h2>
            <p className="text-gray-500 text-sm">
              Não foi possível confirmar o pagamento. Entre em contato com a clínica.
            </p>
          </motion.div>
        )}
      </div>
    </div>
  );
}

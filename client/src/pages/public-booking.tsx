import React, { useState, useEffect, useMemo } from "react";
import { useParams } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { format, addDays, subDays, isToday, getDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Check,
  Loader2,
  Calendar,
  Clock,
  User,
  Stethoscope,
  MapPin,
  Video,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Users,
  Star,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import HeaderLine from "./patient-portal/header-line";
import { CalendarPlus } from "lucide-react";

interface TeamMember {
  id: string;
  name: string;
  specialties: string[] | null;
  specialtyDurations: string | null;
  avatar: string | null;
  consultationPrice: string | null;
  attendsInPerson: boolean;
  attendsTelemedicine: boolean;
  workDays?: string[] | null;
  acceptedConvenios: string[] | null;
}

interface ClinicInfo {
  id: string;
  name: string;
  logo: string | null;
  phone: string | null;
  address: string | null;
  addressNumber: string | null;
  city: string | null;
  state: string | null;
  moduleTelemedicine?: boolean;
  moduleOnlinePayments?: boolean;
}

type AttendanceType = "presencial" | "telemedicina";
type AppointmentType = "consultation" | "exam" | "follow-up" | "emergency";

const APPOINTMENT_TYPE_LABELS: Record<AppointmentType, string> = {
  consultation: "Consulta",
  exam: "Exame",
  "follow-up": "Retorno",
  emergency: "Emergência",
};

const DAY_MAP: Record<string, number> = {
  domingo: 0,
  segunda: 1,
  terca: 2,
  quarta: 3,
  quinta: 4,
  sexta: 5,
  sabado: 6,
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 2)} ${digits.slice(2)}`;
  return `${digits.slice(0, 2)} ${digits.slice(2, 7)}.${digits.slice(7)}`;
}

function titleCase(value: string): string {
  return value.replace(/\b\w+/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
}

function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return phone;
  const last4 = digits.slice(-4);
  return `** *****.${last4}`;
}

function maskCpf(cpf: string): string {
  const digits = cpf.replace(/\D/g, "");
  if (digits.length !== 11) return "***.***.***-**";
  return `***.${digits.slice(3, 6)}.${digits.slice(6, 9)}-**`;
}

function getSpecialtyDuration(
  member: TeamMember,
  specialty: string
): number {
  if (!member.specialtyDurations) return 30;
  try {
    const durations = JSON.parse(member.specialtyDurations);
    if (durations[specialty]) return parseInt(durations[specialty]) || 30;
  } catch {}
  return 30;
}

function isValidWorkDay(date: Date, workDays?: string[] | null): boolean {
  if (!workDays || workDays.length === 0) return getDay(date) >= 1 && getDay(date) <= 5;
  const dayIndex = getDay(date);
  return workDays.some((wd) => DAY_MAP[wd.toLowerCase()] === dayIndex);
}

function findNextWorkDay(
  startDate: Date,
  direction: number,
  workDays?: string[] | null
): Date {
  let current = direction > 0 ? addDays(startDate, 1) : subDays(startDate, 1);
  for (let i = 0; i < 365; i++) {
    if (isValidWorkDay(current, workDays)) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (current >= today) return current;
    }
    current = direction > 0 ? addDays(current, 1) : subDays(current, 1);
  }
  return startDate;
}

function findFirstWorkDay(workDays?: string[] | null): Date {
  let current = new Date();
  current.setHours(0, 0, 0, 0);
  for (let i = 0; i < 365; i++) {
    if (isValidWorkDay(current, workDays)) return current;
    current = addDays(current, 1);
  }
  return new Date();
}

export interface PublicBookingProps {
  clinicSlug?: string;
  embedded?: boolean;
  prefilled?: {
    name?: string | null;
    phone?: string | null;
    cpf?: string | null;
    birthDate?: string | null;
  };
}

export default function PublicBookingPage(props: PublicBookingProps = {}) {
  const params = useParams<{ clinicSlug: string }>();
  const clinicSlug = props.clinicSlug ?? params.clinicSlug;
  const prefilled = props.prefilled;

  const computeAge = (iso?: string | null) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    const today = new Date();
    let age = today.getFullYear() - d.getFullYear();
    const m = today.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age--;
    return age > 0 ? String(age) : "";
  };

  const [step, setStep] = useState(1);
  const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);
  const [attendanceType, setAttendanceType] =
    useState<AttendanceType>("presencial");
  const [selectedSpecialty, setSelectedSpecialty] = useState("");
  const [selectedDoctor, setSelectedDoctor] = useState<TeamMember | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedTime, setSelectedTime] = useState("");
  const [duration, setDuration] = useState(30);

  const [patientName, setPatientName] = useState(prefilled?.name ?? "");
  const [patientPhone, setPatientPhone] = useState(prefilled?.phone ? formatPhone(prefilled.phone) : "");
  const [patientCpf, setPatientCpf] = useState(prefilled?.cpf ?? "");
  const [cpfIsLocked, setCpfIsLocked] = useState(Boolean(prefilled?.cpf));
  const [patientAge, setPatientAge] = useState(computeAge(prefilled?.birthDate));
  const [appointmentType, setAppointmentType] =
    useState<AppointmentType>("consultation");
  const [paymentType, setPaymentType] = useState<'particular' | 'convenio'>('particular');
  const [convenioId, setConvenioId] = useState<string | null>(null);
  const [convenioName, setConvenioName] = useState("");
  const [convenioModalOpen, setConvenioModalOpen] = useState(false);
  const [convenioNumber, setConvenioNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [waitlistModalOpen, setWaitlistModalOpen] = useState(false);
  const [waitlistContactPhone, setWaitlistContactPhone] = useState("");
  const [waitlistAcceptAnyDoctor, setWaitlistAcceptAnyDoctor] = useState(false);
  const [waitlistPreferredTimeStart, setWaitlistPreferredTimeStart] = useState("");
  const [waitlistPreferredTimeEnd, setWaitlistPreferredTimeEnd] = useState("");
  const [waitlistPreferredWeekdays, setWaitlistPreferredWeekdays] = useState<string[]>(["todos"]);
  const [waitlistSuccess, setWaitlistSuccess] = useState(false);
  const [clientSearchQuery, setClientSearchQuery] = useState("");
  const [showClientSuggestions, setShowClientSuggestions] = useState(false);
  const [selectedClientData, setSelectedClientData] = useState<{ id: string; phone: string | null; convenioId: string | null; convenioNumber: string | null } | null>(null);
  const [waitlistNameQuery, setWaitlistNameQuery] = useState("");
  const [showWaitlistClientSuggestions, setShowWaitlistClientSuggestions] = useState(false);
  const [realPhone, setRealPhone] = useState("");
  const [phoneModified, setPhoneModified] = useState(false);
  const [paymentCancelled, setPaymentCancelled] = useState(false);
  const [convenioBlockModalOpen, setConvenioBlockModalOpen] = useState(false);
  const [convenioBlockReason, setConvenioBlockReason] = useState("");

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('cancelled') === 'true') {
      setPaymentCancelled(true);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  const { data: clinic, isLoading: clinicLoading, error: clinicError } = useQuery<ClinicInfo>({
    queryKey: ["public-clinic-slug", clinicSlug],
    queryFn: async () => {
      const res = await fetch(`/api/public/clinic-by-slug/${clinicSlug}`);
      if (!res.ok) throw new Error("Clínica não encontrada");
      return res.json();
    },
    enabled: !!clinicSlug,
  });

  const clinicId = clinic?.id;

  const clientSuggestions: { id: string; fullName: string; phone: string | null; birthDate: string | null; convenioId: string | null; convenioNumber: string | null; cpf?: string | null }[] = [];
  const waitlistClientSuggestions: typeof clientSuggestions = [];

  const { data: teamMembers = [], isLoading: teamLoading } = useQuery<TeamMember[]>({
    queryKey: ["public-team", clinicId],
    queryFn: async () => {
      const res = await fetch(`/api/public/team/${clinicId}`);
      if (!res.ok) throw new Error("Erro ao buscar equipe");
      return res.json();
    },
    enabled: !!clinicId,
  });

  const { data: convenios = [] } = useQuery<{ id: string; name: string; discountPercentage: string }[]>({
    queryKey: ["public-convenios", clinicId],
    queryFn: async () => {
      const res = await fetch(`/api/public/convenios/${clinicId}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!clinicId,
  });

  const filteredMembers = useMemo(() => {
    return teamMembers.filter((m) => {
      const matchesAttendance = attendanceType === "presencial"
        ? m.attendsInPerson
        : m.attendsTelemedicine;
      if (!matchesAttendance) return false;
      if (paymentType === 'convenio' && convenioId) {
        if (!m.acceptedConvenios || !m.acceptedConvenios.includes(convenioId)) return false;
      }
      return true;
    });
  }, [teamMembers, attendanceType, paymentType, convenioId]);

  const specialties = useMemo(() => {
    const specSet = new Set<string>();
    filteredMembers.forEach((m) => {
      if (m.specialties) {
        m.specialties.forEach((s) => specSet.add(s));
      }
    });
    return Array.from(specSet).sort();
  }, [filteredMembers]);

  const doctorsForSpecialty = useMemo(() => {
    if (!selectedSpecialty) return [];
    return filteredMembers.filter(
      (m) => m.specialties && m.specialties.includes(selectedSpecialty)
    );
  }, [filteredMembers, selectedSpecialty]);

  useEffect(() => {
    if (doctorsForSpecialty.length === 1) {
      setSelectedDoctor(doctorsForSpecialty[0]);
      setDuration(
        getSpecialtyDuration(doctorsForSpecialty[0], selectedSpecialty)
      );
    } else {
      setSelectedDoctor(null);
    }
  }, [doctorsForSpecialty, selectedSpecialty]);

  useEffect(() => {
    if (clinic?.moduleTelemedicine === false && attendanceType === "telemedicina") {
      setAttendanceType("presencial");
    }
  }, [clinic?.moduleTelemedicine, attendanceType]);

  useEffect(() => {
    setSelectedSpecialty("");
    setSelectedDoctor(null);
    setSelectedTime("");
  }, [attendanceType]);

  useEffect(() => {
    setSelectedSpecialty("");
    setSelectedDoctor(null);
    setSelectedTime("");
    if (paymentType === 'particular') {
      setConvenioId(null);
      setConvenioName("");
    }
  }, [paymentType]);

  useEffect(() => {
    if (selectedDoctor) {
      const firstDay = findFirstWorkDay(selectedDoctor.workDays);
      setSelectedDate(firstDay);
      setSelectedTime("");
    }
  }, [selectedDoctor]);

  const dateStr = format(selectedDate, "yyyy-MM-dd");

  const {
    data: availability = [],
    isLoading: availabilityLoading,
  } = useQuery<{ time: string; available: boolean }[]>({
    queryKey: ["public-availability", selectedDoctor?.id, dateStr, duration],
    queryFn: async () => {
      const res = await fetch(
        `/api/public/availability?clinicId=${clinicId}&doctorId=${selectedDoctor!.id}&date=${dateStr}&duration=${duration}`
      );
      if (!res.ok) throw new Error("Erro ao buscar horários");
      return res.json();
    },
    enabled: !!selectedDoctor && step === 2,
  });

  const availableSlots = useMemo(() => {
    if (!availability) return [];
    const slots = availability
      .filter((s: { time: string; available: boolean }) => s.available)
      .map((s: { time: string }) => s.time);
    if (!isToday(selectedDate)) return slots;
    const now = new Date();
    const minMinutes = now.getHours() * 60 + now.getMinutes() + 120;
    return slots.filter((slot: string) => {
      const [h, m] = slot.split(":").map(Number);
      return h * 60 + m >= minMinutes;
    });
  }, [availability, selectedDate]);

  const createAppointment = useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const res = await fetch("/api/public/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Erro ao agendar");
      }
      return res.json();
    },
    onSuccess: () => {
      setBookingSuccess(true);
    },
  });

  const [checkoutLoading, setCheckoutLoading] = useState(false);

  const waitlistMutation = useMutation({
    mutationFn: async (data: Record<string, unknown>) => {
      const res = await fetch("/api/public/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Erro ao adicionar à lista de espera");
      }
      return res.json();
    },
    onSuccess: () => {
      setWaitlistModalOpen(false);
      setWaitlistSuccess(true);
    },
  });

  function handleNextFromStep1() {
    if (!selectedSpecialty || !selectedDoctor) return;
    setStep(2);
  }

  function handleNextFromStep2() {
    if (!selectedTime) return;
    setStep(3);
  }

  function validateAndSubmit() {
    const submitPhone = (realPhone || patientPhone).replace(/\D/g, "");

    const data = {
      clinicId,
      patientName: patientName.trim(),
      patientPhone: submitPhone || null,
      patientCpf: patientCpf.replace(/\D/g, '') || null,
      patientAge: patientAge ? Number(patientAge) : null,
      date: dateStr,
      time: selectedTime,
      duration,
      type: appointmentType,
      doctor: selectedDoctor!.name,
      specialty: selectedSpecialty,
      attendanceType,
      paymentType,
      convenioId: convenioId || undefined,
      convenioNumber: convenioNumber || undefined,
      notes: notes.trim() || null,
    };

    // Online payment via Stripe is only required for telemedicine + particular (the patient
    // needs to pay upfront to receive the video link). Everything else (presencial, convênio,
    // or telemedicina sem preço) is saved directly so the appointment + client are persisted.
    const consultationPriceNum = parseFloat(selectedDoctor?.consultationPrice || '0') || 0;
    const requiresOnlinePayment =
      !!clinic?.moduleOnlinePayments &&
      attendanceType === 'telemedicina' &&
      paymentType === 'particular' &&
      consultationPriceNum > 0;

    if (requiresOnlinePayment) {
      setCheckoutLoading(true);
      const checkoutPrice = selectedDoctor!.consultationPrice;
      fetch("/api/public/checkout-telemedicine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          consultationPrice: checkoutPrice,
        }),
      })
        .then(res => {
          if (!res.ok) return res.json().then(err => { throw new Error(err.error || "Erro ao processar pagamento"); });
          return res.json();
        })
        .then(result => {
          if (result.url) {
            window.location.href = result.url;
          }
        })
        .catch(err => {
          setCheckoutLoading(false);
          setFormErrors({ submit: err.message });
        });
    } else {
      createAppointment.mutate(data);
    }
  }

  function resetForm() {
    setStep(1);
    setAttendanceType("presencial");
    setSelectedSpecialty("");
    setSelectedDoctor(null);
    setSelectedTime("");
    setPatientName("");
    setPatientPhone("");
    setPatientAge("");
    setAppointmentType("consultation");
    setPaymentType("particular");
    setConvenioId(null);
    setConvenioName("");
    setConvenioNumber("");
    setNotes("");
    setFormErrors({});
    setBookingSuccess(false);
    setSelectedClientData(null);
    setRealPhone("");
  }

  if (clinicLoading || teamLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50" data-testid="loading-screen">
        <Loader2 className="h-8 w-8 animate-spin text-[#4a9f91]" />
      </div>
    );
  }

  if (clinicError || !clinic) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50" data-testid="error-screen">
        <div className="text-center space-y-4">
          <AlertCircle className="h-16 w-16 text-red-400 mx-auto" />
          <h2 className="text-xl font-semibold text-gray-700">
            Clínica não encontrada
          </h2>
          <p className="text-gray-500">
            Verifique o link e tente novamente.
          </p>
        </div>
      </div>
    );
  }

  if (waitlistSuccess) {
    return (
      <div className="min-h-screen flex flex-col relative" style={{ backgroundColor: '#F5F2EF' }} data-testid="waitlist-success-screen">
        <div className="absolute inset-0 bg-white/75 z-0" />
        <div className="bg-[#4a9f91] text-white py-6 px-4 text-center relative z-10">
          <h1 className="text-2xl font-bold" data-testid="text-clinic-name">
            {clinic.name}
          </h1>
          <p className="text-white/80 text-sm mt-1">Agendamento Online</p>
        </div>
        <div className="flex-1 flex items-center justify-center p-4 relative z-10">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-white rounded-2xl shadow-sm border p-8 text-center max-w-lg w-full"
          >
            <div className="w-16 h-16 rounded-full bg-[#4a9f91]/10 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="h-8 w-8 text-[#4a9f91]" />
            </div>
            <h2 className="text-xl font-semibold text-gray-800 mb-2" data-testid="text-waitlist-success-title">Adicionado à Lista de Espera!</h2>
            <p className="text-gray-500 mb-6">
              Você será notificado por WhatsApp quando um horário estiver disponível com {selectedDoctor?.name || "o médico selecionado"}.
            </p>
            <Button
              onClick={() => {
                setWaitlistSuccess(false);
                setStep(1);
                setPatientName("");
                setPatientPhone("");
                setPatientAge("");
                setSelectedDoctor(null);
                setSelectedSpecialty("");
                setSelectedTime("");
                setWaitlistContactPhone("");
                setWaitlistAcceptAnyDoctor(false);
                setWaitlistPreferredWeekdays(["todos"]);
                setWaitlistPreferredTimeStart("");
                setWaitlistPreferredTimeEnd("");
                setSelectedClientData(null);
                setRealPhone("");
              }}
              className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
              data-testid="button-new-booking-after-waitlist"
            >
              Novo Agendamento
            </Button>
          </motion.div>
        </div>
      </div>
    );
  }

  if (bookingSuccess) {
    return (
      <div className="min-h-screen flex flex-col relative" style={{ backgroundColor: '#F5F2EF' }} data-testid="success-screen">
        <div className="absolute inset-0 bg-white/75 z-0" />
        <div className="bg-[#4a9f91] text-white py-6 px-4 text-center relative z-10">
          <h1 className="text-2xl font-bold" data-testid="text-clinic-name">
            {clinic.name}
          </h1>
          <p className="text-white/80 text-sm mt-1">Agendamento Online</p>
        </div>
        <div className="flex-1 flex items-center justify-center p-4 relative z-10">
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
              <div className="w-20 h-20 flex items-center justify-center mx-auto">
                <CheckCircle2 className="h-10 w-10 text-[#4a9f91]" />
              </div>
            </motion.div>
            <h2 className="text-2xl font-bold text-gray-800" data-testid="text-success-title">
              Agendamento Confirmado!
            </h2>
            <div className="space-y-3 text-left bg-gray-50 rounded-xl p-4">
              <div className="flex items-center gap-3">
                <Stethoscope className="h-4 w-4 text-[#4a9f91]" />
                <span className="text-sm text-gray-600">
                  {selectedDoctor?.name} — {selectedSpecialty}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Calendar className="h-4 w-4 text-[#4a9f91]" />
                <span className="text-sm text-gray-600">
                  {format(selectedDate, "dd/MM/yyyy (EEEE)", { locale: ptBR })}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Clock className="h-4 w-4 text-[#4a9f91]" />
                <span className="text-sm text-gray-600">{selectedTime}</span>
              </div>
              {attendanceType === "telemedicina" && (
                <div className="flex items-center gap-3">
                  <Video className="h-4 w-4 text-[#4a9f91]" />
                  <span className="text-sm text-gray-600">Telemedicina</span>
                </div>
              )}
            </div>
            <Button
              onClick={resetForm}
              className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white px-8"
              data-testid="button-new-booking"
            >
              Novo Agendamento
            </Button>
          </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col relative" style={{ backgroundColor: '#F5F2EF' }}>
      <div className="absolute inset-0 bg-white/75 z-0" />
      {props.embedded ? (
        <header className="sticky top-14 md:top-0 z-10 px-4 md:px-8 pt-4 pb-6 bg-gray-50 relative">
          <HeaderLine />
          <p className="text-sm text-gray-500">Portal do paciente</p>
          <h1 className="text-3xl md:text-4xl font-medium text-gray-700 mt-1 flex items-center gap-3" data-testid="text-page-title">
            <CalendarPlus className="h-7 w-7 md:h-8 md:w-8 text-[#4a9f91]" />
            <span>Agendar consulta</span>
          </h1>
        </header>
      ) : (
        <div className="bg-[#4a9f91] text-white py-4 px-4 sticky top-0 z-50 shadow-md">
          <div className="flex items-center justify-center gap-3">
            {clinic.logo ? (
              <img src={clinic.logo} alt={clinic.name} className="w-14 h-14 rounded-full object-cover ring-2 ring-white/50" />
            ) : (
              <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center text-white font-bold text-xl ring-2 ring-white/50">
                {clinic.name?.charAt(0)}
              </div>
            )}
            <div className="text-left flex items-baseline gap-2">
              <h1 className="text-lg font-bold leading-tight" data-testid="text-clinic-name">
                {clinic.name}
              </h1>
              <p className="text-white/80 text-xs">Agendamento Online</p>
            </div>
          </div>
        </div>
      )}

      <div className="flex justify-center gap-2 py-4 px-4 relative z-10">
        {[1, 2, 3, 4].map((s) => (
          <div
            key={s}
            className={cn(
              "h-2 rounded-full transition-all",
              s === step ? "w-12 bg-[#4a9f91]" : s < step ? "w-8 bg-[#4a9f91]/70" : "w-8 bg-slate-400/60"
            )}
            data-testid={`step-indicator-${s}`}
          />
        ))}
      </div>

      <div className="flex-1 flex justify-center px-4 pb-8 relative z-10">
        <div className="w-full max-w-lg">
          {paymentCancelled && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm text-amber-800 flex items-center justify-between mb-4">
              <span>Pagamento cancelado. Você pode tentar novamente.</span>
              <button onClick={() => setPaymentCancelled(false)} className="text-amber-600 hover:text-amber-800 font-bold ml-2">&times;</button>
            </div>
          )}
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: 50 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -50 }}
                className="bg-white rounded-2xl shadow-sm border p-6 space-y-6"
              >
                <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                  <Stethoscope className="h-5 w-5 text-[#4a9f91]" />
                  Especialidade e Médico
                </h2>

                <div className="space-y-2">
                  <Label className="text-sm text-gray-600">
                    Tipo de Atendimento
                  </Label>
                  <div className={cn("grid gap-3", clinic.moduleTelemedicine !== false ? "grid-cols-2" : "grid-cols-1")}>
                    <button
                      type="button"
                      onClick={() => setAttendanceType("presencial")}
                      className={cn(
                        "relative flex flex-col items-center gap-2 p-4 rounded-2xl transition-all",
                        attendanceType === "presencial"
                          ? "bg-[#4a9f91]/5 shadow-sm"
                          : "bg-white"
                      )}
                      data-testid="button-presencial"
                    >
                      <div className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center transition-colors",
                        attendanceType === "presencial"
                          ? "bg-[#4a9f91] text-white"
                          : "bg-gray-100 text-gray-400"
                      )}>
                        <MapPin className="h-5 w-5" />
                      </div>
                      <span className={cn(
                        "text-sm font-medium",
                        attendanceType === "presencial" ? "text-[#4a9f91]" : "text-gray-600"
                      )}>Presencial</span>
                      <span className="text-[10px] text-gray-400">Na clínica</span>
                      {attendanceType === "presencial" && (
                        <div className="absolute top-2 right-2">
                          <Check className="h-4 w-4 text-[#4a9f91]" />
                        </div>
                      )}
                    </button>
                    {clinic.moduleTelemedicine !== false && (
                      <button
                        type="button"
                        onClick={() => setAttendanceType("telemedicina")}
                        className={cn(
                          "relative flex flex-col items-center gap-2 p-4 rounded-2xl transition-all",
                          attendanceType === "telemedicina"
                            ? "bg-[#4a9f91]/5 shadow-sm"
                            : "bg-white"
                        )}
                        data-testid="button-telemedicina"
                      >
                        <div className={cn(
                          "w-10 h-10 rounded-full flex items-center justify-center transition-colors",
                          attendanceType === "telemedicina"
                            ? "bg-[#4a9f91] text-white"
                            : "bg-gray-100 text-gray-400"
                        )}>
                          <Video className="h-5 w-5" />
                        </div>
                        <span className={cn(
                          "text-sm font-medium",
                          attendanceType === "telemedicina" ? "text-[#4a9f91]" : "text-gray-600"
                        )}>Telemedicina</span>
                        <span className="text-[10px] text-gray-400">Online por vídeo</span>
                        {attendanceType === "telemedicina" && (
                          <div className="absolute top-2 right-2">
                            <Check className="h-4 w-4 text-[#4a9f91]" />
                          </div>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-sm text-gray-600">
                    Tipo de consulta
                  </Label>
                  <div className="flex gap-2">
                    <Button
                      variant={paymentType === "particular" ? "default" : "outline"}
                      className={cn(
                        "rounded-full flex-1 gap-2",
                        paymentType === "particular" &&
                          "bg-[#4a9f91] hover:bg-[#5cc4b3] text-white border-[#4a9f91]"
                      )}
                      onClick={() => setPaymentType("particular")}
                      data-testid="button-particular"
                    >
                      Particular
                    </Button>
                    <Button
                      variant={paymentType === "convenio" ? "default" : "outline"}
                      className={cn(
                        "rounded-full flex-1 gap-2",
                        paymentType === "convenio" &&
                          "bg-[#4a9f91] hover:bg-[#5cc4b3] text-white border-[#4a9f91]"
                      )}
                      onClick={() => setConvenioModalOpen(true)}
                      data-testid="button-convenio"
                    >
                      Convênio
                    </Button>
                  </div>
                  {paymentType === 'convenio' && convenioName && (
                    <div className="flex items-center gap-2 mt-1">
                      <Badge className="bg-[#4a9f91]/10 text-[#4a9f91] border-0 text-xs">
                        {convenioName}
                      </Badge>
                      <button
                        type="button"
                        onClick={() => setConvenioModalOpen(true)}
                        className="text-xs text-[#4a9f91] underline"
                        data-testid="button-change-convenio"
                      >
                        alterar
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label className="text-sm text-gray-600">Especialidade</Label>
                  <Select
                    value={selectedSpecialty}
                    onValueChange={(val) => {
                      setSelectedSpecialty(val);
                      setSelectedDoctor(null);
                      setSelectedTime("");
                    }}
                  >
                    <SelectTrigger className="rounded-full" data-testid="select-specialty">
                      <SelectValue placeholder="Selecione a especialidade" />
                    </SelectTrigger>
                    <SelectContent>
                      {specialties.map((s) => (
                        <SelectItem key={s} value={s} data-testid={`option-specialty-${s}`}>
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {selectedSpecialty && doctorsForSpecialty.length > 1 && (
                  <div className="space-y-2">
                    <Label className="text-sm text-gray-600">
                      Escolha o profissional
                    </Label>
                    <div className="space-y-2">
                      {doctorsForSpecialty.map((doc) => (
                        <button
                          key={doc.id}
                          onClick={() => {
                            setSelectedDoctor(doc);
                            setDuration(
                              getSpecialtyDuration(doc, selectedSpecialty)
                            );
                            setSelectedTime("");
                          }}
                          className={cn(
                            "w-full flex items-center gap-3 p-3 rounded-xl border-2 transition-all text-left",
                            selectedDoctor?.id === doc.id
                              ? "border-[#4a9f91] bg-[#4a9f91]/5"
                              : "border-gray-200 hover:border-gray-300"
                          )}
                          data-testid={`button-doctor-${doc.id}`}
                        >
                          <Avatar
                            className={cn("h-10 w-10", doc.avatar && "cursor-zoom-in")}
                            onClick={(e) => {
                              if (doc.avatar) {
                                e.stopPropagation();
                                setFullscreenImage(doc.avatar);
                              }
                            }}
                            data-testid={`avatar-doctor-${doc.id}`}
                          >
                            {doc.avatar ? (
                              <AvatarImage src={doc.avatar} alt={doc.name} />
                            ) : null}
                            <AvatarFallback className="bg-[#4a9f91]/10 text-[#4a9f91] font-bold">
                              {doc.name.charAt(0)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-800 truncate">
                              {doc.name}
                            </p>
                            <div className="flex items-center gap-2 text-xs text-gray-500">
                              <span>{getSpecialtyDuration(doc, selectedSpecialty)} min</span>
                              {(doc as any).ratingCount > 0 && (
                                <>
                                  <span className="text-gray-300">•</span>
                                  <span
                                    className="inline-flex items-center gap-1 text-gray-700"
                                    data-testid={`rating-doctor-${doc.id}`}
                                  >
                                    <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                                    <span className="font-medium">{Number((doc as any).ratingAvg).toFixed(1)}</span>
                                    <span className="text-gray-400">({(doc as any).ratingCount})</span>
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                          {selectedDoctor?.id === doc.id && (
                            <Check className="h-5 w-5 text-[#4a9f91]" />
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {selectedSpecialty && doctorsForSpecialty.length === 1 && selectedDoctor && (
                  <div className="flex items-center gap-3 p-3 rounded-xl border-2 border-[#4a9f91] bg-[#4a9f91]/5">
                    <Avatar
                      className={cn("h-10 w-10", selectedDoctor.avatar && "cursor-zoom-in")}
                      onClick={() => selectedDoctor.avatar && setFullscreenImage(selectedDoctor.avatar)}
                      data-testid={`avatar-doctor-selected-${selectedDoctor.id}`}
                    >
                      {selectedDoctor.avatar ? (
                        <AvatarImage
                          src={selectedDoctor.avatar}
                          alt={selectedDoctor.name}
                        />
                      ) : null}
                      <AvatarFallback className="bg-[#4a9f91]/10 text-[#4a9f91] font-bold">
                        {selectedDoctor.name.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">
                        {selectedDoctor.name}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <span>{duration} min</span>
                        {(selectedDoctor as any).ratingCount > 0 && (
                          <>
                            <span className="text-gray-300">•</span>
                            <span
                              className="inline-flex items-center gap-1 text-gray-700"
                              data-testid={`rating-doctor-selected-${selectedDoctor.id}`}
                            >
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              <span className="font-medium">
                                {Number((selectedDoctor as any).ratingAvg).toFixed(1)}
                              </span>
                              <span className="text-gray-400">
                                ({(selectedDoctor as any).ratingCount})
                              </span>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <Badge className="bg-[#4a9f91]/10 text-[#4a9f91] border-0">
                      Selecionado
                    </Badge>
                  </div>
                )}

                <Button
                  onClick={handleNextFromStep1}
                  disabled={!selectedSpecialty || !selectedDoctor}
                  className="w-full rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
                  data-testid="button-next-step1"
                >
                  Próximo
                  <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 50 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -50 }}
                className="bg-white rounded-2xl shadow-sm border p-6 space-y-6"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-[#4a9f91]" />
                    Data e Horário
                  </h2>
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-full text-xs border-[#4a9f91] text-[#4a9f91]"
                    onClick={() => {
                      const next = findNextWorkDay(
                        new Date(),
                        1,
                        selectedDoctor?.workDays
                      );
                      setSelectedDate(next);
                      setSelectedTime("");
                    }}
                    data-testid="button-next-available"
                  >
                    Próximo Disponível
                  </Button>
                </div>

                <div className="flex items-center justify-between bg-gray-50 rounded-xl p-3">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="rounded-full h-8 w-8"
                    onClick={() => {
                      const prev = findNextWorkDay(
                        selectedDate,
                        -1,
                        selectedDoctor?.workDays
                      );
                      setSelectedDate(prev);
                      setSelectedTime("");
                    }}
                    data-testid="button-prev-date"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <div className="text-center">
                    <p className="text-sm font-semibold text-gray-800" data-testid="text-selected-date">
                      {format(selectedDate, "dd/MM/yyyy", { locale: ptBR })}
                    </p>
                    <p className="text-xs text-gray-500 capitalize">
                      {format(selectedDate, "EEEE", { locale: ptBR })}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="rounded-full h-8 w-8"
                    onClick={() => {
                      const next = findNextWorkDay(
                        selectedDate,
                        1,
                        selectedDoctor?.workDays
                      );
                      setSelectedDate(next);
                      setSelectedTime("");
                    }}
                    data-testid="button-next-date"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>

                {availabilityLoading ? (
                  <div className="flex justify-center py-8" data-testid="loading-slots">
                    <Loader2 className="h-6 w-6 animate-spin text-[#4a9f91]" />
                  </div>
                ) : availableSlots.length === 0 ? (
                  <div className="text-center py-8 text-gray-400" data-testid="text-no-slots">
                    <Clock className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">Nenhum horário disponível nesta data</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-2" data-testid="time-slots-grid">
                    {availableSlots.map((slot: string) => (
                      <Button
                        key={slot}
                        variant={selectedTime === slot ? "default" : "outline"}
                        size="sm"
                        className={cn(
                          "rounded-full text-xs",
                          selectedTime === slot &&
                            "bg-[#4a9f91] hover:bg-[#5cc4b3] text-white border-[#4a9f91]"
                        )}
                        onClick={() => setSelectedTime(slot)}
                        data-testid={`button-time-${slot}`}
                      >
                        {slot}
                      </Button>
                    ))}
                  </div>
                )}

                <div className="pt-2 border-t">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setWaitlistContactPhone(realPhone ? formatPhone(realPhone) : patientPhone);
                      setWaitlistModalOpen(true);
                    }}
                    className="w-full text-slate-600 hover:text-[#4a9f91] hover:bg-[#4a9f91]/5"
                    data-testid="button-open-waitlist"
                  >
                    <Users className="h-4 w-4 mr-2" />
                    Prefere outro horário? Entre na lista de espera
                  </Button>
                </div>

                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    onClick={() => setStep(1)}
                    className="rounded-full flex-1"
                    data-testid="button-back-step2"
                  >
                    <ChevronLeft className="h-4 w-4 mr-1" />
                    Voltar
                  </Button>
                  <Button
                    onClick={handleNextFromStep2}
                    disabled={!selectedTime}
                    className="rounded-full flex-1 bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
                    data-testid="button-next-step2"
                  >
                    Próximo
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, x: 50 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -50 }}
                className="bg-white rounded-2xl shadow-sm border p-6 space-y-6"
              >
                <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                  <User className="h-5 w-5 text-[#4a9f91]" />
                  Seus Dados
                </h2>

                <div className="space-y-1 text-xs text-gray-400 px-1">
                  <p>
                    <span className="font-medium">{selectedDoctor?.name}</span>{" "}
                    — {selectedSpecialty}
                  </p>
                  <p>
                    {format(selectedDate, "dd/MM/yyyy (EEEE)", {
                      locale: ptBR,
                    })}{" "}
                    às {selectedTime}
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-sm text-gray-600">
                      Nome completo *
                    </Label>
                    <div className="relative">
                      <Input
                        value={patientName}
                        onChange={(e) => {
                          const value = titleCase(e.target.value);
                          setPatientName(value);
                          setClientSearchQuery(value);
                          setShowClientSuggestions(true);
                          if (selectedClientData) {
                            setSelectedClientData(null);
                            setPatientPhone("");
                            setPatientCpf("");
                            setCpfIsLocked(false);
                            setRealPhone("");
                            setPatientAge("");
                          }
                        }}
                        onFocus={() => {
                          if (clientSearchQuery.length >= 2) {
                            setShowClientSuggestions(true);
                          }
                        }}
                        onBlur={() => {
                          setTimeout(() => setShowClientSuggestions(false), 300);
                        }}
                        placeholder="Digite o nome ou telefone do paciente"
                        className={cn(
                          "rounded-full",
                          formErrors.patientName && "border-red-400"
                        )}
                        data-testid="input-patient-name"
                      />
                      {showClientSuggestions && clientSuggestions.length > 0 && (
                        <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg z-50 max-h-48 overflow-y-auto">
                          {clientSuggestions.map((client) => (
                            <button
                              key={client.id}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                const clientAge = client.birthDate
                                  ? Math.floor((new Date().getTime() - new Date(client.birthDate).getTime()) / (365.25 * 24 * 60 * 60 * 1000))
                                  : undefined;
                                setPatientName(client.fullName);
                                const rawPhone = client.phone || "";
                                setRealPhone(rawPhone.replace(/\D/g, ""));
                                setPatientPhone(rawPhone ? formatPhone(rawPhone) : "");
                                setPhoneModified(false);
                                if (client.cpf) {
                                  const cpfDigits = client.cpf.replace(/\D/g, '');
                                  let formatted = cpfDigits;
                                  if (cpfDigits.length > 3) formatted = `${cpfDigits.slice(0, 3)}.${cpfDigits.slice(3)}`;
                                  if (cpfDigits.length > 6) formatted = `${cpfDigits.slice(0, 3)}.${cpfDigits.slice(3, 6)}.${cpfDigits.slice(6)}`;
                                  if (cpfDigits.length > 9) formatted = `${cpfDigits.slice(0, 3)}.${cpfDigits.slice(3, 6)}.${cpfDigits.slice(6, 9)}-${cpfDigits.slice(9)}`;
                                  setPatientCpf(formatted);
                                  setCpfIsLocked(true);
                                } else {
                                  setPatientCpf("");
                                  setCpfIsLocked(false);
                                }
                                setSelectedClientData({ id: client.id, phone: client.phone, convenioId: client.convenioId, convenioNumber: client.convenioNumber });
                                if (client.convenioNumber) {
                                  setConvenioNumber(client.convenioNumber);
                                }
                                setPatientAge(clientAge?.toString() || "");
                                setClientSearchQuery(client.fullName);
                                setShowClientSuggestions(false);
                              }}
                              className="w-full p-3 text-left hover:bg-[#4a9f91]/10 flex items-center gap-3 border-b border-slate-100 last:border-0"
                              data-testid={`client-suggestion-${client.id}`}
                            >
                              <Avatar className="h-8 w-8">
                                <AvatarFallback className="bg-[#4a9f91] text-white text-sm">
                                  {client.fullName.charAt(0).toUpperCase()}
                                </AvatarFallback>
                              </Avatar>
                              <div className="flex-1 min-w-0">
                                <p className="font-medium text-slate-800 truncate">{client.fullName}</p>
                                <p className="text-sm text-slate-500">
                                  {client.phone && <span>{maskPhone(client.phone)}</span>}
                                  {client.birthDate && (() => {
                                    const age = Math.floor((new Date().getTime() - new Date(client.birthDate!).getTime()) / (365.25 * 24 * 60 * 60 * 1000));
                                    return <span> - {age} anos</span>;
                                  })()}
                                </p>
                              </div>
                              <Badge variant="secondary" className="shrink-0 border-0 text-[#4a9f91] bg-transparent">
                                Já é Cliente
                              </Badge>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    {formErrors.patientName && (
                      <p className="text-xs text-red-500" data-testid="error-patient-name">
                        {formErrors.patientName}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm text-gray-600">
                      Telefone *
                      {selectedClientData && (
                        <Badge variant="secondary" className="ml-2 text-xs bg-transparent text-[#4a9f91] border-0">
                          Preenchido do cadastro
                        </Badge>
                      )}
                    </Label>
                    <Input
                      value={selectedClientData && !phoneModified ? maskPhone(realPhone || patientPhone) : patientPhone}
                      onChange={(e) => {
                        setPhoneModified(true);
                        const formatted = formatPhone(e.target.value);
                        setPatientPhone(formatted);
                        setRealPhone(formatted.replace(/\D/g, ""));
                      }}
                      onFocus={() => {
                        if (selectedClientData && !phoneModified) {
                          setPhoneModified(true);
                        }
                      }}
                      placeholder="51 99999.9999"
                      className={cn(
                        "rounded-full",
                        formErrors.patientPhone && "border-red-400"
                      )}
                      data-testid="input-patient-phone"
                    />
                    {selectedClientData && !phoneModified && (
                      <p className="text-xs text-slate-400">Clique no campo para alterar o número</p>
                    )}
                    {formErrors.patientPhone && (
                      <p className="text-xs text-red-500" data-testid="error-patient-phone">
                        {formErrors.patientPhone}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm text-gray-600">Idade *</Label>
                    <Input
                      value={patientAge}
                      onChange={(e) =>
                        setPatientAge(e.target.value.replace(/\D/g, ""))
                      }
                      placeholder="Ex: 35"
                      className={cn(
                        "rounded-full",
                        formErrors.patientAge && "border-red-400"
                      )}
                      data-testid="input-patient-age"
                    />
                    {formErrors.patientAge && (
                      <p className="text-xs text-red-500" data-testid="error-patient-age">
                        {formErrors.patientAge}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm text-gray-600">CPF</Label>
                    <Input
                      value={cpfIsLocked ? maskCpf(patientCpf) : patientCpf}
                      readOnly={cpfIsLocked}
                      onChange={(e) => {
                        if (cpfIsLocked) return;
                        const digits = e.target.value.replace(/\D/g, '').slice(0, 11);
                        let formatted = digits;
                        if (digits.length > 3) formatted = `${digits.slice(0, 3)}.${digits.slice(3)}`;
                        if (digits.length > 6) formatted = `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
                        if (digits.length > 9) formatted = `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
                        setPatientCpf(formatted);
                      }}
                      placeholder="000.000.000-00"
                      className={cn(
                        "rounded-full",
                        cpfIsLocked && "bg-slate-50 text-slate-400 cursor-default",
                        formErrors.patientCpf && "border-red-400"
                      )}
                      data-testid="input-patient-cpf"
                    />
                    {formErrors.patientCpf && (
                      <p className="text-xs text-red-500" data-testid="error-patient-cpf">
                        {formErrors.patientCpf}
                      </p>
                    )}
                  </div>

                  {paymentType === 'convenio' && selectedClientData?.convenioNumber && selectedClientData.convenioId === convenioId && (
                    <div className="space-y-2">
                      <Label className="text-sm text-gray-600">
                        Número da Carteirinha
                        <Badge variant="secondary" className="ml-2 text-xs bg-transparent text-[#4a9f91] border-0">
                          Preenchido do cadastro
                        </Badge>
                      </Label>
                      <Input
                        value={`${'•'.repeat(Math.max(0, convenioNumber.length - 4))}${convenioNumber.slice(-4)}`}
                        readOnly
                        className="rounded-full bg-gray-50 cursor-not-allowed"
                        data-testid="input-convenio-number"
                      />
                    </div>
                  )}
                </div>

                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    onClick={() => setStep(2)}
                    className="rounded-full flex-1"
                    data-testid="button-back-step3"
                  >
                    <ChevronLeft className="h-4 w-4 mr-1" />
                    Voltar
                  </Button>
                  <Button
                    onClick={() => {
                      const errors: Record<string, string> = {};
                      if (!patientName.trim()) errors.patientName = "Nome é obrigatório";
                      const checkPhone = (realPhone || patientPhone).replace(/\D/g, "");
                      if (!checkPhone) {
                        errors.patientPhone = "Telefone é obrigatório";
                      } else if (checkPhone.length < 10 || checkPhone.length > 11) {
                        errors.patientPhone = "Telefone inválido";
                      }
                      if (!patientAge.trim()) {
                        errors.patientAge = "Idade é obrigatória";
                      } else if (isNaN(Number(patientAge)) || Number(patientAge) < 0 || Number(patientAge) > 150) {
                        errors.patientAge = "Idade inválida";
                      }
                      const cpfDigits = patientCpf.replace(/\D/g, '');
                      if (cpfDigits && cpfDigits.length !== 11) {
                        errors.patientCpf = "CPF deve ter 11 dígitos";
                      }
                      setFormErrors(errors);
                      if (Object.keys(errors).length > 0) return;
                      if (paymentType === 'convenio') {
                        if (!selectedClientData) {
                          setConvenioBlockReason("Para agendar por convênio, é necessário ter cadastro na clínica com o número da carteirinha registrado.");
                          setConvenioBlockModalOpen(true);
                          return;
                        }
                        if (!selectedClientData.convenioNumber) {
                          setConvenioBlockReason("Seu cadastro não possui número de carteirinha registrado.");
                          setConvenioBlockModalOpen(true);
                          return;
                        }
                        if (convenioId && selectedClientData.convenioId !== convenioId) {
                          setConvenioBlockReason("O convênio selecionado não corresponde ao convênio cadastrado no seu perfil.");
                          setConvenioBlockModalOpen(true);
                          return;
                        }
                      }
                      setStep(4);
                    }}
                    className="rounded-full flex-1 bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
                    data-testid="button-next-step3"
                  >
                    Próximo
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </motion.div>
            )}

            {step === 4 && (
              <motion.div
                key="step4"
                initial={{ opacity: 0, x: 50 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -50 }}
                className="bg-white rounded-2xl shadow-sm border p-6 space-y-6"
              >
                <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                  <Stethoscope className="h-5 w-5 text-[#4a9f91]" />
                  Detalhes da Consulta
                </h2>

                <div className="space-y-1 text-xs text-gray-400 px-1">
                  <p>
                    <span className="font-medium">{selectedDoctor?.name}</span>{" "}
                    — {selectedSpecialty}
                  </p>
                  <p>
                    {format(selectedDate, "dd/MM/yyyy (EEEE)", {
                      locale: ptBR,
                    })}{" "}
                    às {selectedTime}
                  </p>
                  <p>{patientName}</p>
                </div>

                <div className="space-y-4">
                  {selectedDoctor && (
                    <div className="p-3 bg-slate-50 rounded-xl">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-slate-600">Valor da consulta</span>
                        <div className="text-right">
                          {(() => {
                            const basePrice = selectedDoctor.consultationPrice ? parseFloat(selectedDoctor.consultationPrice) : 0;
                            if (basePrice <= 0) return <span className="text-sm text-slate-500">Não informado</span>;
                            if (paymentType === 'convenio' && convenioId) {
                              const conv = convenios.find(c => c.id === convenioId);
                              const discountPct = conv?.discountPercentage ? parseFloat(conv.discountPercentage) : 0;
                              const finalPrice = basePrice * (1 - discountPct / 100);
                              if (discountPct > 0) {
                                return (
                                  <div className="flex flex-col items-end">
                                    <span className="text-xs text-slate-400 line-through">R$ {basePrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                                    <span className="text-sm font-semibold text-green-600">R$ {finalPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                                    <span className="text-xs text-green-500">({discountPct}% desconto)</span>
                                  </div>
                                );
                              }
                            }
                            return <span className="font-semibold text-slate-800">R$ {basePrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>;
                          })()}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label className="text-sm text-gray-600">
                      Tipo de atendimento
                    </Label>
                    <Select
                      value={appointmentType}
                      onValueChange={(val) =>
                        setAppointmentType(val as AppointmentType)
                      }
                    >
                      <SelectTrigger className="rounded-full" data-testid="select-appointment-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(
                          Object.entries(APPOINTMENT_TYPE_LABELS) as [
                            AppointmentType,
                            string
                          ][]
                        ).map(([val, label]) => (
                          <SelectItem key={val} value={val} data-testid={`option-type-${val}`}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-sm text-gray-600">
                      Observações (opcional)
                    </Label>
                    <Textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Alguma informação adicional..."
                      className="rounded-xl"
                      rows={3}
                      data-testid="input-notes"
                    />
                  </div>
                </div>

                {(createAppointment.error || formErrors.submit) && (
                  <p className="text-sm text-red-500 text-center" data-testid="error-submit">
                    {formErrors.submit || (createAppointment.error as Error).message}
                  </p>
                )}


                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    onClick={() => setStep(3)}
                    className="rounded-full flex-1"
                    data-testid="button-back-step4"
                  >
                    <ChevronLeft className="h-4 w-4 mr-1" />
                    Voltar
                  </Button>
                  <Button
                    onClick={validateAndSubmit}
                    disabled={createAppointment.isPending || checkoutLoading}
                    className="rounded-full flex-1 bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
                    data-testid="button-submit"
                  >
                    {(createAppointment.isPending || checkoutLoading) ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-1" />
                    ) : (
                      <Check className="h-4 w-4 mr-1" />
                    )}
                    {clinic?.moduleOnlinePayments ? 'Pagar e Agendar' : 'Confirmar Agendamento'}
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      {convenioModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setConvenioModalOpen(false)}>
          <div className="bg-white rounded-2xl w-full max-w-[350px] max-h-[85vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 pt-6 pb-4 border-b shrink-0">
              <h3 className="text-lg font-semibold">Selecionar Convênio</h3>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {convenios.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-4">Nenhum convênio disponível</p>
              ) : (
                convenios.map((convenio) => (
                  <button
                    key={convenio.id}
                    type="button"
                    onClick={() => {
                      setPaymentType('convenio');
                      setConvenioId(convenio.id);
                      setConvenioName(convenio.name);
                      setConvenioModalOpen(false);
                    }}
                    className="w-full p-3 text-left rounded-xl border border-slate-200 hover:border-[#4a9f91] hover:bg-[#4a9f91]/5 transition-colors"
                    data-testid={`convenio-option-${convenio.id}`}
                  >
                    <span className="font-medium text-slate-800">{convenio.name}</span>
                    {convenio.discountPercentage && parseFloat(convenio.discountPercentage) > 0 && (
                      <span className="text-xs text-slate-500 ml-2">({convenio.discountPercentage}% desconto)</span>
                    )}
                  </button>
                ))
              )}
            </div>
            <div className="px-6 py-4 border-t shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConvenioModalOpen(false)}
                className="w-full rounded-full"
              >
                Cancelar
              </Button>
            </div>
          </div>
        </div>
      )}
      {convenioBlockModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setConvenioBlockModalOpen(false)}>
          <div className="bg-white rounded-2xl w-full max-w-[400px] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 pt-6 pb-4 text-center">
              <div className="w-16 h-16 flex items-center justify-center mx-auto mb-4">
                <AlertTriangle className="h-8 w-8 text-amber-500" />
              </div>
              <h3 className="text-lg font-semibold text-gray-800 mb-2">Agendamento por Convênio</h3>
              <p className="text-sm text-gray-600">{convenioBlockReason}</p>
            </div>
            <div className="px-6 pb-2">
              <p className="text-sm text-gray-500 text-center">Entre em contato com a clínica para regularizar seu cadastro:</p>
            </div>
            <div className="px-6 py-4">
              {clinic?.phone && (
                <a
                  href={`https://wa.me/55${clinic.phone.replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-3 w-full py-3 px-4 bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full font-medium transition-colors"
                  data-testid="link-whatsapp-clinic"
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                  </svg>
                  Falar com a clínica via WhatsApp
                </a>
              )}
              {!clinic?.phone && (
                <p className="text-sm text-gray-500 text-center">Entre em contato com a clínica para mais informações.</p>
              )}
            </div>
            <div className="px-6 pb-6">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConvenioBlockModalOpen(false)}
                className="w-full rounded-full"
                data-testid="button-close-convenio-block"
              >
                Fechar
              </Button>
            </div>
          </div>
        </div>
      )}
      {waitlistModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setWaitlistModalOpen(false)}>
          <div className="bg-white rounded-2xl w-full max-w-[450px] max-h-[85vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 pt-6 pb-4 border-b shrink-0">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <Users className="h-5 w-5 text-[#4a9f91]" />
                Lista de Espera
              </h3>
              <p className="text-sm text-slate-500 mt-1">
                Você será notificado quando um horário estiver disponível
              </p>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium">Preferência de Atendimento</Label>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    onClick={() => setWaitlistAcceptAnyDoctor(false)}
                    className={cn(
                      "flex items-center gap-3 p-3 rounded-xl border-2 transition-all text-left",
                      !waitlistAcceptAnyDoctor
                        ? "border-[#4a9f91] bg-cyan-50"
                        : "border-slate-200 hover:border-slate-300"
                    )}
                    data-testid="button-waitlist-specific-doctor"
                  >
                    <div className={cn(
                      "w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0",
                      !waitlistAcceptAnyDoctor ? "border-[#4a9f91]" : "border-slate-300"
                    )}>
                      {!waitlistAcceptAnyDoctor && <div className="w-2 h-2 rounded-full bg-[#4a9f91]" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-slate-800 text-sm">{selectedDoctor?.name}</p>
                      <p className="text-xs text-slate-500">Somente este médico</p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWaitlistAcceptAnyDoctor(true)}
                    className={cn(
                      "flex items-center gap-3 p-3 rounded-xl border-2 transition-all text-left",
                      waitlistAcceptAnyDoctor
                        ? "border-[#4a9f91] bg-cyan-50"
                        : "border-slate-200 hover:border-slate-300"
                    )}
                    data-testid="button-waitlist-any-doctor"
                  >
                    <div className={cn(
                      "w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0",
                      waitlistAcceptAnyDoctor ? "border-[#4a9f91]" : "border-slate-300"
                    )}>
                      {waitlistAcceptAnyDoctor && <div className="w-2 h-2 rounded-full bg-[#4a9f91]" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-slate-800 text-sm">Qualquer {selectedSpecialty || "especialista"}</p>
                      <p className="text-xs text-slate-500">Aceito outro médico da mesma especialidade</p>
                    </div>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">
                  Nome do Paciente *
                  {selectedClientData && (
                    <Badge variant="secondary" className="ml-2 text-xs bg-transparent text-[#4a9f91] border-0">
                      Cliente Cadastrado
                    </Badge>
                  )}
                </Label>
                <div className="relative">
                  <Input
                    value={patientName || ""}
                    onChange={(e) => {
                      const value = titleCase(e.target.value);
                      setPatientName(value);
                      setWaitlistNameQuery(value);
                      setShowWaitlistClientSuggestions(true);
                      if (selectedClientData) {
                        setSelectedClientData(null);
                        setWaitlistContactPhone("");
                        setRealPhone("");
                      }
                    }}
                    onFocus={() => {
                      if (waitlistNameQuery.length >= 2) {
                        setShowWaitlistClientSuggestions(true);
                      }
                    }}
                    onBlur={() => {
                      setTimeout(() => setShowWaitlistClientSuggestions(false), 300);
                    }}
                    placeholder="Digite o nome ou telefone do paciente"
                    className="rounded-full"
                    data-testid="input-waitlist-name"
                  />
                  {showWaitlistClientSuggestions && waitlistClientSuggestions.length > 0 && (
                    <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg z-50 max-h-48 overflow-y-auto">
                      {waitlistClientSuggestions.map((client) => (
                        <button
                          key={client.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setPatientName(client.fullName);
                            const rawPhone = client.phone || "";
                            setRealPhone(rawPhone.replace(/\D/g, ""));
                            setWaitlistContactPhone(rawPhone ? formatPhone(rawPhone) : "");
                            setSelectedClientData({ id: client.id, phone: client.phone, convenioId: client.convenioId || null, convenioNumber: client.convenioNumber || null });
                            setWaitlistNameQuery(client.fullName);
                            setShowWaitlistClientSuggestions(false);
                          }}
                          className="w-full p-3 text-left hover:bg-[#4a9f91]/10 flex items-center gap-3 border-b border-slate-100 last:border-0"
                          data-testid={`waitlist-client-suggestion-${client.id}`}
                        >
                          <Avatar className="h-8 w-8">
                            <AvatarFallback className="bg-[#4a9f91] text-white text-sm">
                              {client.fullName.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-slate-800 truncate">{client.fullName}</p>
                            <p className="text-sm text-slate-500">
                              {client.phone && <span>{maskPhone(client.phone)}</span>}
                              {client.birthDate && (() => {
                                const age = Math.floor((new Date().getTime() - new Date(client.birthDate!).getTime()) / (365.25 * 24 * 60 * 60 * 1000));
                                return <span> - {age} anos</span>;
                              })()}
                            </p>
                          </div>
                          <Badge variant="secondary" className="shrink-0 border-0 text-[#4a9f91] bg-transparent">
                            Já é Cliente
                          </Badge>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">
                  Telefone para Contato (WhatsApp) *
                  {selectedClientData && (
                    <Badge variant="secondary" className="ml-2 text-xs bg-transparent text-[#4a9f91] border-0">
                      Preenchido do cadastro
                    </Badge>
                  )}
                </Label>
                <Input
                  value={waitlistContactPhone}
                  onChange={(e) => {
                    if (!selectedClientData) {
                      setWaitlistContactPhone(formatPhone(e.target.value));
                    }
                  }}
                  readOnly={!!selectedClientData}
                  placeholder="51 99999.9999"
                  className={cn(
                    "rounded-full",
                    selectedClientData && "bg-gray-50 cursor-not-allowed"
                  )}
                  data-testid="input-waitlist-phone"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">Dias da Semana</Label>
                <div className="flex flex-wrap gap-2">
                  {[
                    { key: "todos", label: "Todos" },
                    { key: "segunda", label: "Seg" },
                    { key: "terca", label: "Ter" },
                    { key: "quarta", label: "Qua" },
                    { key: "quinta", label: "Qui" },
                    { key: "sexta", label: "Sex" },
                    { key: "sabado", label: "Sáb" },
                    { key: "domingo", label: "Dom" },
                  ].map((day) => (
                    <button
                      key={day.key}
                      type="button"
                      onClick={() => {
                        if (day.key === "todos") {
                          setWaitlistPreferredWeekdays(["todos"]);
                        } else {
                          const newDays = waitlistPreferredWeekdays.filter((d) => d !== "todos");
                          if (newDays.includes(day.key)) {
                            const filtered = newDays.filter((d) => d !== day.key);
                            setWaitlistPreferredWeekdays(filtered.length > 0 ? filtered : ["todos"]);
                          } else {
                            setWaitlistPreferredWeekdays([...newDays, day.key]);
                          }
                        }
                      }}
                      className={cn(
                        "px-3 py-1.5 rounded-full text-sm font-medium transition-all border-2",
                        (day.key === "todos" && waitlistPreferredWeekdays.includes("todos")) ||
                        (day.key !== "todos" && waitlistPreferredWeekdays.includes(day.key))
                          ? "border-[#4a9f91] bg-[#4a9f91] text-white"
                          : "border-slate-200 text-slate-600 hover:border-[#4a9f91] hover:text-[#4a9f91]"
                      )}
                      data-testid={`button-weekday-${day.key}`}
                    >
                      {day.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-medium">Horário de Preferência</Label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-slate-500">A partir de</Label>
                    <Input
                      type="text"
                      value={waitlistPreferredTimeStart}
                      onChange={(e) => {
                        const value = e.target.value.replace(/[^0-9]/g, "");
                        if (value.length <= 4) {
                          const hours = value.slice(0, 2);
                          const mins = value.slice(2, 4);
                          setWaitlistPreferredTimeStart(value.length <= 2 ? value : `${hours}:${mins}`);
                        }
                      }}
                      placeholder="00:00"
                      className="rounded-full"
                      data-testid="input-waitlist-time-start"
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-slate-500">Até</Label>
                    <Input
                      type="text"
                      value={waitlistPreferredTimeEnd}
                      onChange={(e) => {
                        const value = e.target.value.replace(/[^0-9]/g, "");
                        if (value.length <= 4) {
                          const hours = value.slice(0, 2);
                          const mins = value.slice(2, 4);
                          setWaitlistPreferredTimeEnd(value.length <= 2 ? value : `${hours}:${mins}`);
                        }
                      }}
                      placeholder="00:00"
                      className="rounded-full"
                      data-testid="input-waitlist-time-end"
                    />
                  </div>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 px-6 py-4 border-t shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setWaitlistModalOpen(false)}
                className="rounded-full w-full"
                data-testid="button-waitlist-cancel"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                onClick={() => {
                  if (!patientName.trim()) return;
                  if (!waitlistContactPhone.trim()) return;
                  if (!selectedDoctor) return;
                  waitlistMutation.mutate({
                    clinicId,
                    patientName,
                    contactPhone: selectedClientData ? realPhone : waitlistContactPhone,
                    doctorId: selectedDoctor.id,
                    doctorName: selectedDoctor.name,
                    specialty: selectedSpecialty || undefined,
                    acceptAnyDoctor: waitlistAcceptAnyDoctor,
                    preferredWeekdays: waitlistPreferredWeekdays.includes("todos") ? undefined : waitlistPreferredWeekdays,
                    preferredTimeStart: waitlistPreferredTimeStart || undefined,
                    preferredTimeEnd: waitlistPreferredTimeEnd || undefined,
                    attendanceType,
                  });
                }}
                disabled={waitlistMutation.isPending || !patientName.trim() || !waitlistContactPhone.trim()}
                className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full w-full"
                data-testid="button-waitlist-submit"
              >
                {waitlistMutation.isPending ? "Salvando..." : "Adicionar à Lista"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {fullscreenImage && (
        <div
          className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center p-4 cursor-zoom-out"
          onClick={() => setFullscreenImage(null)}
          data-testid="overlay-fullscreen-image"
        >
          <button
            type="button"
            onClick={() => setFullscreenImage(null)}
            className="absolute top-4 right-4 text-white/90 hover:text-white p-2 rounded-full bg-white/10 hover:bg-white/20"
            data-testid="button-close-fullscreen"
            aria-label="Fechar"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={fullscreenImage}
            alt="Foto de perfil"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl cursor-default"
            data-testid="img-fullscreen"
          />
        </div>
      )}
    </div>
  );
}

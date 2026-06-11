import React, { useState, useEffect, useRef } from "react";
import { useSearch } from "wouter";
import { getVideoUrl } from "@/lib/video-token";
import { io, Socket } from "socket.io-client";
import AdminLayout from "@/components/layout/admin-layout";
import { format, addDays, addMonths, subMonths, startOfMonth, endOfMonth, startOfWeek, endOfWeek, eachDayOfInterval, isSameDay, isToday, getDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { 
  Calendar as CalendarIcon, 
  ChevronLeft, 
  ChevronRight,
  ChevronDown,
  Plus, 
  Search, 
  Filter, 
  MoreHorizontal,
  Clock,
  MapPin,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Trash2,
  Edit,
  Eye,
  UserCheck,
  PlayCircle,
  X,
  Users,
  Stethoscope,
  Wallet,
  Phone,
  MessageCircle,
  Check,
  DollarSign,
  Video,
  Copy,
  Share2,
  CreditCard,
  User,
  Bell,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger,
  DialogFooter,
  DialogDescription,
  DialogClose,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useRealtime } from "@/hooks/use-realtime";
import { useAuth } from "@/hooks/use-auth";
import type { Appointment, TeamMember, Convenio, WaitingList, WaitlistNotification, Client } from "@shared/schema";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { History, Globe, CalendarDays, RotateCcw } from "lucide-react";
import { useClinicModules } from "@/hooks/use-clinic-modules";
import { useIsMobile } from "@/hooks/use-mobile";
type AppointmentStatus = 'scheduled' | 'confirmed' | 'checkin' | 'calling' | 'in-progress' | 'completed' | 'cancelled' | 'no-show';
type AppointmentType = 'consultation' | 'exam' | 'follow-up' | 'emergency';
const STATUS_CONFIG: Record<AppointmentStatus, { label: string, color: string, bg: string, borderColor: string, icon: any }> = {
  'scheduled': { label: 'Agendado', color: 'text-blue-700', bg: 'bg-blue-100', borderColor: 'border-l-blue-600', icon: CalendarIcon },
  'confirmed': { label: 'Confirmado', color: 'text-purple-700', bg: 'bg-purple-100', borderColor: 'border-l-purple-600', icon: CheckCircle2 },
  'checkin': { label: 'Check-in', color: 'text-green-700', bg: 'bg-green-100', borderColor: 'border-l-green-600', icon: MapPin },
  'calling': { label: 'Chamando', color: 'text-amber-700', bg: 'bg-amber-100', borderColor: 'border-l-amber-600', icon: Bell },
  'in-progress': { label: 'Em Atendimento', color: 'text-purple-700', bg: 'bg-purple-200', borderColor: 'border-l-purple-700', icon: Clock },
  'completed': { label: 'Atendimento Finalizado', color: 'text-slate-700', bg: 'bg-slate-200', borderColor: 'border-l-slate-500', icon: CheckCircle2 },
  'cancelled': { label: 'Cancelado', color: 'text-red-700', bg: 'bg-red-100', borderColor: 'border-l-red-600', icon: XCircle },
  'no-show': { label: 'Não Compareceu', color: 'text-orange-700', bg: 'bg-orange-100', borderColor: 'border-l-orange-600', icon: AlertCircle },
};
const STATUS_ORDER: AppointmentStatus[] = ['scheduled', 'confirmed', 'checkin', 'calling', 'in-progress', 'completed'];
function getStatusTransitions(currentStatus: AppointmentStatus): { forward: AppointmentStatus[], backward: AppointmentStatus[], special: AppointmentStatus[] } {
  const currentIndex = STATUS_ORDER.indexOf(currentStatus);
  
  if (currentStatus === 'cancelled' || currentStatus === 'no-show') {
    return { forward: [], backward: [], special: ['scheduled'] };
  }
  
  const forward: AppointmentStatus[] = [];
  const backward: AppointmentStatus[] = [];
  const special: AppointmentStatus[] = [];
  
  if (currentIndex >= 0 && currentIndex < STATUS_ORDER.length - 1) {
    forward.push(STATUS_ORDER[currentIndex + 1]);
  }
  
  if (currentIndex > 0) {
    backward.push(STATUS_ORDER[currentIndex - 1]);
  }
  
  if (currentStatus !== 'completed') {
    special.push('cancelled');
    special.push('no-show');
  }
  
  return { forward, backward, special };
}
type PaymentType = 'particular' | 'convenio' | 'courtesy';
type PaymentStatusType = 'pending' | 'paid' | 'refunded';
type PaymentMethodType = 'dinheiro' | 'debito' | 'credito' | 'pix' | 'pix_online' | 'credito_online' | 'debito_online' | 'apple_pay' | 'google_pay' | 'credito_paciente';
function formatCurrencyInput(value: string): string {
  const numbers = value.replace(/\D/g, '');
  if (!numbers) return '';
  const cents = parseInt(numbers, 10);
  const formatted = (cents / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return formatted;
}
function parseCurrencyToNumber(formatted: string): string {
  if (!formatted) return '';
  if (/^\d+\.?\d*$/.test(formatted.trim())) return formatted.trim();
  const cleaned = formatted.replace(/\./g, '').replace(',', '.');
  return cleaned;
}
const PAYMENT_STATUS_CONFIG: Record<PaymentStatusType, { label: string }> = {
  'pending': { label: 'Pendente' },
  'paid': { label: 'Pago' },
  'refunded': { label: 'Estornado' },
};
const PAYMENT_METHOD_CONFIG: Record<string, { label: string }> = {
  'dinheiro': { label: 'Dinheiro' },
  'debito': { label: 'Cartão de Débito' },
  'credito': { label: 'Cartão de Crédito' },
  'pix': { label: 'Pix' },
  'pix_online': { label: 'PIX Online (Stripe)' },
  'credito_online': { label: 'Crédito Online (Stripe)' },
  'debito_online': { label: 'Débito Online (Stripe)' },
  'apple_pay': { label: 'Apple Pay' },
  'google_pay': { label: 'Google Pay' },
  'credito_paciente': { label: 'Crédito do Paciente' },
};
interface AppointmentFormData {
  patientName: string;
  patientPhone?: string;
  patientCpf?: string;
  patientAge?: string;
  date: string;
  time: string;
  duration: number;
  type: AppointmentType;
  status: AppointmentStatus;
  doctor: string;
  specialty?: string;
  paymentType: PaymentType;
  paymentStatus: PaymentStatusType;
  paymentMethod?: PaymentMethodType;
  paymentAmount?: string;
  convenioId?: number;
  convenioName?: string;
  convenioNumber?: string;
  notes?: string;
  attendanceType: 'presencial' | 'telemedicina';
}
function AppointmentCard({ 
  appointment, 
  onUpdate, 
  onDelete,
  teamMembers = [],
  onConfirm,
  onCheckin,
  onCancel,
}: { 
  appointment: Appointment, 
  onUpdate: (id: string, data: Partial<Appointment>) => void,
  onDelete: (id: string) => void,
  teamMembers?: TeamMember[],
  onConfirm?: (apt: Appointment) => void,
  onCheckin?: (apt: Appointment) => void,
  onCancel?: (apt: Appointment) => void,
}) {
  const doctor = teamMembers.find(m => 
    m.name === appointment.doctor || 
    m.name.toLowerCase().includes(appointment.doctor.toLowerCase()) ||
    appointment.doctor.toLowerCase().includes(m.name.toLowerCase())
  );
  const status = STATUS_CONFIG[appointment.status as AppointmentStatus] || STATUS_CONFIG['scheduled'];
  const [editOpen, setEditOpen] = useState(false);
  const [editData, setEditData] = useState<AppointmentFormData>({
    patientName: appointment.patientName,
    date: appointment.date,
    time: appointment.time,
    duration: appointment.duration,
    type: appointment.type as AppointmentType,
    status: appointment.status as AppointmentStatus,
    doctor: appointment.doctor,
    specialty: appointment.specialty || '',
    paymentType: (appointment.paymentType as PaymentType) || 'particular',
    paymentStatus: (appointment.paymentStatus as PaymentStatusType) || 'pending',
    paymentMethod: appointment.paymentMethod as PaymentMethodType | undefined,
    paymentAmount: appointment.paymentAmount || undefined,
    notes: appointment.notes || '',
    attendanceType: (appointment.attendanceType as 'presencial' | 'telemedicina') || 'presencial',
  });
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [tempPaymentMethod, setTempPaymentMethod] = useState<PaymentMethodType>('dinheiro');
  const [tempPaymentAmount, setTempPaymentAmount] = useState('');
  const [tempReceivedAmount, setTempReceivedAmount] = useState('');
  const [telemedicineShareModalOpen, setTelemedicineShareModalOpen] = useState(false);
  const { toast } = useToast();
  const { data: convenios = [] } = useQuery<Convenio[]>({
    queryKey: ['convenios'],
    queryFn: async () => {
      const response = await fetch('/api/convenios');
      if (!response.ok) throw new Error('Failed');
      return response.json();
    },
  });
  const { data: creditBalanceData } = useQuery<{ balance: number }>({
    queryKey: ['patient-credits', 'balance', appointment.clientId],
    queryFn: async () => {
      if (!appointment.clientId) return { balance: 0 };
      const response = await fetch(`/api/patient-credits/balance/${appointment.clientId}`);
      if (!response.ok) return { balance: 0 };
      return response.json();
    },
    enabled: !!appointment.clientId,
  });
  const creditBalance = creditBalanceData?.balance ?? 0;
  const handleSaveEdit = () => {
    const updateData = {
      ...editData,
      patientAge: editData.patientAge ? parseInt(editData.patientAge) : null,
    };
    onUpdate(appointment.id, updateData as Partial<Appointment>);
    setEditOpen(false);
  };
  const transitions = getStatusTransitions(appointment.status as AppointmentStatus);
  
  return (
    <>
      <motion.div 
        initial={{ opacity: 0, y: 5 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={() => setEditOpen(true)}
        className={cn(
          "group relative grid grid-cols-[75px_100px_minmax(0,1fr)_75px_100px_70px_50px_130px] items-center gap-3 px-3 py-2 rounded-lg transition-all hover:shadow-md cursor-pointer overflow-hidden border border-slate-100",
          appointment.status === 'scheduled' && "bg-blue-100",
          appointment.status === 'confirmed' && "bg-purple-100",
          appointment.status === 'checkin' && "bg-green-100",
          appointment.status === 'calling' && "bg-amber-100 animate-pulse",
          appointment.status === 'in-progress' && "bg-purple-200 cosmic-glow-effect",
          appointment.status === 'completed' && "bg-slate-200",
          appointment.status === 'cancelled' && "bg-red-100",
          appointment.status === 'no-show' && "bg-orange-100"
        )}
        data-testid={`card-appointment-${appointment.id}`}
      >
        {appointment.status === 'in-progress' && (
          <div className="cosmic-dust-container">
            <div className="cosmic-particle cosmic-particle-1" />
            <div className="cosmic-particle cosmic-particle-2" />
            <div className="cosmic-particle cosmic-particle-3" />
            <div className="cosmic-particle cosmic-particle-4" />
            <div className="cosmic-particle cosmic-particle-5" />
            <div className="cosmic-particle cosmic-particle-6" />
          </div>
        )}
        
        {/* Coluna 1: Horário + Pagamento + Telemedicina */}
        <div className="flex items-center gap-1 min-w-0 overflow-hidden whitespace-nowrap">
          <span className="text-xs font-bold text-slate-600">{appointment.time}</span>
          <DollarSign className={cn("h-3 w-3 shrink-0", appointment.paymentStatus === 'paid' ? "text-green-500" : appointment.paymentStatus === 'refunded' ? "text-amber-500" : "text-red-500")} />
          {appointment.source === 'online' && (
            <Globe className="h-3 w-3 shrink-0 text-blue-500" />
          )}
          {appointment.attendanceType === 'telemedicina' && (
            appointment.telemedicineRoomId ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setTelemedicineShareModalOpen(true);
                }}
                className="p-0.5 rounded hover:bg-[#4a9f91]/20 transition-colors"
                title="Compartilhar link de telemedicina"
                data-testid="btn-telemedicine-share"
              >
                <Video className="h-3.5 w-3.5 text-[#4a9f91]" />
              </button>
            ) : (
              <Video className="h-3.5 w-3.5 text-[#4a9f91]" />
            )
          )}
        </div>
        
        {/* Coluna 2: Status */}
        <div className="min-w-0 overflow-hidden">
          <Badge variant="secondary" className={cn("text-[10px] h-5 px-2 font-medium whitespace-nowrap", status.bg, status.color)}>
            {status.label}
          </Badge>
        </div>
        
        {/* Coluna 3: Nome do Paciente */}
        <div className="flex items-center gap-1 min-w-0 overflow-hidden">
          <span className="text-sm font-semibold truncate text-slate-700">{appointment.patientName}</span>
          {appointment.patientAge && (
            <span className="text-xs text-slate-400 shrink-0">{appointment.patientAge}a</span>
          )}
          {creditBalance > 0 && appointment.status !== 'completed' && (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200 shrink-0" data-testid={`badge-credit-${appointment.id}`}>
              <Wallet className="h-2.5 w-2.5" />
              R${creditBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
          )}
          {appointment.status === 'completed' && appointment.paymentStatus === 'paid' && (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-slate-100 text-slate-500 border border-slate-200 shrink-0" data-testid={`badge-credit-used-${appointment.id}`}>
              <CheckCircle2 className="h-2.5 w-2.5" />
              Crédito
            </span>
          )}
        </div>
        
        {/* Coluna 4: Tipo de Atendimento */}
        <div className="min-w-0 overflow-hidden whitespace-nowrap">
          <span className={cn("text-[10px] font-medium", appointment.type === 'emergency' ? "text-red-500 flex items-center gap-1" : "text-slate-500")}>
            {appointment.type === 'consultation' && "Consulta"}
            {appointment.type === 'follow-up' && "Retorno"}
            {appointment.type === 'exam' && "Exame"}
            {appointment.type === 'emergency' && (
              <>
                <AlertCircle className="h-3.5 w-3.5 text-red-500" />
                Emerg.
              </>
            )}
          </span>
        </div>
        
        {/* Coluna 5: Especialidade */}
        <span className="text-[10px] font-medium text-[#4a9f91] truncate min-w-0 overflow-hidden">
          {appointment.specialty || '-'}
        </span>
        
        {/* Coluna 6: Tipo de Pagamento */}
        <span className={cn("text-[10px] font-medium truncate min-w-0 overflow-hidden", 
          appointment.paymentType === 'courtesy' ? "text-slate-400" :
          appointment.paymentType === 'convenio' ? "text-purple-600" : "text-emerald-600"
        )}>
          {appointment.paymentType === 'courtesy' ? 'Cortesia' : appointment.paymentType === 'convenio' ? 'Conv.' : 'Part.'}
        </span>
        
        {/* Coluna 7: Duração */}
        <span className="text-xs text-slate-400 text-center min-w-0 overflow-hidden whitespace-nowrap">{appointment.duration || 30}m</span>
        
        {/* Coluna 8: Profissional */}
        <div className="flex items-center gap-2 min-w-0 overflow-hidden">
          <Avatar className="h-8 w-8 shrink-0">
            {doctor?.avatar ? (
              <AvatarImage src={doctor.avatar} alt={appointment.doctor} />
            ) : null}
            <AvatarFallback className="bg-slate-100 text-slate-600 text-xs font-bold">
              {appointment.doctor.charAt(0)}
            </AvatarFallback>
          </Avatar>
          <span className="text-xs text-slate-600 font-medium truncate">{appointment.doctor}</span>
        </div>
        <div className="absolute top-1/2 -translate-y-1/2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity" style={{ zIndex: 20 }}>
          {(appointment.status === 'scheduled') && onConfirm && (
            <button
              className="w-6 h-6 rounded-full bg-blue-500 text-white flex items-center justify-center hover:bg-blue-600 shadow-sm"
              title="Confirmar"
              onClick={(e) => { e.stopPropagation(); onConfirm(appointment); }}
              data-testid={`btn-list-confirm-${appointment.id}`}
            >
              <Check className="h-3 w-3" />
            </button>
          )}
          {(appointment.status === 'scheduled' || appointment.status === 'confirmed') && onCheckin && (
            <button
              className="w-6 h-6 rounded-full bg-green-500 text-white flex items-center justify-center hover:bg-green-600 shadow-sm"
              title="Check-in"
              onClick={(e) => { e.stopPropagation(); onCheckin(appointment); }}
              data-testid={`btn-list-checkin-${appointment.id}`}
            >
              <UserCheck className="h-3 w-3" />
            </button>
          )}
          {(appointment.status === 'scheduled' || appointment.status === 'confirmed') && onCancel && (
            <button
              className="w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center hover:bg-red-600 shadow-sm"
              title="Cancelar"
              onClick={(e) => { e.stopPropagation(); onCancel(appointment); }}
              data-testid={`btn-list-cancel-${appointment.id}`}
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </motion.div>
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-[500px] max-h-[85vh] flex flex-col p-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
            <DialogTitle className="flex items-center gap-2">
              Editar Agendamento
              {appointment.source === 'online' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700 border border-blue-200">
                  <Globe className="w-3 h-3" />
                  ONLINE
                </span>
              )}
              {appointment.attendanceType === 'telemedicina' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#4a9f91]/10 text-[#4a9f91] border border-[#4a9f91]/20">
                  <Video className="w-3 h-3" />
                  TELEMEDICINA
                </span>
              )}
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
            <div className="space-y-2 opacity-60">
              <Label className="text-slate-400">Nome do Paciente</Label>
              <Input
                value={editData.patientName}
                readOnly
                className="bg-slate-100 cursor-not-allowed rounded-full text-slate-500 border-slate-200"
              />
            </div>
            <div className="grid grid-cols-2 gap-4 opacity-60">
              <div className="space-y-2">
                <Label className="text-slate-400">Data</Label>
                <Input
                  value={editData.date.split('-').reverse().join('/')}
                  readOnly
                  className="bg-slate-100 cursor-not-allowed rounded-full text-slate-500 border-slate-200"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-400">Horário</Label>
                <Input
                  value={`${editData.time}Hrs`}
                  readOnly
                  className="bg-slate-100 cursor-not-allowed rounded-full text-slate-500 border-slate-200"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 opacity-60">
              <div className="space-y-2">
                <Label className="text-slate-400">Especialista</Label>
                <Input
                  value={editData.doctor}
                  readOnly
                  className="bg-slate-100 cursor-not-allowed rounded-full text-slate-500 border-slate-200"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-400">Especialidade</Label>
                <Input
                  value={editData.specialty || ''}
                  readOnly
                  className="bg-slate-100 cursor-not-allowed rounded-full text-slate-500 border-slate-200"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 opacity-60">
              <div className="space-y-2">
                <Label className="text-slate-400">Tipo de Convênio</Label>
                <Input
                  value={editData.paymentType === 'courtesy' ? 'Cortesia' : editData.paymentType === 'particular' ? 'Particular' : 'Convênio'}
                  readOnly
                  className="bg-slate-100 cursor-not-allowed rounded-full text-slate-500 border-slate-200"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-slate-400">Tipo de Atendimento</Label>
                <Input
                  value={
                    editData.type === 'consultation' ? 'Consulta' :
                    editData.type === 'exam' ? 'Exame' :
                    editData.type === 'follow-up' ? 'Retorno' : 'Emergência'
                  }
                  readOnly
                  className="bg-slate-100 cursor-not-allowed rounded-full text-slate-500 border-slate-200"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <CalendarIcon className="h-4 w-4" />
                Status do Agendamento
              </Label>
              <Select value={editData.status} onValueChange={(value: AppointmentStatus) => setEditData({ ...editData, status: value })}>
                <SelectTrigger className="rounded-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(STATUS_CONFIG).map(([key, config]) => (
                    <SelectItem key={key} value={key}>{config.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {editData.status === 'completed' && appointment.status !== 'completed' && creditBalance > 0 && (
                <div className="mt-2 p-3 bg-amber-50 border border-amber-200 rounded-xl" data-testid="credit-consumption-warning">
                  <div className="flex items-center gap-2 text-amber-700 text-sm">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span className="font-medium">Ao finalizar, o crédito do paciente será consumido.</span>
                  </div>
                </div>
              )}
            </div>
            {appointment.clientId && (
              <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50" data-testid="credit-balance-section">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wallet className="h-4 w-4 text-emerald-600" />
                    <span className="text-sm font-medium text-emerald-700">Créditos do Paciente</span>
                  </div>
                  <span className={cn("text-sm font-bold", creditBalance > 0 ? "text-emerald-700" : "text-slate-400")} data-testid="text-credit-balance">
                    R$ {creditBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            )}
            <div className={cn("space-y-2", editData.paymentStatus === 'paid' && "opacity-60")}>
              <Label className={cn("flex items-center gap-2", editData.paymentStatus === 'paid' && "text-slate-400")}>
                <Wallet className="h-4 w-4" />
                Status de Pagamento
              </Label>
              {editData.paymentStatus === 'paid' ? (
                <Input
                  value={PAYMENT_STATUS_CONFIG[editData.paymentStatus]?.label || ''}
                  readOnly
                  className="bg-slate-100 cursor-not-allowed rounded-full text-slate-500 border-slate-200"
                />
              ) : (
                <Select 
                  value={editData.paymentStatus} 
                  onValueChange={(value: PaymentStatusType) => {
                    if (value === 'paid' && editData.paymentStatus !== 'paid') {
                      setTempPaymentMethod(editData.paymentMethod || 'dinheiro');
                      const doctorMember = teamMembers.find(m => m.name === appointment.doctor);
                      const basePrice = (editData.paymentType === 'courtesy') ? '0' : (editData.paymentAmount || doctorMember?.consultationPrice || '');
                      let defaultPrice = String(basePrice);
                      if (!editData.paymentAmount && basePrice && editData.paymentType === 'convenio' && appointment.convenioId) {
                        const convenio = convenios.find(c => String(c.id) === String(appointment.convenioId));
                        if (convenio?.discountPercentage) {
                          defaultPrice = String((parseFloat(String(basePrice)) * (1 - parseFloat(String(convenio.discountPercentage)) / 100)).toFixed(2));
                        }
                      }
                      setTempPaymentAmount(defaultPrice);
                      setPaymentModalOpen(true);
                    } else if (value === 'pending') {
                      setEditData({ ...editData, paymentStatus: value, paymentMethod: undefined, paymentAmount: undefined });
                    }
                  }}
                >
                  <SelectTrigger className="rounded-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(PAYMENT_STATUS_CONFIG).map(([key, config]) => (
                      <SelectItem key={key} value={key}>{config.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              {editData.paymentType === 'courtesy' && (
                <div className="flex items-center gap-1.5 mt-2 text-[11px] text-slate-400">
                  <CheckCircle2 className="h-3 w-3" />
                  <span className="font-medium">Cortesia</span>
                  <span className="text-slate-300">|</span>
                  <span className="font-semibold">R$ 0,00</span>
                </div>
              )}
              {editData.paymentStatus === 'paid' && editData.paymentMethod && editData.paymentAmount && editData.paymentType !== 'courtesy' && (
                <div className="mt-2 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] text-green-600">
                    <CheckCircle2 className="h-3 w-3" />
                    <span className="font-medium">Pago</span>
                    <span className="text-green-400">|</span>
                    <span>{PAYMENT_METHOD_CONFIG[editData.paymentMethod]?.label}</span>
                    <span className="text-green-400">|</span>
                    <span className="font-semibold">R$ {parseFloat(editData.paymentAmount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                  </div>
                  {editData.paymentType === 'convenio' && appointment.convenioId && (() => {
                    const convenio = convenios.find(c => String(c.id) === String(appointment.convenioId));
                    const discountPct = convenio?.discountPercentage ? parseFloat(String(convenio.discountPercentage)) : 0;
                    if (discountPct > 0) {
                      const patientPct = Math.round((100 - discountPct) * 100) / 100;
                      return (
                        <div className="flex items-center gap-1.5 text-[11px] text-purple-500 ml-4" data-testid="convenio-breakdown">
                          <span>{discountPct}% convênio</span>
                          <span className="text-purple-300">|</span>
                          <span className="font-medium">{patientPct}% paciente</span>
                        </div>
                      );
                    }
                    return null;
                  })()}
                </div>
              )}
            </div>
            <Dialog open={paymentModalOpen} onOpenChange={setPaymentModalOpen}>
              <DialogContent className="sm:max-w-[400px] p-0">
                <DialogHeader className="px-6 pt-6 pb-4 border-b">
                  <DialogTitle className="flex items-center gap-2">
                    <Wallet className="h-5 w-5 text-green-600" />
                    Registrar Pagamento
                  </DialogTitle>
                </DialogHeader>
                <div className="p-6 space-y-4">
                  {editData.paymentType === 'convenio' && appointment.convenioId && (() => {
                    const doctorMember = teamMembers.find(m => m.name === appointment.doctor);
                    const basePriceVal = doctorMember?.consultationPrice || '';
                    const convenio = convenios.find(c => String(c.id) === String(appointment.convenioId));
                    const discountPct = convenio?.discountPercentage ? parseFloat(String(convenio.discountPercentage)) : 0;
                    if (basePriceVal && discountPct > 0) {
                      const basePriceNum = parseFloat(String(basePriceVal));
                      const discountAmount = basePriceNum * (discountPct / 100);
                      const finalPrice = basePriceNum - discountAmount;
                      return (
                        <div className="bg-purple-50 border border-purple-200 rounded-xl p-3 space-y-1">
                          <div className="flex justify-between text-sm">
                            <span className="text-slate-600">Valor base:</span>
                            <span className="font-medium">R$ {basePriceNum.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                          </div>
                          <div className="flex justify-between text-sm text-purple-600">
                            <span>Desconto {convenio?.name || 'Convênio'} ({discountPct}%):</span>
                            <span>-R$ {discountAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                          </div>
                          <div className="flex justify-between text-sm font-bold border-t border-purple-200 pt-1">
                            <span>Valor final ({Math.round((100 - discountPct) * 100) / 100}% paciente):</span>
                            <span>R$ {finalPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  })()}
                  <div className="space-y-2">
                    <Label>Forma de Pagamento</Label>
                    <Select value={tempPaymentMethod} onValueChange={(v: PaymentMethodType) => { setTempPaymentMethod(v); if (v !== 'dinheiro') setTempReceivedAmount(''); }}>
                      <SelectTrigger className="rounded-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="dinheiro">Dinheiro</SelectItem>
                        <SelectItem value="debito">Cartão de Débito</SelectItem>
                        <SelectItem value="credito">Cartão de Crédito</SelectItem>
                        <SelectItem value="pix">Pix</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Valor (R$)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={tempPaymentAmount}
                      readOnly
                      className="rounded-full bg-slate-50"
                    />
                  </div>
                  {tempPaymentMethod === 'dinheiro' && (
                    <div className="space-y-2">
                      <Label>Valor Recebido (R$)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        value={tempReceivedAmount}
                        onChange={(e) => setTempReceivedAmount(e.target.value)}
                        placeholder="0,00"
                        className="rounded-full"
                      />
                      {tempReceivedAmount && tempPaymentAmount && parseFloat(tempReceivedAmount) > parseFloat(tempPaymentAmount) && (
                        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mt-2">
                          <div className="flex items-center gap-2 text-amber-700">
                            <Wallet className="h-4 w-4" />
                            <span className="text-sm font-medium">
                              Troco: R$ {(parseFloat(tempReceivedAmount) - parseFloat(tempPaymentAmount)).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <DialogFooter className="grid grid-cols-2 gap-3 px-6 py-4 border-t">
                  <Button 
                    variant="outline" 
                    onClick={() => setPaymentModalOpen(false)} 
                    className="rounded-full"
                  >
                    Cancelar
                  </Button>
                  <Button 
                    onClick={() => {
                      if (!tempPaymentAmount || parseFloat(tempPaymentAmount) <= 0) return;
                      setEditData({ 
                        ...editData, 
                        paymentStatus: 'paid', 
                        paymentMethod: tempPaymentMethod, 
                        paymentAmount: tempPaymentAmount 
                      });
                      setPaymentModalOpen(false);
                    }}
                    className="bg-green-600 hover:bg-green-700 text-white rounded-full"
                    disabled={!tempPaymentAmount || parseFloat(tempPaymentAmount) <= 0}
                  >
                    Confirmar
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            {appointment.attendanceType === 'telemedicina' && appointment.telemedicineRoomId && (
              <div className="p-4 bg-gradient-to-r from-[#4a9f91]/10 to-[#5cc4b3]/10 rounded-xl">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Video className="w-4 h-4 text-[#4a9f91]" />
                    <span className="text-sm font-medium text-slate-700">Link da Videochamada</span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="flex-1 rounded-full text-[#4a9f91] border-[#4a9f91] hover:bg-[#4a9f91]/10"
                    onClick={async () => {
                      try {
                        const url = await getVideoUrl(appointment.telemedicineRoomId!);
                        navigator.clipboard.writeText(url);
                        toast({ title: "Link copiado!", description: "O link foi copiado para a área de transferência" });
                      } catch { toast({ title: "Erro", description: "Não foi possível gerar o link seguro", variant: "destructive" }); }
                    }}
                    data-testid="btn-copy-edit-day-link"
                  >
                    <Copy className="w-4 h-4 mr-1" />
                    Copiar
                  </Button>
                  {appointment.patientPhone && (
                    <Button
                      type="button"
                      size="sm"
                      className="flex-1 rounded-full bg-[#4a9f91] hover:bg-green-600 text-white"
                      onClick={async () => {
                        try {
                          const phone = appointment.patientPhone?.replace(/\D/g, '');
                          const videoUrl = await getVideoUrl(appointment.telemedicineRoomId!);
                          const dateFormatted = format(new Date(appointment.date + 'T12:00:00'), "dd/MM/yyyy", { locale: ptBR });
                          const message = encodeURIComponent(
                            `Olá ${appointment.patientName}! 👋\n\n` +
                            `Sua consulta por telemedicina está agendada para:\n` +
                            `📅 ${dateFormatted} às ${appointment.time}\n` +
                            `👨‍⚕️ ${appointment.doctor}\n\n` +
                            `📹 Link da videochamada:\n` +
                            `${videoUrl}\n\n` +
                            `Acesse o link no horário agendado para iniciar a consulta.`
                          );
                          window.open(`https://wa.me/55${phone}?text=${message}`, '_blank');
                        } catch { toast({ title: "Erro", description: "Não foi possível gerar o link seguro", variant: "destructive" }); }
                      }}
                      data-testid="btn-whatsapp-edit-day"
                    >
                      <MessageCircle className="w-4 h-4 mr-1" />
                      WhatsApp
                    </Button>
                  )}
                </div>
              </div>
            )}
            <div className={cn("space-y-2", editData.paymentStatus === 'paid' && editData.status !== 'cancelled' && "opacity-60")}>
              <Label htmlFor="edit-notes" className={editData.paymentStatus === 'paid' && editData.status !== 'cancelled' ? "text-slate-400" : ""}>Observações</Label>
              <Textarea
                id="edit-notes"
                value={editData.notes}
                onChange={(e) => setEditData({ ...editData, notes: e.target.value })}
                rows={3}
                readOnly={editData.paymentStatus === 'paid' && editData.status !== 'cancelled'}
                className={editData.paymentStatus === 'paid' && editData.status !== 'cancelled' ? "bg-slate-100 cursor-not-allowed text-slate-500 border-slate-200" : ""}
              />
            </div>
          </div>
          <DialogFooter className="grid grid-cols-2 gap-3 px-6 py-4 border-t shrink-0">
            <Button variant="outline" onClick={() => setEditOpen(false)} className="rounded-full w-full">Cancelar</Button>
            <Button onClick={handleSaveEdit} className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full w-full">Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Modal de Compartilhamento de Telemedicina */}
      <Dialog open={telemedicineShareModalOpen} onOpenChange={setTelemedicineShareModalOpen}>
        <DialogContent className="sm:max-w-[400px] p-0 overflow-hidden">
          <DialogHeader className="px-6 pt-6 pb-4 border-b bg-gradient-to-r from-[#4a9f91] to-[#5cc4b3]">
            <DialogTitle className="text-white flex items-center gap-2">
              <Video className="h-5 w-5" />
              Link da Videochamada
            </DialogTitle>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="space-y-2">
              <Label className="text-slate-600">Paciente</Label>
              <p className="font-medium text-slate-800">{appointment.patientName}</p>
            </div>
            <div className="space-y-2">
              <Label className="text-slate-600">Data e Horário</Label>
              <p className="font-medium text-slate-800">
                {format(new Date(appointment.date + 'T12:00:00'), "dd/MM/yyyy", { locale: ptBR })} às {appointment.time}
              </p>
            </div>
            <div className="space-y-2">
              <Label className="text-slate-600">Link de Acesso</Label>
              <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
                <p className="text-xs text-slate-600 break-all font-mono" data-testid="text-video-link">
                  {`${window.location.origin}/videochamada/${appointment.telemedicineRoomId}`}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1 rounded-full text-[#4a9f91] border-[#4a9f91] hover:bg-[#4a9f91]/10"
                onClick={async () => {
                  try {
                    const url = await getVideoUrl(appointment.telemedicineRoomId!);
                    navigator.clipboard.writeText(url);
                    toast({ title: "Link copiado!", description: "O link foi copiado para a área de transferência" });
                  } catch { toast({ title: "Erro", description: "Não foi possível gerar o link seguro", variant: "destructive" }); }
                }}
                data-testid="btn-copy-link-card"
              >
                <Copy className="w-4 h-4 mr-2" />
                Copiar Link
              </Button>
              {appointment.patientPhone && (
                <Button
                  type="button"
                  className="flex-1 rounded-full bg-[#4a9f91] hover:bg-green-600 text-white"
                  onClick={async () => {
                    try {
                      const phone = appointment.patientPhone?.replace(/\D/g, '');
                      const videoUrl = await getVideoUrl(appointment.telemedicineRoomId!);
                      const dateFormatted = format(new Date(appointment.date + 'T12:00:00'), "dd/MM/yyyy", { locale: ptBR });
                      const message = encodeURIComponent(
                        `Olá ${appointment.patientName}! 👋\n\n` +
                        `Sua consulta por telemedicina está agendada para:\n` +
                        `📅 ${dateFormatted} às ${appointment.time}\n` +
                        `👨‍⚕️ ${appointment.doctor}\n\n` +
                        `📹 Link da videochamada:\n` +
                        `${videoUrl}\n\n` +
                        `Acesse o link no horário agendado para iniciar a consulta.`
                      );
                      window.open(`https://wa.me/55${phone}?text=${message}`, '_blank');
                    } catch { toast({ title: "Erro", description: "Não foi possível gerar o link seguro", variant: "destructive" }); }
                  }}
                  data-testid="btn-whatsapp-card"
                >
                  <MessageCircle className="w-4 h-4 mr-2" />
                  WhatsApp
                </Button>
              )}
            </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t">
            <Button
              variant="outline"
              onClick={() => setTelemedicineShareModalOpen(false)}
              className="w-full rounded-full"
            >
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
function TimeSlot({ 
  time, 
  appointments, 
  onUpdate,
  onDelete,
  onQuickAdd,
  date,
  showCurrentTimeLine,
  currentMinuteOffset,
  teamMembers = [],
  onConfirm,
  onCheckin,
  onCancel,
}: { 
  time: string, 
  appointments: Appointment[], 
  onUpdate: (id: string, data: Partial<Appointment>) => void,
  onDelete: (id: string) => void,
  onQuickAdd: (time: string) => void,
  date: string,
  showCurrentTimeLine?: boolean,
  currentMinuteOffset?: number,
  teamMembers?: TeamMember[],
  onConfirm?: (apt: Appointment) => void,
  onCheckin?: (apt: Appointment) => void,
  onCancel?: (apt: Appointment) => void,
}) {
  const nowBrazil = new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' });
  const brazilDate = new Date(nowBrazil);
  const currentTime = format(brazilDate, 'HH:mm');
  const todayBrazil = format(brazilDate, 'yyyy-MM-dd');
  const isToday = date === todayBrazil;
  const isPastTime = isToday && time <= currentTime;
  return (
    <div className="flex group min-h-[80px] relative" data-testid={`timeslot-${time}`}>
      <div className="w-16 flex-shrink-0 py-2 pr-4 text-right" data-testid={`time-label-${time}`}>
        <span className={cn(
          "text-xs font-medium transition-colors",
          isPastTime ? "text-slate-300" : "text-slate-400 group-hover:text-cyan-600"
        )}>
          {time}
        </span>
      </div>
      
      <div className="flex-1 border-t border-slate-300 py-1 pl-2 relative">
        <div className="absolute top-0 left-0 right-0 h-px bg-cyan-100 opacity-0 group-hover:opacity-100 transition-opacity" />
        
        {showCurrentTimeLine && currentMinuteOffset !== undefined && (
          <div 
            className="absolute left-0 right-0 z-20 pointer-events-none"
            style={{ top: `${(currentMinuteOffset / 60) * 100}%` }}
          >
            <div className="flex items-center">
              <div className="w-3 h-3 rounded-full bg-red-500 -ml-1.5 shadow-md" />
              <div className="flex-1 h-0.5 bg-red-500 shadow-sm" />
            </div>
          </div>
        )}
        
        <div className="flex flex-col gap-1">
          {appointments.map(apt => (
            <AppointmentCard key={apt.id} appointment={apt} onUpdate={onUpdate} onDelete={onDelete} teamMembers={teamMembers} onConfirm={onConfirm} onCheckin={onCheckin} onCancel={onCancel} />
          ))}
          {!isPastTime && (
            <div 
              className="w-full rounded-full hover:bg-[#4a9f91]/5 transition-colors flex items-center justify-center cursor-pointer border border-dashed border-slate-200 hover:border-[#4a9f91] py-2 mt-1"
              onClick={() => onQuickAdd(time)}
            >
              <Button variant="ghost" size="sm" className="text-slate-400 hover:text-[#4a9f91]">
                <Plus className="h-4 w-4 mr-1" /> Agendar
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
function MiniCalendar({ 
  selectedDate, 
  onDateSelect,
  appointmentCounts,
}: { 
  selectedDate: Date, 
  onDateSelect: (date: Date) => void,
  appointmentCounts: Record<string, number>,
}) {
  const [viewMonth, setViewMonth] = useState(selectedDate);
  
  const monthStart = startOfMonth(viewMonth);
  const monthEnd = endOfMonth(viewMonth);
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });
  
  const startDayOfWeek = getDay(monthStart);
  const emptyDays = Array(startDayOfWeek).fill(null);
  return (
    <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
      <div className="flex items-center justify-between mb-4">
        <span className="font-bold text-slate-700 capitalize">
          {format(viewMonth, 'MMMM yyyy', { locale: ptBR })}
        </span>
        <div className="flex gap-1">
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-6 w-6 rounded-full"
            onClick={() => setViewMonth(subMonths(viewMonth, 1))}
            data-testid="button-prev-month"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-6 w-6 rounded-full"
            onClick={() => setViewMonth(addMonths(viewMonth, 1))}
            data-testid="button-next-month"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs mb-2 text-slate-400 font-medium">
        <div>D</div><div>S</div><div>T</div><div>Q</div><div>Q</div><div>S</div><div>S</div>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-sm">
        {emptyDays.map((_, i) => (
          <div key={`empty-${i}`} className="h-8 w-8" />
        ))}
        {daysInMonth.map((day) => {
          const dateStr = format(day, 'yyyy-MM-dd');
          const count = appointmentCounts[dateStr] || 0;
          const isSelected = isSameDay(day, selectedDate);
          const isTodayDate = isToday(day);
          
          return (
            <button 
              key={day.toISOString()} 
              onClick={() => onDateSelect(day)}
              className={cn(
                "h-8 w-8 flex items-center justify-center rounded-full cursor-pointer transition-colors text-slate-600 relative",
                isSelected && "bg-[#4a9f91] text-white hover:bg-[#5cc4b3] shadow-md",
                !isSelected && isTodayDate && "ring-2 ring-cyan-300",
                !isSelected && "hover:bg-slate-100"
              )}
              data-testid={`calendar-day-${dateStr}`}
            >
              {format(day, 'd')}
              {count > 0 && !isSelected && (
                <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#4a9f91]" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
function NewAppointmentDialog({ 
  date, 
  defaultTime,
  onSuccess,
  open,
  onOpenChange,
  lockedDoctorName,
  moduleWaitlist = true,
  moduleTelemedicine = true,
}: { 
  date: Date, 
  defaultTime?: string,
  onSuccess: () => void,
  open: boolean,
  onOpenChange: (open: boolean) => void,
  lockedDoctorName?: string,
  moduleWaitlist?: boolean,
  moduleTelemedicine?: boolean,
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { data: teamMembers = [] } = useQuery<TeamMember[]>({
    queryKey: ['team'],
    queryFn: async () => {
      const response = await fetch('/api/team');
      if (!response.ok) throw new Error('Failed to fetch team');
      return response.json();
    },
  });
  const activeTeamMembers = teamMembers.filter(m => m.isActive);
  const { data: convenios = [] } = useQuery<Convenio[]>({
    queryKey: ['convenios'],
    queryFn: async () => {
      const response = await fetch('/api/convenios');
      if (!response.ok) throw new Error('Failed to fetch convenios');
      return response.json();
    },
  });
  const activeConvenios = convenios.filter(c => c.isActive);
  
  // Filter team members by attendance type
  const [selectedAttendanceType, setSelectedAttendanceType] = useState<'presencial' | 'telemedicina'>('presencial');
  
  const [doctorPickerOpen, setDoctorPickerOpen] = useState(false);
  const [candidateDoctors, setCandidateDoctors] = useState<TeamMember[]>([]);
  const [specialtyModalOpen, setSpecialtyModalOpen] = useState(false);
  const [pendingDoctor, setPendingDoctor] = useState<TeamMember | null>(null);
  const [convenioModalOpen, setConvenioModalOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentChoiceModalOpen, setPaymentChoiceModalOpen] = useState(false);
  const [isProcessingOnlinePayment, setIsProcessingOnlinePayment] = useState(false);
  const pendingOnlinePaymentRef = useRef(false);
  const [tempPaymentMethod, setTempPaymentMethod] = useState<PaymentMethodType>('dinheiro');
  const [tempReceivedAmount, setTempReceivedAmount] = useState('');
  const [creditPopupOpen, setCreditPopupOpen] = useState(false);
  const [creditPopupShownForKey, setCreditPopupShownForKey] = useState<string | null>(null);
  const [creditApplied, setCreditApplied] = useState(false);
  const [appliedCreditAmount, setAppliedCreditAmount] = useState(0);
  const [slotPickerOpen, setSlotPickerOpen] = useState(false);
  const [slotPickerDate, setSlotPickerDate] = useState(format(date, 'yyyy-MM-dd'));
  const [slotPickerCalendarOpen, setSlotPickerCalendarOpen] = useState(false);
  const [waitlistModalOpen, setWaitlistModalOpen] = useState(false);
  const [waitlistContactPhone, setWaitlistContactPhone] = useState('');
  const [waitlistAcceptAnyDoctor, setWaitlistAcceptAnyDoctor] = useState(false);
  const [waitlistPreferredTimeStart, setWaitlistPreferredTimeStart] = useState('');
  const [waitlistPreferredTimeEnd, setWaitlistPreferredTimeEnd] = useState('');
  const [waitlistPreferredWeekdays, setWaitlistPreferredWeekdays] = useState<string[]>(['todos']);
  const [waitlistSelectedClient, setWaitlistSelectedClient] = useState<Client | null>(null);
  const [showWaitlistClientSuggestions, setShowWaitlistClientSuggestions] = useState(false);
  const [waitlistSuccessModalOpen, setWaitlistSuccessModalOpen] = useState(false);
  const [appointmentSuccessModalOpen, setAppointmentSuccessModalOpen] = useState(false);
  const [createdAppointmentInfo, setCreatedAppointmentInfo] = useState<{ 
    patientName: string; 
    date: string; 
    time: string; 
    doctor: string;
    attendanceType?: string;
    telemedicineRoomId?: string;
    patientPhone?: string;
  } | null>(null);
  
  const [clientSearchQuery, setClientSearchQuery] = useState('');
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [showClientSuggestions, setShowClientSuggestions] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  
  const { data: newAptCreditData } = useQuery<{ balance: number }>({
    queryKey: ['patient-credits', 'balance', selectedClient?.id],
    queryFn: async () => {
      if (!selectedClient?.id) return { balance: 0 };
      const response = await fetch(`/api/patient-credits/balance/${selectedClient.id}`);
      if (!response.ok) return { balance: 0 };
      return response.json();
    },
    enabled: !!selectedClient?.id,
  });
  const newAptCreditBalanceRaw = newAptCreditData?.balance ?? 0;
  const newAptCreditBalance = Math.max(0, newAptCreditBalanceRaw - appliedCreditAmount);
  
  const { data: clientSuggestions = [] } = useQuery<Client[]>({
    queryKey: ['clients', 'search', clientSearchQuery],
    queryFn: async () => {
      if (clientSearchQuery.length < 2) return [];
      const response = await fetch(`/api/clients?search=${encodeURIComponent(clientSearchQuery)}`);
      if (!response.ok) return [];
      return response.json();
    },
    enabled: clientSearchQuery.length >= 2,
  });
  
  const { data: clientHistory = [] } = useQuery<Appointment[]>({
    queryKey: ['clients', selectedClient?.id, 'history'],
    queryFn: async () => {
      if (!selectedClient?.id) return [];
      const response = await fetch(`/api/clients/${selectedClient.id}/history`);
      if (!response.ok) return [];
      return response.json();
    },
    enabled: !!selectedClient?.id && historyModalOpen,
  });
  
  const [formData, setFormData] = useState<AppointmentFormData>({
    patientName: '',
    patientPhone: '',
    patientCpf: '',
    patientAge: '',
    date: format(date, 'yyyy-MM-dd'),
    time: defaultTime || '',
    duration: 30,
    type: 'consultation',
    status: 'scheduled',
    doctor: '',
    specialty: '',
    paymentType: 'particular',
    paymentStatus: 'pending',
    notes: '',
    attendanceType: 'presencial',
  });
  const filteredTeamMembersByAttendance = React.useMemo(() => {
    return activeTeamMembers.filter(m => {
      if (selectedAttendanceType === 'presencial') {
        if (m.attendsInPerson === false) return false;
      } else {
        if (m.attendsTelemedicine !== true) return false;
      }
      if (formData.paymentType === 'convenio' && formData.convenioId) {
        const convId = String(formData.convenioId);
        if (!m.acceptedConvenios || !m.acceptedConvenios.includes(convId)) return false;
      }
      return true;
    });
  }, [activeTeamMembers, selectedAttendanceType, formData.paymentType, formData.convenioId]);
  const uniqueSpecialties = React.useMemo(() => {
    const specialties = new Set<string>();
    if (lockedDoctorName) {
      const lockedDoctor = filteredTeamMembersByAttendance.find(m => m.name === lockedDoctorName);
      lockedDoctor?.specialties?.forEach(spec => {
        if (spec) specialties.add(spec);
      });
    } else {
      filteredTeamMembersByAttendance.forEach(member => {
        member.specialties?.forEach(spec => {
          if (spec) specialties.add(spec);
        });
      });
    }
    return Array.from(specialties).sort();
  }, [filteredTeamMembersByAttendance, lockedDoctorName]);
  React.useEffect(() => {
    if (open) {
      setFormData(prev => ({
        ...prev,
        date: format(date, 'yyyy-MM-dd'),
        time: defaultTime || prev.time,
      }));
    }
  }, [open, date, defaultTime]);
  // Auto-select locked doctor when the dialog opens
  React.useEffect(() => {
    if (open && lockedDoctorName && !formData.doctor) {
      const doctor = activeTeamMembers.find(d => d.name === lockedDoctorName);
      if (doctor) {
        const specialties = doctor.specialties || [];
        const firstSpecialty = specialties[0] || '';
        let duration = 30;
        if (doctor.specialtyDurations && firstSpecialty) {
          try {
            const durations = JSON.parse(doctor.specialtyDurations);
            if (durations[firstSpecialty]) duration = durations[firstSpecialty];
          } catch (e) {}
        }
        const basePrice = (formData.paymentType === 'courtesy') ? 0 : (doctor.consultationPrice ? parseFloat(doctor.consultationPrice) : 0);
        setFormData(prev => ({
          ...prev,
          doctor: doctor.name,
          specialty: firstSpecialty,
          duration,
          paymentAmount: basePrice > 0 ? formatCurrencyInput((basePrice * 100).toFixed(0)) : ''
        }));
        setCandidateDoctors([doctor]);
      }
    }
  }, [open, lockedDoctorName, activeTeamMembers]);
  const selectedDoctor = activeTeamMembers.find(d => d.name === formData.doctor);
  
  React.useEffect(() => {
    const popupKey = `${formData.doctor}__${selectedClient?.id}`;
    if (
      formData.doctor && 
      selectedClient && 
      newAptCreditBalance > 0 && 
      formData.paymentType !== 'courtesy' &&
      creditPopupShownForKey !== popupKey
    ) {
      setCreditPopupOpen(true);
      setCreditPopupShownForKey(popupKey);
    }
  }, [formData.doctor, selectedClient, newAptCreditBalance, formData.paymentType]);

  React.useEffect(() => {
    if (!open) {
      setCreditPopupShownForKey(null);
      setCreditPopupOpen(false);
      setCreditApplied(false);
      setAppliedCreditAmount(0);
    }
  }, [open]);

  React.useEffect(() => {
    if (creditApplied) {
      setCreditApplied(false);
      setAppliedCreditAmount(0);
    }
  }, [formData.doctor, formData.paymentType]);
  
  // Get current Brazil time
  const getBrazilTime = () => {
    const nowBrazil = new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' });
    return new Date(nowBrazil);
  };
  
  const brazilNow = getBrazilTime();
  const currentBrazilTime = format(brazilNow, 'HH:mm');
  const todayBrazil = format(brazilNow, 'yyyy-MM-dd');
  const isTodaySelected = slotPickerDate === todayBrazil;
  const isFormDateToday = formData.date === todayBrazil;
  // Auto-check availability when doctor is selected (for initial time validation)
  const { data: initialAvailability = [] } = useQuery<{ time: string; available: boolean }[]>({
    queryKey: ['availability', selectedDoctor?.id, formData.date, formData.duration],
    queryFn: async () => {
      if (!selectedDoctor || !formData.date) return [];
      const response = await fetch(`/api/availability?doctorId=${selectedDoctor.id}&date=${formData.date}&duration=${formData.duration}`);
      if (!response.ok) throw new Error('Failed to fetch availability');
      return response.json();
    },
    enabled: !!selectedDoctor && !!formData.date && open,
  });
  
  const convenioScheduleData = React.useMemo(() => {
    if (formData.paymentType !== 'convenio' || !formData.convenioId || !selectedDoctor) return null;
    const convId = String(formData.convenioId);
    let schedules: Record<string, any> = {};
    try {
      if (selectedDoctor.convenioSchedules) {
        schedules = typeof selectedDoctor.convenioSchedules === 'string' 
          ? JSON.parse(selectedDoctor.convenioSchedules) 
          : selectedDoctor.convenioSchedules;
      }
    } catch (e) {}
    const schedule = schedules[convId];
    if (!schedule || schedule.type !== 'custom') return null;
    const blocks = schedule.blocks || schedule.timeBlocks || [];
    if (blocks.length === 0) return null;
    const allDays = new Set<string>();
    const longToShort: Record<string, string> = { 'domingo': 'sun', 'segunda': 'mon', 'terca': 'tue', 'quarta': 'wed', 'quinta': 'thu', 'sexta': 'fri', 'sabado': 'sat' };
    blocks.forEach((block: any) => {
      const blockDays = block.days || schedule.days || [];
      blockDays.forEach((d: string) => {
        const normalized = longToShort[d.toLowerCase()] || d.toLowerCase();
        allDays.add(normalized);
      });
    });
    return { blocks, allDays: Array.from(allDays) };
  }, [formData.paymentType, formData.convenioId, selectedDoctor]);

  const convenioOverride = React.useMemo(() => {
    if (!convenioScheduleData) return null;
    const { blocks } = convenioScheduleData;
    const dateObj = new Date(slotPickerDate + 'T12:00:00');
    const dayOfWeek = dateObj.getDay();
    const shortDayNames = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    const longDayNames = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
    const shortDay = shortDayNames[dayOfWeek];
    const longDay = longDayNames[dayOfWeek];
    const matchingBlocks = blocks.filter((block: any) => {
      const blockDays = block.days || [];
      return blockDays.includes(shortDay) || blockDays.includes(longDay);
    });
    if (matchingBlocks.length === 0) return { noMatch: true } as any;
    let earliest = '23:59';
    let latest = '00:00';
    matchingBlocks.forEach((b: any) => {
      if (b.startTime < earliest) earliest = b.startTime;
      if (b.endTime > latest) latest = b.endTime;
    });
    return { startTime: earliest, endTime: latest, blocks: matchingBlocks };
  }, [convenioScheduleData, slotPickerDate]);

  const effectiveWorkDays = React.useMemo(() => {
    const baseDays = selectedDoctor?.workDays || [];
    if (formData.paymentType === 'convenio' && convenioScheduleData?.allDays) {
      return convenioScheduleData.allDays;
    }
    return baseDays;
  }, [selectedDoctor?.workDays, convenioScheduleData, formData.paymentType]);

  const { data: availability = [], isLoading: isLoadingAvailability } = useQuery<{ time: string; available: boolean }[]>({
    queryKey: ['availability', selectedDoctor?.id, slotPickerDate, formData.duration, convenioOverride?.startTime, convenioOverride?.endTime],
    queryFn: async () => {
      if (!selectedDoctor) return [];
      if (convenioOverride?.noMatch) return [];
      let url = `/api/availability?doctorId=${selectedDoctor.id}&date=${slotPickerDate}&duration=${formData.duration}`;
      if (convenioOverride?.startTime && convenioOverride?.endTime) {
        url += `&overrideStart=${convenioOverride.startTime}&overrideEnd=${convenioOverride.endTime}`;
      }
      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to fetch availability');
      return response.json();
    },
    enabled: !!selectedDoctor && slotPickerOpen,
    staleTime: 0,
    refetchOnMount: 'always',
  });
  useEffect(() => {
    const socket = io({ transports: ["websocket"] });
    const invalidate = () => {
      queryClient.invalidateQueries({ queryKey: ['availability'] });
    };
    socket.on("doctor-breaks:created", invalidate);
    socket.on("doctor-breaks:updated", invalidate);
    socket.on("doctor-breaks:deleted", invalidate);
    socket.on("appointment:created", invalidate);
    socket.on("appointment:updated", invalidate);
    socket.on("appointment:deleted", invalidate);
    const invalidateTeam = () => {
      queryClient.invalidateQueries({ queryKey: ['team'] });
      queryClient.invalidateQueries({ queryKey: ['availability'] });
    };
    socket.on("team:created", invalidateTeam);
    socket.on("team:updated", invalidateTeam);
    socket.on("team:deleted", invalidateTeam);
    return () => { socket.disconnect(); };
  }, [queryClient]);
  
  const convenioFilteredAvailability = React.useMemo(() => {
    if (!convenioOverride || convenioOverride.noMatch) return availability;
    if (convenioOverride.blocks && convenioOverride.blocks.length > 1) {
      return availability.filter(slot => {
        const slotMinutes = parseInt(slot.time.split(':')[0]) * 60 + parseInt(slot.time.split(':')[1]);
        return convenioOverride.blocks.some((block: any) => {
          const blockStart = parseInt(block.startTime.split(':')[0]) * 60 + parseInt(block.startTime.split(':')[1]);
          const blockEnd = parseInt(block.endTime.split(':')[0]) * 60 + parseInt(block.endTime.split(':')[1]);
          return slotMinutes >= blockStart && slotMinutes < blockEnd;
        });
      });
    }
    return availability;
  }, [availability, convenioOverride]);
  // Filter available slots - if today, only show future times
  const availableSlots = convenioFilteredAvailability.filter(slot => {
    if (!slot.available) return false;
    if (isTodaySelected && slot.time <= currentBrazilTime) return false;
    return true;
  });
  const unavailableSlots = convenioFilteredAvailability.filter(slot => !slot.available);
  // Auto-select next available time when doctor is selected and defaultTime is not available
  React.useEffect(() => {
    if (selectedDoctor && formData.date && initialAvailability.length > 0 && formData.time) {
      const requestedSlot = initialAvailability.find(s => s.time === formData.time);
      
      // If the requested time is not available for this doctor, find next available
      if (requestedSlot && !requestedSlot.available) {
        const validSlots = initialAvailability.filter(slot => {
          if (!slot.available) return false;
          if (isFormDateToday && slot.time <= currentBrazilTime) return false;
          // Find slots after the requested time
          return slot.time >= formData.time;
        });
        
        if (validSlots.length > 0) {
          setFormData(prev => ({ ...prev, time: validSlots[0].time }));
        } else {
          // If no slots after, get first available of the day
          const anySlot = initialAvailability.find(slot => {
            if (!slot.available) return false;
            if (isFormDateToday && slot.time <= currentBrazilTime) return false;
            return true;
          });
          if (anySlot) {
            setFormData(prev => ({ ...prev, time: anySlot.time }));
          }
        }
      }
    }
  }, [selectedDoctor?.id, initialAvailability.length, formData.date]);
  // Auto-select first available slot based on Brazil time (America/Sao_Paulo) when picker opens
  React.useEffect(() => {
    if (slotPickerOpen && availableSlots.length > 0 && !isLoadingAvailability) {
      // Get current time in Brazil timezone
      const nowBrazil = new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' });
      const brazilDate = new Date(nowBrazil);
      const currentTime = format(brazilDate, 'HH:mm');
      const todayBrazil = format(brazilDate, 'yyyy-MM-dd');
      const isToday = slotPickerDate === todayBrazil;
      
      // Find first available slot (if today, must be after current Brazil time)
      const firstAvailable = availableSlots.find(slot => 
        !isToday || slot.time > currentTime
      );
      
      if (firstAvailable) {
        setFormData(prev => ({ ...prev, date: slotPickerDate, time: firstAvailable.time }));
      } else if (availableSlots.length > 0 && !isToday) {
        // If not today, select first available
        setFormData(prev => ({ ...prev, date: slotPickerDate, time: availableSlots[0].time }));
      }
      // If today and all slots are past, don't auto-select anything
    }
  }, [slotPickerOpen, availableSlots.length, isLoadingAvailability, slotPickerDate]);
  // Auto-fill phone when waitlist modal opens with a patient name
  React.useEffect(() => {
    if (waitlistModalOpen && formData.patientName && formData.patientName.length >= 2) {
      // Search for client by name and auto-fill phone
      fetch(`/api/clients?search=${encodeURIComponent(formData.patientName)}`)
        .then(res => res.ok ? res.json() : [])
        .then((clients: Client[]) => {
          // Find exact match or first match
          const exactMatch = clients.find(c => c.fullName.toLowerCase() === formData.patientName.toLowerCase());
          const client = exactMatch || clients[0];
          if (client) {
            setWaitlistSelectedClient(client);
            if (client.phone && !waitlistContactPhone) {
              setWaitlistContactPhone(client.phone);
            }
          }
        })
        .catch(() => {});
    }
  }, [waitlistModalOpen]);
  const createMutation = useMutation({
    mutationFn: async (data: AppointmentFormData & { clientId?: string }) => {
      let clientId = data.clientId;
      
      if (clientId) {
        const updatePayload: any = {};
        if (data.patientPhone) updatePayload.phone = data.patientPhone;
        if (data.patientCpf) updatePayload.cpf = data.patientCpf.replace(/\D/g, '');
        if (data.convenioId) updatePayload.convenioId = String(data.convenioId);
        if (data.convenioNumber) updatePayload.convenioNumber = data.convenioNumber;
        if (data.patientAge) {
          const age = parseInt(data.patientAge);
          const birthYear = new Date().getFullYear() - age;
          updatePayload.birthDate = `${birthYear}-01-01`;
        }
        if (Object.keys(updatePayload).length > 0) {
          await fetch(`/api/clients/${clientId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(updatePayload),
          }).catch(() => {});
        }
      }
      
      if (!clientId && data.patientName) {
        // Calculate birthDate from age (approximate - uses January 1st of birth year)
        let birthDate: string | null = null;
        if (data.patientAge) {
          const age = parseInt(data.patientAge);
          const birthYear = new Date().getFullYear() - age;
          birthDate = `${birthYear}-01-01`;
        }
        
        const clientPayload: any = {
            fullName: data.patientName,
            phone: data.patientPhone || null,
            birthDate: birthDate,
        };
        if (data.patientCpf) {
          clientPayload.cpf = data.patientCpf.replace(/\D/g, '');
        }
        if (data.convenioId) {
          clientPayload.convenioId = String(data.convenioId);
        }
        if (data.convenioNumber) {
          clientPayload.convenioNumber = data.convenioNumber;
        }
        const clientResponse = await fetch('/api/clients', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(clientPayload),
        });
        if (clientResponse.ok) {
          const client = await clientResponse.json();
          clientId = client.id;
        }
      }
      
      const telemedicineRoomId = data.attendanceType === 'telemedicina' 
        ? `vissmed-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`
        : null;
      
      const appointmentData = {
        ...data,
        clientId,
        patientAge: data.patientAge ? parseInt(data.patientAge) : null,
        paymentAmount: data.paymentAmount || null,
        telemedicineRoomId,
        creditAppliedAmount: appliedCreditAmount > 0 ? appliedCreditAmount : undefined,
      };
      
      const response = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(appointmentData),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Erro ao criar agendamento');
      }
      return response.json();
    },
    onSuccess: async (createdAppointment, variables) => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['clients'] });
      if (pendingOnlinePaymentRef.current) {
        pendingOnlinePaymentRef.current = false;
        try {
          const res = await fetch(`/api/appointments/${createdAppointment.id}/checkout`, { method: 'POST' });
          if (res.ok) {
            const data = await res.json();
            if (data.url) {
              window.open(data.url, '_blank');
              toast({ title: "Link de pagamento aberto", description: "A página de pagamento foi aberta em nova aba" });
            }
          } else {
            const err = await res.json();
            toast({ title: "Erro", description: err.error || "Erro ao criar pagamento online", variant: "destructive" });
          }
        } catch {
          toast({ title: "Erro", description: "Erro ao criar pagamento online", variant: "destructive" });
        }
      }
      setCreatedAppointmentInfo({
        patientName: variables.patientName,
        date: variables.date,
        time: variables.time,
        doctor: variables.doctor,
        attendanceType: variables.attendanceType,
        telemedicineRoomId: createdAppointment.telemedicineRoomId || undefined,
        patientPhone: variables.patientPhone,
      });
      setAppointmentSuccessModalOpen(true);
      onOpenChange(false);
      setFormData({
        patientName: '',
        patientPhone: '',
        patientAge: '',
        date: '',
        time: '',
        duration: 30,
        type: 'consultation',
        status: 'scheduled',
        doctor: '',
        specialty: '',
        paymentType: 'particular',
        paymentStatus: 'pending',
        notes: '',
        attendanceType: 'presencial',
      });
      setSelectedAttendanceType('presencial');
      setSelectedClient(null);
      setClientSearchQuery('');
      onSuccess();
    },
    onError: (error: Error) => {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    }
  });
  const waitlistMutation = useMutation({
    mutationFn: async (data: {
      patientName: string;
      contactPhone: string;
      doctorId: string;
      doctorName: string;
      specialty?: string;
      acceptAnyDoctor?: boolean;
      preferredDates: string[];
      preferredWeekdays?: string[];
      preferredTimeStart: string;
      preferredTimeEnd: string;
      attendanceType?: string;
    }) => {
      const response = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, status: 'waiting' }),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to add to waitlist');
      }
      return response.json();
    },
    onSuccess: () => {
      setWaitlistModalOpen(false);
      setWaitlistContactPhone('');
      setWaitlistAcceptAnyDoctor(false);
      setWaitlistPreferredWeekdays(['todos']);
      setWaitlistPreferredTimeStart('');
      setWaitlistSuccessModalOpen(true);
      setWaitlistSelectedClient(null);
      setWaitlistPreferredTimeEnd('');
    },
    onError: (error: Error) => {
      toast({ title: "Erro", description: error.message, variant: "destructive" });
    }
  });
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.patientName.trim()) {
      toast({ title: "Erro", description: "Nome do paciente é obrigatório", variant: "destructive" });
      return;
    }
    const cpfDigits = (formData.patientCpf || '').replace(/\D/g, '');
    if (!cpfDigits || cpfDigits.length !== 11) {
      toast({ title: "Erro", description: "CPF é obrigatório e deve ter 11 dígitos", variant: "destructive" });
      return;
    }
    if (formData.paymentType === 'convenio' && formData.convenioId && !formData.convenioNumber?.trim()) {
      toast({ title: "Erro", description: "Número da carteirinha é obrigatório para convênio", variant: "destructive" });
      return;
    }
    if (!formData.doctor) {
      toast({ title: "Erro", description: "Selecione um especialista", variant: "destructive" });
      return;
    }
    if (!formData.date || !formData.time) {
      toast({ title: "Erro", description: "Data e horário são obrigatórios", variant: "destructive" });
      return;
    }
    if (selectedClient?.convenioId && formData.paymentType === 'convenio' && formData.convenioId && String(selectedClient.convenioId) !== String(formData.convenioId)) {
      toast({ title: "Erro", description: "O convênio selecionado não corresponde à carteirinha do paciente. Selecione o convênio correto.", variant: "destructive" });
      return;
    }
    createMutation.mutate({
      ...formData,
      clientId: selectedClient?.id,
    });
  };
  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[500px] max-h-[85vh] flex flex-col p-0 [&>button]:hidden">
          <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0 bg-[#4a9f91] rounded-t-lg">
            <DialogTitle className="text-white">Novo Agendamento</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              {moduleTelemedicine && (
              <div className="space-y-2">
                <Label>Tipo de Atendimento *</Label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant={formData.attendanceType === 'presencial' ? 'default' : 'outline'}
                    className={`flex-1 rounded-full ${formData.attendanceType === 'presencial' ? 'bg-[#4a9f91] hover:bg-[#5cc4b3]' : ''}`}
                    onClick={() => {
                      setSelectedAttendanceType('presencial');
                      setFormData(prev => ({ ...prev, attendanceType: 'presencial', specialty: '', doctor: '' }));
                      setCandidateDoctors([]);
                    }}
                    data-testid="btn-attendance-presencial"
                  >
                    Presencial
                  </Button>
                  <Button
                    type="button"
                    variant={formData.attendanceType === 'telemedicina' ? 'default' : 'outline'}
                    className={`flex-1 rounded-full ${formData.attendanceType === 'telemedicina' ? 'bg-[#4a9f91] hover:bg-[#5cc4b3]' : ''}`}
                    onClick={() => {
                      setSelectedAttendanceType('telemedicina');
                      setFormData(prev => ({ ...prev, attendanceType: 'telemedicina', specialty: '', doctor: '' }));
                      setCandidateDoctors([]);
                    }}
                    data-testid="btn-attendance-telemedicina"
                  >
                    Telemedicina
                  </Button>
                </div>
              </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="patientName" className="flex items-center justify-between">
                  <span>Nome do Paciente *</span>
                  {selectedClient && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setHistoryModalOpen(true)}
                      className="h-6 px-2 text-[#4a9f91] hover:text-[#5cc4b3] hover:bg-[#4a9f91]/10"
                      data-testid="button-view-history"
                    >
                      <History className="h-4 w-4 mr-1" />
                      Histórico
                    </Button>
                  )}
                </Label>
                <div className="relative">
                  <Input
                    id="patientName"
                    value={formData.patientName}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const value = raw.replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
                      setFormData({ ...formData, patientName: value });
                      setClientSearchQuery(value);
                      setShowClientSuggestions(true);
                      if (!value) {
                        setSelectedClient(null);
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
                    required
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
                            const clientAge = client.birthDate ? 
                              Math.floor((new Date().getTime() - new Date(client.birthDate).getTime()) / (365.25 * 24 * 60 * 60 * 1000)) : undefined;
                            const rawCpf = (client.cpf || '').replace(/\D/g, '');
                            let formattedCpf = rawCpf;
                            if (rawCpf.length === 11) {
                              formattedCpf = `${rawCpf.slice(0, 3)}.${rawCpf.slice(3, 6)}.${rawCpf.slice(6, 9)}-${rawCpf.slice(9)}`;
                            }
                            const updatedFormData: any = {
                              ...formData,
                              patientName: client.fullName,
                              patientPhone: client.phone || '',
                              patientCpf: formattedCpf,
                              patientAge: clientAge?.toString() || '',
                            };
                            if (client.convenioId) {
                              const clientConvenio = activeConvenios.find(c => String(c.id) === String(client.convenioId));
                              if (clientConvenio) {
                                updatedFormData.paymentType = 'convenio';
                                updatedFormData.convenioId = clientConvenio.id as unknown as number;
                                updatedFormData.convenioName = clientConvenio.name;
                                updatedFormData.convenioNumber = client.convenioNumber || '';
                                if (formData.doctor) {
                                  const doctorMember = activeTeamMembers.find(m => m.name === formData.doctor);
                                  if (doctorMember?.consultationPrice) {
                                    const basePrice = parseFloat(String(doctorMember.consultationPrice));
                                    const disc = clientConvenio.discountPercentage ? parseFloat(String(clientConvenio.discountPercentage)) : 0;
                                    const finalPrice = disc > 0 ? basePrice * (1 - disc / 100) : basePrice;
                                    updatedFormData.paymentAmount = finalPrice > 0 ? formatCurrencyInput((finalPrice * 100).toFixed(0)) : '';
                                  }
                                }
                              }
                            }
                            setFormData(updatedFormData);
                            setSelectedClient(client);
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
                              {client.phone && <span>{client.phone}</span>}
                              {client.birthDate && (() => {
                                const age = Math.floor((new Date().getTime() - new Date(client.birthDate).getTime()) / (365.25 * 24 * 60 * 60 * 1000));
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
                {selectedClient && (
                  <p className="text-xs text-[#4a9f91]">
                    Paciente já cadastrado - dados preenchidos automaticamente
                  </p>
                )}
              </div>
              
              <Dialog open={historyModalOpen} onOpenChange={setHistoryModalOpen}>
                <DialogContent className="sm:max-w-[500px] max-h-[85vh] flex flex-col p-0">
                  <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
                    <DialogTitle className="flex items-center gap-2">
                      <History className="h-5 w-5 text-[#4a9f91]" />
                      Histórico de Consultas
                    </DialogTitle>
                    <p className="text-sm text-slate-500 mt-1 text-left">
                      {selectedClient?.fullName}
                    </p>
                  </DialogHeader>
                  <div className="flex-1 overflow-y-auto px-6 py-4">
                    {clientHistory.length === 0 ? (
                      <div className="text-center py-8 text-slate-500">
                        <History className="h-12 w-12 mx-auto mb-3 opacity-30" />
                        <p>Nenhuma consulta anterior encontrada</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {/* Estatísticas de Comparecimento */}
                        <div className="grid grid-cols-3 gap-2">
                          <div className="bg-slate-50 rounded-xl p-3 text-center border border-slate-200">
                            <p className="text-xl font-bold text-slate-700">
                              {clientHistory.filter(a => a.status === 'completed').length}
                            </p>
                            <p className="text-xs text-slate-500">Realizadas</p>
                          </div>
                          <div className="bg-slate-50 rounded-xl p-3 text-center border border-slate-200">
                            <p className="text-xl font-bold text-slate-700">
                              {clientHistory.filter(a => a.status === 'no-show').length}
                            </p>
                            <p className="text-xs text-slate-500">Faltas</p>
                          </div>
                          <div className="bg-slate-50 rounded-xl p-3 text-center border border-slate-200">
                            <p className="text-xl font-bold text-slate-700">
                              {clientHistory.filter(a => a.status === 'cancelled').length}
                            </p>
                            <p className="text-xs text-slate-500">Canceladas</p>
                          </div>
                        </div>
                        
                        {/* Lista de Consultas */}
                        <div className="divide-y divide-slate-300">
                          {clientHistory.map((apt) => {
                            const aptStatus = STATUS_CONFIG[apt.status as AppointmentStatus] || STATUS_CONFIG['scheduled'];
                            return (
                              <div key={apt.id} className="py-2 first:pt-0">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <div className={cn("w-1.5 h-1.5 rounded-full", aptStatus.borderColor?.replace('border-l-', 'bg-'))} />
                                    <span className="text-xs text-slate-600">
                                      {apt.date.split('-').reverse().join('/')} - {apt.time}
                                    </span>
                                  </div>
                                  <span className={cn("text-[10px]", aptStatus.color)}>
                                    {aptStatus.label}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-500 ml-3.5">{apt.doctor} • {apt.specialty || apt.type}</p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                  <DialogFooter className="p-4 border-t">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setHistoryModalOpen(false)}
                      className="w-full rounded-full"
                    >
                      Fechar
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="patientPhone">WhatsApp *</Label>
                  <Input
                    id="patientPhone"
                    value={formData.patientPhone || ''}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 11);
                      let value = digits;
                      if (digits.length > 2) {
                        value = `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
                      }
                      if (digits.length > 7) {
                        value = `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
                      }
                      setFormData({ ...formData, patientPhone: value });
                    }}
                    placeholder="(00) 00000-0000"
                    required
                    data-testid="input-patient-phone"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="patientAge">Idade *</Label>
                  <Input
                    id="patientAge"
                    type="number"
                    min="0"
                    max="150"
                    value={formData.patientAge || ''}
                    onChange={(e) => setFormData({ ...formData, patientAge: e.target.value })}
                    placeholder="Idade"
                    required
                    data-testid="input-patient-age"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="patientCpf">CPF *</Label>
                <Input
                  id="patientCpf"
                  value={formData.patientCpf || ''}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 11);
                    let value = digits;
                    if (digits.length > 3) value = `${digits.slice(0, 3)}.${digits.slice(3)}`;
                    if (digits.length > 6) value = `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
                    if (digits.length > 9) value = `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
                    setFormData({ ...formData, patientCpf: value });
                  }}
                  placeholder="000.000.000-00"
                  required
                  data-testid="input-patient-cpf"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Tipo de Pagamento</Label>
                  <Select 
                    value={formData.paymentType} 
                    onValueChange={(value: PaymentType) => {
                      if (value === 'convenio') {
                        setConvenioModalOpen(true);
                      } else {
                        setFormData({ 
                          ...formData, 
                          paymentType: value, 
                          convenioId: undefined, 
                          convenioName: undefined,
                          convenioNumber: undefined,
                          specialty: '',
                          doctor: '',
                          duration: 30,
                          paymentAmount: ''
                        });
                        setCandidateDoctors([]);
                      }
                    }}
                  >
                    <SelectTrigger data-testid="select-payment-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="particular">Particular</SelectItem>
                      <SelectItem value="convenio">Convênio</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Convênio</Label>
                  <Input
                    value={formData.convenioName || ''}
                    readOnly
                    className="bg-slate-50"
                    placeholder={formData.paymentType === 'particular' ? 'N/A' : 'Selecione um convênio'}
                  />
                  {selectedClient?.convenioId && formData.paymentType === 'convenio' && formData.convenioId && String(selectedClient.convenioId) !== String(formData.convenioId) && (
                    <p className="text-xs text-amber-600 flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" />
                      Convênio diferente do cadastro do paciente
                    </p>
                  )}
                </div>
              </div>
              {formData.paymentType === 'convenio' && formData.convenioId && (
                <div className="space-y-2">
                  <Label htmlFor="convenioNumber">Nº da Carteirinha *</Label>
                  <Input
                    id="convenioNumber"
                    value={formData.convenioNumber || ''}
                    onChange={(e) => setFormData({ ...formData, convenioNumber: e.target.value })}
                    placeholder="Digite o número da carteirinha"
                    required
                    data-testid="input-convenio-number"
                  />
                  {selectedClient?.convenioNumber && formData.convenioNumber === selectedClient.convenioNumber && (
                    <p className="text-xs text-[#4a9f91] flex items-center gap-1">
                      <Check className="h-3 w-3" />
                      Carteirinha do cadastro do paciente
                    </p>
                  )}
                </div>
              )}
              <Dialog open={convenioModalOpen} onOpenChange={setConvenioModalOpen}>
                <DialogContent className="sm:max-w-[350px] rounded-2xl p-0">
                  <DialogHeader className="p-6 pb-4 border-b">
                    <DialogTitle>Selecionar Convênio</DialogTitle>
                  </DialogHeader>
                  <div className="p-4 space-y-2 max-h-[300px] overflow-y-auto">
                    {activeConvenios.length === 0 ? (
                      <p className="text-sm text-slate-500 text-center py-4">Nenhum convênio cadastrado</p>
                    ) : (
                      activeConvenios.map((convenio) => (
                        <button
                          key={convenio.id}
                          type="button"
                          onClick={() => {
                            if (selectedClient && selectedClient.convenioId && String(selectedClient.convenioId) !== String(convenio.id)) {
                              const clientConvenio = activeConvenios.find(c => String(c.id) === String(selectedClient.convenioId));
                              toast({ 
                                title: "Atenção", 
                                description: `O paciente ${selectedClient.fullName} possui carteirinha do convênio ${clientConvenio?.name || 'outro'}. Verifique se o convênio selecionado está correto.`,
                                variant: "destructive"
                              });
                            }
                            if (selectedClient && selectedClient.convenioId && String(selectedClient.convenioId) === String(convenio.id) && selectedClient.convenioNumber) {
                              toast({
                                title: "Carteirinha verificada",
                                description: `Nº da carteirinha: ${selectedClient.convenioNumber}`,
                              });
                            }
                            const autoConvenioNumber = (selectedClient && selectedClient.convenioId && String(selectedClient.convenioId) === String(convenio.id) && selectedClient.convenioNumber) 
                              ? selectedClient.convenioNumber : '';
                            setFormData({ 
                              ...formData, 
                              paymentType: 'convenio', 
                              convenioId: convenio.id as unknown as number, 
                              convenioName: convenio.name,
                              convenioNumber: autoConvenioNumber,
                              specialty: '',
                              doctor: '',
                              duration: 30,
                              paymentAmount: '',
                              paymentStatus: 'pending',
                              paymentMethod: undefined
                            });
                            setCandidateDoctors([]);
                            setConvenioModalOpen(false);
                          }}
                          className="w-full p-3 text-left rounded-xl border border-slate-200 hover:border-[#4a9f91] hover:bg-[#4a9f91]/5 transition-colors"
                        >
                          <span className="font-medium text-slate-800">{convenio.name}</span>
                          {convenio.discountPercentage && parseFloat(convenio.discountPercentage) > 0 && (
                            <span className="text-xs text-slate-500 ml-2">({convenio.discountPercentage}% desconto)</span>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                  <DialogFooter className="p-4 pt-0">
                    <Button 
                      type="button"
                      variant="outline" 
                      onClick={() => setConvenioModalOpen(false)}
                      className="w-full rounded-full"
                    >
                      Cancelar
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Especialidade *</Label>
                  <Select 
                    value={formData.specialty} 
                    onValueChange={(value) => {
                      // If locked doctor, just update specialty and duration
                      if (lockedDoctorName) {
                        const lockedDoctor = activeTeamMembers.find(m => m.name === lockedDoctorName);
                        if (lockedDoctor) {
                          const basePrice = (formData.paymentType === 'courtesy') ? 0 : (lockedDoctor.consultationPrice ? parseFloat(lockedDoctor.consultationPrice) : 0);
                          let duration = 30;
                          if (lockedDoctor.specialtyDurations) {
                            try {
                              const durations = JSON.parse(lockedDoctor.specialtyDurations);
                              if (durations[value]) duration = durations[value];
                            } catch (e) {}
                          }
                          let finalPrice = basePrice;
                          if (formData.paymentType === 'convenio' && formData.convenioName && basePrice > 0) {
                            const conv = activeConvenios.find(c => c.name === formData.convenioName);
                            const disc = conv?.discountPercentage ? parseFloat(String(conv.discountPercentage)) : 0;
                            if (disc > 0) finalPrice = basePrice * (1 - disc / 100);
                          }
                          setFormData({ 
                            ...formData, 
                            specialty: value,
                            doctor: lockedDoctor.name,
                            duration,
                            paymentAmount: finalPrice > 0 ? formatCurrencyInput((finalPrice * 100).toFixed(0)) : ''
                          });
                          setCandidateDoctors([lockedDoctor]);
                        }
                        return;
                      }
                      
                      // Find doctors that have this specialty and match attendance type
                      const doctors = filteredTeamMembersByAttendance.filter(m => m.specialties?.includes(value));
                      
                      if (doctors.length === 0) {
                        setFormData({ ...formData, specialty: value, doctor: '', duration: 30 });
                        setCandidateDoctors([]);
                      } else if (doctors.length === 1) {
                        // Auto-select if only one doctor
                        const doctor = doctors[0];
                        const basePrice = (formData.paymentType === 'courtesy') ? 0 : (doctor?.consultationPrice ? parseFloat(doctor.consultationPrice) : 0);
                        let duration = 30;
                        if (doctor?.specialtyDurations) {
                          try {
                            const durations = JSON.parse(doctor.specialtyDurations);
                            if (durations[value]) duration = durations[value];
                          } catch (e) {}
                        }
                        let finalPrice = basePrice;
                        if (formData.paymentType === 'convenio' && formData.convenioName && basePrice > 0) {
                          const conv = activeConvenios.find(c => c.name === formData.convenioName);
                          const disc = conv?.discountPercentage ? parseFloat(String(conv.discountPercentage)) : 0;
                          if (disc > 0) finalPrice = basePrice * (1 - disc / 100);
                        }
                        setFormData({ 
                          ...formData, 
                          specialty: value,
                          doctor: doctor.name, 
                          duration,
                          paymentAmount: finalPrice > 0 ? formatCurrencyInput((finalPrice * 100).toFixed(0)) : ''
                        });
                        setCandidateDoctors(doctors);
                      } else {
                        // Multiple doctors - open modal to choose
                        setFormData({ ...formData, specialty: value, doctor: '', duration: 30 });
                        setCandidateDoctors(doctors);
                        setDoctorPickerOpen(true);
                      }
                    }}
                  >
                    <SelectTrigger data-testid="select-specialty">
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      {uniqueSpecialties.map((spec) => (
                        <SelectItem key={spec} value={spec}>{spec}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Doutor(a)</Label>
                  {formData.doctor ? (
                    <div className="flex items-center gap-2 p-2 rounded-xl border border-slate-200 bg-slate-50">
                      <Avatar className="h-8 w-8">
                        {selectedDoctor?.avatar && (
                          <AvatarImage src={selectedDoctor.avatar} alt={formData.doctor} />
                        )}
                        <AvatarFallback className="bg-[#4a9f91] text-white text-sm">
                          {formData.doctor.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span className="flex-1 text-sm font-medium truncate">{formData.doctor}</span>
                      {candidateDoctors.length > 1 && !lockedDoctorName && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setDoctorPickerOpen(true)}
                          className="h-7 px-2 text-[#4a9f91] hover:bg-[#4a9f91]/10"
                        >
                          Trocar
                        </Button>
                      )}
                    </div>
                  ) : (
                    <Input
                      value=""
                      readOnly
                      className="bg-slate-50"
                      placeholder={formData.specialty ? "Selecione o especialista" : "Aguardando"}
                    />
                  )}
                </div>
              </div>
              <Dialog open={doctorPickerOpen} onOpenChange={setDoctorPickerOpen}>
                <DialogContent className="sm:max-w-[400px] rounded-2xl p-0">
                  <DialogHeader className="p-6 pb-4 border-b">
                    <DialogTitle>Especialidade</DialogTitle>
                    <p className="text-sm text-slate-500 mt-1">
                      {formData.specialty}
                    </p>
                  </DialogHeader>
                  <div className="p-4 space-y-2 max-h-[300px] overflow-y-auto">
                    {candidateDoctors.map((doctor) => {
                      let durationForSpec = 30;
                      if (doctor?.specialtyDurations && formData.specialty) {
                        try {
                          const durations = JSON.parse(doctor.specialtyDurations);
                          if (durations[formData.specialty]) durationForSpec = durations[formData.specialty];
                        } catch (e) {}
                      }
                      return (
                        <button
                          key={doctor.id}
                          type="button"
                          onClick={() => {
                            const basePrice = (formData.paymentType === 'courtesy') ? 0 : (doctor?.consultationPrice ? parseFloat(doctor.consultationPrice) : 0);
                            let finalPrice = basePrice;
                            if (formData.paymentType === 'convenio' && formData.convenioName && basePrice > 0) {
                              const conv = activeConvenios.find(c => c.name === formData.convenioName);
                              const disc = conv?.discountPercentage ? parseFloat(String(conv.discountPercentage)) : 0;
                              if (disc > 0) finalPrice = basePrice * (1 - disc / 100);
                            }
                            setFormData({ 
                              ...formData, 
                              doctor: doctor.name, 
                              duration: durationForSpec,
                              paymentAmount: finalPrice > 0 ? formatCurrencyInput((finalPrice * 100).toFixed(0)) : ''
                            });
                            setDoctorPickerOpen(false);
                          }}
                          className={cn(
                            "w-full p-3 text-left rounded-xl border-2 transition-colors flex items-center gap-3",
                            formData.doctor === doctor.name 
                              ? "border-[#4a9f91] bg-[#4a9f91]/5" 
                              : "border-slate-200 hover:border-[#4a9f91] hover:bg-[#4a9f91]/5"
                          )}
                        >
                          <Avatar className="h-10 w-10">
                            {doctor.avatar && (
                              <AvatarImage src={doctor.avatar} alt={doctor.name} />
                            )}
                            <AvatarFallback className="bg-[#4a9f91] text-white">
                              {doctor.name.charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-slate-800">{doctor.name}</p>
                            <p className="text-xs text-slate-500">Consulta: {durationForSpec} min</p>
                          </div>
                          {formData.doctor === doctor.name && (
                            <Check className="h-5 w-5 text-[#4a9f91]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <DialogFooter className="p-4 pt-0">
                    <Button 
                      type="button"
                      variant="outline" 
                      onClick={() => setDoctorPickerOpen(false)}
                      className="w-full rounded-full"
                    >
                      Cancelar
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <Dialog open={creditPopupOpen} onOpenChange={setCreditPopupOpen}>
                <DialogContent className="sm:max-w-[420px] p-0" data-testid="credit-popup-dialog">
                  <DialogHeader className="shrink-0 px-6 pt-6 pb-4 border-b">
                    <DialogTitle className="flex items-center gap-2">
                      <Wallet className="h-5 w-5 text-[#4a9f91]" />
                      Aplicar Crédito do Paciente
                    </DialogTitle>
                    <DialogDescription className="sr-only">
                      Escolha se deseja aplicar os créditos do paciente nesta consulta
                    </DialogDescription>
                  </DialogHeader>
                  <div className="p-6 space-y-4">
                    <div className="text-center">
                      <div className="w-16 h-16 rounded-full bg-[#4a9f91]/10 flex items-center justify-center mx-auto mb-3">
                        <Wallet className="h-8 w-8 text-[#4a9f91]" />
                      </div>
                      <p className="text-sm text-slate-600">
                        <strong>{selectedClient?.fullName || formData.patientName}</strong> possui crédito disponível na clínica.
                      </p>
                      <p className="text-2xl font-bold text-[#4a9f91] mt-2" data-testid="text-credit-popup-balance">
                        R$ {newAptCreditBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                    {formData.paymentAmount && (() => {
                      const consultationAmount = parseFloat(parseCurrencyToNumber(formData.paymentAmount)) || parseFloat(formData.paymentAmount) || 0;
                      const coversFullAmount = newAptCreditBalance >= consultationAmount && consultationAmount > 0;
                      const remainingAmount = consultationAmount > 0 ? Math.max(0, consultationAmount - newAptCreditBalance) : 0;
                      return (
                        <div className="bg-slate-50 rounded-xl p-3 space-y-1">
                          <div className="flex justify-between text-sm">
                            <span className="text-slate-500">Valor da consulta:</span>
                            <span className="font-medium text-slate-700">R$ {consultationAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-[#4a9f91]">Crédito disponível:</span>
                            <span className="font-medium text-[#4a9f91]">R$ {newAptCreditBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                          </div>
                          {coversFullAmount ? (
                            <div className="border-t border-slate-200 pt-2 mt-2">
                              <div className="flex items-center gap-2 text-[#4a9f91]">
                                <CheckCircle2 className="h-4 w-4" />
                                <span className="text-sm font-bold">Crédito cobre 100% da consulta</span>
                              </div>
                            </div>
                          ) : consultationAmount > 0 ? (
                            <div className="border-t border-slate-200 pt-2 mt-2 space-y-1">
                              <div className="flex justify-between text-sm">
                                <span className="text-[#4a9f91] font-medium">Crédito abate:</span>
                                <span className="font-bold text-[#4a9f91]">R$ {newAptCreditBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                              </div>
                              <div className="flex justify-between text-sm">
                                <span className="text-slate-600 font-medium">Restante a pagar:</span>
                                <span className="font-bold text-slate-700">R$ {remainingAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                              </div>
                            </div>
                          ) : null}
                        </div>
                      );
                    })()}
                    <p className="text-xs text-slate-400 text-center">
                      Deseja aplicar o crédito para abater o valor desta consulta?
                    </p>
                  </div>
                  <DialogFooter className="shrink-0 px-6 py-4 border-t flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setCreditPopupOpen(false)}
                      className="flex-1 rounded-full border-slate-300 text-slate-600 hover:bg-slate-50"
                      data-testid="btn-credit-popup-skip"
                    >
                      Não Aplicar
                    </Button>
                    <Button
                      type="button"
                      disabled={!formData.paymentAmount || (parseFloat(parseCurrencyToNumber(formData.paymentAmount)) || parseFloat(formData.paymentAmount) || 0) <= 0}
                      onClick={() => {
                        setCreditApplied(true);
                        const consultationAmount = formData.paymentAmount
                          ? (parseFloat(parseCurrencyToNumber(formData.paymentAmount)) || parseFloat(formData.paymentAmount) || 0)
                          : 0;
                        if (consultationAmount > 0 && newAptCreditBalance >= consultationAmount) {
                          setAppliedCreditAmount(prev => prev + consultationAmount);
                          setFormData(prev => ({
                            ...prev,
                            paymentStatus: 'paid' as PaymentStatusType,
                            paymentMethod: 'credito_paciente' as PaymentMethodType,
                            paymentAmount: consultationAmount.toFixed(2),
                            notes: prev.notes 
                              ? `${prev.notes}\n[Crédito] Consulta coberta integralmente por crédito do paciente (R$ ${consultationAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`
                              : `[Crédito] Consulta coberta integralmente por crédito do paciente (R$ ${consultationAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`
                          }));
                        } else if (consultationAmount > 0 && newAptCreditBalance < consultationAmount) {
                          setAppliedCreditAmount(prev => prev + newAptCreditBalance);
                          const remaining = consultationAmount - newAptCreditBalance;
                          setFormData(prev => ({
                            ...prev,
                            paymentAmount: formatCurrencyInput((remaining * 100).toFixed(0)),
                            notes: prev.notes 
                              ? `${prev.notes}\n[Crédito] Aplicado R$ ${newAptCreditBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} de crédito. Restante: R$ ${remaining.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                              : `[Crédito] Aplicado R$ ${newAptCreditBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} de crédito. Restante: R$ ${remaining.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`
                          }));
                        }
                        setCreditPopupOpen(false);
                      }}
                      className="flex-1 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white disabled:opacity-50 disabled:cursor-not-allowed"
                      data-testid="btn-credit-popup-apply"
                    >
                      Aplicar Crédito
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              {formData.doctor && (
                <div className="space-y-2">
                  <Label>Data e Horário *</Label>
                  <button
                    type="button"
                    onClick={() => {
                      // Use Brazil timezone and find first valid work day
                      const nowBrazil = new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' });
                      const brazilDate = new Date(nowBrazil);
                      const dayMap: Record<number, string> = { 0: 'sun', 1: 'mon', 2: 'tue', 3: 'wed', 4: 'thu', 5: 'fri', 6: 'sat' };
                      
                      let targetDate = new Date(brazilDate);
                      if (effectiveWorkDays.length) {
                        for (let i = 0; i < 7; i++) {
                          const dayName = dayMap[targetDate.getDay()];
                          if (effectiveWorkDays.includes(dayName)) {
                            break;
                          }
                          targetDate.setDate(targetDate.getDate() + 1);
                        }
                      }
                      
                      setSlotPickerDate(format(targetDate, 'yyyy-MM-dd'));
                      setSlotPickerOpen(true);
                    }}
                    className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:border-[#4a9f91] hover:bg-[#4a9f91]/5 transition-colors text-left"
                    data-testid="button-open-slot-picker"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-[#4a9f91]/10">
                        <CalendarIcon className="h-5 w-5 text-[#4a9f91]" />
                      </div>
                      <div>
                        <p className="font-medium text-slate-800">
                          {formData.date ? format(new Date(formData.date + 'T12:00:00'), "dd/MM/yyyy", { locale: ptBR }) : 'Selecione a data'}
                        </p>
                        <p className="text-sm text-slate-500">
                          {formData.time ? `${formData.time}Hrs` : 'Selecione o horário'}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-5 w-5 text-slate-400" />
                  </button>
                </div>
              )}
              <Dialog open={slotPickerOpen} onOpenChange={setSlotPickerOpen}>
                <DialogContent className="sm:max-w-[500px] max-h-[85vh] flex flex-col p-0">
                  <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
                    <DialogTitle className="flex items-center gap-2">
                      <CalendarIcon className="h-5 w-5 text-[#4a9f91]" />
                      Selecionar Horário
                    </DialogTitle>
                    <p className="text-sm text-slate-500 mt-1">
                      {selectedDoctor?.name} - {formData.specialty}
                    </p>
                  </DialogHeader>
                  <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
                    <div className="space-y-2">
                      <Label>Data</Label>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          disabled={(() => {
                            if (!effectiveWorkDays.length) return true;
                            const dayMap: Record<number, string> = { 0: 'sun', 1: 'mon', 2: 'tue', 3: 'wed', 4: 'thu', 5: 'fri', 6: 'sat' };
                            const nowBrazil = new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' });
                            const todayStr = format(new Date(nowBrazil), 'yyyy-MM-dd');
                            let currentDate = new Date(slotPickerDate + 'T12:00:00');
                            for (let i = 0; i < 7; i++) {
                              currentDate.setDate(currentDate.getDate() - 1);
                              const dayName = dayMap[currentDate.getDay()];
                              if (effectiveWorkDays.includes(dayName)) {
                                return format(currentDate, 'yyyy-MM-dd') < todayStr;
                              }
                            }
                            return true;
                          })()}
                          onClick={() => {
                            if (!effectiveWorkDays.length) return;
                            const dayMap: Record<number, string> = { 0: 'sun', 1: 'mon', 2: 'tue', 3: 'wed', 4: 'thu', 5: 'fri', 6: 'sat' };
                            const nowBrazil = new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' });
                            const todayStr = format(new Date(nowBrazil), 'yyyy-MM-dd');
                            let currentDate = new Date(slotPickerDate + 'T12:00:00');
                            for (let i = 0; i < 7; i++) {
                              currentDate.setDate(currentDate.getDate() - 1);
                              const dayName = dayMap[currentDate.getDay()];
                              if (effectiveWorkDays.includes(dayName)) {
                                const candidate = format(currentDate, 'yyyy-MM-dd');
                                if (candidate >= todayStr) {
                                  setSlotPickerDate(candidate);
                                }
                                break;
                              }
                            }
                          }}
                          className="rounded-full h-10 w-10 shrink-0"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Popover open={slotPickerCalendarOpen} onOpenChange={setSlotPickerCalendarOpen}>
                          <PopoverTrigger asChild>
                            <button
                              type="button"
                              className="flex-1 p-3 rounded-xl border border-slate-200 bg-slate-50 text-center font-medium cursor-pointer hover:border-[#4a9f91] hover:bg-[#4a9f91]/5 transition-colors"
                              data-testid="input-slot-picker-date"
                            >
                              {format(new Date(slotPickerDate + 'T12:00:00'), 'dd/MM/yyyy', { locale: ptBR })}
                              <span className="text-xs text-slate-500 ml-2">
                                ({format(new Date(slotPickerDate + 'T12:00:00'), 'EEEE', { locale: ptBR })})
                              </span>
                            </button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="center">
                            <CalendarComponent
                              mode="single"
                              selected={new Date(slotPickerDate + 'T12:00:00')}
                              onSelect={(day) => {
                                if (day) {
                                  setSlotPickerDate(format(day, 'yyyy-MM-dd'));
                                  setSlotPickerCalendarOpen(false);
                                }
                              }}
                              disabled={(day) => {
                                const nowBrazil = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
                                const today = new Date(nowBrazil.getFullYear(), nowBrazil.getMonth(), nowBrazil.getDate());
                                if (day < today) return true;
                                const dayMap: Record<number, string> = { 0: 'sun', 1: 'mon', 2: 'tue', 3: 'wed', 4: 'thu', 5: 'fri', 6: 'sat' };
                                const dayName = dayMap[day.getDay()];
                                if (effectiveWorkDays.length > 0 && !effectiveWorkDays.includes(dayName)) return true;
                                return false;
                              }}
                              locale={ptBR}
                              defaultMonth={new Date(slotPickerDate + 'T12:00:00')}
                              data-testid="slot-picker-calendar"
                            />
                          </PopoverContent>
                        </Popover>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => {
                            if (!effectiveWorkDays.length) return;
                            const dayMap: Record<number, string> = { 0: 'sun', 1: 'mon', 2: 'tue', 3: 'wed', 4: 'thu', 5: 'fri', 6: 'sat' };
                            let currentDate = new Date(slotPickerDate + 'T12:00:00');
                            for (let i = 0; i < 7; i++) {
                              currentDate.setDate(currentDate.getDate() + 1);
                              const dayName = dayMap[currentDate.getDay()];
                              if (effectiveWorkDays.includes(dayName)) {
                                setSlotPickerDate(format(currentDate, 'yyyy-MM-dd'));
                                break;
                              }
                            }
                          }}
                          className="rounded-full h-10 w-10 shrink-0"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    
                    {isLoadingAvailability ? (
                      <div className="flex items-center justify-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#4a9f91]"></div>
                      </div>
                    ) : convenioFilteredAvailability.length === 0 ? (
                      <div className="text-center py-8">
                        <Clock className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                        <p className="text-slate-500">Nenhum horário disponível para esta data</p>
                        {moduleWaitlist && (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                              setSlotPickerOpen(false);
                              setWaitlistModalOpen(true);
                            }}
                            className="mt-4 rounded-full border-[#4a9f91] text-[#4a9f91] hover:bg-[#4a9f91]/10"
                          >
                            <Users className="h-4 w-4 mr-2" />
                            Entrar na Lista de Espera
                          </Button>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="space-y-2">
                          <Label className="flex items-center justify-between">
                            <span>Horários Disponíveis</span>
                            <span className="text-xs text-green-600 font-normal">{availableSlots.length} disponíveis</span>
                          </Label>
                          
                          {/* Botão "Próximo Disponível" - mostra o primeiro slot disponível */}
                          {(() => {
                            if (availableSlots.length === 0) return null;
                            
                            // Pegar horário atual de Brasília
                            const nowBrazil = getBrazilTime();
                            const nowHour = nowBrazil.getHours();
                            const nowMin = nowBrazil.getMinutes();
                            const currentTime = `${String(nowHour).padStart(2, '0')}:${String(nowMin).padStart(2, '0')}`;
                            
                            // Se for hoje, encontrar o primeiro slot >= hora atual
                            // Se não for hoje, pegar o primeiro slot disponível
                            let nextSlot = availableSlots[0];
                            
                            if (isTodaySelected) {
                              const futureSlot = availableSlots.find(slot => slot.time >= currentTime);
                              if (futureSlot) {
                                nextSlot = futureSlot;
                              } else {
                                // Não há slots disponíveis após a hora atual hoje
                                return null;
                              }
                            }
                            
                            const isNow = isTodaySelected && nextSlot.time <= currentTime;
                            const buttonLabel = isTodaySelected ? 'Próximo Disponível' : 'Primeiro Disponível';
                            
                            return (
                              <button
                                type="button"
                                onClick={() => {
                                  setFormData({ ...formData, date: slotPickerDate, time: nextSlot.time });
                                  setSlotPickerOpen(false);
                                }}
                                className="w-full p-3 rounded-xl border-2 border-[#4a9f91] bg-[#4a9f91]/10 hover:bg-[#4a9f91]/20 transition-all flex items-center justify-center gap-2 mb-3"
                              >
                                <PlayCircle className="h-5 w-5 text-[#4a9f91]" />
                                <span className="font-semibold text-[#4a9f91]">{buttonLabel}</span>
                                <span className="text-sm text-[#5cc4b3]">({nextSlot.time}Hrs)</span>
                              </button>
                            );
                          })()}
                          
                          {availableSlots.length === 0 ? (
                            <div className="p-4 bg-amber-50 rounded-xl border border-amber-200 text-center">
                              <AlertCircle className="h-8 w-8 text-amber-500 mx-auto mb-2" />
                              <p className="text-sm text-amber-700 font-medium">Todos os horários estão ocupados</p>
                              {moduleWaitlist && (
                                <>
                                  <p className="text-xs text-amber-600 mt-1">Entre na lista de espera para ser notificado</p>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => {
                                      setSlotPickerOpen(false);
                                      setWaitlistModalOpen(true);
                                    }}
                                    className="mt-3 rounded-full border-amber-500 text-amber-600 hover:bg-amber-50"
                                  >
                                    <Users className="h-4 w-4 mr-2" />
                                    Lista de Espera
                                  </Button>
                                </>
                              )}
                            </div>
                          ) : (
                            <div className="grid grid-cols-3 md:grid-cols-4 gap-2">
                              {availableSlots.map((slot) => (
                                <button
                                  key={slot.time}
                                  type="button"
                                  onClick={() => {
                                    setFormData({ ...formData, date: slotPickerDate, time: slot.time });
                                    setSlotPickerOpen(false);
                                  }}
                                  className={cn(
                                    "p-2 rounded-lg border-2 text-xs md:text-sm font-medium transition-all truncate",
                                    formData.date === slotPickerDate && formData.time === slot.time
                                      ? "border-[#4a9f91] bg-[#4a9f91] text-white"
                                      : "border-slate-200 hover:border-[#4a9f91] hover:bg-[#4a9f91]/5 text-slate-700"
                                  )}
                                  data-testid={`slot-${slot.time}`}
                                >
                                  {slot.time}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                        
                        {moduleWaitlist && (
                          <div className="pt-2 border-t">
                            <Button
                              type="button"
                              variant="ghost"
                              onClick={() => {
                                setSlotPickerOpen(false);
                                setWaitlistModalOpen(true);
                              }}
                              className="w-full text-slate-600 hover:text-[#4a9f91] hover:bg-[#4a9f91]/5"
                            >
                              <Users className="h-4 w-4 mr-2" />
                              Prefere outro horário? Entre na lista de espera
                            </Button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                  <DialogFooter className="px-6 py-4 border-t shrink-0">
                    <Button 
                      type="button"
                      variant="outline" 
                      onClick={() => setSlotPickerOpen(false)}
                      className="w-full rounded-full"
                    >
                      Fechar
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <Dialog open={waitlistModalOpen} onOpenChange={setWaitlistModalOpen}>
                <DialogContent className="sm:max-w-[450px] max-h-[85vh] flex flex-col p-0">
                  <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
                    <DialogTitle className="flex items-center gap-2">
                      <Users className="h-5 w-5 text-[#4a9f91]" />
                      Lista de Espera
                    </DialogTitle>
                    <p className="text-sm text-slate-500 mt-1">
                      Você será notificado quando um horário estiver disponível
                    </p>
                  </DialogHeader>
                  <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
                    <div className="space-y-2">
                      <Label>Preferência de Atendimento</Label>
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
                        >
                          <div className={cn(
                            "w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0",
                            !waitlistAcceptAnyDoctor ? "border-[#4a9f91]" : "border-slate-300"
                          )}>
                            {!waitlistAcceptAnyDoctor && (
                              <div className="w-2 h-2 rounded-full bg-[#4a9f91]" />
                            )}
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
                        >
                          <div className={cn(
                            "w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0",
                            waitlistAcceptAnyDoctor ? "border-[#4a9f91]" : "border-slate-300"
                          )}>
                            {waitlistAcceptAnyDoctor && (
                              <div className="w-2 h-2 rounded-full bg-[#4a9f91]" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-slate-800 text-sm">Qualquer {formData.specialty || 'especialista'}</p>
                            <p className="text-xs text-slate-500">Aceito outro médico da mesma especialidade</p>
                          </div>
                        </button>
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        Nome do Paciente *
                        {waitlistSelectedClient && (
                          <Badge variant="secondary" className="text-xs bg-transparent text-[#4a9f91] border-0">
                            <Users className="h-3 w-3 mr-1" />
                            Cliente Cadastrado
                          </Badge>
                        )}
                      </Label>
                      <div className="relative">
                        <Input
                          value={formData.patientName}
                          onChange={(e) => {
                            const value = e.target.value;
                            setFormData({ ...formData, patientName: value });
                            setClientSearchQuery(value);
                            setShowWaitlistClientSuggestions(true);
                            if (!value) {
                              setWaitlistSelectedClient(null);
                            }
                          }}
                          onFocus={() => {
                            if (clientSearchQuery.length >= 2) {
                              setShowWaitlistClientSuggestions(true);
                            }
                          }}
                          onBlur={() => {
                            setTimeout(() => setShowWaitlistClientSuggestions(false), 200);
                          }}
                          placeholder="Digite o nome ou telefone do paciente"
                          className="rounded-xl"
                        />
                        {showWaitlistClientSuggestions && clientSuggestions.length > 0 && (
                          <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg z-50 max-h-48 overflow-y-auto">
                            {clientSuggestions.map((client) => (
                              <button
                                key={client.id}
                                type="button"
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  setFormData({ ...formData, patientName: client.fullName });
                                  setWaitlistContactPhone(client.phone || '');
                                  setWaitlistSelectedClient(client);
                                  setClientSearchQuery(client.fullName);
                                  setShowWaitlistClientSuggestions(false);
                                }}
                                className="w-full p-3 text-left hover:bg-[#4a9f91]/10 flex items-center gap-3 border-b border-slate-100 last:border-0"
                              >
                                <Avatar className="h-8 w-8">
                                  <AvatarFallback className="bg-[#4a9f91] text-white text-sm">
                                    {client.fullName.charAt(0).toUpperCase()}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium text-slate-800 truncate">{client.fullName}</p>
                                  <p className="text-sm text-slate-500">
                                    {client.phone && <span>{client.phone}</span>}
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
                      {waitlistSelectedClient && (
                        <p className="text-xs text-[#4a9f91]">
                          Telefone preenchido automaticamente do cadastro
                        </p>
                      )}
                    </div>
                    
                    <div className="space-y-2">
                      <Label>Telefone para Contato (WhatsApp) *</Label>
                      <Input
                        value={waitlistContactPhone}
                        onChange={(e) => setWaitlistContactPhone(e.target.value)}
                        placeholder="(00) 00000-0000"
                        className="rounded-xl"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label>Dias da Semana</Label>
                      <div className="flex flex-wrap gap-2">
                        {[
                          { key: 'todos', label: 'Todos' },
                          { key: 'segunda', label: 'Seg' },
                          { key: 'terca', label: 'Ter' },
                          { key: 'quarta', label: 'Qua' },
                          { key: 'quinta', label: 'Qui' },
                          { key: 'sexta', label: 'Sex' },
                          { key: 'sabado', label: 'Sáb' },
                          { key: 'domingo', label: 'Dom' },
                        ].map((day) => (
                          <button
                            key={day.key}
                            type="button"
                            onClick={() => {
                              if (day.key === 'todos') {
                                setWaitlistPreferredWeekdays(['todos']);
                              } else {
                                const newDays = waitlistPreferredWeekdays.filter(d => d !== 'todos');
                                if (newDays.includes(day.key)) {
                                  const filtered = newDays.filter(d => d !== day.key);
                                  setWaitlistPreferredWeekdays(filtered.length > 0 ? filtered : ['todos']);
                                } else {
                                  setWaitlistPreferredWeekdays([...newDays, day.key]);
                                }
                              }
                            }}
                            className={cn(
                              "px-3 py-1.5 rounded-full text-sm font-medium transition-all border-2",
                              (day.key === 'todos' && waitlistPreferredWeekdays.includes('todos')) ||
                              (day.key !== 'todos' && waitlistPreferredWeekdays.includes(day.key))
                                ? "border-[#4a9f91] bg-[#4a9f91] text-white"
                                : "border-slate-200 text-slate-600 hover:border-[#4a9f91] hover:text-[#4a9f91]"
                            )}
                          >
                            {day.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <Label>Horário de Preferência</Label>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <Label className="text-xs text-slate-500">A partir de</Label>
                          <div className="relative">
                            <Input
                              type="text"
                              value={waitlistPreferredTimeStart || ''}
                              onChange={(e) => {
                                const value = e.target.value.replace(/[^0-9]/g, '');
                                if (value.length <= 4) {
                                  const hours = value.slice(0, 2);
                                  const mins = value.slice(2, 4);
                                  if (value.length <= 2) {
                                    setWaitlistPreferredTimeStart(value);
                                  } else {
                                    setWaitlistPreferredTimeStart(`${hours}:${mins}`);
                                  }
                                }
                              }}
                              placeholder="00:00"
                              className="rounded-xl"
                            />
                          </div>
                        </div>
                        <div>
                          <Label className="text-xs text-slate-500">Até</Label>
                          <div className="relative">
                            <Input
                              type="text"
                              value={waitlistPreferredTimeEnd || ''}
                              onChange={(e) => {
                                const value = e.target.value.replace(/[^0-9]/g, '');
                                if (value.length <= 4) {
                                  const hours = value.slice(0, 2);
                                  const mins = value.slice(2, 4);
                                  if (value.length <= 2) {
                                    setWaitlistPreferredTimeEnd(value);
                                  } else {
                                    setWaitlistPreferredTimeEnd(`${hours}:${mins}`);
                                  }
                                }
                              }}
                              placeholder="00:00"
                              className="rounded-xl"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <DialogFooter className="grid grid-cols-2 gap-3 px-6 py-4 border-t shrink-0">
                    <Button 
                      type="button"
                      variant="outline" 
                      onClick={() => setWaitlistModalOpen(false)}
                      className="rounded-full w-full"
                    >
                      Cancelar
                    </Button>
                    <Button 
                      type="button"
                      onClick={() => {
                        if (!formData.patientName.trim()) {
                          toast({ title: "Erro", description: "Nome do paciente é obrigatório", variant: "destructive" });
                          return;
                        }
                        if (!waitlistContactPhone.trim()) {
                          toast({ title: "Erro", description: "Telefone é obrigatório", variant: "destructive" });
                          return;
                        }
                        if (!selectedDoctor) return;
                        
                        waitlistMutation.mutate({
                          patientName: formData.patientName,
                          contactPhone: waitlistContactPhone,
                          doctorId: selectedDoctor.id,
                          doctorName: selectedDoctor.name,
                          specialty: formData.specialty || undefined,
                          acceptAnyDoctor: waitlistAcceptAnyDoctor,
                          preferredDates: [slotPickerDate],
                          preferredWeekdays: waitlistPreferredWeekdays.includes('todos') ? undefined : waitlistPreferredWeekdays,
                          preferredTimeStart: waitlistPreferredTimeStart,
                          preferredTimeEnd: waitlistPreferredTimeEnd,
                          attendanceType: formData.attendanceType,
                        });
                      }}
                      disabled={waitlistMutation.isPending}
                      className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full w-full"
                    >
                      {waitlistMutation.isPending ? 'Salvando...' : 'Adicionar à Lista'}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <Dialog open={waitlistSuccessModalOpen} onOpenChange={setWaitlistSuccessModalOpen}>
                <DialogContent className="sm:max-w-[350px] rounded-2xl p-0">
                  <div className="p-8 text-center">
                    <div className="w-16 h-16 rounded-full bg-[#4a9f91]/10 flex items-center justify-center mx-auto mb-4">
                      <CheckCircle2 className="h-8 w-8 text-[#4a9f91]" />
                    </div>
                    <h3 className="text-xl font-semibold text-slate-800 mb-2">Sucesso!</h3>
                    <p className="text-slate-600 mb-6">
                      Paciente adicionado à lista de espera. Você será notificado quando um horário estiver disponível.
                    </p>
                    <Button
                      type="button"
                      onClick={() => {
                        setWaitlistSuccessModalOpen(false);
                        onOpenChange(false);
                      }}
                      className="w-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
                    >
                      Sair
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Tipo de Atendimento</Label>
                  <Select value={formData.type} onValueChange={(value: AppointmentType) => setFormData({ ...formData, type: value })}>
                    <SelectTrigger data-testid="select-type">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="consultation">Consulta</SelectItem>
                      <SelectItem value="exam">Exame</SelectItem>
                      <SelectItem value="follow-up">Retorno</SelectItem>
                      <SelectItem value="emergency">Emergência</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Duração (minutos)</Label>
                  <Input
                    value={`${formData.duration} min`}
                    readOnly
                    className="bg-slate-50"
                    data-testid="input-duration"
                  />
                </div>
              </div>
              {selectedClient && newAptCreditBalance > 0 && (
                <div className="p-3 rounded-xl bg-[#4a9f91]/5 border border-[#4a9f91]/20" data-testid="new-apt-credit-info">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Wallet className="h-4 w-4 text-[#4a9f91]" />
                      <span className="text-sm font-medium text-[#4a9f91]">Créditos Disponíveis</span>
                    </div>
                    <span className="text-sm font-bold text-[#4a9f91]" data-testid="text-new-apt-credit-balance">
                      R$ {newAptCreditBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                  <p className="text-xs text-[#4a9f91]/70 mt-1 ml-6">
                    Este paciente possui créditos disponíveis de agendamento anterior
                  </p>
                </div>
              )}
              {creditApplied && (
                <div className="p-3 rounded-xl bg-[#4a9f91]/10 border border-[#4a9f91]/20" data-testid="credit-applied-indicator">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-[#4a9f91]" />
                    <span className="text-sm font-medium text-[#4a9f91]">Crédito aplicado nesta consulta</span>
                  </div>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Valor Original (R$)</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">R$</span>
                    <Input
                      value={(() => {
                        const doctor = activeTeamMembers.find(d => d.name === formData.doctor);
                        const basePrice = (formData.paymentType === 'courtesy') ? 0 : (doctor?.consultationPrice ? parseFloat(doctor.consultationPrice) : 0);
                        return basePrice > 0 ? formatCurrencyInput((basePrice * 100).toFixed(0)) : '';
                      })()}
                      readOnly
                      className="pl-10 bg-slate-50"
                      placeholder="0,00"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Valor Final (R$)</Label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">R$</span>
                    <Input
                      value={formData.paymentAmount || ''}
                      readOnly
                      className="pl-10 bg-slate-50"
                      placeholder="0,00"
                      data-testid="input-payment-amount"
                    />
                  </div>
                  {formData.paymentType === 'convenio' && formData.convenioName && (() => {
                    const conv = activeConvenios.find(c => c.name === formData.convenioName);
                    const discPct = conv?.discountPercentage ? parseFloat(String(conv.discountPercentage)) : 0;
                    const patPct = Math.round((100 - discPct) * 100) / 100;
                    return discPct > 0 ? (
                      <p className="text-xs text-purple-600" data-testid="new-apt-convenio-breakdown">
                        {discPct}% convênio | {patPct}% paciente
                      </p>
                    ) : null;
                  })()}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                {formData.paymentStatus === 'paid' && formData.paymentMethod ? (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    className="p-4"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <motion.div
                          initial={{ scale: 0, rotate: -180 }}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{ type: "spring", stiffness: 250, damping: 15, delay: 0.15 }}
                          className="w-9 h-9 rounded-full bg-green-500 flex items-center justify-center shrink-0 shadow-sm"
                        >
                          <CheckCircle2 className="h-5 w-5 text-white" />
                        </motion.div>
                        <motion.div
                          initial={{ x: -10, opacity: 0 }}
                          animate={{ x: 0, opacity: 1 }}
                          transition={{ delay: 0.25 }}
                        >
                          <p className="text-xs font-semibold text-green-700">Pagamento Registrado</p>
                          <p className="text-xs text-green-600">{PAYMENT_METHOD_CONFIG[formData.paymentMethod]?.label}</p>
                        </motion.div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setFormData({ ...formData, paymentStatus: 'pending', paymentMethod: undefined })}
                        className="rounded-full text-xs h-8 text-slate-500 hover:text-red-500"
                      >
                        Remover
                      </Button>
                    </div>
                  </motion.div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setTempPaymentMethod('dinheiro');
                      setTempReceivedAmount('');
                      if (!creditApplied) {
                        const doctor = activeTeamMembers.find(d => d.name === formData.doctor);
                        if (doctor?.consultationPrice) {
                          let price = parseFloat(String(doctor.consultationPrice));
                          if (formData.paymentType === 'convenio' && formData.convenioName) {
                            const conv = activeConvenios.find(c => c.name === formData.convenioName);
                            const disc = conv?.discountPercentage ? parseFloat(String(conv.discountPercentage)) : 0;
                            if (disc > 0) price = price * (1 - disc / 100);
                          }
                          setFormData(prev => ({ ...prev, paymentAmount: price.toFixed(2) }));
                        }
                      }
                      setPaymentChoiceModalOpen(true);
                    }}
                    className="w-full p-4 flex items-center gap-3 bg-slate-50 hover:bg-[#4a9f91]/5 transition-colors text-left"
                  >
                    <div className="w-9 h-9 rounded-full bg-[#4a9f91]/10 flex items-center justify-center shrink-0">
                      <Wallet className="h-5 w-5 text-[#4a9f91]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-700">Registrar Pagamento</p>
                      <p className="text-xs text-slate-400">Opcional - toque para registrar</p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-300 shrink-0" />
                  </button>
                )}
              </div>
              <Dialog open={paymentChoiceModalOpen} onOpenChange={setPaymentChoiceModalOpen}>
                <DialogContent className="sm:max-w-[380px] p-0">
                  <DialogHeader className="px-6 pt-6 pb-4 border-b">
                    <DialogTitle className="flex items-center gap-2">
                      <Wallet className="h-5 w-5 text-[#4a9f91]" />
                      Como deseja receber?
                    </DialogTitle>
                  </DialogHeader>
                  <div className="p-6 space-y-3">
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentChoiceModalOpen(false);
                        setPaymentModalOpen(true);
                      }}
                      className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-slate-200 hover:border-[#4a9f91] hover:bg-[#4a9f91]/5 transition-all group"
                      data-testid="btn-register-payment"
                    >
                      <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                        <Wallet className="h-6 w-6 text-green-600" />
                      </div>
                      <div className="text-left">
                        <p className="font-semibold text-slate-800 group-hover:text-[#4a9f91]">Registrar Pagamento</p>
                        <p className="text-xs text-slate-500">Dinheiro, cartão, PIX (presencial)</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      disabled={isProcessingOnlinePayment || createMutation.isPending || !formData.patientName.trim() || !formData.doctor || !formData.date || !formData.time}
                      onClick={() => {
                        setPaymentChoiceModalOpen(false);
                        setIsProcessingOnlinePayment(true);
                        pendingOnlinePaymentRef.current = true;
                        createMutation.mutate({
                          ...formData,
                          clientId: selectedClient?.id,
                        }, {
                          onSettled: () => {
                            setIsProcessingOnlinePayment(false);
                          }
                        });
                      }}
                      className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-slate-200 hover:border-[#4a9f91] hover:bg-[#4a9f91]/5 transition-all group disabled:opacity-50 disabled:cursor-not-allowed"
                      data-testid="btn-online-payment"
                    >
                      <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                        <CreditCard className="h-6 w-6 text-blue-600" />
                      </div>
                      <div className="text-left">
                        <p className="font-semibold text-slate-800 group-hover:text-[#4a9f91]">
                          {isProcessingOnlinePayment ? 'Processando...' : 'Pagamento Online'}
                        </p>
                        <p className="text-xs text-slate-500">Salva e gera link de pagamento</p>
                      </div>
                    </button>
                  </div>
                </DialogContent>
              </Dialog>
              <Dialog open={paymentModalOpen} onOpenChange={setPaymentModalOpen}>
                <DialogContent className="sm:max-w-[400px] p-0">
                  <DialogHeader className="px-6 pt-6 pb-4 border-b">
                    <DialogTitle className="flex items-center gap-2">
                      <Wallet className="h-5 w-5 text-green-600" />
                      Registrar Pagamento
                    </DialogTitle>
                  </DialogHeader>
                  <div className="p-6 space-y-4">
                    {creditApplied && appliedCreditAmount > 0 && (
                      <div className="p-3 rounded-xl border border-[#4a9f91]/20 bg-[#4a9f91]/5">
                        <div className="flex items-center gap-2 mb-1">
                          <Wallet className="h-4 w-4 text-[#4a9f91]" />
                          <span className="text-sm font-medium text-[#4a9f91]">Crédito Aplicado</span>
                        </div>
                        <div className="ml-6 space-y-0.5">
                          <div className="flex justify-between text-xs">
                            <span className="text-[#4a9f91]/70">Crédito utilizado:</span>
                            <span className="text-[#4a9f91] font-medium">-R$ {appliedCreditAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                          </div>
                          <div className="flex justify-between text-xs font-bold border-t border-[#4a9f91]/20 pt-1 mt-1">
                            <span className="text-slate-700">Restante a pagar:</span>
                            <span className="text-slate-800">R$ {(parseFloat(parseCurrencyToNumber(formData.paymentAmount || '0')) || parseFloat(formData.paymentAmount || '0') || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                          </div>
                        </div>
                      </div>
                    )}
                    {formData.paymentType === 'convenio' && formData.convenioName && !creditApplied && (() => {
                      const doctorMember = activeTeamMembers.find(m => m.name === formData.doctor);
                      const basePriceVal = doctorMember?.consultationPrice || '';
                      const convenio = activeConvenios.find(c => c.name === formData.convenioName);
                      const discountPct = convenio?.discountPercentage ? parseFloat(String(convenio.discountPercentage)) : 0;
                      if (basePriceVal && discountPct > 0) {
                        const basePriceNum = parseFloat(String(basePriceVal));
                        const discountAmount = basePriceNum * (discountPct / 100);
                        const finalPrice = basePriceNum - discountAmount;
                        return (
                          <div className="bg-purple-50 border border-purple-200 rounded-xl p-3 space-y-1">
                            <div className="flex justify-between text-sm">
                              <span className="text-slate-600">Valor base:</span>
                              <span className="font-medium">R$ {basePriceNum.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex justify-between text-sm text-purple-600">
                              <span>Desconto {convenio?.name || 'Convênio'} ({discountPct}%):</span>
                              <span>-R$ {discountAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                            </div>
                            <div className="flex justify-between text-sm font-bold border-t border-purple-200 pt-1">
                              <span>Valor final ({Math.round((100 - discountPct) * 100) / 100}% paciente):</span>
                              <span>R$ {finalPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                            </div>
                          </div>
                        );
                      }
                      return null;
                    })()}
                    <div className="space-y-2">
                      <Label>Forma de Pagamento</Label>
                      <Select value={tempPaymentMethod} onValueChange={(v: PaymentMethodType) => { setTempPaymentMethod(v); if (v !== 'dinheiro') setTempReceivedAmount(''); }}>
                        <SelectTrigger className="rounded-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="dinheiro">Dinheiro</SelectItem>
                          <SelectItem value="debito">Cartão de Débito</SelectItem>
                          <SelectItem value="credito">Cartão de Crédito</SelectItem>
                          <SelectItem value="pix">Pix</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Valor (R$)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        value={(() => {
                          const raw = formData.paymentAmount || '';
                          const parsed = parseFloat(parseCurrencyToNumber(raw));
                          if (!isNaN(parsed)) return parsed.toFixed(2);
                          const direct = parseFloat(raw);
                          if (!isNaN(direct)) return direct.toFixed(2);
                          return '';
                        })()}
                        readOnly
                        className="rounded-full bg-slate-50"
                      />
                    </div>
                    {tempPaymentMethod === 'dinheiro' && (
                      <div className="space-y-2">
                        <Label>Valor Recebido (R$)</Label>
                        <Input
                          type="text"
                          inputMode="numeric"
                          value={tempReceivedAmount}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, '');
                            if (!digits) { setTempReceivedAmount(''); return; }
                            const num = parseInt(digits, 10) / 100;
                            const formatted = num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                            setTempReceivedAmount(formatted);
                          }}
                          placeholder="R$ 0,00"
                          className="rounded-full"
                        />
                        {(() => {
                          const paymentVal = parseFloat(parseCurrencyToNumber(formData.paymentAmount || '0')) || parseFloat(formData.paymentAmount || '0') || 0;
                          const receivedVal = parseFloat(parseCurrencyToNumber(tempReceivedAmount)) || 0;
                          return tempReceivedAmount && paymentVal > 0 && receivedVal > paymentVal ? (
                            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mt-2">
                              <div className="flex items-center gap-2 text-amber-700">
                                <Wallet className="h-4 w-4" />
                                <span className="text-sm font-medium">
                                  Troco: R$ {(receivedVal - paymentVal).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                </span>
                              </div>
                            </div>
                          ) : null;
                        })()}
                      </div>
                    )}
                  </div>
                  <DialogFooter className="grid grid-cols-2 gap-3 px-6 py-4 border-t">
                    <Button 
                      type="button"
                      variant="outline" 
                      onClick={() => setPaymentModalOpen(false)} 
                      className="rounded-full"
                    >
                      Cancelar
                    </Button>
                    <Button 
                      type="button"
                      onClick={() => {
                        const normalizedAmount = (() => {
                          const raw = formData.paymentAmount || '';
                          const parsed = parseFloat(parseCurrencyToNumber(raw));
                          if (!isNaN(parsed)) return parsed.toFixed(2);
                          const direct = parseFloat(raw);
                          if (!isNaN(direct)) return direct.toFixed(2);
                          return raw;
                        })();
                        setFormData({ 
                          ...formData, 
                          paymentStatus: 'paid', 
                          paymentMethod: tempPaymentMethod,
                          paymentAmount: normalizedAmount,
                        });
                        setPaymentModalOpen(false);
                      }}
                      className="bg-green-600 hover:bg-green-700 text-white rounded-full"
                    >
                      Confirmar
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <div className="space-y-2">
                <Label htmlFor="notes">Observações</Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Adicione observações sobre a consulta..."
                  rows={3}
                  data-testid="input-notes"
                />
              </div>
            </div>
            <DialogFooter className="grid grid-cols-2 gap-3 px-6 py-4 border-t shrink-0">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="rounded-full w-full">
                Cancelar
              </Button>
              <Button 
                type="submit" 
                className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full w-full" 
                disabled={createMutation.isPending} 
                data-testid="button-save-appointment"
              >
                {createMutation.isPending ? 'Salvando...' : 'Criar Agendamento'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {/* Success Modal with Animation */}
      <Dialog open={appointmentSuccessModalOpen} onOpenChange={setAppointmentSuccessModalOpen}>
        <DialogContent className="sm:max-w-[400px] p-0 overflow-hidden [&>button]:hidden">
          <div className="relative">
            <motion.div
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 200, damping: 15, delay: 0.1 }}
              className="bg-gradient-to-br from-[#4a9f91] to-[#5cc4b3] p-8 flex flex-col items-center justify-center"
            >
              <motion.div
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 200, damping: 12, delay: 0.3 }}
                className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-xl mb-4"
              >
                <motion.div
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.5, delay: 0.5 }}
                >
                  <CheckCircle2 className="w-12 h-12 text-[#4a9f91]" />
                </motion.div>
              </motion.div>
              <motion.h3
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.4 }}
                className="text-2xl font-bold text-white text-center"
              >
                Agendamento Criado!
              </motion.h3>
              <motion.p
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.5 }}
                className="text-white/90 text-center mt-2"
              >
                O horário foi reservado com sucesso
              </motion.p>
            </motion.div>
            
            {createdAppointmentInfo && (
              <motion.div
                initial={{ y: 30, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.6 }}
                className="p-6 bg-white"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-3 text-slate-600">
                    <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center">
                      <Users className="w-5 h-5 text-slate-500" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Paciente</p>
                      <p className="font-medium text-slate-700">{createdAppointmentInfo.patientName}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-slate-600">
                    <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center">
                      <CalendarIcon className="w-5 h-5 text-slate-500" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Data e Horário</p>
                      <p className="font-medium text-slate-700">
                        {format(new Date(createdAppointmentInfo.date + 'T12:00:00'), "dd/MM/yyyy", { locale: ptBR })} às {createdAppointmentInfo.time}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-slate-600">
                    <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center">
                      <Stethoscope className="w-5 h-5 text-slate-500" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">Profissional</p>
                      <p className="font-medium text-slate-700">{createdAppointmentInfo.doctor}</p>
                    </div>
                  </div>
                  
                  {createdAppointmentInfo.attendanceType === 'telemedicina' && createdAppointmentInfo.telemedicineRoomId && (
                    <div className="mt-4 p-4 bg-gradient-to-r from-[#4a9f91]/10 to-[#5cc4b3]/10 rounded-xl border border-[#4a9f91]/20">
                      <div className="flex items-center gap-2 mb-3">
                        <Video className="w-5 h-5 text-[#4a9f91]" />
                        <span className="font-medium text-slate-700">Link da Videochamada</span>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="flex-1 rounded-full text-[#4a9f91] border-[#4a9f91] hover:bg-[#4a9f91]/10"
                          onClick={async () => {
                            try {
                              const url = await getVideoUrl(createdAppointmentInfo.telemedicineRoomId!);
                              navigator.clipboard.writeText(url);
                              toast({ title: "Link copiado!", description: "O link foi copiado para a área de transferência" });
                            } catch { toast({ title: "Erro", description: "Não foi possível gerar o link seguro", variant: "destructive" }); }
                          }}
                          data-testid="btn-copy-telemedicine-link"
                        >
                          <Copy className="w-4 h-4 mr-1" />
                          Copiar
                        </Button>
                        {createdAppointmentInfo.patientPhone && (
                          <Button
                            type="button"
                            size="sm"
                            className="flex-1 rounded-full bg-[#4a9f91] hover:bg-green-600 text-white"
                            onClick={async () => {
                              try {
                                const phone = createdAppointmentInfo.patientPhone?.replace(/\D/g, '');
                                const videoUrl = await getVideoUrl(createdAppointmentInfo.telemedicineRoomId!);
                                const dateFormatted = format(new Date(createdAppointmentInfo.date + 'T12:00:00'), "dd/MM/yyyy", { locale: ptBR });
                                const message = encodeURIComponent(
                                  `Olá ${createdAppointmentInfo.patientName}! 👋\n\n` +
                                  `Sua consulta por telemedicina está agendada para:\n` +
                                  `📅 ${dateFormatted} às ${createdAppointmentInfo.time}\n` +
                                  `👨‍⚕️ ${createdAppointmentInfo.doctor}\n\n` +
                                  `📹 Link da videochamada:\n` +
                                  `${videoUrl}\n\n` +
                                  `Acesse o link no horário agendado para iniciar a consulta.`
                                );
                                window.open(`https://wa.me/55${phone}?text=${message}`, '_blank');
                              } catch { toast({ title: "Erro", description: "Não foi possível gerar o link seguro", variant: "destructive" }); }
                            }}
                            data-testid="btn-share-whatsapp"
                          >
                            <MessageCircle className="w-4 h-4 mr-1" />
                            WhatsApp
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                
                <motion.div
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.8 }}
                  className="mt-6"
                >
                  <Button
                    onClick={() => {
                      setAppointmentSuccessModalOpen(false);
                      setCreatedAppointmentInfo(null);
                    }}
                    className="w-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full h-12 text-base font-medium"
                  >
                    Fechar
                  </Button>
                </motion.div>
              </motion.div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
const PIXELS_PER_MINUTE = 2;
const TIMELINE_START_HOUR = 0;
const TIMELINE_END_HOUR = 24;
const TIMELINE_HEIGHT = (TIMELINE_END_HOUR - TIMELINE_START_HOUR) * 60 * PIXELS_PER_MINUTE;
const TIMELINE_HOURS_RANGE = Array.from({ length: TIMELINE_END_HOUR - TIMELINE_START_HOUR }, (_, i) => TIMELINE_START_HOUR + i);
function computeAppointmentLayout(apts: Appointment[]) {
  const sorted = [...apts].sort((a, b) => a.time.localeCompare(b.time));
  const toMinutes = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const items = sorted.map(apt => {
    const startMin = toMinutes(apt.time);
    return { apt, startMin, endMin: startMin + (apt.duration || 30) };
  });
  const groups: typeof items[] = [];
  for (const item of items) {
    let placed = false;
    for (const group of groups) {
      if (group.some(g => g.startMin < item.endMin && item.startMin < g.endMin)) {
        group.push(item); placed = true; break;
      }
    }
    if (!placed) groups.push([item]);
  }
  const result: { apt: Appointment; top: number; height: number; left: string; width: string }[] = [];
  for (const group of groups) {
    const columns: typeof items[] = [];
    const colMap = new Map<string | number, number>();
    for (const item of group) {
      let col = 0;
      while (col < columns.length) {
        if (!columns[col].some(c => c.startMin < item.endMin && item.startMin < c.endMin)) break;
        col++;
      }
      if (col >= columns.length) columns.push([]);
      columns[col].push(item); colMap.set(item.apt.id, col);
    }
    const totalCols = columns.length;
    for (const item of group) {
      const col = colMap.get(item.apt.id)!;
      const clampedStart = Math.max(item.startMin, TIMELINE_START_HOUR * 60);
      const clampedEnd = Math.min(item.endMin, TIMELINE_END_HOUR * 60);
      if (clampedStart >= TIMELINE_END_HOUR * 60) continue;
      const top = Math.max(0, (clampedStart - TIMELINE_START_HOUR * 60) * PIXELS_PER_MINUTE);
      const height = Math.max((clampedEnd - clampedStart) * PIXELS_PER_MINUTE, 24);
      result.push({ apt: item.apt, top, height, left: `${(col / totalCols) * 100}%`, width: `${(1 / totalCols) * 100}%` });
    }
  }
  return result;
}
export default function AgendaPage() {
  const { user } = useAuth();
  const { moduleWaitlist, moduleTelemedicine } = useClinicModules();
  const searchString = useSearch();
  const [date, setDate] = useState<Date>(new Date());
  const [view, setView] = useState<'day' | 'week' | 'month'>('week');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDoctors, setSelectedDoctors] = useState<string[]>([]);
  const [doctorFilterLocked, setDoctorFilterLocked] = useState(false);
  const [newDialogOpen, setNewDialogOpen] = useState(false);
  const [quickAddTime, setQuickAddTime] = useState<string | undefined>();
  const [quickAddDate, setQuickAddDate] = useState<Date | undefined>();
  const [scrollToHour, setScrollToHour] = useState<string | null>(() => {
    return new Date().getHours().toString().padStart(2, '0') + ':00';
  });
  const [doctorSearchQuery, setDoctorSearchQuery] = useState('');
  const [doctorModalOpen, setDoctorModalOpen] = useState(false);
  const [statusFilterModalOpen, setStatusFilterModalOpen] = useState(false);
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [telemedicineOnly, setTelemedicineOnly] = useState(false);
  const [showCurrentTimeLine, setShowCurrentTimeLine] = useState(true);
  const [waitlistModalOpen, setWaitlistModalOpen] = useState(false);
  const [availabilityCheckTrigger, setAvailabilityCheckTrigger] = useState(0);
  const [waitlistFilterDoctor, setWaitlistFilterDoctor] = useState<string>('all');
  const [waitlistFilterSpecialty, setWaitlistFilterSpecialty] = useState<string>('all');
  const [waitlistFilterDate, setWaitlistFilterDate] = useState<string>('all');
  const [deleteWaitlistConfirmId, setDeleteWaitlistConfirmId] = useState<string | null>(null);
  const [deleteWaitlistConfirmName, setDeleteWaitlistConfirmName] = useState<string>('');
  const [availabilityModal, setAvailabilityModal] = useState<{
    open: boolean;
    entry: typeof waitlistEntries[0] | null;
    availableSlot: { date: string; time: string; doctorId?: string; doctorName?: string } | null;
    noAvailability: boolean;
  }>({ open: false, entry: null, availableSlot: null, noAvailability: false });
  const [entriesWithAvailability, setEntriesWithAvailability] = useState<Set<string>>(new Set());
  const isMobile = useIsMobile();
  const [mobileStatusAppointment, setMobileStatusAppointment] = useState<Appointment | null>(null);
  const [weekEditAppointment, setWeekEditAppointment] = useState<Appointment | null>(null);
  const [weekEditData, setWeekEditData] = useState<AppointmentFormData | null>(null);
  const [rescheduleMode, setRescheduleMode] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleSlots, setRescheduleSlots] = useState<{ time: string; available: boolean }[]>([]);
  const [isLoadingRescheduleSlots, setIsLoadingRescheduleSlots] = useState(false);
  const [rescheduleSelectedTime, setRescheduleSelectedTime] = useState('');
  const [rescheduleCalendarOpen, setRescheduleCalendarOpen] = useState(false);
  const [navCalendarOpen, setNavCalendarOpen] = useState(false);
  const [navCalendarMobileOpen, setNavCalendarMobileOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelModalAppointment, setCancelModalAppointment] = useState<Appointment | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelOptionsModalOpen, setCancelOptionsModalOpen] = useState(false);
  const [cancelRefundModalOpen, setCancelRefundModalOpen] = useState(false);
  const [cancelledDetailAppointment, setCancelledDetailAppointment] = useState<Appointment | null>(null);
  const [mobileStatsModal, setMobileStatsModal] = useState<{ open: boolean; type: 'today' | 'confirmed' | 'completed' | 'cancelled' }>({ open: false, type: 'today' });
  const [statusConfirmModalOpen, setStatusConfirmModalOpen] = useState(false);
  const [statusConfirmAppointment, setStatusConfirmAppointment] = useState<Appointment | null>(null);
  const [statusConfirmTarget, setStatusConfirmTarget] = useState<AppointmentStatus>('confirmed');
  const [convenioVerified, setConvenioVerified] = useState(false);
  const [confirmationChannel, setConfirmationChannel] = useState<string | null>(null);
  const [weekPaymentModalOpen, setWeekPaymentModalOpen] = useState(false);
  const [checkinAfterPayment, setCheckinAfterPayment] = useState(false);
  const [weekPaymentChoiceModalOpen, setWeekPaymentChoiceModalOpen] = useState(false);
  const [weekCreditPopupOpen, setWeekCreditPopupOpen] = useState(false);
  const [weekIsProcessingOnlinePayment, setWeekIsProcessingOnlinePayment] = useState(false);
  const [weekTempPaymentMethod, setWeekTempPaymentMethod] = useState<PaymentMethodType>('dinheiro');
  const [weekTempPaymentAmount, setWeekTempPaymentAmount] = useState('');
  const [weekTempReceivedAmount, setWeekTempReceivedAmount] = useState('');
  const [patientOnlineRooms, setPatientOnlineRooms] = useState<Set<string>>(new Set());
  const patientSocketRef = useRef<Socket | null>(null);
  const dayViewRef = React.useRef<HTMLDivElement>(null);
  const weekViewRef = React.useRef<HTMLDivElement>(null);
  const appointmentsRef = useRef<Appointment[]>([]);
  const weekAppointmentsRef = useRef<Appointment[]>([]);
  const monthAppointmentsRef = useRef<Appointment[]>([]);
  
  // Check patient status when opening telemedicine appointment
  useEffect(() => {
    if (weekEditAppointment?.attendanceType === 'telemedicina' && weekEditAppointment?.telemedicineRoomId && patientSocketRef.current) {
      patientSocketRef.current.emit("check-patient-online", weekEditAppointment.telemedicineRoomId);
    }
  }, [weekEditAppointment?.telemedicineRoomId]);
  
  React.useEffect(() => {
    if (weekEditAppointment) {
      setWeekEditData({
        patientName: weekEditAppointment.patientName,
        patientPhone: weekEditAppointment.patientPhone || '',
        date: weekEditAppointment.date,
        time: weekEditAppointment.time,
        duration: weekEditAppointment.duration,
        type: weekEditAppointment.type as AppointmentType,
        status: weekEditAppointment.status as AppointmentStatus,
        doctor: weekEditAppointment.doctor,
        specialty: weekEditAppointment.specialty || '',
        paymentType: (weekEditAppointment.paymentType as PaymentType) || 'particular',
        paymentStatus: (weekEditAppointment.paymentStatus as PaymentStatusType) || 'pending',
        paymentMethod: weekEditAppointment.paymentMethod as PaymentMethodType | undefined,
        paymentAmount: weekEditAppointment.paymentAmount || undefined,
        notes: weekEditAppointment.notes || '',
        attendanceType: (weekEditAppointment.attendanceType as 'presencial' | 'telemedicina') || 'presencial',
      });
      setRescheduleMode(false);
      setRescheduleDate('');
      setRescheduleSlots([]);
      setRescheduleSelectedTime('');
    } else {
      setWeekEditData(null);
    }
  }, [weekEditAppointment]);

  const getBrazilTime = () => {
    const nowBrazil = new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' });
    return new Date(nowBrazil);
  };

  const getDoctorScheduleBlocks = (doctor: any) => {
    if (doctor.workScheduleBlocks) {
      const blocks = typeof doctor.workScheduleBlocks === 'string' 
        ? JSON.parse(doctor.workScheduleBlocks) 
        : doctor.workScheduleBlocks;
      if (Array.isArray(blocks) && blocks.length > 0) return blocks;
    }
    if (doctor.workDays && doctor.workDays.length > 0) {
      return [{ days: doctor.workDays, startTime: doctor.workHoursStart || '08:00', endTime: doctor.workHoursEnd || '18:00' }];
    }
    return [];
  };

  const isDoctorWorkDay = (doctorName: string, dateStr: string): boolean => {
    const doctor = teamMembers.find(m => m.name === doctorName);
    if (!doctor) return true;
    const blocks = getDoctorScheduleBlocks(doctor);
    if (blocks.length === 0) return true;
    const d = new Date(dateStr + 'T12:00:00');
    const dayMapEn = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    const idx = d.getDay();
    const dayName = dayMapEn[idx];
    return blocks.some((b: any) => b.days && b.days.some((bd: string) => bd.toLowerCase() === dayName));
  };

  const findNextWorkDay = (doctorName: string, fromDate: string, direction: 1 | -1): string => {
    let current = new Date(fromDate + 'T12:00:00');
    for (let i = 0; i < 14; i++) {
      current.setDate(current.getDate() + direction);
      const dateStr = format(current, 'yyyy-MM-dd');
      if (isDoctorWorkDay(doctorName, dateStr)) return dateStr;
    }
    return fromDate;
  };

  const findClosestWorkDay = (doctorName: string, fromDate: string): string => {
    if (isDoctorWorkDay(doctorName, fromDate)) return fromDate;
    const forward = findNextWorkDay(doctorName, fromDate, 1);
    const backward = findNextWorkDay(doctorName, fromDate, -1);
    const from = new Date(fromDate + 'T12:00:00').getTime();
    const fwdDiff = Math.abs(new Date(forward + 'T12:00:00').getTime() - from);
    const bwdDiff = Math.abs(new Date(backward + 'T12:00:00').getTime() - from);
    return bwdDiff < fwdDiff ? backward : forward;
  };

  const fetchRescheduleSlots = async (doctorName: string, dateStr: string, duration: number) => {
    setIsLoadingRescheduleSlots(true);
    try {
      const doctor = teamMembers.find(m => m.name === doctorName);
      if (!doctor) return;
      const response = await fetch(`/api/availability?doctorId=${doctor.id}&date=${dateStr}&duration=${duration}`);
      if (!response.ok) throw new Error('Failed to fetch');
      const slots = await response.json();
      setRescheduleSlots(slots);
    } catch (e) {
      console.error('Error fetching reschedule slots:', e);
      setRescheduleSlots([]);
    } finally {
      setIsLoadingRescheduleSlots(false);
    }
  };
  
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const formattedDate = format(date, 'yyyy-MM-dd');
  
  // Week view: Show 7 days starting from the selected date
  // Navigation changes the starting date of the week
  const selectedDate = new Date(date);
  selectedDate.setHours(0, 0, 0, 0);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(selectedDate, i));
  const weekStart = weekDays[0];
  const weekEnd = weekDays[6];
  const { data: appointments = [], isLoading, error } = useQuery<Appointment[]>({
    queryKey: ['appointments', formattedDate, selectedDoctors],
    queryFn: async () => {
      const params = new URLSearchParams({ date: formattedDate });
      const response = await fetch(`/api/appointments?${params.toString()}`);
      if (!response.ok) throw new Error('Failed to fetch appointments');
      const all: Appointment[] = await response.json();
      // Filter by selected doctors if any
      if (selectedDoctors.length > 0) {
        return all.filter(apt => selectedDoctors.includes(apt.doctor));
      }
      return all;
    },
    enabled: view === 'day',
  });
  const weekStartStr = format(weekStart, 'yyyy-MM-dd');
  const weekEndStr = format(weekEnd, 'yyyy-MM-dd');
  
  const { data: weekAppointments = [], isLoading: isLoadingWeek, error: errorWeek } = useQuery<Appointment[]>({
    queryKey: ['appointments', 'week', weekStartStr, weekEndStr, selectedDoctors],
    queryFn: async () => {
      const response = await fetch(`/api/appointments`);
      if (!response.ok) throw new Error('Failed to fetch appointments');
      const all: Appointment[] = await response.json();
      // Filter appointments within the 7-day rolling window
      let filtered = all.filter(apt => apt.date >= weekStartStr && apt.date <= weekEndStr);
      // Filter by selected doctors if any
      if (selectedDoctors.length > 0) {
        filtered = filtered.filter(apt => selectedDoctors.includes(apt.doctor));
      }
      return filtered;
    },
    enabled: view === 'week',
  });
  const { data: allAppointments = [] } = useQuery<Appointment[]>({
    queryKey: ['appointments', 'all'],
    queryFn: async () => {
      const response = await fetch(`/api/appointments`);
      if (!response.ok) throw new Error('Failed to fetch appointments');
      return response.json();
    },
  });
  // Month view data
  const monthStart = startOfMonth(date);
  const monthEnd = endOfMonth(date);
  const monthStartStr = format(monthStart, 'yyyy-MM-dd');
  const monthEndStr = format(monthEnd, 'yyyy-MM-dd');
  
  const { data: monthAppointments = [], isLoading: isLoadingMonth, error: errorMonth } = useQuery<Appointment[]>({
    queryKey: ['appointments', 'month', monthStartStr, monthEndStr, selectedDoctors],
    queryFn: async () => {
      const response = await fetch(`/api/appointments`);
      if (!response.ok) throw new Error('Failed to fetch appointments');
      const all: Appointment[] = await response.json();
      let filtered = all.filter(apt => apt.date >= monthStartStr && apt.date <= monthEndStr);
      if (selectedDoctors.length > 0) {
        filtered = filtered.filter(apt => selectedDoctors.includes(apt.doctor));
      }
      return filtered;
    },
    enabled: view === 'month',
  });
  // Keep refs updated with latest appointments data
  useEffect(() => {
    appointmentsRef.current = appointments;
  }, [appointments]);
  
  useEffect(() => {
    weekAppointmentsRef.current = weekAppointments;
  }, [weekAppointments]);
  
  useEffect(() => {
    monthAppointmentsRef.current = monthAppointments;
  }, [monthAppointments]);
  useEffect(() => {
    const socket = io({ transports: ["websocket"] });
    socket.on("team:created", () => {
      queryClient.invalidateQueries({ queryKey: ['team'] });
      queryClient.invalidateQueries({ queryKey: ['availability'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    });
    socket.on("team:updated", () => {
      queryClient.invalidateQueries({ queryKey: ['team'] });
      queryClient.invalidateQueries({ queryKey: ['availability'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    });
    socket.on("team:deleted", () => {
      queryClient.invalidateQueries({ queryKey: ['team'] });
      queryClient.invalidateQueries({ queryKey: ['availability'] });
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
    });
    socket.on("appointments:created", () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['availability'] });
      setAvailabilityCheckTrigger(c => c + 1);
    });
    socket.on("appointments:updated", () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['availability'] });
      setAvailabilityCheckTrigger(c => c + 1);
    });
    socket.on("appointments:deleted", () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['availability'] });
      setAvailabilityCheckTrigger(c => c + 1);
    });
    const invalidateBreaksAndAvailability = () => {
      queryClient.invalidateQueries({ queryKey: ['availability'] });
      setAvailabilityCheckTrigger(c => c + 1);
    };
    socket.on("doctor-breaks:created", invalidateBreaksAndAvailability);
    socket.on("doctor-breaks:updated", invalidateBreaksAndAvailability);
    socket.on("doctor-breaks:deleted", invalidateBreaksAndAvailability);
    socket.on("notifications:updated", () => {
      queryClient.invalidateQueries({ queryKey: ['/api/waitlist/notifications'] });
    });
    return () => {
      socket.disconnect();
    };
  }, [queryClient]);
  // Track patient presence for telemedicine appointments
  useEffect(() => {
    const socket = io({ transports: ["websocket"] });
    patientSocketRef.current = socket;
    
    socket.on("connect", () => {
      // Check patient status for current appointment if it's telemedicine
      if (weekEditAppointment?.attendanceType === 'telemedicina' && weekEditAppointment?.telemedicineRoomId) {
        socket.emit("check-patient-online", weekEditAppointment.telemedicineRoomId);
      }
    });
    
    socket.on("patient-online", ({ roomId, online }: { roomId: string; online: boolean }) => {
      setPatientOnlineRooms(prev => {
        const newSet = new Set(prev);
        if (online) {
          newSet.add(roomId);
        } else {
          newSet.delete(roomId);
        }
        return newSet;
      });
      
      // Auto-checkin when patient comes online - search all appointments for matching room
      if (online) {
        // Check in all loaded appointments (day, week, month views) using refs
        const allApts = [...appointmentsRef.current, ...weekAppointmentsRef.current, ...monthAppointmentsRef.current];
        // Remove duplicates by id
        const uniqueApts = allApts.filter((apt, index, self) => 
          index === self.findIndex(a => a.id === apt.id)
        );
        const matchingAppointment = uniqueApts.find(
          apt => apt.telemedicineRoomId === roomId && 
                 (apt.status === 'scheduled' || apt.status === 'confirmed')
        );
        
        if (matchingAppointment) {
          handleUpdateAppointment(matchingAppointment.id, { status: 'checkin' });
          // Update local state if this is the currently open appointment
          if (weekEditAppointment?.id === matchingAppointment.id) {
            setWeekEditData(prev => prev ? { ...prev, status: 'checkin' } : null);
          }
          toast({ title: "Paciente Online!", description: `${matchingAppointment.patientName} entrou na sala. Status alterado para Check-in.` });
        }
      }
    });
    
    return () => {
      socket.disconnect();
    };
  }, [weekEditAppointment?.id, weekEditAppointment?.telemedicineRoomId, weekEditAppointment?.attendanceType]);
  // Get days of the month for calendar grid
  const getMonthDays = () => {
    const start = startOfWeek(monthStart, { weekStartsOn: 0 });
    const end = endOfWeek(monthEnd, { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  };
  const getMonthAppointmentsForDay = (day: Date) => {
    const dayStr = format(day, 'yyyy-MM-dd');
    let filtered = monthAppointments.filter(apt => apt.date === dayStr);
    if (selectedStatuses.length > 0) {
      filtered = filtered.filter(apt => selectedStatuses.includes(apt.status));
    }
    return filtered;
  };
  const selectedDateFormatted = format(date, 'yyyy-MM-dd');
  const { data: todayAppointments = [] } = useQuery<Appointment[]>({
    queryKey: ['appointments', 'sidebar', selectedDateFormatted],
    queryFn: async () => {
      const response = await fetch(`/api/appointments?date=${selectedDateFormatted}`);
      if (!response.ok) throw new Error('Failed to fetch appointments');
      return response.json();
    },
  });
  const { data: teamMembers = [] } = useQuery<TeamMember[]>({
    queryKey: ['team'],
    queryFn: async () => {
      const response = await fetch('/api/team');
      if (!response.ok) throw new Error('Failed to fetch team');
      return response.json();
    },
  });
  const activeTeamMembers = teamMembers.filter(m => m.isActive);
  const { data: convenios = [] } = useQuery<Convenio[]>({
    queryKey: ['convenios'],
    queryFn: async () => {
      const response = await fetch('/api/convenios');
      if (!response.ok) throw new Error('Failed to fetch convenios');
      return response.json();
    },
  });
  const { data: cancelledCreditData } = useQuery<{ balance: number }>({
    queryKey: ['patient-credits', 'balance', cancelledDetailAppointment?.clientId],
    queryFn: async () => {
      if (!cancelledDetailAppointment?.clientId) return { balance: 0 };
      const response = await fetch(`/api/patient-credits/balance/${cancelledDetailAppointment.clientId}`);
      if (!response.ok) return { balance: 0 };
      return response.json();
    },
    enabled: !!cancelledDetailAppointment?.clientId,
  });
  const cancelledCreditBalance = cancelledCreditData?.balance ?? 0;
  const { data: cancelModalCreditData } = useQuery<{ balance: number }>({
    queryKey: ['patient-credits', 'balance', cancelModalAppointment?.clientId],
    queryFn: async () => {
      if (!cancelModalAppointment?.clientId) return { balance: 0 };
      const response = await fetch(`/api/patient-credits/balance/${cancelModalAppointment.clientId}`);
      if (!response.ok) return { balance: 0 };
      return response.json();
    },
    enabled: !!cancelModalAppointment?.clientId,
  });
  const cancelModalCreditBalance = cancelModalCreditData?.balance ?? 0;
  const { data: weekEditCreditData } = useQuery<{ balance: number }>({
    queryKey: ['patient-credits', 'balance', weekEditAppointment?.clientId],
    queryFn: async () => {
      if (!weekEditAppointment?.clientId) return { balance: 0 };
      const response = await fetch(`/api/patient-credits/balance/${weekEditAppointment.clientId}`);
      if (!response.ok) return { balance: 0 };
      return response.json();
    },
    enabled: !!weekEditAppointment?.clientId,
  });
  const weekEditCreditBalance = weekEditCreditData?.balance ?? 0;
  // Auto-select logged-in doctor for role 'doctor'
  React.useEffect(() => {
    if (user?.role === 'doctor' && user?.teamMemberId && teamMembers.length > 0 && !doctorFilterLocked) {
      const loggedDoctor = teamMembers.find(m => m.id === user.teamMemberId);
      if (loggedDoctor) {
        setSelectedDoctors([loggedDoctor.name]);
        setDoctorFilterLocked(true);
      }
    }
  }, [user, teamMembers, doctorFilterLocked]);
  // Get logged doctor name for NewAppointmentDialog
  const loggedDoctorName = React.useMemo(() => {
    if (user?.role === 'doctor' && user?.teamMemberId && teamMembers.length > 0) {
      const loggedDoctor = teamMembers.find(m => m.id === user.teamMemberId);
      return loggedDoctor?.name || '';
    }
    return '';
  }, [user, teamMembers]);
  const { data: waitlistEntries = [] } = useQuery<{
    id: string;
    patientName: string;
    contactPhone: string;
    doctorId: string;
    doctorName: string;
    specialty?: string;
    acceptAnyDoctor?: boolean;
    preferredDates?: string[];
    preferredWeekdays?: string[];
    preferredTimeStart?: string;
    preferredTimeEnd?: string;
    attendanceType?: string;
    status: string;
    createdAt: string;
  }[]>({
    queryKey: ['waitlist'],
    queryFn: async () => {
      const response = await fetch('/api/waitlist');
      if (!response.ok) throw new Error('Failed to fetch waitlist');
      return response.json();
    },
  });
  const activeWaitlist = waitlistEntries.filter(e => e.status === 'waiting');
  const { data: waitlistNotificationsData = [] } = useQuery<{
    id: string;
    waitingListId: string;
    status: string;
    resolvedAt?: string | null;
    createdAt: string;
  }[]>({
    queryKey: ['/api/waitlist/notifications'],
    queryFn: async () => {
      const response = await fetch('/api/waitlist/notifications', { credentials: 'include' });
      if (!response.ok) throw new Error('Failed to fetch notifications');
      return response.json();
    },
  });
  const waitlistDoctors = React.useMemo(() => {
    const doctors = new Map<string, string>();
    activeWaitlist.forEach(e => {
      if (e.doctorId && e.doctorName) {
        doctors.set(e.doctorId, e.doctorName);
      }
    });
    return Array.from(doctors.entries()).map(([id, name]) => ({ id, name }));
  }, [activeWaitlist]);
  const waitlistSpecialties = React.useMemo(() => {
    const specs = new Set<string>();
    activeWaitlist.forEach(e => {
      if (e.specialty) specs.add(e.specialty);
    });
    return Array.from(specs).sort();
  }, [activeWaitlist]);
  const waitlistDates = React.useMemo(() => {
    const dates = new Set<string>();
    activeWaitlist.forEach(e => {
      if (e.createdAt) {
        const dateStr = format(new Date(e.createdAt), 'yyyy-MM-dd');
        dates.add(dateStr);
      }
    });
    return Array.from(dates).sort().reverse();
  }, [activeWaitlist]);
  const filteredWaitlist = React.useMemo(() => {
    return activeWaitlist.filter(e => {
      if (waitlistFilterDoctor !== 'all' && e.doctorId !== waitlistFilterDoctor) return false;
      if (waitlistFilterSpecialty !== 'all' && e.specialty !== waitlistFilterSpecialty) return false;
      if (waitlistFilterDate !== 'all') {
        const entryDate = format(new Date(e.createdAt), 'yyyy-MM-dd');
        if (entryDate !== waitlistFilterDate) return false;
      }
      return true;
    });
  }, [activeWaitlist, waitlistFilterDoctor, waitlistFilterSpecialty, waitlistFilterDate]);
  const appointmentCounts = React.useMemo(() => {
    const counts: Record<string, number> = {};
    // Filter by logged doctor if user is a doctor
    const aptsToCount = user?.role === 'doctor' && loggedDoctorName 
      ? allAppointments.filter(apt => apt.doctor === loggedDoctorName)
      : allAppointments;
    aptsToCount.forEach(apt => {
      counts[apt.date] = (counts[apt.date] || 0) + 1;
    });
    return counts;
  }, [allAppointments, user?.role, loggedDoctorName]);
  React.useEffect(() => {
    if (view === 'day' && !isLoading && dayViewRef.current) {
      const targetHour = scrollToHour ? parseInt(scrollToHour.split(':')[0]) : new Date().getHours();
      const scrollTop = Math.max(0, (targetHour - TIMELINE_START_HOUR) * 60 * PIXELS_PER_MINUTE - 100);
      dayViewRef.current.scrollTop = scrollTop;
      if (scrollToHour) setScrollToHour(null);
    }
  }, [view, isLoading, scrollToHour, showCurrentTimeLine]);
  React.useEffect(() => {
    if (showCurrentTimeLine && view === 'week' && !isLoadingWeek && weekViewRef.current) {
      const targetHour = new Date().getHours();
      const scrollTop = Math.max(0, (targetHour - TIMELINE_START_HOUR) * 60 * PIXELS_PER_MINUTE - 100);
      weekViewRef.current.scrollTop = scrollTop;
    }
  }, [view, isLoadingWeek, showCurrentTimeLine]);
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string, data: Partial<Appointment> }) => {
      const response = await fetch(`/api/appointments/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error('Failed to update appointment');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['patient-credits'] });
    },
    onError: () => {
      toast({ title: "Erro", description: "Falha ao atualizar agendamento", variant: "destructive" });
    },
  });
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/appointments/${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete appointment');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      toast({ title: "Sucesso!", description: "Agendamento excluído!" });
    },
    onError: () => {
      toast({ title: "Erro", description: "Falha ao excluir agendamento", variant: "destructive" });
    },
  });
  const deleteWaitlistMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/waitlist/${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete waitlist entry');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['waitlist'] });
      toast({ title: "Sucesso!", description: "Paciente removido da lista de espera!" });
    },
    onError: () => {
      toast({ title: "Erro", description: "Falha ao remover da lista de espera", variant: "destructive" });
    },
  });
  const scheduleFromWaitlistMutation = useMutation({
    mutationFn: async (data: { waitlistId: string; date: string; time: string; patientName: string; doctorId: string; doctorName: string; specialty?: string; contactPhone: string; attendanceType?: string }) => {
      const response = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientName: data.patientName,
          patientPhone: data.contactPhone,
          date: data.date,
          time: data.time,
          doctor: data.doctorName,
          specialty: data.specialty || '',
          type: 'consultation',
          attendanceType: data.attendanceType || 'presencial',
          status: 'scheduled',
          notes: 'Agendado a partir da lista de espera',
        }),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Erro ao criar agendamento');
      }
      
      await fetch(`/api/waitlist/${data.waitlistId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'scheduled' }),
      });
      
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['waitlist'] });
      setAvailabilityModal({ open: false, entry: null, availableSlot: null, noAvailability: false });
      toast({ title: "Sucesso!", description: "Paciente agendado com sucesso!" });
    },
    onError: () => {
      toast({ title: "Erro", description: "Falha ao agendar paciente", variant: "destructive" });
    },
  });
  const [availabilityMap, setAvailabilityMap] = useState<Map<string, { date: string; time: string; doctorId: string; doctorName: string }>>(new Map());
  const availabilityFetchTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSyncingRef = React.useRef(false);
  const lastSyncKeyRef = React.useRef<string>('');
  const lastSyncTimeRef = React.useRef<number>(0);
  const fetchWaitlistAvailability = React.useCallback(async () => {
    if (activeWaitlist.length === 0) {
      setEntriesWithAvailability(new Set());
      setAvailabilityMap(new Map());
      return;
    }
    try {
      const res = await fetch('/api/waitlist/availability', { credentials: 'include' });
      if (!res.ok) return;
      const results: { entryId: string; slot: { date: string; time: string; doctorId: string; doctorName: string } }[] = await res.json();
      
      const newIds = new Set<string>();
      const newMap = new Map<string, { date: string; time: string; doctorId: string; doctorName: string }>();
      
      for (const r of results) {
        newIds.add(r.entryId);
        newMap.set(r.entryId, r.slot);
      }
      setEntriesWithAvailability(newIds);
      setAvailabilityMap(newMap);
      if (results.length > 0) {
        const availabilities = results.map(r => ({
          waitlistId: r.entryId,
          date: r.slot.date,
          time: r.slot.time,
          doctorId: r.slot.doctorId,
          doctorName: r.slot.doctorName
        }));
        const syncKey = availabilities.map(a => `${a.waitlistId}:${a.date}:${a.time}`).sort().join('|');
        const now = Date.now();
        const ttlExpired = (now - lastSyncTimeRef.current) > 30000;
        if (isSyncingRef.current || (syncKey === lastSyncKeyRef.current && !ttlExpired)) return;
        isSyncingRef.current = true;
        lastSyncKeyRef.current = syncKey;
        lastSyncTimeRef.current = now;
        fetch('/api/waitlist/notifications/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ availabilities })
        }).catch(console.error).finally(() => {
          isSyncingRef.current = false;
        });
      }
    } catch (err) {
      console.error('Error checking waitlist availability:', err);
    }
  }, [activeWaitlist.length]);
  const checkAvailability = async (entry: typeof waitlistEntries[0]) => {
    const cachedSlot = availabilityMap.get(entry.id);
    if (cachedSlot) {
      setAvailabilityModal({ open: true, entry, availableSlot: cachedSlot, noAvailability: false });
      return;
    }
    try {
      const res = await fetch('/api/waitlist/availability', { credentials: 'include' });
      if (!res.ok) {
        setAvailabilityModal({ open: true, entry, availableSlot: null, noAvailability: true });
        return;
      }
      const results: { entryId: string; slot: { date: string; time: string; doctorId: string; doctorName: string } }[] = await res.json();
      const match = results.find(r => r.entryId === entry.id);
      if (match) {
        setAvailabilityModal({ open: true, entry, availableSlot: match.slot, noAvailability: false });
      } else {
        setAvailabilityModal({ open: true, entry, availableSlot: null, noAvailability: true });
      }
    } catch {
      setAvailabilityModal({ open: true, entry, availableSlot: null, noAvailability: true });
    }
  };
  React.useEffect(() => {
    if (availabilityFetchTimer.current) {
      clearTimeout(availabilityFetchTimer.current);
    }
    availabilityFetchTimer.current = setTimeout(() => {
      fetchWaitlistAvailability();
    }, 500);
    return () => {
      if (availabilityFetchTimer.current) {
        clearTimeout(availabilityFetchTimer.current);
      }
    };
  }, [fetchWaitlistAvailability, availabilityCheckTrigger]);
  React.useEffect(() => {
    const params = new URLSearchParams(searchString);
    const waitlistId = params.get('waitlistId');
    if (waitlistId && waitlistEntries.length > 0) {
      const entry = waitlistEntries.find(e => e.id === waitlistId);
      if (entry) {
        window.history.replaceState({}, '', '/dashboard/agenda');
        setWaitlistModalOpen(true);
        setTimeout(() => checkAvailability(entry), 300);
      }
    }
  }, [waitlistEntries, searchString]);
  const openWhatsAppWithAvailability = async (entry: typeof waitlistEntries[0]) => {
    const slot = availabilityMap.get(entry.id);
    if (!slot) {
      toast({ 
        title: "Sem disponibilidade", 
        description: "Não há horário disponível para este paciente no momento.", 
        variant: "destructive" 
      });
      return;
    }
    
    const formattedDate = format(new Date(slot.date + 'T12:00:00'), "dd/MM/yyyy (EEEE)", { locale: ptBR });
    const message = `Olá ${entry.patientName}! 👋
Temos uma ótima notícia! Surgiu uma vaga disponível para sua consulta:
📅 *Data:* ${formattedDate}
🕐 *Horário:* ${slot.time}Hrs
👨‍⚕️ *Médico:* ${entry.doctorName}
${entry.specialty ? `📋 *Especialidade:* ${entry.specialty}` : ''}
Você pode confirmar este horário? Aguardamos sua resposta para reservar a vaga.
_Clínica Vissmed_`;
    const encodedMessage = encodeURIComponent(message);
    const phone = entry.contactPhone.replace(/\D/g, '');
    window.open(`https://wa.me/55${phone}?text=${encodedMessage}`, '_blank');
  };
  const hours = Array.from({ length: 24 }, (_, i) => {
    return `${i.toString().padStart(2, '0')}:00`;
  });
  const filteredAppointments = React.useMemo(() => {
    let filtered = appointments;
    
    if (searchQuery) {
      filtered = filtered.filter(apt => 
        apt.patientName.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    
    if (selectedStatuses.length > 0) {
      filtered = filtered.filter(apt => selectedStatuses.includes(apt.status));
    }
    
    if (telemedicineOnly) {
      filtered = filtered.filter(apt => apt.attendanceType === 'telemedicina');
    }
    
    return filtered;
  }, [appointments, searchQuery, selectedStatuses, telemedicineOnly]);
  const filteredWeekAppointments = React.useMemo(() => {
    let filtered = weekAppointments;
    
    if (searchQuery) {
      filtered = filtered.filter(apt => 
        apt.patientName.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    
    if (selectedStatuses.length > 0) {
      filtered = filtered.filter(apt => selectedStatuses.includes(apt.status));
    }
    
    if (telemedicineOnly) {
      filtered = filtered.filter(apt => apt.attendanceType === 'telemedicina');
    }
    
    return filtered;
  }, [weekAppointments, searchQuery, selectedStatuses, telemedicineOnly]);
  const getAppointmentsForHour = (hour: string) => {
    return filteredAppointments
      .filter(apt => apt.time.startsWith(hour.substring(0, 2)))
      .sort((a, b) => a.time.localeCompare(b.time));
  };
  const getWeekAppointmentsForDayAndHour = (dayDate: Date, hour: string) => {
    const dayStr = format(dayDate, 'yyyy-MM-dd');
    return filteredWeekAppointments
      .filter(apt => apt.date === dayStr && apt.time.startsWith(hour.substring(0, 2)))
      .sort((a, b) => a.time.localeCompare(b.time));
  };
  const getWeekAppointmentsForDay = (dayDate: Date) => {
    const dayStr = format(dayDate, 'yyyy-MM-dd');
    return filteredWeekAppointments.filter(apt => apt.date === dayStr);
  };

  const isHourUnavailable = (hour: number, minute: number, dayDate?: Date) => {
    if (selectedDoctors.length !== 1) return false;
    const doctor = activeTeamMembers.find(m => m.name === selectedDoctors[0]);
    if (!doctor) return false;
    
    const blocks = getDoctorScheduleBlocks(doctor);
    if (blocks.length === 0) return false;
    
    const checkDate = dayDate || date;
    const dayNames = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    const dayIndex = checkDate.getDay();
    const dayName = dayNames[dayIndex];
    
    const matchingBlocks = blocks.filter((b: any) => 
      b.days && b.days.some((d: string) => d.toLowerCase() === dayName)
    );
    if (matchingBlocks.length === 0) return true;
    
    const timeStr = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
    const inAnyBlock = matchingBlocks.some((b: any) => 
      timeStr >= (b.startTime || '00:00') && timeStr < (b.endTime || '23:59')
    );
    return !inAnyBlock;
  };

  const isDayUnavailable = (dayDate: Date) => {
    if (selectedDoctors.length !== 1) return false;
    const doctor = activeTeamMembers.find(m => m.name === selectedDoctors[0]);
    if (!doctor) return false;
    
    const blocks = getDoctorScheduleBlocks(doctor);
    if (blocks.length === 0) return false;
    
    const dayNames = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    const dayIndex = dayDate.getDay();
    const dayName = dayNames[dayIndex];
    
    const worksToday = blocks.some((b: any) => 
      b.days && b.days.some((d: string) => d.toLowerCase() === dayName)
    );
    return !worksToday;
  };
  const handleUpdateAppointment = (id: string, data: Partial<Appointment>) => {
    updateMutation.mutate({ id, data });
  };
  const handleDeleteAppointment = (id: string) => {
    if (confirm('Tem certeza que deseja excluir este agendamento?')) {
      deleteMutation.mutate(id);
    }
  };
  const handleQuickAdd = (time: string) => {
    setQuickAddTime(time);
    setNewDialogOpen(true);
  };
  // Filter today appointments by logged doctor if user is a doctor
  const filteredTodayAppointments = React.useMemo(() => {
    if (user?.role === 'doctor' && loggedDoctorName) {
      return todayAppointments.filter(apt => apt.doctor === loggedDoctorName);
    }
    return todayAppointments;
  }, [todayAppointments, user?.role, loggedDoctorName]);
  const todayCount = filteredTodayAppointments.length;
  const confirmedCount = filteredTodayAppointments.filter(a => a.status === 'confirmed' || a.status === 'checkin' || a.status === 'calling').length;
  const completedCount = filteredTodayAppointments.filter(a => a.status === 'completed').length;
  const cancelledCount = filteredTodayAppointments.filter(a => a.status === 'cancelled' || a.status === 'no-show').length;
  return (
    <AdminLayout>
      <div className="flex h-[calc(100dvh-5rem)] flex-col md:flex-row bg-slate-50/50">
        
        <div className="hidden md:flex w-[22%] min-w-[260px] max-w-[320px] bg-white border-r border-slate-300 flex-col h-full overflow-hidden shrink-0">
           <div className="p-4 space-y-4 overflow-y-auto flex-1">
              <div className="flex items-center text-center">
                <div className="flex-1 p-2 min-w-0">
                  <div className="text-xl font-bold text-slate-800">{todayCount}</div>
                  <div className="text-[9px] text-slate-500 uppercase tracking-wide truncate">{isToday(date) ? 'Hoje' : format(date, 'dd/MM', { locale: ptBR })}</div>
                </div>
                <div className="text-slate-300 text-lg font-light select-none">|</div>
                <div className="flex-1 p-2 min-w-0">
                  <div className="text-xl font-bold text-slate-800">{confirmedCount}</div>
                  <div className="text-[9px] text-slate-500 uppercase tracking-wide truncate">Conf.</div>
                </div>
                <div className="text-slate-300 text-lg font-light select-none">|</div>
                <div className="flex-1 p-2 min-w-0">
                  <div className="text-xl font-bold text-slate-800">{completedCount}</div>
                  <div className="text-[9px] text-slate-500 uppercase tracking-wide truncate">Finaliz.</div>
                </div>
              </div>
              
              <MiniCalendar 
                selectedDate={date} 
                onDateSelect={setDate}
                appointmentCounts={appointmentCounts}
              />
              <Button 
                onClick={() => { setQuickAddTime(undefined); setNewDialogOpen(true); }}
                className="w-full bg-transparent hover:bg-slate-100 text-[#4a9f91] rounded-full h-12 text-[14px] font-semibold border border-slate-300 shadow-none"
                data-testid="button-new-appointment"
              >
                <Plus className="mr-2 h-5 w-5" /> Novo Agendamento
              </Button>
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                 <h3 className="text-sm font-bold mb-3 flex items-center gap-2 text-[#1d293d]">
                    <XCircle className="h-4 w-4 text-red-500" />
                    Cancelados - {filteredTodayAppointments.filter(apt => apt.status === 'cancelled' || apt.status === 'no-show').length}
                 </h3>
                 <div className="divide-y divide-slate-200">
                   {filteredTodayAppointments.filter(apt => apt.status === 'cancelled' || apt.status === 'no-show').length === 0 ? (
                     <p className="text-xs text-slate-400 text-center py-2">Nenhum agendamento cancelado</p>
                   ) : (
                     filteredTodayAppointments
                       .filter(apt => apt.status === 'cancelled' || apt.status === 'no-show')
                       .sort((a, b) => (a.time || '').localeCompare(b.time || ''))
                       .map(apt => (
                       <div 
                         key={apt.id} 
                         className="py-2 cursor-pointer hover:bg-slate-100 rounded-lg px-1 -mx-1 transition-colors"
                         onClick={() => setCancelledDetailAppointment(apt)}
                         data-testid={`cancelled-detail-${apt.id}`}
                       >
                         <div className="text-xs font-medium text-slate-800 truncate">{apt.patientName}</div>
                         <div className="text-[10px] text-slate-400">{apt.time || 'Sem horário'} - {apt.status === 'no-show' ? 'Não compareceu' : 'Cancelado'}</div>
                       </div>
                     ))
                   )}
                 </div>
              </div>
              
              <Dialog open={doctorModalOpen} onOpenChange={setDoctorModalOpen}>
                <DialogContent className="sm:max-w-[400px] rounded-3xl p-0 flex flex-col max-h-[80vh] [&>button]:hidden">
                  <DialogHeader className="p-6 pb-4 shrink-0">
                    <DialogTitle>Filtrar por Médico</DialogTitle>
                    <p className="text-sm text-slate-500 mt-1">Selecione os médicos que deseja visualizar</p>
                    <div className="relative mt-3">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                      <Input 
                        placeholder="Buscar médico..." 
                        value={doctorSearchQuery}
                        onChange={(e) => setDoctorSearchQuery(e.target.value)}
                        className="pl-9 h-10 bg-slate-50 border-slate-200 rounded-full"
                        data-testid="input-search-doctor-modal"
                      />
                    </div>
                  </DialogHeader>
                  <div className="flex-1 overflow-y-auto p-4 pt-2 space-y-2">
                    {activeTeamMembers.filter(doc => 
                      doc.role === 'medico' && (
                        doc.name.toLowerCase().includes(doctorSearchQuery.toLowerCase()) ||
                        (doc.specialties?.join(', ') || '').toLowerCase().includes(doctorSearchQuery.toLowerCase())
                      )
                    ).map((doc) => (
                      <button
                        key={doc.id}
                        onClick={() => {
                          setSelectedDoctors(prev => 
                            prev.includes(doc.name) 
                              ? prev.filter(d => d !== doc.name) 
                              : [...prev, doc.name]
                          );
                        }}
                        className="w-full flex items-center gap-3 p-3 rounded-full border transition-colors text-left border-slate-200 hover:bg-slate-50"
                        data-testid={`modal-filter-doctor-${doc.id}`}
                      >
                        <Avatar className="w-8 h-8 shrink-0">
                          {doc.avatar ? (
                            <AvatarImage src={doc.avatar} alt={doc.name} className="object-cover" />
                          ) : null}
                          <AvatarFallback 
                            className="text-white font-bold text-xs"
                            style={{ backgroundColor: doc.color || '#4a9f91' }}
                          >
                            {doc.name.split(' ').slice(0, 2).map(n => n[0]).join('')}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <span className="font-medium text-slate-900 block text-sm truncate">{doc.name}</span>
                          <span className="text-xs text-slate-400 truncate block">{doc.specialties?.join(', ') || 'Sem especialidade'}</span>
                        </div>
                        {selectedDoctors.includes(doc.name) && <CheckCircle2 className="h-5 w-5 text-cyan-500 ml-auto shrink-0" />}
                      </button>
                    ))}
                  </div>
                  <DialogFooter className="p-4 pt-3 border-t border-slate-100 shrink-0 grid grid-cols-2 gap-3">
                    <Button 
                      variant="outline" 
                      className="rounded-full"
                      onClick={() => setDoctorModalOpen(false)}
                    >
                      Fechar
                    </Button>
                    <Button 
                      className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
                      onClick={() => { setSelectedDoctors([]); setDoctorModalOpen(false); }}
                    >
                      Limpar Filtros
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <Dialog open={statusFilterModalOpen} onOpenChange={setStatusFilterModalOpen}>
                <DialogContent className="sm:max-w-[400px] rounded-3xl p-0 flex flex-col max-h-[80vh] [&>button]:hidden">
                  <DialogHeader className="p-6 pb-4 shrink-0">
                    <DialogTitle>Filtrar por Status</DialogTitle>

                  </DialogHeader>
                  <div className="flex-1 overflow-y-auto p-4 pt-2 space-y-2">
                    {Object.entries(STATUS_CONFIG).map(([key, config]) => (
                      <button
                        key={key}
                        onClick={() => {
                          setSelectedStatuses(prev => 
                            prev.includes(key) 
                              ? prev.filter(s => s !== key) 
                              : [...prev, key]
                          );
                        }}
                        className="w-full flex items-center gap-3 p-3 rounded-full border transition-colors text-left border-slate-200 hover:bg-slate-50 text-[12px]"
                        data-testid={`status-filter-${key}`}
                      >
                        <div className={cn(
                          "w-3 h-3 rounded-full",
                          key === 'scheduled' && "bg-blue-500",
                          key === 'confirmed' && "bg-purple-500",
                          key === 'checkin' && "bg-green-500",
                          key === 'calling' && "bg-amber-500",
                          key === 'in-progress' && "bg-purple-500",
                          key === 'completed' && "bg-slate-400",
                          key === 'cancelled' && "bg-red-500",
                          key === 'no-show' && "bg-orange-500"
                        )} />
                        <span className="font-medium text-slate-700">{config.label}</span>
                        {selectedStatuses.includes(key) && (
                          <CheckCircle2 className="h-5 w-5 text-purple-500 ml-auto" />
                        )}
                      </button>
                    ))}
                  </div>
                  <DialogFooter className="p-4 pt-3 border-t border-slate-100 shrink-0 grid grid-cols-2 gap-3">
                    <Button 
                      variant="outline" 
                      className="rounded-full"
                      onClick={() => setStatusFilterModalOpen(false)}
                    >
                      Fechar
                    </Button>
                    <Button 
                      className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
                      onClick={() => { setSelectedStatuses([]); setStatusFilterModalOpen(false); }}
                    >
                      Limpar Filtros
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
           </div>
        </div>
        <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-white overflow-hidden">
           <div className="border-b border-border bg-white shrink-0 z-20">
               {/* Desktop Layout */}
               <div className="hidden md:flex md:items-center md:justify-between md:h-16 md:px-6 md:py-0 md:gap-4">
                   <div className="flex items-center gap-4">
                       <div className="flex items-center bg-slate-100 rounded-full p-1 shrink-0">
                            <Button 
                                variant="ghost" 
                                size="sm" 
                                className={cn("rounded-full px-3 text-xs font-medium h-7", view === 'month' ? "bg-white shadow-sm text-slate-900" : "text-slate-500 hover:text-slate-900")}
                                onClick={() => setView('month')}
                            >
                                Mês
                            </Button>
                            <Button 
                                variant="ghost" 
                                size="sm" 
                                className={cn("rounded-full px-3 text-xs font-medium h-7", view === 'week' ? "bg-white shadow-sm text-slate-900" : "text-slate-500 hover:text-slate-900")}
                                onClick={() => setView('week')}
                            >
                                Semana
                            </Button>
                            <Button 
                                variant="ghost" 
                                size="sm" 
                                className={cn("rounded-full px-3 text-xs font-medium h-7", view === 'day' ? "bg-white shadow-sm text-slate-900" : "text-slate-500 hover:text-slate-900")}
                                onClick={() => setView('day')}
                            >
                                Dia
                            </Button>
                       </div>
                       
                       <div className="flex items-center gap-2">
                           <Button 
                             variant="outline" 
                             size="icon" 
                             className="h-8 w-8 rounded-full border-slate-200 shrink-0" 
                             onClick={() => setDate(view === 'month' ? subMonths(date, 1) : addDays(date, view === 'week' ? -7 : -1))}
                             data-testid="button-prev-day"
                           >
                               <ChevronLeft className="h-4 w-4 text-slate-600" />
                           </Button>
                           <Popover open={navCalendarOpen} onOpenChange={setNavCalendarOpen}>
                             <PopoverTrigger asChild>
                               <button
                                 type="button"
                                 className="font-bold text-slate-800 text-center capitalize text-[12px] w-48 cursor-pointer hover:text-[#4a9f91] transition-colors focus:outline-none"
                                 data-testid="nav-date-picker"
                               >
                                 {view === 'month' 
                                   ? format(date, "MMMM yyyy", { locale: ptBR })
                                   : view === 'week' 
                                     ? `${format(weekStart, "d MMM", { locale: ptBR })} - ${format(weekEnd, "d MMM", { locale: ptBR })}`
                                     : format(date, "EEE, d 'de' MMM", { locale: ptBR })
                                 }
                               </button>
                             </PopoverTrigger>
                             <PopoverContent className="w-auto p-0" align="center">
                               <CalendarComponent
                                 locale={ptBR}
                                 mode="single"
                                 selected={date}
                                 onSelect={(selectedDay) => {
                                   if (selectedDay) {
                                     setDate(selectedDay);
                                     setNavCalendarOpen(false);
                                   }
                                 }}
                                 defaultMonth={date}
                               />
                             </PopoverContent>
                           </Popover>
                           <Button 
                             variant="outline" 
                             size="icon" 
                             className="h-8 w-8 rounded-full border-slate-200 shrink-0" 
                             onClick={() => setDate(view === 'month' ? addMonths(date, 1) : addDays(date, view === 'week' ? 7 : 1))}
                             data-testid="button-next-day"
                           >
                               <ChevronRight className="h-4 w-4 text-slate-600" />
                           </Button>
                           <Button 
                             variant="outline" 
                             size="sm" 
                             className="h-8 px-3 rounded-full border-slate-200 text-xs shrink-0"
                             onClick={() => setDate(new Date())}
                           >
                               Hoje
                           </Button>
                           <Button 
                             variant="outline" 
                             size="icon" 
                             className={cn(
                               "h-8 w-8 rounded-full shrink-0 transition-all",
                               showCurrentTimeLine 
                                 ? "border-blue-400 bg-blue-50 text-blue-600 ring-2 ring-blue-200 ring-offset-1" 
                                 : "border-blue-200 text-blue-600 hover:bg-blue-50"
                             )}
                             onClick={() => {
                               if (showCurrentTimeLine) {
                                 setShowCurrentTimeLine(false);
                               } else {
                                 const currentHour = new Date().getHours().toString().padStart(2, '0') + ':00';
                                 setDate(new Date());
                                 setScrollToHour(currentHour);
                                 setShowCurrentTimeLine(true);
                               }
                             }}
                             data-testid="button-now"
                           >
                               <div className="flex items-center">
                                 <div className="w-2 h-2 rounded-full bg-blue-500" />
                                 <div className="w-3 h-0.5 bg-blue-500" />
                               </div>
                           </Button>
                           {user?.role !== 'doctor' && (
                           <Button 
                             variant="outline" 
                             size="icon" 
                             className={cn(
                               "h-8 w-8 rounded-full shrink-0 relative transition-all",
                               selectedDoctors.length > 0 
                                 ? "border-cyan-400 bg-cyan-50 text-cyan-600 ring-2 ring-cyan-200 ring-offset-1 shadow-[0_0_12px_rgba(0,217,249,0.5)]" 
                                 : "border-slate-200 text-slate-600 hover:bg-slate-50"
                             )}
                             onClick={() => setDoctorModalOpen(true)}
                             data-testid="button-doctor-filter"
                           >
                             <Stethoscope className="h-4 w-4" />
                             {selectedDoctors.length > 0 && (
                               <span className="absolute -top-1 -right-1 w-4 h-4 bg-cyan-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                                 {selectedDoctors.length}
                               </span>
                             )}
                           </Button>
                           )}
                           <Button 
                             variant="outline" 
                             size="icon" 
                             className={cn(
                               "h-8 w-8 rounded-full shrink-0 relative transition-all",
                               selectedStatuses.length > 0 
                                 ? "border-purple-400 bg-purple-50 text-purple-600 ring-2 ring-purple-200 ring-offset-1 shadow-[0_0_12px_rgba(139,92,246,0.5)]" 
                                 : "border-slate-200 text-slate-600 hover:bg-slate-50"
                             )}
                             onClick={() => setStatusFilterModalOpen(true)}
                             data-testid="button-status-filter"
                           >
                             <Filter className="h-4 w-4" />
                             {selectedStatuses.length > 0 && (
                               <span className="absolute -top-1 -right-1 w-4 h-4 bg-purple-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                                 {selectedStatuses.length}
                               </span>
                             )}
                           </Button>
                           {user?.role !== 'doctor' && moduleWaitlist && (
                           <Button 
                             variant="outline" 
                             size="icon" 
                             className={cn(
                               "h-8 w-8 rounded-full shrink-0 relative transition-all",
                               activeWaitlist.length > 0 
                                 ? "border-amber-400 bg-amber-50 text-amber-600" 
                                 : "border-slate-200 text-slate-600 hover:bg-slate-50"
                             )}
                             onClick={() => setWaitlistModalOpen(true)}
                             data-testid="button-waitlist"
                           >
                             <Users className="h-4 w-4" />
                             {activeWaitlist.length > 0 && (
                               <span className="absolute -top-1 -right-1 w-4 h-4 bg-amber-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                                 {activeWaitlist.length}
                               </span>
                             )}
                           </Button>
                           )}
                           <Button
                             variant="outline"
                             size="icon"
                             className={cn(
                               "h-8 w-8 rounded-full shrink-0 transition-all",
                               telemedicineOnly
                                 ? "border-[#4a9f91] bg-[#4a9f91]/10 text-[#4a9f91] ring-2 ring-[#4a9f91]/30 ring-offset-1"
                                 : "border-slate-200 text-slate-600 hover:bg-slate-50"
                             )}
                             onClick={() => setTelemedicineOnly(v => !v)}
                             title={telemedicineOnly ? "Mostrar todos os agendamentos" : "Mostrar apenas telemedicina"}
                             data-testid="button-telemedicine-filter"
                           >
                             <Video className="h-4 w-4" />
                           </Button>
                       </div>
                   </div>
                   <div className="flex items-center gap-2">
                       <div className="relative">
                           <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                           <Input 
                                placeholder="Buscar paciente..." 
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="pl-9 w-48 h-9 bg-slate-50 border-slate-200 rounded-full focus-visible:ring-cyan-500" 
                                data-testid="input-search"
                           />
                           {searchQuery && (
                             <button 
                               onClick={() => setSearchQuery('')}
                               className="absolute right-3 top-1/2 -translate-y-1/2"
                             >
                               <X className="h-4 w-4 text-slate-400 hover:text-slate-600" />
                             </button>
                           )}
                       </div>
                   </div>
               </div>
               {/* Mobile Layout - Reorganized */}
               <div className="md:hidden p-3 space-y-3">
                   {/* Row 1: View toggle + Date navigation */}
                   <div className="flex items-center justify-between">
                       <div className="flex items-center bg-slate-100 rounded-full p-1">
                            <Button 
                                variant="ghost" 
                                size="sm" 
                                className={cn("rounded-full px-2 text-[10px] font-medium h-7", view === 'week' ? "bg-white shadow-sm text-slate-900" : "text-slate-500 hover:text-slate-900")}
                                onClick={() => setView('week')}
                            >
                                Semana
                            </Button>
                            <Button 
                                variant="ghost" 
                                size="sm" 
                                className={cn("rounded-full px-2 text-[10px] font-medium h-7", view === 'day' ? "bg-white shadow-sm text-slate-900" : "text-slate-500 hover:text-slate-900")}
                                onClick={() => setView('day')}
                            >
                                Dia
                            </Button>
                            <Button 
                                variant="ghost" 
                                size="sm" 
                                className={cn("rounded-full px-2 text-[10px] font-medium h-7", view === 'month' ? "bg-white shadow-sm text-slate-900" : "text-slate-500 hover:text-slate-900")}
                                onClick={() => setView('month')}
                            >
                                Mês
                            </Button>
                       </div>
                       
                       <div className="flex items-center gap-1">
                           <Button 
                             variant="outline" 
                             size="icon" 
                             className="h-8 w-8 rounded-full border-slate-200" 
                             onClick={() => setDate(view === 'month' ? subMonths(date, 1) : addDays(date, view === 'week' ? -7 : -1))}
                           >
                               <ChevronLeft className="h-4 w-4 text-slate-600" />
                           </Button>
                           <Popover open={navCalendarMobileOpen} onOpenChange={setNavCalendarMobileOpen}>
                             <PopoverTrigger asChild>
                               <button
                                 type="button"
                                 className="font-bold text-slate-800 text-center capitalize text-xs px-2 min-w-[100px] cursor-pointer hover:text-[#4a9f91] transition-colors focus:outline-none"
                                 data-testid="nav-date-picker-mobile"
                               >
                                 {view === 'month' 
                                   ? format(date, "MMMM yyyy", { locale: ptBR })
                                   : view === 'week' 
                                     ? `${format(weekStart, "d MMM", { locale: ptBR })} - ${format(weekEnd, "d MMM", { locale: ptBR })}`
                                     : format(date, "EEE, d 'de' MMM", { locale: ptBR })
                                 }
                               </button>
                             </PopoverTrigger>
                             <PopoverContent className="w-auto p-0" align="center">
                               <CalendarComponent
                                 locale={ptBR}
                                 mode="single"
                                 selected={date}
                                 onSelect={(selectedDay) => {
                                   if (selectedDay) {
                                     setDate(selectedDay);
                                     setNavCalendarMobileOpen(false);
                                   }
                                 }}
                                 defaultMonth={date}
                               />
                             </PopoverContent>
                           </Popover>
                           <Button 
                             variant="outline" 
                             size="icon" 
                             className="h-8 w-8 rounded-full border-slate-200" 
                             onClick={() => setDate(view === 'month' ? addMonths(date, 1) : addDays(date, view === 'week' ? 7 : 1))}
                           >
                               <ChevronRight className="h-4 w-4 text-slate-600" />
                           </Button>
                       </div>
                   </div>
                   {/* Row 2: Stats */}
                   <div className="flex items-center text-center">
                     <button className="flex-1 p-1 min-w-0 cursor-pointer" onClick={() => setMobileStatsModal({ open: true, type: 'today' })}>
                       <div className="text-lg font-bold text-slate-800">{todayCount}</div>
                       <div className="text-[9px] text-slate-500 uppercase tracking-wide truncate">Hoje</div>
                     </button>
                     <div className="text-slate-300 text-lg font-light select-none">|</div>
                     <button className="flex-1 p-1 min-w-0 cursor-pointer" onClick={() => setMobileStatsModal({ open: true, type: 'confirmed' })}>
                       <div className="text-lg font-bold text-slate-800">{confirmedCount}</div>
                       <div className="text-[9px] text-slate-500 uppercase tracking-wide truncate">Conf.</div>
                     </button>
                     <div className="text-slate-300 text-lg font-light select-none">|</div>
                     <button className="flex-1 p-1 min-w-0 cursor-pointer" onClick={() => setMobileStatsModal({ open: true, type: 'completed' })}>
                       <div className="text-lg font-bold text-slate-800">{completedCount}</div>
                       <div className="text-[9px] text-slate-500 uppercase tracking-wide truncate">Finaliz.</div>
                     </button>
                     <div className="text-slate-300 text-lg font-light select-none">|</div>
                     <button className="flex-1 p-1 min-w-0 cursor-pointer" onClick={() => setMobileStatsModal({ open: true, type: 'cancelled' })}>
                       <div className="text-lg font-bold text-red-500">{cancelledCount}</div>
                       <div className="text-[9px] text-slate-500 uppercase tracking-wide truncate">Canc.</div>
                     </button>
                   </div>
                   {/* Row 3: Action buttons */}
                   <div className="flex items-center justify-between gap-2">
                       <div className="flex items-center gap-2">
                           <Button 
                             variant="outline" 
                             size="sm" 
                             className="h-8 px-3 rounded-full border-slate-200 text-xs" 
                             onClick={() => setDate(new Date())}
                           >
                               Hoje
                           </Button>
                           <Button 
                             variant="outline" 
                             size="icon" 
                             className={cn(
                               "h-8 w-8 rounded-full transition-all",
                               showCurrentTimeLine 
                                 ? "border-blue-400 bg-blue-50 text-blue-600 ring-2 ring-blue-200 ring-offset-1" 
                                 : "border-blue-200 text-blue-600 hover:bg-blue-50"
                             )}
                             onClick={() => {
                               if (showCurrentTimeLine) {
                                 setShowCurrentTimeLine(false);
                               } else {
                                 const currentHour = new Date().getHours().toString().padStart(2, '0') + ':00';
                                 setDate(new Date());
                                 setScrollToHour(currentHour);
                                 setShowCurrentTimeLine(true);
                               }
                             }}
                             data-testid="button-now-mobile"
                           >
                               <div className="flex items-center">
                                 <div className="w-2 h-2 rounded-full bg-blue-500" />
                                 <div className="w-3 h-0.5 bg-blue-500" />
                               </div>
                           </Button>
                           {user?.role !== 'doctor' && (
                           <Button 
                             variant="outline" 
                             size="icon" 
                             className={cn(
                               "h-8 w-8 rounded-full relative transition-all",
                               selectedDoctors.length > 0 
                                 ? "border-cyan-400 bg-cyan-50 text-cyan-600 ring-2 ring-cyan-200 ring-offset-1 shadow-[0_0_12px_rgba(0,217,249,0.5)]" 
                                 : "border-slate-200 text-slate-600 hover:bg-slate-50"
                             )}
                             onClick={() => setDoctorModalOpen(true)}
                             data-testid="button-doctor-filter-mobile"
                           >
                             <Stethoscope className="h-4 w-4" />
                             {selectedDoctors.length > 0 && (
                               <span className="absolute -top-1 -right-1 w-4 h-4 bg-cyan-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                                 {selectedDoctors.length}
                               </span>
                             )}
                           </Button>
                           )}
                           <Button 
                             variant="outline" 
                             size="icon" 
                             className={cn(
                               "h-8 w-8 rounded-full relative transition-all",
                               selectedStatuses.length > 0 
                                 ? "border-purple-400 bg-purple-50 text-purple-600 ring-2 ring-purple-200 ring-offset-1" 
                                 : "border-slate-200 text-slate-600 hover:bg-slate-50"
                             )}
                             onClick={() => setStatusFilterModalOpen(true)}
                             data-testid="button-status-filter-mobile"
                           >
                             <Filter className="h-4 w-4" />
                             {selectedStatuses.length > 0 && (
                               <span className="absolute -top-1 -right-1 w-4 h-4 bg-purple-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                                 {selectedStatuses.length}
                               </span>
                             )}
                           </Button>
                           {user?.role !== 'doctor' && moduleWaitlist && (
                           <Button 
                             variant="outline" 
                             size="icon" 
                             className={cn(
                               "h-8 w-8 rounded-full relative transition-all",
                               activeWaitlist.length > 0 
                                 ? "border-amber-400 bg-amber-50 text-amber-600" 
                                 : "border-slate-200 text-slate-600 hover:bg-slate-50"
                             )}
                             onClick={() => setWaitlistModalOpen(true)}
                             data-testid="button-waitlist-mobile"
                           >
                             <Users className="h-4 w-4" />
                             {activeWaitlist.length > 0 && (
                               <span className="absolute -top-1 -right-1 w-4 h-4 bg-amber-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                                 {activeWaitlist.length}
                               </span>
                             )}
                           </Button>
                           )}
                           <Button
                             variant="outline"
                             size="icon"
                             className={cn(
                               "h-8 w-8 rounded-full transition-all",
                               telemedicineOnly
                                 ? "border-[#4a9f91] bg-[#4a9f91]/10 text-[#4a9f91] ring-2 ring-[#4a9f91]/30 ring-offset-1"
                                 : "border-slate-200 text-slate-600 hover:bg-slate-50"
                             )}
                             onClick={() => setTelemedicineOnly(v => !v)}
                             title={telemedicineOnly ? "Mostrar todos" : "Apenas telemedicina"}
                             data-testid="button-telemedicine-filter-mobile"
                           >
                             <Video className="h-4 w-4" />
                           </Button>
                       </div>
                       <Button 
                         onClick={() => { setQuickAddTime(undefined); setNewDialogOpen(true); }}
                         className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full h-8 px-4 text-xs"
                         data-testid="button-new-appointment-mobile"
                       >
                         <Plus className="h-4 w-4 mr-1" />
                         Novo
                       </Button>
                   </div>
                   {/* Row 3: Search */}
                   <div className="relative">
                       <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                       <Input 
                            placeholder="Buscar paciente..." 
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-9 w-full h-9 bg-slate-50 border-slate-200 rounded-full focus-visible:ring-cyan-500" 
                            data-testid="input-search-mobile"
                       />
                       {searchQuery && (
                         <button 
                           onClick={() => setSearchQuery('')}
                           className="absolute right-3 top-1/2 -translate-y-1/2"
                         >
                           <X className="h-4 w-4 text-slate-400 hover:text-slate-600" />
                         </button>
                       )}
                   </div>
               </div>
           </div>
           <div className="flex-1 overflow-y-auto overflow-x-hidden bg-white touch-pan-y" style={{ WebkitOverflowScrolling: 'touch' }}>
               {view === 'day' ? (
                 <div ref={dayViewRef} className="p-0 pt-3 pb-20 overflow-y-auto" style={{ maxHeight: 'calc(100vh - 160px)' }}>
                     {isLoading ? (
                       <div className="flex items-center justify-center h-64">
                         <div className="text-slate-400">Carregando agendamentos...</div>
                       </div>
                     ) : error ? (
                       <div className="flex items-center justify-center h-64">
                         <div className="text-red-500">Erro ao carregar agendamentos. Tente novamente.</div>
                       </div>
                     ) : (
                       <div className="relative" style={{ height: TIMELINE_HEIGHT }}>
                         {TIMELINE_HOURS_RANGE.map(hour => (
                           <React.Fragment key={hour}>
                             {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map(min => (
                               <div
                                 key={`${hour}-${min}`}
                                 className={`absolute left-0 right-0 border-t ${min === 0 ? 'border-slate-200' : min === 30 ? 'border-slate-100' : 'border-slate-50'}`}
                                 style={{ top: ((hour - TIMELINE_START_HOUR) * 60 + min) * PIXELS_PER_MINUTE }}
                               >
                                 {min === 0 && (
                                   <span className="absolute -top-2.5 left-2 text-xs font-medium text-slate-400 bg-white px-1 flex items-center gap-1" data-testid={`timeslot-${hour.toString().padStart(2,'0')}:00`}>
                                     <Clock className="h-3 w-3 text-slate-300" />{hour.toString().padStart(2, '0')}:00
                                   </span>
                                 )}
                                 {min === 30 && (
                                   <span className="absolute -top-2 left-2 text-[9px] text-slate-300 bg-white px-0.5">
                                     {hour.toString().padStart(2, '0')}:30
                                   </span>
                                 )}
                               </div>
                             ))}
                           </React.Fragment>
                         ))}
                         
                         {selectedDoctors.length === 1 && TIMELINE_HOURS_RANGE.map(hour => {
                           const unavailable = isHourUnavailable(hour, 0);
                           if (!unavailable) return null;
                           const prevUnavail = hour > TIMELINE_START_HOUR && isHourUnavailable(hour - 1, 0);
                           return (
                             <div
                               key={`unavail-${hour}`}
                               className="absolute left-16 right-0 bg-slate-200/70"
                               style={{ 
                                 top: (hour - TIMELINE_START_HOUR) * 60 * PIXELS_PER_MINUTE,
                                 height: 60 * PIXELS_PER_MINUTE,
                                 zIndex: 5,
                                 backgroundImage: 'repeating-linear-gradient(135deg, transparent, transparent 8px, rgba(148,163,184,0.15) 8px, rgba(148,163,184,0.15) 9px)'
                               }}
                             >
                               {!prevUnavail && (
                                 <div className="absolute top-1 left-2 flex items-center gap-1 text-[10px] text-slate-400 font-medium select-none">
                                   <X className="h-3 w-3" />
                                   Indisponível
                                 </div>
                               )}
                             </div>
                           );
                         })}
                         
                         {showCurrentTimeLine && isToday(date) && (() => {
                           const now = new Date();
                           const nowMinutes = now.getHours() * 60 + now.getMinutes();
                           const top = (nowMinutes - TIMELINE_START_HOUR * 60) * PIXELS_PER_MINUTE;
                           if (top < 0 || top > TIMELINE_HEIGHT) return null;
                           return (
                             <div className="absolute left-0 right-0 pointer-events-none" style={{ top, zIndex: 30 }}>
                               <div className="flex items-center">
                                 <div className="w-3 h-3 rounded-full bg-red-500 -ml-0.5 shadow-md" />
                                 <div className="flex-1 h-0.5 bg-red-500 shadow-sm" />
                               </div>
                             </div>
                           );
                         })()}
                         
                         <div 
                           className="absolute left-16 right-0 top-0 bottom-0 cursor-pointer"
                           style={{ zIndex: 0 }}
                           onClick={(e) => {
                             const rect = e.currentTarget.getBoundingClientRect();
                             const y = e.clientY - rect.top;
                             const totalMinutes = Math.round(y / PIXELS_PER_MINUTE / 5) * 5 + TIMELINE_START_HOUR * 60;
                             const h = Math.floor(totalMinutes / 60);
                             const m = totalMinutes % 60;
                             const timeStr = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
                             setQuickAddTime(timeStr);
                             setQuickAddDate(date);
                             setNewDialogOpen(true);
                           }}
                         />
                         
                         <div className="absolute left-16 right-4 top-0 bottom-0 pointer-events-none" style={{ zIndex: 10 }}>
                           {computeAppointmentLayout(filteredAppointments).map(({ apt, top, height, left, width }) => {
                             const status = STATUS_CONFIG[apt.status as AppointmentStatus] || STATUS_CONFIG['scheduled'];
                             const doctor = activeTeamMembers.find(m => m.name === apt.doctor);
                             const typeLabels: Record<string, string> = {
                               consultation: 'Consulta', exam: 'Exame', 'follow-up': 'Retorno', emergency: 'Urgência'
                             };
                             return (
                               <TooltipProvider key={apt.id}>
                                 <Tooltip delayDuration={200}>
                                   <TooltipTrigger asChild>
                                     <div
                                       className={cn(
                                         "absolute rounded-md border-l-3 overflow-hidden pointer-events-auto cursor-pointer group/card",
                                         apt.status === 'scheduled' && "border-l-blue-600",
                                         apt.status === 'confirmed' && "border-l-purple-600",
                                         apt.status === 'checkin' && "border-l-green-600",
                                         apt.status === 'calling' && "border-l-amber-600",
                                         apt.status === 'in-progress' && "border-l-purple-700",
                                         apt.status === 'completed' && "border-l-slate-500",
                                         apt.status === 'cancelled' && "border-l-red-600",
                                         apt.status === 'no-show' && "border-l-orange-600"
                                       )}
                                       style={{ top, height, left, width, position: 'absolute' }}
                                       onClick={(e) => { e.stopPropagation(); if (isMobile) { setMobileStatusAppointment(apt); } else { setWeekEditAppointment(apt); } }}
                                       data-testid={`timeline-card-${apt.id}`}
                                     >
                                       <div className={cn(
                                         "px-2 py-1 rounded-r-md hover:shadow-lg transition-shadow relative overflow-hidden",
                                         apt.status === 'scheduled' && "bg-blue-100",
                                         apt.status === 'confirmed' && "bg-purple-100",
                                         apt.status === 'checkin' && "bg-green-100",
                                         apt.status === 'calling' && "bg-amber-100 animate-pulse",
                                         apt.status === 'in-progress' && "bg-purple-200 cosmic-glow-effect",
                                         apt.status === 'completed' && "bg-slate-200",
                                         apt.status === 'cancelled' && "bg-red-100",
                                         apt.status === 'no-show' && "bg-orange-100"
                                       )}>
                                       {apt.status === 'in-progress' && (
                                         <div className="cosmic-dust-container">
                                           <div className="cosmic-particle cosmic-particle-1" />
                                           <div className="cosmic-particle cosmic-particle-2" />
                                           <div className="cosmic-particle cosmic-particle-3" />
                                           <div className="cosmic-particle cosmic-particle-4" />
                                           <div className="cosmic-particle cosmic-particle-5" />
                                           <div className="cosmic-particle cosmic-particle-6" />
                                         </div>
                                       )}
                                       <div className="flex items-center gap-1 text-[11px]">
                                         <span className="font-bold text-slate-700">{apt.time}</span>
                                         <span className="font-semibold text-slate-800 truncate flex-1">{apt.patientName}</span>
                                         <span className="text-slate-300 shrink-0">|</span>
                                         <span className={cn("text-[9px] font-medium shrink-0", status.color)}>{status.label}</span>
                                         <DollarSign className={cn("h-3 w-3 shrink-0", apt.paymentStatus === 'paid' ? "text-green-500" : apt.paymentStatus === 'refunded' ? "text-amber-500" : "text-red-500")} />
                                       </div>
                                       <div className="flex items-center gap-1 text-[10px] text-slate-500 mt-0.5">
                                         <span className="truncate">{apt.doctor}</span>
                                         {apt.specialty && <span className="text-[#4a9f91] truncate">· {apt.specialty}</span>}
                                         {apt.attendanceType === 'telemedicina' && <Video className="h-3 w-3 text-[#4a9f91] shrink-0" />}
                                       </div>
                                       </div>
                                       
                                     </div>
                                   </TooltipTrigger>
                                   <TooltipContent side="right" className="max-w-xs p-0 bg-white border border-slate-200 shadow-lg">
                                     <div className="flex">
                                       <div className="p-3 space-y-2 flex-1">
                                         <div className="font-semibold text-sm text-slate-800">{apt.patientName}</div>
                                         <div className="text-xs space-y-1 text-slate-600">
                                           <div className="flex items-center gap-2"><Clock className="h-3 w-3" /><span>{apt.time} - {apt.duration}min</span></div>
                                           <div className="flex items-center gap-2"><Stethoscope className="h-3 w-3" /><span>{apt.doctor}</span></div>
                                           {apt.specialty && <div className="flex items-center gap-2"><span className="text-slate-400">Especialidade:</span><span>{apt.specialty}</span></div>}
                                           <div className="flex items-center gap-2"><span className="text-slate-400">Tipo:</span><span>{typeLabels[apt.type] || apt.type}</span></div>
                                           <div className="flex items-center gap-2"><span className="text-slate-400">Status:</span><span className={cn(status.color)}>{status.label}</span></div>
                                           {apt.patientPhone && <div className="flex items-center gap-2"><Phone className="h-3 w-3" /><span>{apt.patientPhone}</span></div>}
                                           {apt.attendanceType === 'telemedicina' && <div className="flex items-center gap-2"><Video className="h-3 w-3 text-[#4a9f91]" /><span className="text-[#4a9f91]">Telemedicina</span></div>}
                                         </div>
                                       </div>
                                       {(apt.status === 'scheduled' || apt.status === 'confirmed') && (
                                         <div className="flex flex-col gap-1.5 p-2 border-l border-slate-300 items-center justify-center">
                                           {apt.status === 'scheduled' && (
                                             <button
                                               className="w-8 h-8 rounded-full bg-purple-600 text-white flex items-center justify-center hover:bg-purple-700 shadow-md"
                                               title="Confirmar"
                                               onClick={(e) => { e.stopPropagation(); setStatusConfirmAppointment(apt); setStatusConfirmTarget('confirmed'); setConfirmationChannel(apt.confirmationChannel || null); setStatusConfirmModalOpen(true); }}
                                               data-testid={`btn-tooltip-day-confirm-${apt.id}`}
                                             >
                                               <Check className="h-4 w-4" />
                                             </button>
                                           )}
                                           <button
                                             className="w-8 h-8 rounded-full bg-[#4a9f91] text-white flex items-center justify-center hover:bg-[#5cc4b3] shadow-md"
                                             title="Check-in"
                                             onClick={(e) => { e.stopPropagation(); setStatusConfirmAppointment(apt); setStatusConfirmTarget('checkin'); setStatusConfirmModalOpen(true); }}
                                             data-testid={`btn-tooltip-day-checkin-${apt.id}`}
                                           >
                                             <UserCheck className="h-4 w-4" />
                                           </button>
                                           <button
                                             className="w-8 h-8 rounded-full bg-red-500 text-white flex items-center justify-center hover:bg-red-600 shadow-md"
                                             title="Cancelar"
                                             onClick={(e) => { e.stopPropagation(); setCancelModalAppointment(apt); setCancelReason(''); setCancelModalOpen(true); }}
                                             data-testid={`btn-tooltip-day-cancel-${apt.id}`}
                                           >
                                             <X className="h-4 w-4" />
                                           </button>
                                         </div>
                                       )}
                                     </div>
                                   </TooltipContent>
                                 </Tooltip>
                               </TooltipProvider>
                             );
                           })}
                         </div>
                       </div>
                     )}
                 </div>
               ) : view === 'week' ? (
                 <div className="p-0 h-[calc(100vh-140px)] flex flex-col">
                   {isLoadingWeek ? (
                     <div className="flex items-center justify-center h-64">
                       <div className="text-slate-400">Carregando agendamentos da semana...</div>
                     </div>
                   ) : errorWeek ? (
                     <div className="flex items-center justify-center h-64">
                       <div className="text-red-500">Erro ao carregar agendamentos. Tente novamente.</div>
                     </div>
                   ) : (
                     <div className="overflow-x-auto flex-1 flex flex-col">
                       <div className="min-w-[800px] flex flex-col h-full">
                         <div ref={weekViewRef} className="overflow-y-auto flex-1">
                           <div className="grid grid-cols-8 border-b border-slate-300 bg-slate-50 z-20 sticky top-0">
                             <div className="p-2 text-xs font-medium text-slate-400 text-center flex flex-col items-center gap-1 bg-slate-50">
                               <span>Hora</span>
                               <Clock className="h-3.5 w-3.5" />
                             </div>
                             {weekDays.map((day) => {
                               const dayUnavail = isDayUnavailable(day);
                               return (
                               <div 
                                 key={day.toISOString()} 
                                 className={cn(
                                   "p-2 text-center border-l border-slate-300",
                                   dayUnavail ? "bg-slate-200" : isToday(day) ? "bg-cyan-100" : "bg-slate-50"
                                 )}
                               >
                                 <div className={cn("text-[10px] uppercase", dayUnavail ? "text-slate-400" : "text-slate-400")}>
                                   {format(day, 'EEE', { locale: ptBR })}
                                 </div>
                                 <div className={cn(
                                   "text-sm font-bold",
                                   dayUnavail ? "text-slate-400" : isToday(day) ? "text-cyan-600" : "text-slate-700"
                                 )}>
                                   {format(day, 'd')}
                                 </div>
                                 {dayUnavail ? (
                                   <div className="text-[9px] text-slate-400 font-medium">Indisponível</div>
                                 ) : (
                                   <div className="text-[10px] text-slate-400">
                                     {getWeekAppointmentsForDay(day).length} ag.
                                   </div>
                                 )}
                               </div>
                               );
                             })}
                           </div>
                           <div className="grid grid-cols-8 relative" style={{ height: TIMELINE_HEIGHT }}>
                             <div className="relative border-r border-slate-300">
                               {TIMELINE_HOURS_RANGE.map(hour => (
                                 <React.Fragment key={hour}>
                                   {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map(min => (
                                     <div
                                       key={`${hour}-${min}`}
                                       className="absolute left-0 right-0 text-right pr-2"
                                       style={{ top: ((hour - TIMELINE_START_HOUR) * 60 + min) * PIXELS_PER_MINUTE }}
                                       {...(min === 0 ? { 'data-testid': `week-timeslot-${hour.toString().padStart(2,'0')}:00` } : {})}
                                     >
                                       {min === 0 && (
                                         <span className="text-[11px] font-medium text-slate-500 flex items-center justify-end gap-0.5">
                                           <Clock className="h-2.5 w-2.5 text-slate-300" />
                                           {hour.toString().padStart(2, '0')}:00
                                         </span>
                                       )}
                                       {min === 30 && (
                                         <span className="text-[9px] text-slate-300">
                                           {hour.toString().padStart(2, '0')}:30
                                         </span>
                                       )}
                                     </div>
                                   ))}
                                 </React.Fragment>
                               ))}
                             </div>
                             {weekDays.map((day) => {
                               const dayStr = format(day, 'yyyy-MM-dd');
                               const dayAppts = filteredWeekAppointments.filter(apt => apt.date === dayStr);
                               const layout = computeAppointmentLayout(dayAppts);
                               const isTodayCol = isToday(day);
                               return (
                                 <div key={day.toISOString()} className={cn("relative border-l border-slate-300", isTodayCol && "bg-cyan-50/30")}>
                                   {TIMELINE_HOURS_RANGE.map(hour => (
                                     <React.Fragment key={hour}>
                                       {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map(min => (
                                         <div
                                           key={min}
                                           className={`absolute left-0 right-0 border-t ${min === 0 ? 'border-slate-200' : min === 30 ? 'border-slate-100' : 'border-slate-50'}`}
                                           style={{ top: ((hour - TIMELINE_START_HOUR) * 60 + min) * PIXELS_PER_MINUTE }}
                                         />
                                       ))}
                                     </React.Fragment>
                                   ))}
                                   
                                   {selectedDoctors.length === 1 && TIMELINE_HOURS_RANGE.map(hour => {
                                     const unavailable = isHourUnavailable(hour, 0, day);
                                     if (!unavailable) return null;
                                     const prevUnavail = hour > TIMELINE_START_HOUR && isHourUnavailable(hour - 1, 0, day);
                                     return (
                                       <div
                                         key={`unavail-${hour}`}
                                         className="absolute left-0 right-0 bg-slate-200/70"
                                         style={{ 
                                           top: (hour - TIMELINE_START_HOUR) * 60 * PIXELS_PER_MINUTE,
                                           height: 60 * PIXELS_PER_MINUTE,
                                           zIndex: 5,
                                           backgroundImage: 'repeating-linear-gradient(135deg, transparent, transparent 8px, rgba(148,163,184,0.15) 8px, rgba(148,163,184,0.15) 9px)'
                                         }}
                                       >
                                         {!prevUnavail && (
                                           <div className="absolute top-0.5 left-1 text-[8px] text-slate-400 font-medium select-none truncate">
                                             Indisponível
                                           </div>
                                         )}
                                       </div>
                                     );
                                   })}
                                   
                                   {showCurrentTimeLine && isTodayCol && (() => {
                                     const now = new Date();
                                     const nowMinutes = now.getHours() * 60 + now.getMinutes();
                                     const top = (nowMinutes - TIMELINE_START_HOUR * 60) * PIXELS_PER_MINUTE;
                                     if (top < 0 || top > TIMELINE_HEIGHT) return null;
                                     return (
                                       <div className="absolute left-0 right-0 pointer-events-none" style={{ top, zIndex: 30 }}>
                                         <div className="flex items-center">
                                           <div className="w-2 h-2 rounded-full bg-red-500 -ml-1 shadow-md" />
                                           <div className="flex-1 h-0.5 bg-red-500 shadow-sm" />
                                         </div>
                                       </div>
                                     );
                                   })()}
                                   
                                   <div 
                                     className="absolute inset-0 cursor-pointer"
                                     style={{ zIndex: 0 }}
                                     onClick={(e) => {
                                       const rect = e.currentTarget.getBoundingClientRect();
                                       const y = e.clientY - rect.top;
                                       const totalMinutes = Math.round(y / PIXELS_PER_MINUTE / 5) * 5 + TIMELINE_START_HOUR * 60;
                                       const h = Math.floor(totalMinutes / 60);
                                       const m = totalMinutes % 60;
                                       const timeStr = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
                                       setQuickAddDate(day);
                                       setQuickAddTime(timeStr);
                                       setNewDialogOpen(true);
                                     }}
                                   />
                                   
                                   <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 10 }}>
                                     {layout.map(({ apt, top, height, left, width }) => {
                                       const status = STATUS_CONFIG[apt.status as AppointmentStatus] || STATUS_CONFIG['scheduled'];
                                       return (
                                         <TooltipProvider key={apt.id}>
                                           <Tooltip delayDuration={200}>
                                             <TooltipTrigger asChild>
                                               <div
                                                 className={cn(
                                                   "absolute rounded-sm border-l-2 overflow-hidden pointer-events-auto cursor-pointer text-[10px] group/wcard",
                                                   apt.status === 'scheduled' && "border-l-blue-600",
                                                   apt.status === 'confirmed' && "border-l-purple-600",
                                                   apt.status === 'checkin' && "border-l-green-600",
                                                   apt.status === 'calling' && "border-l-amber-600",
                                                   apt.status === 'in-progress' && "border-l-purple-700",
                                                   apt.status === 'completed' && "border-l-slate-500",
                                                   apt.status === 'cancelled' && "border-l-red-600",
                                                   apt.status === 'no-show' && "border-l-orange-600"
                                                 )}
                                                 style={{ top, height, left, width, position: 'absolute' }}
                                                 onClick={(e) => { e.stopPropagation(); if (isMobile) { setMobileStatusAppointment(apt); } else { setWeekEditAppointment(apt); } }}
                                               >
                                                 <div className={cn(
                                                   "px-1 py-0.5 rounded-r-sm hover:shadow-md transition-shadow relative overflow-hidden",
                                                   apt.status === 'scheduled' && "bg-blue-100",
                                                   apt.status === 'confirmed' && "bg-purple-100",
                                                   apt.status === 'checkin' && "bg-green-100",
                                                   apt.status === 'calling' && "bg-amber-100 animate-pulse",
                                                   apt.status === 'in-progress' && "bg-purple-200 cosmic-glow-effect",
                                                   apt.status === 'completed' && "bg-slate-200",
                                                   apt.status === 'cancelled' && "bg-red-100",
                                                   apt.status === 'no-show' && "bg-orange-100"
                                                 )}>
                                                 {apt.status === 'in-progress' && (
                                                   <div className="cosmic-dust-container">
                                                     <div className="cosmic-particle cosmic-particle-1" />
                                                     <div className="cosmic-particle cosmic-particle-2" />
                                                     <div className="cosmic-particle cosmic-particle-3" />
                                                     <div className="cosmic-particle cosmic-particle-4" />
                                                     <div className="cosmic-particle cosmic-particle-5" />
                                                     <div className="cosmic-particle cosmic-particle-6" />
                                                   </div>
                                                 )}
                                                 <div className="flex items-center gap-0.5">
                                                   <span className="font-semibold text-slate-800 truncate">{apt.patientName}</span>
                                                   <DollarSign className={cn("h-3 w-3 shrink-0", apt.paymentStatus === 'paid' ? "text-green-500" : apt.paymentStatus === 'refunded' ? "text-amber-500" : "text-red-500")} />
                                                   {apt.attendanceType === 'telemedicina' && (
                                                     <Video className="h-3 w-3 shrink-0 text-[#4a9f91]" data-testid={`icon-week-telemedicina-${apt.id}`} />
                                                   )}
                                                 </div>
                                                 {height >= 40 && (
                                                   <div className="text-slate-500 truncate mt-0.5">
                                                     {apt.time} · {apt.doctor}
                                                   </div>
                                                 )}
                                                 </div>
                                               </div>
                                             </TooltipTrigger>
                                             <TooltipContent side="right" className="max-w-xs p-0 bg-white border border-slate-200 shadow-lg">
                                               <div className="flex">
                                                 <div className="p-3 space-y-2 flex-1">
                                                   <div className="font-semibold text-sm text-slate-800">{apt.patientName}</div>
                                                   <div className="text-xs space-y-1 text-slate-600">
                                                     <div className="flex items-center gap-2"><Clock className="h-3 w-3" /><span>{apt.time} - {apt.duration}min</span></div>
                                                     <div className="flex items-center gap-2"><Stethoscope className="h-3 w-3" /><span>{apt.doctor}</span></div>
                                                     {apt.specialty && <div className="flex items-center gap-2"><span className="text-slate-400">Especialidade:</span><span>{apt.specialty}</span></div>}
                                                     {apt.attendanceType === 'telemedicina' && (
                                                       <div className="flex items-center gap-2 text-[#4a9f91]"><Video className="h-3 w-3" /><span>Telemedicina</span></div>
                                                     )}
                                                     <div className="flex items-center gap-2"><span className={cn(status.color)}>{status.label}</span></div>
                                                     {apt.patientPhone && <div className="flex items-center gap-2"><Phone className="h-3 w-3" /><span>{apt.patientPhone}</span></div>}
                                                     {(apt.status === 'cancelled' || apt.status === 'no-show') && apt.paymentStatus === 'paid' && apt.paymentAmount && (
                                                       <div className="flex items-center gap-1.5 text-[#4a9f91]">
                                                         <Wallet className="h-3 w-3" />
                                                         <span>Crédito: R$ {parseFloat(String(apt.paymentAmount)).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                                                       </div>
                                                     )}
                                                   </div>
                                                 </div>
                                                 {(apt.status === 'scheduled' || apt.status === 'confirmed') && (
                                                   <div className="flex flex-col gap-1.5 p-2 border-l border-slate-300 items-center justify-center">
                                                     {apt.status === 'scheduled' && (
                                                       <button
                                                         className="w-8 h-8 rounded-full bg-purple-600 text-white flex items-center justify-center hover:bg-purple-700 shadow-md"
                                                         title="Confirmar"
                                                         onClick={(e) => { e.stopPropagation(); setStatusConfirmAppointment(apt); setStatusConfirmTarget('confirmed'); setConfirmationChannel(apt.confirmationChannel || null); setStatusConfirmModalOpen(true); }}
                                                         data-testid={`btn-tooltip-week-confirm-${apt.id}`}
                                                       >
                                                         <Check className="h-4 w-4" />
                                                       </button>
                                                     )}
                                                     <button
                                                       className="w-8 h-8 rounded-full bg-[#4a9f91] text-white flex items-center justify-center hover:bg-[#5cc4b3] shadow-md"
                                                       title="Check-in"
                                                       onClick={(e) => { e.stopPropagation(); setStatusConfirmAppointment(apt); setStatusConfirmTarget('checkin'); setStatusConfirmModalOpen(true); }}
                                                       data-testid={`btn-tooltip-week-checkin-${apt.id}`}
                                                     >
                                                       <UserCheck className="h-4 w-4" />
                                                     </button>
                                                     <button
                                                       className="w-8 h-8 rounded-full bg-red-500 text-white flex items-center justify-center hover:bg-red-600 shadow-md"
                                                       title="Cancelar"
                                                       onClick={(e) => { e.stopPropagation(); setCancelModalAppointment(apt); setCancelReason(''); setCancelModalOpen(true); }}
                                                       data-testid={`btn-tooltip-week-cancel-${apt.id}`}
                                                     >
                                                       <X className="h-4 w-4" />
                                                     </button>
                                                   </div>
                                                 )}
                                               </div>
                                             </TooltipContent>
                                           </Tooltip>
                                         </TooltipProvider>
                                       );
                                     })}
                                   </div>
                                 </div>
                               );
                             })}
                           </div>
                         </div>
                       </div>
                     </div>
                   )}
                 </div>
               ) : (
                 <div className="p-4 h-full flex flex-col">
                   {isLoadingMonth ? (
                     <div className="flex items-center justify-center h-64">
                       <div className="text-slate-400">Carregando calendário do mês...</div>
                     </div>
                   ) : errorMonth ? (
                     <div className="flex items-center justify-center h-64">
                       <div className="text-red-500">Erro ao carregar agendamentos. Tente novamente.</div>
                     </div>
                   ) : (
                     <div className="flex flex-col h-full">
                       <div className="grid grid-cols-7 border-b border-slate-200 bg-white">
                         {['DOM.', 'SEG.', 'TER.', 'QUA.', 'QUI.', 'SEX.', 'SÁB.'].map((day, index) => (
                           <div key={day} className={cn(
                             "py-2 text-center text-xs font-medium text-slate-500",
                             index === 5 || index === 6 ? "bg-slate-50" : ""
                           )}>
                             {day}
                           </div>
                         ))}
                       </div>
                       <div className="flex-1 grid grid-cols-7 auto-rows-fr border-l border-slate-200 overflow-y-auto">
                         {getMonthDays().map((day, index) => {
                           const dayAppts = getMonthAppointmentsForDay(day);
                           const isCurrentMonth = day.getMonth() === date.getMonth();
                           const isTodayDay = isToday(day);
                           const dayOfWeek = getDay(day);
                           const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
                           const dayUnavail = isDayUnavailable(day);
                           
                           return (
                             <div 
                               key={day.toISOString()} 
                               className={cn(
                                 "border-r border-b border-slate-200 min-h-[100px] p-1 flex flex-col cursor-pointer hover:bg-slate-50 transition-colors relative",
                                 !isCurrentMonth && "bg-slate-100 opacity-50",
                                 isWeekend && isCurrentMonth && !dayUnavail && "bg-slate-50",
                                 isTodayDay && !dayUnavail && "bg-[#4a9f91]/10",
                                 dayUnavail && isCurrentMonth && "bg-slate-200/80"
                               )}
                               style={dayUnavail && isCurrentMonth ? { backgroundImage: 'repeating-linear-gradient(135deg, transparent, transparent 8px, rgba(148,163,184,0.12) 8px, rgba(148,163,184,0.12) 9px)' } : undefined}
                               onClick={() => {
                                 setDate(day);
                                 setView('day');
                               }}
                             >
                               <div className="flex items-center justify-between mb-1">
                                 <span className={cn(
                                   "text-sm font-medium",
                                   isTodayDay && !dayUnavail && "bg-[#4a9f91] text-white rounded-full w-7 h-7 flex items-center justify-center",
                                   isTodayDay && dayUnavail && "text-slate-400",
                                   !isTodayDay && isCurrentMonth && !dayUnavail && "text-slate-700",
                                   !isTodayDay && isCurrentMonth && dayUnavail && "text-slate-400",
                                   !isCurrentMonth && "text-slate-400"
                                 )}>
                                   {format(day, 'd')}
                                 </span>
                                 {dayUnavail && isCurrentMonth && (
                                   <span className="text-[8px] text-slate-400 font-medium">Indisponível</span>
                                 )}
                                 {!dayUnavail && index < 7 && (
                                   <span className="text-[10px] text-slate-400">
                                     {format(day, 'MMM', { locale: ptBR })}
                                   </span>
                                 )}
                               </div>
                               <div className="flex-1 overflow-hidden space-y-0.5">
                                 {dayAppts.slice(0, 3).map((apt) => (
                                   <div 
                                     key={apt.id}
                                     className="text-[10px] px-1 py-0.5 truncate flex items-center gap-1 cursor-pointer hover:bg-slate-100"
                                     onClick={(e) => {
                                       e.stopPropagation();
                                       if (isMobile) { setMobileStatusAppointment(apt); } else { setWeekEditAppointment(apt); }
                                     }}
                                   >
                                     <span className={cn(
                                       "w-2 h-2 rounded-full shrink-0",
                                       "bg-[#4a9f91]",
                                       apt.status === 'cancelled' && "bg-red-500",
                                       apt.status === 'no-show' && "bg-orange-500",
                                       apt.status === 'completed' && "bg-slate-400"
                                     )} />
                                     <span className="truncate text-slate-700">{apt.patientName}</span>
                                     {apt.source === 'online' && (
                                       <Globe className="h-2.5 w-2.5 text-blue-500 shrink-0" />
                                     )}
                                     {apt.attendanceType === 'telemedicina' && (
                                       <Video className="h-2.5 w-2.5 text-[#4a9f91] shrink-0" />
                                     )}
                                   </div>
                                 ))}
                                 {dayAppts.length > 3 && (
                                   <div className="text-[10px] text-slate-500 px-1">
                                     +{dayAppts.length - 3} mais
                                   </div>
                                 )}
                               </div>
                             </div>
                           );
                         })}
                       </div>
                     </div>
                   )}
                 </div>
               )}
           </div>
        </div>
        <NewAppointmentDialog 
          date={quickAddDate || date} 
          defaultTime={quickAddTime}
          onSuccess={() => {}}
          open={newDialogOpen}
          onOpenChange={(open) => {
            setNewDialogOpen(open);
            if (!open) {
              setQuickAddDate(undefined);
              setQuickAddTime(undefined);
            }
          }}
          lockedDoctorName={user?.role === 'doctor' ? loggedDoctorName : undefined}
          moduleWaitlist={moduleWaitlist}
          moduleTelemedicine={moduleTelemedicine}
        />
        <Dialog open={waitlistModalOpen} onOpenChange={setWaitlistModalOpen}>
          <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col p-0 [&>button]:hidden">
            <DialogHeader className="px-6 py-4 border-b shrink-0 space-y-4">
              <DialogTitle className="flex items-center gap-2">
                Lista de Espera
                {activeWaitlist.length > 0 && (
                  <span className="text-sm font-normal text-slate-500">
                    ({activeWaitlist.length})
                  </span>
                )}
              </DialogTitle>
              <div className="flex gap-3 flex-wrap">
                <Select value={waitlistFilterDoctor} onValueChange={setWaitlistFilterDoctor}>
                  <SelectTrigger className="flex-1 min-w-[140px] rounded-full h-9 text-[12px]">
                    <Stethoscope className="h-4 w-4 mr-2 text-slate-400" />
                    <SelectValue placeholder="Especialista" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os Especialistas</SelectItem>
                    {waitlistDoctors.map(doc => (
                      <SelectItem key={doc.id} value={doc.id}>{doc.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={waitlistFilterSpecialty} onValueChange={setWaitlistFilterSpecialty}>
                  <SelectTrigger className="flex-1 min-w-[140px] rounded-full h-9 text-[12px]">
                    <Filter className="h-4 w-4 mr-2 text-slate-400" />
                    <SelectValue placeholder="Especialidade" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas Especialidades</SelectItem>
                    {waitlistSpecialties.map(spec => (
                      <SelectItem key={spec} value={spec}>{spec}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={waitlistFilterDate} onValueChange={setWaitlistFilterDate}>
                  <SelectTrigger className="flex-1 min-w-[140px] rounded-full h-9 text-[12px]">
                    <CalendarIcon className="h-4 w-4 mr-2 text-slate-400" />
                    <SelectValue placeholder="Data" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas as Datas</SelectItem>
                    {waitlistDates.map(dateStr => (
                      <SelectItem key={dateStr} value={dateStr}>
                        {format(new Date(dateStr + 'T12:00:00'), "dd/MM/yyyy", { locale: ptBR })}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto p-6">
              {filteredWaitlist.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                  <Users className="h-12 w-12 mb-4 opacity-50" />
                  <p className="text-lg font-medium">
                    {activeWaitlist.length === 0 
                      ? "Nenhum paciente na lista de espera"
                      : "Nenhum resultado encontrado"
                    }
                  </p>
                  <p className="text-sm">
                    {activeWaitlist.length === 0 
                      ? "Pacientes adicionados quando não há horários disponíveis aparecerão aqui."
                      : "Tente ajustar os filtros para ver mais resultados."
                    }
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500 italic mb-2">Ordenado por ordem de prioridade (primeiro a entrar, primeiro a ser atendido)</p>
                  {filteredWaitlist.map((entry, index) => (
                    <div 
                      key={entry.id} 
                      className="p-4 border border-slate-200 rounded-xl hover:border-amber-200 hover:bg-amber-50/30 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="w-6 h-6 bg-[#4a9f91] text-white rounded-full flex items-center justify-center text-xs font-bold">
                              {index + 1}
                            </span>
                            <span className="font-semibold text-slate-800 truncate">{entry.patientName}</span>
                            {entry.attendanceType === 'telemedicina' && (
                              <span className="inline-flex items-center gap-1 text-xs text-[#4a9f91] bg-[#4a9f91]/10 px-2 py-0.5 rounded-full">
                                <Video className="h-3 w-3" />
                                Telemedicina
                              </span>
                            )}
                          </div>
                          <div className="text-sm text-slate-500 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Stethoscope className="h-3.5 w-3.5" />
                              <span>{entry.doctorName}</span>
                              {entry.specialty && <span className="text-slate-400">• {entry.specialty}</span>}
                              {entry.acceptAnyDoctor && (
                                <span className="text-xs text-[#4a9f91]">Aceita outros</span>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <Phone className="h-3.5 w-3.5" />
                              <span>{entry.contactPhone}</span>
                            </div>
                            {(entry.preferredTimeStart || entry.preferredTimeEnd) && (
                              <div className="flex items-center gap-2">
                                <Clock className="h-3.5 w-3.5" />
                                <span>
                                  Horário: {entry.preferredTimeStart || '08:00'} - {entry.preferredTimeEnd || '18:00'}
                                </span>
                              </div>
                            )}
                            {entry.preferredWeekdays && entry.preferredWeekdays.length > 0 && (
                              <div className="flex items-center gap-2 flex-wrap">
                                <CalendarIcon className="h-3.5 w-3.5" />
                                <span>
                                  Dias: {entry.preferredWeekdays.map(d => {
                                    const dayLabels: Record<string, string> = {
                                      'segunda': 'Seg',
                                      'terca': 'Ter',
                                      'quarta': 'Qua',
                                      'quinta': 'Qui',
                                      'sexta': 'Sex',
                                      'sabado': 'Sáb',
                                      'domingo': 'Dom'
                                    };
                                    return dayLabels[d] || d;
                                  }).join(', ')}
                                </span>
                              </div>
                            )}
                            <div className="text-xs text-slate-400">
                              Adicionado em {format(new Date(entry.createdAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2 shrink-0">
                          {entriesWithAvailability.has(entry.id) && (
                            <div 
                              className="w-9 h-9 text-green-500 rounded-full flex items-center justify-center"
                              title="Horário disponível encontrado"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </div>
                          )}
                          <button
                            onClick={() => checkAvailability(entry)}
                            className="w-9 h-9 hover:bg-green-100 text-slate-400 hover:text-green-600 rounded-full flex items-center justify-center transition-colors"
                            data-testid={`button-check-availability-${entry.id}`}
                            title="Verificar disponibilidade"
                          >
                            <PlayCircle className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => {
                              setDeleteWaitlistConfirmId(entry.id);
                              setDeleteWaitlistConfirmName(entry.patientName);
                            }}
                            className="w-9 h-9 hover:bg-red-100 text-slate-400 hover:text-red-500 rounded-full flex items-center justify-center transition-colors"
                            data-testid={`button-delete-waitlist-${entry.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <DialogFooter className="px-6 py-4 border-t shrink-0">
              <Button variant="outline" onClick={() => setWaitlistModalOpen(false)} className="rounded-full w-full">
                Fechar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Dialog open={!!deleteWaitlistConfirmId} onOpenChange={(open) => !open && setDeleteWaitlistConfirmId(null)}>
          <DialogContent className="max-w-md p-0">
            <DialogHeader className="px-6 py-4 border-b">
              <DialogTitle className="flex items-center gap-2 text-red-600">
                <Trash2 className="h-5 w-5" />
                Confirmar Exclusão
              </DialogTitle>
            </DialogHeader>
            <div className="p-6">
              <p className="text-slate-600">
                Tem certeza que deseja remover <strong>{deleteWaitlistConfirmName}</strong> da lista de espera?
              </p>
              <p className="text-sm text-slate-400 mt-2">
                Esta ação não pode ser desfeita.
              </p>
            </div>
            <DialogFooter className="grid grid-cols-2 gap-3 px-6 py-4 border-t">
              <Button 
                variant="outline" 
                onClick={() => setDeleteWaitlistConfirmId(null)} 
                className="rounded-full"
              >
                Cancelar
              </Button>
              <Button 
                onClick={() => {
                  if (deleteWaitlistConfirmId) {
                    deleteWaitlistMutation.mutate(deleteWaitlistConfirmId);
                    setDeleteWaitlistConfirmId(null);
                  }
                }}
                className="bg-red-500 hover:bg-red-600 text-white rounded-full"
                data-testid="button-confirm-delete-waitlist"
              >
                Excluir
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Dialog open={availabilityModal.open} onOpenChange={(open) => !open && setAvailabilityModal({ open: false, entry: null, availableSlot: null, noAvailability: false })}>
          <DialogContent className="max-w-md p-0">
            <DialogHeader className="px-6 py-4 border-b">
              <DialogTitle className="flex items-center gap-2">
                {availabilityModal.availableSlot ? (
                  <>
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                    Horário Disponível
                  </>
                ) : (
                  'Sem Disponibilidade'
                )}
              </DialogTitle>
            </DialogHeader>
            <div className="p-6">
              {availabilityModal.availableSlot && availabilityModal.entry ? (
                <div className="space-y-4">
                  <p className="text-slate-600">
                    Encontramos um horário disponível para <strong>{availabilityModal.entry.patientName}</strong>:
                  </p>
                  <div className="border border-slate-200 rounded-xl p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center">
                        <CalendarIcon className="h-6 w-6 text-slate-600" />
                      </div>
                      <div>
                        <p className="font-bold text-slate-800 text-lg">
                          {format(new Date(availabilityModal.availableSlot.date + 'T12:00:00'), "dd/MM/yyyy", { locale: ptBR })}
                        </p>
                        <p className="text-slate-700 font-medium">
                          {availabilityModal.availableSlot.time}Hrs
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 pt-3 border-t border-slate-200 text-sm text-slate-700">
                      <p><strong>Médico:</strong> {availabilityModal.availableSlot?.doctorName || availabilityModal.entry.doctorName}</p>
                      {availabilityModal.entry.specialty && (
                        <p><strong>Especialidade:</strong> {availabilityModal.entry.specialty}</p>
                      )}
                      {availabilityModal.entry.acceptAnyDoctor && availabilityModal.availableSlot?.doctorName && availabilityModal.availableSlot.doctorName !== availabilityModal.entry.doctorName && (
                        <p className="text-xs text-slate-500 mt-1">(Aceita outros especialistas)</p>
                      )}
                    </div>
                  </div>
                  <p className="text-sm text-slate-500">
                    {(() => {
                      const notif = waitlistNotificationsData.find(n => n.waitingListId === availabilityModal.entry?.id && n.status === 'contacted');
                      if (notif) {
                        return 'Aguardando confirmação de horário do paciente.';
                      }
                      return 'Deseja agendar este paciente neste horário? Entre em contato com o paciente para confirmar antes de agendar.';
                    })()}
                  </p>
                </div>
              ) : (
                <div className="text-center py-4">
                  <AlertCircle className="h-12 w-12 text-amber-400 mx-auto mb-4" />
                  <p className="text-slate-600">
                    Não encontramos horários disponíveis nos próximos 30 dias dentro da preferência do paciente.
                  </p>
                  <p className="text-sm text-slate-400 mt-2">
                    Tente ampliar a faixa de horário preferido ou verifique a agenda do médico.
                  </p>
                </div>
              )}
            </div>
            <DialogFooter className={cn("gap-3 px-6 py-4 border-t", availabilityModal.availableSlot ? "grid grid-cols-3" : "")}>
              <Button 
                variant="outline" 
                onClick={() => setAvailabilityModal({ open: false, entry: null, availableSlot: null, noAvailability: false })} 
                className={cn("rounded-full", !availabilityModal.availableSlot && "w-full")}
              >
                Fechar
              </Button>
              {availabilityModal.availableSlot && availabilityModal.entry && (
                <>
                  <Button 
                    variant="outline"
                    onClick={() => openWhatsAppWithAvailability(availabilityModal.entry!)}
                    className="rounded-full flex items-center gap-2"
                    data-testid="button-whatsapp-availability"
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                    </svg>
                    WhatsApp
                  </Button>
                  <Button 
                    onClick={() => {
                      if (availabilityModal.entry && availabilityModal.availableSlot) {
                        scheduleFromWaitlistMutation.mutate({
                          waitlistId: availabilityModal.entry.id,
                          date: availabilityModal.availableSlot.date,
                          time: availabilityModal.availableSlot.time,
                          patientName: availabilityModal.entry.patientName,
                          doctorId: availabilityModal.availableSlot.doctorId || availabilityModal.entry.doctorId,
                          doctorName: availabilityModal.availableSlot.doctorName || availabilityModal.entry.doctorName,
                          specialty: availabilityModal.entry.specialty,
                          contactPhone: availabilityModal.entry.contactPhone,
                          attendanceType: availabilityModal.entry.attendanceType || 'presencial',
                        });
                      }
                    }}
                    className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
                    disabled={scheduleFromWaitlistMutation.isPending}
                    data-testid="button-confirm-schedule-waitlist"
                  >
                    {scheduleFromWaitlistMutation.isPending ? 'Agendando...' : 'Agendar'}
                  </Button>
                </>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
        {/* Mobile Stats Modal */}
        <Dialog open={mobileStatsModal.open} onOpenChange={(open) => !open && setMobileStatsModal({ ...mobileStatsModal, open: false })}>
          <DialogContent className="max-w-[90vw] max-h-[70vh] p-0 rounded-2xl flex flex-col [&>button]:hidden">
            <DialogHeader className="px-4 py-3 border-b shrink-0">
              <DialogTitle className="text-sm font-semibold">
                {mobileStatsModal.type === 'today' && `Agendamentos de Hoje (${todayCount})`}
                {mobileStatsModal.type === 'confirmed' && `Confirmados (${confirmedCount})`}
                {mobileStatsModal.type === 'completed' && `Finalizados (${completedCount})`}
                {mobileStatsModal.type === 'cancelled' && `Cancelados (${cancelledCount})`}
              </DialogTitle>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto p-3">
              {(() => {
                const list = mobileStatsModal.type === 'today' 
                  ? filteredTodayAppointments
                  : mobileStatsModal.type === 'confirmed'
                    ? filteredTodayAppointments.filter(a => a.status === 'confirmed' || a.status === 'checkin' || a.status === 'calling')
                    : mobileStatsModal.type === 'completed'
                      ? filteredTodayAppointments.filter(a => a.status === 'completed')
                      : filteredTodayAppointments.filter(a => a.status === 'cancelled' || a.status === 'no-show');
                const sorted = [...list].sort((a, b) => (a.time || '').localeCompare(b.time || ''));
                if (sorted.length === 0) {
                  return (
                    <div className="flex flex-col items-center justify-center py-8 text-slate-400">
                      <CalendarIcon className="h-10 w-10 mb-3 opacity-50" />
                      <p className="text-sm">Nenhum agendamento</p>
                    </div>
                  );
                }
                return (
                  <div className="space-y-2">
                    {sorted.map(apt => {
                      const st = STATUS_CONFIG[apt.status as AppointmentStatus] || STATUS_CONFIG['scheduled'];
                      return (
                        <div
                          key={apt.id}
                          className="p-3 border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50 transition-colors"
                          onClick={() => { setMobileStatsModal({ ...mobileStatsModal, open: false }); setMobileStatusAppointment(apt); }}
                          data-testid={`mobile-stats-apt-${apt.id}`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-sm text-slate-800 truncate">{apt.patientName}</span>
                            <span className={cn("text-xs font-medium", st.color)}>{st.label}</span>
                          </div>
                          <div className="flex items-center gap-2 mt-1 text-xs text-slate-500">
                            <Clock className="h-3 w-3" />
                            <span>{apt.time} - {apt.duration}min</span>
                            <span className="text-slate-300">|</span>
                            <span className="truncate">{apt.doctor}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
            <DialogFooter className="px-4 py-3 border-t shrink-0">
              <Button variant="outline" onClick={() => setMobileStatsModal({ ...mobileStatsModal, open: false })} className="rounded-full w-full">
                Fechar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        {/* Mobile Status Card Dialog */}
        <Dialog open={!!mobileStatusAppointment} onOpenChange={(open) => !open && setMobileStatusAppointment(null)}>
          <DialogContent className="max-w-[90vw] p-0 rounded-2xl [&>button]:hidden">
            <DialogTitle className="sr-only">Detalhes do Agendamento</DialogTitle>
            {mobileStatusAppointment && (() => {
              const apt = mobileStatusAppointment;
              const status = STATUS_CONFIG[apt.status as AppointmentStatus] || STATUS_CONFIG['scheduled'];
              const typeLabels: Record<string, string> = {
                consultation: 'Consulta', exam: 'Exame', 'follow-up': 'Retorno', emergency: 'Urgência'
              };
              return (
                <>
                  <div className="p-4 space-y-3">
                    <div className="font-semibold text-base text-slate-800">{apt.patientName}</div>
                    <div className="text-sm space-y-2 text-slate-600">
                      <div className="flex items-center gap-2"><Clock className="h-4 w-4" /><span>{apt.time} - {apt.duration}min</span></div>
                      <div className="flex items-center gap-2"><Stethoscope className="h-4 w-4" /><span>{apt.doctor}</span></div>
                      {apt.specialty && <div className="flex items-center gap-2"><span className="text-slate-400">Especialidade:</span><span>{apt.specialty}</span></div>}
                      <div className="flex items-center gap-2"><span className="text-slate-400">Tipo:</span><span>{typeLabels[apt.type] || apt.type}</span></div>
                      <div className="flex items-center gap-2"><span className="text-slate-400">Status:</span><span className={cn(status.color)}>{status.label}</span></div>
                      {apt.patientPhone && <div className="flex items-center gap-2"><Phone className="h-4 w-4" /><span>{apt.patientPhone}</span></div>}
                      {apt.attendanceType === 'telemedicina' && <div className="flex items-center gap-2"><Video className="h-4 w-4 text-[#4a9f91]" /><span className="text-[#4a9f91]">Telemedicina</span></div>}
                    </div>
                  </div>
                  <div className="flex gap-3 px-4 pb-4 justify-center">
                    {(apt.status === 'scheduled' || apt.status === 'confirmed') && (
                      <>
                        {apt.status === 'scheduled' && (
                          <button
                            className="w-10 h-10 rounded-full bg-purple-600 text-white flex items-center justify-center"
                            onClick={() => { setMobileStatusAppointment(null); setStatusConfirmAppointment(apt); setStatusConfirmTarget('confirmed'); setConfirmationChannel(apt.confirmationChannel || null); setStatusConfirmModalOpen(true); }}
                            data-testid={`btn-mobile-status-confirm-${apt.id}`}
                          >
                            <Check className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          className="w-10 h-10 rounded-full bg-[#4a9f91] text-white flex items-center justify-center"
                          onClick={() => { setMobileStatusAppointment(null); setStatusConfirmAppointment(apt); setStatusConfirmTarget('checkin'); setStatusConfirmModalOpen(true); }}
                          data-testid={`btn-mobile-status-checkin-${apt.id}`}
                        >
                          <UserCheck className="h-4 w-4" />
                        </button>
                        <button
                          className="w-10 h-10 rounded-full bg-red-500 text-white flex items-center justify-center"
                          onClick={() => { setMobileStatusAppointment(null); setCancelModalAppointment(apt); setCancelReason(''); setCancelModalOpen(true); }}
                          data-testid={`btn-mobile-status-cancel-${apt.id}`}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                  <div className="border-t px-4 py-3 flex gap-2">
                    <Button
                      variant="outline"
                      className="flex-1 rounded-full"
                      onClick={() => setMobileStatusAppointment(null)}
                    >
                      Fechar
                    </Button>
                    <Button
                      className="flex-1 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
                      onClick={() => { const a = mobileStatusAppointment; setMobileStatusAppointment(null); setWeekEditAppointment(a); }}
                      data-testid={`btn-mobile-status-edit-${apt.id}`}
                    >
                      <Edit className="h-4 w-4 mr-2" /> Editar
                    </Button>
                  </div>
                </>
              );
            })()}
          </DialogContent>
        </Dialog>
        <Dialog open={!!weekEditAppointment && !!weekEditData} onOpenChange={(open) => { if (!open) { setWeekEditAppointment(null); setWeekCreditPopupOpen(false); } }}>
          <DialogContent className="sm:max-w-[500px] max-h-[85vh] flex flex-col p-0">
            <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
              <DialogTitle className="flex items-center gap-2">
                Editar Agendamento
                {weekEditAppointment?.source === 'online' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700 border border-blue-200">
                    <Globe className="w-3 h-3" />
                    ONLINE
                  </span>
                )}
                {weekEditAppointment?.attendanceType === 'telemedicina' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#4a9f91]/10 text-[#4a9f91] border border-[#4a9f91]/20">
                    <Video className="w-3 h-3" />
                    TELEMEDICINA
                  </span>
                )}
              </DialogTitle>
            </DialogHeader>
            {weekEditAppointment && weekEditData && (
              <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
                <div className="space-y-2 opacity-60">
                  <Label className="text-slate-400">Nome do Paciente</Label>
                  <Input
                    value={weekEditData.patientName}
                    readOnly
                    className="bg-slate-100 cursor-not-allowed rounded-full text-slate-500 border-slate-200"
                  />
                </div>
                {weekEditCreditBalance > 0 && weekEditAppointment.clientId && weekEditData.paymentStatus !== 'paid' && (
                  <div className="p-3 rounded-xl bg-[#4a9f91]/5 border border-[#4a9f91]/20" data-testid="week-edit-credit-info">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Wallet className="h-4 w-4 text-[#4a9f91]" />
                        <span className="text-sm font-medium text-[#4a9f91]">Créditos Disponíveis</span>
                      </div>
                      <span className="text-sm font-bold text-[#4a9f91]" data-testid="text-week-edit-credit-balance">
                        R$ {weekEditCreditBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                    <p className="text-xs text-[#4a9f91]/70 mt-1 ml-6">
                      Este paciente possui créditos de agendamento anterior
                    </p>
                  </div>
                )}
                {!rescheduleMode ? (
                  <div className="space-y-2">
                    <div className={cn("grid grid-cols-2 gap-4", (weekEditData.date !== weekEditAppointment?.date || weekEditData.time !== weekEditAppointment?.time) ? "" : "opacity-60")}>
                      <div className="space-y-2">
                        <Label className="text-slate-400">Data</Label>
                        <Input
                          value={weekEditData.date.split('-').reverse().join('/')}
                          readOnly
                          className={cn("bg-slate-100 cursor-not-allowed rounded-full border-slate-200", (weekEditData.date !== weekEditAppointment?.date) ? "text-[#4a9f91] font-medium border-[#4a9f91]/30" : "text-slate-500")}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-slate-400">Horário</Label>
                        <Input
                          value={`${weekEditData.time}Hrs`}
                          readOnly
                          className={cn("bg-slate-100 cursor-not-allowed rounded-full border-slate-200", (weekEditData.time !== weekEditAppointment?.time) ? "text-[#4a9f91] font-medium border-[#4a9f91]/30" : "text-slate-500")}
                        />
                      </div>
                    </div>
                    {(weekEditData.date !== weekEditAppointment?.date || weekEditData.time !== weekEditAppointment?.time) && (
                      <div className="flex items-center gap-2 text-xs text-[#4a9f91] font-medium">
                        <Check className="h-3.5 w-3.5" />
                        Reagendado de {weekEditAppointment?.time}Hrs ({weekEditAppointment?.date.split('-').reverse().join('/')})
                      </div>
                    )}
                    {weekEditData.status !== 'completed' && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setRescheduleMode(true);
                          setRescheduleSelectedTime('');
                          const todayStr = format(getBrazilTime(), 'yyyy-MM-dd');
                          const startDate = weekEditData.date < todayStr ? todayStr : weekEditData.date;
                          const validDate = findClosestWorkDay(weekEditData.doctor, startDate);
                          setRescheduleDate(validDate);
                          fetchRescheduleSlots(weekEditData.doctor, validDate, weekEditData.duration);
                        }}
                        className="w-full rounded-full text-[#4a9f91] border-[#4a9f91] hover:bg-[#4a9f91]/10"
                        data-testid="btn-change-datetime"
                      >
                        <CalendarDays className="h-4 w-4 mr-2" />
                        Alterar Data/Horário
                      </Button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3 p-3 rounded-xl border-2 border-[#4a9f91]/30 bg-[#4a9f91]/5">
                    {weekEditCreditBalance > 0 && weekEditData?.paymentStatus === 'pending' && weekEditAppointment?.clientId && (
                      <div className="flex items-center gap-2 p-2 rounded-lg bg-[#4a9f91]/10 border border-[#4a9f91]/20">
                        <Wallet className="h-4 w-4 text-[#4a9f91] shrink-0" />
                        <span className="text-xs text-[#4a9f91] font-medium">
                          Paciente possui R$ {weekEditCreditBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} em crédito disponível
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between">
                      <Label className="flex items-center gap-2 text-[#4a9f91] font-medium">
                        <CalendarDays className="h-4 w-4" />
                        Reagendar — {rescheduleDate ? format(new Date(rescheduleDate + 'T12:00:00'), 'EEEE', { locale: ptBR }) : ''}
                      </Label>
                      <button
                        type="button"
                        onClick={() => {
                          setRescheduleMode(false);
                          setRescheduleDate('');
                          setRescheduleSlots([]);
                          setRescheduleSelectedTime('');
                        }}
                        className="text-xs text-slate-400 hover:text-slate-600"
                      >
                        Cancelar
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => {
                          const todayStr = format(getBrazilTime(), 'yyyy-MM-dd');
                          const newDate = findNextWorkDay(weekEditData.doctor, rescheduleDate, -1);
                          if (newDate < todayStr) return;
                          setRescheduleDate(newDate);
                          setRescheduleSelectedTime('');
                          fetchRescheduleSlots(weekEditData.doctor, newDate, weekEditData.duration);
                        }}
                        disabled={(() => {
                          const todayStr = format(getBrazilTime(), 'yyyy-MM-dd');
                          const prevDate = findNextWorkDay(weekEditData.doctor, rescheduleDate, -1);
                          return prevDate < todayStr;
                        })()}
                        className="rounded-full h-9 w-9 shrink-0"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <div className="flex-1">
                        <Popover open={rescheduleCalendarOpen} onOpenChange={setRescheduleCalendarOpen}>
                          <PopoverTrigger asChild>
                            <button
                              type="button"
                              className="w-full p-2 rounded-xl border border-slate-200 bg-white text-center text-sm font-medium cursor-pointer hover:border-[#4a9f91] transition-colors focus:outline-none focus:ring-1 focus:ring-[#4a9f91] focus:border-[#4a9f91]"
                              data-testid="input-reschedule-date"
                            >
                              {rescheduleDate ? format(new Date(rescheduleDate + 'T12:00:00'), 'dd/MM/yyyy', { locale: ptBR }) : 'Selecionar data'}
                            </button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="center">
                            <CalendarComponent
                              locale={ptBR}
                              mode="single"
                              selected={rescheduleDate ? new Date(rescheduleDate + 'T12:00:00') : undefined}
                              onSelect={(selectedDay) => {
                                if (!selectedDay) return;
                                const newDate = format(selectedDay, 'yyyy-MM-dd');
                                const todayStr = format(getBrazilTime(), 'yyyy-MM-dd');
                                if (newDate < todayStr) return;
                                const validDate = findClosestWorkDay(weekEditData.doctor, newDate);
                                if (validDate < todayStr) return;
                                if (validDate === rescheduleDate) return;
                                setRescheduleDate(validDate);
                                setRescheduleSelectedTime('');
                                fetchRescheduleSlots(weekEditData.doctor, validDate, weekEditData.duration);
                                setRescheduleCalendarOpen(false);
                                if (validDate !== newDate) {
                                  toast({ title: "Data ajustada", description: "A data foi ajustada para o dia de atendimento mais próximo do médico." });
                                }
                              }}
                              disabled={(day) => day < new Date(format(getBrazilTime(), 'yyyy-MM-dd') + 'T00:00:00')}
                              defaultMonth={rescheduleDate ? new Date(rescheduleDate + 'T12:00:00') : getBrazilTime()}
                            />
                          </PopoverContent>
                        </Popover>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => {
                          const newDate = findNextWorkDay(weekEditData.doctor, rescheduleDate, 1);
                          setRescheduleDate(newDate);
                          setRescheduleSelectedTime('');
                          fetchRescheduleSlots(weekEditData.doctor, newDate, weekEditData.duration);
                        }}
                        className="rounded-full h-9 w-9 shrink-0"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                    {isLoadingRescheduleSlots ? (
                      <div className="flex items-center justify-center py-4">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#4a9f91]"></div>
                      </div>
                    ) : (() => {
                      const brazilNow = getBrazilTime();
                      const currentTime = format(brazilNow, 'HH:mm');
                      const todayStr = format(brazilNow, 'yyyy-MM-dd');
                      const isToday = rescheduleDate === todayStr;
                      const available = rescheduleSlots.filter(s => {
                        if (!s.available) return false;
                        if (isToday && s.time <= currentTime) return false;
                        return true;
                      });
                      return available.length === 0 ? (
                        <div className="text-center py-3">
                          <p className="text-sm text-slate-500">Nenhum horário disponível nesta data</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-4 gap-1.5 max-h-[150px] overflow-y-auto">
                          {available.map((slot) => (
                            <button
                              key={slot.time}
                              type="button"
                              onClick={() => setRescheduleSelectedTime(slot.time)}
                              className={cn(
                                "p-1.5 rounded-lg border text-xs font-medium transition-all",
                                rescheduleSelectedTime === slot.time
                                  ? "border-[#4a9f91] bg-[#4a9f91] text-white"
                                  : "border-slate-200 hover:border-[#4a9f91] hover:bg-[#4a9f91]/5 text-slate-700"
                              )}
                              data-testid={`reschedule-slot-${slot.time}`}
                            >
                              {slot.time}
                            </button>
                          ))}
                        </div>
                      );
                    })()}
                    {rescheduleSelectedTime && (
                      <Button
                        type="button"
                        onClick={() => {
                          setWeekEditData({
                            ...weekEditData,
                            date: rescheduleDate,
                            time: rescheduleSelectedTime,
                          });
                          setRescheduleMode(false);
                        }}
                        className="w-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
                        data-testid="btn-confirm-reschedule"
                      >
                        <Check className="h-4 w-4 mr-2" />
                        Confirmar {rescheduleSelectedTime}Hrs - {format(new Date(rescheduleDate + 'T12:00:00'), 'dd/MM', { locale: ptBR })}
                      </Button>
                    )}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-4 opacity-60">
                  <div className="space-y-2">
                    <Label className="text-slate-400">Especialista</Label>
                    <Input
                      value={weekEditData.doctor}
                      readOnly
                      className="bg-slate-100 cursor-not-allowed rounded-full text-slate-500 border-slate-200"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-slate-400">Especialidade</Label>
                    <Input
                      value={weekEditData.specialty || ''}
                      readOnly
                      className="bg-slate-100 cursor-not-allowed rounded-full text-slate-500 border-slate-200"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 opacity-60">
                  <div className="space-y-2">
                    <Label className="text-slate-400">Tipo de Convênio</Label>
                    <Input
                      value={weekEditData.paymentType === 'courtesy' ? 'Cortesia' : weekEditData.paymentType === 'particular' ? 'Particular' : 'Convênio'}
                      readOnly
                      className="bg-slate-100 cursor-not-allowed rounded-full text-slate-500 border-slate-200"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-slate-400">Tipo de Atendimento</Label>
                    <Input
                      value={
                        weekEditData.type === 'consultation' ? 'Consulta' :
                        weekEditData.type === 'exam' ? 'Exame' :
                        weekEditData.type === 'follow-up' ? 'Retorno' : 'Emergência'
                      }
                      readOnly
                      className="bg-slate-100 cursor-not-allowed rounded-full text-slate-500 border-slate-200"
                    />
                  </div>
                </div>
                <div className={cn("space-y-2", weekEditData.status === 'completed' && "opacity-60")}>
                  <Label className={cn("flex items-center gap-2", weekEditData.status === 'completed' && "text-slate-400")}>
                    <CalendarIcon className="h-4 w-4" />
                    Status do Agendamento
                  </Label>
                  {weekEditData.status === 'completed' ? (
                    <Input
                      value={STATUS_CONFIG[weekEditData.status]?.label || ''}
                      readOnly
                      className="bg-slate-100 cursor-not-allowed rounded-full text-slate-500 border-slate-200"
                    />
                  ) : (
                    <Select value={weekEditData.status} onValueChange={(value: AppointmentStatus) => setWeekEditData({ ...weekEditData, status: value })}>
                      <SelectTrigger className="rounded-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(STATUS_CONFIG).map(([key, config]) => (
                          <SelectItem key={key} value={key}>{config.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
                <div className={cn("space-y-2", weekEditData.paymentStatus === 'paid' && "opacity-60")}>
                  <Label className={cn("flex items-center gap-2", weekEditData.paymentStatus === 'paid' && "text-slate-400")}>
                    <Wallet className="h-4 w-4" />
                    Status de Pagamento
                  </Label>
                  {weekEditData.paymentStatus === 'paid' ? (
                    <Input
                      value={PAYMENT_STATUS_CONFIG[weekEditData.paymentStatus]?.label || ''}
                      readOnly
                      className="bg-slate-100 cursor-not-allowed rounded-full text-slate-500 border-slate-200"
                    />
                  ) : (
                    <Select 
                      value={weekEditData.paymentStatus} 
                      onValueChange={(value: PaymentStatusType) => {
                        if (value === 'paid' && weekEditData.paymentStatus !== 'paid') {
                          setWeekTempPaymentMethod(weekEditData.paymentMethod || 'dinheiro');
                          const doctor = teamMembers.find(m => m.name === weekEditData.doctor);
                          let defaultPrice = (weekEditData.paymentType === 'courtesy') ? '0' : (weekEditData.paymentAmount || doctor?.consultationPrice || '');
                          if (!weekEditData.paymentAmount && defaultPrice && weekEditData.paymentType === 'convenio' && weekEditAppointment?.convenioId) {
                            const convenio = convenios.find(c => String(c.id) === String(weekEditAppointment.convenioId));
                            if (convenio?.discountPercentage) {
                              defaultPrice = String((parseFloat(String(defaultPrice)) * (1 - parseFloat(String(convenio.discountPercentage)) / 100)).toFixed(2));
                            }
                          }
                          setWeekTempPaymentAmount(String(defaultPrice));
                          setWeekPaymentChoiceModalOpen(true);
                        } else if (value === 'pending') {
                          setWeekEditData({ ...weekEditData, paymentStatus: value, paymentMethod: undefined, paymentAmount: undefined });
                        }
                      }}
                    >
                      <SelectTrigger className="rounded-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">Pendente</SelectItem>
                        <SelectItem value="paid">Pago</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                </div>
                {weekEditData.paymentType === 'courtesy' && (
                  <div className="flex items-center gap-1.5 mt-2 text-[11px] text-slate-400">
                    <CheckCircle2 className="h-3 w-3" />
                    <span className="font-medium">Cortesia</span>
                    <span className="text-slate-300">|</span>
                    <span className="font-semibold">R$ 0,00</span>
                  </div>
                )}
                {weekEditData.paymentStatus === 'paid' && weekEditData.paymentMethod && weekEditData.paymentAmount && weekEditData.paymentType !== 'courtesy' && (
                  <div className="mt-2 space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] text-green-600">
                      <CheckCircle2 className="h-3 w-3" />
                      <span className="font-medium">Pago</span>
                      <span className="text-green-400">|</span>
                      <span>{PAYMENT_METHOD_CONFIG[weekEditData.paymentMethod]?.label}</span>
                      <span className="text-green-400">|</span>
                      <span className="font-semibold">R$ {parseFloat(weekEditData.paymentAmount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                    </div>
                    {weekEditData.paymentType === 'convenio' && weekEditAppointment?.convenioId && (() => {
                      const convenio = convenios.find(c => String(c.id) === String(weekEditAppointment.convenioId));
                      const discountPct = convenio?.discountPercentage ? parseFloat(String(convenio.discountPercentage)) : 0;
                      if (discountPct > 0) {
                        const patientPct = Math.round((100 - discountPct) * 100) / 100;
                        return (
                          <div className="flex items-center gap-1.5 text-[11px] text-purple-500 ml-4" data-testid="week-convenio-breakdown">
                            <span>{discountPct}% convênio</span>
                            <span className="text-purple-300">|</span>
                            <span className="font-medium">{patientPct}% paciente</span>
                          </div>
                        );
                      }
                      return null;
                    })()}
                  </div>
                )}
                {weekEditAppointment?.attendanceType === 'telemedicina' && weekEditAppointment?.telemedicineRoomId && (
                  <div className="p-4 bg-gradient-to-r from-[#4a9f91]/10 to-[#5cc4b3]/10 rounded-xl">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Video className="w-4 h-4 text-[#4a9f91]" />
                        <span className="text-sm font-medium text-slate-700">Link da Videochamada</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className={cn(
                          "w-2 h-2 rounded-full",
                          patientOnlineRooms.has(weekEditAppointment.telemedicineRoomId) 
                            ? "bg-green-500 animate-pulse" 
                            : "bg-slate-300"
                        )} />
                        <span className={cn(
                          "text-xs font-medium",
                          patientOnlineRooms.has(weekEditAppointment.telemedicineRoomId) 
                            ? "text-green-600" 
                            : "text-slate-400"
                        )}>
                          {patientOnlineRooms.has(weekEditAppointment.telemedicineRoomId) ? "Paciente Online" : "Aguardando paciente"}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="flex-1 rounded-full text-[#4a9f91] border-[#4a9f91] hover:bg-[#4a9f91]/10"
                        onClick={async () => {
                          try {
                            const url = await getVideoUrl(weekEditAppointment.telemedicineRoomId!);
                            navigator.clipboard.writeText(url);
                            toast({ title: "Link copiado!", description: "O link foi copiado para a área de transferência" });
                          } catch { toast({ title: "Erro", description: "Não foi possível gerar o link seguro", variant: "destructive" }); }
                        }}
                        data-testid="btn-copy-edit-telemedicine-link"
                      >
                        <Copy className="w-4 h-4 mr-1" />
                        Copiar
                      </Button>
                      {weekEditAppointment.patientPhone && (
                        <Button
                          type="button"
                          size="sm"
                          className="flex-1 rounded-full bg-[#4a9f91] hover:bg-green-600 text-white"
                          onClick={async () => {
                            try {
                              const phone = weekEditAppointment.patientPhone?.replace(/\D/g, '');
                              const videoUrl = await getVideoUrl(weekEditAppointment.telemedicineRoomId!);
                              const dateFormatted = format(new Date(weekEditAppointment.date + 'T12:00:00'), "dd/MM/yyyy", { locale: ptBR });
                              const message = encodeURIComponent(
                                `Olá ${weekEditAppointment.patientName}! 👋\n\n` +
                                `Sua consulta por telemedicina está agendada para:\n` +
                                `📅 ${dateFormatted} às ${weekEditAppointment.time}\n` +
                                `👨‍⚕️ ${weekEditAppointment.doctor}\n\n` +
                                `📹 Link da videochamada:\n` +
                                `${videoUrl}\n\n` +
                                `Acesse o link no horário agendado para iniciar a consulta.`
                              );
                              window.open(`https://wa.me/55${phone}?text=${message}`, '_blank');
                            } catch { toast({ title: "Erro", description: "Não foi possível gerar o link seguro", variant: "destructive" }); }
                          }}
                          data-testid="btn-whatsapp-edit-telemedicine"
                        >
                          <MessageCircle className="w-4 h-4 mr-1" />
                          WhatsApp
                        </Button>
                      )}
                    </div>
                  </div>
                )}
                <div className={cn("space-y-2", weekEditData.paymentStatus === 'paid' && weekEditData.status !== 'cancelled' && "opacity-60")}>
                  <Label className={weekEditData.paymentStatus === 'paid' && weekEditData.status !== 'cancelled' ? "text-slate-400" : ""}>Observações</Label>
                  <Textarea
                    value={weekEditData.notes}
                    onChange={(e) => setWeekEditData({ ...weekEditData, notes: e.target.value })}
                    placeholder="Observações sobre o agendamento..."
                    className={cn("min-h-[80px] rounded-xl", weekEditData.paymentStatus === 'paid' && weekEditData.status !== 'cancelled' && "bg-slate-100 cursor-not-allowed text-slate-500 border-slate-200")}
                    readOnly={weekEditData.paymentStatus === 'paid' && weekEditData.status !== 'cancelled'}
                  />
                </div>
              </div>
            )}
            {weekEditData?.status === 'completed' ? (
              <DialogFooter className="px-6 py-4 border-t shrink-0">
                <Button 
                  variant="outline" 
                  onClick={() => setWeekEditAppointment(null)} 
                  className="rounded-full w-full"
                >
                  Fechar
                </Button>
              </DialogFooter>
            ) : (
              <DialogFooter className="grid grid-cols-2 gap-3 px-6 py-4 border-t shrink-0">
                <Button 
                  variant="outline" 
                  onClick={() => setWeekEditAppointment(null)} 
                  className="rounded-full"
                >
                  Cancelar
                </Button>
                <Button 
                  onClick={() => {
                    if (weekEditAppointment && weekEditData) {
                      const updatePayload: Partial<Appointment> = {
                        status: weekEditData.status,
                        paymentStatus: weekEditData.paymentStatus,
                        paymentMethod: weekEditData.paymentMethod,
                        paymentAmount: weekEditData.paymentAmount,
                        notes: weekEditData.notes,
                        date: weekEditData.date,
                        time: weekEditData.time,
                      };
                      const dateChanged = weekEditData.date !== weekEditAppointment.date || weekEditData.time !== weekEditAppointment.time;
                      if (dateChanged && weekEditData.paymentStatus === 'pending' && weekEditCreditBalance > 0 && weekEditAppointment.clientId) {
                        setWeekCreditPopupOpen(true);
                        return;
                      }
                      handleUpdateAppointment(weekEditAppointment.id, updatePayload);
                      setWeekEditAppointment(null);
                    }
                  }}
                  className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
                >
                  Salvar
                </Button>
              </DialogFooter>
            )}
          </DialogContent>
        </Dialog>
        <Dialog open={weekCreditPopupOpen} onOpenChange={setWeekCreditPopupOpen}>
          <DialogContent className="sm:max-w-[420px] p-0" data-testid="week-credit-popup-dialog">
            <DialogHeader className="shrink-0 px-6 pt-6 pb-4 border-b">
              <DialogTitle className="flex items-center gap-2">
                <Wallet className="h-5 w-5 text-[#4a9f91]" />
                Aplicar Crédito do Paciente
              </DialogTitle>
              <DialogDescription className="sr-only">
                Escolha se deseja aplicar os créditos do paciente nesta consulta
              </DialogDescription>
            </DialogHeader>
            <div className="p-6 space-y-4">
              <div className="text-center">
                <div className="w-16 h-16 rounded-full bg-[#4a9f91]/10 flex items-center justify-center mx-auto mb-3">
                  <Wallet className="h-8 w-8 text-[#4a9f91]" />
                </div>
                <p className="text-sm text-slate-600">
                  <strong>{weekEditAppointment?.patientName}</strong> possui crédito disponível na clínica.
                </p>
                <p className="text-2xl font-bold text-[#4a9f91] mt-2" data-testid="text-week-credit-popup-balance">
                  R$ {weekEditCreditBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              </div>
              {(() => {
                const doctor = teamMembers.find(m => m.name === weekEditData?.doctor);
                let appointmentPrice = parseFloat(String(doctor?.consultationPrice || '0'));
                if (weekEditData?.paymentType === 'convenio' && weekEditAppointment?.convenioId) {
                  const convenio = convenios.find(c => String(c.id) === String(weekEditAppointment.convenioId));
                  if (convenio?.discountPercentage) {
                    appointmentPrice = appointmentPrice * (1 - parseFloat(String(convenio.discountPercentage)) / 100);
                  }
                }
                if (appointmentPrice <= 0) return null;
                const coversFullAmount = weekEditCreditBalance >= appointmentPrice;
                const remainingAmount = Math.max(0, appointmentPrice - weekEditCreditBalance);
                return (
                  <div className="bg-slate-50 rounded-xl p-3 space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Valor da consulta:</span>
                      <span className="font-medium text-slate-700">R$ {appointmentPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-[#4a9f91]">Crédito disponível:</span>
                      <span className="font-medium text-[#4a9f91]">R$ {weekEditCreditBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                    </div>
                    {coversFullAmount ? (
                      <div className="border-t border-slate-200 pt-2 mt-2">
                        <div className="flex items-center gap-2 text-[#4a9f91]">
                          <CheckCircle2 className="h-4 w-4" />
                          <span className="text-sm font-bold">Crédito cobre 100% da consulta</span>
                        </div>
                      </div>
                    ) : (
                      <div className="border-t border-slate-200 pt-2 mt-2 space-y-1">
                        <div className="flex justify-between text-sm">
                          <span className="text-[#4a9f91] font-medium">Crédito abate:</span>
                          <span className="font-bold text-[#4a9f91]">R$ {weekEditCreditBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-600 font-medium">Restante a pagar:</span>
                          <span className="font-bold text-slate-700">R$ {remainingAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
              <p className="text-xs text-slate-400 text-center">
                Deseja aplicar o crédito para abater o valor desta consulta?
              </p>
            </div>
            <DialogFooter className="flex gap-3 md:flex-row shrink-0 px-6 py-4 border-t">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setWeekCreditPopupOpen(false);
                  if (weekEditAppointment && weekEditData) {
                    const payload = {
                      status: weekEditData.status,
                      paymentStatus: weekEditData.paymentStatus,
                      paymentMethod: weekEditData.paymentMethod,
                      paymentAmount: weekEditData.paymentAmount,
                      notes: weekEditData.notes,
                      date: weekEditData.date,
                      time: weekEditData.time,
                    };
                    handleUpdateAppointment(weekEditAppointment.id, payload);
                    setWeekEditAppointment(null);
                  }
                }}
                className="flex-1 rounded-full border-slate-300 text-slate-600 hover:bg-slate-50"
                data-testid="btn-week-credit-skip"
              >
                Não Aplicar
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setWeekCreditPopupOpen(false);
                  if (weekEditAppointment && weekEditData) {
                    const payload: any = {
                      status: weekEditData.status,
                      paymentStatus: weekEditData.paymentStatus,
                      paymentMethod: weekEditData.paymentMethod,
                      paymentAmount: weekEditData.paymentAmount,
                      notes: weekEditData.notes,
                      date: weekEditData.date,
                      time: weekEditData.time,
                    };
                    const doctor = teamMembers.find(m => m.name === weekEditData.doctor);
                    let appointmentPrice = parseFloat(String(doctor?.consultationPrice || '0'));
                    if (weekEditData.paymentType === 'convenio' && weekEditAppointment.convenioId) {
                      const convenio = convenios.find(c => String(c.id) === String(weekEditAppointment.convenioId));
                      if (convenio?.discountPercentage) {
                        appointmentPrice = appointmentPrice * (1 - parseFloat(String(convenio.discountPercentage)) / 100);
                      }
                    }
                    const creditToApply = Math.min(weekEditCreditBalance, appointmentPrice);
                    if (creditToApply > 0) {
                      if (creditToApply >= appointmentPrice) {
                        payload.paymentStatus = 'paid';
                        payload.paymentMethod = 'credito_paciente';
                        payload.paymentAmount = String(appointmentPrice.toFixed(2));
                        payload.notes = (payload.notes || '') + `\n[Crédito] Consulta coberta integralmente por crédito do paciente (R$ ${appointmentPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`;
                        toast({ title: "Crédito aplicado", description: `R$ ${appointmentPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} em crédito cobriu 100% da consulta.` });
                      } else {
                        payload.paymentAmount = String(creditToApply.toFixed(2));
                        const remaining = appointmentPrice - creditToApply;
                        payload.notes = (payload.notes || '') + `\n[Crédito] Aplicado R$ ${creditToApply.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} de crédito. Restante: R$ ${remaining.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;
                        toast({ title: "Crédito parcial aplicado", description: `R$ ${creditToApply.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} abatido. Falta R$ ${remaining.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.` });
                      }
                    }
                    handleUpdateAppointment(weekEditAppointment.id, payload);
                    setWeekEditAppointment(null);
                  }
                }}
                className="flex-1 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
                data-testid="btn-week-credit-apply"
              >
                Aplicar Crédito
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Dialog open={weekPaymentChoiceModalOpen} onOpenChange={setWeekPaymentChoiceModalOpen}>
          <DialogContent className="sm:max-w-[380px] p-0">
            <DialogHeader className="px-6 pt-6 pb-4 border-b">
              <DialogTitle className="flex items-center gap-2">
                <Wallet className="h-5 w-5 text-[#4a9f91]" />
                Como deseja receber?
              </DialogTitle>
            </DialogHeader>
            <div className="p-6 space-y-3">
              <button
                type="button"
                onClick={() => {
                  setWeekPaymentChoiceModalOpen(false);
                  setWeekPaymentModalOpen(true);
                }}
                className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-slate-200 hover:border-[#4a9f91] hover:bg-[#4a9f91]/5 transition-all group"
                data-testid="btn-week-register-payment"
              >
                <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                  <Wallet className="h-6 w-6 text-green-600" />
                </div>
                <div className="text-left">
                  <p className="font-semibold text-slate-800 group-hover:text-[#4a9f91]">Registrar Pagamento</p>
                  <p className="text-xs text-slate-500">Dinheiro, cartão, PIX (presencial)</p>
                </div>
              </button>
              <button
                type="button"
                disabled={weekIsProcessingOnlinePayment}
                onClick={async () => {
                  if (!weekEditAppointment) return;
                  setWeekIsProcessingOnlinePayment(true);
                  try {
                    const res = await fetch(`/api/appointments/${weekEditAppointment.id}/checkout`, { method: 'POST' });
                    if (!res.ok) {
                      const err = await res.json();
                      throw new Error(err.error || 'Erro ao criar pagamento');
                    }
                    const data = await res.json();
                    if (data.url) {
                      window.open(data.url, '_blank');
                      setWeekPaymentChoiceModalOpen(false);
                      toast({ title: "Link de pagamento aberto", description: "A página de pagamento foi aberta em nova aba" });
                    }
                  } catch (err: any) {
                    toast({ title: "Erro", description: err.message, variant: "destructive" });
                  } finally {
                    setWeekIsProcessingOnlinePayment(false);
                  }
                }}
                className="w-full flex items-center gap-4 p-4 rounded-xl border-2 border-slate-200 hover:border-[#4a9f91] hover:bg-[#4a9f91]/5 transition-all group disabled:opacity-50"
                data-testid="btn-week-online-payment"
              >
                <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                  <CreditCard className="h-6 w-6 text-blue-600" />
                </div>
                <div className="text-left">
                  <p className="font-semibold text-slate-800 group-hover:text-[#4a9f91]">
                    {weekIsProcessingOnlinePayment ? 'Processando...' : 'Pagamento Online'}
                  </p>
                  <p className="text-xs text-slate-500">Link de pagamento via Stripe (PIX ou cartão)</p>
                </div>
              </button>
            </div>
          </DialogContent>
        </Dialog>
        <Dialog open={weekPaymentModalOpen} onOpenChange={(open) => { setWeekPaymentModalOpen(open); if (!open) setCheckinAfterPayment(false); }}>
          <DialogContent className="sm:max-w-[400px] p-0">
            <DialogHeader className="px-6 pt-6 pb-4 border-b">
              <DialogTitle className="flex items-center gap-2">
                <Wallet className="h-5 w-5 text-green-600" />
                Registrar Pagamento
              </DialogTitle>
            </DialogHeader>
            <div className="p-6 space-y-4">
              {weekEditData?.paymentType === 'convenio' && weekEditAppointment?.convenioId && (() => {
                const doctorMember = teamMembers.find(m => m.name === weekEditData.doctor);
                const basePriceVal = doctorMember?.consultationPrice || '';
                const convenio = convenios.find(c => String(c.id) === String(weekEditAppointment.convenioId));
                const discountPct = convenio?.discountPercentage ? parseFloat(String(convenio.discountPercentage)) : 0;
                if (basePriceVal && discountPct > 0) {
                  const basePriceNum = parseFloat(String(basePriceVal));
                  const discountAmount = basePriceNum * (discountPct / 100);
                  const finalPrice = basePriceNum - discountAmount;
                  return (
                    <div className="bg-purple-50 border border-purple-200 rounded-xl p-3 space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="text-slate-600">Valor base:</span>
                        <span className="font-medium">R$ {basePriceNum.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between text-sm text-purple-600">
                        <span>Desconto {convenio?.name || 'Convênio'} ({discountPct}%):</span>
                        <span>-R$ {discountAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between text-sm font-bold border-t border-purple-200 pt-1">
                        <span>Valor final:</span>
                        <span>R$ {finalPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                      </div>
                    </div>
                  );
                }
                return null;
              })()}
              <div className="space-y-2">
                <Label>Forma de Pagamento</Label>
                <Select value={weekTempPaymentMethod} onValueChange={(v: PaymentMethodType) => setWeekTempPaymentMethod(v)}>
                  <SelectTrigger className="rounded-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="dinheiro">Dinheiro</SelectItem>
                    <SelectItem value="debito">Cartão de Débito</SelectItem>
                    <SelectItem value="credito">Cartão de Crédito</SelectItem>
                    <SelectItem value="pix">Pix</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Valor (R$)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  value={weekTempPaymentAmount}
                  readOnly
                  className="rounded-full bg-slate-50"
                />
              </div>
              {weekTempPaymentMethod === 'dinheiro' && (
                <div className="space-y-2">
                  <Label>Valor Recebido (R$)</Label>
                  <Input
                    type="text"
                    inputMode="numeric"
                    value={weekTempReceivedAmount}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, '');
                      if (!digits) { setWeekTempReceivedAmount(''); return; }
                      const num = parseInt(digits, 10) / 100;
                      const formatted = num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                      setWeekTempReceivedAmount(formatted);
                    }}
                    placeholder="R$ 0,00"
                    className="rounded-full"
                  />
                  {weekTempReceivedAmount && weekTempPaymentAmount && parseFloat(parseCurrencyToNumber(weekTempReceivedAmount)) > parseFloat(parseCurrencyToNumber(weekTempPaymentAmount)) && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mt-2">
                      <div className="flex items-center gap-2 text-amber-700">
                        <Wallet className="h-4 w-4" />
                        <span className="text-sm font-medium">
                          Troco: R$ {(parseFloat(parseCurrencyToNumber(weekTempReceivedAmount)) - parseFloat(parseCurrencyToNumber(weekTempPaymentAmount))).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
            <DialogFooter className="grid grid-cols-2 gap-3 px-6 py-4 border-t">
              <Button variant="outline" onClick={() => { setWeekPaymentModalOpen(false); setCheckinAfterPayment(false); }} className="rounded-full">
                Cancelar
              </Button>
              <Button 
                onClick={() => {
                  if (weekEditAppointment && weekEditData) {
                    const updatePayload: Record<string, any> = {
                      paymentStatus: 'paid',
                      paymentMethod: weekTempPaymentMethod,
                      paymentAmount: weekTempPaymentAmount,
                    };
                    if (checkinAfterPayment) {
                      updatePayload.status = 'checkin';
                    }
                    const updatedData = { 
                      ...weekEditData, 
                      paymentStatus: 'paid' as const,
                      paymentMethod: weekTempPaymentMethod,
                      paymentAmount: weekTempPaymentAmount,
                      ...(checkinAfterPayment ? { status: 'checkin' as const } : {}),
                    };
                    setWeekEditData(updatedData);
                    updateMutation.mutate({
                      id: weekEditAppointment.id,
                      data: updatePayload,
                    });
                  }
                  setWeekPaymentModalOpen(false);
                  setCheckinAfterPayment(false);
                }}
                className="bg-green-600 hover:bg-green-700 text-white rounded-full"
                disabled={!weekTempPaymentAmount || parseFloat(weekTempPaymentAmount) <= 0}
              >
                Confirmar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Dialog open={statusConfirmModalOpen} onOpenChange={(open) => { if (!open) { setStatusConfirmModalOpen(false); setStatusConfirmAppointment(null); setConvenioVerified(false); setConfirmationChannel(null); } }}>
          <DialogContent className={cn("p-0", statusConfirmTarget === 'checkin' ? "sm:max-w-[450px]" : "sm:max-w-[400px]")}>
            <DialogHeader className="px-6 pt-6 pb-4 border-b">
              <DialogTitle className="flex items-center gap-2">
                {statusConfirmTarget === 'confirmed' ? (
                  <><CheckCircle2 className="h-5 w-5 text-purple-600" /> Confirmar Agendamento</>
                ) : (
                  <><UserCheck className="h-5 w-5 text-[#4a9f91]" /> Registrar Check-in</>
                )}
              </DialogTitle>
              <DialogDescription className="sr-only">
                {statusConfirmTarget === 'confirmed' ? 'Confirmar agendamento do paciente' : 'Registrar check-in do paciente'}
              </DialogDescription>
            </DialogHeader>
            <div className="p-6 space-y-4">
              {statusConfirmAppointment && (
                <>
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <p className="font-semibold text-slate-800 text-base flex items-center gap-2">
                        <User className="h-4 w-4 text-slate-400" />
                        {statusConfirmAppointment.patientName}
                      </p>
                      {statusConfirmAppointment.specialty && (
                        <p className="text-sm text-[#4a9f91] font-medium flex items-center gap-2">
                          <Stethoscope className="h-3.5 w-3.5" />
                          {statusConfirmAppointment.specialty}
                        </p>
                      )}
                      <p className="text-sm text-slate-500 flex items-center gap-2">
                        <UserCheck className="h-3.5 w-3.5 text-slate-400" />
                        {statusConfirmAppointment.doctor}
                      </p>
                    </div>
                    <div className="shrink-0 w-20 rounded-xl overflow-hidden shadow-sm border border-slate-200">
                      <div className={cn(
                        "text-white text-[10px] font-bold text-center py-1 uppercase tracking-wider",
                        statusConfirmTarget === 'confirmed' ? "bg-purple-600" : "bg-[#4a9f91]"
                      )}>
                        {(() => {
                          const [y, m, d] = statusConfirmAppointment.date.split('-');
                          const dateObj = new Date(Number(y), Number(m) - 1, Number(d));
                          return format(dateObj, "dd MMM", { locale: ptBR });
                        })()}
                      </div>
                      <div className="bg-white flex flex-col items-center justify-center py-2">
                        <span className="text-xl font-bold text-slate-800">{statusConfirmAppointment.time}</span>
                      </div>
                    </div>
                  </div>
                  {statusConfirmTarget === 'checkin' && (
                    <>
                      <div className="border-t border-slate-200" />
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium text-slate-600 flex items-center gap-2">
                            <Wallet className="h-4 w-4 text-slate-400" />
                            Status de Pagamento
                          </span>
                          <span className={cn(
                            "text-sm font-semibold",
                            statusConfirmAppointment.paymentStatus === 'paid' ? "text-green-600" : statusConfirmAppointment.paymentStatus === 'refunded' ? "text-amber-600" : "text-red-500"
                          )}>
                            {PAYMENT_STATUS_CONFIG[statusConfirmAppointment.paymentStatus as PaymentStatusType]?.label || 'Pendente'}
                          </span>
                        </div>
                        {statusConfirmAppointment.paymentType === 'convenio' && (
                          <>
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-medium text-slate-600 flex items-center gap-2">
                                <CreditCard className="h-4 w-4 text-purple-500" />
                                Convênio
                              </span>
                              <span className="text-sm font-semibold text-purple-600">
                                {(() => {
                                  const conv = convenios.find(c => String(c.id) === String(statusConfirmAppointment.convenioId));
                                  return conv?.name || 'Convênio';
                                })()}
                              </span>
                            </div>
                            {(() => {
                              const conv = convenios.find(c => String(c.id) === String(statusConfirmAppointment.convenioId));
                              const discountPct = conv?.discountPercentage ? parseFloat(String(conv.discountPercentage)) : 0;
                              if (discountPct > 0) {
                                const patientPct = Math.round((100 - discountPct) * 100) / 100;
                                return (
                                  <div className="flex items-center gap-1.5 text-[11px] text-purple-500 ml-6" data-testid="status-confirm-convenio-breakdown">
                                    <span>{discountPct}% convênio</span>
                                    <span className="text-purple-300">|</span>
                                    <span className="font-medium">{patientPct}% paciente</span>
                                  </div>
                                );
                              }
                              return null;
                            })()}
                            <label className="flex items-center gap-3 cursor-pointer mt-1">
                              <div
                                onClick={() => setConvenioVerified(!convenioVerified)}
                                className={cn(
                                  "shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors",
                                  convenioVerified ? "bg-[#4a9f91] border-[#4a9f91]" : "border-slate-300"
                                )}
                                data-testid="checkbox-convenio-verified"
                              >
                                {convenioVerified && <Check className="h-3 w-3 text-white" />}
                              </div>
                              <span className="text-sm text-slate-600 leading-snug">
                                Confirmo que verifiquei a carteirinha do conveniado
                              </span>
                            </label>
                          </>
                        )}
                        {statusConfirmAppointment.paymentStatus !== 'paid' && (
                          <>
                            <div className="border-t border-slate-200" />
                            <div className="space-y-2">
                              <Label className="text-sm font-medium text-slate-600">Registrar Pagamento</Label>
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const appt = statusConfirmAppointment;
                                    setStatusConfirmModalOpen(false);
                                    setStatusConfirmAppointment(null);
                                    setWeekEditAppointment(appt);
                                    setWeekEditData({
                                      patientName: appt.patientName,
                                      patientPhone: appt.patientPhone || '',
                                      date: appt.date,
                                      time: appt.time,
                                      duration: appt.duration,
                                      type: appt.type as AppointmentType,
                                      status: appt.status as AppointmentStatus,
                                      doctor: appt.doctor,
                                      specialty: appt.specialty || '',
                                      paymentType: (appt.paymentType as PaymentType) || 'particular',
                                      paymentStatus: (appt.paymentStatus as PaymentStatusType) || 'pending',
                                      paymentMethod: appt.paymentMethod as PaymentMethodType | undefined,
                                      paymentAmount: appt.paymentAmount || undefined,
                                      notes: appt.notes || '',
                                      attendanceType: (appt.attendanceType as 'presencial' | 'telemedicina') || 'presencial',
                                    });
                                    const doctorMember = teamMembers.find(m => m.name === appt.doctor);
                                    const basePrice = doctorMember?.consultationPrice || '';
                                    let finalPrice = basePrice;
                                    if (appt.paymentType === 'convenio' && appt.convenioId) {
                                      const conv = convenios.find(c => String(c.id) === String(appt.convenioId));
                                      const discountPct = conv?.discountPercentage ? parseFloat(String(conv.discountPercentage)) : 0;
                                      if (basePrice && discountPct > 0) {
                                        const basePriceNum = parseFloat(String(basePrice));
                                        finalPrice = String(basePriceNum - (basePriceNum * discountPct / 100));
                                      }
                                    }
                                    setWeekTempPaymentMethod('dinheiro');
                                    setWeekTempPaymentAmount(String(finalPrice));
                                    setWeekTempReceivedAmount('');
                                    setCheckinAfterPayment(true);
                                    setWeekPaymentModalOpen(true);
                                  }}
                                  className="flex items-center gap-3 p-3 rounded-xl border-2 border-slate-200 hover:border-[#4a9f91] hover:bg-[#4a9f91]/5 transition-all"
                                  data-testid="btn-checkin-register-payment"
                                >
                                  <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0">
                                    <Wallet className="h-4 w-4 text-[#4a9f91]" />
                                  </div>
                                  <div className="text-left">
                                    <p className="text-sm font-semibold text-slate-800">Registrar</p>
                                    <p className="text-[10px] text-slate-500">Presencial</p>
                                  </div>
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (!statusConfirmAppointment) return;
                                    try {
                                      const res = await fetch(`/api/appointments/${statusConfirmAppointment.id}/checkout`, { method: 'POST' });
                                      if (!res.ok) {
                                        const err = await res.json();
                                        throw new Error(err.error || 'Erro ao criar pagamento');
                                      }
                                      const data = await res.json();
                                      if (data.url) {
                                        window.open(data.url, '_blank');
                                        toast({ title: "Link de pagamento aberto", description: "A página de pagamento foi aberta em nova aba" });
                                      }
                                    } catch (err: any) {
                                      toast({ title: "Erro", description: err.message, variant: "destructive" });
                                    }
                                  }}
                                  className="flex items-center gap-3 p-3 rounded-xl border-2 border-slate-200 hover:border-[#4a9f91] hover:bg-[#4a9f91]/5 transition-all"
                                  data-testid="btn-checkin-online-payment"
                                >
                                  <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0">
                                    <CreditCard className="h-4 w-4 text-[#4a9f91]" />
                                  </div>
                                  <div className="text-left">
                                    <p className="text-sm font-semibold text-slate-800">Online</p>
                                    <p className="text-[10px] text-slate-500">PIX ou Cartão</p>
                                  </div>
                                </button>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    </>
                  )}
                  {statusConfirmTarget === 'confirmed' && (
                    <>
                      <div className="border-t border-slate-200" />
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-slate-600">Canal de Confirmação</Label>
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            { value: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
                            { value: 'presencial', label: 'Presencial', icon: User },
                            { value: 'ligacao', label: 'Ligação', icon: Phone },
                          ].map(({ value, label, icon: Icon }) => (
                            <button
                              key={value}
                              type="button"
                              onClick={() => setConfirmationChannel(value)}
                              className={cn(
                                "flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all text-center",
                                confirmationChannel === value
                                  ? "border-[#4a9f91] bg-[#4a9f91]/5"
                                  : "border-slate-200 hover:border-slate-300"
                              )}
                              data-testid={`btn-channel-${value}`}
                            >
                              <Icon className={cn("h-5 w-5", confirmationChannel === value ? "text-[#4a9f91]" : "text-slate-400")} />
                              <span className={cn("text-xs font-medium", confirmationChannel === value ? "text-[#4a9f91]" : "text-slate-600")}>{label}</span>
                            </button>
                          ))}
                        </div>
                        {statusConfirmAppointment?.confirmationChannel === 'whatsapp' && (
                          <p className="text-xs text-green-600 flex items-center gap-1 mt-1">
                            <MessageCircle className="h-3 w-3" />
                            Confirmado automaticamente via WhatsApp
                          </p>
                        )}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
            <DialogFooter className="flex gap-3 md:flex-row px-6 py-4 border-t">
              <Button variant="outline" onClick={() => { setStatusConfirmModalOpen(false); setStatusConfirmAppointment(null); setConvenioVerified(false); setConfirmationChannel(null); }} className="flex-1 rounded-full">
                Voltar
              </Button>
              <Button
                onClick={() => {
                  if (statusConfirmAppointment) {
                    const updateData: Record<string, any> = { status: statusConfirmTarget };
                    if (statusConfirmTarget === 'confirmed' && confirmationChannel) {
                      updateData.confirmationChannel = confirmationChannel;
                    }
                    handleUpdateAppointment(statusConfirmAppointment.id, updateData);
                    setStatusConfirmModalOpen(false);
                    setStatusConfirmAppointment(null);
                    setConvenioVerified(false);
                    setConfirmationChannel(null);
                  }
                }}
                disabled={
                  (statusConfirmTarget === 'checkin' && statusConfirmAppointment?.paymentType === 'convenio' && !convenioVerified) ||
                  (statusConfirmTarget === 'confirmed' && !confirmationChannel)
                }
                className={cn("flex-1 rounded-full text-white", statusConfirmTarget === 'confirmed' ? "bg-purple-600 hover:bg-purple-700" : "bg-[#4a9f91] hover:bg-[#5cc4b3]")}
                data-testid="btn-confirm-status-change"
              >
                {statusConfirmTarget === 'confirmed' ? 'Confirmar' : 'Registrar Check-in'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Dialog open={cancelModalOpen} onOpenChange={(open) => { if (!open) { setCancelModalOpen(false); setCancelModalAppointment(null); setCancelReason(''); } }}>
          <DialogContent className="sm:max-w-[420px] p-0">
            <DialogHeader className="px-6 pt-6 pb-4 border-b">
              <DialogTitle className="flex items-center gap-2 text-red-600">
                <XCircle className="h-5 w-5" />
                Cancelar Agendamento
              </DialogTitle>
              <DialogDescription className="sr-only">
                Cancelar agendamento do paciente
              </DialogDescription>
            </DialogHeader>
            <div className="p-6 space-y-4">
              {cancelModalAppointment && (
                <div className="flex items-center justify-between gap-4">
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <p className="font-semibold text-slate-800 text-base flex items-center gap-2"><User className="h-4 w-4 text-slate-400" />{cancelModalAppointment.patientName}</p>
                    {cancelModalAppointment.specialty && (
                      <p className="text-sm text-[#4a9f91] font-medium flex items-center gap-2"><Stethoscope className="h-3.5 w-3.5" />{cancelModalAppointment.specialty}</p>
                    )}
                    <p className="text-sm text-slate-500 flex items-center gap-2"><UserCheck className="h-3.5 w-3.5 text-slate-400" />{cancelModalAppointment.doctor}</p>
                  </div>
                  <div className="shrink-0 w-20 rounded-xl overflow-hidden shadow-sm border border-slate-200">
                    <div className="bg-red-500 text-white text-[10px] font-bold text-center py-1 uppercase tracking-wider">
                      {(() => {
                        const [y, m, d] = cancelModalAppointment.date.split('-');
                        const dateObj = new Date(Number(y), Number(m) - 1, Number(d));
                        return format(dateObj, "dd MMM", { locale: ptBR });
                      })()}
                    </div>
                    <div className="bg-white flex flex-col items-center justify-center py-2">
                      <span className="text-xl font-bold text-slate-800">{cancelModalAppointment.time}</span>
                    </div>
                  </div>
                </div>
              )}
              <div className="border-t border-slate-200" />
              {cancelModalAppointment?.paymentStatus === 'paid' && cancelModalAppointment?.clientId && (() => {
                const cashAmount = parseFloat(String(cancelModalAppointment.paymentAmount || '0'));
                const creditMatch = (cancelModalAppointment.notes || '').match(/\[Crédito\] Aplicado R\$ ([\d.,]+)/);
                const creditUsed = creditMatch ? parseFloat(creditMatch[1].replace('.', '').replace(',', '.')) : 0;
                const totalCreditOnCancel = cashAmount + creditUsed;
                return (
                <div className="rounded-xl border border-[#4a9f91]/20 bg-[#4a9f91]/5 overflow-hidden" data-testid="cancel-credit-info">
                  <div className="flex items-center gap-2 px-3 py-2 bg-[#4a9f91]/10">
                    <Wallet className="h-4 w-4 text-[#4a9f91]" />
                    <span className="text-sm font-medium text-[#4a9f91]">Crédito preservado ao cancelar</span>
                  </div>
                  <div className="px-3 py-2.5 space-y-2">
                    {creditUsed > 0 && (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-slate-500">Crédito utilizado:</span>
                          <span className="text-xs font-medium text-[#4a9f91]">R$ {creditUsed.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-slate-500">Valor pago ({PAYMENT_METHOD_CONFIG[cancelModalAppointment.paymentMethod as PaymentMethodType]?.label || 'outro'}):</span>
                          <span className="text-xs font-medium text-[#4a9f91]">R$ {cashAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                        </div>
                        <div className="flex items-center justify-between pt-1.5 border-t border-[#4a9f91]/15">
                          <span className="text-xs font-medium text-[#4a9f91]">Total a creditar:</span>
                          <span className="text-sm font-bold text-[#4a9f91]">R$ {totalCreditOnCancel.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                        </div>
                      </>
                    )}
                    {creditUsed === 0 && (
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-500">Valor pago:</span>
                        <span className="text-sm font-semibold text-[#4a9f91]">R$ {cashAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                      </div>
                    )}
                    {cancelModalAppointment.paymentType === 'convenio' && cancelModalAppointment.convenioId && (() => {
                      const convenio = convenios.find(c => String(c.id) === String(cancelModalAppointment.convenioId));
                      const discountPct = convenio?.discountPercentage ? parseFloat(String(convenio.discountPercentage)) : 0;
                      if (discountPct > 0) {
                        const patientPct = Math.round((100 - discountPct) * 100) / 100;
                        return (
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-purple-500">{convenio?.name} ({discountPct}% convênio)</span>
                            <span className="text-purple-600 font-medium">{patientPct}% paciente</span>
                          </div>
                        );
                      }
                      return null;
                    })()}
                    {cancelModalCreditBalance > 0 && (
                      <div className="flex items-center justify-between pt-2 border-t border-[#4a9f91]/15">
                        <span className="text-xs text-[#4a9f91]">Saldo atual:</span>
                        <span className="text-sm font-bold text-[#4a9f91]">R$ {cancelModalCreditBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                      </div>
                    )}
                  </div>
                </div>
                );
              })()}
            </div>
            <DialogFooter className="flex gap-3 md:flex-row px-6 py-4 border-t">
              <Button variant="outline" onClick={() => { setCancelModalOpen(false); setCancelModalAppointment(null); setCancelReason(''); }} className="flex-1 rounded-full">
                Voltar
              </Button>
              <Button
                onClick={() => {
                  if (cancelModalAppointment) {
                    setCancelModalOpen(false);
                    setCancelOptionsModalOpen(true);
                  }
                }}
                className="flex-1 rounded-full bg-red-500 hover:bg-red-600 text-white"
                data-testid="btn-confirm-cancel"
              >
                Continuar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Dialog open={cancelOptionsModalOpen} onOpenChange={(open) => { if (!open) { setCancelOptionsModalOpen(false); setCancelModalAppointment(null); setCancelReason(''); } }}>
          <DialogContent className="sm:max-w-[420px] p-0">
            <DialogHeader className="px-6 pt-6 pb-4 border-b">
              <DialogTitle className="flex items-center gap-2 text-slate-800">
                <AlertCircle className="h-5 w-5 text-slate-500" />
                O que deseja fazer?
              </DialogTitle>
              <DialogDescription className="sr-only">Escolha entre reagendar ou cancelar</DialogDescription>
            </DialogHeader>
            <div className="p-6 space-y-3">
              {cancelModalAppointment && (
                <div className="flex items-center gap-3 pb-3 border-b border-slate-200">
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm text-slate-800">{cancelModalAppointment.patientName}</p>
                    <p className="text-xs text-slate-500">{cancelModalAppointment.doctor} • {cancelModalAppointment.time} • {(() => { const [y,m,d] = cancelModalAppointment.date.split('-'); return format(new Date(Number(y), Number(m)-1, Number(d)), "dd/MM/yyyy"); })()}</p>
                  </div>
                </div>
              )}
              <button
                onClick={() => {
                  setCancelOptionsModalOpen(false);
                  if (cancelModalAppointment) {
                    setWeekEditAppointment(cancelModalAppointment);
                  }
                  setCancelModalAppointment(null);
                  setCancelReason('');
                }}
                className="w-full flex items-center gap-4 p-4 rounded-xl border border-slate-200 hover:border-[#4a9f91] hover:bg-[#4a9f91]/5 transition-all text-left group"
                data-testid="btn-reschedule"
              >
                <div className="h-10 w-10 rounded-full bg-[#4a9f91]/10 flex items-center justify-center shrink-0">
                  <CalendarDays className="h-5 w-5 text-[#4a9f91]" />
                </div>
                <div>
                  <p className="font-medium text-sm text-slate-800 group-hover:text-[#4a9f91]">Reagendar</p>
                  <p className="text-xs text-slate-500">Alterar data/horário do agendamento</p>
                </div>
              </button>
              <div className="space-y-2 pt-2 border-t border-slate-200">
                <Label className="text-slate-600">Motivo do Cancelamento <span className="text-red-500">*</span></Label>
                <Textarea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Informe o motivo do cancelamento..."
                  className="min-h-[80px] rounded-xl"
                  data-testid="input-cancel-reason"
                />
              </div>
              <button
                onClick={() => {
                  if (!cancelReason.trim()) return;
                  if (cancelModalAppointment?.paymentStatus === 'paid' && cancelModalAppointment?.clientId) {
                    setCancelOptionsModalOpen(false);
                    setCancelRefundModalOpen(true);
                  } else if (cancelModalAppointment) {
                    const existingNotes = cancelModalAppointment.notes || '';
                    const updatedNotes = existingNotes ? `${existingNotes}\n[Cancelamento] ${cancelReason.trim()}` : `[Cancelamento] ${cancelReason.trim()}`;
                    handleUpdateAppointment(cancelModalAppointment.id, { status: 'cancelled', notes: updatedNotes });
                    setCancelOptionsModalOpen(false);
                    setCancelModalAppointment(null);
                    setCancelReason('');
                  }
                }}
                disabled={!cancelReason.trim()}
                className={cn(
                  "w-full flex items-center gap-4 p-4 rounded-xl border transition-all text-left group",
                  cancelReason.trim()
                    ? "border-red-200 hover:border-red-400 hover:bg-red-50"
                    : "border-slate-200 opacity-50 cursor-not-allowed"
                )}
                data-testid="btn-cancel-definitive"
              >
                <div className="h-10 w-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
                  <XCircle className="h-5 w-5 text-red-500" />
                </div>
                <div>
                  <p className="font-medium text-sm text-red-600">Cancelar Agendamento</p>
                  <p className="text-xs text-slate-500">Preencha o motivo acima para cancelar</p>
                </div>
              </button>
            </div>
            <DialogFooter className="flex gap-3 md:flex-row px-6 py-4 border-t">
              <Button variant="outline" onClick={() => { setCancelOptionsModalOpen(false); setCancelModalOpen(true); }} className="flex-1 rounded-full" data-testid="btn-cancel-options-back">
                Voltar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Dialog open={cancelRefundModalOpen} onOpenChange={(open) => { if (!open) { setCancelRefundModalOpen(false); setCancelModalAppointment(null); setCancelReason(''); } }}>
          <DialogContent className="sm:max-w-[420px] p-0">
            <DialogHeader className="px-6 pt-6 pb-4 border-b">
              <DialogTitle className="flex items-center gap-2 text-[#4a9f91]">
                <Wallet className="h-5 w-5" />
                Pagamento Registrado
              </DialogTitle>
              <DialogDescription className="sr-only">Escolha o que fazer com o pagamento</DialogDescription>
            </DialogHeader>
            {cancelModalAppointment && (
              <div className="p-6 space-y-4">
                <div className="rounded-xl bg-slate-50 p-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500">Paciente:</span>
                    <span className="text-sm font-medium text-slate-800">{cancelModalAppointment.patientName}</span>
                  </div>
                  {(() => {
                    const refundCashAmount = parseFloat(String(cancelModalAppointment.paymentAmount || '0'));
                    const refundCreditMatch = (cancelModalAppointment.notes || '').match(/\[Crédito\] Aplicado R\$ ([\d.,]+)/);
                    const refundCreditUsed = refundCreditMatch ? parseFloat(refundCreditMatch[1].replace('.', '').replace(',', '.')) : 0;
                    const refundTotalAmount = refundCashAmount + refundCreditUsed;
                    if (refundCreditUsed > 0) {
                      return (
                        <>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-slate-500">Crédito utilizado:</span>
                            <span className="text-xs font-medium text-[#4a9f91]">R$ {refundCreditUsed.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-slate-500">Valor pago ({PAYMENT_METHOD_CONFIG[cancelModalAppointment.paymentMethod as PaymentMethodType]?.label || 'outro'}):</span>
                            <span className="text-xs font-medium text-[#4a9f91]">R$ {refundCashAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                          </div>
                          <div className="flex items-center justify-between pt-1 border-t border-slate-200">
                            <span className="text-xs font-medium text-slate-700">Total da consulta:</span>
                            <span className="text-sm font-bold text-[#4a9f91]">R$ {refundTotalAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                          </div>
                        </>
                      );
                    }
                    return (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-slate-500">Valor pago:</span>
                          <span className="text-sm font-bold text-[#4a9f91]">R$ {refundCashAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                        </div>
                        {cancelModalAppointment.paymentMethod && (
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-slate-500">Método:</span>
                            <span className="text-xs text-slate-700">{PAYMENT_METHOD_CONFIG[cancelModalAppointment.paymentMethod as PaymentMethodType]?.label || cancelModalAppointment.paymentMethod}</span>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
                <div className="space-y-3">
                  {(() => {
                    const apt: any = cancelModalAppointment;
                    const hasStripePI = !!apt?.stripePaymentIntentId;
                    return (
                      <button
                        onClick={async () => {
                          if (!cancelModalAppointment) return;
                          const apt: any = cancelModalAppointment;
                          const existingNotes = cancelModalAppointment.notes || '';
                          try {
                            if (apt.stripePaymentIntentId) {
                              const resp = await fetch('/api/stripe/refund', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  appointmentId: cancelModalAppointment.id,
                                  reason: cancelReason.trim(),
                                }),
                              });
                              const data = await resp.json();
                              if (!resp.ok) {
                                toast({
                                  title: 'Erro no estorno Stripe',
                                  description: data.error || 'Não foi possível estornar via Stripe.',
                                  variant: 'destructive',
                                });
                                return;
                              }
                              const updatedNotes = existingNotes
                                ? `${existingNotes}\n[Cancelamento] ${cancelReason.trim()}\n[Estorno Stripe] R$ ${Number(data.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} devolvido ao cartão/PIX (refund ${data.refundId})`
                                : `[Cancelamento] ${cancelReason.trim()}\n[Estorno Stripe] R$ ${Number(data.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} devolvido ao cartão/PIX (refund ${data.refundId})`;
                              handleUpdateAppointment(cancelModalAppointment.id, { notes: updatedNotes });
                              toast({
                                title: 'Estorno solicitado',
                                description: `R$ ${Number(data.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} sendo devolvido. O paciente recebe em até 10 dias úteis.`,
                              });
                            } else {
                              const updatedNotes = existingNotes
                                ? `${existingNotes}\n[Cancelamento] ${cancelReason.trim()}\n[Estorno] Valor estornado ao paciente`
                                : `[Cancelamento] ${cancelReason.trim()}\n[Estorno] Valor estornado ao paciente`;
                              handleUpdateAppointment(cancelModalAppointment.id, {
                                status: 'cancelled',
                                notes: updatedNotes,
                                paymentStatus: 'refunded' as PaymentStatusType,
                              });
                            }
                            setCancelRefundModalOpen(false);
                            setCancelModalAppointment(null);
                            setCancelReason('');
                          } catch (error) {
                            console.error('Error processing cancellation with refund:', error);
                            toast({ title: 'Erro', description: 'Não foi possível processar o estorno. Tente novamente.', variant: 'destructive' });
                          }
                        }}
                        className="w-full flex items-center gap-4 p-4 rounded-xl border border-slate-200 hover:border-[#4a9f91] hover:bg-[#4a9f91]/5 transition-all text-left group"
                        data-testid="btn-refund-value"
                      >
                        <div className="h-10 w-10 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
                          <RotateCcw className="h-5 w-5 text-amber-600" />
                        </div>
                        <div className="flex-1">
                          <p className="font-medium text-sm text-slate-800 group-hover:text-[#4a9f91]">
                            {hasStripePI ? 'Estornar via Stripe' : 'Estornar Valor'}
                          </p>
                          <p className="text-xs text-slate-500">
                            {hasStripePI
                              ? 'Devolve ao cartão/PIX do paciente (até 10 dias)'
                              : 'Devolver o valor ao paciente'}
                          </p>
                        </div>
                      </button>
                    );
                  })()}
                  <button
                    onClick={() => {
                      if (!cancelModalAppointment) return;
                      const existingNotes = cancelModalAppointment.notes || '';
                      const updatedNotes = existingNotes 
                        ? `${existingNotes}\n[Cancelamento] ${cancelReason.trim()}\n[Crédito] Valor mantido como crédito do paciente` 
                        : `[Cancelamento] ${cancelReason.trim()}\n[Crédito] Valor mantido como crédito do paciente`;
                      handleUpdateAppointment(cancelModalAppointment.id, { status: 'cancelled', notes: updatedNotes });
                      setCancelRefundModalOpen(false);
                      setCancelModalAppointment(null);
                      setCancelReason('');
                    }}
                    className="w-full flex items-center gap-4 p-4 rounded-xl border border-[#4a9f91]/30 hover:border-[#4a9f91] hover:bg-[#4a9f91]/5 transition-all text-left group"
                    data-testid="btn-generate-credit"
                  >
                    <div className="h-10 w-10 rounded-full bg-[#4a9f91]/10 flex items-center justify-center shrink-0">
                      <Wallet className="h-5 w-5 text-[#4a9f91]" />
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-sm text-[#4a9f91]">Gerar Crédito</p>
                      <p className="text-xs text-slate-500">Manter como crédito para consultas futuras</p>
                    </div>
                  </button>
                </div>
              </div>
            )}
            <DialogFooter className="flex gap-3 md:flex-row px-6 py-4 border-t">
              <Button variant="outline" onClick={() => { setCancelRefundModalOpen(false); setCancelOptionsModalOpen(true); }} className="flex-1 rounded-full" data-testid="btn-refund-back">
                Voltar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Dialog open={!!cancelledDetailAppointment} onOpenChange={(open) => { if (!open) setCancelledDetailAppointment(null); }}>
          <DialogContent className="sm:max-w-[420px] p-0 flex flex-col max-h-[85vh]">
            <DialogHeader className="shrink-0 px-6 py-4 border-b">
              <DialogTitle className="flex items-center gap-2">
                {cancelledDetailAppointment?.status === 'no-show' ? (
                  <>
                    <AlertCircle className="h-5 w-5 text-orange-500" />
                    <span className="text-orange-600">Não Compareceu</span>
                  </>
                ) : (
                  <>
                    <XCircle className="h-5 w-5 text-red-500" />
                    <span className="text-red-600">Cancelado</span>
                  </>
                )}
              </DialogTitle>
              <DialogDescription className="sr-only">
                Detalhes do agendamento cancelado
              </DialogDescription>
            </DialogHeader>
            {cancelledDetailAppointment && (
              <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <p className="font-semibold text-slate-800 text-base flex items-center gap-2">
                      <User className="h-4 w-4 text-slate-400" />
                      {cancelledDetailAppointment.patientName}
                    </p>
                    {cancelledDetailAppointment.specialty && (
                      <p className="text-sm text-[#4a9f91] font-medium flex items-center gap-2">
                        <Stethoscope className="h-3.5 w-3.5" />
                        {cancelledDetailAppointment.specialty}
                      </p>
                    )}
                    <p className="text-sm text-slate-500 flex items-center gap-2">
                      <UserCheck className="h-3.5 w-3.5 text-slate-400" />
                      {cancelledDetailAppointment.doctor}
                    </p>
                  </div>
                  <div className="shrink-0 w-20 rounded-xl overflow-hidden shadow-sm border border-slate-200">
                    <div className={cn(
                      "text-white text-[10px] font-bold text-center py-1 uppercase tracking-wider",
                      cancelledDetailAppointment.status === 'no-show' ? "bg-orange-500" : "bg-red-500"
                    )}>
                      {(() => {
                        const [y, m, d] = cancelledDetailAppointment.date.split('-');
                        const dateObj = new Date(Number(y), Number(m) - 1, Number(d));
                        return format(dateObj, "dd MMM", { locale: ptBR });
                      })()}
                    </div>
                    <div className="bg-white flex flex-col items-center justify-center py-2">
                      <span className="text-xl font-bold text-slate-800">{cancelledDetailAppointment.time}</span>
                    </div>
                  </div>
                </div>
                <div className="border-t border-slate-200" />
                <div className="space-y-2">
                  <Label className="text-slate-600 font-medium">Motivo</Label>
                  {(() => {
                    const notes = cancelledDetailAppointment.notes || '';
                    const cancelMatch = notes.match(/\[Cancelamento\]\s*(.*)/);
                    const reason = cancelMatch ? cancelMatch[1] : null;
                    return reason ? (
                      <p className="text-sm text-slate-700 bg-slate-50 rounded-xl p-3">{reason}</p>
                    ) : (
                      <p className="text-sm text-slate-400 italic">Nenhum motivo registrado</p>
                    );
                  })()}
                </div>
                {cancelledDetailAppointment.paymentStatus === 'refunded' && (
                  <div className="p-3 rounded-xl border border-amber-200 bg-amber-50" data-testid="cancelled-detail-refund-info">
                    <div className="flex items-center gap-2 mb-1.5">
                      <RotateCcw className="h-4 w-4 text-amber-600" />
                      <span className="text-sm font-medium text-amber-700">Valor Estornado</span>
                    </div>
                    <div className="ml-6 space-y-1">
                      {(() => {
                        const refCashAmount = parseFloat(String(cancelledDetailAppointment.paymentAmount || '0'));
                        const refCreditMatch = (cancelledDetailAppointment.notes || '').match(/\[Crédito\] Aplicado R\$ ([\d.,]+)/);
                        const refCreditUsed = refCreditMatch ? parseFloat(refCreditMatch[1].replace('.', '').replace(',', '.')) : 0;
                        if (refCreditUsed > 0) {
                          return (
                            <div className="space-y-0.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-amber-500">Crédito restaurado ao paciente:</span>
                                <span className="text-amber-600 font-medium">R$ {refCreditUsed.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                              </div>
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-amber-500">Valor estornado ({PAYMENT_METHOD_CONFIG[cancelledDetailAppointment.paymentMethod as PaymentMethodType]?.label || 'outro'}):</span>
                                <span className="text-amber-600 font-medium">R$ {refCashAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                              </div>
                            </div>
                          );
                        }
                        return (
                          <>
                            <p className="text-xs text-amber-600">
                              O valor de R$ {refCashAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} foi estornado ao paciente.
                            </p>
                            {cancelledDetailAppointment.paymentMethod && (
                              <p className="text-xs text-slate-500">
                                Método: {PAYMENT_METHOD_CONFIG[cancelledDetailAppointment.paymentMethod as PaymentMethodType]?.label || cancelledDetailAppointment.paymentMethod}
                              </p>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  </div>
                )}
                {cancelledDetailAppointment.paymentStatus === 'paid' && cancelledDetailAppointment.clientId && (
                  <div className="p-3 rounded-xl border border-[#4a9f91]/20 bg-[#4a9f91]/5" data-testid="cancelled-detail-credit-info">
                    <div className="flex items-center gap-2 mb-1.5">
                      <Wallet className="h-4 w-4 text-[#4a9f91]" />
                      <span className="text-sm font-medium text-[#4a9f91]">Crédito do Paciente</span>
                    </div>
                    <div className="ml-6 space-y-1">
                      {(() => {
                        const detailCashAmount = parseFloat(String(cancelledDetailAppointment.paymentAmount || '0'));
                        const detailCreditMatch = (cancelledDetailAppointment.notes || '').match(/\[Crédito\] Aplicado R\$ ([\d.,]+)/);
                        const detailCreditUsed = detailCreditMatch ? parseFloat(detailCreditMatch[1].replace('.', '').replace(',', '.')) : 0;
                        const detailTotalCredit = detailCashAmount + detailCreditUsed;
                        if (detailCreditUsed > 0) {
                          return (
                            <div className="space-y-0.5">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-[#4a9f91]/70">Crédito restaurado:</span>
                                <span className="text-[#4a9f91] font-medium">R$ {detailCreditUsed.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                              </div>
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-[#4a9f91]/70">Pagamento convertido ({PAYMENT_METHOD_CONFIG[cancelledDetailAppointment.paymentMethod as PaymentMethodType]?.label || 'outro'}):</span>
                                <span className="text-[#4a9f91] font-medium">R$ {detailCashAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                              </div>
                              <div className="flex items-center justify-between text-xs pt-0.5 border-t border-[#4a9f91]/15">
                                <span className="text-[#4a9f91] font-medium">Total creditado:</span>
                                <span className="text-[#4a9f91] font-bold">R$ {detailTotalCredit.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                              </div>
                            </div>
                          );
                        }
                        return (
                          <>
                            <p className="text-xs text-[#4a9f91]">
                              Pagamento registrado — R$ {detailCashAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} foi convertido em crédito disponível para o paciente.
                            </p>
                            {cancelledDetailAppointment.paymentMethod && (
                              <p className="text-xs text-slate-500">
                                Método: {PAYMENT_METHOD_CONFIG[cancelledDetailAppointment.paymentMethod as PaymentMethodType]?.label || cancelledDetailAppointment.paymentMethod}
                              </p>
                            )}
                          </>
                        );
                      })()}
                      {cancelledDetailAppointment.paymentType === 'convenio' && cancelledDetailAppointment.convenioId && (() => {
                        const convenio = convenios.find(c => String(c.id) === String(cancelledDetailAppointment.convenioId));
                        const discountPct = convenio?.discountPercentage ? parseFloat(String(convenio.discountPercentage)) : 0;
                        if (discountPct > 0) {
                          const patientPct = Math.round((100 - discountPct) * 100) / 100;
                          const baseAmount = parseFloat(String(cancelledDetailAppointment.paymentAmount || '0')) / (patientPct / 100);
                          const convenioAmount = baseAmount * (discountPct / 100);
                          return (
                            <div className="bg-[#4a9f91]/5 border border-[#4a9f91]/15 rounded-lg p-2 mt-1">
                              <p className="text-xs text-[#4a9f91] font-medium">{convenio?.name}</p>
                              <div className="flex justify-between text-xs mt-0.5">
                                <span className="text-[#4a9f91]/70">{discountPct}% convênio:</span>
                                <span className="text-[#4a9f91]/70">R$ {convenioAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} (cancelado)</span>
                              </div>
                              <div className="flex justify-between text-xs">
                                <span className="text-[#4a9f91] font-medium">{patientPct}% paciente:</span>
                                <span className="text-[#4a9f91] font-medium">R$ {parseFloat(String(cancelledDetailAppointment.paymentAmount || '0')).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} (crédito)</span>
                              </div>
                            </div>
                          );
                        }
                        return null;
                      })()}
                      {cancelledCreditBalance > 0 && (
                        <div className="flex items-center justify-between mt-1 pt-1 border-t border-[#4a9f91]/20">
                          <span className="text-xs text-[#4a9f91]">Saldo total de créditos:</span>
                          <span className="text-sm font-bold text-[#4a9f91]">R$ {cancelledCreditBalance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
            <DialogFooter className="shrink-0 flex gap-3 md:flex-row px-6 py-4 border-t">
              <Button variant="outline" onClick={() => setCancelledDetailAppointment(null)} className="flex-1 rounded-full">
                Fechar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
}

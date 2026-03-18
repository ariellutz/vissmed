import React, { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { io, Socket } from "socket.io-client";
import AdminLayout from "@/components/layout/admin-layout";
import vissmedPocketLogo from "@/assets/vissmed-pocket-logo.png";
import VideoCall from "@/components/video-call";
import { format, parseISO, isToday, addDays, startOfWeek, endOfWeek, startOfMonth, endOfMonth, subDays, subMonths, eachDayOfInterval } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  Calendar as CalendarIcon,
  Clock,
  User,
  Phone,
  Mail,
  MapPin,
  FileText,
  Activity,
  Heart,
  Thermometer,
  Scale,
  Ruler,
  Droplets,
  Stethoscope,
  Pill,
  ClipboardList,
  Upload,
  Trash2,
  Download,
  ChevronRight,
  PlayCircle,
  CheckCircle2,
  AlertCircle,
  X,
  Plus,
  Eye,
  History,
  Pencil,
  XCircle,
  UserX,
  DollarSign,
  Mic,
  Loader2,
  Brain,
  Square,
  Users,
  Coffee,
  FolderOpen,
  Timer,
  Search,
  Sparkles,
  Check,
  Video,
  MoreVertical,
  ChartColumn,
  Bell,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogPortal,
  DialogOverlay,
} from "@/components/ui/dialog";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useRealtime } from "@/hooks/use-realtime";
import type { Appointment, Client, PatientNote, MedicalDocument, AttendanceRecord, TeamMember, ConsultationRecording, DoctorBreak, Medication } from "@shared/schema";
import jsPDF from "jspdf";
import { useClinicModules } from "@/hooks/use-clinic-modules";
import { SignaturePadModal } from "@/components/signature-pad";
import { PsychologyProgressModal } from "@/components/psychology-progress-modal";

type AppointmentStatus = 'scheduled' | 'confirmed' | 'checkin' | 'calling' | 'in-progress' | 'completed' | 'cancelled' | 'no-show';

const STATUS_CONFIG: Record<AppointmentStatus, { label: string, color: string, icon: any }> = {
  'scheduled': { label: 'Agendado', color: 'text-blue-600', icon: CalendarIcon },
  'confirmed': { label: 'Confirmado', color: 'text-purple-600', icon: CheckCircle2 },
  'checkin': { label: 'Check-in', color: 'text-green-600', icon: MapPin },
  'calling': { label: 'Chamando', color: 'text-amber-600', icon: Bell },
  'in-progress': { label: 'Em Atendimento', color: 'text-purple-600', icon: Clock },
  'completed': { label: 'Atendimento Finalizado', color: 'text-slate-600', icon: CheckCircle2 },
  'cancelled': { label: 'Cancelado', color: 'text-red-500', icon: X },
  'no-show': { label: 'Não Compareceu', color: 'text-orange-500', icon: AlertCircle },
};

const NOTE_TYPES: Record<string, { label: string, color: string }> = {
  'general': { label: 'Geral', color: 'text-slate-600' },
  'diagnosis': { label: 'Diagnóstico', color: 'text-blue-600' },
  'prescription': { label: 'Prescrição', color: 'text-purple-600' },
  'exam-result': { label: 'Resultado de Exame', color: 'text-amber-600' },
  'follow-up': { label: 'Acompanhamento', color: 'text-rose-600' },
};

const DOCUMENT_TYPES: Record<string, { label: string }> = {
  'prontuario': { label: 'Prontuário' },
  'receituario': { label: 'Receituário' },
  'solicitacao_exames': { label: 'Exame' },
  'atestado': { label: 'Atestado' },
  'certificate': { label: 'Atestado' },
  'audio': { label: 'Gravação' },
  'exam': { label: 'Exame' },
  'prescription': { label: 'Receita' },
  'report': { label: 'Laudo' },
  'other': { label: 'Outro' },
};

function formatBrazilianDate(dateStr: string): string {
  if (!dateStr) return "";
  try {
    const date = parseISO(dateStr);
    return format(date, "dd/MM/yyyy", { locale: ptBR });
  } catch {
    return dateStr;
  }
}

function formatDateTime(dateStr: string): string {
  if (!dateStr) return "";
  try {
    const date = new Date(dateStr);
    return format(date, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR });
  } catch {
    return dateStr;
  }
}

function calculateAge(birthDate: string): number | null {
  if (!birthDate) return null;
  try {
    const birth = parseISO(birthDate);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return age;
  } catch {
    return null;
  }
}

interface AttendanceFormData {
  bloodPressure: string;
  heartRate: string;
  temperature: string;
  weight: string;
  height: string;
  oxygenSaturation: string;
  mainComplaint: string;
  historyPresentIllness: string;
  physicalExamination: string;
  diagnosis: string;
  treatmentPlan: string;
  prescriptions: string;
  examRequests: string;
  returnDate: string;
  observations: string;
  certificateDays: string;
  sessionNumber: string;
  demandDescription: string;
  emotionalState: string;
  moodAppearance: string;
  familyDynamics: string;
  socialRelationships: string;
  cognitiveAssessment: string;
  behavioralObservations: string;
  therapeuticTechniques: string;
  therapeuticObjectives: string;
  sessionEvolution: string;
  riskAssessment: string;
  homeworkAssignments: string;
}

const initialAttendanceForm: AttendanceFormData = {
  bloodPressure: "",
  heartRate: "",
  temperature: "",
  weight: "",
  height: "",
  oxygenSaturation: "",
  mainComplaint: "",
  historyPresentIllness: "",
  physicalExamination: "",
  diagnosis: "",
  treatmentPlan: "",
  prescriptions: "",
  examRequests: "",
  returnDate: "",
  observations: "",
  certificateDays: "",
  sessionNumber: "",
  demandDescription: "",
  emotionalState: "",
  moodAppearance: "",
  familyDynamics: "",
  socialRelationships: "",
  cognitiveAssessment: "",
  behavioralObservations: "",
  therapeuticTechniques: "",
  therapeuticObjectives: "",
  sessionEvolution: "",
  riskAssessment: "",
  homeworkAssignments: "",
};

function AppointmentCard({
  appointment,
  teamMembers,
  onClick,
}: {
  appointment: Appointment;
  teamMembers: TeamMember[];
  onClick: () => void;
}) {
  const status = STATUS_CONFIG[appointment.status as AppointmentStatus] || STATUS_CONFIG['scheduled'];
  const StatusIcon = status.icon;
  const doctor = teamMembers.find(m => m.name === appointment.doctor);

  return (
    <motion.div
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      onClick={onClick}
      className={cn(
        "group relative flex items-center gap-3 p-4 transition-all hover:bg-slate-50 cursor-pointer border-b border-slate-200",
        appointment.status === 'in-progress' && "border-l-4 border-l-[#4a9f91] border-b-2 border-b-slate-300"
      )}
      data-testid={`card-appointment-${appointment.id}`}
    >
      <Avatar className="h-12 w-12 shrink-0">
        {appointment.patientAvatar ? (
          <AvatarImage src={appointment.patientAvatar} alt={appointment.patientName} />
        ) : null}
        <AvatarFallback className="bg-slate-100 text-slate-600 font-bold">
          {appointment.patientName.charAt(0)}
        </AvatarFallback>
      </Avatar>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="font-semibold text-slate-800 truncate">{appointment.patientName}</span>
          {appointment.patientAge && (
            <span className="text-xs text-slate-400">{appointment.patientAge} anos</span>
          )}
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="font-medium text-slate-600">{appointment.time}</span>
          <span className="text-slate-300">|</span>
          <span className={cn("font-medium flex items-center gap-1", status.color)}>
            <StatusIcon className="h-3.5 w-3.5" />
            {status.label}
          </span>
          {appointment.specialty && (
            <>
              <span className="text-slate-300">|</span>
              <span className="text-xs text-[#4a9f91] font-medium">{appointment.specialty}</span>
            </>
          )}
        </div>
      </div>

      <ChevronRight className="h-5 w-5 text-slate-300 group-hover:text-slate-500 transition-colors" />
    </motion.div>
  );
}

function PatientDataTab({ client }: { client: Client | null }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editModalOpen, setEditModalOpen] = useState(false);
  
  const { data: teamMembers = [] } = useQuery<TeamMember[]>({
    queryKey: ["/api/team"],
    queryFn: async () => {
      const res = await fetch("/api/team");
      if (!res.ok) return [];
      return res.json();
    },
  });
  
  const { data: convenios = [] } = useQuery<any[]>({
    queryKey: ["/api/convenios"],
    queryFn: async () => {
      const res = await fetch("/api/convenios");
      if (!res.ok) return [];
      return res.json();
    },
  });
  
  const doctors = teamMembers.filter(m => m.isActive && (m.crm || (m.specialties && m.specialties.length > 0)));
  
  const [editForm, setEditForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    cpf: '',
    rg: '',
    birthDate: '',
    gender: '',
    address: '',
    addressNumber: '',
    city: '',
    state: '',
    zipCode: '',
    bloodType: '',
    allergies: '',
    chronicConditions: '',
    medications: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    insuranceProvider: '',
    insuranceNumber: '',
    preferredDoctor: '',
    notes: '',
  });
  const [cepLoading, setCepLoading] = useState(false);

  const handleCepSearch = async (cep: string) => {
    const cleanCep = cep.replace(/\D/g, '');
    if (cleanCep.length !== 8) return;
    
    setCepLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
      const data = await res.json();
      if (!data.erro) {
        setEditForm(prev => ({
          ...prev,
          address: data.logradouro || prev.address,
          city: data.localidade || prev.city,
          state: data.uf || prev.state,
        }));
      }
    } catch (e) {
      // silently fail
    } finally {
      setCepLoading(false);
    }
  };

  const updateClientMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch(`/api/clients/${client?.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients"] });
      setEditModalOpen(false);
      toast({ title: "Paciente atualizado", description: "Os dados foram salvos com sucesso." });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Erro", description: "Não foi possível atualizar os dados." });
    },
  });

  const handleOpenEdit = () => {
    if (!client) return;
    setEditForm({
      fullName: client.fullName || '',
      phone: client.phone || '',
      email: client.email || '',
      cpf: client.cpf || '',
      rg: client.rg || '',
      birthDate: client.birthDate ? client.birthDate.split('-').reverse().join('/') : '',
      gender: client.gender || '',
      address: client.address || '',
      addressNumber: client.addressNumber || '',
      city: client.city || '',
      state: client.state || '',
      zipCode: client.zipCode || '',
      bloodType: client.bloodType || '',
      allergies: (client.allergies || []).join(', '),
      chronicConditions: (client.chronicConditions || []).join(', '),
      medications: (client.medications || []).join(', '),
      emergencyContactName: client.emergencyContactName || '',
      emergencyContactPhone: client.emergencyContactPhone || '',
      insuranceProvider: client.convenioId || '',
      insuranceNumber: client.convenioNumber || '',
      preferredDoctor: client.preferredDoctorId || '',
      notes: client.notes || '',
    });
    setEditModalOpen(true);
  };

  const handleSaveEdit = () => {
    const birthDateParts = editForm.birthDate.split('/');
    const birthDate = birthDateParts.length === 3 
      ? `${birthDateParts[2]}-${birthDateParts[1]}-${birthDateParts[0]}`
      : editForm.birthDate;
    
    updateClientMutation.mutate({
      fullName: editForm.fullName,
      phone: editForm.phone,
      email: editForm.email || null,
      cpf: editForm.cpf || null,
      rg: editForm.rg || null,
      birthDate: birthDate || null,
      gender: editForm.gender || null,
      address: editForm.address || null,
      addressNumber: editForm.addressNumber || null,
      city: editForm.city || null,
      state: editForm.state || null,
      zipCode: editForm.zipCode || null,
      bloodType: editForm.bloodType || null,
      allergies: editForm.allergies ? editForm.allergies.split(',').map(s => s.trim()).filter(Boolean) : null,
      chronicConditions: editForm.chronicConditions ? editForm.chronicConditions.split(',').map(s => s.trim()).filter(Boolean) : null,
      medications: editForm.medications ? editForm.medications.split(',').map(s => s.trim()).filter(Boolean) : null,
      emergencyContactName: editForm.emergencyContactName || null,
      emergencyContactPhone: editForm.emergencyContactPhone || null,
      convenioId: editForm.insuranceProvider || null,
      convenioNumber: editForm.insuranceNumber || null,
      preferredDoctorId: editForm.preferredDoctor || null,
      notes: editForm.notes || null,
    });
  };

  if (!client) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-slate-400">
        <User className="h-12 w-12 mb-3 opacity-50" />
        <p>Paciente não encontrado no cadastro</p>
      </div>
    );
  }

  const age = calculateAge(client.birthDate || "");

  return (
    <>
      <div className="flex flex-col h-full min-h-0">
      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="space-y-6 px-6 pt-4 pb-4">
          <div className="pb-4 border-b border-slate-400">
            <h3 className="text-lg font-bold text-slate-800">{client.fullName}</h3>
            {age && <p className="text-sm text-slate-500">{age} anos</p>}
            {client.status && (
              <span className={cn(
                "text-xs font-medium",
                client.status === 'active' ? 'text-emerald-600' :
                client.status === 'inactive' ? 'text-slate-500' : 'text-red-600'
              )}>
                {client.status === 'active' ? 'Ativo' :
                 client.status === 'inactive' ? 'Inativo' : 'Bloqueado'}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                <User className="h-4 w-4" />
                Dados Pessoais
              </h4>
              <div className="space-y-2 text-sm">
                {client.phone && (
                  <div className="flex items-center gap-2 text-slate-600">
                    <Phone className="h-4 w-4 text-slate-400" />
                    {client.phone}
                  </div>
                )}
                {client.email && (
                  <div className="flex items-center gap-2 text-slate-600">
                    <Mail className="h-4 w-4 text-slate-400" />
                    {client.email}
                  </div>
                )}
                {client.birthDate && (
                  <div className="flex items-center gap-2 text-slate-600">
                    <CalendarIcon className="h-4 w-4 text-slate-400" />
                    {formatBrazilianDate(client.birthDate)}
                  </div>
                )}
                {client.cpf && (
                  <div className="text-slate-600">
                    <span className="text-slate-400">CPF:</span> {client.cpf}
                  </div>
                )}
                {client.rg && (
                  <div className="text-slate-600">
                    <span className="text-slate-400">RG:</span> {client.rg}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                <MapPin className="h-4 w-4" />
                Endereço
              </h4>
              <div className="space-y-1 text-sm text-slate-600">
                {(client.address || client.addressNumber) && (
                  <p>{[client.address, client.addressNumber ? `Nº ${client.addressNumber}` : null].filter(Boolean).join(', ')}</p>
                )}
                {(client.city || client.state) && (
                  <p>{[client.city, client.state].filter(Boolean).join(' - ')}</p>
                )}
                {client.zipCode && <p>CEP: {client.zipCode}</p>}
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-400">
            <h4 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
              <Heart className="h-4 w-4" />
              Informações Médicas
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              {client.bloodType && (
                <div className="text-slate-600">
                  <span className="text-slate-400">Tipo Sanguíneo:</span> {client.bloodType}
                </div>
              )}
              {client.allergies && client.allergies.length > 0 && (
                <div className="text-slate-600">
                  <span className="text-slate-400">Alergias:</span> {client.allergies.join(', ')}
                </div>
              )}
              {client.chronicConditions && client.chronicConditions.length > 0 && (
                <div className="text-slate-600 col-span-2">
                  <span className="text-slate-400">Condições Crônicas:</span> {client.chronicConditions.join(', ')}
                </div>
              )}
              {client.medications && client.medications.length > 0 && (
                <div className="text-slate-600 col-span-2">
                  <span className="text-slate-400">Medicamentos:</span> {client.medications.join(', ')}
                </div>
              )}
            </div>
          </div>

          {(client.emergencyContactName || client.emergencyContactPhone) && (
            <div className="space-y-3 pt-4 border-t border-slate-400">
              <h4 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                <AlertCircle className="h-4 w-4" />
                Contato de Emergência
              </h4>
              <div className="text-sm text-slate-600">
                {client.emergencyContactName && <p>{client.emergencyContactName}</p>}
                {client.emergencyContactPhone && <p>{client.emergencyContactPhone}</p>}
              </div>
            </div>
          )}

          {(client.convenioId || client.convenioNumber || client.preferredDoctorId) && (
            <div className="space-y-3 pt-4 border-t border-slate-400">
              <h4 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Convênio e Preferências
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                {client.convenioId && (
                  <div className="text-slate-600">
                    <span className="text-slate-400">Convênio:</span> {convenios.find(c => c.id === client.convenioId)?.name || 'Não encontrado'}
                  </div>
                )}
                {client.convenioNumber && (
                  <div className="text-slate-600">
                    <span className="text-slate-400">Carteirinha:</span> {client.convenioNumber}
                  </div>
                )}
                {client.preferredDoctorId && (
                  <div className="text-slate-600 col-span-2">
                    <span className="text-slate-400">Médico Preferido:</span> {teamMembers.find(m => m.id === client.preferredDoctorId)?.name || 'Não encontrado'}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      
      <div className="shrink-0 bg-white py-3 px-6 border-t border-slate-400">
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-400">
            {client.updatedAt ? (
              <>Última atualização: {format(new Date(client.updatedAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}</>
            ) : (
              <>Cadastrado: {client.createdAt ? format(new Date(client.createdAt), "dd/MM/yyyy", { locale: ptBR }) : '-'}</>
            )}
          </span>
          <Button
            onClick={handleOpenEdit}
            className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
            data-testid="btn-edit-patient"
          >
            <Pencil className="h-4 w-4 mr-2" />
            Editar Dados
          </Button>
        </div>
      </div>
      </div>
      <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[85vh] flex flex-col p-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b border-slate-400 shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <User className="h-5 w-5 text-[#4a9f91]" />
              Editar Dados do Paciente
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto px-6 py-4">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2 col-span-2">
                  <Label>Nome Completo</Label>
                  <Input
                    value={editForm.fullName}
                    onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                    className="rounded-full"
                    data-testid="input-edit-fullname"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Telefone</Label>
                  <Input
                    value={editForm.phone}
                    onChange={(e) => {
                      let value = e.target.value.replace(/\D/g, '');
                      if (value.length > 11) value = value.slice(0, 11);
                      if (value.length > 10) {
                        value = '(' + value.slice(0, 2) + ') ' + value.slice(2, 7) + '-' + value.slice(7);
                      } else if (value.length > 6) {
                        value = '(' + value.slice(0, 2) + ') ' + value.slice(2, 6) + '-' + value.slice(6);
                      } else if (value.length > 2) {
                        value = '(' + value.slice(0, 2) + ') ' + value.slice(2);
                      } else if (value.length > 0) {
                        value = '(' + value;
                      }
                      setEditForm({ ...editForm, phone: value });
                    }}
                    placeholder="(00) 00000-0000"
                    className="rounded-full"
                    data-testid="input-edit-phone"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="rounded-full"
                    data-testid="input-edit-email"
                  />
                </div>
                <div className="space-y-2">
                  <Label>CPF</Label>
                  <Input
                    value={editForm.cpf}
                    onChange={(e) => {
                      let value = e.target.value.replace(/\D/g, '');
                      if (value.length > 11) value = value.slice(0, 11);
                      if (value.length > 9) {
                        value = value.slice(0, 3) + '.' + value.slice(3, 6) + '.' + value.slice(6, 9) + '-' + value.slice(9);
                      } else if (value.length > 6) {
                        value = value.slice(0, 3) + '.' + value.slice(3, 6) + '.' + value.slice(6);
                      } else if (value.length > 3) {
                        value = value.slice(0, 3) + '.' + value.slice(3);
                      }
                      setEditForm({ ...editForm, cpf: value });
                    }}
                    placeholder="000.000.000-00"
                    className="rounded-full"
                    data-testid="input-edit-cpf"
                  />
                </div>
                <div className="space-y-2">
                  <Label>RG</Label>
                  <Input
                    value={editForm.rg}
                    onChange={(e) => {
                      let value = e.target.value.replace(/\D/g, '');
                      if (value.length > 9) value = value.slice(0, 9);
                      if (value.length > 8) {
                        value = value.slice(0, 2) + '.' + value.slice(2, 5) + '.' + value.slice(5, 8) + '-' + value.slice(8);
                      } else if (value.length > 5) {
                        value = value.slice(0, 2) + '.' + value.slice(2, 5) + '.' + value.slice(5);
                      } else if (value.length > 2) {
                        value = value.slice(0, 2) + '.' + value.slice(2);
                      }
                      setEditForm({ ...editForm, rg: value });
                    }}
                    placeholder="00.000.000-0"
                    className="rounded-full"
                    data-testid="input-edit-rg"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Data de Nascimento (dd/mm/aaaa)</Label>
                  <Input
                    value={editForm.birthDate}
                    onChange={(e) => {
                      let value = e.target.value.replace(/\D/g, '');
                      if (value.length > 8) value = value.slice(0, 8);
                      if (value.length >= 5) {
                        value = value.slice(0, 2) + '/' + value.slice(2, 4) + '/' + value.slice(4);
                      } else if (value.length >= 3) {
                        value = value.slice(0, 2) + '/' + value.slice(2);
                      }
                      setEditForm({ ...editForm, birthDate: value });
                    }}
                    placeholder="dd/mm/aaaa"
                    className="rounded-full"
                    data-testid="input-edit-birthdate"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Sexo</Label>
                  <Select value={editForm.gender} onValueChange={(v) => setEditForm({ ...editForm, gender: v })}>
                    <SelectTrigger className="rounded-full">
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">Masculino</SelectItem>
                      <SelectItem value="female">Feminino</SelectItem>
                      <SelectItem value="other">Outro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Tipo Sanguíneo</Label>
                  <Select value={editForm.bloodType || "_none"} onValueChange={(v) => setEditForm({ ...editForm, bloodType: v === "_none" ? "" : v })}>
                    <SelectTrigger className="rounded-full" data-testid="select-edit-bloodtype">
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="_none">Não informado</SelectItem>
                      <SelectItem value="A+">A+</SelectItem>
                      <SelectItem value="A-">A-</SelectItem>
                      <SelectItem value="B+">B+</SelectItem>
                      <SelectItem value="B-">B-</SelectItem>
                      <SelectItem value="AB+">AB+</SelectItem>
                      <SelectItem value="AB-">AB-</SelectItem>
                      <SelectItem value="O+">O+</SelectItem>
                      <SelectItem value="O-">O-</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              <div className="pt-4 border-t border-slate-400">
                <h4 className="text-sm font-semibold text-slate-700 mb-3">Endereço</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>CEP</Label>
                    <div className="relative">
                      <Input
                        value={editForm.zipCode}
                        onChange={(e) => {
                          let value = e.target.value.replace(/\D/g, '');
                          if (value.length > 8) value = value.slice(0, 8);
                          if (value.length > 5) {
                            value = value.slice(0, 5) + '-' + value.slice(5);
                          }
                          setEditForm({ ...editForm, zipCode: value });
                          if (value.replace(/\D/g, '').length === 8) {
                            handleCepSearch(value);
                          }
                        }}
                        placeholder="00000-000"
                        className="rounded-full"
                        data-testid="input-edit-zipcode"
                      />
                      {cepLoading && (
                        <div className="absolute right-3 top-1/2 -translate-y-1/2">
                          <div className="w-4 h-4 border-2 border-[#4a9f91] border-t-transparent rounded-full animate-spin" />
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Número</Label>
                    <Input
                      value={editForm.addressNumber}
                      onChange={(e) => setEditForm({ ...editForm, addressNumber: e.target.value })}
                      placeholder="Nº"
                      className="rounded-full"
                      data-testid="input-edit-address-number"
                    />
                  </div>
                  <div className="space-y-2 col-span-2">
                    <Label>Endereço</Label>
                    <Input
                      value={editForm.address}
                      onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                      className="rounded-full"
                      data-testid="input-edit-address"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Cidade</Label>
                    <Input
                      value={editForm.city}
                      onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                      className="rounded-full"
                      data-testid="input-edit-city"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Estado</Label>
                    <Input
                      value={editForm.state}
                      onChange={(e) => setEditForm({ ...editForm, state: e.target.value })}
                      className="rounded-full"
                      data-testid="input-edit-state"
                    />
                  </div>
                </div>
              </div>
              
              <div className="pt-4 border-t border-slate-400">
                <h4 className="text-sm font-semibold text-slate-700 mb-3">Informações Médicas</h4>
                <div className="grid grid-cols-1 gap-4">
                  <div className="space-y-2">
                    <Label>Alergias (separadas por vírgula)</Label>
                    <Input
                      value={editForm.allergies}
                      onChange={(e) => setEditForm({ ...editForm, allergies: e.target.value })}
                      className="rounded-full"
                      data-testid="input-edit-allergies"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Condições Crônicas (separadas por vírgula)</Label>
                    <Input
                      value={editForm.chronicConditions}
                      onChange={(e) => setEditForm({ ...editForm, chronicConditions: e.target.value })}
                      className="rounded-full"
                      data-testid="input-edit-conditions"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Medicamentos (separados por vírgula)</Label>
                    <Input
                      value={editForm.medications}
                      onChange={(e) => setEditForm({ ...editForm, medications: e.target.value })}
                      className="rounded-full"
                      data-testid="input-edit-medications"
                    />
                  </div>
                </div>
              </div>
              
              <div className="pt-4 border-t border-slate-400">
                <h4 className="text-sm font-semibold text-slate-700 mb-3">Contato de Emergência</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Nome</Label>
                    <Input
                      value={editForm.emergencyContactName}
                      onChange={(e) => setEditForm({ ...editForm, emergencyContactName: e.target.value })}
                      className="rounded-full"
                      data-testid="input-edit-emergency-name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Telefone</Label>
                    <Input
                      value={editForm.emergencyContactPhone}
                      onChange={(e) => {
                        let value = e.target.value.replace(/\D/g, '');
                        if (value.length > 11) value = value.slice(0, 11);
                        if (value.length > 10) {
                          value = '(' + value.slice(0, 2) + ') ' + value.slice(2, 7) + '-' + value.slice(7);
                        } else if (value.length > 6) {
                          value = '(' + value.slice(0, 2) + ') ' + value.slice(2, 6) + '-' + value.slice(6);
                        } else if (value.length > 2) {
                          value = '(' + value.slice(0, 2) + ') ' + value.slice(2);
                        } else if (value.length > 0) {
                          value = '(' + value;
                        }
                        setEditForm({ ...editForm, emergencyContactPhone: value });
                      }}
                      placeholder="(00) 00000-0000"
                      className="rounded-full"
                      data-testid="input-edit-emergency-phone"
                    />
                  </div>
                </div>
              </div>
              
              <div className="pt-4 border-t border-slate-400">
                <h4 className="text-sm font-semibold text-slate-700 mb-3">Convênio e Preferências</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Convênio</Label>
                    <Select value={editForm.insuranceProvider || "_none"} onValueChange={(v) => setEditForm({ ...editForm, insuranceProvider: v === "_none" ? "" : v })}>
                      <SelectTrigger className="rounded-full">
                        <SelectValue placeholder="Selecione o convênio" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="_none">Nenhum</SelectItem>
                        {convenios.map((conv) => (
                          <SelectItem key={conv.id} value={conv.name}>{conv.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Carteirinha</Label>
                    <Input
                      value={editForm.insuranceNumber}
                      onChange={(e) => setEditForm({ ...editForm, insuranceNumber: e.target.value })}
                      className="rounded-full"
                      data-testid="input-edit-insurance-number"
                    />
                  </div>
                  <div className="space-y-2 col-span-2">
                    <Label>Médico Preferido</Label>
                    <Select value={editForm.preferredDoctor || "_none"} onValueChange={(v) => setEditForm({ ...editForm, preferredDoctor: v === "_none" ? "" : v })}>
                      <SelectTrigger className="rounded-full">
                        <SelectValue placeholder="Selecione o médico" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="_none">Nenhum</SelectItem>
                        {doctors.map((doc) => (
                          <SelectItem key={doc.id} value={doc.name}>{doc.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2 col-span-2">
                    <Label>Observações</Label>
                    <Textarea
                      value={editForm.notes}
                      onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                      className="min-h-[80px] rounded-xl"
                      data-testid="input-edit-notes"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter className="px-6 py-4 border-t border-slate-400 shrink-0 grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              onClick={() => setEditModalOpen(false)}
              className="rounded-full w-full"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSaveEdit}
              disabled={!editForm.fullName.trim() || updateClientMutation.isPending}
              className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full w-full"
              data-testid="btn-save-patient"
            >
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function HistoryTab({ 
  clientId,
  client
}: { 
  clientId: string | null;
  client: Client | null;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [newNote, setNewNote] = useState({ type: 'general', title: '', content: '' });
  const [showAllAppointments, setShowAllAppointments] = useState(false);
  const [selectedHistoryAppointment, setSelectedHistoryAppointment] = useState<Appointment | null>(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);

  const { data: selectedAttendanceRecord } = useQuery<AttendanceRecord>({
    queryKey: ["/api/attendance-records", selectedHistoryAppointment?.id],
    queryFn: async () => {
      if (!selectedHistoryAppointment) return null;
      const res = await fetch(`/api/attendance-records/${selectedHistoryAppointment.id}`);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: !!selectedHistoryAppointment && historyModalOpen,
  });

  const { data: historyDocuments = [] } = useQuery<(MedicalDocument & { hasFile?: boolean })[]>({
    queryKey: ["/api/medical-documents", "appointment", selectedHistoryAppointment?.id],
    queryFn: async () => {
      if (!selectedHistoryAppointment?.clientId) return [];
      const res = await fetch(`/api/medical-documents/${selectedHistoryAppointment.clientId}`);
      if (!res.ok) return [];
      const docs: MedicalDocument[] = await res.json();
      return docs.filter(d => d.appointmentId === selectedHistoryAppointment.id);
    },
    enabled: !!selectedHistoryAppointment && historyModalOpen,
  });

  const { data: patientAppointments = [] } = useQuery<Appointment[]>({
    queryKey: ["/api/appointments", "client", clientId],
    queryFn: async () => {
      if (!clientId) return [];
      const res = await fetch(`/api/appointments?clientId=${clientId}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!clientId,
  });

  const { data: notes = [] } = useQuery<PatientNote[]>({
    queryKey: ["/api/clients", clientId, "notes"],
    queryFn: async () => {
      if (!clientId) return [];
      const res = await fetch(`/api/clients/${clientId}/notes`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!clientId,
  });

  const createNoteMutation = useMutation({
    mutationFn: async (data: { clientId: string; type: string; title: string; content: string }) => {
      const res = await fetch(`/api/clients/${data.clientId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: data.type, title: data.title, content: data.content }),
      });
      if (!res.ok) throw new Error("Failed to create note");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients", clientId, "notes"] });
      setNoteModalOpen(false);
      setNewNote({ type: 'general', title: '', content: '' });
    },
    onError: () => {
      toast({ variant: "destructive", title: "Erro", description: "Não foi possível criar a anotação." });
    },
  });

  const handleCreateNote = () => {
    if (!clientId || !newNote.content.trim()) return;
    createNoteMutation.mutate({
      clientId,
      type: newNote.type,
      title: newNote.title,
      content: newNote.content,
    });
  };

  // Calculate patient age from birthDate for history vital signs analysis
  const historyPatientAge = useMemo(() => {
    if (!client?.birthDate) return null;
    const birth = new Date(client.birthDate);
    const today = new Date();
    let years = today.getFullYear() - birth.getFullYear();
    let months = today.getMonth() - birth.getMonth();
    if (months < 0 || (months === 0 && today.getDate() < birth.getDate())) {
      years--;
      months += 12;
    }
    if (today.getDate() < birth.getDate()) months--;
    return { years, months, totalMonths: years * 12 + months };
  }, [client?.birthDate]);

  const getHistoryAgeGroup = (age: { years: number; months: number; totalMonths: number } | null) => {
    if (!age) return 'adult';
    if (age.years < 1) return 'infant';
    if (age.years < 4) return 'toddler';
    if (age.years < 6) return 'preschool';
    if (age.years < 13) return 'school';
    if (age.years < 18) return 'adolescent';
    return 'adult';
  };

  const historyAgeGroup = getHistoryAgeGroup(historyPatientAge);

  const historyVitalRanges = {
    infant: { hr: { min: 100, max: 180, criticalLow: 80, criticalHigh: 200 }, bp: { systolicMin: 72, systolicMax: 104, diastolicMin: 37, diastolicMax: 56 }, label: 'Bebê (0-12 meses)' },
    toddler: { hr: { min: 98, max: 140, criticalLow: 70, criticalHigh: 160 }, bp: { systolicMin: 86, systolicMax: 106, diastolicMin: 42, diastolicMax: 63 }, label: 'Criança (1-3 anos)' },
    preschool: { hr: { min: 80, max: 120, criticalLow: 60, criticalHigh: 140 }, bp: { systolicMin: 89, systolicMax: 112, diastolicMin: 46, diastolicMax: 72 }, label: 'Pré-escolar (4-5 anos)' },
    school: { hr: { min: 75, max: 118, criticalLow: 55, criticalHigh: 130 }, bp: { systolicMin: 97, systolicMax: 120, diastolicMin: 57, diastolicMax: 80 }, label: 'Escolar (6-12 anos)' },
    adolescent: { hr: { min: 60, max: 100, criticalLow: 45, criticalHigh: 120 }, bp: { systolicMin: 110, systolicMax: 131, diastolicMin: 64, diastolicMax: 83 }, label: 'Adolescente (13-17 anos)' },
    adult: { hr: { min: 60, max: 100, criticalLow: 40, criticalHigh: 150 }, bp: { systolicMin: 90, systolicMax: 120, diastolicMin: 60, diastolicMax: 80 }, label: 'Adulto (18+ anos)' }
  };

  const historyCurrentRanges = historyVitalRanges[historyAgeGroup as keyof typeof historyVitalRanges];

  const historyVitalSignsAnalysis = useMemo(() => {
    if (!selectedAttendanceRecord) return null;

    type Status = 'normal' | 'attention' | 'critical' | 'missing';
    type Assessment = { status: Status; label: string; description: string; score: number };

    const results: {
      bloodPressure: Assessment;
      heartRate: Assessment;
      temperature: Assessment;
      oxygenSaturation: Assessment;
      bmi: Assessment | null;
      overallScore: number;
      overallStatus: 'excellent' | 'good' | 'attention' | 'critical';
      summary: string[];
      hasData: boolean;
      ageGroupLabel: string;
    } = {
      bloodPressure: { status: 'missing', label: 'Não informado', description: '', score: 0 },
      heartRate: { status: 'missing', label: 'Não informado', description: '', score: 0 },
      temperature: { status: 'missing', label: 'Não informado', description: '', score: 0 },
      oxygenSaturation: { status: 'missing', label: 'Não informado', description: '', score: 0 },
      bmi: null,
      overallScore: 0,
      overallStatus: 'good',
      summary: [],
      hasData: false,
      ageGroupLabel: historyCurrentRanges.label,
    };

    let totalWeight = 0;
    let weightedScore = 0;

    // Blood Pressure Analysis
    if (selectedAttendanceRecord.bloodPressure) {
      const bpMatch = selectedAttendanceRecord.bloodPressure.match(/(\d+)\s*[\/x]\s*(\d+)/);
      if (bpMatch) {
        const systolic = parseInt(bpMatch[1]);
        const diastolic = parseInt(bpMatch[2]);
        results.hasData = true;
        const { systolicMin, systolicMax, diastolicMin, diastolicMax } = historyCurrentRanges.bp;

        if (historyAgeGroup === 'adult' && (systolic >= 180 || diastolic >= 120)) {
          results.bloodPressure = { status: 'critical', label: 'Crise Hipertensiva', description: `${systolic}/${diastolic} mmHg - Requer atenção imediata`, score: 0 };
          results.summary.push('Pressão arterial em nível de crise hipertensiva');
        } else if (historyAgeGroup === 'adult' && (systolic >= 140 || diastolic >= 90)) {
          results.bloodPressure = { status: 'critical', label: 'Hipertensão Estágio 2', description: `${systolic}/${diastolic} mmHg (muito elevada)`, score: 20 };
          results.summary.push('Pressão arterial muito elevada');
        } else if (systolic > systolicMax * 1.2 || diastolic > diastolicMax * 1.2) {
          results.bloodPressure = { status: 'critical', label: 'Hipertensão Estágio 2', description: `${systolic}/${diastolic} mmHg (muito elevada)`, score: 20 };
          results.summary.push('Pressão arterial muito elevada para a idade');
        } else if (historyAgeGroup === 'adult' && (systolic >= 130 || diastolic >= 80)) {
          results.bloodPressure = { status: 'attention', label: 'Hipertensão Estágio 1', description: `${systolic}/${diastolic} mmHg`, score: 50 };
        } else if (systolic > systolicMax || diastolic > diastolicMax) {
          results.bloodPressure = { status: 'attention', label: 'PA Elevada', description: `${systolic}/${diastolic} mmHg`, score: 60 };
        } else if (systolic < systolicMin || diastolic < diastolicMin) {
          results.bloodPressure = { status: 'attention', label: 'Hipotensão', description: `${systolic}/${diastolic} mmHg`, score: 60 };
          results.summary.push('Pressão arterial abaixo do esperado para a idade');
        } else {
          results.bloodPressure = { status: 'normal', label: 'Normal', description: `${systolic}/${diastolic} mmHg`, score: 100 };
        }
        weightedScore += results.bloodPressure.score * 1.5;
        totalWeight += 1.5;
      }
    }

    // Heart Rate Analysis
    if (selectedAttendanceRecord.heartRate) {
      const hr = parseInt(selectedAttendanceRecord.heartRate.toString());
      results.hasData = true;
      const { min, max, criticalLow, criticalHigh } = historyCurrentRanges.hr;

      if (hr < criticalLow || hr > criticalHigh) {
        results.heartRate = { status: 'critical', label: hr < criticalLow ? 'Bradicardia Severa' : 'Taquicardia Severa', description: `${hr} bpm - Avaliação urgente`, score: 0 };
        results.summary.push(hr < criticalLow ? 'Bradicardia severa para a idade' : 'Taquicardia severa para a idade');
      } else if (hr < min) {
        results.heartRate = { status: 'attention', label: 'Bradicardia', description: `${hr} bpm (ref: ${min}-${max})`, score: 70 };
        results.summary.push('Bradicardia persistente');
      } else if (hr > max) {
        results.heartRate = { status: 'attention', label: 'Taquicardia', description: `${hr} bpm (ref: ${min}-${max})`, score: 70 };
        results.summary.push('Taquicardia persistente');
      } else {
        results.heartRate = { status: 'normal', label: 'Normal', description: `${hr} bpm (ref: ${min}-${max})`, score: 100 };
      }
      weightedScore += results.heartRate.score * 1.0;
      totalWeight += 1.0;
    }

    // Temperature Analysis
    if (selectedAttendanceRecord.temperature) {
      const temp = parseFloat(selectedAttendanceRecord.temperature.toString());
      results.hasData = true;

      if (temp < 35) {
        results.temperature = { status: 'critical', label: 'Hipotermia', description: `${temp}°C - Avaliação urgente`, score: 0 };
        results.summary.push('Hipotermia identificada');
      } else if (temp >= 39) {
        results.temperature = { status: 'critical', label: `Febre Muito Alta (${temp}°C)`, description: 'Risco elevado', score: 10 };
        results.summary.push('Febre muito alta - risco elevado');
      } else if (temp >= 38.5) {
        results.temperature = { status: 'critical', label: `Febre Alta (${temp}°C)`, description: 'Sugestivo de processo infeccioso', score: 25 };
        results.summary.push('Febre alta sugestiva de processo infeccioso');
      } else if (temp >= 38) {
        results.temperature = { status: 'attention', label: `Febre (${temp}°C)`, description: 'Febre moderada', score: 50 };
        results.summary.push('Febre moderada');
      } else if (temp > 37.5) {
        results.temperature = { status: 'attention', label: 'Febrícula', description: `${temp}°C - Estado febril leve`, score: 75 };
      } else if (temp >= 36.0) {
        results.temperature = { status: 'normal', label: 'Normal', description: `${temp}°C (36.0-37.5)`, score: 100 };
      } else if (temp >= 35.5) {
        results.temperature = { status: 'normal', label: 'Limítrofe Baixa', description: `${temp}°C - Levemente abaixo`, score: 90 };
      } else {
        results.temperature = { status: 'attention', label: 'Abaixo do Normal', description: `${temp}°C`, score: 70 };
      }
      weightedScore += results.temperature.score * 1.2;
      totalWeight += 1.2;
    }

    // Oxygen Saturation Analysis
    if (selectedAttendanceRecord.oxygenSaturation) {
      const spo2 = parseInt(selectedAttendanceRecord.oxygenSaturation.toString());
      results.hasData = true;

      if (spo2 < 90) {
        results.oxygenSaturation = { status: 'critical', label: 'Hipóxia Severa', description: `${spo2}% - Requer oxigenioterapia imediata`, score: 0 };
        results.summary.push('Hipóxia severa - saturação crítica');
      } else if (spo2 < 92) {
        results.oxygenSaturation = { status: 'critical', label: 'Hipoxemia Moderada', description: `${spo2}% - Avaliar oxigenioterapia`, score: 30 };
        results.summary.push('Hipoxemia moderada - avaliar oxigenioterapia');
      } else if (spo2 < 95) {
        results.oxygenSaturation = { status: 'attention', label: 'Hipoxemia Leve', description: `${spo2}% - Saturação abaixo do ideal`, score: 60 };
        results.summary.push('Saturação de oxigênio abaixo do ideal');
      } else {
        results.oxygenSaturation = { status: 'normal', label: 'Normal', description: `${spo2}% (≥95%)`, score: 100 };
      }
      weightedScore += results.oxygenSaturation.score * 1.3;
      totalWeight += 1.3;
    }

    // BMI Calculation
    if (selectedAttendanceRecord.weight && selectedAttendanceRecord.height) {
      const weight = parseFloat(selectedAttendanceRecord.weight.toString());
      const height = parseFloat(selectedAttendanceRecord.height.toString()) / 100;
      if (height > 0) {
        const bmi = weight / (height * height);
        results.hasData = true;

        if (historyAgeGroup !== 'adult') {
          if (bmi < 14) {
            results.bmi = { status: 'attention', label: 'Baixo Peso', description: `IMC: ${bmi.toFixed(1)} kg/m² (pediátrico)`, score: 60 };
          } else if (bmi <= 24) {
            results.bmi = { status: 'normal', label: 'Peso Adequado', description: `IMC: ${bmi.toFixed(1)} kg/m²`, score: 100 };
          } else if (bmi <= 28) {
            results.bmi = { status: 'attention', label: 'Sobrepeso', description: `IMC: ${bmi.toFixed(1)} kg/m²`, score: 70 };
          } else {
            results.bmi = { status: 'attention', label: 'Obesidade', description: `IMC: ${bmi.toFixed(1)} kg/m²`, score: 50 };
          }
        } else {
          if (bmi < 16) {
            results.bmi = { status: 'critical', label: 'Magreza Grau III', description: `IMC: ${bmi.toFixed(1)} kg/m²`, score: 30 };
          } else if (bmi < 18.5) {
            results.bmi = { status: 'attention', label: 'Abaixo do Peso', description: `IMC: ${bmi.toFixed(1)} kg/m²`, score: 70 };
          } else if (bmi >= 24 && bmi < 25) {
            results.bmi = { status: 'normal', label: 'Normal – Limítrofe', description: `IMC: ${bmi.toFixed(1)} kg/m² (próximo ao sobrepeso)`, score: 90 };
          } else if (bmi < 25) {
            results.bmi = { status: 'normal', label: 'Peso Normal', description: `IMC: ${bmi.toFixed(1)} kg/m² (18.5-24.9)`, score: 100 };
          } else if (bmi < 30) {
            results.bmi = { status: 'attention', label: 'Sobrepeso', description: `IMC: ${bmi.toFixed(1)} kg/m²`, score: 70 };
          } else if (bmi < 35) {
            results.bmi = { status: 'attention', label: 'Obesidade Grau I', description: `IMC: ${bmi.toFixed(1)} kg/m²`, score: 55 };
          } else if (bmi < 40) {
            results.bmi = { status: 'attention', label: 'Obesidade Grau II', description: `IMC: ${bmi.toFixed(1)} kg/m²`, score: 40 };
          } else {
            results.bmi = { status: 'critical', label: 'Obesidade Mórbida', description: `IMC: ${bmi.toFixed(1)} kg/m²`, score: 25 };
          }
        }
        weightedScore += results.bmi.score * 0.8;
        totalWeight += 0.8;
      }
    }

    // Calculate Overall Score
    if (totalWeight > 0) {
      results.overallScore = Math.round(weightedScore / totalWeight);
      const hasCritical = [results.bloodPressure, results.heartRate, results.temperature, results.oxygenSaturation, results.bmi]
        .some(r => r?.status === 'critical');
      const hasAttention = [results.bloodPressure, results.heartRate, results.temperature, results.oxygenSaturation, results.bmi]
        .some(r => r?.status === 'attention');

      if (hasCritical) {
        results.overallStatus = 'critical';
      } else if (results.overallScore >= 90 && !hasAttention) {
        results.overallStatus = 'excellent';
      } else if (results.overallScore >= 70) {
        results.overallStatus = 'good';
      } else {
        results.overallStatus = 'attention';
      }
    }

    return results;
  }, [selectedAttendanceRecord, historyCurrentRanges, historyAgeGroup]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'normal': return 'text-emerald-600 bg-emerald-50';
      case 'attention': return 'text-amber-600 bg-amber-50';
      case 'critical': return 'text-red-600 bg-red-50';
      default: return 'text-slate-400 bg-slate-50';
    }
  };

  const getHealthBarColor = (score: number, status: string) => {
    if (status === 'critical') return 'bg-gradient-to-r from-red-500 to-red-600';
    if (score >= 90) return 'bg-gradient-to-r from-emerald-400 to-emerald-500';
    if (score >= 70) return 'bg-gradient-to-r from-[#4a9f91] to-[#5cc4b3]';
    return 'bg-gradient-to-r from-amber-400 to-amber-500';
  };

  if (!clientId) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-slate-400">
        <History className="h-12 w-12 mb-3 opacity-50" />
        <p>Paciente não vinculado</p>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-col h-full min-h-0">
        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4">
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-0 pb-3 border-b border-slate-400">
              <h4 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                <CalendarIcon className="h-4 w-4" />
                Consultas Anteriores ({patientAppointments.length})
              </h4>
              <div className="flex items-center gap-3 text-xs">
                {patientAppointments.filter(a => a.status === 'cancelled').length > 0 && (
                  <span className="text-red-500">
                    Canceladas: {patientAppointments.filter(a => a.status === 'cancelled').length}
                  </span>
                )}
                {patientAppointments.filter(a => a.status === 'no-show').length > 0 && (
                  <span className="text-[#525f73]">
                    Não Compareceu: {patientAppointments.filter(a => a.status === 'no-show').length}
                  </span>
                )}
              </div>
            </div>
            {patientAppointments.length === 0 ? (
              <p className="text-sm text-slate-400 italic">Nenhuma consulta anterior</p>
            ) : (
              <>
                <div className="space-y-2">
                  {patientAppointments
                    .sort((a, b) => new Date(b.date + ' ' + b.time).getTime() - new Date(a.date + ' ' + a.time).getTime())
                    .slice(0, showAllAppointments ? undefined : 10)
                    .map((apt) => {
                    const status = STATUS_CONFIG[apt.status as AppointmentStatus] || STATUS_CONFIG['scheduled'];
                    return (
                      <div 
                        key={apt.id} 
                        className="p-3 rounded-xl bg-slate-50 cursor-pointer hover:bg-slate-100 transition-colors"
                        onClick={() => {
                          setSelectedHistoryAppointment(apt);
                          setHistoryModalOpen(true);
                        }}
                        data-testid={`history-item-${apt.id}`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium text-slate-700">
                            {formatBrazilianDate(apt.date)} às {apt.time}
                          </span>
                          <span className={cn("text-xs font-medium", status.color)}>{status.label}</span>
                        </div>
                        <p className="text-xs text-slate-600">{apt.doctor} - {apt.specialty}</p>
                        {apt.notes && (
                          <p className="text-xs text-slate-400 mt-1 italic">{apt.notes}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
                {patientAppointments.length > 10 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowAllAppointments(!showAllAppointments)}
                    className="w-full mt-2 text-[#4a9f91] hover:text-[#5cc4b3] hover:bg-slate-50 rounded-full"
                    data-testid="btn-toggle-appointments"
                  >
                    {showAllAppointments ? "Ver menos" : `Ver mais (${patientAppointments.length - 10} restantes)`}
                  </Button>
                )}
              </>
            )}

            {notes.length > 0 && (
              <div className="pt-4 border-t border-slate-400 mt-4">
                <h4 className="text-sm font-semibold text-slate-700 flex items-center gap-2 mb-3">
                  <FileText className="h-4 w-4" />
                  Anotações Recentes
                </h4>
                <div className="space-y-2">
                  {notes.map((note) => {
                    const noteType = NOTE_TYPES[note.type] || NOTE_TYPES['general'];
                    return (
                      <div key={note.id} className="p-3 rounded-xl bg-slate-50">
                        <div className="flex items-center gap-2 mb-2">
                          <span className={cn("text-[10px] font-medium", noteType.color)}>{noteType.label}</span>
                          <span className="text-xs text-slate-400">
                            {formatDateTime(note.createdAt?.toString() || "")}
                          </span>
                        </div>
                        {note.title && (
                          <p className="text-sm font-medium text-slate-700 mb-1">{note.title}</p>
                        )}
                        <p className="text-sm text-slate-600">{note.content}</p>
                        {note.doctorName && (
                          <p className="text-xs text-slate-400 mt-2">Dr(a). {note.doctorName}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="shrink-0 bg-white py-2 sm:py-3 px-3 sm:px-6 border-t border-slate-400">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs sm:text-sm font-semibold text-slate-700 flex items-center gap-1.5 sm:gap-2 min-w-0">
              <FileText className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
              <span className="truncate">Anotações Clínicas ({notes.length})</span>
            </h4>
            <Button
              onClick={() => setNoteModalOpen(true)}
              className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full text-xs sm:text-sm shrink-0"
              data-testid="btn-add-note"
            >
              <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
              Nova Anotação
            </Button>
          </div>
        </div>
      </div>
      <Dialog open={noteModalOpen} onOpenChange={setNoteModalOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-[#4a9f91]" />
              Nova Anotação Clínica
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Tipo de Anotação</Label>
              <Select value={newNote.type} onValueChange={(v) => setNewNote({ ...newNote, type: v })}>
                <SelectTrigger className="rounded-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(NOTE_TYPES).map(([key, { label }]) => (
                    <SelectItem key={key} value={key}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Título (opcional)</Label>
              <Input
                placeholder="Título da anotação..."
                value={newNote.title}
                onChange={(e) => setNewNote({ ...newNote, title: e.target.value })}
                className="rounded-full"
                data-testid="input-note-title"
              />
            </div>
            <div className="space-y-2">
              <Label>Conteúdo</Label>
              <Textarea
                placeholder="Escreva a anotação clínica..."
                value={newNote.content}
                onChange={(e) => setNewNote({ ...newNote, content: e.target.value })}
                className="min-h-[120px] rounded-xl"
                data-testid="input-note-content"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setNoteModalOpen(false)}
              className="rounded-full"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleCreateNote}
              disabled={!newNote.content.trim() || createNoteMutation.isPending}
              className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
              data-testid="btn-save-note"
            >
              Salvar Anotação
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={historyModalOpen} onOpenChange={setHistoryModalOpen}>
        <DialogContent className="sm:max-w-[600px] max-h-[85vh] flex flex-col">
          <DialogHeader className="shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-[#4a9f91]" />
              Detalhes do Atendimento
            </DialogTitle>
            <DialogDescription>
              {selectedHistoryAppointment && (
                <span>
                  {formatBrazilianDate(selectedHistoryAppointment.date)} às {selectedHistoryAppointment.time} - {selectedHistoryAppointment.doctor}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          
          <div className="flex-1 min-h-0 overflow-y-auto">
            {selectedHistoryAppointment && (
              <div className="space-y-4 py-4">
                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                  <div>
                    <p className="text-sm font-medium text-slate-700">{selectedHistoryAppointment.doctor}</p>
                    <p className="text-xs text-slate-500">{selectedHistoryAppointment.specialty}</p>
                  </div>
                  <span className={cn(
                    "text-xs font-medium",
                    STATUS_CONFIG[selectedHistoryAppointment.status as AppointmentStatus]?.color || "text-slate-500"
                  )}>
                    {STATUS_CONFIG[selectedHistoryAppointment.status as AppointmentStatus]?.label || selectedHistoryAppointment.status}
                  </span>
                </div>

                {selectedAttendanceRecord ? (
                  <div className="space-y-4">
                    {(selectedAttendanceRecord.bloodPressure || selectedAttendanceRecord.heartRate || selectedAttendanceRecord.temperature || selectedAttendanceRecord.weight || selectedAttendanceRecord.height || selectedAttendanceRecord.oxygenSaturation) && (
                      <div className="space-y-2">
                        <h4 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                          <Activity className="h-4 w-4" />
                          Sinais Vitais
                        </h4>
                        <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50 rounded-xl text-sm">
                          {selectedAttendanceRecord.bloodPressure && (
                            <div>
                              <span className="text-slate-500 text-xs">PA:</span>
                              <p className="font-medium">{selectedAttendanceRecord.bloodPressure}</p>
                            </div>
                          )}
                          {selectedAttendanceRecord.heartRate && (
                            <div>
                              <span className="text-slate-500 text-xs">FC:</span>
                              <p className="font-medium">{selectedAttendanceRecord.heartRate} bpm</p>
                            </div>
                          )}
                          {selectedAttendanceRecord.temperature && (
                            <div>
                              <span className="text-slate-500 text-xs">Temp:</span>
                              <p className="font-medium">{selectedAttendanceRecord.temperature}°C</p>
                            </div>
                          )}
                          {selectedAttendanceRecord.weight && (
                            <div>
                              <span className="text-slate-500 text-xs">Peso:</span>
                              <p className="font-medium">{selectedAttendanceRecord.weight} kg</p>
                            </div>
                          )}
                          {selectedAttendanceRecord.height && (
                            <div>
                              <span className="text-slate-500 text-xs">Altura:</span>
                              <p className="font-medium">{selectedAttendanceRecord.height} cm</p>
                            </div>
                          )}
                          {selectedAttendanceRecord.oxygenSaturation && (
                            <div>
                              <span className="text-slate-500 text-xs">SpO2:</span>
                              <p className="font-medium">{selectedAttendanceRecord.oxygenSaturation}%</p>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {historyVitalSignsAnalysis && historyVitalSignsAnalysis.hasData && (
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                        <div className="flex items-center justify-between mb-3">
                          <div>
                            <h5 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                              <Stethoscope className="h-4 w-4 text-[#4a9f91]" />
                              Avaliação dos Sinais Vitais
                            </h5>
                            <p className="text-[10px] text-slate-500 mt-0.5 ml-6">
                              Parâmetros: {historyVitalSignsAnalysis.ageGroupLabel}
                            </p>
                          </div>
                          <span className={cn(
                            "text-xs font-medium px-2 py-1 rounded-full",
                            historyVitalSignsAnalysis.overallStatus === 'critical' && "bg-red-100 text-red-700",
                            historyVitalSignsAnalysis.overallStatus === 'attention' && "bg-amber-100 text-amber-700",
                            historyVitalSignsAnalysis.overallStatus === 'good' && "bg-[#4a9f91]/10 text-[#4a9f91]",
                            historyVitalSignsAnalysis.overallStatus === 'excellent' && "bg-emerald-100 text-emerald-700",
                          )}>
                            {historyVitalSignsAnalysis.overallStatus === 'critical' && 'Atenção Imediata / Risco Elevado'}
                            {historyVitalSignsAnalysis.overallStatus === 'attention' && 'Requer Avaliação'}
                            {historyVitalSignsAnalysis.overallStatus === 'good' && 'Bom Estado'}
                            {historyVitalSignsAnalysis.overallStatus === 'excellent' && 'Excelente'}
                          </span>
                        </div>

                        <div className="mb-4">
                          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                            <span>Score Geral <span className="text-[10px] opacity-70">(indicador interno)</span></span>
                            <span className="font-medium">{historyVitalSignsAnalysis.overallScore}%</span>
                          </div>
                          <div className="h-3 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className={cn("h-full rounded-full transition-all", getHealthBarColor(historyVitalSignsAnalysis.overallScore, historyVitalSignsAnalysis.overallStatus))}
                              style={{ width: `${historyVitalSignsAnalysis.overallScore}%` }}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 mb-3">
                          {historyVitalSignsAnalysis.bloodPressure.status !== 'missing' && (
                            <div className={cn("p-2 rounded-lg text-xs", getStatusColor(historyVitalSignsAnalysis.bloodPressure.status))}>
                              <div className="flex items-center gap-1 font-medium">
                                <Heart className="h-3 w-3" />
                                PA: {historyVitalSignsAnalysis.bloodPressure.label}
                              </div>
                              <p className="text-[10px] opacity-80 mt-0.5">{historyVitalSignsAnalysis.bloodPressure.description}</p>
                            </div>
                          )}
                          {historyVitalSignsAnalysis.heartRate.status !== 'missing' && (
                            <div className={cn("p-2 rounded-lg text-xs", getStatusColor(historyVitalSignsAnalysis.heartRate.status))}>
                              <div className="flex items-center gap-1 font-medium">
                                <Activity className="h-3 w-3" />
                                FC: {historyVitalSignsAnalysis.heartRate.label}
                              </div>
                              <p className="text-[10px] opacity-80 mt-0.5">{historyVitalSignsAnalysis.heartRate.description}</p>
                            </div>
                          )}
                          {historyVitalSignsAnalysis.temperature.status !== 'missing' && (
                            <div className={cn("p-2 rounded-lg text-xs", getStatusColor(historyVitalSignsAnalysis.temperature.status))}>
                              <div className="flex items-center gap-1 font-medium">
                                <Thermometer className="h-3 w-3" />
                                Temp: {historyVitalSignsAnalysis.temperature.label}
                              </div>
                              <p className="text-[10px] opacity-80 mt-0.5">{historyVitalSignsAnalysis.temperature.description}</p>
                            </div>
                          )}
                          {historyVitalSignsAnalysis.oxygenSaturation.status !== 'missing' && (
                            <div className={cn("p-2 rounded-lg text-xs", getStatusColor(historyVitalSignsAnalysis.oxygenSaturation.status))}>
                              <div className="flex items-center gap-1 font-medium">
                                <Droplets className="h-3 w-3" />
                                SpO2: {historyVitalSignsAnalysis.oxygenSaturation.label}
                              </div>
                              <p className="text-[10px] opacity-80 mt-0.5">{historyVitalSignsAnalysis.oxygenSaturation.description}</p>
                            </div>
                          )}
                          {historyVitalSignsAnalysis.bmi && (
                            <div className={cn("p-2 rounded-lg text-xs col-span-2", getStatusColor(historyVitalSignsAnalysis.bmi.status))}>
                              <div className="flex items-center gap-1 font-medium">
                                <Scale className="h-3 w-3" />
                                Estado Nutricional: {historyVitalSignsAnalysis.bmi.label}
                              </div>
                              <p className="text-[10px] opacity-80 mt-0.5">{historyVitalSignsAnalysis.bmi.description}</p>
                            </div>
                          )}
                        </div>

                        {historyVitalSignsAnalysis.summary.length > 0 && (
                          <div className={cn(
                            "p-2 rounded-lg text-xs mb-3",
                            historyVitalSignsAnalysis.overallStatus === 'critical' ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"
                          )}>
                            <div className="flex items-start gap-1">
                              <AlertCircle className="h-3 w-3 mt-0.5 shrink-0" />
                              <div>
                                <p className="font-medium">Pontos de Atenção:</p>
                                <ul className="mt-1 space-y-0.5">
                                  {historyVitalSignsAnalysis.summary.slice(0, 3).map((item, idx) => (
                                    <li key={idx}>• {item}</li>
                                  ))}
                                </ul>
                              </div>
                            </div>
                          </div>
                        )}

                        <div className="p-2 rounded-lg bg-slate-100 text-[10px] text-slate-500 italic">
                          <AlertCircle className="h-3 w-3 inline-block mr-1" />
                          Ferramenta de apoio clínico com parâmetros ajustados por faixa etária (PALS). 
                          Não substitui o julgamento médico profissional ou protocolos de emergência.
                        </div>
                      </div>
                    )}

                    {selectedAttendanceRecord.mainComplaint && (
                      <div className="space-y-1">
                        <h4 className="text-sm font-semibold text-slate-700">Queixa Principal</h4>
                        <p className="text-sm text-slate-600 p-3 bg-slate-50 rounded-xl">{selectedAttendanceRecord.mainComplaint}</p>
                      </div>
                    )}

                    {selectedAttendanceRecord.historyPresentIllness && (
                      <div className="space-y-1">
                        <h4 className="text-sm font-semibold text-slate-700">História da Doença Atual</h4>
                        <p className="text-sm text-slate-600 p-3 bg-slate-50 rounded-xl whitespace-pre-wrap">{selectedAttendanceRecord.historyPresentIllness}</p>
                      </div>
                    )}

                    {selectedAttendanceRecord.physicalExamination && (
                      <div className="space-y-1">
                        <h4 className="text-sm font-semibold text-slate-700">Exame Físico</h4>
                        <p className="text-sm text-slate-600 p-3 bg-slate-50 rounded-xl whitespace-pre-wrap">{selectedAttendanceRecord.physicalExamination}</p>
                      </div>
                    )}

                    {selectedAttendanceRecord.diagnosis && (
                      <div className="space-y-1">
                        <h4 className="text-sm font-semibold text-slate-700">Diagnóstico</h4>
                        <p className="text-sm text-slate-600 p-3 bg-slate-50 rounded-xl whitespace-pre-wrap">{selectedAttendanceRecord.diagnosis}</p>
                      </div>
                    )}

                    {selectedAttendanceRecord.treatmentPlan && (
                      <div className="space-y-1">
                        <h4 className="text-sm font-semibold text-slate-700">Plano de Tratamento</h4>
                        <p className="text-sm text-slate-600 p-3 bg-slate-50 rounded-xl whitespace-pre-wrap">{selectedAttendanceRecord.treatmentPlan}</p>
                      </div>
                    )}

                    {selectedAttendanceRecord.prescriptions && (
                      <div className="space-y-1">
                        <h4 className="text-sm font-semibold text-slate-700">Prescrições</h4>
                        <p className="text-sm text-slate-600 p-3 bg-slate-50 rounded-xl whitespace-pre-wrap">{selectedAttendanceRecord.prescriptions}</p>
                      </div>
                    )}

                    {selectedAttendanceRecord.examRequests && (
                      <div className="space-y-1">
                        <h4 className="text-sm font-semibold text-slate-700">Exames Solicitados</h4>
                        <p className="text-sm text-slate-600 p-3 bg-slate-50 rounded-xl whitespace-pre-wrap">{selectedAttendanceRecord.examRequests}</p>
                      </div>
                    )}

                    {selectedAttendanceRecord.observations && (
                      <div className="space-y-1">
                        <h4 className="text-sm font-semibold text-slate-700">Observações</h4>
                        <p className="text-sm text-slate-600 p-3 bg-slate-50 rounded-xl whitespace-pre-wrap">{selectedAttendanceRecord.observations}</p>
                      </div>
                    )}

                    {selectedAttendanceRecord.attendanceDuration && (
                      <div className="space-y-1">
                        <h4 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                          <Timer className="h-4 w-4" />
                          Duração do Atendimento
                        </h4>
                        <div className="p-3 bg-slate-50 rounded-xl">
                          <span className="font-mono text-lg font-bold text-slate-700">
                            {(() => {
                              const secs = selectedAttendanceRecord.attendanceDuration;
                              const hours = Math.floor(secs / 3600);
                              const mins = Math.floor((secs % 3600) / 60);
                              const seconds = secs % 60;
                              if (hours > 0) {
                                return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
                              }
                              return `${mins.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
                            })()}
                          </span>
                        </div>
                      </div>
                    )}

                    {historyDocuments && historyDocuments.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                          <FileText className="h-4 w-4" />
                          Documentos do Atendimento ({historyDocuments.length})
                        </h4>
                        <div className="space-y-2">
                          {historyDocuments.map((doc) => {
                            const docType = DOCUMENT_TYPES[doc.type] || DOCUMENT_TYPES['other'];
                            return (
                              <div
                                key={doc.id}
                                className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors"
                              >
                                <div className="h-10 w-10 rounded-lg bg-white flex items-center justify-center border">
                                  <FileText className="h-5 w-5 text-slate-400" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-0.5">
                                    <span className="text-sm font-medium text-slate-700 truncate">{doc.name}</span>
                                    <span className="text-[10px] font-medium text-slate-500">{docType.label}</span>
                                  </div>
                                  {doc.description && (
                                    <p className="text-xs text-slate-500 truncate">{doc.description}</p>
                                  )}
                                </div>
                                {(doc.fileData || doc.hasFile) && (
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-8 w-8 rounded-full"
                                    onClick={async () => {
                                      try {
                                        if (doc.fileData) {
                                          const link = document.createElement("a");
                                          link.href = `data:${doc.mimeType};base64,${doc.fileData}`;
                                          link.download = doc.fileName || 'documento.pdf';
                                          link.click();
                                        } else {
                                          const res = await fetch(`/api/medical-documents/download/${doc.id}`);
                                          if (!res.ok) throw new Error("Erro ao baixar");
                                          const data = await res.json();
                                          const link = document.createElement("a");
                                          link.href = `data:${data.mimeType};base64,${data.fileData}`;
                                          link.download = data.fileName || 'documento.pdf';
                                          link.click();
                                        }
                                      } catch {}
                                    }}
                                  >
                                    <Download className="h-4 w-4" />
                                  </Button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8 text-slate-400">
                    <FileText className="h-12 w-12 mx-auto mb-3 opacity-50" />
                    <p className="text-sm">Nenhum registro de atendimento encontrado</p>
                  </div>
                )}
              </div>
            )}
          </div>

          <DialogFooter className="shrink-0 flex gap-3 sm:flex-row border-t pt-4">
            <Button
              variant="outline"
              onClick={() => setHistoryModalOpen(false)}
              className="flex-1 rounded-full"
            >
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function AttendanceTab({
  appointment,
  client,
  onStatusChange,
  onFormDataChange,
  formData,
  onAttendanceIdChange,
  teamMembers,
  onApplyAISuggestions,
  isEditable = true,
  activeSubMenu = 'vitais',
  onDurationChange,
  startedAt,
  moduleAiTranscription = true,
  videoCallActive = false,
  remoteStream = null,
  recordingModalTrigger = 0,
  onRecordingStateChange,
  onExposeRecordingControls,
  recordType = 'geral',
  onRecallPatient,
}: {
  appointment: Appointment;
  client: Client | null;
  onStatusChange: (status: AppointmentStatus, extraData?: Record<string, any>) => void;
  onFormDataChange: (data: AttendanceFormData) => void;
  formData: AttendanceFormData;
  onAttendanceIdChange: (id: string | null) => void;
  teamMembers: TeamMember[];
  onApplyAISuggestions?: (data: Partial<AttendanceFormData>) => Promise<void>;
  isEditable?: boolean;
  activeSubMenu?: string;
  onDurationChange?: (duration: number) => void;
  startedAt?: string | null;
  moduleAiTranscription?: boolean;
  videoCallActive?: boolean;
  remoteStream?: MediaStream | null;
  recordingModalTrigger?: number;
  onRecordingStateChange?: (state: { isRecording: boolean; recordingDuration: number; audioUrl: string | null; isProcessingAI: boolean; transcriptionText: string; aiResults: any | null; }) => void;
  onExposeRecordingControls?: (controls: { startRecording: (remoteStream?: MediaStream | null) => void; stopRecording: () => void; }) => void;
  recordType?: string;
  onRecallPatient?: () => void;
}) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: clinicData } = useQuery<{ name: string; address: string; addressNumber: string; city: string; state: string; phone: string; cnpj: string }>({
    queryKey: ["/api/clinic-settings"],
    queryFn: async () => {
      const res = await fetch("/api/clinic-settings");
      if (!res.ok) return null;
      return res.json();
    },
  });
  
  const [showRoomInput, setShowRoomInput] = useState(false);
  const [callingRoom, setCallingRoom] = useState('');
  const [recallCooldown, setRecallCooldown] = useState(0);

  const { data: tvPanelConfig } = useQuery<{ refreshInterval?: number }>({
    queryKey: ["/api/tv-panel-config"],
    queryFn: async () => {
      const res = await fetch("/api/tv-panel-config");
      if (!res.ok) return { refreshInterval: 15 };
      return res.json();
    },
  });
  const panelRefreshInterval = tvPanelConfig?.refreshInterval || 15;

  useEffect(() => {
    if (recallCooldown <= 0) return;
    const timer = setInterval(() => {
      setRecallCooldown((prev) => {
        if (prev <= 1) return 0;
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [recallCooldown]);
  const [cleanModalOpen, setCleanModalOpen] = useState(false);
  const [cleanFieldSelection, setCleanFieldSelection] = useState<Record<string, boolean>>({});
  const [attendanceTimer, setAttendanceTimer] = useState(0);
  const attendanceTimerRef = useRef<NodeJS.Timeout | null>(null);
  
  const isInProgress = appointment.status === 'in-progress';
  const isCompleted = appointment.status === 'completed';
  
  useEffect(() => {
    if (isInProgress && startedAt) {
      const startTime = new Date(startedAt).getTime();
      const updateTimer = () => {
        const now = Date.now();
        const elapsed = Math.floor((now - startTime) / 1000);
        setAttendanceTimer(elapsed);
        if (onDurationChange) {
          onDurationChange(elapsed);
        }
      };
      
      updateTimer();
      attendanceTimerRef.current = setInterval(updateTimer, 1000);
      
      return () => {
        if (attendanceTimerRef.current) {
          clearInterval(attendanceTimerRef.current);
        }
      };
    }
  }, [isInProgress, startedAt, onDurationChange]);
  
  const formatAttendanceTime = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hours > 0) {
      return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };
  
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [returnDate, setReturnDate] = useState(format(addDays(new Date(), 7), 'yyyy-MM-dd'));
  const [returnDateDisplay, setReturnDateDisplay] = useState(format(addDays(new Date(), 7), 'dd/MM/yyyy'));
  const [returnTime, setReturnTime] = useState('');
  const [returnPaymentType, setReturnPaymentType] = useState<'charged' | 'exempt'>('exempt');
  const [returnSuccess, setReturnSuccess] = useState(false);
  
  const [recordingModalOpen, setRecordingModalOpen] = useState(false);
  const [confirmCloseRecordingOpen, setConfirmCloseRecordingOpen] = useState(false);
  const [transcriptionText, setTranscriptionText] = useState('');
  const [isProcessingAI, setIsProcessingAI] = useState(false);
  const [aiResults, setAiResults] = useState<ConsultationRecording | null>(null);
  const [selectedAiFields, setSelectedAiFields] = useState<{
    mainComplaint: boolean;
    symptoms: boolean;
    suggestedDiagnosis: boolean;
    suggestedTreatment: boolean;
    suggestedPrescriptions: boolean;
    suggestedExams: boolean;
  }>({
    mainComplaint: true,
    symptoms: true,
    suggestedDiagnosis: true,
    suggestedTreatment: true,
    suggestedPrescriptions: true,
    suggestedExams: true,
  });
  const [editedAiResults, setEditedAiResults] = useState<Record<string, string>>({});

  useEffect(() => {
    if (aiResults) {
      const cleanAiText = (text: string | null | undefined): string => {
        if (!text) return '';
        if (Array.isArray(text)) return (text as any[]).filter(Boolean).join('\n');
        return String(text)
          .replace(/\{""\s*,?\s*"?"?\}/g, '')
          .replace(/^\s*[\[{]\s*"?|"?\s*[\]}]\s*$/g, '')
          .replace(/"\s*,\s*"/g, '\n')
          .trim();
      };
      setEditedAiResults({
        mainComplaint: cleanAiText(aiResults.mainComplaint),
        symptoms: cleanAiText(aiResults.symptoms),
        suggestedDiagnosis: cleanAiText(aiResults.suggestedDiagnosis),
        suggestedTreatment: cleanAiText(aiResults.suggestedTreatment),
        suggestedPrescriptions: cleanAiText(aiResults.suggestedPrescriptions),
        suggestedExams: cleanAiText(aiResults.suggestedExams),
      });
    }
  }, [aiResults]);
  
  // Recording credits query
  const { data: recordingCredits, refetch: refetchCredits } = useQuery<{ credits: number }>({
    queryKey: ['recording-credits'],
    queryFn: async () => {
      const response = await fetch('/api/recording-credits');
      if (!response.ok) throw new Error('Failed to fetch credits');
      return response.json();
    },
  });
  
  useEffect(() => {
    if (recordingModalTrigger > 0) {
      setRecordingModalOpen(true);
    }
  }, [recordingModalTrigger]);

  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const durationRef = useRef(0);
  const audioContextRef = useRef<AudioContext | null>(null);
  const localRecordingStreamRef = useRef<MediaStream | null>(null);
  const isRecordingRef = useRef(false);
  const remoteStreamRef = useRef<MediaStream | null>(remoteStream);
  const recordingDestinationRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const remoteGainNodeRef = useRef<GainNode | null>(null);
  const remoteSourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  useEffect(() => {
    remoteStreamRef.current = remoteStream;
    if (remoteStream) {
      const audioTracks = remoteStream.getAudioTracks();
      console.log("[Recording] Remote stream updated:", audioTracks.length, "audio tracks,",
        audioTracks.map(t => `${t.label} (${t.readyState})`).join(", "));

      if (isRecordingRef.current && audioContextRef.current && recordingDestinationRef.current) {
        const liveAudioTracks = audioTracks.filter(t => t.readyState === 'live');
        if (liveAudioTracks.length > 0) {
          console.log("[Recording] Dynamically connecting new remote audio during active recording");
          try {
            if (remoteSourceNodeRef.current) {
              try { remoteSourceNodeRef.current.disconnect(); } catch(e) {}
            }
            if (remoteGainNodeRef.current) {
              try { remoteGainNodeRef.current.disconnect(); } catch(e) {}
            }
            const newRemoteAudioStream = new MediaStream(liveAudioTracks);
            const newRemoteSource = audioContextRef.current.createMediaStreamSource(newRemoteAudioStream);
            const newRemoteGain = audioContextRef.current.createGain();
            newRemoteGain.gain.value = 2.0;
            newRemoteSource.connect(newRemoteGain);
            newRemoteGain.connect(recordingDestinationRef.current);
            remoteSourceNodeRef.current = newRemoteSource;
            remoteGainNodeRef.current = newRemoteGain;
            console.log("[Recording] Remote audio dynamically connected to recording");
          } catch (e) {
            console.error("[Recording] Failed to dynamically connect remote audio:", e);
          }
        }
      }
    } else {
      console.log("[Recording] Remote stream cleared (null)");
    }
  }, [remoteStream]);
  const onRecordingStateChangeRef = useRef(onRecordingStateChange);
  onRecordingStateChangeRef.current = onRecordingStateChange;
  const audioUrlRef = useRef<string | null>(null);
  const isProcessingAIRef = useRef(false);
  const transcriptionTextRef = useRef('');
  const aiResultsRef = useRef<any>(null);

  const notifyRecordingState = (overrides?: Partial<{isRecording: boolean; recordingDuration: number; audioUrl: string | null; isProcessingAI: boolean; transcriptionText: string; aiResults: any}>) => {
    onRecordingStateChangeRef.current?.({
      isRecording: overrides?.isRecording ?? isRecordingRef.current,
      recordingDuration: overrides?.recordingDuration ?? durationRef.current,
      audioUrl: overrides?.audioUrl ?? audioUrlRef.current,
      isProcessingAI: overrides?.isProcessingAI ?? isProcessingAIRef.current,
      transcriptionText: overrides?.transcriptionText ?? transcriptionTextRef.current,
      aiResults: overrides?.aiResults ?? aiResultsRef.current,
    });
  };
  
  // Medication autocomplete state
  const [medicationSearch, setMedicationSearch] = useState('');
  const [medicationResults, setMedicationResults] = useState<Medication[]>([]);
  const [showMedicationDropdown, setShowMedicationDropdown] = useState(false);
  const [isSearchingMeds, setIsSearchingMeds] = useState(false);
  const [showAddMedicationModal, setShowAddMedicationModal] = useState(false);
  const [newMedicationData, setNewMedicationData] = useState({
    name: '',
    activeIngredient: '',
    concentration: '',
    form: '',
  });
  const [isValidatingMedication, setIsValidatingMedication] = useState(false);
  const [validatedMedicationName, setValidatedMedicationName] = useState('');
  const medicationSearchTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const medicationSearchRef = useRef<HTMLDivElement | null>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (medicationSearchRef.current && !medicationSearchRef.current.contains(event.target as Node)) {
        setShowMedicationDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced medication search
  const searchMedications = async (query: string) => {
    if (!query.trim()) {
      setMedicationResults([]);
      setShowMedicationDropdown(false);
      setValidatedMedicationName('');
      return;
    }
    
    setIsSearchingMeds(true);
    setValidatedMedicationName('');
    try {
      const response = await fetch(`/api/medications/search?q=${encodeURIComponent(query)}`);
      if (response.ok) {
        const results = await response.json();
        setMedicationResults(results);
        setShowMedicationDropdown(true);
        
        // If no results, automatically validate with AI
        if (results.length === 0 && query.trim().length >= 3) {
          validateMedicationName(query);
        }
      }
    } catch (error) {
      console.error('Error searching medications:', error);
    } finally {
      setIsSearchingMeds(false);
    }
  };

  const handleMedicationSearchChange = (value: string) => {
    setMedicationSearch(value);
    
    if (medicationSearchTimeoutRef.current) {
      clearTimeout(medicationSearchTimeoutRef.current);
    }
    
    medicationSearchTimeoutRef.current = setTimeout(() => {
      searchMedications(value);
    }, 300);
  };

  const handleSelectMedication = async (medication: Medication) => {
    const concentrationPart = medication.concentration ? ` (${medication.concentration})` : '';
    const formPart = medication.form ? ` - ${medication.form}` : '';
    const prescriptionLine = `${medication.name}${concentrationPart}${formPart} - POSOLOGIA:\n`;
    
    const newPrescriptions = formData.prescriptions 
      ? formData.prescriptions + prescriptionLine 
      : prescriptionLine;
    
    onFormDataChange({ ...formData, prescriptions: newPrescriptions });
    
    // Increment usage count
    try {
      await fetch(`/api/medications/${medication.id}/use`, { method: 'POST' });
    } catch (error) {
      console.error('Error incrementing medication usage:', error);
    }
    
    setMedicationSearch('');
    setShowMedicationDropdown(false);
    setMedicationResults([]);
  };

  const handleOpenAddMedicationModal = () => {
    setNewMedicationData({
      name: medicationSearch,
      activeIngredient: '',
      concentration: '',
      form: '',
    });
    setValidatedMedicationName('');
    setShowMedicationDropdown(false);
    setShowAddMedicationModal(true);
    
    // Validate medication name with AI
    if (medicationSearch.trim()) {
      validateMedicationName(medicationSearch);
    }
  };

  const validateMedicationName = async (name: string) => {
    setIsValidatingMedication(true);
    try {
      const response = await fetch('/api/medications/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      if (response.ok) {
        const data = await response.json();
        setValidatedMedicationName(data.validatedName);
      }
    } catch (error) {
      console.error('Error validating medication:', error);
    } finally {
      setIsValidatingMedication(false);
    }
  };

  const handleSaveNewMedication = async () => {
    const medicationName = validatedMedicationName || newMedicationData.name;
    if (!medicationName.trim()) {
      toast({ variant: "destructive", title: "Erro", description: "Nome do medicamento é obrigatório." });
      return;
    }

    try {
      const response = await fetch('/api/medications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: medicationName,
          activeIngredient: newMedicationData.activeIngredient || null,
          concentration: newMedicationData.concentration || null,
          form: newMedicationData.form || null,
          category: null,
          isCustom: true,
        }),
      });

      if (response.ok) {
        const newMedication = await response.json();
        handleSelectMedication(newMedication);
        setShowAddMedicationModal(false);
      } else {
        toast({ variant: "destructive", title: "Erro", description: "Não foi possível adicionar o medicamento." });
      }
    } catch (error) {
      console.error('Error creating medication:', error);
      toast({ variant: "destructive", title: "Erro", description: "Erro ao salvar medicamento." });
    }
  };

  // Quick add medication - validates with AI and adds automatically
  const handleQuickAddMedication = async () => {
    const medicationName = validatedMedicationName || medicationSearch.trim();
    if (!medicationName) return;

    setIsSearchingMeds(true);
    try {
      const response = await fetch('/api/medications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: medicationName,
          activeIngredient: null,
          concentration: null,
          form: null,
          category: null,
          isCustom: true,
        }),
      });

      if (response.ok) {
        const newMedication = await response.json();
        handleSelectMedication(newMedication);
        toast({ title: "Medicamento adicionado", description: `${medicationName} foi salvo e adicionado à prescrição.` });
      }
    } catch (error) {
      console.error('Error creating medication:', error);
      toast({ variant: "destructive", title: "Erro", description: "Erro ao adicionar medicamento." });
    } finally {
      setIsSearchingMeds(false);
    }
  };

  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };
  
  const startRecording = async (directRemoteStream?: MediaStream | null) => {
    console.log("[Recording] === START RECORDING ===");
    console.log("[Recording] Direct remote stream passed:", !!directRemoteStream);
    console.log("[Recording] remoteStreamRef.current available:", !!remoteStreamRef.current);
    const effectiveRemoteStream = directRemoteStream ?? remoteStreamRef.current;
    if (effectiveRemoteStream) {
      const tracks = effectiveRemoteStream.getAudioTracks();
      console.log("[Recording] Effective remote stream audio tracks:", tracks.length,
        tracks.map(t => `${t.label} (state: ${t.readyState}, enabled: ${t.enabled})`).join(", "));
    } else {
      console.log("[Recording] No remote stream available (neither direct nor ref)");
    }
    if (isRecordingRef.current) {
      return;
    }
    if (!recordingCredits || recordingCredits.credits <= 0) {
      toast({ 
        variant: "destructive", 
        title: "Sem créditos", 
        description: "Você não possui créditos de gravação disponíveis este mês." 
      });
      return;
    }
    
    try {
      const localStream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 44100,
          channelCount: 1,
        } 
      });
      localRecordingStreamRef.current = localStream;
      
      const audioTracks = localStream.getAudioTracks();
      if (audioTracks.length === 0 || !audioTracks[0].enabled) {
        toast({ variant: "destructive", title: "Erro", description: "Nenhuma faixa de áudio detectada." });
        return;
      }
      
      let mimeType = 'audio/webm;codecs=opus';
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = 'audio/webm';
        if (!MediaRecorder.isTypeSupported(mimeType)) {
          mimeType = 'audio/ogg;codecs=opus';
          if (!MediaRecorder.isTypeSupported(mimeType)) {
            mimeType = '';
          }
        }
      }
      
      let recordingStream: MediaStream = localStream;
      
      const currentRemoteStream = effectiveRemoteStream;
      console.log("[Recording] videoCallActive:", videoCallActive, "using remote stream:", !!currentRemoteStream, 
        "(source:", directRemoteStream ? "direct from VideoCall" : "ref/prop", ")");
      if (currentRemoteStream) {
        const remoteAudioTracks = currentRemoteStream.getAudioTracks();
        console.log("[Recording] Remote audio tracks:", remoteAudioTracks.length, 
          remoteAudioTracks.map(t => `${t.label} (${t.readyState}, enabled: ${t.enabled})`).join(", "));
      }
      
      if (videoCallActive) {
        const audioContext = new AudioContext({ sampleRate: 48000 });
        audioContextRef.current = audioContext;
        if (audioContext.state === 'suspended') {
          await audioContext.resume();
        }
        const destination = audioContext.createMediaStreamDestination();
        recordingDestinationRef.current = destination;
        
        const localSource = audioContext.createMediaStreamSource(localStream);
        const localGain = audioContext.createGain();
        localGain.gain.value = 1.5;
        localSource.connect(localGain);
        localGain.connect(destination);
        
        if (currentRemoteStream) {
          const remoteAudioTracks = currentRemoteStream.getAudioTracks();
          if (remoteAudioTracks.length > 0 && remoteAudioTracks[0].readyState === 'live') {
            const remoteAudioStream = new MediaStream(remoteAudioTracks);
            const remoteSource = audioContext.createMediaStreamSource(remoteAudioStream);
            const remoteGain = audioContext.createGain();
            remoteGain.gain.value = 2.0;
            remoteSource.connect(remoteGain);
            remoteGain.connect(destination);
            remoteSourceNodeRef.current = remoteSource;
            remoteGainNodeRef.current = remoteGain;
            console.log("[Recording] Mixing local mic + remote audio for telemedicine recording");
          } else {
            console.log("[Recording] Remote audio tracks not live yet, will connect dynamically when available");
            toast({ title: "Aviso", description: "Aguardando áudio do paciente. Será incluído automaticamente quando disponível." });
          }
        } else {
          console.log("[Recording] No remote stream yet, will connect dynamically when available");
        }
        
        recordingStream = destination.stream;
      }
      
      const mediaRecorder = mimeType 
        ? new MediaRecorder(recordingStream, { mimeType, audioBitsPerSecond: 128000 })
        : new MediaRecorder(recordingStream);
      
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
          console.log(`Audio chunk received: ${event.data.size} bytes`);
        }
      };
      
      mediaRecorder.onstop = () => {
        console.log(`Recording stopped. Chunks: ${audioChunksRef.current.length}, Duration: ${durationRef.current}s`);
        
        const cleanupRecordingResources = () => {
          localRecordingStreamRef.current?.getTracks().forEach(track => track.stop());
          localRecordingStreamRef.current = null;
          try { remoteSourceNodeRef.current?.disconnect(); } catch(e) {}
          try { remoteGainNodeRef.current?.disconnect(); } catch(e) {}
          remoteSourceNodeRef.current = null;
          remoteGainNodeRef.current = null;
          recordingDestinationRef.current = null;
          if (audioContextRef.current) {
            audioContextRef.current.close();
            audioContextRef.current = null;
          }
        };
        
        if (audioChunksRef.current.length === 0) {
          console.error("No audio chunks captured!");
          toast({ variant: "destructive", title: "Erro", description: "Nenhum áudio foi capturado. Verifique seu microfone." });
          cleanupRecordingResources();
          return;
        }
        
        const actualMimeType = mediaRecorder.mimeType || 'audio/webm';
        const blob = new Blob(audioChunksRef.current, { type: actualMimeType });
        
        console.log(`Final audio blob: ${blob.size} bytes, type: ${blob.type}, chunks: ${audioChunksRef.current.length}`);
        
        if (blob.size < 1000) {
          console.error(`Audio blob too small: ${blob.size} bytes`);
          toast({ variant: "destructive", title: "Erro", description: "Áudio muito curto ou vazio. Grave por mais tempo." });
          cleanupRecordingResources();
          return;
        }
        
        const url = URL.createObjectURL(blob);
        audioUrlRef.current = url;
        setAudioBlob(blob);
        setAudioUrl(url);
        notifyRecordingState({ audioUrl: url });
        cleanupRecordingResources();
        
        const currentDuration = durationRef.current;
        console.log(`Processing audio with duration: ${currentDuration}s`);
        processAudioWithAI(blob, currentDuration);
      };
      
      mediaRecorder.onerror = (event) => {
        console.error("MediaRecorder error:", event);
        toast({ variant: "destructive", title: "Erro", description: "Erro durante a gravação." });
      };
      
      mediaRecorder.start(500);
      isRecordingRef.current = true;
      setIsRecording(true);
      setRecordingDuration(0);
      durationRef.current = 0;
      
      console.log(`Recording started with MIME type: ${mediaRecorder.mimeType}`);
      notifyRecordingState({ isRecording: true, recordingDuration: 0, audioUrl: null, isProcessingAI: false, transcriptionText: '', aiResults: null });
      
      timerIntervalRef.current = setInterval(() => {
        durationRef.current += 1;
        setRecordingDuration(durationRef.current);
        notifyRecordingState({ recordingDuration: durationRef.current });
      }, 1000);
    } catch (error) {
      console.error("Recording error:", error);
      toast({ variant: "destructive", title: "Erro", description: "Não foi possível acessar o microfone. Verifique as permissões." });
    }
  };
  
  const stopRecording = async () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    isRecordingRef.current = false;
    setIsRecording(false);
    notifyRecordingState({ isRecording: false });
  };

  const startRecordingRef = useRef<(remoteStream?: MediaStream | null) => Promise<void>>(startRecording);
  startRecordingRef.current = startRecording;
  const stopRecordingRef = useRef(stopRecording);
  stopRecordingRef.current = stopRecording;

  useEffect(() => {
    onRecordingStateChange?.({
      isRecording,
      recordingDuration,
      audioUrl,
      isProcessingAI,
      transcriptionText,
      aiResults,
    });
  }, [isRecording, recordingDuration, audioUrl, isProcessingAI, transcriptionText, aiResults]);

  useEffect(() => {
    onExposeRecordingControls?.({
      startRecording: (remoteStream?: MediaStream | null) => startRecordingRef.current(remoteStream),
      stopRecording: () => stopRecordingRef.current(),
    });
  }, [onExposeRecordingControls]);
  
  useEffect(() => {
    return () => {
      if (audioContextRef.current) {
        audioContextRef.current.close();
        audioContextRef.current = null;
      }
      if (localRecordingStreamRef.current) {
        localRecordingStreamRef.current.getTracks().forEach(track => track.stop());
        localRecordingStreamRef.current = null;
      }
    };
  }, []);
  
  const processAudioWithAI = async (blob: Blob, duration: number) => {
    isProcessingAIRef.current = true;
    setIsProcessingAI(true);
    notifyRecordingState({ isProcessingAI: true });
    try {
      const formData = new FormData();
      formData.append('audio', blob, 'recording.webm');
      if (appointment.clientId) {
        formData.append('clientId', appointment.clientId);
      }
      formData.append('appointmentId', appointment.id);
      formData.append('duration', duration.toString());
      
      const response = await fetch('/api/consultation-recordings/transcribe-audio', {
        method: 'POST',
        body: formData,
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Falha ao processar áudio');
      }
      
      const result: ConsultationRecording = await response.json();
      
      // Use one recording credit only after successful transcription
      const creditResponse = await fetch('/api/recording-credits/use', { method: 'POST' });
      if (creditResponse.ok) {
        refetchCredits();
      }
      
      transcriptionTextRef.current = result.transcription || '';
      aiResultsRef.current = result;
      setTranscriptionText(result.transcription || '');
      setAiResults(result);
      notifyRecordingState({ transcriptionText: result.transcription || '', aiResults: result });
    } catch (error: any) {
      console.error('Error processing audio:', error);
      toast({ variant: "destructive", title: "Erro", description: error.message || "Falha ao processar o áudio." });
    } finally {
      isProcessingAIRef.current = false;
      setIsProcessingAI(false);
      notifyRecordingState({ isProcessingAI: false });
    }
  };
  
  const resetRecording = () => {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
    audioUrlRef.current = null;
    setAudioBlob(null);
    setAudioUrl(null);
    setRecordingDuration(0);
    durationRef.current = 0;
    notifyRecordingState({ audioUrl: null, recordingDuration: 0 });
  };
  
  const doctor = teamMembers.find(m => m.name === appointment.doctor);
  
  let returnDuration = 30;
  if (doctor?.specialtyDurations) {
    try {
      const durations = JSON.parse(doctor.specialtyDurations);
      if (appointment.specialty && durations[appointment.specialty]) {
        returnDuration = durations[appointment.specialty];
      }
    } catch {}
  }
  
  const { data: availability = [], isLoading: loadingAvailability } = useQuery<{ time: string; available: boolean }[]>({
    queryKey: ['availability', doctor?.id, returnDate, returnDuration],
    queryFn: async () => {
      if (!doctor) return [];
      const response = await fetch(`/api/availability?doctorId=${doctor.id}&date=${returnDate}&duration=${returnDuration}`);
      if (!response.ok) return [];
      return response.json();
    },
    enabled: !!doctor && returnModalOpen,
  });
  
  const availableSlots = availability.filter(slot => {
    if (!slot.available) return false;
    if (returnDate === format(new Date(), 'yyyy-MM-dd')) {
      const now = new Date();
      const [h, m] = slot.time.split(':').map(Number);
      if (h < now.getHours() || (h === now.getHours() && m <= now.getMinutes())) return false;
    }
    return true;
  });
  
  const createReturnMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
      onFormDataChange({ ...formData, returnDate: returnDate });
      setReturnSuccess(true);
      setTimeout(() => {
        setReturnSuccess(false);
        setReturnModalOpen(false);
      }, 2000);
    },
  });
  
  const handleScheduleReturn = () => {
    if (!returnDate || !returnTime || !doctor) return;
    createReturnMutation.mutate({
      patientName: appointment.patientName,
      patientPhone: appointment.patientPhone,
      clientId: appointment.clientId,
      date: returnDate,
      time: returnTime,
      duration: returnDuration,
      type: 'follow-up',
      status: 'scheduled',
      notes: `Retorno${returnPaymentType === 'exempt' ? ' (Isento)' : ''} - consulta anterior em ${format(parseISO(appointment.date), "dd/MM/yyyy")}`,
      doctor: appointment.doctor,
      specialty: appointment.specialty,
      paymentType: returnPaymentType === 'exempt' ? 'courtesy' : appointment.paymentType,
      paymentAmount: returnPaymentType === 'exempt' ? '0' : undefined,
      paymentStatus: returnPaymentType === 'exempt' ? 'paid' : 'pending',
    });
  };

  const handleProcessWithAI = async () => {
    if (!transcriptionText.trim()) {
      toast({ variant: "destructive", title: "Erro", description: "Digite ou cole uma transcrição." });
      return;
    }
    
    isProcessingAIRef.current = true;
    setIsProcessingAI(true);
    notifyRecordingState({ isProcessingAI: true });
    try {
      const createRes = await fetch("/api/consultation-recordings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appointmentId: appointment.id,
          clientId: appointment.clientId,
          transcription: transcriptionText,
          status: "pending",
        }),
      });
      
      if (!createRes.ok) throw new Error("Falha ao criar registro");
      const recording = await createRes.json();
      
      const transcribeRes = await fetch(`/api/consultation-recordings/${recording.id}/transcribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transcription: transcriptionText }),
      });
      
      if (!transcribeRes.ok) throw new Error("Falha ao processar com IA");
      const result: ConsultationRecording = await transcribeRes.json();
      
      aiResultsRef.current = result;
      setAiResults(result);
      notifyRecordingState({ aiResults: result });
    } catch (error) {
      toast({ variant: "destructive", title: "Erro", description: "Falha ao processar transcrição." });
    } finally {
      isProcessingAIRef.current = false;
      setIsProcessingAI(false);
      notifyRecordingState({ isProcessingAI: false });
    }
  };

  const [isApplyingSuggestions, setIsApplyingSuggestions] = useState(false);
  
  // atestadoDias is now synced via formData.certificateDays
  const [atestadoCID, setAtestadoCID] = useState<string>('');
  const [atestadoDataInicio, setAtestadoDataInicio] = useState<string>(format(new Date(), 'yyyy-MM-dd'));
  const [atestadoTipo, setAtestadoTipo] = useState<'afastamento' | 'comparecimento'>('afastamento');
  const [atestadoHoraInicio] = useState<string>(() => appointment?.time || format(new Date(), 'HH:mm'));

  useEffect(() => {
    if (activeSubMenu === 'declaracao') {
      setAtestadoTipo('comparecimento');
    }
  }, [activeSubMenu]);
  
  // Tipo de Receita conforme Portaria SVS/MS nº 344/98 (ANVISA)
  const [prescricaoTipo, setPrescricaoTipo] = useState<'simples' | 'controle_especial' | 'receita_b' | 'receita_a'>('simples');
  const [prescricaoModalOpen, setPrescricaoModalOpen] = useState(false);

  const fetchDoctorSignature = async (doctorTeamMemberId: string): Promise<string | null> => {
    try {
      const res = await fetch(`/api/signatures/me?teamMemberId=${doctorTeamMemberId}`);
      if (!res.ok) return null;
      const data = await res.json();
      return data.signatureData || null;
    } catch {
      return null;
    }
  };

  const generateVerificationCode = (): string => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  const generateSha256Hash = async (data: string): Promise<string> => {
    const encoder = new TextEncoder();
    const buffer = encoder.encode(data);
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  };

  const addSignatureAndSeal = async (
    doc: jsPDF,
    y: number,
    doctorName: string,
    doctor: TeamMember | undefined,
    signatureData: string | null,
    verificationCode: string,
    appointmentSpecialty?: string
  ): Promise<number> => {
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 20;

    if (signatureData) {
      try {
        const sigWidth = 60;
        const sigHeight = 30;
        doc.addImage(signatureData, 'PNG', pageWidth / 2 - sigWidth / 2, y - sigHeight, sigWidth, sigHeight);
      } catch (e) {
        console.error('Error adding signature image:', e);
      }
    }

    doc.setDrawColor(0);
    doc.line(pageWidth / 2 - 40, y, pageWidth / 2 + 40, y);
    y += 5;
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text("Assinatura Eletrônica", pageWidth / 2, y, { align: "center" });
    y += 6;
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text(doctorName || '-', pageWidth / 2, y, { align: "center" });
    y += 5;

    if (appointmentSpecialty) {
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.text(appointmentSpecialty, pageWidth / 2, y, { align: "center" });
      y += 5;
    }

    if (doctor?.crm) {
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      const ufText = doctor.crmUf ? `/${doctor.crmUf}` : '';
      doc.text(`CRM: ${doctor.crm}${ufText}`, pageWidth / 2, y, { align: "center" });
      y += 5;
    }

    y += 10;

    doc.setDrawColor(100);
    doc.setLineWidth(0.3);
    const sealWidth = 170;
    const sealX = pageWidth / 2 - sealWidth / 2;
    doc.roundedRect(sealX, y, sealWidth, 22, 2, 2);

    y += 6;
    doc.setFontSize(7);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(80);
    doc.text("DOCUMENTO ASSINADO ELETRONICAMENTE", pageWidth / 2, y, { align: "center" });
    y += 4;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5);
    doc.text(`Código de Verificação: ${verificationCode}`, pageWidth / 2, y, { align: "center" });
    y += 3.5;
    doc.text(`Assinado em: ${format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}`, pageWidth / 2, y, { align: "center" });
    y += 3.5;
    doc.text(`Verifique a autenticidade em: ${window.location.origin}/verificar-assinatura`, pageWidth / 2, y, { align: "center" });
    doc.setTextColor(0);

    return y + 10;
  };

  const registerSignedDocument = async (params: {
    medicalDocumentId?: string;
    teamMemberId: string;
    doctorName: string;
    crm?: string;
    crmUf?: string;
    patientName?: string;
    documentType: string;
    pdfBase64: string;
    verificationCode: string;
  }) => {
    try {
      const hash = await generateSha256Hash(params.pdfBase64);
      await fetch("/api/signed-documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          medicalDocumentId: params.medicalDocumentId || null,
          teamMemberId: params.teamMemberId,
          doctorName: params.doctorName,
          crm: params.crm || null,
          crmUf: params.crmUf || null,
          patientName: params.patientName || null,
          documentType: params.documentType,
          hashSha256: hash,
          verificationCode: params.verificationCode,
          signatureProvider: 'internal',
          signatureLevel: 'simple',
        }),
      });
    } catch (error) {
      console.error('Error registering signed document:', error);
    }
  };

  const generateAtestadoPDF = async () => {
    if (!client) {
      toast({ variant: "destructive", title: "Erro", description: "Paciente não vinculado ao cadastro." });
      return;
    }
    if (!appointment) {
      toast({ variant: "destructive", title: "Erro", description: "Nenhum atendimento selecionado." });
      return;
    }
    
    try {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 20;
    let y = 25;
    
    if (clinicData) {
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(0);
      doc.text(clinicData.name || '', pageWidth / 2, y, { align: "center" });
      y += 5;
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      const clinicAddress = [
        clinicData.address,
        clinicData.addressNumber ? `Nº ${clinicData.addressNumber}` : null,
        clinicData.city,
        clinicData.state
      ].filter(Boolean).join(', ');
      if (clinicAddress) {
        doc.text(clinicAddress, pageWidth / 2, y, { align: "center" });
        y += 4;
      }
      if (clinicData.phone) {
        doc.text(`Tel: ${clinicData.phone}`, pageWidth / 2, y, { align: "center" });
        y += 4;
      }
      if (clinicData.cnpj) {
        doc.text(`CNPJ: ${clinicData.cnpj}`, pageWidth / 2, y, { align: "center" });
        y += 4;
      }
      y += 6;
    }
    
    const isComparecimento = atestadoTipo === 'comparecimento';
    const titulo = isComparecimento ? "ATESTADO DE COMPARECIMENTO" : "ATESTADO MÉDICO";
    
    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.text(titulo, pageWidth / 2, y, { align: "center" });
    y += 12;
    
    doc.setDrawColor(0);
    doc.line(margin, y, pageWidth - margin, y);
    y += 10;
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    
    const patientName = client.fullName || appointment.patientName || '-';
    const patientCPF = client.cpf || '-';
    const patientBirth = client.birthDate ? format(parseISO(client.birthDate), "dd/MM/yyyy", { locale: ptBR }) : '-';
    const days = parseInt(formData.certificateDays) || 1;
    const startDate = atestadoDataInicio ? format(parseISO(atestadoDataInicio), "dd/MM/yyyy", { locale: ptBR }) : format(new Date(), "dd/MM/yyyy", { locale: ptBR });
    
    doc.text(`Paciente: ${patientName}`, margin, y);
    y += 7;
    doc.text(`CPF: ${patientCPF}`, margin, y);
    doc.text(`Data de Nascimento: ${patientBirth}`, pageWidth / 2, y);
    y += 15;
    
    doc.setDrawColor(200);
    doc.line(margin, y, pageWidth - margin, y);
    y += 15;
    
    const genderPrefix = client.gender === 'female' ? 'a' : 'o';
    const genderTitle = client.gender === 'female' ? 'a' : 'o';
    const consultaTipo = recordType === 'psicologia' ? 'consulta psicológica' : 'consulta médica';
    
    let mainText: string;
    if (isComparecimento) {
      const horaFim = format(new Date(), 'HH:mm');
      const horaTexto = `das ${atestadoHoraInicio} às ${horaFim}`;
      mainText = `Atesto para os devidos fins que ${genderPrefix} Sr${genderTitle}. ${patientName.toUpperCase()} compareceu a esta unidade de saúde no dia ${startDate} ${horaTexto}, para ${consultaTipo}.`;
    } else {
      mainText = `Atesto para os devidos fins que ${genderPrefix} Sr${genderTitle}. ${patientName.toUpperCase()} necessita de afastamento de suas atividades por ${days} (${days === 1 ? 'um' : days <= 10 ? ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'][days] : days}) dia${days > 1 ? 's' : ''}, a partir de ${startDate}, por motivos de saúde.`;
    }
    
    const splitText = doc.splitTextToSize(mainText, pageWidth - margin * 2);
    doc.text(splitText, margin, y);
    y += splitText.length * 7 + 10;
    
    if (!isComparecimento && atestadoCID.trim()) {
      doc.text(`CID: ${atestadoCID}`, margin, y);
      y += 10;
    }
    
    y += 20;
    
    const currentDate = format(new Date(), "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
    doc.text(`Local e Data: ___________________, ${currentDate}`, margin, y);
    y += 30;
    
    const doctor = teamMembers.find(m => m.name === appointment.doctor);
    const signatureData = doctor ? await fetchDoctorSignature(doctor.id) : null;
    const verificationCode = generateVerificationCode();

    y += 30;
    y = await addSignatureAndSeal(doc, y, appointment.doctor || '-', doctor, signatureData, verificationCode, appointment.specialty || undefined);
    
    const tipoArquivo = isComparecimento ? 'comparecimento' : 'atestado';
    const fileName = `${tipoArquivo}_${patientName.replace(/\s+/g, '_')}_${format(new Date(), 'ddMMyyyy')}.pdf`;
    doc.save(fileName);
    
    const pdfBase64 = doc.output('datauristring').split(',')[1];
    
    const docName = isComparecimento 
      ? `Atestado de Comparecimento - ${format(new Date(), "dd/MM/yyyy", { locale: ptBR })}`
      : `Atestado Médico - ${format(new Date(), "dd/MM/yyyy", { locale: ptBR })}`;
    
    const docDescription = isComparecimento
      ? `Comparecimento em ${startDate}${atestadoHoraInicio ? ` às ${atestadoHoraInicio}` : ''}`
      : `Atestado de ${days} dia${days > 1 ? 's' : ''} a partir de ${startDate}${atestadoCID ? ` - CID: ${atestadoCID}` : ''}`;
    
    try {
      await fetch("/api/medical-documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: client.id,
          appointmentId: appointment.id,
          name: docName,
          type: "atestado",
          description: docDescription,
          fileName,
          mimeType: "application/pdf",
          fileData: pdfBase64,
          doctorId: user?.id,
          doctorName: appointment.doctor,
          documentDate: format(new Date(), "yyyy-MM-dd"),
        }),
      });
      queryClient.invalidateQueries({ queryKey: ["/api/medical-documents", client.id] });
    } catch (saveError) {
      console.error('Erro ao salvar atestado nos documentos:', saveError);
    }

    if (doctor) {
      await registerSignedDocument({
        teamMemberId: doctor.id,
        doctorName: appointment.doctor || '-',
        crm: doctor.crm || undefined,
        crmUf: doctor.crmUf || undefined,
        patientName: patientName,
        documentType: 'atestado',
        pdfBase64,
        verificationCode,
      });
    }
    
    } catch (error) {
      console.error('Erro ao gerar atestado PDF:', error);
      toast({ variant: "destructive", title: "Erro", description: "Falha ao gerar o atestado PDF." });
    }
  };

  // Configurações de tipos de receita conforme Portaria SVS/MS nº 344/98 (ANVISA)
  const PRESCRIPTION_TYPES = {
    simples: {
      titulo: 'RECEITUÁRIO MÉDICO',
      subtitulo: 'Receita Simples',
      cor: '#000000',
      requiresCpfMedico: false,
      requiresEnderecoPatient: false,
      descricao: 'Medicamentos não controlados e tarja vermelha sem retenção',
      vias: 1,
      retencao: false,
    },
    controle_especial: {
      titulo: 'RECEITA DE CONTROLE ESPECIAL',
      subtitulo: 'Em 2 (duas) vias - 1ª via: Farmácia / 2ª via: Paciente',
      cor: '#000000',
      requiresCpfMedico: true,
      requiresEnderecoPatient: true,
      descricao: 'Medicamentos Lista C (antidepressivos, anticonvulsivantes)',
      vias: 2,
      retencao: true,
    },
    receita_b: {
      titulo: 'RECEITA B',
      subtitulo: 'NOTIFICAÇÃO DE RECEITA "B" - PSICOTRÓPICOS',
      cor: '#1e40af', // Azul
      requiresCpfMedico: true,
      requiresEnderecoPatient: true,
      descricao: 'Medicamentos Lista B1/B2 (benzodiazepínicos, estimulantes)',
      vias: 1,
      retencao: true,
    },
    receita_a: {
      titulo: 'RECEITA A',
      subtitulo: 'NOTIFICAÇÃO DE RECEITA "A" - ENTORPECENTES',
      cor: '#ca8a04', // Amarelo/Dourado
      requiresCpfMedico: true,
      requiresEnderecoPatient: true,
      descricao: 'Medicamentos Lista A1/A2/A3 (morfina, fentanil, metadona)',
      vias: 1,
      retencao: true,
    },
  };

  const generatePrescriptionPDF = async () => {
    if (!client) {
      toast({ variant: "destructive", title: "Erro", description: "Paciente não vinculado ao cadastro." });
      return;
    }
    if (!appointment) {
      toast({ variant: "destructive", title: "Erro", description: "Nenhum atendimento selecionado." });
      return;
    }
    if (!formData.prescriptions?.trim()) {
      toast({ variant: "destructive", title: "Erro", description: "Nenhuma prescrição para gerar." });
      return;
    }
    
    const doctor = teamMembers.find(m => m.name === appointment.doctor);
    const config = PRESCRIPTION_TYPES[prescricaoTipo];
    
    // Validações específicas por tipo de receita
    if (config.requiresCpfMedico && !doctor?.cpf) {
      toast({ 
        variant: "destructive", 
        title: "CPF do Médico Obrigatório", 
        description: `Este tipo de receita (${config.subtitulo}) exige o CPF do médico. Por favor, cadastre o CPF em Equipe.` 
      });
      return;
    }
    
    if (config.requiresEnderecoPatient && !client.address) {
      toast({ 
        variant: "destructive", 
        title: "Endereço do Paciente Obrigatório", 
        description: `Este tipo de receita exige o endereço completo do paciente.` 
      });
      return;
    }
    
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 20;
      let y = 25;
      
      // Cor de fundo para receitas especiais (simulado com borda colorida)
      if (prescricaoTipo === 'receita_b' || prescricaoTipo === 'receita_a') {
        doc.setDrawColor(config.cor);
        doc.setLineWidth(3);
        doc.rect(10, 10, pageWidth - 20, doc.internal.pageSize.getHeight() - 20);
        doc.setLineWidth(0.5);
      }
      
      // Cabeçalho da Clínica
      if (clinicData) {
        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(0);
        doc.text(clinicData.name || '', pageWidth / 2, y, { align: "center" });
        y += 5;
        
        doc.setFontSize(8);
        doc.setFont("helvetica", "normal");
        const clinicAddress = [
          clinicData.address,
          clinicData.addressNumber ? `Nº ${clinicData.addressNumber}` : null,
          clinicData.city,
          clinicData.state
        ].filter(Boolean).join(', ');
        if (clinicAddress) {
          doc.text(clinicAddress, pageWidth / 2, y, { align: "center" });
          y += 4;
        }
        if (clinicData.phone) {
          doc.text(`Tel: ${clinicData.phone}`, pageWidth / 2, y, { align: "center" });
          y += 4;
        }
        if (clinicData.cnpj) {
          doc.text(`CNPJ: ${clinicData.cnpj}`, pageWidth / 2, y, { align: "center" });
          y += 4;
        }
        y += 6;
      }
      
      // Título
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(config.cor);
      doc.text(config.titulo, pageWidth / 2, y, { align: "center" });
      y += 8;
      
      // Subtítulo
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.text(config.subtitulo, pageWidth / 2, y, { align: "center" });
      doc.setTextColor(0);
      y += 12;
      
      doc.setDrawColor(0);
      doc.line(margin, y, pageWidth - margin, y);
      y += 10;
      
      // Dados do Paciente
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text("IDENTIFICAÇÃO DO PACIENTE", margin, y);
      y += 8;
      
      doc.setFont("helvetica", "normal");
      const patientName = client.fullName || appointment.patientName || '-';
      const patientCPF = client.cpf || '-';
      const patientBirth = client.birthDate ? format(parseISO(client.birthDate), "dd/MM/yyyy", { locale: ptBR }) : '-';
      
      doc.text(`Nome Completo: ${patientName.toUpperCase()}`, margin, y);
      y += 6;
      doc.text(`CPF: ${patientCPF}`, margin, y);
      y += 5;
      doc.text(`Data de Nascimento: ${patientBirth}`, margin, y);
      y += 6;
      
      // Endereço (obrigatório para controle especial, receita B e A)
      if (config.requiresEnderecoPatient) {
        const enderecoCompleto = [
          client.address,
          client.addressNumber ? `Nº ${client.addressNumber}` : null,
          client.city,
          client.state,
          client.zipCode ? `CEP: ${client.zipCode}` : null
        ].filter(Boolean).join(' - ') || '-';
        doc.text(`Endereço: ${enderecoCompleto}`, margin, y);
        y += 6;
      }
      
      y += 6;
      doc.setDrawColor(200);
      doc.line(margin, y, pageWidth - margin, y);
      y += 10;
      
      // Prescrição
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text("PRESCRIÇÃO:", margin, y);
      y += 10;
      
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      
      const prescriptionLines = formData.prescriptions.split('\n');
      let prescNumber = 1;
      prescriptionLines.forEach((line) => {
        if (line.trim()) {
          const cleanLine = line.trim().replace(/^\d+[\.\)]\s*/, '');
          const splitLine = doc.splitTextToSize(`${prescNumber}. ${cleanLine}`, pageWidth - margin * 2);
          doc.text(splitLine, margin, y);
          y += splitLine.length * 6 + 4;
          prescNumber++;
          
          // Verificar se precisa de nova página
          if (y > 240) {
            doc.addPage();
            y = 30;
          }
        }
      });
      
      y += 15;
      
      if (config.retencao) {
        y += 5;
        doc.setFontSize(8);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(180, 0, 0);
        if (config.vias === 2) {
          doc.text("* Este receituário deve ser emitido em 2 (duas) vias:", margin, y);
          y += 4;
          doc.setFont("helvetica", "normal");
          doc.text("1ª via: Retida pela farmácia | 2ª via: Devolvida ao paciente com carimbo", margin, y);
          y += 5;
        } else {
          doc.text("* Receita com retenção obrigatória pela farmácia.", margin, y);
          y += 5;
        }
        if (config.requiresCpfMedico) {
          doc.setFont("helvetica", "normal");
          doc.text("* CPF do prescritor obrigatório conforme legislação sanitária vigente.", margin, y);
          y += 5;
        }
        doc.setTextColor(0);
        y += 5;
      }
      
      // Data e Local
      const currentDate = format(new Date(), "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
      const localClinica = clinicData?.city || '';
      doc.text(`${localClinica}${localClinica ? ', ' : ''}${currentDate}`, margin, y);
      y += 25;
      
      const isControlada = prescricaoTipo === 'receita_b' || prescricaoTipo === 'receita_a';
      let verificationCode = '';

      if (isControlada) {
        doc.setDrawColor(0);
        doc.line(pageWidth / 2 - 40, y, pageWidth / 2 + 40, y);
        y += 5;
        doc.setFontSize(9);
        doc.setFont("helvetica", "normal");
        doc.text("Assinatura e Carimbo do Médico(a)", pageWidth / 2, y, { align: "center" });
        y += 7;
        doc.setFontSize(10);
        doc.setFont("helvetica", "bold");
        doc.text(appointment.doctor || '-', pageWidth / 2, y, { align: "center" });
        y += 5;
        if (doctor?.crm) {
          doc.setFontSize(9);
          doc.setFont("helvetica", "normal");
          doc.text(`CRM: ${doctor.crm}${doctor.crmUf ? `/${doctor.crmUf}` : ''}`, pageWidth / 2, y, { align: "center" });
          y += 5;
        }
        if (doctor?.cpf) {
          doc.text(`CPF: ${doctor.cpf}`, pageWidth / 2, y, { align: "center" });
          y += 5;
        }
        y += 10;
        doc.setFontSize(7);
        doc.setFont("helvetica", "italic");
        doc.setTextColor(120);
        doc.text("Receita controlada - requer assinatura manuscrita ou certificado digital ICP-Brasil (Portaria SVS/MS nº 344/98)", pageWidth / 2, y, { align: "center" });
        doc.setTextColor(0);
      } else {
        const signatureData = doctor ? await fetchDoctorSignature(doctor.id) : null;
        verificationCode = generateVerificationCode();
        y += 30;
        y = await addSignatureAndSeal(doc, y, appointment.doctor || '-', doctor, signatureData, verificationCode, appointment.specialty || undefined);
      }
      
      // Tipo de receita para nome do arquivo
      const tipoLabel = {
        simples: 'simples',
        controle_especial: 'controle_especial',
        receita_b: 'receita_B_azul',
        receita_a: 'receita_A_amarela'
      };
      
      const fileName = `receita_${tipoLabel[prescricaoTipo]}_${patientName.replace(/\s+/g, '_')}_${format(new Date(), 'ddMMyyyy')}.pdf`;
      doc.save(fileName);
      
      const pdfBase64 = doc.output('datauristring').split(',')[1];
      
      try {
        await fetch("/api/medical-documents", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId: client.id,
            appointmentId: appointment.id,
            name: `${config.titulo} - ${format(new Date(), "dd/MM/yyyy", { locale: ptBR })}`,
            type: "receituario",
            description: `${config.descricao} - emitida em ${currentDate}`,
            fileName,
            mimeType: "application/pdf",
            fileData: pdfBase64,
            doctorId: user?.id,
            doctorName: appointment.doctor,
            documentDate: format(new Date(), "yyyy-MM-dd"),
          }),
        });
        queryClient.invalidateQueries({ queryKey: ["/api/medical-documents", client.id] });
      } catch (saveError) {
        console.error('Erro ao salvar receituário nos documentos:', saveError);
      }

      if (!isControlada && doctor) {
        await registerSignedDocument({
          teamMemberId: doctor.id,
          doctorName: appointment.doctor || '-',
          crm: doctor.crm || undefined,
          crmUf: doctor.crmUf || undefined,
          patientName: patientName,
          documentType: 'receituario',
          pdfBase64,
          verificationCode,
        });
      }
      
      setPrescricaoModalOpen(false);
    } catch (error) {
      console.error('Erro ao gerar receituário PDF:', error);
      toast({ variant: "destructive", title: "Erro", description: "Falha ao gerar o receituário PDF." });
    }
  };

  const generateExamRequestPDF = async () => {
    if (!client) {
      toast({ variant: "destructive", title: "Erro", description: "Paciente não vinculado ao cadastro." });
      return;
    }
    if (!appointment) {
      toast({ variant: "destructive", title: "Erro", description: "Nenhum atendimento selecionado." });
      return;
    }
    if (!formData.examRequests?.trim()) {
      toast({ variant: "destructive", title: "Erro", description: "Nenhum exame solicitado para gerar." });
      return;
    }
    
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 20;
      let y = 25;
      
      if (clinicData) {
        doc.setFontSize(12);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(0);
        doc.text(clinicData.name || '', pageWidth / 2, y, { align: "center" });
        y += 5;
        doc.setFontSize(8);
        doc.setFont("helvetica", "normal");
        const clinicAddress = [
          clinicData.address,
          clinicData.addressNumber ? `Nº ${clinicData.addressNumber}` : null,
          clinicData.city,
          clinicData.state
        ].filter(Boolean).join(', ');
        if (clinicAddress) {
          doc.text(clinicAddress, pageWidth / 2, y, { align: "center" });
          y += 4;
        }
        if (clinicData.phone) {
          doc.text(`Tel: ${clinicData.phone}`, pageWidth / 2, y, { align: "center" });
          y += 4;
        }
        if (clinicData.cnpj) {
          doc.text(`CNPJ: ${clinicData.cnpj}`, pageWidth / 2, y, { align: "center" });
          y += 4;
        }
        y += 6;
      }
      
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.text("SOLICITAÇÃO DE EXAMES", pageWidth / 2, y, { align: "center" });
      y += 12;
      
      doc.setDrawColor(0);
      doc.line(margin, y, pageWidth - margin, y);
      y += 10;
      
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      
      const patientName = client.fullName || appointment.patientName || '-';
      const patientCPF = client.cpf || '-';
      const patientBirth = client.birthDate ? format(parseISO(client.birthDate), "dd/MM/yyyy", { locale: ptBR }) : '-';
      
      doc.text(`Paciente: ${patientName}`, margin, y);
      y += 7;
      doc.text(`CPF: ${patientCPF}`, margin, y);
      doc.text(`Data de Nascimento: ${patientBirth}`, pageWidth / 2, y);
      y += 15;
      
      doc.setDrawColor(200);
      doc.line(margin, y, pageWidth - margin, y);
      y += 15;
      
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text("Solicito a realização dos seguintes exames:", margin, y);
      y += 10;
      
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      
      const examLines = formData.examRequests.split('\n');
      let examNumber = 1;
      examLines.forEach((line) => {
        if (line.trim()) {
          // Remove existing number prefix if present (e.g., "1. " or "1) ")
          const cleanLine = line.trim().replace(/^\d+[\.\)]\s*/, '');
          const splitLine = doc.splitTextToSize(`${examNumber}. ${cleanLine}`, pageWidth - margin * 2);
          doc.text(splitLine, margin, y);
          y += splitLine.length * 6 + 4;
          examNumber++;
          if (y > 240) {
            doc.addPage();
            y = 30;
          }
        }
      });
      
      y += 10;
      
      doc.setFontSize(9);
      doc.setFont("helvetica", "italic");
      doc.text("Indicação clínica: Avaliação diagnóstica conforme anamnese.", margin, y);
      y += 20;
      
      const currentDate = format(new Date(), "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
      doc.setFont("helvetica", "normal");
      doc.text(`Local e Data: ___________________, ${currentDate}`, margin, y);
      y += 30;
      
      const doctor = teamMembers.find(m => m.name === appointment.doctor);
      const signatureData = doctor ? await fetchDoctorSignature(doctor.id) : null;
      const verificationCode = generateVerificationCode();

      y += 30;
      y = await addSignatureAndSeal(doc, y, appointment.doctor || '-', doctor, signatureData, verificationCode, appointment.specialty || undefined);
      
      const fileName = `solicitacao_exames_${patientName.replace(/\s+/g, '_')}_${format(new Date(), 'ddMMyyyy')}.pdf`;
      doc.save(fileName);
      
      const pdfBase64 = doc.output('datauristring').split(',')[1];
      
      try {
        await fetch("/api/medical-documents", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            clientId: client.id,
            appointmentId: appointment.id,
            name: `Solicitação de Exames - ${format(new Date(), "dd/MM/yyyy", { locale: ptBR })}`,
            type: "solicitacao_exames",
            description: `Exames solicitados em ${currentDate}`,
            fileName,
            mimeType: "application/pdf",
            fileData: pdfBase64,
            doctorId: user?.id,
            doctorName: appointment.doctor,
            documentDate: format(new Date(), "yyyy-MM-dd"),
          }),
        });
        queryClient.invalidateQueries({ queryKey: ["/api/medical-documents", client.id] });
      } catch (saveError) {
        console.error('Erro ao salvar solicitação de exames nos documentos:', saveError);
      }

      if (doctor) {
        await registerSignedDocument({
          teamMemberId: doctor.id,
          doctorName: appointment.doctor || '-',
          crm: doctor.crm || undefined,
          crmUf: doctor.crmUf || undefined,
          patientName: patientName,
          documentType: 'solicitacao_exames',
          pdfBase64,
          verificationCode,
        });
      }
      
    } catch (error) {
      console.error('Erro ao gerar solicitação de exames PDF:', error);
      toast({ variant: "destructive", title: "Erro", description: "Falha ao gerar a solicitação de exames PDF." });
    }
  };
  
  const handleApplyToForm = async () => {
    if (!aiResults) return;
    
    const cleanAiText = (text: string | null | undefined): string => {
      if (!text) return '';
      if (Array.isArray(text)) return (text as any[]).filter(Boolean).join('\n');
      return String(text)
        .replace(/\{""\s*,?\s*"?"?\}/g, '')
        .replace(/^\s*[\[{]\s*"?|"?\s*[\]}]\s*$/g, '')
        .replace(/"\s*,\s*"/g, '\n')
        .trim();
    };
    
    const results = {
      ...aiResults,
      mainComplaint: editedAiResults.mainComplaint || aiResults.mainComplaint,
      symptoms: editedAiResults.symptoms || aiResults.symptoms,
      suggestedDiagnosis: editedAiResults.suggestedDiagnosis || aiResults.suggestedDiagnosis,
      suggestedTreatment: editedAiResults.suggestedTreatment || aiResults.suggestedTreatment,
      suggestedPrescriptions: editedAiResults.suggestedPrescriptions || aiResults.suggestedPrescriptions,
      suggestedExams: editedAiResults.suggestedExams || aiResults.suggestedExams,
    };
    
    const newData: Partial<AttendanceFormData> = {};
    
    if (selectedAiFields.mainComplaint && results.mainComplaint) {
      newData.mainComplaint = cleanAiText(results.mainComplaint);
    }
    
    if (selectedAiFields.symptoms && results.symptoms) {
      newData.historyPresentIllness = cleanAiText(results.symptoms);
    }
    
    if (selectedAiFields.suggestedDiagnosis && results.suggestedDiagnosis) {
      newData.diagnosis = cleanAiText(results.suggestedDiagnosis);
    }
    
    if (selectedAiFields.suggestedTreatment && results.suggestedTreatment) {
      newData.treatmentPlan = cleanAiText(results.suggestedTreatment);
    }
    
    if (selectedAiFields.suggestedPrescriptions && results.suggestedPrescriptions) {
      const currentPrescriptions = formData.prescriptions || '';
      const cleaned = cleanAiText(results.suggestedPrescriptions);
      newData.prescriptions = currentPrescriptions 
        ? `${currentPrescriptions}\n${cleaned}` 
        : cleaned;
    }
    
    if (selectedAiFields.suggestedExams && results.suggestedExams) {
      const currentExams = formData.examRequests || '';
      const cleaned = cleanAiText(results.suggestedExams);
      newData.examRequests = currentExams 
        ? `${currentExams}\n${cleaned}` 
        : cleaned;
    }
    
    if (onApplyAISuggestions) {
      setIsApplyingSuggestions(true);
      try {
        await onApplyAISuggestions(newData);
        setRecordingModalOpen(false);
        setTranscriptionText('');
        setAiResults(null);
        setSelectedAiFields({
          mainComplaint: true,
          symptoms: true,
          suggestedDiagnosis: true,
          suggestedTreatment: true,
          suggestedPrescriptions: true,
          suggestedExams: true,
        });
      } catch (error) {
        toast({ variant: "destructive", title: "Erro", description: "Falha ao salvar os dados no prontuário." });
      } finally {
        setIsApplyingSuggestions(false);
      }
    } else {
      onFormDataChange({
        ...formData,
        ...newData,
      });
      setRecordingModalOpen(false);
      setTranscriptionText('');
      setAiResults(null);
      setSelectedAiFields({
        mainComplaint: true,
        symptoms: true,
        suggestedDiagnosis: true,
        suggestedTreatment: true,
        suggestedPrescriptions: true,
        suggestedExams: true,
      });
    }
  };

  const { data: existingRecord, isLoading: loadingRecord } = useQuery<AttendanceRecord>({
    queryKey: ["/api/attendance-records", appointment.id],
    queryFn: async () => {
      const res = await fetch(`/api/attendance-records/${appointment.id}`);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    retry: false,
  });

  const updateStartedAtMutation = useMutation({
    mutationFn: async ({ id, startedAt }: { id: string; startedAt: Date }) => {
      const res = await fetch(`/api/attendance-records/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ startedAt }),
      });
      if (!res.ok) throw new Error('Failed to update startedAt');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/attendance-records", appointment.id] });
    },
  });

  React.useEffect(() => {
    if (existingRecord) {
      onAttendanceIdChange(existingRecord.id);
      // Note: formData is managed by parent component - don't overwrite here
      
      if (isInProgress && existingRecord.id && !existingRecord.startedAt) {
        updateStartedAtMutation.mutate({ id: existingRecord.id, startedAt: new Date() });
      }
    }
  }, [existingRecord, onAttendanceIdChange, isInProgress]);

  // Calculate patient age from birthDate
  const patientAge = useMemo(() => {
    if (!client?.birthDate) return null;
    const birth = new Date(client.birthDate);
    const today = new Date();
    let years = today.getFullYear() - birth.getFullYear();
    let months = today.getMonth() - birth.getMonth();
    if (months < 0 || (months === 0 && today.getDate() < birth.getDate())) {
      years--;
      months += 12;
    }
    if (today.getDate() < birth.getDate()) months--;
    return { years, months, totalMonths: years * 12 + months };
  }, [client?.birthDate]);

  // Get age group for pediatric vital signs reference
  const getAgeGroup = (age: { years: number; months: number; totalMonths: number } | null) => {
    if (!age) return 'adult';
    if (age.years < 1) return 'infant';
    if (age.years < 4) return 'toddler';
    if (age.years < 6) return 'preschool';
    if (age.years < 13) return 'school';
    if (age.years < 18) return 'adolescent';
    return 'adult';
  };

  const ageGroup = getAgeGroup(patientAge);

  // Pediatric reference ranges based on PALS guidelines
  const vitalRanges = {
    infant: { // 0-12 months
      hr: { min: 100, max: 180, criticalLow: 80, criticalHigh: 200 },
      bp: { systolicMin: 72, systolicMax: 104, diastolicMin: 37, diastolicMax: 56 },
      label: 'Bebê (0-12 meses)'
    },
    toddler: { // 1-3 years
      hr: { min: 98, max: 140, criticalLow: 70, criticalHigh: 160 },
      bp: { systolicMin: 86, systolicMax: 106, diastolicMin: 42, diastolicMax: 63 },
      label: 'Criança (1-3 anos)'
    },
    preschool: { // 4-5 years
      hr: { min: 80, max: 120, criticalLow: 60, criticalHigh: 140 },
      bp: { systolicMin: 89, systolicMax: 112, diastolicMin: 46, diastolicMax: 72 },
      label: 'Pré-escolar (4-5 anos)'
    },
    school: { // 6-12 years
      hr: { min: 75, max: 118, criticalLow: 55, criticalHigh: 130 },
      bp: { systolicMin: 97, systolicMax: 120, diastolicMin: 57, diastolicMax: 80 },
      label: 'Escolar (6-12 anos)'
    },
    adolescent: { // 13-17 years
      hr: { min: 60, max: 100, criticalLow: 45, criticalHigh: 120 },
      bp: { systolicMin: 110, systolicMax: 131, diastolicMin: 64, diastolicMax: 83 },
      label: 'Adolescente (13-17 anos)'
    },
    adult: { // 18+ years
      hr: { min: 60, max: 100, criticalLow: 40, criticalHigh: 150 },
      bp: { systolicMin: 90, systolicMax: 120, diastolicMin: 60, diastolicMax: 80 },
      label: 'Adulto (18+ anos)'
    }
  };

  const currentRanges = vitalRanges[ageGroup as keyof typeof vitalRanges];

  // Vital Signs Assessment based on clinical reference ranges
  const analyzeVitalSigns = useMemo(() => {
    type Status = 'normal' | 'attention' | 'critical' | 'missing';
    type Assessment = { status: Status; label: string; description: string; score: number };
    
    const results: {
      bloodPressure: Assessment;
      heartRate: Assessment;
      temperature: Assessment;
      oxygenSaturation: Assessment;
      bmi: Assessment | null;
      overallScore: number;
      overallStatus: 'excellent' | 'good' | 'attention' | 'critical';
      summary: string[];
      hasData: boolean;
      ageGroupLabel: string;
    } = {
      bloodPressure: { status: 'missing', label: 'Não informado', description: '', score: 0 },
      heartRate: { status: 'missing', label: 'Não informado', description: '', score: 0 },
      temperature: { status: 'missing', label: 'Não informado', description: '', score: 0 },
      oxygenSaturation: { status: 'missing', label: 'Não informado', description: '', score: 0 },
      bmi: null,
      overallScore: 0,
      overallStatus: 'good',
      summary: [],
      hasData: false,
      ageGroupLabel: currentRanges.label,
    };

    let totalWeight = 0;
    let weightedScore = 0;

    // Blood Pressure Analysis (Weight: 1.5) - Age-adjusted
    if (formData.bloodPressure) {
      const bpMatch = formData.bloodPressure.match(/(\d+)\s*[\/x]\s*(\d+)/);
      if (bpMatch) {
        const systolic = parseInt(bpMatch[1]);
        const diastolic = parseInt(bpMatch[2]);
        results.hasData = true;

        const { systolicMin, systolicMax, diastolicMin, diastolicMax } = currentRanges.bp;
        
        // Critical thresholds (adult-specific)
        if (ageGroup === 'adult' && (systolic >= 180 || diastolic >= 120)) {
          results.bloodPressure = { status: 'critical', label: 'Crise Hipertensiva', description: `${systolic}/${diastolic} mmHg - Requer atenção imediata`, score: 0 };
          results.summary.push('Pressão arterial em nível de crise hipertensiva');
        } else if (ageGroup === 'adult' && (systolic >= 140 || diastolic >= 90)) {
          results.bloodPressure = { status: 'critical', label: 'Hipertensão Estágio 2', description: `${systolic}/${diastolic} mmHg (muito elevada)`, score: 20 };
          results.summary.push('Pressão arterial muito elevada');
        } else if (systolic > systolicMax * 1.2 || diastolic > diastolicMax * 1.2) {
          results.bloodPressure = { status: 'critical', label: 'Hipertensão Estágio 2', description: `${systolic}/${diastolic} mmHg (muito elevada)`, score: 20 };
          results.summary.push('Pressão arterial muito elevada para a idade');
        } else if (ageGroup === 'adult' && (systolic >= 130 || diastolic >= 80)) {
          results.bloodPressure = { status: 'attention', label: 'Hipertensão Estágio 1', description: `${systolic}/${diastolic} mmHg`, score: 50 };
        } else if (systolic > systolicMax || diastolic > diastolicMax) {
          results.bloodPressure = { status: 'attention', label: 'PA Elevada', description: `${systolic}/${diastolic} mmHg (ref: ${systolicMin}-${systolicMax}/${diastolicMin}-${diastolicMax})`, score: 60 };
        } else if (systolic < systolicMin || diastolic < diastolicMin) {
          results.bloodPressure = { status: 'attention', label: 'Hipotensão', description: `${systolic}/${diastolic} mmHg`, score: 60 };
          results.summary.push('Pressão arterial abaixo do esperado para a idade');
        } else {
          results.bloodPressure = { status: 'normal', label: 'Normal', description: `${systolic}/${diastolic} mmHg`, score: 100 };
        }
        weightedScore += results.bloodPressure.score * 1.5;
        totalWeight += 1.5;
      }
    }

    // Heart Rate Analysis (Weight: 1.0) - Age-adjusted
    if (formData.heartRate) {
      const hr = parseInt(formData.heartRate);
      results.hasData = true;

      const { min, max, criticalLow, criticalHigh } = currentRanges.hr;

      if (hr < criticalLow || hr > criticalHigh) {
        results.heartRate = { status: 'critical', label: hr < criticalLow ? 'Bradicardia Severa' : 'Taquicardia Severa', description: `${hr} bpm - Avaliação urgente`, score: 0 };
        results.summary.push(hr < criticalLow ? 'Bradicardia severa para a idade' : 'Taquicardia severa para a idade');
      } else if (hr < min) {
        results.heartRate = { status: 'attention', label: 'Bradicardia', description: `${hr} bpm (ref: ${min}-${max})`, score: 70 };
        results.summary.push('Bradicardia persistente');
      } else if (hr > max) {
        results.heartRate = { status: 'attention', label: 'Taquicardia', description: `${hr} bpm (ref: ${min}-${max})`, score: 70 };
        results.summary.push('Taquicardia persistente');
      } else {
        results.heartRate = { status: 'normal', label: 'Normal', description: `${hr} bpm (ref: ${min}-${max})`, score: 100 };
      }
      weightedScore += results.heartRate.score * 1.0;
      totalWeight += 1.0;
    }

    // Temperature Analysis (Weight: 1.2) - Same for all ages
    if (formData.temperature) {
      const temp = parseFloat(formData.temperature);
      results.hasData = true;

      if (temp < 35) {
        results.temperature = { status: 'critical', label: 'Hipotermia', description: `${temp}°C - Avaliação urgente`, score: 0 };
        results.summary.push('Hipotermia identificada');
      } else if (temp >= 39) {
        results.temperature = { status: 'critical', label: `Febre Muito Alta (${temp}°C)`, description: 'Risco elevado', score: 10 };
        results.summary.push('Febre muito alta - risco elevado');
      } else if (temp >= 38.5) {
        results.temperature = { status: 'critical', label: `Febre Alta (${temp}°C)`, description: 'Sugestivo de processo infeccioso', score: 25 };
        results.summary.push('Febre alta sugestiva de processo infeccioso');
      } else if (temp >= 38) {
        results.temperature = { status: 'attention', label: `Febre (${temp}°C)`, description: 'Febre moderada', score: 50 };
        results.summary.push('Febre moderada');
      } else if (temp > 37.5) {
        results.temperature = { status: 'attention', label: 'Febrícula', description: `${temp}°C - Estado febril leve`, score: 75 };
      } else if (temp >= 36.0) {
        results.temperature = { status: 'normal', label: 'Normal', description: `${temp}°C (36.0-37.5)`, score: 100 };
      } else if (temp >= 35.5) {
        results.temperature = { status: 'normal', label: 'Limítrofe Baixa', description: `${temp}°C - Levemente abaixo`, score: 90 };
      } else {
        results.temperature = { status: 'attention', label: 'Abaixo do Normal', description: `${temp}°C`, score: 70 };
      }
      weightedScore += results.temperature.score * 1.2;
      totalWeight += 1.2;
    }

    // Oxygen Saturation Analysis (Weight: 1.3) - Same for all ages
    if (formData.oxygenSaturation) {
      const spo2 = parseInt(formData.oxygenSaturation);
      results.hasData = true;

      if (spo2 < 90) {
        results.oxygenSaturation = { status: 'critical', label: 'Hipóxia Severa', description: `${spo2}% - Requer oxigenioterapia imediata`, score: 0 };
        results.summary.push('Hipóxia severa - saturação crítica');
      } else if (spo2 < 92) {
        results.oxygenSaturation = { status: 'critical', label: 'Hipoxemia Moderada', description: `${spo2}% - Avaliar oxigenioterapia`, score: 30 };
        results.summary.push('Hipoxemia moderada - avaliar oxigenioterapia');
      } else if (spo2 < 95) {
        results.oxygenSaturation = { status: 'attention', label: 'Hipoxemia Leve', description: `${spo2}% - Saturação abaixo do ideal`, score: 60 };
        results.summary.push('Saturação de oxigênio abaixo do ideal');
      } else {
        results.oxygenSaturation = { status: 'normal', label: 'Normal', description: `${spo2}% (≥95%)`, score: 100 };
      }
      weightedScore += results.oxygenSaturation.score * 1.3;
      totalWeight += 1.3;
    }

    // BMI Calculation - Age-adjusted interpretation
    if (formData.weight && formData.height) {
      const weight = parseFloat(formData.weight);
      const height = parseFloat(formData.height) / 100;
      if (height > 0) {
        const bmi = weight / (height * height);
        results.hasData = true;

        // For children/teens, BMI interpretation is different (percentile-based)
        // Simplified approach: adjusted thresholds
        if (ageGroup !== 'adult') {
          // Pediatric BMI - simplified interpretation
          if (bmi < 14) {
            results.bmi = { status: 'attention', label: 'Baixo Peso', description: `IMC: ${bmi.toFixed(1)} kg/m² (pediátrico)`, score: 60 };
          } else if (bmi < 18.5 && patientAge && patientAge.years >= 10) {
            results.bmi = { status: 'normal', label: 'Peso Adequado', description: `IMC: ${bmi.toFixed(1)} kg/m²`, score: 100 };
          } else if (bmi <= 24) {
            results.bmi = { status: 'normal', label: 'Peso Adequado', description: `IMC: ${bmi.toFixed(1)} kg/m²`, score: 100 };
          } else if (bmi <= 28) {
            results.bmi = { status: 'attention', label: 'Sobrepeso', description: `IMC: ${bmi.toFixed(1)} kg/m²`, score: 70 };
          } else {
            results.bmi = { status: 'attention', label: 'Obesidade', description: `IMC: ${bmi.toFixed(1)} kg/m²`, score: 50 };
          }
        } else {
          // Adult BMI
          if (bmi < 16) {
            results.bmi = { status: 'critical', label: 'Magreza Grau III', description: `IMC: ${bmi.toFixed(1)} kg/m²`, score: 30 };
          } else if (bmi < 18.5) {
            results.bmi = { status: 'attention', label: 'Abaixo do Peso', description: `IMC: ${bmi.toFixed(1)} kg/m²`, score: 70 };
          } else if (bmi >= 24 && bmi < 25) {
            results.bmi = { status: 'normal', label: 'Normal – Limítrofe', description: `IMC: ${bmi.toFixed(1)} kg/m² (próximo ao sobrepeso)`, score: 90 };
          } else if (bmi < 25) {
            results.bmi = { status: 'normal', label: 'Peso Normal', description: `IMC: ${bmi.toFixed(1)} kg/m² (18.5-24.9)`, score: 100 };
          } else if (bmi < 30) {
            results.bmi = { status: 'attention', label: 'Sobrepeso', description: `IMC: ${bmi.toFixed(1)} kg/m²`, score: 70 };
          } else if (bmi < 35) {
            results.bmi = { status: 'attention', label: 'Obesidade Grau I', description: `IMC: ${bmi.toFixed(1)} kg/m²`, score: 55 };
          } else if (bmi < 40) {
            results.bmi = { status: 'attention', label: 'Obesidade Grau II', description: `IMC: ${bmi.toFixed(1)} kg/m²`, score: 40 };
          } else {
            results.bmi = { status: 'critical', label: 'Obesidade Mórbida', description: `IMC: ${bmi.toFixed(1)} kg/m²`, score: 25 };
          }
        }
        weightedScore += results.bmi.score * 0.8;
        totalWeight += 0.8;
      }
    }

    // Calculate Overall Score
    if (totalWeight > 0) {
      results.overallScore = Math.round(weightedScore / totalWeight);
      
      // Check for any critical conditions
      const hasCritical = [results.bloodPressure, results.heartRate, results.temperature, results.oxygenSaturation, results.bmi]
        .some(r => r?.status === 'critical');
      const hasAttention = [results.bloodPressure, results.heartRate, results.temperature, results.oxygenSaturation, results.bmi]
        .some(r => r?.status === 'attention');

      if (hasCritical) {
        results.overallStatus = 'critical';
      } else if (results.overallScore >= 90 && !hasAttention) {
        results.overallStatus = 'excellent';
      } else if (results.overallScore >= 70) {
        results.overallStatus = 'good';
      } else {
        results.overallStatus = 'attention';
      }
    }

    return results;
  }, [formData.bloodPressure, formData.heartRate, formData.temperature, formData.oxygenSaturation, formData.weight, formData.height, currentRanges, ageGroup, patientAge]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'normal': return 'text-emerald-600 bg-emerald-50';
      case 'attention': return 'text-amber-600 bg-amber-50';
      case 'critical': return 'text-red-600 bg-red-50';
      default: return 'text-slate-400 bg-slate-50';
    }
  };

  const getHealthBarColor = (score: number, status: string) => {
    if (status === 'critical') return 'bg-gradient-to-r from-red-500 to-red-600';
    if (score >= 90) return 'bg-gradient-to-r from-emerald-400 to-emerald-500';
    if (score >= 70) return 'bg-gradient-to-r from-[#4a9f91] to-teal-500';
    if (score >= 50) return 'bg-gradient-to-r from-amber-400 to-amber-500';
    return 'bg-gradient-to-r from-orange-500 to-red-500';
  };

  const renderRecordingModalBody = () => (
    <>
      <div className="flex-1 overflow-y-auto px-6 py-4">
        <div className="space-y-4">
          <div className="space-y-3">
            <Label className="text-sm font-medium">Gravação de Áudio</Label>
            
            <div className="rounded-xl p-4 bg-slate-50">
              {!isRecording && !audioUrl && (
                <Button
                  onClick={() => startRecording()}
                  className="w-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
                  data-testid="btn-start-recording"
                >
                  <Mic className="h-4 w-4 mr-2" />
                  Iniciar Gravação
                </Button>
              )}
              
              {isRecording && (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-3 w-3 bg-red-500 rounded-full animate-pulse" />
                    <span className="font-mono text-lg font-semibold text-slate-700">
                      {formatDuration(recordingDuration)}
                    </span>
                    <span className="text-sm text-slate-500">Gravando...</span>
                  </div>
                  <Button
                    onClick={stopRecording}
                    variant="destructive"
                    className="rounded-full"
                    data-testid="btn-stop-recording"
                  >
                    <Square className="h-4 w-4 mr-2" />
                    Parar Gravação
                  </Button>
                </div>
              )}
              
              {!isRecording && audioUrl && !isProcessingAI && (
                <div className="space-y-3">
                  <audio 
                    controls 
                    src={audioUrl} 
                    className="w-full"
                    data-testid="audio-player"
                  />
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-500">
                      Duração: {formatDuration(recordingDuration)}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        onClick={async () => {
                          if (!audioBlob || !client) return;
                          
                          const patientName = client.fullName || appointment.patientName || 'paciente';
                          const dateStr = format(new Date(), 'ddMMyyyy_HHmmss');
                          const fileName = `consulta_${patientName.replace(/\s+/g, '_')}_${dateStr}.mov`;
                          
                          const url = URL.createObjectURL(audioBlob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = fileName;
                          document.body.appendChild(a);
                          a.click();
                          document.body.removeChild(a);
                          URL.revokeObjectURL(url);
                          
                          try {
                            const reader = new FileReader();
                            reader.onload = async () => {
                              const base64 = (reader.result as string).split(',')[1];
                              const res = await fetch('/api/medical-documents', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  clientId: client.id,
                                  appointmentId: appointment.id,
                                  name: `Gravação de Consulta - ${format(new Date(), "dd/MM/yyyy HH:mm", { locale: ptBR })}`,
                                  type: 'audio',
                                  description: `Áudio da consulta com duração de ${formatDuration(recordingDuration)}`,
                                  fileName,
                                  fileSize: audioBlob.size,
                                  mimeType: 'video/quicktime',
                                  fileData: base64,
                                  doctorId: user?.id,
                                  doctorName: appointment.doctor,
                                  documentDate: format(new Date(), 'yyyy-MM-dd'),
                                }),
                              });
                              if (res.ok) {
                                toast({ title: 'Áudio salvo', description: 'Gravação salva nos documentos do paciente.' });
                                queryClient.invalidateQueries({ queryKey: ["/api/medical-documents", client.id] });
                              } else {
                                toast({ variant: 'destructive', title: 'Erro ao salvar', description: 'Não foi possível salvar a gravação.' });
                              }
                            };
                            reader.readAsDataURL(audioBlob);
                          } catch (error) {
                            console.error('Error saving audio to documents:', error);
                          }
                        }}
                        variant="outline"
                        size="sm"
                        className="rounded-full"
                        data-testid="btn-download-audio"
                      >
                        <Download className="h-4 w-4 mr-2" />
                        Baixar
                      </Button>
                      {!aiResults && (
                        <Button
                          onClick={() => {
                            resetRecording();
                            setTranscriptionText('');
                            setAiResults(null);
                          }}
                          variant="outline"
                          size="sm"
                          className="rounded-full"
                          data-testid="btn-record-again"
                        >
                          <Mic className="h-4 w-4 mr-2" />
                          Gravar Novamente
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              )}
              
              {isProcessingAI && (
                <div className="flex flex-col items-center justify-center py-8 space-y-4">
                  <Loader2 className="h-8 w-8 text-[#4a9f91] animate-spin" />
                  <span className="text-sm font-medium text-slate-600">
                    Transcrevendo e analisando com IA...
                  </span>
                  <span className="text-xs text-slate-400">
                    Isso pode levar alguns segundos
                  </span>
                </div>
              )}
            </div>
          </div>
          
          {transcriptionText && !isProcessingAI && (
            <div className="border-t pt-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium">Transcrição da Consulta</Label>
                <div className="bg-slate-50 p-4 rounded-xl text-sm text-slate-700 max-h-[200px] overflow-y-auto">
                  {transcriptionText}
                </div>
              </div>
            </div>
          )}

          {aiResults && (
            <Card className="border-[#4a9f91]/20">
              <CardContent className="p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[#4a9f91] font-semibold">
                    <Brain className="h-5 w-5" />
                    Análise de IA
                  </div>
                  <span className="text-xs text-slate-500">Marque os campos que deseja aplicar</span>
                </div>
                
                {aiResults.aiSummary && (
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-slate-600">Resumo</Label>
                    <p className="text-sm text-slate-700 bg-slate-50 p-3 rounded-lg">{aiResults.aiSummary}</p>
                  </div>
                )}
                
                {aiResults.mainComplaint && (
                  <div className="space-y-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedAiFields.mainComplaint}
                        onChange={(e) => setSelectedAiFields(prev => ({ ...prev, mainComplaint: e.target.checked }))}
                        className="h-4 w-4 rounded border-slate-300 accent-[#4a9f91]"
                        data-testid="checkbox-main-complaint"
                      />
                      <Label className="text-xs font-semibold text-slate-600 cursor-pointer">Queixa Principal</Label>
                    </label>
                    <textarea value={editedAiResults.mainComplaint || ''} onChange={(e) => setEditedAiResults(prev => ({ ...prev, mainComplaint: e.target.value }))} className={cn("text-sm text-slate-700 bg-slate-50 p-3 rounded-lg ml-6 w-full resize-none focus:outline-none focus:ring-1 focus:ring-[#4a9f91]", !selectedAiFields.mainComplaint && "opacity-50")} rows={2} data-testid="vc-textarea-main-complaint" />
                  </div>
                )}
                
                {aiResults.symptoms && (
                  <div className="space-y-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedAiFields.symptoms}
                        onChange={(e) => setSelectedAiFields(prev => ({ ...prev, symptoms: e.target.checked }))}
                        className="h-4 w-4 rounded border-slate-300 accent-[#4a9f91]"
                        data-testid="checkbox-symptoms"
                      />
                      <Label className="text-xs font-semibold text-slate-600 cursor-pointer">Sintomas (História da Doença)</Label>
                    </label>
                    <textarea value={editedAiResults.symptoms || ''} onChange={(e) => setEditedAiResults(prev => ({ ...prev, symptoms: e.target.value }))} className={cn("text-sm text-slate-700 bg-slate-50 p-3 rounded-lg ml-6 w-full resize-none focus:outline-none focus:ring-1 focus:ring-[#4a9f91]", !selectedAiFields.symptoms && "opacity-50")} rows={2} data-testid="vc-textarea-symptoms" />
                  </div>
                )}
                
                {aiResults.suggestedDiagnosis && (
                  <div className="space-y-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedAiFields.suggestedDiagnosis}
                        onChange={(e) => setSelectedAiFields(prev => ({ ...prev, suggestedDiagnosis: e.target.checked }))}
                        className="h-4 w-4 rounded border-slate-300 accent-[#4a9f91]"
                        data-testid="checkbox-diagnosis"
                      />
                      <Label className="text-xs font-semibold text-slate-600 cursor-pointer">Diagnóstico Sugerido</Label>
                    </label>
                    <textarea value={editedAiResults.suggestedDiagnosis || ''} onChange={(e) => setEditedAiResults(prev => ({ ...prev, suggestedDiagnosis: e.target.value }))} className={cn("text-sm text-slate-700 bg-slate-50 p-3 rounded-lg ml-6 w-full resize-none focus:outline-none focus:ring-1 focus:ring-[#4a9f91]", !selectedAiFields.suggestedDiagnosis && "opacity-50")} rows={2} data-testid="vc-textarea-diagnosis" />
                  </div>
                )}
                
                {aiResults.suggestedTreatment && (
                  <div className="space-y-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedAiFields.suggestedTreatment}
                        onChange={(e) => setSelectedAiFields(prev => ({ ...prev, suggestedTreatment: e.target.checked }))}
                        className="h-4 w-4 rounded border-slate-300 accent-[#4a9f91]"
                        data-testid="checkbox-treatment"
                      />
                      <Label className="text-xs font-semibold text-slate-600 cursor-pointer">Tratamento Sugerido</Label>
                    </label>
                    <textarea value={editedAiResults.suggestedTreatment || ''} onChange={(e) => setEditedAiResults(prev => ({ ...prev, suggestedTreatment: e.target.value }))} className={cn("text-sm text-slate-700 bg-slate-50 p-3 rounded-lg ml-6 w-full resize-none focus:outline-none focus:ring-1 focus:ring-[#4a9f91]", !selectedAiFields.suggestedTreatment && "opacity-50")} rows={3} data-testid="vc-textarea-treatment" />
                  </div>
                )}
                
                {aiResults.suggestedPrescriptions && (
                  <div className="space-y-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedAiFields.suggestedPrescriptions}
                        onChange={(e) => setSelectedAiFields(prev => ({ ...prev, suggestedPrescriptions: e.target.checked }))}
                        className="h-4 w-4 rounded border-slate-300 accent-[#4a9f91]"
                        data-testid="checkbox-prescriptions"
                      />
                      <Label className="text-xs font-semibold text-slate-600 flex items-center gap-1 cursor-pointer">
                        <Pill className="h-3 w-3" />
                        Prescrição Sugerida
                      </Label>
                    </label>
                    <textarea value={editedAiResults.suggestedPrescriptions || ''} onChange={(e) => setEditedAiResults(prev => ({ ...prev, suggestedPrescriptions: e.target.value }))} className={cn("text-sm text-slate-700 bg-purple-50 p-3 rounded-lg border border-purple-100 whitespace-pre-wrap ml-6 w-full resize-none focus:outline-none focus:ring-1 focus:ring-[#4a9f91]", !selectedAiFields.suggestedPrescriptions && "opacity-50")} rows={4} data-testid="vc-textarea-prescriptions" />
                  </div>
                )}
                
                {aiResults.suggestedExams && (
                  <div className="space-y-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedAiFields.suggestedExams}
                        onChange={(e) => setSelectedAiFields(prev => ({ ...prev, suggestedExams: e.target.checked }))}
                        className="h-4 w-4 rounded border-slate-300 accent-[#4a9f91]"
                        data-testid="checkbox-exams"
                      />
                      <Label className="text-xs font-semibold text-slate-600 flex items-center gap-1 cursor-pointer">
                        <FileText className="h-3 w-3" />
                        Exames Sugeridos
                      </Label>
                    </label>
                    <textarea value={editedAiResults.suggestedExams || ''} onChange={(e) => setEditedAiResults(prev => ({ ...prev, suggestedExams: e.target.value }))} className={cn("text-sm text-slate-700 bg-blue-50 p-3 rounded-lg border border-blue-100 whitespace-pre-wrap ml-6 w-full resize-none focus:outline-none focus:ring-1 focus:ring-[#4a9f91]", !selectedAiFields.suggestedExams && "opacity-50")} rows={4} data-testid="vc-textarea-exams" />
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
      <DialogFooter className="px-6 py-4 border-t shrink-0">
        <div className="flex gap-3 w-full">
          <Button
            variant="outline"
            onClick={() => {
              if (transcriptionText || aiResults) {
                setConfirmCloseRecordingOpen(true);
              } else {
                setRecordingModalOpen(false);
                setSelectedAiFields({
                  mainComplaint: true,
                  symptoms: true,
                  suggestedDiagnosis: true,
                  suggestedTreatment: true,
                  suggestedPrescriptions: true,
                  suggestedExams: true,
                });
              }
            }}
            className="flex-1 rounded-full border-slate-200 text-slate-600 hover:bg-slate-50"
            data-testid="btn-cancel-recording"
          >
            Cancelar
          </Button>
          {aiResults && (
            <Button
              onClick={handleApplyToForm}
              disabled={isApplyingSuggestions}
              className="flex-1 bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
              data-testid="btn-aplicar-prontuario"
            >
              {isApplyingSuggestions ? 'Salvando...' : 'Aplicar ao Prontuário'}
            </Button>
          )}
        </div>
      </DialogFooter>
    </>
  );

  return (
    <>
      <div className="space-y-6 pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-400">
          {isCompleted ? (
            <span className="text-sm font-medium text-emerald-600">Finalizado</span>
          ) : isInProgress ? (
            <>
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-medium text-purple-600 shrink-0">Em Atendimento</span>
                {doctor && (
                  <div className="flex items-center gap-2 ml-2 min-w-0">
                    {doctor.avatar ? (
                      <img 
                        src={doctor.avatar} 
                        alt={doctor.name} 
                        className="h-10 w-10 sm:h-16 sm:w-16 rounded-full object-cover border-2 border-purple-300 shadow-sm shrink-0"
                      />
                    ) : (
                      <div className="h-10 w-10 sm:h-16 sm:w-16 rounded-full bg-purple-100 flex items-center justify-center border-2 border-purple-300 shadow-sm shrink-0">
                        <span className="text-xs sm:text-lg font-semibold text-purple-600">
                          {doctor.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                        </span>
                      </div>
                    )}
                    <span className="text-xs sm:text-sm text-slate-600 truncate">{doctor.name}</span>
                  </div>
                )}
              </div>
              {attendanceTimer > 0 && (
                <span className="font-mono text-sm sm:text-lg font-bold bg-slate-100 px-2 sm:px-3 py-1 rounded-full border border-slate-300 text-[#5d5e64] flex items-center justify-center gap-1.5 sm:gap-2 w-full sm:w-auto sm:shrink-0">
                  <Timer className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  {formatAttendanceTime(attendanceTimer)}
                </span>
              )}
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {appointment.status === 'calling' ? (
                <span className="text-sm font-medium text-amber-600 flex items-center gap-2">
                  <Bell className="h-4 w-4 animate-bounce" />
                  Chamando Paciente
                  {appointment.callingRoom && (
                    <span className="text-amber-800 text-xs font-bold">
                      Sala {appointment.callingRoom}
                    </span>
                  )}
                </span>
              ) : (
                <span className="text-sm font-medium text-slate-500">Aguardando</span>
              )}
              {appointment.status === 'checkin' && !showRoomInput && (
                <Button
                  size="sm"
                  onClick={() => setShowRoomInput(true)}
                  className="rounded-full text-xs h-7 px-3 bg-amber-500 hover:bg-amber-600 text-white"
                  data-testid="btn-call-patient"
                >
                  <Bell className="h-3 w-3 mr-1" />
                  Chamar
                </Button>
              )}
              {appointment.status === 'checkin' && showRoomInput && (
                <div className="flex items-center gap-2 flex-wrap">
                  <Input
                    placeholder="Nº da sala"
                    value={callingRoom}
                    onChange={(e) => setCallingRoom(e.target.value)}
                    className="h-7 w-24 rounded-full text-xs"
                    autoFocus
                    data-testid="input-calling-room"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && callingRoom.trim()) {
                        onStatusChange('calling', { callingRoom: callingRoom.trim() });
                        setShowRoomInput(false);
                      }
                      if (e.key === 'Escape') {
                        setShowRoomInput(false);
                        setCallingRoom('');
                      }
                    }}
                  />
                  <Button
                    size="sm"
                    onClick={() => {
                      if (callingRoom.trim()) {
                        onStatusChange('calling', { callingRoom: callingRoom.trim() });
                        setShowRoomInput(false);
                      }
                    }}
                    disabled={!callingRoom.trim()}
                    className="rounded-full text-xs h-7 px-3 bg-amber-500 hover:bg-amber-600 text-white"
                    data-testid="btn-confirm-call"
                  >
                    <Bell className="h-3 w-3 mr-1" />
                    Chamar
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => { setShowRoomInput(false); setCallingRoom(''); }}
                    className="rounded-full text-xs h-7 px-2 text-slate-400 hover:text-slate-600"
                    data-testid="btn-cancel-call"
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              )}
              {appointment.status === 'calling' && (
                <>
                  <Button
                    size="sm"
                    onClick={() => {
                      onRecallPatient?.();
                      setRecallCooldown(panelRefreshInterval);
                    }}
                    disabled={recallCooldown > 0}
                    className={cn(
                      "rounded-full text-xs h-7 px-3",
                      recallCooldown > 0
                        ? "bg-amber-100 text-amber-500 border border-amber-200 cursor-not-allowed"
                        : "bg-amber-500 hover:bg-amber-600 text-white"
                    )}
                    data-testid="btn-recall-patient"
                  >
                    <Bell className={cn("h-3 w-3 mr-1", recallCooldown > 0 && "animate-bounce")} />
                    {recallCooldown > 0 ? `Aguarde ${recallCooldown}s` : "Chamar Novamente"}
                  </Button>
                  <span className="text-xs font-medium text-amber-600">
                    {appointment.callingCount || 1}x
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        {activeSubMenu === 'vitais' && (
        <div>
            <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
              <Activity className="h-4 w-4" />
              Sinais Vitais
            </h4>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs flex items-center gap-1">
                  <Heart className="h-3 w-3 text-red-400" />
                  Pressão Arterial
                </Label>
                <Input
                  placeholder="120/80"
                  value={formData.bloodPressure}
                  onChange={(e) => onFormDataChange({ ...formData, bloodPressure: e.target.value })}
                  disabled={!isEditable}
                  className="rounded-full h-9"
                  data-testid="input-blood-pressure"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs flex items-center gap-1">
                  <Activity className="h-3 w-3 text-red-400" />
                  FC (bpm)
                </Label>
                <Input
                  type="number"
                  placeholder="72"
                  value={formData.heartRate}
                  onChange={(e) => onFormDataChange({ ...formData, heartRate: e.target.value })}
                  disabled={!isEditable}
                  className="rounded-full h-9"
                  data-testid="input-heart-rate"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs flex items-center gap-1">
                  <Thermometer className="h-3 w-3 text-orange-400" />
                  Temp. (°C)
                </Label>
                <Input
                  type="number"
                  step="0.1"
                  placeholder="36.5"
                  value={formData.temperature}
                  onChange={(e) => onFormDataChange({ ...formData, temperature: e.target.value })}
                  disabled={!isEditable}
                  className="rounded-full h-9"
                  data-testid="input-temperature"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs flex items-center gap-1">
                  <Scale className="h-3 w-3 text-blue-400" />
                  Peso (kg)
                </Label>
                <Input
                  type="number"
                  step="0.1"
                  placeholder="70.0"
                  value={formData.weight}
                  onChange={(e) => onFormDataChange({ ...formData, weight: e.target.value })}
                  disabled={!isEditable}
                  className="rounded-full h-9"
                  data-testid="input-weight"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs flex items-center gap-1">
                  <Ruler className="h-3 w-3 text-green-400" />
                  Altura (cm)
                </Label>
                <Input
                  type="number"
                  placeholder="170"
                  value={formData.height}
                  onChange={(e) => onFormDataChange({ ...formData, height: e.target.value })}
                  disabled={!isEditable}
                  className="rounded-full h-9"
                  data-testid="input-height"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs flex items-center gap-1">
                  <Droplets className="h-3 w-3 text-cyan-400" />
                  SpO2 (%)
                </Label>
                <Input
                  type="number"
                  placeholder="98"
                  value={formData.oxygenSaturation}
                  onChange={(e) => onFormDataChange({ ...formData, oxygenSaturation: e.target.value })}
                  disabled={!isEditable}
                  className="rounded-full h-9"
                  data-testid="input-oxygen"
                />
              </div>
            </div>

            {analyzeVitalSigns.hasData && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-100"
                data-testid="vital-signs-analysis"
              >
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h5 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                      <Stethoscope className="h-4 w-4 text-[#4a9f91]" />
                      Avaliação dos Sinais Vitais
                    </h5>
                    <p className="text-[10px] text-slate-500 mt-0.5 ml-6">
                      Parâmetros: {analyzeVitalSigns.ageGroupLabel}
                    </p>
                  </div>
                  <span className={cn(
                    "text-xs font-medium",
                    analyzeVitalSigns.overallStatus === 'critical' && "text-red-600",
                    analyzeVitalSigns.overallStatus === 'attention' && "text-amber-600",
                    analyzeVitalSigns.overallStatus === 'good' && "text-[#4a9f91]",
                    analyzeVitalSigns.overallStatus === 'excellent' && "text-emerald-600",
                  )}>
                    {analyzeVitalSigns.overallStatus === 'critical' && 'Atenção Imediata / Risco Elevado'}
                    {analyzeVitalSigns.overallStatus === 'attention' && 'Requer Avaliação'}
                    {analyzeVitalSigns.overallStatus === 'good' && 'Bom Estado'}
                    {analyzeVitalSigns.overallStatus === 'excellent' && 'Excelente'}
                  </span>
                </div>

                <div className="mb-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                    <span>Score Geral <span className="text-[10px] opacity-70">(indicador interno)</span></span>
                    <span className="font-medium">{analyzeVitalSigns.overallScore}%</span>
                  </div>
                  <div className="h-3 bg-slate-200 rounded-full overflow-hidden">
                    <motion.div
                      className={cn("h-full rounded-full", getHealthBarColor(analyzeVitalSigns.overallScore, analyzeVitalSigns.overallStatus))}
                      initial={{ width: 0 }}
                      animate={{ width: `${analyzeVitalSigns.overallScore}%` }}
                      transition={{ duration: 0.8, ease: "easeOut" }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 mb-3">
                  {analyzeVitalSigns.bloodPressure.status !== 'missing' && (
                    <div className={cn("p-2 rounded-lg text-xs", getStatusColor(analyzeVitalSigns.bloodPressure.status))}>
                      <div className="flex items-center gap-1 font-medium">
                        <Heart className="h-3 w-3" />
                        PA: {analyzeVitalSigns.bloodPressure.label}
                      </div>
                      <p className="text-[10px] opacity-80 mt-0.5">{analyzeVitalSigns.bloodPressure.description}</p>
                    </div>
                  )}
                  {analyzeVitalSigns.heartRate.status !== 'missing' && (
                    <div className={cn("p-2 rounded-lg text-xs", getStatusColor(analyzeVitalSigns.heartRate.status))}>
                      <div className="flex items-center gap-1 font-medium">
                        <Activity className="h-3 w-3" />
                        FC: {analyzeVitalSigns.heartRate.label}
                      </div>
                      <p className="text-[10px] opacity-80 mt-0.5">{analyzeVitalSigns.heartRate.description}</p>
                    </div>
                  )}
                  {analyzeVitalSigns.temperature.status !== 'missing' && (
                    <div className={cn("p-2 rounded-lg text-xs", getStatusColor(analyzeVitalSigns.temperature.status))}>
                      <div className="flex items-center gap-1 font-medium">
                        <Thermometer className="h-3 w-3" />
                        Temp: {analyzeVitalSigns.temperature.label}
                      </div>
                      <p className="text-[10px] opacity-80 mt-0.5">{analyzeVitalSigns.temperature.description}</p>
                    </div>
                  )}
                  {analyzeVitalSigns.oxygenSaturation.status !== 'missing' && (
                    <div className={cn("p-2 rounded-lg text-xs", getStatusColor(analyzeVitalSigns.oxygenSaturation.status))}>
                      <div className="flex items-center gap-1 font-medium">
                        <Droplets className="h-3 w-3" />
                        SpO2: {analyzeVitalSigns.oxygenSaturation.label}
                      </div>
                      <p className="text-[10px] opacity-80 mt-0.5">{analyzeVitalSigns.oxygenSaturation.description}</p>
                    </div>
                  )}
                  {analyzeVitalSigns.bmi && (
                    <div className={cn("p-2 rounded-lg text-xs col-span-2", getStatusColor(analyzeVitalSigns.bmi.status))}>
                      <div className="flex items-center gap-1 font-medium">
                        <Scale className="h-3 w-3" />
                        Estado Nutricional: {analyzeVitalSigns.bmi.label}
                      </div>
                      <p className="text-[10px] opacity-80 mt-0.5">{analyzeVitalSigns.bmi.description}</p>
                    </div>
                  )}
                </div>

                {analyzeVitalSigns.summary.length > 0 && (
                  <div className={cn(
                    "p-2 rounded-lg text-xs mb-3",
                    analyzeVitalSigns.overallStatus === 'critical' ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"
                  )}>
                    <div className="flex items-start gap-1">
                      <AlertCircle className="h-3 w-3 mt-0.5 shrink-0" />
                      <div>
                        <p className="font-medium">Pontos de Atenção:</p>
                        <ul className="mt-1 space-y-0.5">
                          {analyzeVitalSigns.summary.slice(0, 3).map((item, idx) => (
                            <li key={idx}>• {item}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}

                <div className="p-2 rounded-lg bg-slate-100 text-[10px] text-slate-500 italic">
                  <AlertCircle className="h-3 w-3 inline-block mr-1" />
                  Ferramenta de apoio clínico com parâmetros ajustados por faixa etária (PALS). 
                  Não substitui o julgamento médico profissional ou protocolos de emergência.
                </div>
              </motion.div>
            )}
          </div>
        )}

        {activeSubMenu === 'anamnese' && (
          <div className="pt-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <h4 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                <ClipboardList className="h-4 w-4" />
                Anamnese
              </h4>
              {moduleAiTranscription && (
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 text-xs sm:text-[16px]" data-testid="text-recording-credits">
                    {recordingCredits?.credits ?? 0} créditos
                  </span>
                  <Button
                    size="sm"
                    onClick={() => setRecordingModalOpen(true)}
                    disabled={!isEditable || !recordingCredits || recordingCredits.credits <= 0}
                    className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full shadow-md text-xs sm:text-sm"
                    data-testid="btn-gravar-consulta"
                  >
                    <Mic className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1" />
                    Gravar Consulta
                  </Button>
                </div>
              )}
            </div>
            <div className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">Queixa Principal</Label>
                <Textarea
                  placeholder="Descreva a queixa principal do paciente..."
                  value={formData.mainComplaint}
                  onChange={(e) => onFormDataChange({ ...formData, mainComplaint: e.target.value })}
                  disabled={!isEditable}
                  className="min-h-[80px] rounded-xl"
                  data-testid="input-main-complaint"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">História da Doença Atual</Label>
                <Textarea
                  placeholder="Descreva a história da doença atual..."
                  value={formData.historyPresentIllness}
                  onChange={(e) => onFormDataChange({ ...formData, historyPresentIllness: e.target.value })}
                  disabled={!isEditable}
                  className="min-h-[80px] rounded-xl"
                  data-testid="input-history"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Exame Físico</Label>
                <Textarea
                  placeholder="Descreva os achados do exame físico..."
                  value={formData.physicalExamination}
                  onChange={(e) => onFormDataChange({ ...formData, physicalExamination: e.target.value })}
                  disabled={!isEditable}
                  className="min-h-[80px] rounded-xl"
                  data-testid="input-physical-exam"
                />
              </div>
            </div>
          </div>
        )}

        {activeSubMenu === 'diagnostico' && (
          <div className="pt-4">
            <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
              <Stethoscope className="h-4 w-4" />
              Diagnóstico e Conduta
            </h4>
            <div className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">Hipótese Diagnóstica</Label>
                <Textarea
                  placeholder="Hipótese diagnóstica..."
                  value={formData.diagnosis}
                  onChange={(e) => onFormDataChange({ ...formData, diagnosis: e.target.value })}
                  disabled={!isEditable}
                  className="min-h-[60px] rounded-xl"
                  data-testid="input-diagnosis"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Plano Terapêutico</Label>
                <Textarea
                  placeholder="Descreva o plano de tratamento..."
                  value={formData.treatmentPlan}
                  onChange={(e) => onFormDataChange({ ...formData, treatmentPlan: e.target.value })}
                  disabled={!isEditable}
                  className="min-h-[120px] rounded-xl"
                  data-testid="input-treatment"
                />
              </div>
            </div>
          </div>
        )}

        {activeSubMenu === 'prescricoes' && (
          <div className="pt-4">
            <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
              <Pill className="h-4 w-4" />
              Prescrições e Exames
            </h4>
            <div className="space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between min-h-[24px]">
                  <Label className="text-xs">Buscar Medicamento</Label>
                </div>
                <div ref={medicationSearchRef} className="relative">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                      placeholder="Digite o nome do medicamento..."
                      value={medicationSearch}
                      onChange={(e) => handleMedicationSearchChange(e.target.value)}
                      onFocus={() => medicationResults.length > 0 && setShowMedicationDropdown(true)}
                      disabled={!isEditable}
                      className="h-9 rounded-full border-slate-200 pl-9 pr-8"
                      data-testid="input-medication-search"
                    />
                    {isSearchingMeds && (
                      <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 animate-spin" />
                    )}
                  </div>
                  
                  {showMedicationDropdown && (
                    <div className="absolute z-50 w-full mt-1 bg-white shadow-lg rounded-xl border border-slate-200 max-h-[200px] overflow-y-auto">
                      {medicationResults.length > 0 ? (
                        <>
                          {medicationResults.map((medication) => (
                            <button
                              key={medication.id}
                              type="button"
                              onClick={() => handleSelectMedication(medication)}
                              className="w-full text-left px-3 py-2 text-sm hover:bg-slate-100 transition-colors flex items-center justify-between"
                              data-testid={`medication-option-${medication.id}`}
                            >
                              <span>
                                <span className="font-medium text-slate-700">{medication.name}</span>
                                {medication.concentration && (
                                  <span className="text-slate-500 ml-1">({medication.concentration})</span>
                                )}
                                {medication.form && (
                                  <span className="text-slate-400 ml-1">- {medication.form}</span>
                                )}
                              </span>
                              {medication.isCustom && (
                                <Badge variant="outline" className="text-xs ml-2">Personalizado</Badge>
                              )}
                            </button>
                          ))}
                          {medicationSearch.trim() && (
                            <button
                              type="button"
                              onClick={handleOpenAddMedicationModal}
                              className="w-full text-left px-3 py-2 text-sm hover:bg-slate-100 transition-colors flex items-center gap-2 border-t border-slate-100 text-[#4a9f91]"
                              data-testid="btn-add-new-medication"
                            >
                              <Plus className="h-4 w-4" />
                              Adicionar novo medicamento
                            </button>
                          )}
                        </>
                      ) : (
                        medicationSearch.trim() && !isSearchingMeds && (
                          <div className="px-3 py-2">
                            {isValidatingMedication ? (
                              <div className="flex items-center gap-2 py-2 text-sm text-slate-500">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Verificando com IA...
                              </div>
                            ) : validatedMedicationName ? (
                              <>
                                <p className="text-xs text-slate-400 mb-1">Sugestão da IA:</p>
                                <button
                                  type="button"
                                  onClick={handleQuickAddMedication}
                                  className="w-full text-left px-3 py-2 text-sm hover:bg-[#4a9f91]/10 transition-colors flex items-center gap-2 rounded-lg text-[#4a9f91] font-medium"
                                  data-testid="btn-quick-add-medication"
                                >
                                  <Sparkles className="h-4 w-4" />
                                  Adicionar "{validatedMedicationName}"
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={handleQuickAddMedication}
                                className="w-full text-left px-3 py-2 text-sm hover:bg-slate-100 transition-colors flex items-center gap-2 rounded-lg text-[#4a9f91]"
                                data-testid="btn-add-new-medication-empty"
                              >
                                <Plus className="h-4 w-4" />
                                Adicionar "{medicationSearch}"
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={handleOpenAddMedicationModal}
                              className="w-full text-left px-3 py-1.5 text-xs text-slate-400 hover:text-slate-600 transition-colors"
                              data-testid="btn-add-with-details"
                            >
                              Adicionar com detalhes...
                            </button>
                          </div>
                        )
                      )}
                    </div>
                  )}
                </div>
              </div>
              
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Prescrições</Label>
                  <Button
                    onClick={() => setPrescricaoModalOpen(true)}
                    disabled={!isEditable || !client || !formData.prescriptions?.trim()}
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-xs text-[#4a9f91] hover:text-[#5cc4b3] hover:bg-[#4a9f91]/10 disabled:opacity-50"
                    data-testid="btn-download-prescription"
                  >
                    <Download className="h-3 w-3 mr-1" />
                    Gerar Receita
                  </Button>
                </div>
                <Textarea
                  placeholder="Medicamentos prescritos..."
                  value={formData.prescriptions}
                  onChange={(e) => onFormDataChange({ ...formData, prescriptions: e.target.value })}
                  disabled={!isEditable}
                  className="min-h-[80px] rounded-xl"
                  data-testid="input-prescriptions"
                />
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Exames Solicitados</Label>
                  <Button
                    onClick={generateExamRequestPDF}
                    disabled={!isEditable || !client || !formData.examRequests?.trim()}
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-xs text-[#4a9f91] hover:text-[#5cc4b3] hover:bg-[#4a9f91]/10 disabled:opacity-50"
                    data-testid="btn-download-exam-request"
                  >
                    <Download className="h-3 w-3 mr-1" />
                    Baixar PDF
                  </Button>
                </div>
                <Textarea
                  placeholder="Exames solicitados..."
                  value={formData.examRequests}
                  onChange={(e) => onFormDataChange({ ...formData, examRequests: e.target.value })}
                  disabled={!isEditable}
                  className="min-h-[60px] rounded-xl"
                  data-testid="input-exam-requests"
                />
              </div>
            </div>
          </div>
        )}

        {activeSubMenu === 'retorno' && (
          <div className="pt-4">
            <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
              <CalendarIcon className="h-4 w-4" />
              Retorno e Observações
            </h4>
            <div className="space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between min-h-[24px]">
                  <Label className="text-xs">Agendar Retorno</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setReturnModalOpen(true)}
                    disabled={!isEditable}
                    className="flex-1 justify-start rounded-full h-9 border-slate-200 text-slate-600 hover:bg-slate-50"
                    data-testid="btn-open-return-modal"
                  >
                    <CalendarIcon className="h-4 w-4 mr-2" />
                    {formData.returnDate ? format(parseISO(formData.returnDate), "dd/MM/yyyy") : "Selecionar data e horário"}
                  </Button>
                  {formData.returnDate && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => onFormDataChange({ ...formData, returnDate: '' })}
                      className="h-9 w-9 rounded-full text-slate-400 hover:text-slate-600"
                      data-testid="btn-clear-return"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between min-h-[24px]">
                  <Label className="text-xs">Observações Gerais</Label>
                </div>
                <Textarea
                  placeholder="Observações gerais..."
                  value={formData.observations}
                  onChange={(e) => onFormDataChange({ ...formData, observations: e.target.value })}
                  disabled={!isEditable}
                  className="min-h-[60px] rounded-xl"
                  data-testid="input-observations"
                />
              </div>
            </div>
          </div>
        )}

        {activeSubMenu === 'atestado' && (
          <div className="pt-4">
            <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
              <FileText className="h-4 w-4" />
              {atestadoTipo === 'comparecimento' ? 'Atestado de Comparecimento' : 'Atestado Médico'}
            </h4>
            <div className="space-y-4">
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={atestadoTipo === 'afastamento' ? "default" : "outline"}
                  size="sm"
                  onClick={() => setAtestadoTipo('afastamento')}
                  disabled={!isEditable}
                  className={cn(
                    "flex-1 rounded-full",
                    atestadoTipo === 'afastamento'
                      ? "bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  )}
                  data-testid="btn-tipo-afastamento"
                >
                  Afastamento
                </Button>
                <Button
                  type="button"
                  variant={atestadoTipo === 'comparecimento' ? "default" : "outline"}
                  size="sm"
                  onClick={() => setAtestadoTipo('comparecimento')}
                  disabled={!isEditable}
                  className={cn(
                    "flex-1 rounded-full",
                    atestadoTipo === 'comparecimento'
                      ? "bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  )}
                  data-testid="btn-tipo-comparecimento"
                >
                  Comparecimento
                </Button>
              </div>
              
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-sm text-slate-600 mb-4">
                  {atestadoTipo === 'comparecimento' 
                    ? 'Preencha os dados abaixo para gerar o atestado de comparecimento do paciente.'
                    : 'Preencha os dados abaixo para gerar o atestado médico do paciente.'}
                </p>
                <div className="space-y-3">
                  {atestadoTipo === 'afastamento' ? (
                    <>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between min-h-[24px]">
                            <Label className="text-xs">Dias de Afastamento</Label>
                          </div>
                          <Input
                            type="number"
                            min="1"
                            max="365"
                            placeholder="1"
                            value={formData.certificateDays || '1'}
                            onChange={(e) => onFormDataChange({ ...formData, certificateDays: e.target.value })}
                            disabled={!isEditable}
                            className="rounded-full h-9"
                            data-testid="input-atestado-dias"
                          />
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center justify-between min-h-[24px]">
                            <Label className="text-xs">Data de Início</Label>
                          </div>
                          <Input
                            type="date"
                            value={atestadoDataInicio}
                            onChange={(e) => setAtestadoDataInicio(e.target.value)}
                            disabled={!isEditable}
                            className="rounded-full h-9"
                            data-testid="input-atestado-data"
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between min-h-[24px]">
                          <Label className="text-xs">CID (opcional)</Label>
                        </div>
                        <Input
                          placeholder="Ex: J11 - Influenza"
                          value={atestadoCID}
                          onChange={(e) => setAtestadoCID(e.target.value)}
                          disabled={!isEditable}
                          className="rounded-full h-9"
                          data-testid="input-atestado-cid"
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between min-h-[24px]">
                          <Label className="text-xs">Data do Comparecimento</Label>
                        </div>
                        <Input
                          type="date"
                          value={atestadoDataInicio}
                          onChange={(e) => setAtestadoDataInicio(e.target.value)}
                          disabled={!isEditable}
                          className="rounded-full h-9"
                          data-testid="input-atestado-data-comparecimento"
                        />
                      </div>
                      <div className="p-3 rounded-xl bg-slate-100 border border-slate-200">
                        <p className="text-xs text-slate-500 mb-1">Horários (automáticos)</p>
                        <p className="text-sm text-slate-700">
                          Início: <span className="font-mono font-medium">{atestadoHoraInicio}</span> • 
                          Fim: <span className="font-mono text-slate-500">(ao gerar)</span>
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </div>
              
              <div className="p-4 rounded-xl border border-slate-200 bg-white">
                <h5 className="text-sm font-semibold text-slate-700 mb-2">Prévia do Atestado</h5>
                <div className="text-xs text-slate-600 space-y-2">
                  <p><strong>Paciente:</strong> {client?.fullName || appointment.patientName || '-'}</p>
                  <p><strong>CPF:</strong> {client?.cpf || '-'}</p>
                  {atestadoTipo === 'comparecimento' ? (
                    <p className="italic">
                      "Atesto para os devidos fins que o(a) Sr(a). {(client?.fullName || appointment.patientName || '-').toUpperCase()}{' '}
                      compareceu a esta unidade de saúde no dia {atestadoDataInicio ? format(parseISO(atestadoDataInicio), "dd/MM/yyyy", { locale: ptBR }) : format(new Date(), "dd/MM/yyyy", { locale: ptBR })}
                      {` das ${atestadoHoraInicio} às [hora atual]`}, para {recordType === 'psicologia' ? 'consulta psicológica' : 'consulta médica'}."
                    </p>
                  ) : (
                    <>
                      <p className="italic">
                        "Atesto para os devidos fins que o(a) Sr(a). {(client?.fullName || appointment.patientName || '-').toUpperCase()}{' '}
                        necessita de afastamento de suas atividades por {formData.certificateDays || '1'} dia{parseInt(formData.certificateDays || '1') > 1 ? 's' : ''}, 
                        a partir de {atestadoDataInicio ? format(parseISO(atestadoDataInicio), "dd/MM/yyyy", { locale: ptBR }) : format(new Date(), "dd/MM/yyyy", { locale: ptBR })}, 
                        por motivos de saúde."
                      </p>
                      {atestadoCID && <p><strong>CID:</strong> {atestadoCID}</p>}
                    </>
                  )}
                  <p><strong>Médico(a):</strong> {appointment.doctor || '-'}</p>
                </div>
              </div>
              
              <Button
                onClick={generateAtestadoPDF}
                disabled={!isEditable || !client}
                className="w-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
                data-testid="btn-gerar-atestado"
              >
                <Download className="h-4 w-4 mr-2" />
                {atestadoTipo === 'comparecimento' ? 'Gerar Atestado de Comparecimento' : 'Gerar Atestado Médico'}
              </Button>
              
              <p className="text-[10px] text-slate-400 text-center italic">
                Este atestado é válido apenas com assinatura e carimbo do profissional.
              </p>
            </div>
          </div>
        )}

        {activeSubMenu === 'declaracao' && (
          <div className="pt-4">
            <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Declaração de Comparecimento
            </h4>
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-sm text-slate-600 mb-4">
                  Preencha os dados abaixo para gerar a declaração de comparecimento do paciente.
                </p>
                <div className="space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between min-h-[24px]">
                      <Label className="text-xs">Data do Comparecimento</Label>
                    </div>
                    <Input
                      type="date"
                      value={atestadoDataInicio}
                      onChange={(e) => setAtestadoDataInicio(e.target.value)}
                      disabled={!isEditable}
                      className="rounded-full h-9"
                      data-testid="input-declaracao-data"
                    />
                  </div>
                  <div className="p-3 rounded-xl bg-slate-100 border border-slate-200">
                    <p className="text-xs text-slate-500 mb-1">Horários (automáticos)</p>
                    <p className="text-sm text-slate-700">
                      Início: <span className="font-mono font-medium">{atestadoHoraInicio}</span> • 
                      Fim: <span className="font-mono text-slate-500">(ao gerar)</span>
                    </p>
                  </div>
                </div>
              </div>
              
              <div className="p-4 rounded-xl border border-slate-200 bg-white">
                <h5 className="text-sm font-semibold text-slate-700 mb-2">Prévia da Declaração</h5>
                <div className="text-xs text-slate-600 space-y-2">
                  <p><strong>Paciente:</strong> {client?.fullName || appointment.patientName || '-'}</p>
                  <p><strong>CPF:</strong> {client?.cpf || '-'}</p>
                  <p className="italic">
                    "Declaro para os devidos fins que o(a) Sr(a). {(client?.fullName || appointment.patientName || '-').toUpperCase()}{' '}
                    compareceu a esta unidade de saúde no dia {atestadoDataInicio ? format(parseISO(atestadoDataInicio), "dd/MM/yyyy", { locale: ptBR }) : format(new Date(), "dd/MM/yyyy", { locale: ptBR })}
                    {` das ${atestadoHoraInicio} às [hora atual]`}, para {recordType === 'psicologia' ? 'consulta psicológica' : 'consulta médica'}."
                  </p>
                  <p><strong>Profissional:</strong> {appointment.doctor || '-'}</p>
                </div>
              </div>
              
              <Button
                onClick={generateAtestadoPDF}
                disabled={!isEditable || !client}
                className="w-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
                data-testid="btn-gerar-declaracao"
              >
                <Download className="h-4 w-4 mr-2" />
                Gerar Declaração de Comparecimento
              </Button>
              
              <p className="text-[10px] text-slate-400 text-center italic">
                Esta declaração é válida apenas com assinatura e carimbo do profissional.
              </p>
            </div>
          </div>
        )}

        {activeSubMenu === 'demanda' && (
          <div>
            <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
              <ClipboardList className="h-4 w-4" />
              Demanda
            </h4>
            <div className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">Nº Sessão</Label>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    placeholder="1"
                    value={formData.sessionNumber}
                    readOnly
                    disabled
                    className="rounded-full h-9 w-20 bg-slate-50"
                    data-testid="input-session-number"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      if (!appointment.clientId) return;
                      try {
                        const res = await fetch(`/api/attendance-records/last-session/${appointment.clientId}`);
                        if (!res.ok) throw new Error();
                        const lastRecord = await res.json();
                        if (!lastRecord) {
                          toast({ title: "Nenhuma sessão anterior encontrada", variant: "destructive" });
                          return;
                        }
                        const currentSessionNumber = formData.sessionNumber;
                        onFormDataChange({
                          ...formData,
                          sessionNumber: currentSessionNumber,
                          demandDescription: lastRecord.demandDescription || '',
                          mainComplaint: lastRecord.mainComplaint || '',
                          emotionalState: lastRecord.emotionalState || '',
                          moodAppearance: lastRecord.moodAppearance || '',
                          cognitiveAssessment: lastRecord.cognitiveAssessment || '',
                          behavioralObservations: lastRecord.behavioralObservations || '',
                          familyDynamics: lastRecord.familyDynamics || '',
                          socialRelationships: lastRecord.socialRelationships || '',
                          riskAssessment: lastRecord.riskAssessment || '',
                          therapeuticTechniques: lastRecord.therapeuticTechniques || '',
                          therapeuticObjectives: lastRecord.therapeuticObjectives || '',
                          diagnosis: lastRecord.diagnosis || '',
                          treatmentPlan: lastRecord.treatmentPlan || '',
                          sessionEvolution: lastRecord.sessionEvolution || '',
                          homeworkAssignments: lastRecord.homeworkAssignments || '',
                          observations: lastRecord.observations || '',
                        });
                        toast({ title: "Dados da última sessão carregados" });
                      } catch {
                        toast({ title: "Erro ao buscar última sessão", variant: "destructive" });
                      }
                    }}
                    disabled={!isEditable}
                    className="rounded-full h-9 text-xs border-slate-200 text-slate-600 hover:bg-slate-50"
                    data-testid="btn-last-session"
                  >
                    <History className="h-3.5 w-3.5 mr-1" />
                    Última Sessão
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setCleanFieldSelection({
                        demandDescription: true,
                        mainComplaint: true,
                        emotionalState: true,
                        moodAppearance: true,
                        cognitiveAssessment: true,
                        behavioralObservations: true,
                        familyDynamics: true,
                        socialRelationships: true,
                        riskAssessment: true,
                        therapeuticTechniques: true,
                        therapeuticObjectives: true,
                        diagnosis: true,
                        treatmentPlan: true,
                        sessionEvolution: true,
                        homeworkAssignments: true,
                        observations: true,
                      });
                      setCleanModalOpen(true);
                    }}
                    disabled={!isEditable}
                    className="rounded-full h-9 text-xs border-slate-200 text-slate-600 hover:bg-slate-50"
                    data-testid="btn-clean-record"
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-1" />
                    Limpar Prontuário
                  </Button>
                </div>
                <span className="text-[10px] text-slate-400">Automático por paciente</span>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Descrição da Demanda</Label>
                <Textarea
                  placeholder="Descreva a demanda do paciente..."
                  value={formData.demandDescription}
                  onChange={(e) => onFormDataChange({ ...formData, demandDescription: e.target.value })}
                  disabled={!isEditable}
                  style={{ minHeight: '100px' }}
                  data-testid="input-demand-description"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Queixa Principal</Label>
                <Textarea
                  placeholder="Queixa principal do paciente..."
                  value={formData.mainComplaint}
                  onChange={(e) => onFormDataChange({ ...formData, mainComplaint: e.target.value })}
                  disabled={!isEditable}
                  style={{ minHeight: '80px' }}
                  data-testid="input-main-complaint-psi"
                />
              </div>
            </div>
          </div>
        )}

        {activeSubMenu === 'estado' && (
          <div>
            <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
              <Brain className="h-4 w-4" />
              Avaliação
            </h4>
            <div className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">Estado Emocional</Label>
                <Textarea
                  placeholder="Descreva o estado emocional..."
                  value={formData.emotionalState}
                  onChange={(e) => onFormDataChange({ ...formData, emotionalState: e.target.value })}
                  disabled={!isEditable}
                  style={{ minHeight: '80px' }}
                  data-testid="input-emotional-state"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Aparência / Humor</Label>
                <Textarea
                  placeholder="Descreva aparência e humor..."
                  value={formData.moodAppearance}
                  onChange={(e) => onFormDataChange({ ...formData, moodAppearance: e.target.value })}
                  disabled={!isEditable}
                  style={{ minHeight: '80px' }}
                  data-testid="input-mood-appearance"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Avaliação Cognitiva</Label>
                <Textarea
                  placeholder="Descreva a avaliação cognitiva..."
                  value={formData.cognitiveAssessment}
                  onChange={(e) => onFormDataChange({ ...formData, cognitiveAssessment: e.target.value })}
                  disabled={!isEditable}
                  style={{ minHeight: '80px' }}
                  data-testid="input-cognitive-assessment"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Observações Comportamentais</Label>
                <Textarea
                  placeholder="Descreva observações comportamentais..."
                  value={formData.behavioralObservations}
                  onChange={(e) => onFormDataChange({ ...formData, behavioralObservations: e.target.value })}
                  disabled={!isEditable}
                  style={{ minHeight: '80px' }}
                  data-testid="input-behavioral-observations"
                />
              </div>
            </div>
          </div>
        )}

        {activeSubMenu === 'relacoes' && (
          <div>
            <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
              <Users className="h-4 w-4" />
              Relações
            </h4>
            <div className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">Dinâmica Familiar</Label>
                <Textarea
                  placeholder="Descreva a dinâmica familiar..."
                  value={formData.familyDynamics}
                  onChange={(e) => onFormDataChange({ ...formData, familyDynamics: e.target.value })}
                  disabled={!isEditable}
                  style={{ minHeight: '100px' }}
                  data-testid="input-family-dynamics"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Relações Sociais</Label>
                <Textarea
                  placeholder="Descreva as relações sociais..."
                  value={formData.socialRelationships}
                  onChange={(e) => onFormDataChange({ ...formData, socialRelationships: e.target.value })}
                  disabled={!isEditable}
                  style={{ minHeight: '100px' }}
                  data-testid="input-social-relationships"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Avaliação de Risco</Label>
                <Textarea
                  placeholder="Descreva a avaliação de risco..."
                  value={formData.riskAssessment}
                  onChange={(e) => onFormDataChange({ ...formData, riskAssessment: e.target.value })}
                  disabled={!isEditable}
                  style={{ minHeight: '80px' }}
                  data-testid="input-risk-assessment"
                />
              </div>
            </div>
          </div>
        )}

        {activeSubMenu === 'conduta_psi' && (
          <div>
            <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
              <Stethoscope className="h-4 w-4" />
              Conduta
            </h4>
            <div className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">Técnicas Terapêuticas</Label>
                <Textarea
                  placeholder="Descreva as técnicas utilizadas..."
                  value={formData.therapeuticTechniques}
                  onChange={(e) => onFormDataChange({ ...formData, therapeuticTechniques: e.target.value })}
                  disabled={!isEditable}
                  style={{ minHeight: '80px' }}
                  data-testid="input-therapeutic-techniques"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Objetivos Terapêuticos</Label>
                <Textarea
                  placeholder="Descreva os objetivos terapêuticos..."
                  value={formData.therapeuticObjectives}
                  onChange={(e) => onFormDataChange({ ...formData, therapeuticObjectives: e.target.value })}
                  disabled={!isEditable}
                  style={{ minHeight: '80px' }}
                  data-testid="input-therapeutic-objectives"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Hipótese Diagnóstica</Label>
                <Textarea
                  placeholder="Hipótese diagnóstica..."
                  value={formData.diagnosis}
                  onChange={(e) => onFormDataChange({ ...formData, diagnosis: e.target.value })}
                  disabled={!isEditable}
                  style={{ minHeight: '60px' }}
                  data-testid="input-diagnosis-psi"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Plano Terapêutico</Label>
                <Textarea
                  placeholder="Descreva o plano terapêutico..."
                  value={formData.treatmentPlan}
                  onChange={(e) => onFormDataChange({ ...formData, treatmentPlan: e.target.value })}
                  disabled={!isEditable}
                  style={{ minHeight: '80px' }}
                  data-testid="input-treatment-plan-psi"
                />
              </div>
            </div>
          </div>
        )}

        {activeSubMenu === 'evolucao' && (
          <div>
            <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
              <Activity className="h-4 w-4" />
              Evolução
            </h4>
            <div className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">Evolução da Sessão</Label>
                <Textarea
                  placeholder="Descreva a evolução da sessão..."
                  value={formData.sessionEvolution}
                  onChange={(e) => onFormDataChange({ ...formData, sessionEvolution: e.target.value })}
                  disabled={!isEditable}
                  style={{ minHeight: '120px' }}
                  data-testid="input-session-evolution"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Tarefas para Casa</Label>
                <Textarea
                  placeholder="Tarefas e exercícios para casa..."
                  value={formData.homeworkAssignments}
                  onChange={(e) => onFormDataChange({ ...formData, homeworkAssignments: e.target.value })}
                  disabled={!isEditable}
                  style={{ minHeight: '80px' }}
                  data-testid="input-homework-assignments"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Observações</Label>
                <Textarea
                  placeholder="Observações gerais..."
                  value={formData.observations}
                  onChange={(e) => onFormDataChange({ ...formData, observations: e.target.value })}
                  disabled={!isEditable}
                  style={{ minHeight: '80px' }}
                  data-testid="input-observations-psi"
                />
              </div>
            </div>
          </div>
        )}
        </div>
      
      <Dialog open={cleanModalOpen} onOpenChange={setCleanModalOpen}>
        <DialogContent className="sm:max-w-[450px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-[#4a9f91]" />
              Limpar Prontuário
            </DialogTitle>
            <DialogDescription>
              Selecione os campos que deseja limpar
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-4 max-h-[400px] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b mb-2">
              <span className="text-xs font-medium text-slate-600">Selecionar/Desmarcar Todos</span>
              <button
                type="button"
                onClick={() => {
                  const allSelected = Object.values(cleanFieldSelection).every(v => v);
                  const newSelection: Record<string, boolean> = {};
                  Object.keys(cleanFieldSelection).forEach(k => { newSelection[k] = !allSelected; });
                  setCleanFieldSelection(newSelection);
                }}
                className="text-xs text-[#4a9f91] hover:underline"
                data-testid="btn-toggle-all-clean"
              >
                {Object.values(cleanFieldSelection).every(v => v) ? 'Desmarcar Todos' : 'Selecionar Todos'}
              </button>
            </div>
            {[
              { key: 'demandDescription', label: 'Descrição da Demanda' },
              { key: 'mainComplaint', label: 'Queixa Principal' },
              { key: 'emotionalState', label: 'Estado Emocional' },
              { key: 'moodAppearance', label: 'Aparência / Humor' },
              { key: 'cognitiveAssessment', label: 'Avaliação Cognitiva' },
              { key: 'behavioralObservations', label: 'Observações Comportamentais' },
              { key: 'familyDynamics', label: 'Dinâmica Familiar' },
              { key: 'socialRelationships', label: 'Relações Sociais' },
              { key: 'riskAssessment', label: 'Avaliação de Risco' },
              { key: 'therapeuticTechniques', label: 'Técnicas Terapêuticas' },
              { key: 'therapeuticObjectives', label: 'Objetivos Terapêuticos' },
              { key: 'diagnosis', label: 'Hipótese Diagnóstica' },
              { key: 'treatmentPlan', label: 'Plano Terapêutico' },
              { key: 'sessionEvolution', label: 'Evolução da Sessão' },
              { key: 'homeworkAssignments', label: 'Tarefas para Casa' },
              { key: 'observations', label: 'Observações' },
            ].map(({ key, label }) => (
              <label key={key} className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cleanFieldSelection[key] || false}
                  onChange={(e) => setCleanFieldSelection(prev => ({ ...prev, [key]: e.target.checked }))}
                  className="rounded border-slate-300 text-[#4a9f91] focus:ring-[#4a9f91]"
                  data-testid={`check-clean-${key}`}
                />
                <span className="text-sm text-slate-700">{label}</span>
                {formData[key as keyof AttendanceFormData] ? (
                  <span className="ml-auto text-[10px] text-green-600">com dados</span>
                ) : (
                  <span className="ml-auto text-[10px] text-slate-300">vazio</span>
                )}
              </label>
            ))}
          </div>
          <DialogFooter className="flex gap-3 sm:flex-row">
            <Button
              variant="outline"
              onClick={() => setCleanModalOpen(false)}
              className="flex-1 rounded-full border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              Cancelar
            </Button>
            <Button
              onClick={() => {
                const updatedData = { ...formData };
                Object.entries(cleanFieldSelection).forEach(([key, selected]) => {
                  if (selected && key in updatedData) {
                    (updatedData as any)[key] = '';
                  }
                });
                onFormDataChange(updatedData);
                setCleanModalOpen(false);
                const count = Object.values(cleanFieldSelection).filter(v => v).length;
                toast({ title: `${count} campo${count > 1 ? 's' : ''} limpo${count > 1 ? 's' : ''}` });
              }}
              className="flex-1 bg-red-500 hover:bg-red-600 text-white rounded-full"
              data-testid="btn-confirm-clean"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Limpar Selecionados
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Seleção de Tipo de Receita - Conforme Portaria SVS/MS nº 344/98 (ANVISA) */}
      <Dialog open={prescricaoModalOpen} onOpenChange={setPrescricaoModalOpen}>
        <DialogContent className="sm:max-w-[550px]" hideCloseButton>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-[#4a9f91]" />
              Gerar Receituário
            </DialogTitle>
            <DialogDescription>
              Selecione o tipo de receita conforme Portaria SVS/MS nº 344/98 (ANVISA)
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-4">
            {/* Receita Simples */}
            <button
              type="button"
              onClick={() => setPrescricaoTipo('simples')}
              className={cn(
                "w-full p-4 text-left rounded-xl border-2 transition-all",
                prescricaoTipo === 'simples'
                  ? "border-[#4a9f91] bg-[#4a9f91]/5"
                  : "border-slate-200 hover:border-slate-300 bg-white"
              )}
              data-testid="btn-receita-simples"
            >
              <div className="flex items-start gap-3">
                <div className={cn(
                  "w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 shrink-0",
                  prescricaoTipo === 'simples' ? "border-[#4a9f91] bg-[#4a9f91]" : "border-slate-300"
                )}>
                  {prescricaoTipo === 'simples' && <Check className="h-3 w-3 text-white" />}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-800">Receita Simples</span>
                    <span className="text-xs text-slate-600">Branca Comum</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Medicamentos não controlados e tarja vermelha sem retenção
                  </p>
                  <div className="flex flex-wrap gap-2 mt-2">
                    <span className="text-[10px] text-green-700">CPF médico não obrigatório</span>
                    <span className="text-[10px] text-green-700">Sem retenção</span>
                  </div>
                </div>
              </div>
            </button>

            {/* Receita de Controle Especial */}
            <button
              type="button"
              onClick={() => setPrescricaoTipo('controle_especial')}
              className={cn(
                "w-full p-4 text-left rounded-xl border-2 transition-all",
                prescricaoTipo === 'controle_especial'
                  ? "border-[#4a9f91] bg-[#4a9f91]/5"
                  : "border-slate-200 hover:border-slate-300 bg-white"
              )}
              data-testid="btn-receita-controle-especial"
            >
              <div className="flex items-start gap-3">
                <div className={cn(
                  "w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 shrink-0",
                  prescricaoTipo === 'controle_especial' ? "border-[#4a9f91] bg-[#4a9f91]" : "border-slate-300"
                )}>
                  {prescricaoTipo === 'controle_especial' && <Check className="h-3 w-3 text-white" />}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-800">Controle Especial</span>
                    <span className="text-xs text-slate-600">2 Vias</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Medicamentos Lista C (antidepressivos, anticonvulsivantes)
                  </p>
                  <div className="flex flex-wrap gap-2 mt-2">
                    <span className="text-[10px] text-amber-700">CPF médico obrigatório</span>
                    <span className="text-[10px] text-amber-700">Endereço obrigatório</span>
                    <span className="text-[10px] text-blue-700">1ª via retida</span>
                  </div>
                </div>
              </div>
            </button>

            {/* Receita B e A ocultas - aguardando integração com certificado digital ICP-Brasil */}
          </div>
          
          <DialogFooter className="flex gap-3 sm:flex-row">
            <Button
              variant="outline"
              onClick={() => setPrescricaoModalOpen(false)}
              className="flex-1 rounded-full border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              Cancelar
            </Button>
            <Button
              onClick={generatePrescriptionPDF}
              className="flex-1 bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
              data-testid="btn-confirm-prescription-type"
            >
              <Download className="h-4 w-4 mr-2" />
              Gerar Receita PDF
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={returnModalOpen} onOpenChange={(open) => { if (!returnSuccess) setReturnModalOpen(open); }}>
        <DialogContent className="sm:max-w-[500px]">
          <AnimatePresence mode="wait">
            {returnSuccess ? (
              <motion.div
                key="success"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                className="flex flex-col items-center justify-center py-10 gap-4"
              >
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 200, damping: 12, delay: 0.1 }}
                  className="w-20 h-20 rounded-full bg-[#4a9f91]/10 flex items-center justify-center"
                >
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 200, damping: 12, delay: 0.3 }}
                  >
                    <CheckCircle2 className="h-10 w-10 text-[#4a9f91]" />
                  </motion.div>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  className="text-center"
                >
                  <p className="text-lg font-semibold text-slate-800">Retorno Agendado!</p>
                  <p className="text-sm text-slate-500 mt-1">
                    {returnDateDisplay} às {returnTime} com {appointment.doctor}
                  </p>
                </motion.div>
              </motion.div>
            ) : (
              <motion.div key="form" initial={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <CalendarIcon className="h-5 w-5 text-[#4a9f91]" />
                    Agendar Retorno
                  </DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-50">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="bg-slate-200 text-slate-600">
                        {appointment.patientName.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-medium text-slate-700">{appointment.patientName}</p>
                      <p className="text-xs text-slate-500">{appointment.doctor} • {appointment.specialty}</p>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Data do Retorno (dd/mm/aaaa)</Label>
                    <Input
                      type="text"
                      placeholder="dd/mm/aaaa"
                      value={returnDateDisplay}
                      onChange={(e) => {
                        let value = e.target.value.replace(/\D/g, '');
                        if (value.length > 8) value = value.slice(0, 8);
                        if (value.length >= 5) {
                          value = value.slice(0, 2) + '/' + value.slice(2, 4) + '/' + value.slice(4);
                        } else if (value.length >= 3) {
                          value = value.slice(0, 2) + '/' + value.slice(2);
                        }
                        setReturnDateDisplay(value);
                        if (value.length === 10) {
                          const [day, month, year] = value.split('/');
                          const parsed = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
                          const todayStart = new Date();
                          todayStart.setHours(0, 0, 0, 0);
                          if (!isNaN(parsed.getTime()) && parsed >= todayStart) {
                            setReturnDate(format(parsed, 'yyyy-MM-dd'));
                            setReturnTime('');
                          }
                        }
                      }}
                      className="rounded-full"
                      data-testid="input-return-date"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Horários Disponíveis</Label>
                    {loadingAvailability ? (
                      <div className="flex items-center justify-center py-4">
                        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#4a9f91]" />
                      </div>
                    ) : availableSlots.length === 0 ? (
                      <div className="text-center py-4 text-slate-400 text-sm">
                        Nenhum horário disponível nesta data
                      </div>
                    ) : (
                      <div className="grid grid-cols-4 gap-2 max-h-[200px] overflow-y-auto">
                        {availableSlots.map((slot) => (
                          <Button
                            key={slot.time}
                            variant={returnTime === slot.time ? "default" : "outline"}
                            size="sm"
                            onClick={() => setReturnTime(slot.time)}
                            className={cn(
                              "rounded-full text-xs",
                              returnTime === slot.time 
                                ? "bg-[#4a9f91] hover:bg-[#5cc4b3] text-white" 
                                : "border-slate-200 text-slate-600 hover:bg-slate-50"
                            )}
                            data-testid={`slot-${slot.time}`}
                          >
                            {slot.time}
                          </Button>
                        ))}
                      </div>
                    )}
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Cobrança do Retorno</Label>
                    <div className="flex gap-3">
                      <Button
                        type="button"
                        variant={returnPaymentType === 'exempt' ? "default" : "outline"}
                        size="sm"
                        onClick={() => setReturnPaymentType('exempt')}
                        className={cn(
                          "flex-1 rounded-full",
                          returnPaymentType === 'exempt'
                            ? "bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
                            : "border-slate-200 text-slate-600 hover:bg-slate-50"
                        )}
                        data-testid="btn-exempt"
                      >
                        Isento
                      </Button>
                      <Button
                        type="button"
                        variant={returnPaymentType === 'charged' ? "default" : "outline"}
                        size="sm"
                        onClick={() => setReturnPaymentType('charged')}
                        className={cn(
                          "flex-1 rounded-full",
                          returnPaymentType === 'charged'
                            ? "bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
                            : "border-slate-200 text-slate-600 hover:bg-slate-50"
                        )}
                        data-testid="btn-charged"
                      >
                        Cobrado
                      </Button>
                    </div>
                  </div>
                </div>
                <div className="flex gap-3 pt-4 border-t mt-4">
                  <Button
                    variant="outline"
                    onClick={() => setReturnModalOpen(false)}
                    className="flex-1 rounded-full border-slate-200 text-slate-600 hover:bg-slate-50"
                  >
                    Cancelar
                  </Button>
                  <Button
                    onClick={handleScheduleReturn}
                    disabled={!returnDate || !returnTime || createReturnMutation.isPending}
                    className="flex-1 bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
                    data-testid="btn-confirm-return"
                  >
                    Agendar Retorno
                  </Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </DialogContent>
      </Dialog>
      <Dialog open={recordingModalOpen} onOpenChange={(open) => {
        if (!open && (transcriptionText || aiResults)) {
          setConfirmCloseRecordingOpen(true);
          return;
        }
        setRecordingModalOpen(open);
        if (!open) {
          setTranscriptionText('');
          setAiResults(null);
          if (isRecording) {
            stopRecording();
          }
          resetRecording();
        }
      }}>
        <DialogContent className="sm:max-w-[600px] max-h-[85vh] flex flex-col p-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <Mic className="h-5 w-5 text-[#4a9f91]" />
              Gravar Consulta
            </DialogTitle>
            <DialogDescription>
              Grave o áudio da consulta e transcreva para análise com IA
            </DialogDescription>
          </DialogHeader>
          {renderRecordingModalBody()}
        </DialogContent>
      </Dialog>
      <AlertDialog open={confirmCloseRecordingOpen} onOpenChange={setConfirmCloseRecordingOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Descartar transcrição?</AlertDialogTitle>
            <AlertDialogDescription>
              O conteúdo transcrito e a análise de IA serão apagados permanentemente. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex gap-3 sm:flex-row">
            <AlertDialogCancel className="flex-1 rounded-full">
              Voltar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setRecordingModalOpen(false);
                setTranscriptionText('');
                setAiResults(null);
                setSelectedAiFields({
                  mainComplaint: true,
                  symptoms: true,
                  suggestedDiagnosis: true,
                  suggestedTreatment: true,
                  suggestedPrescriptions: true,
                  suggestedExams: true,
                });
                setConfirmCloseRecordingOpen(false);
              }}
              className="flex-1 bg-red-500 hover:bg-red-600 text-white rounded-full"
            >
              Descartar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Dialog open={showAddMedicationModal} onOpenChange={setShowAddMedicationModal}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pill className="h-5 w-5 text-[#4a9f91]" />
              Adicionar Novo Medicamento
            </DialogTitle>
            <DialogDescription>
              Preencha os dados do medicamento para adicioná-lo ao sistema.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium">Nome do Medicamento</Label>
              <Input
                placeholder="Nome do medicamento..."
                value={validatedMedicationName || newMedicationData.name}
                onChange={(e) => {
                  setNewMedicationData({ ...newMedicationData, name: e.target.value });
                  setValidatedMedicationName('');
                }}
                className="rounded-xl"
                data-testid="input-new-medication-name"
              />
              {isValidatingMedication && (
                <div className="flex items-center gap-2 text-sm text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Validando nome com IA...
                </div>
              )}
              {validatedMedicationName && validatedMedicationName !== newMedicationData.name && (
                <div className="flex items-center gap-2 p-2">
                  <Sparkles className="h-4 w-4 text-green-600" />
                  <span className="text-sm text-green-700">
                    Sugestão da IA: <strong>{validatedMedicationName}</strong>
                  </span>
                </div>
              )}
            </div>
            
            <div className="space-y-2">
              <Label className="text-sm font-medium">Princípio Ativo (opcional)</Label>
              <Input
                placeholder="Ex: Dipirona Sódica"
                value={newMedicationData.activeIngredient}
                onChange={(e) => setNewMedicationData({ ...newMedicationData, activeIngredient: e.target.value })}
                className="rounded-xl"
                data-testid="input-new-medication-active"
              />
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label className="text-sm font-medium">Concentração</Label>
                <Input
                  placeholder="Ex: 500mg"
                  value={newMedicationData.concentration}
                  onChange={(e) => setNewMedicationData({ ...newMedicationData, concentration: e.target.value })}
                  className="rounded-xl"
                  data-testid="input-new-medication-concentration"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium">Forma Farmacêutica</Label>
                <Select
                  value={newMedicationData.form}
                  onValueChange={(value) => setNewMedicationData({ ...newMedicationData, form: value })}
                >
                  <SelectTrigger className="rounded-xl" data-testid="select-new-medication-form">
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Comprimido">Comprimido</SelectItem>
                    <SelectItem value="Cápsula">Cápsula</SelectItem>
                    <SelectItem value="Solução Oral">Solução Oral</SelectItem>
                    <SelectItem value="Suspensão">Suspensão</SelectItem>
                    <SelectItem value="Injetável">Injetável</SelectItem>
                    <SelectItem value="Pomada">Pomada</SelectItem>
                    <SelectItem value="Creme">Creme</SelectItem>
                    <SelectItem value="Gel">Gel</SelectItem>
                    <SelectItem value="Colírio">Colírio</SelectItem>
                    <SelectItem value="Spray">Spray</SelectItem>
                    <SelectItem value="Aerossol">Aerossol</SelectItem>
                    <SelectItem value="Supositório">Supositório</SelectItem>
                    <SelectItem value="Adesivo">Adesivo Transdérmico</SelectItem>
                    <SelectItem value="Outro">Outro</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <div className="flex gap-3 w-full">
              <Button
                variant="outline"
                onClick={() => setShowAddMedicationModal(false)}
                className="flex-1 rounded-full border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                Cancelar
              </Button>
              <Button
                onClick={handleSaveNewMedication}
                disabled={!newMedicationData.name && !validatedMedicationName}
                className="flex-1 bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
                data-testid="btn-save-new-medication"
              >
                Adicionar Medicamento
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function DocumentsTab({ clientId, isEditable = false }: { clientId: string | null; isEditable?: boolean }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [documentToDelete, setDocumentToDelete] = useState<MedicalDocument | null>(null);
  const [newDocName, setNewDocName] = useState("");
  const [newDocType, setNewDocType] = useState("exam");
  const [newDocDescription, setNewDocDescription] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [documentFilter, setDocumentFilter] = useState<string>("all");

  const { data: documents = [] } = useQuery<(MedicalDocument & { hasFile?: boolean })[]>({
    queryKey: ["/api/medical-documents", clientId],
    queryFn: async () => {
      if (!clientId) return [];
      const res = await fetch(`/api/medical-documents/${clientId}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!clientId,
  });

  const uploadMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch("/api/medical-documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to upload");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/medical-documents", clientId] });
      setUploadDialogOpen(false);
      setNewDocName("");
      setNewDocType("exam");
      setNewDocDescription("");
      setSelectedFile(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/medical-documents/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/medical-documents", clientId] });
    },
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      if (!newDocName) {
        setNewDocName(file.name.replace(/\.[^/.]+$/, ""));
      }
    }
  };

  const handleUpload = async () => {
    if (!selectedFile || !newDocName || !clientId) return;

    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(",")[1];
      uploadMutation.mutate({
        clientId,
        name: newDocName,
        type: newDocType,
        description: newDocDescription,
        fileName: selectedFile.name,
        fileSize: selectedFile.size,
        mimeType: selectedFile.type,
        fileData: base64,
        doctorId: user?.id,
        doctorName: user?.name,
        documentDate: format(new Date(), "yyyy-MM-dd"),
      });
    };
    reader.readAsDataURL(selectedFile);
  };

  if (!clientId) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-slate-400">
        <FileText className="h-12 w-12 mb-3 opacity-50" />
        <p>Paciente não vinculado</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-6 py-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <h4 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Documentos ({documents.length})
          </h4>
          <Select value={documentFilter} onValueChange={setDocumentFilter}>
            <SelectTrigger className="w-full sm:w-[180px] h-8 text-xs rounded-full" data-testid="select-document-filter">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="prontuario">Prontuário</SelectItem>
              <SelectItem value="receituario">Receituário</SelectItem>
              <SelectItem value="solicitacao_exames">Exame</SelectItem>
              <SelectItem value="atestado">Atestado</SelectItem>
              <SelectItem value="audio">Gravação</SelectItem>
              <SelectItem value="other">Outro</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {(() => {
          const filteredDocuments = documentFilter === 'all' 
            ? documents 
            : documents.filter(doc => {
                if (documentFilter === 'atestado') return doc.type === 'certificate' || doc.type === 'atestado';
                if (documentFilter === 'solicitacao_exames') return doc.type === 'solicitacao_exames' || doc.type === 'exam';
                if (documentFilter === 'receituario') return doc.type === 'receituario' || doc.type === 'prescription';
                return doc.type === documentFilter;
              });
          
          if (filteredDocuments.length === 0) {
            return (
              <div className="flex flex-col items-center justify-center py-8 text-slate-400">
                <FileText className="h-10 w-10 mb-2 opacity-50" />
                <p className="text-sm">{documentFilter === 'all' ? 'Nenhum documento' : 'Nenhum documento encontrado'}</p>
              </div>
            );
          }
          
          return (
            <div className="space-y-2">
              {filteredDocuments.map((doc) => {
                const docType = DOCUMENT_TYPES[doc.type] || DOCUMENT_TYPES['other'];
              return (
                <div
                  key={doc.id}
                  className="flex items-center gap-2 sm:gap-3 p-2 sm:p-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors"
                  data-testid={`document-${doc.id}`}
                >
                  <div className="h-8 w-8 sm:h-10 sm:w-10 flex items-center justify-center shrink-0">
                    <FileText className="h-4 w-4 sm:h-5 sm:w-5 text-slate-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1 sm:gap-2 mb-0.5">
                      <span className="text-xs sm:text-sm font-medium text-slate-700 truncate">{doc.name}</span>
                      <span className="text-[10px] font-medium text-slate-500 shrink-0">{docType.label}</span>
                    </div>
                    {doc.description && (
                      <p className="text-xs text-slate-600 mb-0.5 truncate">{doc.description}</p>
                    )}
                    <p className="text-[10px] sm:text-xs text-slate-400 truncate">
                      {doc.documentDate && formatBrazilianDate(doc.documentDate)}
                      {doc.doctorName && ` • Dr(a). ${doc.doctorName}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    {(doc.fileData || doc.hasFile) && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 rounded-full"
                        onClick={async () => {
                          try {
                            if (doc.fileData) {
                              const link = document.createElement("a");
                              link.href = `data:${doc.mimeType};base64,${doc.fileData}`;
                              link.download = doc.fileName;
                              link.click();
                            } else {
                              const res = await fetch(`/api/medical-documents/download/${doc.id}`);
                              if (!res.ok) throw new Error("Erro ao baixar");
                              const data = await res.json();
                              const link = document.createElement("a");
                              link.href = `data:${data.mimeType};base64,${data.fileData}`;
                              link.download = data.fileName;
                              link.click();
                            }
                          } catch {
                            toast({ title: "Erro ao baixar documento", variant: "destructive" });
                          }
                        }}
                        data-testid={`btn-download-${doc.id}`}
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 rounded-full text-red-500 hover:text-red-600 hover:bg-red-50"
                      onClick={() => {
                        setDocumentToDelete(doc);
                        setDeleteDialogOpen(true);
                      }}
                      data-testid={`btn-delete-${doc.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              );
              })}
            </div>
          );
        })()}
      </div>

      <div className="shrink-0 bg-white py-2 sm:py-3 px-3 sm:px-6 border-t border-slate-400">
        <Button
          onClick={() => setUploadDialogOpen(true)}
          disabled={!isEditable}
          className="w-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full disabled:opacity-50 text-xs sm:text-sm"
          data-testid="btn-upload-document"
        >
          <Upload className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-1.5 sm:mr-2" />
          Enviar Documento
        </Button>
        {!isEditable && (
          <p className="text-[10px] sm:text-xs text-slate-400 text-center mt-2">
            Inicie o atendimento para enviar documentos
          </p>
        )}
      </div>

      <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Enviar Documento</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Arquivo</Label>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-full border-slate-200 text-slate-600 hover:bg-slate-50"
                  onClick={() => document.getElementById('file-input-upload')?.click()}
                >
                  Escolher Arquivo
                </Button>
                <span className="text-sm text-slate-500 truncate">
                  {selectedFile ? selectedFile.name : "Nenhum arquivo selecionado"}
                </span>
                <input
                  id="file-input-upload"
                  type="file"
                  onChange={handleFileSelect}
                  className="hidden"
                  data-testid="input-file"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Nome do Documento</Label>
              <Input
                value={newDocName}
                onChange={(e) => setNewDocName(e.target.value)}
                placeholder="Nome do documento"
                className="rounded-full"
                data-testid="input-doc-name"
              />
            </div>
            <div className="space-y-2">
              <Label>Tipo</Label>
              <select
                value={newDocType}
                onChange={(e) => setNewDocType(e.target.value)}
                className="w-full h-10 px-3 rounded-full border bg-background text-sm"
                data-testid="select-doc-type"
              >
                {Object.entries(DOCUMENT_TYPES).map(([key, { label }]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label>Descrição (opcional)</Label>
              <Textarea
                value={newDocDescription}
                onChange={(e) => setNewDocDescription(e.target.value)}
                placeholder="Descrição do documento..."
                className="rounded-xl"
                data-testid="input-doc-description"
              />
            </div>
          </div>
          <DialogFooter className="flex gap-3 sm:flex-row">
            <Button
              variant="outline"
              onClick={() => setUploadDialogOpen(false)}
              className="flex-1 rounded-full border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              Cancelar
            </Button>
            <Button
              onClick={handleUpload}
              disabled={!selectedFile || !newDocName || uploadMutation.isPending}
              className="flex-1 bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
              data-testid="btn-confirm-upload"
            >
              Enviar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Documento</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir o documento "{documentToDelete?.name}"? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex gap-3 sm:flex-row">
            <AlertDialogCancel className="flex-1 rounded-full border-slate-200 text-slate-600 hover:bg-slate-50">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (documentToDelete) {
                  deleteMutation.mutate(documentToDelete.id);
                  setDeleteDialogOpen(false);
                  setDocumentToDelete(null);
                }
              }}
              className="flex-1 bg-red-500 hover:bg-red-600 text-white rounded-full"
              data-testid="btn-confirm-delete"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function ProntuarioPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { moduleAiTranscription } = useClinicModules();

  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("atendimento");
  const [prontuarioSubMenu, setProntuarioSubMenu] = useState<string>("vitais");
  const [selectedDoctor, setSelectedDoctor] = useState<string>("all");
  const [attendanceFormData, setAttendanceFormData] = useState<AttendanceFormData>(initialAttendanceForm);
  const [attendanceId, setAttendanceId] = useState<string | null>(null);
  const [attendanceDuration, setAttendanceDuration] = useState<number>(0);
  const [saveButtonState, setSaveButtonState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [hasSavedProgress, setHasSavedProgress] = useState(false);
  const [lastSavedFormData, setLastSavedFormData] = useState<AttendanceFormData>(initialAttendanceForm);
  
  const hasUnsavedChanges = useMemo(() => {
    return JSON.stringify(attendanceFormData) !== JSON.stringify(lastSavedFormData);
  }, [attendanceFormData, lastSavedFormData]);
  const [showFinishAnimation, setShowFinishAnimation] = useState(false);
  const [secondaryFilter, setSecondaryFilter] = useState<string>('all');
  const [statusChangeModal, setStatusChangeModal] = useState<{ open: boolean; appointment: Appointment | null }>({ open: false, appointment: null });
  const [revenueModalOpen, setRevenueModalOpen] = useState(false);
  const [revenuePeriod, setRevenuePeriod] = useState<string>('today');
  const [breakModalOpen, setBreakModalOpen] = useState(false);
  const [breakStartDate, setBreakStartDate] = useState<string>('');
  const [breakEndDate, setBreakEndDate] = useState<string>('');
  const [breakStartTime, setBreakStartTime] = useState<string>('');
  const [breakEndTime, setBreakEndTime] = useState<string>('');
  const [breakReason, setBreakReason] = useState<string>('');
  const [selectedBreakDoctor, setSelectedBreakDoctor] = useState<string>('');
  const [selectedBreakIds, setSelectedBreakIds] = useState<Set<string>>(new Set());
  const [isDeletingBulk, setIsDeletingBulk] = useState(false);
  const [pendingBreaks, setPendingBreaks] = useState<Array<{
    doctorId: string;
    doctorName: string;
    date: string;
    startTime: string;
    endTime: string;
    reason: string;
  }>>([]);
  const [conflictModalOpen, setConflictModalOpen] = useState(false);
  const [conflictingAppointments, setConflictingAppointments] = useState<Appointment[]>([]);
  const [videoCallActive, setVideoCallActive] = useState(false);
  const [videoCallRemoteStream, setVideoCallRemoteStream] = useState<MediaStream | null>(null);

  const [patientOnline, setPatientOnline] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const skipServerSyncRef = useRef(false);
  const [signatureModalOpen, setSignatureModalOpen] = useState(false);
  const [progressModalOpen, setProgressModalOpen] = useState(false);
  const { data: parentRecordingCredits } = useQuery<{ credits: number }>({
    queryKey: ['recording-credits'],
    queryFn: async () => {
      const response = await fetch('/api/recording-credits');
      if (!response.ok) throw new Error('Failed to fetch credits');
      return response.json();
    },
  });
  const [recordingModalTrigger, setRecordingModalTrigger] = useState(0);
  const recordingControlsRef = useRef<{ startRecording: (remoteStream?: MediaStream | null) => void; stopRecording: () => void } | null>(null);
  const [recordingBridgeState, setRecordingBridgeState] = useState<{
    isRecording: boolean;
    recordingDuration: number;
    audioUrl: string | null;
    isProcessingAI: boolean;
    transcriptionText: string;
    aiResults: any;
  } | null>(null);
  const [pendingBreakToAdd, setPendingBreakToAdd] = useState<Array<{
    doctorId: string;
    doctorName: string;
    date: string;
    startTime: string;
    endTime: string;
    reason: string;
  }> | null>(null);

  const dateStr = format(selectedDate, "yyyy-MM-dd");

  const { data: appointments = [], isLoading: loadingAppointments } = useQuery<Appointment[]>({
    queryKey: ["/api/appointments", dateStr],
    queryFn: async () => {
      const res = await fetch(`/api/appointments?date=${dateStr}`);
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
  });

  const { data: teamMembers = [] } = useQuery<TeamMember[]>({
    queryKey: ["/api/team"],
    queryFn: async () => {
      const res = await fetch("/api/team");
      if (!res.ok) return [];
      return res.json();
    },
  });

  const doctors = useMemo(() => 
    teamMembers.filter(m => m.isActive && (m.crm || (m.specialties && m.specialties.length > 0))),
    [teamMembers]
  );

  const selectedDoctorRecordType = useMemo(() => {
    if (!selectedAppointment) return 'geral';
    // Specialty of the appointment is always the source of truth
    if (selectedAppointment.specialty?.toLowerCase() === 'psicologia') return 'psicologia';
    // If appointment has any explicit specialty (non-psychology), always use geral
    if (selectedAppointment.specialty) return 'geral';
    // Only fall back to doctor's medicalRecordType for appointments with no specialty set
    const doctor = teamMembers.find(m => m.name === selectedAppointment.doctor);
    return doctor?.medicalRecordType || 'geral';
  }, [selectedAppointment, teamMembers]);

  useEffect(() => {
    if (selectedAppointment && dialogOpen) {
      let rt = 'geral';
      if (selectedAppointment.specialty?.toLowerCase() === 'psicologia') {
        rt = 'psicologia';
      } else if (!selectedAppointment.specialty) {
        // Only use doctor's medicalRecordType when no specialty is set
        const doctor = teamMembers.find(m => m.name === selectedAppointment.doctor);
        rt = doctor?.medicalRecordType || 'geral';
      }
      if (rt === 'psicologia') {
        setProntuarioSubMenu('demanda');
      } else {
        setProntuarioSubMenu('vitais');
      }
    }
  }, [selectedAppointment, dialogOpen, teamMembers]);

  // Query para dados do cliente selecionado (para videochamada)
  const { data: videoClientData } = useQuery<Client>({
    queryKey: ["/api/clients", selectedAppointment?.clientId],
    queryFn: async () => {
      const res = await fetch(`/api/clients/${selectedAppointment?.clientId}`);
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: !!selectedAppointment?.clientId && videoCallActive,
  });

  // Query para configurações da clínica (para videochamada)
  const { data: videoClinicSettings } = useQuery<{
    clinicName?: string;
    address?: string;
    addressNumber?: string;
    city?: string;
    state?: string;
    phone?: string;
    cnpj?: string;
  }>({
    queryKey: ["/api/clinic-settings"],
    queryFn: async () => {
      const res = await fetch("/api/clinic-settings");
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: videoCallActive,
  });

  const getRevenuePeriodDates = useMemo(() => {
    const today = new Date();
    switch (revenuePeriod) {
      case 'today':
        return { startDate: format(today, 'yyyy-MM-dd'), endDate: format(today, 'yyyy-MM-dd') };
      case 'week':
        return { 
          startDate: format(startOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd'),
          endDate: format(endOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd')
        };
      case 'month':
        return {
          startDate: format(startOfMonth(today), 'yyyy-MM-dd'),
          endDate: format(endOfMonth(today), 'yyyy-MM-dd')
        };
      case 'last7days':
        return {
          startDate: format(subDays(today, 6), 'yyyy-MM-dd'),
          endDate: format(today, 'yyyy-MM-dd')
        };
      case 'last30days':
        return {
          startDate: format(subDays(today, 29), 'yyyy-MM-dd'),
          endDate: format(today, 'yyyy-MM-dd')
        };
      case 'year':
        return {
          startDate: format(subMonths(today, 11), 'yyyy-MM-dd'),
          endDate: format(today, 'yyyy-MM-dd')
        };
      default:
        return { startDate: format(today, 'yyyy-MM-dd'), endDate: format(today, 'yyyy-MM-dd') };
    }
  }, [revenuePeriod]);

  const { data: revenueAppointments = [] } = useQuery<Appointment[]>({
    queryKey: ["/api/appointments/revenue", getRevenuePeriodDates.startDate, getRevenuePeriodDates.endDate],
    queryFn: async () => {
      const { startDate, endDate } = getRevenuePeriodDates;
      const res = await fetch(`/api/appointments?startDate=${startDate}&endDate=${endDate}`);
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: revenueModalOpen,
  });

  // Query para buscar taxas de cartão configuradas
  const { data: revenuePaymentFees } = useQuery<{
    creditFeePercentage: string;
    debitFeePercentage: string;
    pixFeePercentage: string;
  }>({
    queryKey: ["/api/finance/payment-fees/revenue"],
    queryFn: async () => {
      const res = await fetch("/api/finance/payment-fees", { credentials: "include" });
      if (!res.ok) return { creditFeePercentage: "0", debitFeePercentage: "0", pixFeePercentage: "0" };
      return res.json();
    },
    enabled: revenueModalOpen,
  });

  const { data: revenueClinicSettings } = useQuery<any>({
    queryKey: ["/api/clinic-settings/revenue"],
    queryFn: async () => {
      const res = await fetch("/api/clinic-settings", { credentials: "include" });
      if (!res.ok) return null;
      return res.json();
    },
    enabled: revenueModalOpen,
  });

  // Query para buscar pausas existentes do médico selecionado
  const { data: existingBreaks = [] } = useQuery<Array<{
    id: string;
    doctorId: string;
    doctorName: string;
    date: string;
    startTime: string;
    endTime: string;
    reason: string | null;
    isActive: boolean;
  }>>({
    queryKey: ["/api/doctor-breaks", selectedBreakDoctor],
    queryFn: async () => {
      if (!selectedBreakDoctor) return [];
      const res = await fetch(`/api/doctor-breaks?doctorId=${selectedBreakDoctor}`);
      if (!res.ok) throw new Error("Failed to fetch breaks");
      return res.json();
    },
    enabled: !!selectedBreakDoctor && breakModalOpen,
  });

  // Mutation para deletar pausa existente
  const deleteBreakMutation = useMutation({
    mutationFn: async (breakId: string) => {
      const res = await fetch(`/api/doctor-breaks/${breakId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete break");
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Pausa removida com sucesso!" });
      queryClient.invalidateQueries({ predicate: (query) => {
        const key = query.queryKey[0];
        return typeof key === 'string' && key.startsWith('/api/doctor-breaks');
      }});
    },
    onError: () => {
      toast({ title: "Erro ao remover pausa", variant: "destructive" });
    },
  });

  // Filtrar pausas futuras (a partir de hoje)
  const futureBreaks = useMemo(() => {
    const today = format(new Date(), 'yyyy-MM-dd');
    return existingBreaks
      .filter(brk => brk.isActive && brk.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
  }, [existingBreaks]);

  const { data: selectedClient } = useQuery<Client>({
    queryKey: ["/api/clients", selectedAppointment?.clientId],
    queryFn: async () => {
      if (!selectedAppointment?.clientId) return null;
      const res = await fetch(`/api/clients/${selectedAppointment.clientId}`);
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!selectedAppointment?.clientId,
  });

  const { data: sessionCountData } = useQuery<{ count: number }>({
    queryKey: ["/api/attendance-records/count-sessions", selectedAppointment?.clientId],
    queryFn: async () => {
      if (!selectedAppointment?.clientId) return { count: 0 };
      const res = await fetch(`/api/attendance-records/count-sessions/${selectedAppointment.clientId}?currentAppointmentId=${selectedAppointment.id}`);
      if (!res.ok) return { count: 0 };
      return res.json();
    },
    enabled: !!selectedAppointment?.clientId && dialogOpen && selectedDoctorRecordType === 'psicologia',
  });

  const { data: existingRecord } = useQuery({
    queryKey: ["/api/attendance-records", selectedAppointment?.id],
    queryFn: async () => {
      if (!selectedAppointment?.id) return null;
      const res = await fetch(`/api/attendance-records/${selectedAppointment.id}`);
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!selectedAppointment?.id && dialogOpen,
  });

  useEffect(() => {
    // Don't overwrite form data when video call is active or just returned from video call
    if (existingRecord && dialogOpen && !videoCallActive) {
      // Skip sync if we just came from video call (data is already synced)
      if (skipServerSyncRef.current) {
        skipServerSyncRef.current = false;
        setAttendanceId(existingRecord.id);
        return;
      }
      setAttendanceId(existingRecord.id);
      const loadedFormData = {
        bloodPressure: existingRecord.bloodPressure || '',
        heartRate: existingRecord.heartRate?.toString() || '',
        temperature: existingRecord.temperature?.toString() || '',
        weight: existingRecord.weight?.toString() || '',
        height: existingRecord.height?.toString() || '',
        oxygenSaturation: existingRecord.oxygenSaturation?.toString() || '',
        mainComplaint: existingRecord.mainComplaint || '',
        historyPresentIllness: existingRecord.historyPresentIllness || '',
        physicalExamination: existingRecord.physicalExamination || '',
        diagnosis: existingRecord.diagnosis || '',
        treatmentPlan: existingRecord.treatmentPlan || '',
        prescriptions: existingRecord.prescriptions || '',
        examRequests: existingRecord.examRequests || '',
        returnDate: existingRecord.returnDate || '',
        observations: existingRecord.observations || '',
        certificateDays: attendanceFormData.certificateDays || '',
        sessionNumber: existingRecord.sessionNumber?.toString() || '',
        demandDescription: existingRecord.demandDescription || '',
        emotionalState: existingRecord.emotionalState || '',
        moodAppearance: existingRecord.moodAppearance || '',
        familyDynamics: existingRecord.familyDynamics || '',
        socialRelationships: existingRecord.socialRelationships || '',
        cognitiveAssessment: existingRecord.cognitiveAssessment || '',
        behavioralObservations: existingRecord.behavioralObservations || '',
        therapeuticTechniques: existingRecord.therapeuticTechniques || '',
        therapeuticObjectives: existingRecord.therapeuticObjectives || '',
        sessionEvolution: existingRecord.sessionEvolution || '',
        riskAssessment: existingRecord.riskAssessment || '',
        homeworkAssignments: existingRecord.homeworkAssignments || '',
      };
      setAttendanceFormData(loadedFormData);
      setLastSavedFormData(loadedFormData);
    }
  }, [existingRecord, dialogOpen, videoCallActive]);

  useEffect(() => {
    // Run AFTER existingRecord effect (existingRecord in deps ensures this fires after Effect 1)
    // Only override sessionNumber for active (non-completed) psychology appointments
    if (sessionCountData && dialogOpen && selectedDoctorRecordType === 'psicologia') {
      const activeStatuses = ['in-progress', 'checkin', 'confirmed', 'scheduled'];
      const isActiveSession = !selectedAppointment || activeStatuses.includes(selectedAppointment.status);
      if (!isActiveSession) return; // Don't recalculate for completed/historical sessions
      const nextSession = (sessionCountData.count + 1).toString();
      setAttendanceFormData(prev => ({ ...prev, sessionNumber: nextSession }));
    }
  }, [sessionCountData, existingRecord, dialogOpen, selectedDoctorRecordType, selectedAppointment?.status]);

  // Socket connection for patient online status
  useEffect(() => {
    if (!selectedAppointment?.id || selectedAppointment?.attendanceType !== 'telemedicina') {
      setPatientOnline(false);
      return;
    }

    const roomId = (selectedAppointment as any).telemedicineRoomId || `room_${selectedAppointment.id}`;
    
    // Connect to socket
    if (!socketRef.current) {
      socketRef.current = io({
        transports: ['websocket', 'polling'],
      });
    }

    const socket = socketRef.current;

    const handlePatientOnline = ({ roomId: eventRoomId, online }: { roomId: string; online: boolean }) => {
      if (eventRoomId === roomId) {
        setPatientOnline(online);
      }
    };

    socket.on("patient-online", handlePatientOnline);
    
    // Check current status
    socket.emit("check-patient-online", roomId);

    return () => {
      socket.off("patient-online", handlePatientOnline);
    };
  }, [selectedAppointment?.id, selectedAppointment?.attendanceType]);

  // Cleanup socket on unmount
  useEffect(() => {
    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, []);

  const updateAppointmentMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Appointment> }) => {
      const res = await fetch(`/api/appointments/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
    },
  });

  const currentDoctor = useMemo(() => {
    if (!user) return null;
    return teamMembers.find(m => m.name === user.name);
  }, [user, teamMembers]);

  const createBreakMutation = useMutation({
    mutationFn: async (breaks: Array<{ doctorId: string; doctorName: string; date: string; startTime: string; endTime: string; reason?: string }>) => {
      const results = [];
      for (const data of breaks) {
        const res = await fetch("/api/doctor-breaks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error("Failed to create break");
        results.push(await res.json());
      }
      return results;
    },
    onSuccess: (data) => {
      toast({ title: `${data.length} pausa(s) programada(s) com sucesso!` });
      setBreakModalOpen(false);
      setBreakStartDate('');
      setBreakEndDate('');
      setBreakStartTime('');
      setBreakEndTime('');
      setBreakReason('');
      setSelectedBreakDoctor('');
      setPendingBreaks([]);
      queryClient.invalidateQueries({ predicate: (query) => {
        const key = query.queryKey[0];
        return typeof key === 'string' && key.startsWith('/api/doctor-breaks');
      }});
    },
    onError: () => {
      toast({ title: "Erro ao programar pausas", variant: "destructive" });
    },
  });

  const handleAddBreakToList = async () => {
    const doctor = doctors.find(d => d.id === selectedBreakDoctor);
    if (!doctor || !breakStartDate || !breakEndDate || !breakStartTime || !breakEndTime) return;
    
    const startDate = parseISO(breakStartDate);
    const endDate = parseISO(breakEndDate);
    const dates = eachDayOfInterval({ start: startDate, end: endDate });
    
    const newBreaks = dates.map(date => ({
      doctorId: doctor.id,
      doctorName: doctor.name,
      date: format(date, 'yyyy-MM-dd'),
      startTime: breakStartTime,
      endTime: breakEndTime,
      reason: breakReason,
    }));

    // Verificar conflitos com consultas existentes
    try {
      const conflictChecks = await Promise.all(
        newBreaks.map(async (brk) => {
          const res = await fetch(`/api/appointments?date=${brk.date}`);
          if (!res.ok) return [];
          const dayAppointments: Appointment[] = await res.json();
          
          // Filtrar consultas do médico que conflitam com o horário da pausa
          const breakStart = parseInt(brk.startTime.replace(':', ''));
          const breakEnd = parseInt(brk.endTime.replace(':', ''));
          
          return dayAppointments.filter(apt => {
            if (apt.doctor !== doctor.name) return false;
            if (apt.status === 'cancelled') return false;
            
            const aptTime = parseInt(apt.time.replace(':', ''));
            const aptEnd = aptTime + Math.floor((apt.duration || 30) / 60) * 100 + ((apt.duration || 30) % 60);
            
            // Verifica se há sobreposição
            return aptTime < breakEnd && aptEnd > breakStart;
          });
        })
      );
      
      const allConflicts = conflictChecks.flat();
      
      if (allConflicts.length > 0) {
        // Há conflitos - abrir modal de conflitos
        setConflictingAppointments(allConflicts);
        setPendingBreakToAdd(newBreaks);
        setConflictModalOpen(true);
      } else {
        // Sem conflitos - adicionar normalmente
        setPendingBreaks(prev => [...prev, ...newBreaks]);
        setBreakStartDate('');
        setBreakEndDate('');
        setBreakStartTime('');
        setBreakEndTime('');
        setBreakReason('');
      }
    } catch (error) {
      console.error('Erro ao verificar conflitos:', error);
      // Em caso de erro, adicionar mesmo assim
      setPendingBreaks(prev => [...prev, ...newBreaks]);
      setBreakStartDate('');
      setBreakEndDate('');
      setBreakStartTime('');
      setBreakEndTime('');
      setBreakReason('');
    }
  };

  const handleRemoveBreakFromList = (index: number) => {
    setPendingBreaks(prev => prev.filter((_, i) => i !== index));
  };

  const handleCreateBreaks = () => {
    if (pendingBreaks.length === 0) return;
    createBreakMutation.mutate(pendingBreaks);
  };

  // Funções para lidar com conflitos
  const handleCancelConflictingAppointment = async (appointmentId: string) => {
    try {
      // Encontrar a consulta para pegar as notas existentes
      const apt = conflictingAppointments.find(a => a.id === appointmentId);
      const breakDoctor = doctors.find(d => d.id === selectedBreakDoctor);
      const breakInfo = `[Cancelado devido a pausa do ${breakDoctor?.name || 'médico'} em ${format(new Date(), 'dd/MM/yyyy HH:mm', { locale: ptBR })}]`;
      const updatedNotes = apt?.notes ? `${apt.notes}\n${breakInfo}` : breakInfo;
      
      const res = await fetch(`/api/appointments/${appointmentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          status: 'cancelled',
          notes: updatedNotes
        }),
      });
      if (!res.ok) throw new Error("Failed to cancel");
      
      // Remover da lista de conflitos
      setConflictingAppointments(prev => prev.filter(apt => apt.id !== appointmentId));
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
      toast({ title: "Consulta cancelada" });
    } catch (error) {
      toast({ title: "Erro ao cancelar consulta", variant: "destructive" });
    }
  };

  const handleMoveToWaitlist = async (appointment: Appointment) => {
    try {
      // Encontrar o médico para pegar o ID
      const doctor = doctors.find(d => d.name === appointment.doctor);
      if (!doctor) {
        toast({ title: "Médico não encontrado", variant: "destructive" });
        return;
      }
      
      // Criar entrada na lista de espera
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientName: appointment.patientName,
          contactPhone: appointment.patientPhone || '(00) 00000-0000',
          doctorId: doctor.id,
          doctorName: doctor.name,
          specialty: appointment.specialty,
          acceptAnyDoctor: false,
          notes: `Movido da consulta ${format(parseISO(appointment.date), 'dd/MM/yyyy')} às ${appointment.time} devido a pausa do médico`,
        }),
      });
      if (!res.ok) throw new Error("Failed to add to waitlist");
      
      // Cancelar a consulta original e adicionar nota
      const breakDoctor = doctors.find(d => d.id === selectedBreakDoctor);
      const breakInfo = `[Movido para lista de espera devido a pausa do ${breakDoctor?.name || 'médico'} em ${format(new Date(), 'dd/MM/yyyy HH:mm', { locale: ptBR })}]`;
      const updatedNotes = appointment.notes ? `${appointment.notes}\n${breakInfo}` : breakInfo;
      
      await fetch(`/api/appointments/${appointment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          status: 'cancelled',
          notes: updatedNotes
        }),
      });
      
      // Remover da lista de conflitos
      setConflictingAppointments(prev => prev.filter(apt => apt.id !== appointment.id));
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/waitlist"] });
      toast({ title: "Paciente movido para lista de espera" });
    } catch (error) {
      toast({ title: "Erro ao mover para lista de espera", variant: "destructive" });
    }
  };

  const handleConfirmConflictResolution = () => {
    if (conflictingAppointments.length > 0) {
      toast({ title: "Resolva todos os conflitos antes de continuar", variant: "destructive" });
      return;
    }
    
    if (pendingBreakToAdd) {
      setPendingBreaks(prev => [...prev, ...pendingBreakToAdd]);
      setPendingBreakToAdd(null);
      setBreakStartDate('');
      setBreakEndDate('');
      setBreakStartTime('');
      setBreakEndTime('');
      setBreakReason('');
    }
    setConflictModalOpen(false);
  };

  const handleCancelConflictResolution = () => {
    setConflictModalOpen(false);
    setConflictingAppointments([]);
    setPendingBreakToAdd(null);
  };

  const createRecordMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch("/api/attendance-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create");
      return res.json();
    },
    onSuccess: (data) => {
      setAttendanceId(data.id);
      queryClient.invalidateQueries({ queryKey: ["/api/attendance-records"] });
    },
  });

  const updateRecordMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const res = await fetch(`/api/attendance-records/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/attendance-records"] });
    },
  });

  const isAdminOrMaster = user?.role === 'admin' || user?.role === 'master';

  const doctorAppointments = useMemo(() => {
    if (!user?.name) return [];
    
    if (isAdminOrMaster) {
      if (selectedDoctor === 'all') {
        return appointments;
      }
      return appointments.filter(apt => apt.doctor === selectedDoctor);
    }
    
    return appointments.filter(apt => 
      apt.doctor.toLowerCase().includes(user.name.toLowerCase()) ||
      user.name.toLowerCase().includes(apt.doctor.toLowerCase())
    );
  }, [appointments, user?.name, user?.role, isAdminOrMaster, selectedDoctor]);

  const handleOpenAppointment = (appointment: Appointment) => {
    setSelectedAppointment(appointment);
    setActiveTab("atendimento");
    setAttendanceFormData(initialAttendanceForm);
    setLastSavedFormData(initialAttendanceForm);
    setAttendanceId(null);
    setHasSavedProgress(false);
    setDialogOpen(true);
  };

  const handleStatusChange = (status: AppointmentStatus, extraData?: Record<string, any>) => {
    if (!selectedAppointment) return;
    updateAppointmentMutation.mutate({
      id: selectedAppointment.id,
      data: { status, ...extraData },
    });
    setSelectedAppointment({ ...selectedAppointment, status, ...extraData });
  };

  const recallPatientMutation = useMutation({
    mutationFn: async () => {
      if (!selectedAppointment) return;
      const res = await fetch(`/api/appointments/${selectedAppointment.id}/recall`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!res.ok) throw new Error('Failed to recall');
      return res.json();
    },
    onSuccess: (data) => {
      if (data && selectedAppointment) {
        setSelectedAppointment({ ...selectedAppointment, callingCount: data.callingCount });
      }
      queryClient.invalidateQueries({ queryKey: ['/api/appointments'] });
    },
  });

  const getRecordData = () => ({
    appointmentId: selectedAppointment?.id,
    clientId: selectedAppointment?.clientId,
    doctorId: user?.id,
    doctorName: user?.name,
    bloodPressure: attendanceFormData.bloodPressure || null,
    heartRate: attendanceFormData.heartRate ? parseInt(attendanceFormData.heartRate) : null,
    temperature: attendanceFormData.temperature || null,
    weight: attendanceFormData.weight || null,
    height: attendanceFormData.height || null,
    oxygenSaturation: attendanceFormData.oxygenSaturation ? parseInt(attendanceFormData.oxygenSaturation) : null,
    mainComplaint: attendanceFormData.mainComplaint || null,
    historyPresentIllness: attendanceFormData.historyPresentIllness || null,
    physicalExamination: attendanceFormData.physicalExamination || null,
    diagnosis: attendanceFormData.diagnosis || null,
    treatmentPlan: attendanceFormData.treatmentPlan || null,
    prescriptions: attendanceFormData.prescriptions || null,
    examRequests: attendanceFormData.examRequests || null,
    returnDate: attendanceFormData.returnDate || null,
    observations: attendanceFormData.observations || null,
    recordType: selectedDoctorRecordType,
    sessionNumber: attendanceFormData.sessionNumber ? parseInt(attendanceFormData.sessionNumber) : null,
    demandDescription: attendanceFormData.demandDescription || null,
    emotionalState: attendanceFormData.emotionalState || null,
    moodAppearance: attendanceFormData.moodAppearance || null,
    familyDynamics: attendanceFormData.familyDynamics || null,
    socialRelationships: attendanceFormData.socialRelationships || null,
    cognitiveAssessment: attendanceFormData.cognitiveAssessment || null,
    behavioralObservations: attendanceFormData.behavioralObservations || null,
    therapeuticTechniques: attendanceFormData.therapeuticTechniques || null,
    therapeuticObjectives: attendanceFormData.therapeuticObjectives || null,
    sessionEvolution: attendanceFormData.sessionEvolution || null,
    riskAssessment: attendanceFormData.riskAssessment || null,
    homeworkAssignments: attendanceFormData.homeworkAssignments || null,
  });

  const handleStartAttendance = () => {
    if (!selectedAppointment) return;
    handleStatusChange('in-progress');
    createRecordMutation.mutate({
      ...getRecordData(),
      status: 'in-progress',
      startedAt: new Date(),
    });
  };

  const handleSaveProgress = () => {
    if (!selectedAppointment) return;
    
    setSaveButtonState('saving');
    
    const onSaveSuccess = () => {
      skipServerSyncRef.current = true;
      setSaveButtonState('saved');
      setHasSavedProgress(true);
      setLastSavedFormData({ ...attendanceFormData });
      setTimeout(() => {
        setSaveButtonState('idle');
      }, 1500);
    };
    
    if (attendanceId) {
      updateRecordMutation.mutate({
        id: attendanceId,
        data: getRecordData(),
      }, { onSuccess: onSaveSuccess });
    } else {
      createRecordMutation.mutate({
        ...getRecordData(),
        status: 'in-progress',
        startedAt: new Date(),
      }, { onSuccess: onSaveSuccess });
    }
  };

  const generateProntuarioPDF = (): string | null => {
    if (!selectedAppointment || !selectedClient) return null;
    
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 20;
    let y = margin;
    
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("PRONTUÁRIO MÉDICO", pageWidth / 2, y, { align: "center" });
    y += 5;
    
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text("Documento oficial conforme Resolução CFM nº 1.638/2002", pageWidth / 2, y, { align: "center" });
    y += 8;
    
    doc.setDrawColor(0);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("IDENTIFICAÇÃO DO PACIENTE", margin, y);
    y += 5;
    
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text(`Nome: ${selectedClient.fullName || '-'}`, margin, y);
    y += 4;
    doc.text(`Data de Nascimento: ${selectedClient.birthDate ? format(parseISO(selectedClient.birthDate), "dd/MM/yyyy", { locale: ptBR }) : '-'}`, margin, y);
    doc.text(`CPF: ${selectedClient.cpf || '-'}`, pageWidth / 2, y);
    y += 4;
    doc.text(`Telefone: ${selectedClient.phone || '-'}`, margin, y);
    doc.text(`RG: ${selectedClient.rg || '-'}`, pageWidth / 2, y);
    y += 4;
    doc.text(`Endereço: ${selectedClient.address || '-'}`, margin, y);
    y += 4;
    doc.text(`Cidade/UF: ${selectedClient.city || '-'}${selectedClient.state ? ` - ${selectedClient.state}` : ''}`, margin, y);
    y += 4;
    doc.text(`Tipo Sanguíneo: ${selectedClient.bloodType || '-'}`, margin, y);
    y += 6;
    
    doc.setDrawColor(200);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("DADOS DO ATENDIMENTO", margin, y);
    y += 5;
    
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text(`Data: ${format(parseISO(selectedAppointment.date), "dd/MM/yyyy", { locale: ptBR })}`, margin, y);
    doc.text(`Hora: ${selectedAppointment.time}`, pageWidth / 2, y);
    y += 4;
    doc.text(`Médico(a): ${selectedAppointment.doctor}`, margin, y);
    y += 4;
    doc.text(`Especialidade: ${selectedAppointment.specialty || '-'}`, margin, y);
    y += 6;
    
    if (attendanceFormData) {
      doc.setDrawColor(200);
      doc.line(margin, y, pageWidth - margin, y);
      y += 6;
      
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text("SINAIS VITAIS", margin, y);
      y += 5;
      
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      const vitals = [
        `PA: ${attendanceFormData.bloodPressure || '-'} mmHg`,
        `FC: ${attendanceFormData.heartRate || '-'} bpm`,
        `Temp: ${attendanceFormData.temperature || '-'} °C`,
        `SpO2: ${attendanceFormData.oxygenSaturation || '-'}%`,
      ];
      doc.text(vitals.join('   |   '), margin, y);
      y += 4;
      doc.text(`Peso: ${attendanceFormData.weight || '-'} kg   |   Altura: ${attendanceFormData.height || '-'} cm`, margin, y);
      y += 6;
      
      doc.setDrawColor(200);
      doc.line(margin, y, pageWidth - margin, y);
      y += 6;
      
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text("ANAMNESE E EXAME CLÍNICO", margin, y);
      y += 5;
      
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.text("Queixa Principal:", margin, y);
      y += 3;
      doc.setFont("helvetica", "normal");
      const mainComplaint = doc.splitTextToSize(attendanceFormData.mainComplaint || '-', pageWidth - margin * 2);
      doc.text(mainComplaint, margin, y);
      y += mainComplaint.length * 3 + 3;
      
      doc.setFont("helvetica", "bold");
      doc.text("História da Doença Atual:", margin, y);
      y += 3;
      doc.setFont("helvetica", "normal");
      const history = doc.splitTextToSize(attendanceFormData.historyPresentIllness || '-', pageWidth - margin * 2);
      doc.text(history, margin, y);
      y += history.length * 3 + 3;
      
      doc.setFont("helvetica", "bold");
      doc.text("Exame Físico:", margin, y);
      y += 3;
      doc.setFont("helvetica", "normal");
      const exam = doc.splitTextToSize(attendanceFormData.physicalExamination || '-', pageWidth - margin * 2);
      doc.text(exam, margin, y);
      y += exam.length * 3 + 3;
      
      if (y > pageHeight - 60) {
        doc.addPage();
        y = margin;
      }
      
      doc.setDrawColor(200);
      doc.line(margin, y, pageWidth - margin, y);
      y += 6;
      
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text("DIAGNÓSTICO E CONDUTA", margin, y);
      y += 5;
      
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.text("Hipótese Diagnóstica:", margin, y);
      y += 3;
      doc.setFont("helvetica", "normal");
      const diagnosis = doc.splitTextToSize(attendanceFormData.diagnosis || '-', pageWidth - margin * 2);
      doc.text(diagnosis, margin, y);
      y += diagnosis.length * 3 + 3;
      
      doc.setFont("helvetica", "bold");
      doc.text("Plano Terapêutico:", margin, y);
      y += 3;
      doc.setFont("helvetica", "normal");
      const treatment = doc.splitTextToSize(attendanceFormData.treatmentPlan || '-', pageWidth - margin * 2);
      doc.text(treatment, margin, y);
      y += treatment.length * 3 + 3;
      
      if (attendanceFormData.prescriptions) {
        doc.setFont("helvetica", "bold");
        doc.text("Prescrição:", margin, y);
        y += 3;
        doc.setFont("helvetica", "normal");
        const prescriptions = doc.splitTextToSize(attendanceFormData.prescriptions, pageWidth - margin * 2);
        doc.text(prescriptions, margin, y);
        y += prescriptions.length * 3 + 3;
      }
      
      if (attendanceFormData.examRequests) {
        doc.setFont("helvetica", "bold");
        doc.text("Exames Solicitados:", margin, y);
        y += 3;
        doc.setFont("helvetica", "normal");
        const exams = doc.splitTextToSize(attendanceFormData.examRequests, pageWidth - margin * 2);
        doc.text(exams, margin, y);
        y += exams.length * 3 + 3;
      }
      
      if (attendanceFormData.returnDate) {
        doc.text(`Retorno: ${format(parseISO(attendanceFormData.returnDate), "dd/MM/yyyy", { locale: ptBR })}`, margin, y);
        y += 6;
      }
    }
    
    y = pageHeight - 40;
    doc.setDrawColor(0);
    doc.line(margin + 20, y, pageWidth - margin - 20, y);
    y += 4;
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text("Assinatura e Carimbo do Médico(a)", pageWidth / 2, y, { align: "center" });
    y += 4;
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text(`${selectedAppointment.doctor}`, pageWidth / 2, y, { align: "center" });
    y += 6;
    
    doc.setFontSize(8);
    doc.setFont("helvetica", "italic");
    doc.text(`Documento gerado em ${format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}`, pageWidth / 2, y, { align: "center" });
    
    return doc.output('datauristring').split(',')[1];
  };

  const generateProntuarioPsicologicoPDF = (): string | null => {
    if (!selectedAppointment || !selectedClient) return null;
    
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 20;
    let y = margin;
    
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("PRONTUÁRIO PSICOLÓGICO", pageWidth / 2, y, { align: "center" });
    y += 5;
    
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text("Documento oficial conforme Resolução CFP nº 001/2009", pageWidth / 2, y, { align: "center" });
    y += 8;
    
    doc.setDrawColor(0);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("IDENTIFICAÇÃO DO PACIENTE", margin, y);
    y += 5;
    
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text(`Nome: ${selectedClient.fullName || '-'}`, margin, y);
    y += 4;
    doc.text(`Data de Nascimento: ${selectedClient.birthDate ? format(parseISO(selectedClient.birthDate), "dd/MM/yyyy", { locale: ptBR }) : '-'}`, margin, y);
    doc.text(`CPF: ${selectedClient.cpf || '-'}`, pageWidth / 2, y);
    y += 4;
    doc.text(`Telefone: ${selectedClient.phone || '-'}`, margin, y);
    doc.text(`RG: ${selectedClient.rg || '-'}`, pageWidth / 2, y);
    y += 4;
    doc.text(`Endereço: ${selectedClient.address || '-'}`, margin, y);
    y += 4;
    doc.text(`Cidade/UF: ${selectedClient.city || '-'}${selectedClient.state ? ` - ${selectedClient.state}` : ''}`, margin, y);
    y += 6;
    
    doc.setDrawColor(200);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text("DADOS DO ATENDIMENTO", margin, y);
    y += 5;
    
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text(`Data: ${format(parseISO(selectedAppointment.date), "dd/MM/yyyy", { locale: ptBR })}`, margin, y);
    doc.text(`Hora: ${selectedAppointment.time}`, pageWidth / 2, y);
    y += 4;
    doc.text(`Profissional: ${selectedAppointment.doctor}`, margin, y);
    y += 4;
    doc.text(`Especialidade: ${selectedAppointment.specialty || '-'}`, margin, y);
    y += 6;
    
    if (attendanceFormData) {
      if (attendanceFormData.sessionNumber || attendanceFormData.demandDescription) {
        doc.setDrawColor(200);
        doc.line(margin, y, pageWidth - margin, y);
        y += 6;
        
        doc.setFontSize(10);
        doc.setFont("helvetica", "bold");
        doc.text("DADOS DA SESSÃO", margin, y);
        y += 5;
        
        doc.setFontSize(9);
        if (attendanceFormData.sessionNumber) {
          doc.setFont("helvetica", "normal");
          doc.text(`Número da Sessão: ${attendanceFormData.sessionNumber}`, margin, y);
          y += 4;
        }
        
        if (attendanceFormData.demandDescription) {
          doc.setFont("helvetica", "bold");
          doc.text("Descrição da Demanda:", margin, y);
          y += 3;
          doc.setFont("helvetica", "normal");
          const demandText = doc.splitTextToSize(attendanceFormData.demandDescription, pageWidth - margin * 2);
          doc.text(demandText, margin, y);
          y += demandText.length * 3 + 3;
        }
      }
      
      if (y > pageHeight - 60) {
        doc.addPage();
        y = margin;
      }
      
      if (attendanceFormData.emotionalState || attendanceFormData.moodAppearance || attendanceFormData.cognitiveAssessment || attendanceFormData.behavioralObservations) {
        doc.setDrawColor(200);
        doc.line(margin, y, pageWidth - margin, y);
        y += 6;
        
        doc.setFontSize(10);
        doc.setFont("helvetica", "bold");
        doc.text("AVALIAÇÃO PSICOLÓGICA", margin, y);
        y += 5;
        
        doc.setFontSize(9);
        if (attendanceFormData.emotionalState) {
          doc.setFont("helvetica", "bold");
          doc.text("Estado Emocional:", margin, y);
          y += 3;
          doc.setFont("helvetica", "normal");
          const emotionalText = doc.splitTextToSize(attendanceFormData.emotionalState, pageWidth - margin * 2);
          doc.text(emotionalText, margin, y);
          y += emotionalText.length * 3 + 3;
        }
        
        if (attendanceFormData.moodAppearance) {
          doc.setFont("helvetica", "bold");
          doc.text("Humor e Aparência:", margin, y);
          y += 3;
          doc.setFont("helvetica", "normal");
          const moodText = doc.splitTextToSize(attendanceFormData.moodAppearance, pageWidth - margin * 2);
          doc.text(moodText, margin, y);
          y += moodText.length * 3 + 3;
        }
        
        if (attendanceFormData.cognitiveAssessment) {
          if (y > pageHeight - 60) {
            doc.addPage();
            y = margin;
          }
          doc.setFont("helvetica", "bold");
          doc.text("Avaliação Cognitiva:", margin, y);
          y += 3;
          doc.setFont("helvetica", "normal");
          const cognitiveText = doc.splitTextToSize(attendanceFormData.cognitiveAssessment, pageWidth - margin * 2);
          doc.text(cognitiveText, margin, y);
          y += cognitiveText.length * 3 + 3;
        }
        
        if (attendanceFormData.behavioralObservations) {
          if (y > pageHeight - 60) {
            doc.addPage();
            y = margin;
          }
          doc.setFont("helvetica", "bold");
          doc.text("Observações Comportamentais:", margin, y);
          y += 3;
          doc.setFont("helvetica", "normal");
          const behavioralText = doc.splitTextToSize(attendanceFormData.behavioralObservations, pageWidth - margin * 2);
          doc.text(behavioralText, margin, y);
          y += behavioralText.length * 3 + 3;
        }
      }
      
      if (y > pageHeight - 60) {
        doc.addPage();
        y = margin;
      }
      
      if (attendanceFormData.familyDynamics || attendanceFormData.socialRelationships) {
        doc.setDrawColor(200);
        doc.line(margin, y, pageWidth - margin, y);
        y += 6;
        
        doc.setFontSize(10);
        doc.setFont("helvetica", "bold");
        doc.text("CONTEXTO RELACIONAL", margin, y);
        y += 5;
        
        doc.setFontSize(9);
        if (attendanceFormData.familyDynamics) {
          doc.setFont("helvetica", "bold");
          doc.text("Dinâmica Familiar:", margin, y);
          y += 3;
          doc.setFont("helvetica", "normal");
          const familyText = doc.splitTextToSize(attendanceFormData.familyDynamics, pageWidth - margin * 2);
          doc.text(familyText, margin, y);
          y += familyText.length * 3 + 3;
        }
        
        if (attendanceFormData.socialRelationships) {
          if (y > pageHeight - 60) {
            doc.addPage();
            y = margin;
          }
          doc.setFont("helvetica", "bold");
          doc.text("Relações Sociais:", margin, y);
          y += 3;
          doc.setFont("helvetica", "normal");
          const socialText = doc.splitTextToSize(attendanceFormData.socialRelationships, pageWidth - margin * 2);
          doc.text(socialText, margin, y);
          y += socialText.length * 3 + 3;
        }
      }
      
      if (y > pageHeight - 60) {
        doc.addPage();
        y = margin;
      }
      
      if (attendanceFormData.therapeuticTechniques || attendanceFormData.therapeuticObjectives) {
        doc.setDrawColor(200);
        doc.line(margin, y, pageWidth - margin, y);
        y += 6;
        
        doc.setFontSize(10);
        doc.setFont("helvetica", "bold");
        doc.text("INTERVENÇÕES TERAPÊUTICAS", margin, y);
        y += 5;
        
        doc.setFontSize(9);
        if (attendanceFormData.therapeuticTechniques) {
          doc.setFont("helvetica", "bold");
          doc.text("Técnicas Utilizadas:", margin, y);
          y += 3;
          doc.setFont("helvetica", "normal");
          const techniquesText = doc.splitTextToSize(attendanceFormData.therapeuticTechniques, pageWidth - margin * 2);
          doc.text(techniquesText, margin, y);
          y += techniquesText.length * 3 + 3;
        }
        
        if (attendanceFormData.therapeuticObjectives) {
          if (y > pageHeight - 60) {
            doc.addPage();
            y = margin;
          }
          doc.setFont("helvetica", "bold");
          doc.text("Objetivos Terapêuticos:", margin, y);
          y += 3;
          doc.setFont("helvetica", "normal");
          const objectivesText = doc.splitTextToSize(attendanceFormData.therapeuticObjectives, pageWidth - margin * 2);
          doc.text(objectivesText, margin, y);
          y += objectivesText.length * 3 + 3;
        }
      }
      
      if (y > pageHeight - 60) {
        doc.addPage();
        y = margin;
      }
      
      if (attendanceFormData.sessionEvolution || attendanceFormData.riskAssessment || attendanceFormData.homeworkAssignments) {
        doc.setDrawColor(200);
        doc.line(margin, y, pageWidth - margin, y);
        y += 6;
        
        doc.setFontSize(10);
        doc.setFont("helvetica", "bold");
        doc.text("EVOLUÇÃO E PLANO", margin, y);
        y += 5;
        
        doc.setFontSize(9);
        if (attendanceFormData.sessionEvolution) {
          doc.setFont("helvetica", "bold");
          doc.text("Evolução da Sessão:", margin, y);
          y += 3;
          doc.setFont("helvetica", "normal");
          const evolutionText = doc.splitTextToSize(attendanceFormData.sessionEvolution, pageWidth - margin * 2);
          doc.text(evolutionText, margin, y);
          y += evolutionText.length * 3 + 3;
        }
        
        if (attendanceFormData.riskAssessment) {
          if (y > pageHeight - 60) {
            doc.addPage();
            y = margin;
          }
          doc.setFont("helvetica", "bold");
          doc.text("Avaliação de Risco:", margin, y);
          y += 3;
          doc.setFont("helvetica", "normal");
          const riskText = doc.splitTextToSize(attendanceFormData.riskAssessment, pageWidth - margin * 2);
          doc.text(riskText, margin, y);
          y += riskText.length * 3 + 3;
        }
        
        if (attendanceFormData.homeworkAssignments) {
          if (y > pageHeight - 60) {
            doc.addPage();
            y = margin;
          }
          doc.setFont("helvetica", "bold");
          doc.text("Tarefas para Casa:", margin, y);
          y += 3;
          doc.setFont("helvetica", "normal");
          const homeworkText = doc.splitTextToSize(attendanceFormData.homeworkAssignments, pageWidth - margin * 2);
          doc.text(homeworkText, margin, y);
          y += homeworkText.length * 3 + 3;
        }
      }
      
      if (attendanceFormData.returnDate) {
        if (y > pageHeight - 60) {
          doc.addPage();
          y = margin;
        }
        doc.text(`Retorno: ${format(parseISO(attendanceFormData.returnDate), "dd/MM/yyyy", { locale: ptBR })}`, margin, y);
        y += 4;
      }
      
      if (attendanceFormData.observations) {
        if (y > pageHeight - 60) {
          doc.addPage();
          y = margin;
        }
        doc.setFont("helvetica", "bold");
        doc.text("Observações:", margin, y);
        y += 3;
        doc.setFont("helvetica", "normal");
        const obsText = doc.splitTextToSize(attendanceFormData.observations, pageWidth - margin * 2);
        doc.text(obsText, margin, y);
        y += obsText.length * 3 + 3;
      }
    }
    
    y = pageHeight - 40;
    doc.setDrawColor(0);
    doc.line(margin + 20, y, pageWidth - margin - 20, y);
    y += 4;
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text("Assinatura e Carimbo do(a) Psicólogo(a)", pageWidth / 2, y, { align: "center" });
    y += 4;
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text(`${selectedAppointment.doctor}`, pageWidth / 2, y, { align: "center" });
    y += 6;
    
    doc.setFontSize(8);
    doc.setFont("helvetica", "italic");
    doc.text(`Documento gerado em ${format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}`, pageWidth / 2, y, { align: "center" });
    
    return doc.output('datauristring').split(',')[1];
  };

  const handleFinishAttendance = () => {
    if (!selectedAppointment) return;
    
    const recordData = {
      ...getRecordData(),
      status: 'completed',
      finishedAt: new Date(),
      attendanceDuration: attendanceDuration,
    };
    
    const onFinishSuccess = async () => {
      handleStatusChange('completed');
      
      const pdfBase64 = selectedDoctorRecordType === 'psicologia' ? generateProntuarioPsicologicoPDF() : generateProntuarioPDF();
      if (pdfBase64 && selectedClient) {
        try {
          const documentData = {
            clientId: selectedAppointment.clientId,
            appointmentId: selectedAppointment.id,
            name: `${selectedDoctorRecordType === 'psicologia' ? 'Prontuário Psicológico' : 'Prontuário'} - ${format(new Date(), "dd/MM/yyyy")}`,
            type: "prontuario",
            description: `Prontuário do atendimento realizado em ${format(new Date(), "dd/MM/yyyy")}`,
            fileName: `prontuario_${selectedClient.fullName?.replace(/\s+/g, '_')}_${format(new Date(), 'ddMMyyyy')}.pdf`,
            mimeType: "application/pdf",
            fileData: pdfBase64,
            doctorId: user?.id,
            doctorName: selectedAppointment.doctor,
            documentDate: format(new Date(), "yyyy-MM-dd"),
          };
          
          await fetch("/api/medical-documents", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(documentData),
          });
          
          queryClient.invalidateQueries({ queryKey: ["/api/medical-documents", selectedAppointment?.clientId] });
        } catch (error) {
          console.error("Erro ao salvar prontuário:", error);
        }
      }
      
      setShowFinishAnimation(true);
      setTimeout(() => {
        setShowFinishAnimation(false);
        setDialogOpen(false);
      }, 1800);
    };
    
    if (attendanceId) {
      updateRecordMutation.mutate({
        id: attendanceId,
        data: recordData,
      }, { onSuccess: onFinishSuccess });
    } else {
      createRecordMutation.mutate({
        ...recordData,
        startedAt: new Date(),
      }, { onSuccess: onFinishSuccess });
    }
  };

  const groupedAppointments = useMemo(() => {
    const groups: Record<string, Appointment[]> = {
      'in-progress': [],
      'calling': [],
      'checkin': [],
      'confirmed': [],
      'scheduled': [],
      'completed': [],
      'no-show': [],
      'cancelled': [],
    };
    
    doctorAppointments.forEach(apt => {
      if (groups[apt.status]) {
        groups[apt.status].push(apt);
      } else {
        groups['other'].push(apt);
      }
    });

    Object.keys(groups).forEach(key => {
      groups[key].sort((a, b) => a.time.localeCompare(b.time));
    });

    return groups;
  }, [doctorAppointments]);

  const totalActive = groupedAppointments['in-progress'].length + groupedAppointments['calling'].length + groupedAppointments['checkin'].length + groupedAppointments['confirmed'].length + groupedAppointments['scheduled'].length;
  const avgWaitTime = (groupedAppointments['checkin'].length + groupedAppointments['calling'].length) > 0 ? Math.floor(15 + Math.random() * 10) : 0;
  
  const statusConfig: Record<string, { color: string; icon: React.ReactNode; label: string; priority: number }> = {
    'in-progress': { color: 'text-purple-600', icon: <Clock className="h-4 w-4" />, label: 'Em Atendimento', priority: 1 },
    'calling': { color: 'text-amber-600', icon: <Bell className="h-4 w-4" />, label: 'Chamando', priority: 2 },
    'checkin': { color: 'text-emerald-600', icon: <MapPin className="h-4 w-4" />, label: 'Aguardando', priority: 3 },
    'confirmed': { color: 'text-violet-600', icon: <CheckCircle2 className="h-4 w-4" />, label: 'Confirmado', priority: 4 },
    'scheduled': { color: 'text-sky-600', icon: <CalendarIcon className="h-4 w-4" />, label: 'Agendado', priority: 5 },
    'completed': { color: 'text-slate-500', icon: <CheckCircle2 className="h-4 w-4" />, label: 'Finalizado', priority: 6 },
    'no-show': { color: 'text-orange-600', icon: <UserX className="h-4 w-4" />, label: 'Não Compareceu', priority: 7 },
    'cancelled': { color: 'text-red-500', icon: <XCircle className="h-4 w-4" />, label: 'Cancelado', priority: 8 },
  };

  const allAppointmentsSorted = [...doctorAppointments].sort((a, b) => {
    const priorityA = statusConfig[a.status]?.priority || 99;
    const priorityB = statusConfig[b.status]?.priority || 99;
    if (priorityA !== priorityB) return priorityA - priorityB;
    return a.time.localeCompare(b.time);
  });

  const fetchDoctorSignatureVideo = async (doctorTeamMemberId: string): Promise<string | null> => {
    try {
      const res = await fetch(`/api/signatures/me?teamMemberId=${doctorTeamMemberId}`);
      if (!res.ok) return null;
      const data = await res.json();
      return data.signatureData || null;
    } catch {
      return null;
    }
  };

  const generateVerificationCodeVideo = (): string => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  const generateSha256HashVideo = async (data: string): Promise<string> => {
    const encoder = new TextEncoder();
    const buffer = encoder.encode(data);
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  };

  const addSignatureAndSealVideo = async (
    doc: jsPDF,
    y: number,
    doctorName: string,
    doctor: TeamMember | undefined,
    signatureData: string | null,
    verificationCode: string,
    appointmentSpecialty?: string
  ): Promise<number> => {
    const pageWidth = doc.internal.pageSize.getWidth();

    if (signatureData) {
      try {
        const sigWidth = 60;
        const sigHeight = 30;
        doc.addImage(signatureData, 'PNG', pageWidth / 2 - sigWidth / 2, y - sigHeight, sigWidth, sigHeight);
      } catch (e) {
        console.error('Error adding signature image:', e);
      }
    }

    doc.setDrawColor(0);
    doc.line(pageWidth / 2 - 40, y, pageWidth / 2 + 40, y);
    y += 5;
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text("Assinatura Eletrônica", pageWidth / 2, y, { align: "center" });
    y += 6;
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text(doctorName || '-', pageWidth / 2, y, { align: "center" });
    y += 5;

    if (appointmentSpecialty) {
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.text(appointmentSpecialty, pageWidth / 2, y, { align: "center" });
      y += 5;
    }

    if (doctor?.crm) {
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      const ufText = doctor.crmUf ? `/${doctor.crmUf}` : '';
      doc.text(`CRM: ${doctor.crm}${ufText}`, pageWidth / 2, y, { align: "center" });
      y += 5;
    }

    y += 10;

    doc.setDrawColor(100);
    doc.setLineWidth(0.3);
    const sealWidth = 170;
    const sealX = pageWidth / 2 - sealWidth / 2;
    doc.roundedRect(sealX, y, sealWidth, 22, 2, 2);

    y += 6;
    doc.setFontSize(7);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(80);
    doc.text("DOCUMENTO ASSINADO ELETRONICAMENTE", pageWidth / 2, y, { align: "center" });
    y += 4;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5);
    doc.text(`Código de Verificação: ${verificationCode}`, pageWidth / 2, y, { align: "center" });
    y += 3.5;
    doc.text(`Assinado em: ${format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}`, pageWidth / 2, y, { align: "center" });
    y += 3.5;
    doc.text(`Verifique a autenticidade em: ${window.location.origin}/verificar-assinatura`, pageWidth / 2, y, { align: "center" });
    doc.setTextColor(0);

    return y + 10;
  };

  const registerSignedDocumentVideo = async (params: {
    medicalDocumentId?: string;
    teamMemberId: string;
    doctorName: string;
    crm?: string;
    crmUf?: string;
    patientName?: string;
    documentType: string;
    pdfBase64: string;
    verificationCode: string;
  }) => {
    try {
      const hash = await generateSha256HashVideo(params.pdfBase64);
      await fetch("/api/signed-documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          medicalDocumentId: params.medicalDocumentId || null,
          teamMemberId: params.teamMemberId,
          doctorName: params.doctorName,
          crm: params.crm || null,
          crmUf: params.crmUf || null,
          patientName: params.patientName || null,
          documentType: params.documentType,
          hashSha256: hash,
          verificationCode: params.verificationCode,
          signatureProvider: 'internal',
          signatureLevel: 'simple',
        }),
      });
    } catch (error) {
      console.error('Error registering signed document:', error);
    }
  };

  const persistAndNotifyDocument = async (doc: jsPDF, fileName: string, docType: string, docName: string): Promise<string | undefined> => {
    const pdfBase64 = doc.output('datauristring').split(',')[1];
    
    let savedDocId: string | undefined;
    const clientId = selectedAppointment?.clientId;
    const appointmentId = selectedAppointment?.id;
    
    if (clientId && appointmentId) {
      try {
        const response = await fetch('/api/medical-documents', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clientId,
            appointmentId,
            name: docName,
            type: docType,
            fileName,
            fileSize: Math.round(pdfBase64.length * 0.75),
            mimeType: 'application/pdf',
            fileData: pdfBase64,
          }),
        });
        if (response.ok) {
          const savedDoc = await response.json();
          savedDocId = savedDoc.id;
        }
      } catch (error) {
        console.error('Error persisting document:', error);
      }
    }
    
    const roomId = (selectedAppointment as any)?.telemedicineRoomId || (appointmentId ? `room_${appointmentId}` : null);
    if (socketRef.current && roomId) {
      socketRef.current.emit("document-generated", roomId, {
        type: docName,
        name: fileName,
        id: savedDocId,
      });
    }
    
    return savedDocId;
  };

  // Função para gerar receituário da videochamada
  const generateVideoPrescriptionPDF = async (tipo: 'simples' | 'controle_especial' | 'receita_b' | 'receita_a' = 'simples') => {
    const prescricaoTipo = tipo;
    if (!videoClientData) {
      toast({ variant: "destructive", title: "Erro", description: "Dados do paciente não disponíveis." });
      return false;
    }
    if (!attendanceFormData.prescriptions?.trim()) {
      toast({ variant: "destructive", title: "Erro", description: "Nenhuma prescrição para gerar." });
      return false;
    }
    
    const PRESCRIPTION_TYPES = {
      simples: { titulo: 'RECEITUÁRIO SIMPLES', subtitulo: 'Branca Comum', cor: 0 },
      controle_especial: { titulo: 'RECEITA DE CONTROLE ESPECIAL', subtitulo: '2 Vias - Lista C', cor: 0 },
      receita_b: { titulo: 'RECEITA B - PSICOTRÓPICOS', subtitulo: 'Azul - Lista B1/B2', cor: 0x3B82F6 },
      receita_a: { titulo: 'RECEITA A - ENTORPECENTES', subtitulo: 'Amarela - Lista A1/A2/A3', cor: 0xF59E0B },
    };
    
    const config = PRESCRIPTION_TYPES[prescricaoTipo];
    
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 20;
      let y = 25;
      
      if (prescricaoTipo === 'receita_b' || prescricaoTipo === 'receita_a') {
        const r = (config.cor >> 16) & 255;
        const g = (config.cor >> 8) & 255;
        const b = config.cor & 255;
        doc.setDrawColor(r, g, b);
        doc.setLineWidth(3);
        doc.rect(10, 10, pageWidth - 20, doc.internal.pageSize.getHeight() - 20);
        doc.setLineWidth(0.5);
      }
      
      if (videoClinicSettings) {
        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        doc.text(videoClinicSettings.clinicName || '', pageWidth / 2, y, { align: 'center' });
        y += 10;
      }
      
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      if (prescricaoTipo === 'receita_b') {
        doc.setTextColor(59, 130, 246);
      } else if (prescricaoTipo === 'receita_a') {
        doc.setTextColor(245, 158, 11);
      }
      doc.text(config.titulo, pageWidth / 2, y, { align: 'center' });
      y += 6;
      
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text(config.subtitulo, pageWidth / 2, y, { align: 'center' });
      doc.setTextColor(0);
      y += 12;
      
      doc.setDrawColor(0);
      doc.line(margin, y, pageWidth - margin, y);
      y += 10;
      
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('IDENTIFICAÇÃO DO PACIENTE', margin, y);
      y += 8;
      
      doc.setFont('helvetica', 'normal');
      doc.text(`Nome: ${(videoClientData.fullName || selectedAppointment?.patientName || '').toUpperCase()}`, margin, y);
      y += 6;
      doc.text(`CPF: ${videoClientData.cpf || '-'}`, margin, y);
      y += 10;
      
      doc.setDrawColor(200);
      doc.line(margin, y, pageWidth - margin, y);
      y += 10;
      
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('PRESCRIÇÃO:', margin, y);
      y += 10;
      
      doc.setFont('helvetica', 'normal');
      const prescriptionLines = (attendanceFormData.prescriptions || '').split('\n');
      let prescNumber = 1;
      prescriptionLines.forEach((line) => {
        if (line.trim()) {
          const cleanLine = line.trim().replace(/^\d+[\.\)]\s*/, '');
          const splitLine = doc.splitTextToSize(`${prescNumber}. ${cleanLine}`, pageWidth - margin * 2);
          doc.text(splitLine, margin, y);
          y += splitLine.length * 6 + 4;
          prescNumber++;
        }
      });
      
      y += 15;
      
      if (prescricaoTipo === 'controle_especial' || prescricaoTipo === 'receita_b' || prescricaoTipo === 'receita_a') {
        y += 5;
        doc.setFontSize(8);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(180, 0, 0);
        if (prescricaoTipo === 'controle_especial') {
          doc.text("* Este receituário deve ser emitido em 2 (duas) vias:", margin, y);
          y += 4;
          doc.setFont("helvetica", "normal");
          doc.text("1ª via: Retida pela farmácia | 2ª via: Devolvida ao paciente com carimbo", margin, y);
          y += 5;
        } else {
          doc.text("* Receita com retenção obrigatória pela farmácia.", margin, y);
          y += 5;
        }
        doc.setFont("helvetica", "normal");
        doc.text("* CPF do prescritor obrigatório conforme legislação sanitária vigente.", margin, y);
        y += 5;
        doc.setTextColor(0);
        y += 5;
      }
      
      doc.text(`Data: ${format(new Date(), 'dd/MM/yyyy')}`, margin, y);
      y += 25;
      
      const doctor = teamMembers.find(m => m.name === selectedAppointment?.doctor);
      const signatureData = doctor ? await fetchDoctorSignatureVideo(doctor.id) : null;
      const verificationCode = generateVerificationCodeVideo();

      y += 30;
      y = await addSignatureAndSealVideo(doc, y, selectedAppointment?.doctor || '-', doctor, signatureData, verificationCode, selectedAppointment?.specialty || undefined);
      
      const tipoLabel = {
        simples: 'simples',
        controle_especial: 'controle_especial',
        receita_b: 'receita_B_azul',
        receita_a: 'receita_A_amarela'
      };
      
      const patientName = videoClientData.fullName || selectedAppointment?.patientName || 'paciente';
      const fileName = `receita_${tipoLabel[prescricaoTipo]}_${patientName.replace(/\s+/g, '_')}_${format(new Date(), 'ddMMyyyy')}.pdf`;
      doc.save(fileName);

      const pdfBase64 = doc.output('datauristring').split(',')[1];

      await persistAndNotifyDocument(doc, fileName, 'receituario', `Receita - ${config.titulo}`);

      if (doctor) {
        await registerSignedDocumentVideo({
          teamMemberId: doctor.id,
          doctorName: selectedAppointment?.doctor || '-',
          crm: doctor.crm || undefined,
          crmUf: doctor.crmUf || undefined,
          patientName: patientName,
          documentType: 'receituario',
          pdfBase64,
          verificationCode,
        });
      }
      
      return true;
    } catch (error) {
      console.error('Erro ao gerar receita PDF:', error);
      toast({ variant: "destructive", title: "Erro", description: "Falha ao gerar a receita PDF." });
      return false;
    }
  };

  const generateVideoExamRequestPDF = async (): Promise<boolean> => {
    if (!videoClientData) {
      toast({ variant: "destructive", title: "Erro", description: "Dados do paciente não disponíveis." });
      return false;
    }
    if (!attendanceFormData.examRequests?.trim()) {
      toast({ variant: "destructive", title: "Erro", description: "Nenhum exame solicitado para gerar." });
      return false;
    }

    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 20;
      let y = 40;

      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text("SOLICITAÇÃO DE EXAMES", pageWidth / 2, y, { align: "center" });
      y += 20;

      doc.setDrawColor(0);
      doc.line(margin, y, pageWidth - margin, y);
      y += 15;

      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");

      const patientName = videoClientData.fullName || selectedAppointment?.patientName || 'paciente';
      doc.text(`Paciente: ${patientName}`, margin, y);
      y += 7;
      doc.text(`CPF: ${videoClientData.cpf || '-'}`, margin, y);
      y += 15;

      doc.setDrawColor(200);
      doc.line(margin, y, pageWidth - margin, y);
      y += 15;

      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text("Solicito a realização dos seguintes exames:", margin, y);
      y += 10;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);

      const examLines = (attendanceFormData.examRequests || '').split('\n');
      let examNumber = 1;
      examLines.forEach((line) => {
        if (line.trim()) {
          const cleanLine = line.trim().replace(/^\d+[\.\)]\s*/, '');
          const splitLine = doc.splitTextToSize(`${examNumber}. ${cleanLine}`, pageWidth - margin * 2);
          doc.text(splitLine, margin, y);
          y += splitLine.length * 7 + 5;
          examNumber++;
        }
      });

      y += 10;

      doc.setFontSize(9);
      doc.setFont("helvetica", "italic");
      doc.text("Indicação clínica: Avaliação diagnóstica conforme anamnese.", margin, y);
      y += 20;

      const currentDate = format(new Date(), "dd/MM/yyyy");
      doc.setFont("helvetica", "normal");
      doc.text(`Data: ${currentDate}`, margin, y);
      y += 25;

      const doctor = teamMembers.find(m => m.name === selectedAppointment?.doctor);
      const signatureData = doctor ? await fetchDoctorSignatureVideo(doctor.id) : null;
      const verificationCode = generateVerificationCodeVideo();

      y += 30;
      y = await addSignatureAndSealVideo(doc, y, selectedAppointment?.doctor || '-', doctor, signatureData, verificationCode, selectedAppointment?.specialty || undefined);

      const fileName = `solicitacao_exames_${patientName.replace(/\s+/g, '_')}_${format(new Date(), 'ddMMyyyy')}.pdf`;
      doc.save(fileName);

      const pdfBase64 = doc.output('datauristring').split(',')[1];

      await persistAndNotifyDocument(doc, fileName, 'solicitacao_exames', 'Solicitação de Exames');

      if (doctor) {
        await registerSignedDocumentVideo({
          teamMemberId: doctor.id,
          doctorName: selectedAppointment?.doctor || '-',
          crm: doctor.crm || undefined,
          crmUf: doctor.crmUf || undefined,
          patientName: patientName,
          documentType: 'solicitacao_exames',
          pdfBase64,
          verificationCode,
        });
      }

      toast({ title: "Sucesso", description: "Solicitação de exames PDF gerada com sucesso!" });
      return true;
    } catch (error) {
      console.error('Erro ao gerar solicitação de exames PDF:', error);
      toast({ variant: "destructive", title: "Erro", description: "Falha ao gerar a solicitação de exames PDF." });
      return false;
    }
  };

  const generateVideoAtestadoPDF = async (tipo: 'afastamento' | 'comparecimento', consultaHoraInicio?: string, certificateReason?: string): Promise<boolean> => {
    if (!videoClientData) {
      toast({ variant: "destructive", title: "Erro", description: "Dados do paciente não disponíveis." });
      return false;
    }

    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 20;
      let y = 40;

      const isComparecimento = tipo === 'comparecimento';
      const titulo = isComparecimento ? "ATESTADO DE COMPARECIMENTO" : "ATESTADO MÉDICO";

      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text(titulo, pageWidth / 2, y, { align: 'center' });
      y += 20;

      doc.setDrawColor(0);
      doc.line(margin, y, pageWidth - margin, y);
      y += 15;

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');

      const patientName = videoClientData.fullName || selectedAppointment?.patientName || 'paciente';
      doc.text(`Paciente: ${patientName}`, margin, y);
      y += 7;
      doc.text(`CPF: ${videoClientData.cpf || '-'}`, margin, y);
      y += 15;

      doc.setDrawColor(200);
      doc.line(margin, y, pageWidth - margin, y);
      y += 15;

      const days = parseInt(attendanceFormData.certificateDays) || 1;
      const currentDate = format(new Date(), "dd/MM/yyyy");
      const consultaTipo = selectedAppointment?.specialty?.toLowerCase() === 'psicologia' ? 'consulta psicológica' : 'consulta médica';

      let mainText: string;
      if (isComparecimento) {
        const horaInicio = consultaHoraInicio || format(new Date(), 'HH:mm');
        const horaFim = format(new Date(), 'HH:mm');
        const horaTexto = `das ${horaInicio} às ${horaFim}`;
        mainText = `Atesto para os devidos fins que o(a) Sr(a). ${patientName.toUpperCase()} compareceu a esta unidade de saúde no dia ${currentDate} ${horaTexto}, para ${consultaTipo}.`;
      } else {
        mainText = `Atesto para os devidos fins que o(a) Sr(a). ${patientName.toUpperCase()} necessita de afastamento de suas atividades por ${days} dia${days > 1 ? 's' : ''}, a partir de ${currentDate}, por motivos de saúde.`;
      }

      const splitText = doc.splitTextToSize(mainText, pageWidth - margin * 2);
      doc.text(splitText, margin, y);
      y += splitText.length * 7 + 10;

      if (!isComparecimento && certificateReason?.trim()) {
        doc.text(`CID: ${certificateReason}`, margin, y);
        y += 10;
      }

      y += 20;

      doc.text(`Data: ${format(new Date(), "dd/MM/yyyy")}`, margin, y);
      y += 25;

      const doctor = teamMembers.find(m => m.name === selectedAppointment?.doctor);
      const signatureData = doctor ? await fetchDoctorSignatureVideo(doctor.id) : null;
      const verificationCode = generateVerificationCodeVideo();

      y += 30;
      y = await addSignatureAndSealVideo(doc, y, selectedAppointment?.doctor || '-', doctor, signatureData, verificationCode, selectedAppointment?.specialty || undefined);

      const tipoLabel = isComparecimento ? 'comparecimento' : 'afastamento';
      const fileName = `atestado_${tipoLabel}_${patientName.replace(/\s+/g, '_')}_${format(new Date(), 'ddMMyyyy')}.pdf`;
      doc.save(fileName);

      const pdfBase64 = doc.output('datauristring').split(',')[1];

      const docLabel = isComparecimento ? 'Atestado de Comparecimento' : 'Atestado Médico';
      await persistAndNotifyDocument(doc, fileName, 'certificate', docLabel);

      if (doctor) {
        await registerSignedDocumentVideo({
          teamMemberId: doctor.id,
          doctorName: selectedAppointment?.doctor || '-',
          crm: doctor.crm || undefined,
          crmUf: doctor.crmUf || undefined,
          patientName: patientName,
          documentType: 'certificate',
          pdfBase64,
          verificationCode,
        });
      }

      const docName = isComparecimento ? 'comparecimento' : 'afastamento';
      toast({ title: "Sucesso", description: `Atestado de ${docName} gerado!` });
      return true;
    } catch (error) {
      console.error('Erro ao gerar atestado PDF:', error);
      toast({ variant: "destructive", title: "Erro", description: "Falha ao gerar o atestado PDF." });
      return false;
    }
  };

  return (
    <AdminLayout>
      <div className="flex flex-col h-[calc(100vh-5rem)]">
        <div className="shrink-0 px-6 pt-6 bg-white z-10">
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between mb-6"
        >
          <div className="flex items-center gap-4">
            <h1 className="text-sm md:text-2xl font-bold text-[#5e6776] flex items-center gap-2">
              <Users className="h-4 w-4 md:h-6 md:w-6" />
              Fila de Atendimento
            </h1>
          </div>
        </motion.div>

        <div className="flex items-center justify-between mb-6 text-xs flex-wrap gap-4">
          {/* Mobile: compact select */}
          <div className="md:hidden w-full">
            <Select defaultValue="total">
              <SelectTrigger className="h-8 text-xs rounded-full border-slate-200 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="total">Total: {totalActive}</SelectItem>
                <SelectItem value="in-progress" disabled>{groupedAppointments['in-progress'].length} em atendimento</SelectItem>
                <SelectItem value="checkin" disabled>{groupedAppointments['checkin'].length + groupedAppointments['calling'].length} aguardando</SelectItem>
                <SelectItem value="completed" disabled>{groupedAppointments['completed'].length} finalizados</SelectItem>
                <SelectItem value="no-show" disabled>{groupedAppointments['no-show'].length} não compareceu</SelectItem>
                <SelectItem value="cancelled" disabled>{groupedAppointments['cancelled'].length} cancelados</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {/* Desktop: inline stats */}
          <div className="hidden md:flex items-center gap-6 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-slate-500">Total:</span>
              <span className="font-semibold text-slate-700">{totalActive}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-slate-400" />
              <span className="text-slate-600">{groupedAppointments['in-progress'].length} em atendimento</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-slate-400" />
              <span className="text-slate-600">{groupedAppointments['checkin'].length + groupedAppointments['calling'].length} aguardando</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-slate-400" />
              <span className="text-slate-600">{groupedAppointments['completed'].length} finalizados</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-slate-400" />
              <span className="text-slate-600">{groupedAppointments['no-show'].length} não compareceu</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-slate-400" />
              <span className="text-slate-600">{groupedAppointments['cancelled'].length} cancelados</span>
            </div>
          </div>
          <div className="flex items-center gap-3 w-full sm:w-auto">
            {isAdminOrMaster && (
              <Select value={selectedDoctor} onValueChange={setSelectedDoctor}>
                <SelectTrigger className="flex-1 sm:flex-none sm:w-[180px] h-8 text-xs rounded-full border-slate-200" data-testid="select-doctor-filter">
                  <SelectValue placeholder="Todos os médicos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os médicos</SelectItem>
                  {teamMembers.filter(m => m.crm || m.specialties?.length).map(m => (
                    <SelectItem key={m.id} value={m.name}>{m.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="flex-1 sm:flex-none h-8 text-xs rounded-full border-slate-200 gap-2" data-testid="btn-date-picker">
                  <CalendarIcon className="h-3 w-3" />
                  {format(selectedDate, "dd/MM/yyyy")}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="end">
                <Calendar mode="single" selected={selectedDate} onSelect={(d) => d && setSelectedDate(d)} locale={ptBR} data-testid="calendar-picker" />
              </PopoverContent>
            </Popover>
          </div>
        </div>

        <div className="h-px bg-gradient-to-r from-transparent via-slate-300 to-transparent shadow-sm" />
        </div>

        <div className="flex-1 overflow-y-auto px-6 pb-6">
        {loadingAppointments ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin h-10 w-10 border-4 border-[#4a9f91] border-t-transparent rounded-full" />
          </div>
        ) : doctorAppointments.length === 0 ? (
          <motion.div 
            initial={{ opacity: 0, y: 20 }} 
            animate={{ opacity: 1, y: 0 }} 
            className="flex flex-col items-center justify-center py-20 text-center"
          >
            <CalendarIcon className="h-16 w-16 text-slate-300 mb-4" />
            <h3 className="text-lg font-medium text-slate-600 mb-1">Nenhum atendimento</h3>
            <p className="text-slate-400">Não há consultas agendadas para esta data.</p>
          </motion.div>
        ) : (
          <div className="space-y-2">
            {/* Cards prioritários (in-progress, checkin, confirmed) */}
            <AnimatePresence>
              {allAppointmentsSorted
                .filter(apt => apt.status === 'in-progress' || apt.status === 'calling' || apt.status === 'checkin' || apt.status === 'confirmed')
                .map((apt, index) => {
                  const config = statusConfig[apt.status] || statusConfig['scheduled'];
                  const isActive = apt.status === 'in-progress';
                  const isWaiting = apt.status === 'checkin';
                  const isConfirmed = apt.status === 'confirmed';
                  return (
                    <React.Fragment key={apt.id}>
                      {index > 0 && (
                        <div className="border-t border-slate-100 my-1" />
                      )}
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ delay: index * 0.03 }}
                        whileHover={{ x: 4 }}
                        onClick={() => handleOpenAppointment(apt)}
                        className="flex items-center gap-3 p-4 rounded-xl cursor-pointer transition-all hover:bg-slate-50"
                        data-testid={`queue-card-${apt.id}`}
                      >
                        <div className={cn(
                          "shrink-0 flex items-center justify-center",
                          isActive && "text-purple-600",
                          isWaiting && "text-emerald-600",
                          isConfirmed && "text-violet-600"
                        )}>
                          {isActive ? <Clock className="h-8 w-8 sm:h-10 sm:w-10" /> : isConfirmed ? <CheckCircle2 className="h-8 w-8 sm:h-10 sm:w-10" /> : <MapPin className="h-8 w-8 sm:h-10 sm:w-10" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className={cn(
                              "font-medium text-sm sm:text-base truncate",
                              isActive && "text-purple-600",
                              isWaiting && "text-emerald-600",
                              isConfirmed && "text-violet-600"
                            )}>
                              {apt.patientName}
                            </h3>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className={cn("font-medium text-xs sm:text-sm whitespace-nowrap", config.color)}>
                                {config.label}
                              </span>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setStatusChangeModal({ open: true, appointment: apt });
                                }}
                                className="p-1 rounded-full hover:bg-slate-200 transition-colors"
                                data-testid={`btn-status-change-${apt.id}`}
                              >
                                <MoreVertical className="h-4 w-4 sm:h-5 sm:w-5 text-slate-400" />
                              </button>
                              <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5 text-slate-300 hidden sm:block" />
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 sm:gap-2 text-slate-500 text-xs sm:text-sm mt-0.5 flex-wrap">
                            <span>{apt.time}</span>
                            <span className="text-slate-300">•</span>
                            <span className="truncate max-w-[100px] sm:max-w-none">{apt.specialty || apt.type}</span>
                            {apt.doctor && (
                              <>
                                <span className="text-slate-300">•</span>
                                <span className="truncate max-w-[80px] sm:max-w-none">{apt.doctor}</span>
                              </>
                            )}
                            {apt.attendanceType === 'telemedicina' && (
                              <>
                                <span className="text-slate-300">•</span>
                                <span className="flex items-center gap-1 text-[#4a9f91]">
                                  <Video className="h-3 w-3" />
                                  <span className="hidden sm:inline">Telemedicina</span>
                                  <span className="sm:hidden">Tele</span>
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    </React.Fragment>
                  );
                })}
            </AnimatePresence>

            {/* Separador e filtros */}
            {allAppointmentsSorted.some(apt => ['scheduled', 'completed', 'no-show', 'cancelled'].includes(apt.status)) && (
              <>
                <div className="border-t-2 border-slate-400 my-6" />
                <div className="flex items-center gap-4 py-2">
                  <button
                    onClick={() => setSecondaryFilter('all')}
                    className="flex items-center gap-2 text-xs text-slate-600 hover:text-slate-800 transition-colors"
                    data-testid="filter-all"
                  >
                    <span className={cn(
                      "w-4 h-4 rounded-full border-2 flex items-center justify-center",
                      secondaryFilter === 'all' ? "border-[#4a9f91]" : "border-slate-300"
                    )}>
                      {secondaryFilter === 'all' && <span className="w-2 h-2 rounded-full bg-[#4a9f91]" />}
                    </span>
                    Todos
                  </button>
                  <button
                    onClick={() => setSecondaryFilter('scheduled')}
                    className="flex items-center gap-2 text-xs text-slate-600 hover:text-slate-800 transition-colors"
                    data-testid="filter-scheduled"
                  >
                    <span className={cn(
                      "w-4 h-4 rounded-full border-2 flex items-center justify-center",
                      secondaryFilter === 'scheduled' ? "border-sky-500" : "border-slate-300"
                    )}>
                      {secondaryFilter === 'scheduled' && <span className="w-2 h-2 rounded-full bg-sky-500" />}
                    </span>
                    Agendados
                  </button>
                  <button
                    onClick={() => setSecondaryFilter('completed')}
                    className="flex items-center gap-2 text-xs text-slate-600 hover:text-slate-800 transition-colors"
                    data-testid="filter-completed"
                  >
                    <span className={cn(
                      "w-4 h-4 rounded-full border-2 flex items-center justify-center",
                      secondaryFilter === 'completed' ? "border-slate-500" : "border-slate-300"
                    )}>
                      {secondaryFilter === 'completed' && <span className="w-2 h-2 rounded-full bg-slate-500" />}
                    </span>
                    Finalizados
                  </button>
                  <button
                    onClick={() => setSecondaryFilter('no-show')}
                    className="flex items-center gap-2 text-xs text-slate-600 hover:text-slate-800 transition-colors"
                    data-testid="filter-noshow"
                  >
                    <span className={cn(
                      "w-4 h-4 rounded-full border-2 flex items-center justify-center",
                      secondaryFilter === 'no-show' ? "border-amber-500" : "border-slate-300"
                    )}>
                      {secondaryFilter === 'no-show' && <span className="w-2 h-2 rounded-full bg-amber-500" />}
                    </span>
                    Não Compareceu
                  </button>
                  <button
                    onClick={() => setSecondaryFilter('cancelled')}
                    className="flex items-center gap-2 text-xs text-slate-600 hover:text-slate-800 transition-colors"
                    data-testid="filter-cancelled"
                  >
                    <span className={cn(
                      "w-4 h-4 rounded-full border-2 flex items-center justify-center",
                      secondaryFilter === 'cancelled' ? "border-red-500" : "border-slate-300"
                    )}>
                      {secondaryFilter === 'cancelled' && <span className="w-2 h-2 rounded-full bg-red-500" />}
                    </span>
                    Cancelados
                  </button>
                </div>
                <div className="h-px bg-gradient-to-r from-transparent via-slate-300 to-transparent my-6 shadow-sm" />
              </>
            )}

            {/* Cards secundários (filtrados) */}
            <AnimatePresence>
              {allAppointmentsSorted
                .filter(apt => {
                  const isSecondary = ['scheduled', 'completed', 'no-show', 'cancelled'].includes(apt.status);
                  if (!isSecondary) return false;
                  if (secondaryFilter === 'all') return true;
                  return apt.status === secondaryFilter;
                })
                .map((apt, index) => {
                  const config = statusConfig[apt.status] || statusConfig['scheduled'];
                  
                  return (
                    <React.Fragment key={apt.id}>
                      {index > 0 && <div className="border-t border-slate-100" />}
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ delay: index * 0.03 }}
                        whileHover={{ x: 4 }}
                        onClick={() => handleOpenAppointment(apt)}
                        className="flex items-center gap-3 p-4 rounded-xl cursor-pointer transition-all hover:bg-slate-50"
                        data-testid={`queue-card-${apt.id}`}
                      >
                        <div className="rounded-full flex items-center justify-center font-semibold w-8 h-8 text-sm bg-slate-100 text-slate-600 shrink-0">
                          {apt.patientName.charAt(0)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-medium text-xs text-slate-800 truncate">
                              {apt.patientName}
                            </h3>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className={cn("font-medium flex items-center gap-1.5 text-xs whitespace-nowrap", config.color)}>
                                {config.icon}
                                {config.label}
                              </span>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setStatusChangeModal({ open: true, appointment: apt });
                                }}
                                className="p-1 rounded-full hover:bg-slate-200 transition-colors"
                                data-testid={`btn-status-change-${apt.id}`}
                              >
                                <MoreVertical className="h-4 w-4 text-slate-400" />
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 text-slate-500 text-xs mt-0.5 flex-wrap">
                            <span>{apt.time}</span>
                            <span className="text-slate-300">•</span>
                            <span className="truncate max-w-[100px] sm:max-w-none">{apt.specialty || apt.type}</span>
                            {apt.doctor && (
                              <>
                                <span className="text-slate-300">•</span>
                                <span className="truncate max-w-[80px] sm:max-w-none">{apt.doctor}</span>
                              </>
                            )}
                            {apt.attendanceType === 'telemedicina' && (
                              <>
                                <span className="text-slate-300">•</span>
                                <span className="flex items-center gap-1 text-[#4a9f91] text-xs">
                                  <Video className="h-3 w-3" />
                                  <span className="hidden sm:inline">Telemedicina</span>
                                  <span className="sm:hidden">Tele</span>
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    </React.Fragment>
                  );
                })}
            </AnimatePresence>
          </div>
        )}
        </div>

        <Dialog open={dialogOpen} onOpenChange={(open) => {
          if (!open && videoCallActive) return;
          setDialogOpen(open);
        }}>
          <DialogContent 
            className={cn(
              "flex flex-col p-0 overflow-hidden transition-all duration-300 !rounded-none sm:!rounded-none border-0",
              selectedAppointment?.status === 'in-progress' 
                ? "w-screen h-screen max-w-none max-h-none sm:max-w-none" 
                : "sm:max-w-[700px] max-h-[90vh]"
            )}
            hideCloseButton
            onPointerDownOutside={(e) => e.preventDefault()}
            onInteractOutside={(e) => e.preventDefault()}
          >
            <AnimatePresence>
              {showFinishAnimation && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className="absolute inset-0 z-50 flex items-center justify-center bg-white/95 backdrop-blur-sm"
                >
                  <motion.div
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ 
                      type: "spring",
                      stiffness: 200,
                      damping: 15,
                      delay: 0.1
                    }}
                    className="flex flex-col items-center gap-4"
                  >
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ 
                        type: "spring",
                        stiffness: 200,
                        damping: 12,
                        delay: 0.2
                      }}
                      className="w-20 h-20 rounded-full bg-emerald-500 flex items-center justify-center shadow-lg"
                    >
                      <motion.div
                        initial={{ pathLength: 0, opacity: 0 }}
                        animate={{ pathLength: 1, opacity: 1 }}
                        transition={{ duration: 0.4, delay: 0.4 }}
                      >
                        <CheckCircle2 className="w-10 h-10 text-white" />
                      </motion.div>
                    </motion.div>
                    <motion.p
                      initial={{ y: 10, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ delay: 0.5 }}
                      className="text-xl font-semibold text-emerald-600"
                    >
                      Atendimento Finalizado!
                    </motion.p>
                    <motion.p
                      initial={{ y: 10, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      transition={{ delay: 0.6 }}
                      className="text-sm text-slate-500"
                    >
                      Registro salvo com sucesso
                    </motion.p>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
            <DialogHeader className="px-3 pt-3 pb-2 sm:px-6 sm:pt-6 sm:pb-4 shrink-0 bg-[#4a9f91]">
              <DialogTitle>
                <div className="flex items-center justify-between">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3 min-w-0">
                    <span className="text-white truncate">
                      {selectedAppointment?.patientName}
                      {selectedAppointment?.specialty && (
                        <span className="sm:hidden text-white/70 font-normal"> - {selectedAppointment.specialty}</span>
                      )}
                    </span>
                    <span className="text-white/50 hidden sm:inline">|</span>
                    <div className="flex items-center gap-2 text-xs font-normal text-white/80 flex-wrap">
                      {selectedClient?.birthDate && (
                        <>
                          <span className="flex items-center gap-1">
                            <User className="h-3 w-3" />
                            {(() => {
                              const birth = parseISO(selectedClient.birthDate);
                              const today = new Date();
                              let age = today.getFullYear() - birth.getFullYear();
                              const monthDiff = today.getMonth() - birth.getMonth();
                              if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
                                age--;
                              }
                              return `${age} anos`;
                            })()}
                          </span>
                          <span className="text-white/50">|</span>
                        </>
                      )}
                      <span className="text-xs font-medium">
                        {selectedAppointment?.paymentType === 'convenio' ? 'Convênio' : 'Particular'}
                      </span>
                      <span className="text-white/50">|</span>
                      {(() => {
                        const clientAppointments = appointments.filter(
                          apt => apt.clientId === selectedAppointment?.clientId && 
                                 apt.status === 'completed' && 
                                 apt.id !== selectedAppointment?.id
                        ).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
                        const lastVisit = clientAppointments[0];
                        if (lastVisit) {
                          return (
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              Última: {format(parseISO(lastVisit.date), "dd/MM/yyyy", { locale: ptBR })}
                            </span>
                          );
                        }
                        return (
                          <span>Primeira consulta</span>
                        );
                      })()}
                      {selectedAppointment?.specialty && (
                        <span className="hidden sm:contents">
                          <span className="text-white/50">|</span>
                          <span className="font-medium">{selectedAppointment.specialty}</span>
                        </span>
                      )}
                    </div>
                  </div>
                  <img src={vissmedPocketLogo} alt="Vissmed Pocket" className="h-6 hidden sm:block" />
                </div>
              </DialogTitle>
            </DialogHeader>

            <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col sm:flex-row overflow-hidden min-h-0">
              <div className="hidden sm:flex w-44 shrink-0 border-r border-slate-400 bg-slate-50 flex-col">
                <TabsList className="flex flex-col h-auto bg-transparent p-3 gap-0">
                  <TabsTrigger
                    value="dados"
                    className="w-full justify-start px-3 py-2.5 text-sm rounded-none data-[state=active]:bg-transparent data-[state=active]:text-[#4a9f91] data-[state=active]:font-semibold data-[state=active]:shadow-none text-slate-600 hover:text-[#4a9f91] [&[data-state=active]_svg]:h-5 [&[data-state=active]_svg]:w-5"
                    data-testid="tab-dados"
                  >
                    <User className="h-4 w-4 mr-2 transition-all" />
                    Dados
                  </TabsTrigger>
                  <TabsTrigger
                    value="historico"
                    className="w-full justify-start px-3 py-2.5 text-sm rounded-none data-[state=active]:bg-transparent data-[state=active]:text-[#4a9f91] data-[state=active]:font-semibold data-[state=active]:shadow-none text-slate-600 hover:text-[#4a9f91] [&[data-state=active]_svg]:h-5 [&[data-state=active]_svg]:w-5"
                    data-testid="tab-historico"
                  >
                    <Clock className="h-4 w-4 mr-2 transition-all" />
                    Histórico
                  </TabsTrigger>
                  <TabsTrigger
                    value="atendimento"
                    className="w-full justify-start px-3 py-2.5 text-sm rounded-none data-[state=active]:bg-transparent data-[state=active]:text-[#4a9f91] data-[state=active]:font-semibold data-[state=active]:shadow-none text-slate-600 hover:text-[#4a9f91] [&[data-state=active]_svg]:h-5 [&[data-state=active]_svg]:w-5"
                    data-testid="tab-atendimento"
                  >
                    <FileText className="h-4 w-4 mr-2 transition-all" />
                    Prontuário
                  </TabsTrigger>
                  <TabsTrigger
                    value="documentos"
                    className="w-full justify-start px-3 py-2.5 text-sm rounded-none data-[state=active]:bg-transparent data-[state=active]:text-[#4a9f91] data-[state=active]:font-semibold data-[state=active]:shadow-none text-slate-600 hover:text-[#4a9f91] [&[data-state=active]_svg]:h-5 [&[data-state=active]_svg]:w-5"
                    data-testid="tab-documentos"
                  >
                    <FolderOpen className="h-4 w-4 mr-2 transition-all" />
                    Documentos
                  </TabsTrigger>
                </TabsList>
                {activeTab === 'atendimento' && (
                  <div className="flex-1 px-3 py-3 space-y-0 border-t border-slate-400 overflow-y-auto">
                    <p className="text-[10px] text-[#4a9f91] font-semibold uppercase tracking-wider pl-2 mb-2">Seções</p>
                    {selectedDoctorRecordType === 'psicologia' ? (
                      <>
                        <button
                          onClick={() => setProntuarioSubMenu('demanda')}
                          className={cn(
                            "w-full flex items-center gap-2 px-3 py-2 text-sm transition-all",
                            prontuarioSubMenu === 'demanda' 
                              ? "text-[#4a9f91] font-semibold" 
                              : "text-slate-600 hover:text-[#4a9f91]"
                          )}
                          data-testid="submenu-demanda"
                        >
                          <ClipboardList className="h-4 w-4" />
                          Demanda
                        </button>
                        <button
                          onClick={() => setProntuarioSubMenu('estado')}
                          className={cn(
                            "w-full flex items-center gap-2 px-3 py-2 text-sm transition-all",
                            prontuarioSubMenu === 'estado' 
                              ? "text-[#4a9f91] font-semibold" 
                              : "text-slate-600 hover:text-[#4a9f91]"
                          )}
                          data-testid="submenu-estado"
                        >
                          <Brain className="h-4 w-4" />
                          Avaliação
                        </button>
                        <button
                          onClick={() => setProntuarioSubMenu('relacoes')}
                          className={cn(
                            "w-full flex items-center gap-2 px-3 py-2 text-sm transition-all",
                            prontuarioSubMenu === 'relacoes' 
                              ? "text-[#4a9f91] font-semibold" 
                              : "text-slate-600 hover:text-[#4a9f91]"
                          )}
                          data-testid="submenu-relacoes"
                        >
                          <Users className="h-4 w-4" />
                          Relações
                        </button>
                        <button
                          onClick={() => setProntuarioSubMenu('conduta_psi')}
                          className={cn(
                            "w-full flex items-center gap-2 px-3 py-2 text-sm transition-all",
                            prontuarioSubMenu === 'conduta_psi' 
                              ? "text-[#4a9f91] font-semibold" 
                              : "text-slate-600 hover:text-[#4a9f91]"
                          )}
                          data-testid="submenu-conduta-psi"
                        >
                          <Stethoscope className="h-4 w-4" />
                          Conduta
                        </button>
                        <button
                          onClick={() => setProntuarioSubMenu('evolucao')}
                          className={cn(
                            "w-full flex items-center gap-2 px-3 py-2 text-sm transition-all",
                            prontuarioSubMenu === 'evolucao' 
                              ? "text-[#4a9f91] font-semibold" 
                              : "text-slate-600 hover:text-[#4a9f91]"
                          )}
                          data-testid="submenu-evolucao"
                        >
                          <Activity className="h-4 w-4" />
                          Evolução
                        </button>
                        <button
                          onClick={() => setProntuarioSubMenu('declaracao')}
                          className={cn(
                            "w-full flex items-center gap-2 px-3 py-2 text-sm transition-all",
                            prontuarioSubMenu === 'declaracao' 
                              ? "text-[#4a9f91] font-semibold" 
                              : "text-slate-600 hover:text-[#4a9f91]"
                          )}
                          data-testid="submenu-declaracao"
                        >
                          <FileText className="h-4 w-4" />
                          Declaração
                        </button>
                        <button
                          onClick={() => setProntuarioSubMenu('retorno')}
                          className={cn(
                            "w-full flex items-center gap-2 px-3 py-2 text-sm transition-all",
                            prontuarioSubMenu === 'retorno' 
                              ? "text-[#4a9f91] font-semibold" 
                              : "text-slate-600 hover:text-[#4a9f91]"
                          )}
                          data-testid="submenu-retorno-psi"
                        >
                          <CalendarIcon className="h-4 w-4" />
                          Retorno
                        </button>
                        <div className="border-t border-slate-200 my-3" />
                        <div className="px-1">
                          <button
                            onClick={() => setProgressModalOpen(true)}
                            className="w-full flex items-center gap-2 px-3 py-3 text-xs font-semibold rounded-xl bg-gradient-to-br from-[#4a9f91] to-[#3d8a7d] text-white hover:from-[#5cc4b3] hover:to-[#4a9f91] transition-all shadow-sm"
                            data-testid="btn-status-acompanhamento"
                          >
                            <div className="text-left">
                              <div className="font-semibold">Análise IA</div>
                              <div className="text-[10px] opacity-80 font-normal">Acompanhamento</div>
                            </div>
                          </button>
                          <div className="flex items-center justify-center gap-1 text-[10px] text-slate-400 mt-1.5">
                            <span>{parentRecordingCredits?.credits ?? 0} créditos</span>
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => setProntuarioSubMenu('vitais')}
                          className={cn(
                            "w-full flex items-center gap-2 px-3 py-2 text-sm transition-all",
                            prontuarioSubMenu === 'vitais' 
                              ? "text-[#4a9f91] font-semibold" 
                              : "text-slate-600 hover:text-[#4a9f91]"
                          )}
                          data-testid="submenu-vitais"
                        >
                          <Activity className="h-4 w-4" />
                          Sinais Vitais
                        </button>
                        <button
                          onClick={() => setProntuarioSubMenu('anamnese')}
                          className={cn(
                            "w-full flex items-center gap-2 px-3 py-2 text-sm transition-all",
                            prontuarioSubMenu === 'anamnese' 
                              ? "text-[#4a9f91] font-semibold" 
                              : "text-slate-600 hover:text-[#4a9f91]"
                          )}
                          data-testid="submenu-anamnese"
                        >
                          <Stethoscope className="h-4 w-4" />
                          Anamnese
                        </button>
                        <button
                          onClick={() => setProntuarioSubMenu('diagnostico')}
                          className={cn(
                            "w-full flex items-center gap-2 px-3 py-2 text-sm transition-all",
                            prontuarioSubMenu === 'diagnostico' 
                              ? "text-[#4a9f91] font-semibold" 
                              : "text-slate-600 hover:text-[#4a9f91]"
                          )}
                          data-testid="submenu-diagnostico"
                        >
                          <ClipboardList className="h-4 w-4" />
                          Diagnóstico
                        </button>
                        <button
                          onClick={() => setProntuarioSubMenu('prescricoes')}
                          className={cn(
                            "w-full flex items-center gap-2 px-3 py-2 text-sm transition-all",
                            prontuarioSubMenu === 'prescricoes' 
                              ? "text-[#4a9f91] font-semibold" 
                              : "text-slate-600 hover:text-[#4a9f91]"
                          )}
                          data-testid="submenu-prescricoes"
                        >
                          <Pill className="h-4 w-4" />
                          Prescrições
                        </button>
                        <button
                          onClick={() => setProntuarioSubMenu('retorno')}
                          className={cn(
                            "w-full flex items-center gap-2 px-3 py-2 text-sm transition-all",
                            prontuarioSubMenu === 'retorno' 
                              ? "text-[#4a9f91] font-semibold" 
                              : "text-slate-600 hover:text-[#4a9f91]"
                          )}
                          data-testid="submenu-retorno"
                        >
                          <CalendarIcon className="h-4 w-4" />
                          Retorno
                        </button>
                        <button
                          onClick={() => setProntuarioSubMenu('atestado')}
                          className={cn(
                            "w-full flex items-center gap-2 px-3 py-2 text-sm transition-all",
                            prontuarioSubMenu === 'atestado' 
                              ? "text-[#4a9f91] font-semibold" 
                              : "text-slate-600 hover:text-[#4a9f91]"
                          )}
                          data-testid="submenu-atestado"
                        >
                          <FileText className="h-4 w-4" />
                          Atestado
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="sm:hidden shrink-0 border-b border-slate-400 bg-slate-50">
                <div className="flex overflow-x-auto scrollbar-hide">
                  <button
                    onClick={() => setActiveTab('dados')}
                    className={cn(
                      "flex items-center gap-1.5 px-4 py-2.5 text-sm whitespace-nowrap transition-all border-b-2",
                      activeTab === 'dados'
                        ? "text-[#4a9f91] font-semibold border-[#4a9f91]"
                        : "text-slate-600 border-transparent hover:text-[#4a9f91]"
                    )}
                  >
                    <User className="h-4 w-4" />
                    Dados
                  </button>
                  <button
                    onClick={() => setActiveTab('historico')}
                    className={cn(
                      "flex items-center gap-1.5 px-4 py-2.5 text-sm whitespace-nowrap transition-all border-b-2",
                      activeTab === 'historico'
                        ? "text-[#4a9f91] font-semibold border-[#4a9f91]"
                        : "text-slate-600 border-transparent hover:text-[#4a9f91]"
                    )}
                  >
                    <Clock className="h-4 w-4" />
                    Histórico
                  </button>
                  <button
                    onClick={() => setActiveTab('atendimento')}
                    className={cn(
                      "flex items-center gap-1.5 px-4 py-2.5 text-sm whitespace-nowrap transition-all border-b-2",
                      activeTab === 'atendimento'
                        ? "text-[#4a9f91] font-semibold border-[#4a9f91]"
                        : "text-slate-600 border-transparent hover:text-[#4a9f91]"
                    )}
                  >
                    <FileText className="h-4 w-4" />
                    Prontuário
                  </button>
                  <button
                    onClick={() => setActiveTab('documentos')}
                    className={cn(
                      "flex items-center gap-1.5 px-4 py-2.5 text-sm whitespace-nowrap transition-all border-b-2",
                      activeTab === 'documentos'
                        ? "text-[#4a9f91] font-semibold border-[#4a9f91]"
                        : "text-slate-600 border-transparent hover:text-[#4a9f91]"
                    )}
                  >
                    <FolderOpen className="h-4 w-4" />
                    Documentos
                  </button>
                </div>
                {activeTab === 'atendimento' && (
                  <div className="flex overflow-x-auto scrollbar-hide border-t border-slate-200 bg-white">
                    {selectedDoctorRecordType === 'psicologia' ? (
                      <>
                        <button
                          onClick={() => setProntuarioSubMenu('demanda')}
                          className={cn(
                            "flex items-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap transition-all border-b-2",
                            prontuarioSubMenu === 'demanda'
                              ? "text-[#4a9f91] font-semibold border-[#4a9f91]"
                              : "text-slate-600 border-transparent hover:text-[#4a9f91]"
                          )}
                        >
                          <ClipboardList className="h-3.5 w-3.5" />
                          Demanda
                        </button>
                        <button
                          onClick={() => setProntuarioSubMenu('estado')}
                          className={cn(
                            "flex items-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap transition-all border-b-2",
                            prontuarioSubMenu === 'estado'
                              ? "text-[#4a9f91] font-semibold border-[#4a9f91]"
                              : "text-slate-600 border-transparent hover:text-[#4a9f91]"
                          )}
                        >
                          <Brain className="h-3.5 w-3.5" />
                          Avaliação
                        </button>
                        <button
                          onClick={() => setProntuarioSubMenu('relacoes')}
                          className={cn(
                            "flex items-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap transition-all border-b-2",
                            prontuarioSubMenu === 'relacoes'
                              ? "text-[#4a9f91] font-semibold border-[#4a9f91]"
                              : "text-slate-600 border-transparent hover:text-[#4a9f91]"
                          )}
                        >
                          <Users className="h-3.5 w-3.5" />
                          Relações
                        </button>
                        <button
                          onClick={() => setProntuarioSubMenu('conduta_psi')}
                          className={cn(
                            "flex items-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap transition-all border-b-2",
                            prontuarioSubMenu === 'conduta_psi'
                              ? "text-[#4a9f91] font-semibold border-[#4a9f91]"
                              : "text-slate-600 border-transparent hover:text-[#4a9f91]"
                          )}
                        >
                          <Stethoscope className="h-3.5 w-3.5" />
                          Conduta
                        </button>
                        <button
                          onClick={() => setProntuarioSubMenu('evolucao')}
                          className={cn(
                            "flex items-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap transition-all border-b-2",
                            prontuarioSubMenu === 'evolucao'
                              ? "text-[#4a9f91] font-semibold border-[#4a9f91]"
                              : "text-slate-600 border-transparent hover:text-[#4a9f91]"
                          )}
                        >
                          <Activity className="h-3.5 w-3.5" />
                          Evolução
                        </button>
                        <button
                          onClick={() => setProntuarioSubMenu('declaracao')}
                          className={cn(
                            "flex items-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap transition-all border-b-2",
                            prontuarioSubMenu === 'declaracao'
                              ? "text-[#4a9f91] font-semibold border-[#4a9f91]"
                              : "text-slate-600 border-transparent hover:text-[#4a9f91]"
                          )}
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Declaração
                        </button>
                        <button
                          onClick={() => setProntuarioSubMenu('retorno')}
                          className={cn(
                            "flex items-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap transition-all border-b-2",
                            prontuarioSubMenu === 'retorno'
                              ? "text-[#4a9f91] font-semibold border-[#4a9f91]"
                              : "text-slate-600 border-transparent hover:text-[#4a9f91]"
                          )}
                        >
                          <CalendarIcon className="h-3.5 w-3.5" />
                          Retorno
                        </button>
                        <button
                          onClick={() => setProgressModalOpen(true)}
                          className="flex items-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap text-white font-semibold bg-gradient-to-r from-[#4a9f91] to-[#3d8a7d] rounded-full mx-1 my-1 shadow-sm border-b-2 border-transparent"
                          data-testid="btn-status-acompanhamento-mobile"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          Análise IA
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => setProntuarioSubMenu('vitais')}
                          className={cn(
                            "flex items-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap transition-all border-b-2",
                            prontuarioSubMenu === 'vitais'
                              ? "text-[#4a9f91] font-semibold border-[#4a9f91]"
                              : "text-slate-600 border-transparent hover:text-[#4a9f91]"
                          )}
                        >
                          <Activity className="h-3.5 w-3.5" />
                          Sinais Vitais
                        </button>
                        <button
                          onClick={() => setProntuarioSubMenu('anamnese')}
                          className={cn(
                            "flex items-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap transition-all border-b-2",
                            prontuarioSubMenu === 'anamnese'
                              ? "text-[#4a9f91] font-semibold border-[#4a9f91]"
                              : "text-slate-600 border-transparent hover:text-[#4a9f91]"
                          )}
                        >
                          <Stethoscope className="h-3.5 w-3.5" />
                          Anamnese
                        </button>
                        <button
                          onClick={() => setProntuarioSubMenu('diagnostico')}
                          className={cn(
                            "flex items-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap transition-all border-b-2",
                            prontuarioSubMenu === 'diagnostico'
                              ? "text-[#4a9f91] font-semibold border-[#4a9f91]"
                              : "text-slate-600 border-transparent hover:text-[#4a9f91]"
                          )}
                        >
                          <ClipboardList className="h-3.5 w-3.5" />
                          Diagnóstico
                        </button>
                        <button
                          onClick={() => setProntuarioSubMenu('prescricoes')}
                          className={cn(
                            "flex items-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap transition-all border-b-2",
                            prontuarioSubMenu === 'prescricoes'
                              ? "text-[#4a9f91] font-semibold border-[#4a9f91]"
                              : "text-slate-600 border-transparent hover:text-[#4a9f91]"
                          )}
                        >
                          <Pill className="h-3.5 w-3.5" />
                          Prescrições
                        </button>
                        <button
                          onClick={() => setProntuarioSubMenu('retorno')}
                          className={cn(
                            "flex items-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap transition-all border-b-2",
                            prontuarioSubMenu === 'retorno'
                              ? "text-[#4a9f91] font-semibold border-[#4a9f91]"
                              : "text-slate-600 border-transparent hover:text-[#4a9f91]"
                          )}
                        >
                          <CalendarIcon className="h-3.5 w-3.5" />
                          Retorno
                        </button>
                        <button
                          onClick={() => setProntuarioSubMenu('atestado')}
                          className={cn(
                            "flex items-center gap-1.5 px-3 py-2 text-xs whitespace-nowrap transition-all border-b-2",
                            prontuarioSubMenu === 'atestado'
                              ? "text-[#4a9f91] font-semibold border-[#4a9f91]"
                              : "text-slate-600 border-transparent hover:text-[#4a9f91]"
                          )}
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Atestado
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="flex-1 flex flex-col overflow-hidden min-h-0">
                <TabsContent value="dados" className="m-0 h-full flex flex-col overflow-hidden min-h-0">
                  <PatientDataTab client={selectedClient || null} />
                </TabsContent>
                <TabsContent value="historico" className="m-0 h-full flex flex-col overflow-hidden min-h-0">
                  <HistoryTab
                    clientId={selectedAppointment?.clientId || null}
                    client={selectedClient || null}
                  />
                </TabsContent>
                <TabsContent value="atendimento" className="m-0 h-full overflow-y-auto px-6 py-4">
                  {selectedAppointment && (
                    <AttendanceTab
                      appointment={selectedAppointment}
                      client={selectedClient || null}
                      onStatusChange={handleStatusChange}
                      onFormDataChange={setAttendanceFormData}
                      formData={attendanceFormData}
                      onAttendanceIdChange={setAttendanceId}
                      teamMembers={teamMembers}
                      isEditable={selectedAppointment.status === 'in-progress'}
                      activeSubMenu={prontuarioSubMenu}
                      startedAt={existingRecord?.startedAt || null}
                      onDurationChange={setAttendanceDuration}
                      moduleAiTranscription={moduleAiTranscription}
                      videoCallActive={videoCallActive}
                      remoteStream={videoCallRemoteStream}
                      recordingModalTrigger={recordingModalTrigger}
                      onRecordingStateChange={setRecordingBridgeState}
                      onExposeRecordingControls={(controls) => { recordingControlsRef.current = controls; }}
                      recordType={selectedDoctorRecordType}
                      onRecallPatient={() => recallPatientMutation.mutate()}
                    />
                  )}
                </TabsContent>
                <TabsContent value="documentos" className="m-0 h-full overflow-y-auto px-6 py-4">
                  <DocumentsTab clientId={selectedAppointment?.clientId || null} isEditable={selectedAppointment?.status === 'in-progress'} />
                </TabsContent>
              </div>
            </Tabs>

            <div className="px-3 py-2 sm:px-6 sm:py-4 bg-white shrink-0 border-t border-slate-400">
              <div className="flex flex-wrap gap-2 sm:gap-3">
                  {(selectedAppointment?.status === 'checkin' || selectedAppointment?.status === 'calling') && (
                    <Button
                      onClick={handleStartAttendance}
                      disabled={createRecordMutation.isPending}
                      className="flex-1 bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full text-xs sm:text-sm"
                      data-testid="btn-start-attendance"
                    >
                      <PlayCircle className="h-4 w-4 mr-1 sm:mr-2" />
                      Iniciar Atendimento
                    </Button>
                  )}
                  {selectedAppointment?.status === 'in-progress' && (
                    <>
                      {selectedAppointment?.attendanceType === 'telemedicina' && !videoCallActive && (
                        <motion.div
                          className="flex-1"
                          animate={!patientOnline ? {
                            boxShadow: [
                              "0 0 0 0 rgba(74, 159, 145, 0)",
                              "0 0 0 2px rgba(74, 159, 145, 0.3)",
                              "0 0 0 0 rgba(74, 159, 145, 0)"
                            ]
                          } : {}}
                          transition={{
                            duration: 2.5,
                            repeat: Infinity,
                            ease: "linear"
                          }}
                          style={{ borderRadius: "9999px" }}
                        >
                          <Button
                            onClick={() => setVideoCallActive(true)}
                            disabled={!patientOnline}
                            variant={patientOnline ? "default" : "outline"}
                            className={cn(
                              "w-full rounded-full",
                              patientOnline 
                                ? "bg-[#4a9f91] hover:bg-[#5cc4b3] text-white" 
                                : "bg-white text-[#4a9f91] border-2 border-[#4a9f91] cursor-not-allowed"
                            )}
                            data-testid="btn-start-videocall"
                          >
                            <div className="flex items-center gap-2">
                              <Video className="h-4 w-4" />
                              <span>
                                {patientOnline ? "Iniciar Videochamada" : "Aguardando Paciente"}
                              </span>
                            </div>
                          </Button>
                        </motion.div>
                      )}
                      <Button
                        variant={hasUnsavedChanges && saveButtonState === 'idle' ? "default" : "outline"}
                        onClick={handleSaveProgress}
                        disabled={saveButtonState !== 'idle' || !hasUnsavedChanges}
                        className={cn(
                          "flex-1 rounded-full relative overflow-hidden text-xs sm:text-sm",
                          saveButtonState === 'saved' ? "text-white border-emerald-500" : 
                          hasUnsavedChanges && saveButtonState === 'idle' ? "bg-[#4a9f91] hover:bg-[#5cc4b3] text-white shadow-md" :
                          "text-slate-400 border-slate-300 hover:bg-slate-50"
                        )}
                        data-testid="btn-save-progress"
                      >
                        <motion.div
                          className="absolute inset-0 bg-emerald-500"
                          initial={{ scaleX: 0 }}
                          animate={{
                            scaleX: saveButtonState === 'saving' ? 1 : saveButtonState === 'saved' ? 1 : 0,
                          }}
                          transition={{ 
                            duration: saveButtonState === 'saving' ? 0.6 : 0.3,
                            ease: "easeInOut"
                          }}
                          style={{ transformOrigin: 'left' }}
                        />
                        <span className="relative z-10 flex items-center gap-2">
                          {saveButtonState === 'saved' && <CheckCircle2 className="h-4 w-4" />}
                          {saveButtonState === 'idle' && 'Salvar Progresso'}
                          {saveButtonState === 'saving' && 'Salvando...'}
                          {saveButtonState === 'saved' && 'Salvo!'}
                        </span>
                      </Button>
                      <Button
                        onClick={handleFinishAttendance}
                        disabled={updateRecordMutation.isPending || !hasSavedProgress}
                        className="flex-1 bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full disabled:opacity-50 text-xs sm:text-sm"
                        data-testid="btn-finish-attendance"
                      >
                        <CheckCircle2 className="h-4 w-4 mr-1 sm:mr-2" />
                        Finalizar Atendimento
                      </Button>
                    </>
                  )}
                  {(!selectedAppointment || (selectedAppointment.status !== 'checkin' && selectedAppointment.status !== 'calling' && selectedAppointment.status !== 'in-progress')) && (
                    <Button
                      onClick={() => setDialogOpen(false)}
                      className="flex-1 bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
                      data-testid="btn-close-modal"
                    >
                      Fechar
                    </Button>
                  )}
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <PsychologyProgressModal
          open={progressModalOpen}
          onOpenChange={setProgressModalOpen}
          clientId={selectedAppointment?.clientId || null}
          clientName={selectedAppointment?.patientName || ''}
        />

        {/* Botão flutuante de assinatura eletrônica */}
        {currentDoctor && (
          <motion.button
            onClick={() => setSignatureModalOpen(true)}
            className="fixed bottom-42 right-6 w-14 h-14 bg-slate-600 hover:bg-slate-700 text-white rounded-full shadow-lg flex items-center justify-center z-50"
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.95 }}
            data-testid="btn-signature-float"
          >
            <Pencil className="h-6 w-6" />
          </motion.button>
        )}

        {currentDoctor && (
          <SignaturePadModal
            open={signatureModalOpen}
            onOpenChange={setSignatureModalOpen}
            teamMemberId={currentDoctor.id}
          />
        )}

        {/* Botão flutuante de pausa */}
        <motion.button
          onClick={() => {
            const today = format(new Date(), 'yyyy-MM-dd');
            setBreakStartDate(today);
            setBreakEndDate(today);
            if (user?.role === 'doctor' && user?.teamMemberId) {
              setSelectedBreakDoctor(user.teamMemberId);
            }
            setBreakModalOpen(true);
          }}
          className="fixed bottom-24 right-6 w-14 h-14 bg-amber-500 hover:bg-amber-600 text-white rounded-full shadow-lg flex items-center justify-center z-50"
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
          data-testid="btn-break-float"
        >
          <Coffee className="h-6 w-6" />
        </motion.button>

        {/* Botão flutuante de receitas */}
        <motion.button
          onClick={() => {
            queryClient.invalidateQueries({ queryKey: ["/api/appointments", dateStr] });
            setRevenueModalOpen(true);
          }}
          className="fixed bottom-6 right-6 w-14 h-14 bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full shadow-lg flex items-center justify-center z-50"
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
          data-testid="btn-revenue-float"
        >
          <DollarSign className="h-6 w-6" />
        </motion.button>

        {/* Modal de Receitas */}
        <Dialog open={revenueModalOpen} onOpenChange={setRevenueModalOpen}>
          <DialogContent className="sm:max-w-[500px] p-0 flex flex-col max-h-[80vh] [&>button]:hidden">
            <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0 space-y-4">
              <DialogTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5 text-[#4a9f91]" />
                Receitas
              </DialogTitle>
              <Select value={revenuePeriod} onValueChange={setRevenuePeriod}>
                <SelectTrigger className="w-full rounded-full h-9 text-sm">
                  <CalendarIcon className="h-4 w-4 mr-2 text-slate-400" />
                  <SelectValue placeholder="Período" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="today">Hoje</SelectItem>
                  <SelectItem value="last7days">Últimos 7 dias</SelectItem>
                  <SelectItem value="week">Esta semana</SelectItem>
                  <SelectItem value="last30days">Últimos 30 dias</SelectItem>
                  <SelectItem value="month">Este mês</SelectItem>
                  <SelectItem value="year">Ano</SelectItem>
                </SelectContent>
              </Select>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
              {(() => {
                const isDoctor = user?.role === 'doctor';
                const loggedDoctorName = isDoctor ? user?.name : null;
                
                const filteredAppointments = isDoctor && loggedDoctorName
                  ? revenueAppointments.filter(apt => apt.doctor === loggedDoctorName)
                  : selectedDoctor === 'all' 
                    ? revenueAppointments 
                    : revenueAppointments.filter(apt => apt.doctor === selectedDoctor);
                const paidAppointments = filteredAppointments.filter(apt => {
                  if (apt.paymentStatus !== 'paid') return false;
                  if (apt.status === 'cancelled' && (apt.notes || '').includes('[Crédito]')) return false;
                  if (apt.status === 'cancelled' && apt.paymentStatus === 'refunded') return false;
                  return true;
                });
                const allCompleted = filteredAppointments.filter(apt => apt.status === 'completed');
                const allInProgress = filteredAppointments.filter(apt => apt.status === 'in-progress');
                const allCheckin = filteredAppointments.filter(apt => apt.status === 'checkin' || apt.status === 'calling');
                
                const getAppointmentValue = (apt: Appointment) => {
                  if (apt.paymentType === 'courtesy') return 0;
                  if (apt.paymentAmount) return parseFloat(apt.paymentAmount);
                  const doctor = teamMembers.find(m => m.name === apt.doctor);
                  if (doctor?.consultationPrice) return parseFloat(doctor.consultationPrice);
                  return 0;
                };

                const getCardFee = (apt: Appointment) => {
                  const value = getAppointmentValue(apt);
                  const paymentMethod = apt.paymentMethod;
                  
                  if (revenuePaymentFees) {
                    if (paymentMethod === 'credito' || paymentMethod === 'credit_card') {
                      return value * (parseFloat(revenuePaymentFees.creditFeePercentage) / 100);
                    } else if (paymentMethod === 'debito' || paymentMethod === 'debit_card') {
                      return value * (parseFloat(revenuePaymentFees.debitFeePercentage) / 100);
                    } else if (paymentMethod === 'pix') {
                      return value * (parseFloat(revenuePaymentFees.pixFeePercentage) / 100);
                    }
                  }
                  
                  if (revenueClinicSettings) {
                    if (paymentMethod === 'pix_online') {
                      return value * (parseFloat(revenueClinicSettings.onlineFeePixPercent || '0') / 100);
                    } else if (paymentMethod === 'credito_online') {
                      return value * (parseFloat(revenueClinicSettings.onlineFeeCreditPercent || '0') / 100);
                    } else if (paymentMethod === 'debito_online') {
                      return value * (parseFloat(revenueClinicSettings.onlineFeeDebitPercent || '0') / 100);
                    } else if (paymentMethod === 'apple_pay') {
                      return value * (parseFloat(revenueClinicSettings.onlineFeeApplePayPercent || '0') / 100);
                    } else if (paymentMethod === 'google_pay') {
                      return value * (parseFloat(revenueClinicSettings.onlineFeeGooglePayPercent || '0') / 100);
                    }
                  }
                  
                  return 0;
                };

                const getNetAfterCardFee = (apt: Appointment) => {
                  return getAppointmentValue(apt) - getCardFee(apt);
                };

                const getClinicDiscount = (apt: Appointment) => {
                  const doctor = teamMembers.find(m => m.name === apt.doctor);
                  const clinicPercentage = doctor?.clinicPercentage ? parseFloat(doctor.clinicPercentage) : 30;
                  const netValue = getNetAfterCardFee(apt);
                  return netValue * (clinicPercentage / 100);
                };

                const getDoctorNet = (apt: Appointment) => {
                  return getNetAfterCardFee(apt) - getClinicDiscount(apt);
                };

                const totalRevenue = paidAppointments.reduce((sum, apt) => sum + getAppointmentValue(apt), 0);
                const totalCardFees = paidAppointments.reduce((sum, apt) => sum + getCardFee(apt), 0);
                const totalNetAfterCardFees = totalRevenue - totalCardFees;
                const totalClinicDiscount = paidAppointments.reduce((sum, apt) => sum + getClinicDiscount(apt), 0);
                const totalDoctorNet = paidAppointments.reduce((sum, apt) => sum + getDoctorNet(apt), 0);

                const getPeriodLabel = () => {
                  const { startDate, endDate } = getRevenuePeriodDates;
                  if (startDate === endDate) {
                    return format(parseISO(startDate), "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
                  }
                  return `${format(parseISO(startDate), "dd/MM", { locale: ptBR })} a ${format(parseISO(endDate), "dd/MM/yyyy", { locale: ptBR })}`;
                };
                
                return (
                  <>
                    <div className="p-4">
                      <p className="text-sm text-slate-500 mb-1">{getPeriodLabel()}</p>
                      <p className="text-3xl font-bold text-[#4a9f91]">
                        R$ {totalDoctorNet.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </p>
                      <p className="text-xs text-slate-400 mt-1">Líquido a receber após descontos</p>
                      <div className="mt-3 pt-3 border-t border-slate-100 space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-500">Total bruto:</span>
                          <span className="font-medium text-slate-600">R$ {totalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                        </div>
                        {totalCardFees > 0 && (
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-500">Taxas cartão/PIX:</span>
                            <span className="font-medium text-red-500">- R$ {totalCardFees.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                          </div>
                        )}
                        {totalCardFees > 0 && (
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-500">Valor líquido:</span>
                            <span className="font-medium text-slate-600">R$ {totalNetAfterCardFees.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-500">Desconto clínica:</span>
                          <span className="font-medium text-red-500">- R$ {totalClinicDiscount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                        </div>
                      </div>
                      {(revenuePaymentFees && (parseFloat(revenuePaymentFees.creditFeePercentage) > 0 || parseFloat(revenuePaymentFees.debitFeePercentage) > 0 || parseFloat(revenuePaymentFees.pixFeePercentage) > 0)) || (revenueClinicSettings?.moduleOnlinePayments) ? (
                        <div className="mt-2 pt-2 border-t border-slate-100">
                          <p className="text-[10px] text-slate-400">
                            {revenuePaymentFees && (parseFloat(revenuePaymentFees.creditFeePercentage) > 0 || parseFloat(revenuePaymentFees.debitFeePercentage) > 0 || parseFloat(revenuePaymentFees.pixFeePercentage) > 0) && (
                              <>Taxas: Crédito {revenuePaymentFees.creditFeePercentage}% | Débito {revenuePaymentFees.debitFeePercentage}% | PIX {revenuePaymentFees.pixFeePercentage}%</>
                            )}
                            {revenueClinicSettings?.moduleOnlinePayments && (
                              <>{revenuePaymentFees && (parseFloat(revenuePaymentFees.creditFeePercentage) > 0 || parseFloat(revenuePaymentFees.debitFeePercentage) > 0 || parseFloat(revenuePaymentFees.pixFeePercentage) > 0) ? ' | ' : 'Taxas: '}Online: PIX {revenueClinicSettings.onlineFeePixPercent || '0'}% | Crédito {revenueClinicSettings.onlineFeeCreditPercent || '0'}% | Débito {revenueClinicSettings.onlineFeeDebitPercent || '0'}%</>
                            )}
                          </p>
                        </div>
                      ) : null}
                    </div>

                    <div className="space-y-3">
                      <h4 className="text-sm font-semibold text-slate-700">Resumo</h4>
                      <div className="grid grid-cols-2 border border-slate-200 rounded-lg overflow-hidden">
                        <div className="p-3 border-r border-b border-slate-200">
                          <p className="text-xs text-emerald-600">Pagos</p>
                          <p className="text-lg font-bold text-emerald-700">{paidAppointments.length}</p>
                        </div>
                        <div className="p-3 border-b border-slate-200">
                          <p className="text-xs text-slate-500">Finalizados</p>
                          <p className="text-lg font-bold text-slate-700">{allCompleted.length}</p>
                        </div>
                        <div className="p-3 border-r border-slate-200">
                          <p className="text-xs text-purple-600">Em Atendimento</p>
                          <p className="text-lg font-bold text-purple-700">{allInProgress.length}</p>
                        </div>
                        <div className="p-3">
                          <p className="text-xs text-sky-600">Aguardando</p>
                          <p className="text-lg font-bold text-sky-700">{allCheckin.length}</p>
                        </div>
                      </div>
                    </div>

                    {paidAppointments.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-sm font-semibold text-slate-700">Pagamentos Realizados</h4>
                        <div className="space-y-2">
                          {paidAppointments.map((apt) => {
                            const grossValue = getAppointmentValue(apt);
                            const cardFee = getCardFee(apt);
                            const netAfterFee = getNetAfterCardFee(apt);
                            const clinicDiscount = getClinicDiscount(apt);
                            const doctorNet = getDoctorNet(apt);
                            const doctor = teamMembers.find(m => m.name === apt.doctor);
                            const clinicPercentage = doctor?.clinicPercentage ? parseFloat(doctor.clinicPercentage) : 30;
                            const isFullDiscountConvenio = apt.paymentType === 'convenio' && (!apt.paymentAmount || parseFloat(apt.paymentAmount) === 0);
                            const paymentMethodLabel = apt.paymentMethod === 'credito_paciente' ? 'Crédito do Paciente' : (apt.paymentMethod === 'credito' || apt.paymentMethod === 'credit_card') ? 'Crédito' : (apt.paymentMethod === 'debito' || apt.paymentMethod === 'debit_card') ? 'Débito' : apt.paymentMethod === 'pix' ? 'PIX' : apt.paymentMethod === 'pix_online' ? 'PIX Online' : apt.paymentMethod === 'credito_online' ? 'Crédito Online' : apt.paymentMethod === 'debito_online' ? 'Débito Online' : apt.paymentMethod === 'apple_pay' ? 'Apple Pay' : apt.paymentMethod === 'google_pay' ? 'Google Pay' : (apt.paymentMethod === 'dinheiro' || apt.paymentMethod === 'cash') ? 'Dinheiro' : '';
                            return (
                              <div key={apt.id} className="p-2 border-b border-slate-100 last:border-b-0">
                                <div className="flex items-center justify-between">
                                  <div>
                                    <p className="text-sm font-medium text-slate-700">{apt.patientName}</p>
                                    <p className="text-xs text-slate-500">
                                      {format(parseISO(apt.date), "dd/MM", { locale: ptBR })} • {apt.time}
                                    </p>
                                    {paymentMethodLabel && (
                                      <span className="text-[10px] text-slate-400">{paymentMethodLabel}</span>
                                    )}
                                  </div>
                                  <div className="text-right">
                                    <span className="text-sm font-semibold text-emerald-600">
                                      R$ {doctorNet.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                    </span>
                                  </div>
                                </div>
                                <div className="mt-1 text-[10px] text-slate-400 space-y-0.5">
                                  <div className="flex justify-between">
                                    <span>Bruto:</span>
                                    <span>R$ {grossValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                                  </div>
                                  {cardFee > 0 && (
                                    <div className="flex justify-between text-red-400">
                                      <span>Taxa {paymentMethodLabel}:</span>
                                      <span>-R$ {cardFee.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                                    </div>
                                  )}
                                  <div className="flex justify-between text-red-400">
                                    <span>Clínica ({clinicPercentage}%):</span>
                                    <span>-R$ {clinicDiscount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                                  </div>
                                  {isFullDiscountConvenio && (
                                    <div className="text-slate-400">Convênio 100%</div>
                                  )}
                                  {apt.paymentType === 'courtesy' && (
                                    <div className="text-slate-400">Cortesia</div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
            <DialogFooter className="px-6 py-4 border-t shrink-0">
              <Button 
                onClick={() => setRevenueModalOpen(false)} 
                className="w-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
              >
                Fechar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Modal de Pausa */}
        <Dialog open={breakModalOpen} onOpenChange={(open) => {
          setBreakModalOpen(open);
          if (!open) {
            setPendingBreaks([]);
            setBreakStartDate('');
            setBreakEndDate('');
            setBreakStartTime('');
            setBreakEndTime('');
            setBreakReason('');
            setSelectedBreakDoctor('');
          }
        }}>
          <DialogContent className="sm:max-w-[500px] max-h-[85vh] flex flex-col [&>button]:hidden">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Coffee className="h-5 w-5 text-amber-500" />
                Programar Pausas
              </DialogTitle>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto space-y-4 py-4">
              {user?.role !== 'doctor' && (
                <div className="space-y-2">
                  <Label>Médico</Label>
                  <Select value={selectedBreakDoctor} onValueChange={setSelectedBreakDoctor}>
                    <SelectTrigger className="rounded-full" data-testid="select-break-doctor">
                      <SelectValue placeholder="Selecione o médico" />
                    </SelectTrigger>
                    <SelectContent>
                      {doctors.map((doc) => (
                        <SelectItem key={doc.id} value={doc.id}>
                          {doc.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Data Início</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full justify-start text-left font-normal rounded-full"
                        data-testid="input-break-start-date"
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {breakStartDate ? format(parseISO(breakStartDate), "dd/MM/yyyy", { locale: ptBR }) : "Início"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={breakStartDate ? parseISO(breakStartDate) : undefined}
                        onSelect={(date) => date && setBreakStartDate(format(date, 'yyyy-MM-dd'))}
                        disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
                        locale={ptBR}
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                <div className="space-y-2">
                  <Label>Data Fim</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full justify-start text-left font-normal rounded-full"
                        data-testid="input-break-end-date"
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {breakEndDate ? format(parseISO(breakEndDate), "dd/MM/yyyy", { locale: ptBR }) : "Fim"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={breakEndDate ? parseISO(breakEndDate) : undefined}
                        onSelect={(date) => date && setBreakEndDate(format(date, 'yyyy-MM-dd'))}
                        disabled={(date) => {
                          const today = new Date(new Date().setHours(0, 0, 0, 0));
                          const start = breakStartDate ? parseISO(breakStartDate) : today;
                          return date < start;
                        }}
                        locale={ptBR}
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Hora Início</Label>
                  <Select value={breakStartTime} onValueChange={setBreakStartTime}>
                    <SelectTrigger className="rounded-full" data-testid="input-break-start">
                      <SelectValue placeholder="00:00" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 48 }, (_, i) => {
                        const hour = Math.floor(i / 2).toString().padStart(2, '0');
                        const minute = i % 2 === 0 ? '00' : '30';
                        return `${hour}:${minute}`;
                      }).map((time) => (
                        <SelectItem key={time} value={time}>{time}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Hora Fim</Label>
                  <Select value={breakEndTime} onValueChange={setBreakEndTime}>
                    <SelectTrigger className="rounded-full" data-testid="input-break-end">
                      <SelectValue placeholder="00:00" />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 48 }, (_, i) => {
                        const hour = Math.floor(i / 2).toString().padStart(2, '0');
                        const minute = i % 2 === 0 ? '00' : '30';
                        return `${hour}:${minute}`;
                      }).map((time) => (
                        <SelectItem key={time} value={time}>{time}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Motivo (opcional)</Label>
                <Input
                  placeholder="Ex: Almoço, reunião, compromisso pessoal..."
                  value={breakReason}
                  onChange={(e) => setBreakReason(e.target.value)}
                  className="rounded-full"
                  data-testid="input-break-reason"
                />
              </div>
              
              <Button
                type="button"
                variant="outline"
                onClick={handleAddBreakToList}
                disabled={!selectedBreakDoctor || !breakStartDate || !breakEndDate || !breakStartTime || !breakEndTime}
                className="w-full rounded-full border-amber-300 text-amber-600 hover:bg-amber-50"
                data-testid="btn-add-break"
              >
                <Plus className="h-4 w-4 mr-2" />
                Adicionar à Lista
              </Button>

              {pendingBreaks.length > 0 && (
                <div className="space-y-2 pt-2 border-t">
                  <Label className="text-sm font-medium">Pausas a serem criadas ({pendingBreaks.length})</Label>
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {pendingBreaks.map((brk, idx) => (
                      <div key={idx} className="flex items-center justify-between p-2 bg-amber-50 rounded-lg text-sm">
                        <div className="flex-1">
                          <span className="font-medium">{brk.doctorName}</span>
                          <span className="text-slate-500 mx-2">•</span>
                          <span>{format(parseISO(brk.date), "dd/MM/yyyy", { locale: ptBR })}</span>
                          <span className="text-slate-500 mx-2">•</span>
                          <span>{brk.startTime} - {brk.endTime}</span>
                          {brk.reason && <span className="text-slate-500 ml-2">({brk.reason})</span>}
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoveBreakFromList(idx)}
                          className="h-6 w-6 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Pausas já salvas */}
              {selectedBreakDoctor && futureBreaks.length > 0 && (
                <div className="space-y-2 pt-2 border-t">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-medium text-slate-600">Pausas já programadas ({futureBreaks.length})</Label>
                    <div className="flex items-center gap-2">
                      {selectedBreakIds.size > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isDeletingBulk}
                          onClick={async () => {
                            setIsDeletingBulk(true);
                            try {
                              const idsToDelete = Array.from(selectedBreakIds);
                              for (const id of idsToDelete) {
                                await fetch(`/api/doctor-breaks/${id}`, { method: 'DELETE' });
                              }
                              toast({ title: `${selectedBreakIds.size} pausa(s) removida(s)!` });
                              setSelectedBreakIds(new Set());
                              queryClient.invalidateQueries({ predicate: (query) => {
                                const key = query.queryKey[0];
                                return typeof key === 'string' && key.startsWith('/api/doctor-breaks');
                              }});
                            } catch {
                              toast({ title: "Erro ao remover pausas", variant: "destructive" });
                            } finally {
                              setIsDeletingBulk(false);
                            }
                          }}
                          className="h-7 px-2 text-red-500 hover:text-red-700 hover:bg-red-50 text-xs"
                        >
                          <Trash2 className="h-3.5 w-3.5 mr-1" />
                          {isDeletingBulk ? 'Excluindo...' : `Excluir (${selectedBreakIds.size})`}
                        </Button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedBreakIds.size === futureBreaks.length) {
                            setSelectedBreakIds(new Set());
                          } else {
                            setSelectedBreakIds(new Set(futureBreaks.map(b => b.id)));
                          }
                        }}
                        className="text-xs text-[#4a9f91] hover:text-[#5cc4b3] font-medium"
                      >
                        {selectedBreakIds.size === futureBreaks.length ? 'Desmarcar Todas' : 'Marcar Todas'}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {futureBreaks.map((brk) => (
                      <div
                        key={brk.id}
                        className={cn(
                          "flex items-center gap-2 p-2 rounded-lg text-sm cursor-pointer transition-colors",
                          selectedBreakIds.has(brk.id) ? "bg-red-50 border border-red-200" : "bg-slate-100"
                        )}
                        onClick={() => {
                          setSelectedBreakIds(prev => {
                            const next = new Set(prev);
                            if (next.has(brk.id)) {
                              next.delete(brk.id);
                            } else {
                              next.add(brk.id);
                            }
                            return next;
                          });
                        }}
                      >
                        <div className={cn(
                          "w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors",
                          selectedBreakIds.has(brk.id)
                            ? "border-red-500 bg-red-500"
                            : "border-slate-300"
                        )}>
                          {selectedBreakIds.has(brk.id) && <Check className="h-3 w-3 text-white" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <span>{format(parseISO(brk.date), "dd/MM/yyyy", { locale: ptBR })}</span>
                          <span className="text-slate-500 mx-2">•</span>
                          <span>{brk.startTime} - {brk.endTime}</span>
                          {brk.reason && <span className="text-slate-500 ml-2">({brk.reason})</span>}
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={(e) => { e.stopPropagation(); deleteBreakMutation.mutate(brk.id); }}
                          disabled={deleteBreakMutation.isPending}
                          className="h-6 w-6 p-0 text-red-500 hover:text-red-700 hover:bg-red-50 shrink-0"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <DialogFooter className="flex gap-3 sm:flex-row shrink-0 border-t pt-4">
              <Button
                variant="outline"
                onClick={() => setBreakModalOpen(false)}
                className="flex-1 rounded-full border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                Cancelar
              </Button>
              <Button
                onClick={handleCreateBreaks}
                disabled={pendingBreaks.length === 0 || createBreakMutation.isPending}
                className="flex-1 bg-amber-500 hover:bg-amber-600 text-white rounded-full"
                data-testid="btn-confirm-breaks"
              >
                {createBreakMutation.isPending ? "Salvando..." : `Salvar ${pendingBreaks.length > 0 ? `(${pendingBreaks.length})` : ''}`}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Modal de Conflitos */}
        <Dialog open={conflictModalOpen} onOpenChange={setConflictModalOpen}>
          <DialogContent className="sm:max-w-[550px] max-h-[85vh] flex flex-col">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-red-600">
                <AlertCircle className="h-5 w-5" />
                Consultas Conflitantes
              </DialogTitle>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto space-y-3 py-4">
              {conflictingAppointments.map((apt) => (
                <div key={apt.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <div className="font-medium text-slate-800">{apt.patientName}</div>
                      <div className="text-sm text-slate-600">
                        {format(parseISO(apt.date), "dd/MM/yyyy", { locale: ptBR })} às {apt.time}
                      </div>
                      {apt.specialty && (
                        <div className="text-xs text-[#4a9f91] mt-1">{apt.specialty}</div>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleCancelConflictingAppointment(apt.id)}
                      className="rounded-full border-red-300 text-red-600 hover:bg-red-100"
                    >
                      <X className="h-3 w-3 mr-1" />
                      Cancelar
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleMoveToWaitlist(apt)}
                      className="rounded-full border-amber-300 text-amber-600 hover:bg-amber-100"
                    >
                      <Clock className="h-3 w-3 mr-1" />
                      Lista de Espera
                    </Button>
                  </div>
                </div>
              ))}
              
              {conflictingAppointments.length === 0 && (
                <div className="text-center py-8 text-green-600">
                  <CheckCircle2 className="h-12 w-12 mx-auto mb-2" />
                  <p className="font-medium">Todos os conflitos resolvidos!</p>
                  <p className="text-sm text-slate-500">Clique em confirmar para adicionar a pausa.</p>
                </div>
              )}
            </div>
            <DialogFooter className="flex gap-3 sm:flex-row shrink-0 border-t pt-4">
              <Button
                variant="outline"
                onClick={handleCancelConflictResolution}
                className="flex-1 rounded-full border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                Cancelar Pausa
              </Button>
              <Button
                onClick={handleConfirmConflictResolution}
                disabled={conflictingAppointments.length > 0}
                className="flex-1 bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
              >
                Confirmar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Video Call Component - Sistema próprio WebRTC */}
        {videoCallActive && selectedAppointment && (
          <VideoCall
            roomId={selectedAppointment.telemedicineRoomId || `room_${selectedAppointment.id}`}
            patientName={selectedAppointment.patientName}
            appointmentId={selectedAppointment.id}
            clientId={selectedAppointment.clientId || undefined}
            specialty={selectedAppointment.specialty || undefined}
            doctorTeamMemberId={teamMembers.find(m => m.name === selectedAppointment.doctor)?.id}
            doctorName={selectedAppointment.doctor}
            doctorCrm={teamMembers.find(m => m.name === selectedAppointment.doctor)?.crm || undefined}
            doctorCrmUf={teamMembers.find(m => m.name === selectedAppointment.doctor)?.crmUf || undefined}
            onClose={() => {
              skipServerSyncRef.current = true;
              if (selectedAppointment?.telemedicineRoomId) {
                fetch(`/api/videochamada/${selectedAppointment.telemedicineRoomId}/end-call`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                }).catch(err => console.error('Error ending call:', err));
              }
              setVideoCallActive(false);
              setDialogOpen(true);
            }}
            onGeneratePrescription={(tipo) => generateVideoPrescriptionPDF(tipo)}
            onGenerateExamRequest={() => generateVideoExamRequestPDF()}
            onGenerateAtestado={(tipo, horaInicio, reason) => generateVideoAtestadoPDF(tipo, horaInicio, reason)}
            moduleAiTranscription={moduleAiTranscription}
            recordingBridgeState={recordingBridgeState || undefined}
            onBridgeStartRecording={(stream) => recordingControlsRef.current?.startRecording(stream)}
            onBridgeStopRecording={() => recordingControlsRef.current?.stopRecording()}
            externalPrescriptions={attendanceFormData.prescriptions}
            onExpandChange={(expanded) => {
              skipServerSyncRef.current = true;
              setDialogOpen(!expanded);
            }}
            onRemoteStreamReady={(stream) => { setVideoCallRemoteStream(stream); }}
            initialFormData={{
              mainComplaint: attendanceFormData.mainComplaint,
              historyPresentIllness: attendanceFormData.historyPresentIllness,
              physicalExamination: attendanceFormData.physicalExamination,
              diagnosis: attendanceFormData.diagnosis,
              treatmentPlan: attendanceFormData.treatmentPlan,
              prescriptions: attendanceFormData.prescriptions,
              examRequests: attendanceFormData.examRequests,
              returnDate: attendanceFormData.returnDate,
              observations: attendanceFormData.observations,
              certificateDays: attendanceFormData.certificateDays,
              sessionNumber: attendanceFormData.sessionNumber,
              demandDescription: attendanceFormData.demandDescription,
              emotionalState: attendanceFormData.emotionalState,
              moodAppearance: attendanceFormData.moodAppearance,
              cognitiveAssessment: attendanceFormData.cognitiveAssessment,
              behavioralObservations: attendanceFormData.behavioralObservations,
              familyDynamics: attendanceFormData.familyDynamics,
              socialRelationships: attendanceFormData.socialRelationships,
              riskAssessment: attendanceFormData.riskAssessment,
              therapeuticTechniques: attendanceFormData.therapeuticTechniques,
              therapeuticObjectives: attendanceFormData.therapeuticObjectives,
              sessionEvolution: attendanceFormData.sessionEvolution,
              homeworkAssignments: attendanceFormData.homeworkAssignments,
            }}
            onFormDataChange={(data) => {
              setAttendanceFormData(prev => ({
                ...prev,
                mainComplaint: data.mainComplaint,
                historyPresentIllness: data.historyPresentIllness,
                physicalExamination: data.physicalExamination,
                diagnosis: data.diagnosis,
                treatmentPlan: data.treatmentPlan,
                prescriptions: data.prescriptions,
                examRequests: data.examRequests,
                returnDate: data.returnDate,
                observations: data.observations,
                certificateDays: data.certificateDays,
                sessionNumber: data.sessionNumber,
                demandDescription: data.demandDescription,
                emotionalState: data.emotionalState,
                moodAppearance: data.moodAppearance,
                cognitiveAssessment: data.cognitiveAssessment,
                behavioralObservations: data.behavioralObservations,
                familyDynamics: data.familyDynamics,
                socialRelationships: data.socialRelationships,
                riskAssessment: data.riskAssessment,
                therapeuticTechniques: data.therapeuticTechniques,
                therapeuticObjectives: data.therapeuticObjectives,
                sessionEvolution: data.sessionEvolution,
                homeworkAssignments: data.homeworkAssignments,
              }));
            }}
          />
        )}

        <Dialog open={statusChangeModal.open} onOpenChange={(open) => setStatusChangeModal({ open, appointment: open ? statusChangeModal.appointment : null })}>
          <DialogContent className="sm:max-w-[400px] p-0 gap-0 overflow-hidden" hideCloseButton>
            {/* Header */}
            <div className="bg-[#4a9f91] px-5 py-4">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-white/60 mb-1">Alterar Status</p>
              <p className="text-base font-semibold text-white leading-tight">{statusChangeModal.appointment?.patientName}</p>
              <p className="text-xs text-white/70 mt-0.5">{statusChangeModal.appointment?.time} — {statusChangeModal.appointment?.specialty || statusChangeModal.appointment?.type}</p>
            </div>

            {/* Status grid */}
            <div className="p-4 space-y-3">
              {/* Linha 1: Ativos */}
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 mb-2 px-1">Fluxo de atendimento</p>
                <div className="grid grid-cols-3 gap-2">
                  {(['checkin', 'calling', 'in-progress'] as const).map((key) => {
                    const cfg = statusConfig[key];
                    const isCurrent = statusChangeModal.appointment?.status === key;
                    const bgMap: Record<string, string> = {
                      'in-progress': isCurrent ? 'bg-purple-600 text-white shadow-md shadow-purple-200' : 'bg-purple-50 text-purple-700 hover:bg-purple-100',
                      'calling':     isCurrent ? 'bg-amber-500 text-white shadow-md shadow-amber-200'  : 'bg-amber-50 text-amber-700 hover:bg-amber-100',
                      'checkin':     isCurrent ? 'bg-emerald-600 text-white shadow-md shadow-emerald-200' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100',
                    };
                    return (
                      <button
                        key={key}
                        disabled={isCurrent}
                        onClick={() => {
                          if (statusChangeModal.appointment) {
                            updateAppointmentMutation.mutate({ id: statusChangeModal.appointment.id, data: { status: key } });
                            setStatusChangeModal({ open: false, appointment: null });
                          }
                        }}
                        className={cn(
                          "flex flex-col items-center gap-1.5 p-3 rounded-xl text-xs font-medium transition-all border",
                          isCurrent ? "border-transparent cursor-default" : "border-transparent cursor-pointer",
                          bgMap[key]
                        )}
                        data-testid={`btn-set-status-${key}`}
                      >
                        <span className="flex items-center justify-center">{cfg.icon}</span>
                        <span className="text-center leading-tight">{cfg.label}</span>
                        {isCurrent && <span className="text-[9px] opacity-80 font-bold">ATUAL</span>}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Linha 2: Agendamento */}
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 mb-2 px-1">Agendamento</p>
                <div className="grid grid-cols-2 gap-2">
                  {(['scheduled', 'confirmed'] as const).map((key) => {
                    const cfg = statusConfig[key];
                    const isCurrent = statusChangeModal.appointment?.status === key;
                    const bgMap: Record<string, string> = {
                      'scheduled': isCurrent ? 'bg-sky-600 text-white shadow-md shadow-sky-200' : 'bg-sky-50 text-sky-700 hover:bg-sky-100',
                      'confirmed': isCurrent ? 'bg-violet-600 text-white shadow-md shadow-violet-200' : 'bg-violet-50 text-violet-700 hover:bg-violet-100',
                    };
                    return (
                      <button
                        key={key}
                        disabled={isCurrent}
                        onClick={() => {
                          if (statusChangeModal.appointment) {
                            updateAppointmentMutation.mutate({ id: statusChangeModal.appointment.id, data: { status: key } });
                            setStatusChangeModal({ open: false, appointment: null });
                          }
                        }}
                        className={cn(
                          "flex items-center gap-2.5 px-4 py-3 rounded-xl text-xs font-medium transition-all border border-transparent",
                          isCurrent ? "cursor-default" : "cursor-pointer",
                          bgMap[key]
                        )}
                        data-testid={`btn-set-status-${key}`}
                      >
                        <span className="flex items-center justify-center shrink-0">{cfg.icon}</span>
                        <span>{cfg.label}</span>
                        {isCurrent && <span className="ml-auto text-[9px] opacity-80 font-bold">ATUAL</span>}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Linha 3: Desfechos */}
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 mb-2 px-1">Desfecho</p>
                <div className="grid grid-cols-3 gap-2">
                  {(['completed', 'no-show', 'cancelled'] as const).map((key) => {
                    const cfg = statusConfig[key];
                    const isCurrent = statusChangeModal.appointment?.status === key;
                    const bgMap: Record<string, string> = {
                      'completed': isCurrent ? 'bg-slate-600 text-white shadow-md shadow-slate-200' : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                      'no-show':   isCurrent ? 'bg-orange-500 text-white shadow-md shadow-orange-200' : 'bg-orange-50 text-orange-700 hover:bg-orange-100',
                      'cancelled': isCurrent ? 'bg-red-500 text-white shadow-md shadow-red-200'    : 'bg-red-50 text-red-600 hover:bg-red-100',
                    };
                    return (
                      <button
                        key={key}
                        disabled={isCurrent}
                        onClick={() => {
                          if (statusChangeModal.appointment) {
                            updateAppointmentMutation.mutate({ id: statusChangeModal.appointment.id, data: { status: key } });
                            setStatusChangeModal({ open: false, appointment: null });
                          }
                        }}
                        className={cn(
                          "flex flex-col items-center gap-1.5 p-3 rounded-xl text-xs font-medium transition-all border border-transparent",
                          isCurrent ? "cursor-default" : "cursor-pointer",
                          bgMap[key]
                        )}
                        data-testid={`btn-set-status-${key}`}
                      >
                        <span className="flex items-center justify-center">{cfg.icon}</span>
                        <span className="text-center leading-tight">{cfg.label}</span>
                        {isCurrent && <span className="text-[9px] opacity-80 font-bold">ATUAL</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="border-t border-slate-200 px-4 pb-4 pt-3">
              <button
                onClick={() => setStatusChangeModal({ open: false, appointment: null })}
                className="w-full py-2.5 rounded-xl text-sm text-slate-600 hover:text-slate-800 hover:bg-slate-100 transition-all font-medium border border-slate-300"
              >
                Cancelar
              </button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
}

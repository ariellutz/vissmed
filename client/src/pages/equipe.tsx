import React, { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useClinicModules } from "@/hooks/use-clinic-modules";
import { io } from "socket.io-client";
import { motion, AnimatePresence } from "framer-motion";
import { format, parse } from "date-fns";
import { ptBR } from "date-fns/locale";
import AdminLayout from "@/components/layout/admin-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { cn } from "@/lib/utils";
import type { TeamMember, InsertTeamMember, WorkSchedulePreset, DoctorBreak, InsertDoctorBreak, Convenio } from "@shared/schema";
import { 
  Plus, 
  Search, 
  Users, 
  Stethoscope, 
  DollarSign, 
  Percent, 
  Phone, 
  Mail, 
  Clock, 
  Calendar,
  Edit2, 
  Trash2, 
  MoreVertical,
  UserCircle,
  BadgeCheck,
  TrendingUp,
  Building2,
  X,
  Check,
  AlertTriangle,
  Camera,
  Upload,
  ImageIcon,
  Save,
  FolderOpen,
  ChevronDown,
  Coffee,
  CheckCircle,
  Lock,
  Star
} from "lucide-react";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const SPECIALTIES = [
  "Clínica Geral",
  "Cardiologia",
  "Dermatologia",
  "Endocrinologia",
  "Fisioterapia",
  "Fonoaudiologia",
  "Gastroenterologia",
  "Geriatria",
  "Ginecologia",
  "Neurologia",
  "Nutrição",
  "Oftalmologia",
  "Ortopedia",
  "Otorrinolaringologia",
  "Pediatria",
  "Pneumologia",
  "Psicologia",
  "Psiquiatria",
  "Reumatologia",
  "Urologia",
];

const COLORS = [
  "#4a9f91", // teal (primary)
  "#2563eb", // blue
  "#7c3aed", // violet
  "#db2777", // pink
  "#ea580c", // orange
  "#16a34a", // green
  "#dc2626", // red
  "#0891b2", // cyan
  "#4f46e5", // indigo
  "#059669", // emerald
];

const WORK_DAYS = [
  { value: 'mon', label: 'Seg' },
  { value: 'tue', label: 'Ter' },
  { value: 'wed', label: 'Qua' },
  { value: 'thu', label: 'Qui' },
  { value: 'fri', label: 'Sex' },
  { value: 'sat', label: 'Sáb' },
  { value: 'sun', label: 'Dom' },
];

interface ConvenioScheduleBlock {
  days: string[];
  startTime: string;
  endTime: string;
}

interface ConvenioSchedule {
  type: 'clinic' | 'custom';
  blocks?: ConvenioScheduleBlock[];
}

interface WorkScheduleBlock {
  days: string[];
  startTime: string;
  endTime: string;
}

interface TeamMemberFormData {
  name: string;
  cpf: string;
  email: string;
  phone: string;
  specialties: string[];
  specialtyDurations: Record<string, number>;
  crm: string;
  crmUf: string;
  consultationPrice: string;
  clinicPercentage: string;
  color: string;
  isActive: boolean;
  attendsInPerson: boolean;
  attendsTelemedicine: boolean;
  acceptedConvenios: string[];
  convenioSchedules: Record<string, ConvenioSchedule>;
  workDays: string[];
  workHoursStart: string;
  workHoursEnd: string;
  workScheduleBlocks: WorkScheduleBlock[];
  notes: string;
  medicalRecordType: string;
  avatar: string;
  username: string;
  password: string;
  confirmPassword: string;
  hasLogin: boolean;
  role: 'medico' | 'recepcao' | 'gerente';
}

const initialFormData: TeamMemberFormData = {
  name: "",
  cpf: "",
  email: "",
  phone: "",
  specialties: [],
  specialtyDurations: {},
  crm: "",
  crmUf: "",
  consultationPrice: "150.00",
  clinicPercentage: "30",
  color: "#4a9f91",
  isActive: true,
  attendsInPerson: true,
  attendsTelemedicine: false,
  acceptedConvenios: [],
  convenioSchedules: {},
  workDays: ['mon', 'tue', 'wed', 'thu', 'fri'],
  workHoursStart: "08:00",
  workHoursEnd: "18:00",
  workScheduleBlocks: [{ days: ['mon', 'tue', 'wed', 'thu', 'fri'], startTime: '08:00', endTime: '18:00' }],
  notes: "",
  medicalRecordType: "geral",
  avatar: "",
  username: "",
  password: "",
  confirmPassword: "",
  hasLogin: false,
  role: 'medico',
};

type ProfessionalType = 'medico' | 'recepcao' | 'gerente';

const ROLE_LABELS: Record<ProfessionalType, string> = {
  medico: 'Médico',
  recepcao: 'Recepção',
  gerente: 'Gerente'
};

const ROLE_DESCRIPTIONS: Record<ProfessionalType, string> = {
  medico: 'Profissionais de saúde com agenda própria',
  recepcao: 'Acesso à agenda de todos os médicos',
  gerente: 'Acesso completo ao sistema'
};

function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits.length ? `(${digits}` : '';
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function formatCRM(value: string): string {
  const cleaned = value.replace(/[^0-9a-zA-Z]/g, '').toUpperCase();
  const numbers = cleaned.replace(/[^0-9]/g, '').slice(0, 6);
  const letters = cleaned.replace(/[^A-Z]/g, '').slice(0, 2);
  if (numbers.length === 0) return '';
  if (letters.length === 0) return numbers;
  return `${numbers}-${letters}`;
}

function TeamMemberCard({ 
  member, 
  onEdit, 
  onDelete,
  onToggleActive,
  onPauseClick,
  hasBreaks
}: { 
  member: TeamMember; 
  onEdit: () => void;
  onDelete: () => void;
  onToggleActive: () => void;
  onPauseClick: () => void;
  hasBreaks: boolean;
}) {
  const consultationPrice = parseFloat(member.consultationPrice || '0');
  const clinicPercentage = parseFloat(member.clinicPercentage || '0');
  const clinicRevenue = (consultationPrice * clinicPercentage) / 100;
  const doctorRevenue = consultationPrice - clinicRevenue;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      whileHover={{ x: 4 }}
      className={cn(
        "flex items-start md:items-center justify-between p-3 md:p-4 cursor-pointer transition-all hover:bg-slate-50 border-b border-slate-200 gap-2",
        !member.isActive && "opacity-50"
      )}
      onClick={onEdit}
      data-testid={`card-team-member-${member.id}`}
    >
      <div className="flex items-start md:items-center gap-3 md:gap-4 flex-1 min-w-0">
        <div 
          className="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-semibold shrink-0 overflow-hidden mt-0.5 md:mt-0"
          style={{ backgroundColor: member.color || '#4a9f91' }}
        >
          {member.avatar ? (
            <img src={member.avatar} alt={member.name} className="w-full h-full object-cover" />
          ) : (
            member.name.split(' ').slice(0, 2).map(n => n[0]).join('')
          )}
        </div>
        
        <div className="flex flex-col md:flex-row md:items-center gap-0.5 md:gap-2 md:flex-wrap flex-1 min-w-0">
          <h3 className="font-semibold text-sm text-slate-900 truncate">{member.name}</h3>
          <div className="flex items-center gap-1.5 md:gap-2 flex-wrap text-xs">
            <span className="text-slate-800 font-medium">
              {member.role === 'recepcao' ? 'Recepção' : 
               member.role === 'gerente' ? 'Gerente' : 
               member.specialties?.join(', ') || 'Médico'}
            </span>
            {member.role !== 'recepcao' && member.role !== 'gerente' && (
              <>
                <span className="text-slate-300 hidden md:inline">•</span>
                <span className="text-slate-800 font-medium">R$ {consultationPrice.toFixed(0)}</span>
                <span className="text-slate-300 hidden md:inline">•</span>
                <span className="text-[#4a9f91] font-semibold">{clinicPercentage}%</span>
              </>
            )}
            {member.workHoursStart && member.workHoursEnd && (
              <>
                <span className="text-slate-300 hidden md:inline">•</span>
                <span className="text-slate-800 font-medium">{member.workHoursStart} - {member.workHoursEnd}</span>
              </>
            )}
          </div>
          {member.phone && (
            <span className="text-slate-500 text-xs">{member.phone}</span>
          )}
          {(member as any).ratingCount > 0 && (
            <span
              className="inline-flex items-center gap-1 text-xs text-slate-700"
              data-testid={`rating-team-${member.id}`}
            >
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              <span className="font-medium">{Number((member as any).ratingAvg).toFixed(1)}</span>
              <span className="text-slate-400">({(member as any).ratingCount})</span>
            </span>
          )}
          {!member.isActive && (
            <span className="text-amber-600 text-xs font-medium">Inativo</span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 md:gap-2 shrink-0">
        <button
          onClick={(e) => { e.stopPropagation(); onPauseClick(); }}
          className={cn(
            "transition-colors p-1",
            hasBreaks ? "text-red-500 hover:text-red-600" : "text-slate-300 hover:text-amber-500"
          )}
          title={hasBreaks ? "Pausas Ativas" : "Pausas Programadas"}
          data-testid={`button-pause-${member.id}`}
        >
          <Coffee className="h-5 w-5 md:h-6 md:w-6" />
        </button>
        {member.phone && (
          <a
            href={`https://wa.me/55${member.phone.replace(/\D/g, '')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-slate-300 hover:text-green-500 transition-colors p-1"
            onClick={(e) => e.stopPropagation()}
          >
            <svg className="h-5 w-5 md:h-6 md:w-6" viewBox="0 0 24 24" fill="currentColor">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
            </svg>
          </a>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-7 w-7 md:h-8 md:w-8 text-slate-300 hover:text-slate-600"
              onClick={(e) => e.stopPropagation()}
            >
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onEdit(); }} className="gap-2">
              <Edit2 className="h-4 w-4" />
              Editar
            </DropdownMenuItem>
            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onToggleActive(); }} className="gap-2">
              {member.isActive ? (
                <>
                  <X className="h-4 w-4" />
                  Desativar
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  Ativar
                </>
              )}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onDelete(); }} className="gap-2 text-red-600 focus:text-red-600">
              <Trash2 className="h-4 w-4" />
              Excluir
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </motion.div>
  );
}

function TeamMemberDialog({
  open,
  onOpenChange,
  member,
  onSave,
  isPending,
  selectedProfessionalType,
  planTier
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  member?: TeamMember;
  onSave: (data: Partial<InsertTeamMember>) => void;
  isPending: boolean;
  selectedProfessionalType: ProfessionalType;
  planTier?: string;
}) {
  const getFormDataFromMember = (m?: TeamMember, roleOverride?: ProfessionalType): TeamMemberFormData => {
    if (!m) return { ...initialFormData, role: roleOverride || 'medico' };
    let durations: Record<string, number> = {};
    try {
      if (m.specialtyDurations) {
        durations = JSON.parse(m.specialtyDurations);
      }
    } catch (e) {
      durations = {};
    }
    return {
      name: m.name,
      cpf: m.cpf || "",
      email: m.email || "",
      phone: m.phone || "",
      specialties: m.specialties || [],
      specialtyDurations: durations,
      crm: m.crm || "",
      crmUf: m.crmUf || "",
      consultationPrice: m.consultationPrice || "150.00",
      clinicPercentage: m.clinicPercentage || "30",
      color: m.color || "#4a9f91",
      isActive: m.isActive,
      attendsInPerson: m.attendsInPerson ?? true,
      attendsTelemedicine: m.attendsTelemedicine ?? false,
      acceptedConvenios: m.acceptedConvenios || [],
      convenioSchedules: m.convenioSchedules ? JSON.parse(m.convenioSchedules as string) : {},
      workDays: m.workDays || ['mon', 'tue', 'wed', 'thu', 'fri'],
      workHoursStart: m.workHoursStart || "08:00",
      workHoursEnd: m.workHoursEnd || "18:00",
      workScheduleBlocks: m.workScheduleBlocks 
        ? (typeof m.workScheduleBlocks === 'string' ? JSON.parse(m.workScheduleBlocks) : m.workScheduleBlocks)
        : [{ days: m.workDays || ['mon', 'tue', 'wed', 'thu', 'fri'], startTime: m.workHoursStart || '08:00', endTime: m.workHoursEnd || '18:00' }],
      notes: m.notes || "",
      medicalRecordType: m.medicalRecordType || "geral",
      avatar: m.avatar || "",
      username: m.username || "",
      password: "",
      confirmPassword: "",
      hasLogin: m.hasLogin || false,
      role: (m.role as ProfessionalType) || roleOverride || 'medico',
    };
  };
  
  const isMedico = selectedProfessionalType === 'medico';
  const { moduleTelemedicine } = useClinicModules();

  const [formData, setFormData] = useState<TeamMemberFormData>(getFormDataFromMember(member));
  const [showCamera, setShowCamera] = useState(false);
  const [durationModalOpen, setDurationModalOpen] = useState(false);
  const [selectedSpecialtyForDuration, setSelectedSpecialtyForDuration] = useState<string>("");
  const [tempDuration, setTempDuration] = useState<number>(30);
  const [convenioScheduleModalOpen, setConvenioScheduleModalOpen] = useState(false);
  const [editingConvenioId, setEditingConvenioId] = useState<string | null>(null);
  const [editingSchedule, setEditingSchedule] = useState<ConvenioSchedule>({ type: 'clinic' });
  const [convenioScheduleIsNew, setConvenioScheduleIsNew] = useState(false);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { user } = useAuth();

  const { data: conveniosList = [] } = useQuery<Convenio[]>({
    queryKey: ['/api/convenios', user?.clinicId],
    queryFn: async () => {
      const res = await fetch(`/api/convenios?clinicId=${user?.clinicId}`);
      if (!res.ok) throw new Error('Failed to fetch convenios');
      return res.json();
    },
    enabled: !!user?.clinicId
  });

  const { data: schedulePresets = [] } = useQuery<WorkSchedulePreset[]>({
    queryKey: ['/api/schedule-presets'],
    queryFn: async () => {
      const res = await fetch('/api/schedule-presets');
      if (!res.ok) throw new Error('Failed to fetch presets');
      return res.json();
    }
  });

  const createPresetMutation = useMutation({
    mutationFn: async (data: { name: string; workDays: string[]; workHoursStart: string; workHoursEnd: string }) => {
      const res = await fetch('/api/schedule-presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (!res.ok) throw new Error('Failed to create preset');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/schedule-presets'] });
      toast({ title: "Horário salvo com sucesso!" });
    },
    onError: () => {
      toast({ title: "Erro ao salvar", description: "Tente novamente.", variant: "destructive" });
    }
  });

  const deletePresetMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/schedule-presets/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete preset');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/schedule-presets'] });
      toast({ title: "Horário excluído!" });
    }
  });

  const generatePresetName = (days: string[], startTime: string, endTime: string): string => {
    const dayOrder = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
    const dayLabels: Record<string, string> = {
      'mon': 'Seg', 'tue': 'Ter', 'wed': 'Qua', 'thu': 'Qui', 'fri': 'Sex', 'sat': 'Sáb', 'sun': 'Dom'
    };
    const sortedDays = [...days].sort((a, b) => dayOrder.indexOf(a) - dayOrder.indexOf(b));
    
    if (sortedDays.length === 0) return `${startTime}-${endTime}`;
    if (sortedDays.length === 5 && 
        sortedDays.includes('mon') && sortedDays.includes('tue') && 
        sortedDays.includes('wed') && sortedDays.includes('thu') && sortedDays.includes('fri') &&
        !sortedDays.includes('sat') && !sortedDays.includes('sun')) {
      return `Seg-Sex ${startTime}-${endTime}`;
    }
    if (sortedDays.length === 7) {
      return `Todos os dias ${startTime}-${endTime}`;
    }
    
    const dayStr = sortedDays.map(d => dayLabels[d] || d).join(', ');
    return `${dayStr} ${startTime}-${endTime}`;
  };

  const handleSavePreset = () => {
    const block = formData.workScheduleBlocks[formData.workScheduleBlocks.length - 1] || { days: formData.workDays, startTime: formData.workHoursStart, endTime: formData.workHoursEnd };
    const autoName = generatePresetName(block.days, block.startTime, block.endTime);
    createPresetMutation.mutate({
      name: autoName,
      workDays: block.days,
      workHoursStart: block.startTime,
      workHoursEnd: block.endTime
    });
  };

  const handleApplyPreset = (preset: WorkSchedulePreset) => {
    const newBlock = { days: preset.workDays || [], startTime: preset.workHoursStart || '08:00', endTime: preset.workHoursEnd || '18:00' };
    setFormData(prev => ({
      ...prev,
      workDays: [...new Set([...prev.workScheduleBlocks.flatMap(b => b.days), ...newBlock.days])],
      workHoursStart: prev.workScheduleBlocks[0]?.startTime || newBlock.startTime,
      workHoursEnd: prev.workScheduleBlocks[0]?.endTime || newBlock.endTime,
      workScheduleBlocks: [...prev.workScheduleBlocks, newBlock]
    }));
  };

  React.useEffect(() => {
    if (open) {
      setFormData(getFormDataFromMember(member, selectedProfessionalType));
      setShowCamera(false);
    }
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
    };
  }, [open, member, selectedProfessionalType]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } 
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setShowCamera(true);
    } catch (err) {
      console.error('Error accessing camera:', err);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setShowCamera(false);
  };

  const capturePhoto = () => {
    if (videoRef.current) {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        setFormData(prev => ({ ...prev, avatar: dataUrl }));
        stopCamera();
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData(prev => ({ ...prev, avatar: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const removeAvatar = () => {
    setFormData(prev => ({ ...prev, avatar: "" }));
  };

  const formatTimeInput = (value: string): string => {
    const digits = value.replace(/\D/g, '').slice(0, 4);
    if (digits.length === 0) return '';
    if (digits.length <= 2) {
      let hours = parseInt(digits, 10);
      if (hours > 23) hours = 23;
      return digits.length === 1 ? digits : hours.toString().padStart(2, '0');
    }
    let hours = parseInt(digits.slice(0, 2), 10);
    let minutes = parseInt(digits.slice(2), 10);
    if (hours > 23) hours = 23;
    if (digits.length === 4 && minutes > 59) minutes = 59;
    const formattedHours = hours.toString().padStart(2, '0');
    const formattedMinutes = digits.length >= 3 ? (digits.length === 4 ? minutes.toString().padStart(2, '0') : digits.slice(2)) : '';
    return `${formattedHours}:${formattedMinutes}`;
  };

  const handleTimeChange = (field: 'workHoursStart' | 'workHoursEnd', value: string) => {
    const formatted = formatTimeInput(value);
    setFormData(prev => ({ ...prev, [field]: formatted }));
  };

  const normalizeTimeOnBlur = (field: 'workHoursStart' | 'workHoursEnd') => {
    const value = formData[field];
    if (!value) return;
    const digits = value.replace(/\D/g, '');
    if (digits.length < 4) {
      const padded = digits.padEnd(4, '0');
      let hours = parseInt(padded.slice(0, 2), 10);
      let minutes = parseInt(padded.slice(2, 4), 10);
      if (hours > 23) hours = 23;
      if (minutes > 59) minutes = 59;
      setFormData(prev => ({ 
        ...prev, 
        [field]: `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}` 
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const data: Partial<InsertTeamMember> = {
      name: formData.name,
      email: formData.email || null,
      phone: formData.phone || null,
      cpf: formData.cpf || null,
      role: selectedProfessionalType,
      specialties: isMedico ? formData.specialties : [],
      specialtyDurations: isMedico ? JSON.stringify(formData.specialtyDurations) : '{}',
      crm: isMedico ? (formData.crm || null) : null,
      consultationPrice: isMedico ? formData.consultationPrice : '0',
      clinicPercentage: isMedico ? formData.clinicPercentage : '0',
      color: formData.color,
      isActive: formData.isActive,
      attendsInPerson: isMedico ? formData.attendsInPerson : true,
      attendsTelemedicine: isMedico ? formData.attendsTelemedicine : false,
      acceptedConvenios: isMedico ? formData.acceptedConvenios : [],
      convenioSchedules: isMedico ? JSON.stringify(formData.convenioSchedules) : null,
      workDays: formData.workScheduleBlocks.flatMap(b => b.days).filter((v, i, a) => a.indexOf(v) === i),
      workHoursStart: formData.workScheduleBlocks[0]?.startTime || formData.workHoursStart,
      workHoursEnd: formData.workScheduleBlocks[0]?.endTime || formData.workHoursEnd,
      workScheduleBlocks: JSON.stringify(formData.workScheduleBlocks),
      notes: formData.notes || null,
      avatar: formData.avatar || null,
      hasLogin: formData.hasLogin,
      username: formData.hasLogin ? formData.username || null : null,
      password: formData.hasLogin && formData.password ? formData.password : undefined,
    };
    
    onSave(data);
  };
  
  const getDialogTitle = () => {
    if (member) {
      return `Editar ${member.name}`;
    }
    switch (selectedProfessionalType) {
      case 'medico': return 'Novo Médico';
      case 'recepcao': return 'Nova Recepção';
      case 'gerente': return 'Novo Gerente';
      default: return 'Novo Profissional';
    }
  };

  const handleSpecialtyClick = (spec: string) => {
    if (formData.specialties.includes(spec)) {
      setFormData(prev => ({
        ...prev,
        specialties: prev.specialties.filter(s => s !== spec),
        specialtyDurations: Object.fromEntries(
          Object.entries(prev.specialtyDurations).filter(([key]) => key !== spec)
        )
      }));
    } else {
      setSelectedSpecialtyForDuration(spec);
      setTempDuration(30);
      setDurationModalOpen(true);
    }
  };

  const handleSaveDuration = () => {
    if (selectedSpecialtyForDuration) {
      setFormData(prev => ({
        ...prev,
        specialties: [...prev.specialties, selectedSpecialtyForDuration],
        specialtyDurations: {
          ...prev.specialtyDurations,
          [selectedSpecialtyForDuration]: tempDuration
        }
      }));
      setDurationModalOpen(false);
      setSelectedSpecialtyForDuration("");
    }
  };

  const handleEditDuration = (spec: string) => {
    setSelectedSpecialtyForDuration(spec);
    setTempDuration(formData.specialtyDurations[spec] || 30);
    setDurationModalOpen(true);
  };

  const handleUpdateDuration = () => {
    if (selectedSpecialtyForDuration && formData.specialties.includes(selectedSpecialtyForDuration)) {
      setFormData(prev => ({
        ...prev,
        specialtyDurations: {
          ...prev.specialtyDurations,
          [selectedSpecialtyForDuration]: tempDuration
        }
      }));
    }
    setDurationModalOpen(false);
    setSelectedSpecialtyForDuration("");
  };

  const toggleWorkDay = (day: string) => {
    setFormData(prev => ({
      ...prev,
      workDays: prev.workDays.includes(day)
        ? prev.workDays.filter(d => d !== day)
        : [...prev.workDays, day]
    }));
  };

  const consultationPrice = parseFloat(formData.consultationPrice) || 0;
  const clinicPercentage = parseFloat(formData.clinicPercentage) || 0;
  const clinicRevenue = (consultationPrice * clinicPercentage) / 100;
  const doctorRevenue = consultationPrice - clinicRevenue;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] rounded-3xl p-0 flex flex-col max-h-[90vh] [&>button]:hidden">
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-6 pb-4 shrink-0 border-b border-slate-200">
            <DialogTitle className="flex items-center gap-2">
              {selectedProfessionalType === 'medico' ? (
                <Stethoscope className="h-5 w-5 text-[#4a9f91]" />
              ) : selectedProfessionalType === 'recepcao' ? (
                <Users className="h-5 w-5 text-[#4a9f91]" />
              ) : (
                <Building2 className="h-5 w-5 text-[#4a9f91]" />
              )}
              {getDialogTitle()}
            </DialogTitle>
          </div>
          
          <div className="flex-1 overflow-y-auto px-6 py-4">
            <div className="space-y-5">
              {/* Photo Upload Section */}
              <div className="border-b border-slate-200 pb-5">
                <Label className="text-slate-700 text-sm font-medium mb-3 block">
                  Foto de Perfil
                </Label>
                
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                  data-testid="input-avatar-file"
                />
                
                <div className="flex flex-col md:flex-row items-center gap-3 md:gap-4">
                  {/* Avatar Preview or Camera */}
                  <div className="flex items-center gap-2">
                    <div className="w-20 h-20 md:w-24 md:h-24 rounded-full overflow-hidden bg-slate-100 border-2 border-dashed border-slate-200 flex items-center justify-center shrink-0">
                      {showCamera ? (
                        <video
                          ref={videoRef}
                          autoPlay
                          playsInline
                          muted
                          className="w-full h-full object-cover"
                        />
                      ) : formData.avatar ? (
                        <img 
                          src={formData.avatar} 
                          alt="Preview" 
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <UserCircle className="h-10 w-10 md:h-12 md:w-12 text-slate-300" />
                      )}
                    </div>
                    {formData.avatar && !showCamera && (
                      <button
                        type="button"
                        onClick={removeAvatar}
                        className="w-7 h-7 md:w-8 md:h-8 bg-red-500 hover:bg-red-600 rounded-full flex items-center justify-center text-white transition-colors shrink-0"
                        data-testid="button-remove-avatar"
                      >
                        <X className="h-3.5 w-3.5 md:h-4 md:w-4" />
                      </button>
                    )}
                  </div>
                  
                  {/* Action Buttons */}
                  <div className="flex flex-row gap-2 md:ml-auto">
                    {showCamera ? (
                      <>
                        <Button
                          type="button"
                          onClick={capturePhoto}
                          className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full h-8 md:h-9 px-3 md:px-4 text-xs md:text-sm"
                          data-testid="button-capture-photo"
                        >
                          <Check className="h-3.5 w-3.5 md:h-4 md:w-4 mr-1 md:mr-1.5" />
                          Capturar
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={stopCamera}
                          className="rounded-full h-8 md:h-9 px-3 md:px-4 text-xs md:text-sm"
                          data-testid="button-cancel-camera"
                        >
                          <X className="h-3.5 w-3.5 md:h-4 md:w-4 mr-1 md:mr-1.5" />
                          Cancelar
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => fileInputRef.current?.click()}
                          className="rounded-full h-8 md:h-9 px-3 md:px-4 text-xs md:text-sm"
                          data-testid="button-upload-photo"
                        >
                          <Upload className="h-3.5 w-3.5 md:h-4 md:w-4 mr-1 md:mr-1.5" />
                          Enviar Foto
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={startCamera}
                          className="rounded-full h-8 md:h-9 px-3 md:px-4 text-xs md:text-sm"
                          data-testid="button-open-camera"
                        >
                          <Camera className="h-3.5 w-3.5 md:h-4 md:w-4 mr-1 md:mr-1.5" />
                          Tirar Foto
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <Label htmlFor="name" className="text-slate-700 text-sm font-medium mb-1.5 block">
                    Nome Completo *
                  </Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    placeholder={isMedico ? "Dr. João Silva" : "Maria Santos"}
                    className="h-11 rounded-full border-slate-200"
                    required
                    data-testid="input-member-name"
                  />
                </div>

                <div className="col-span-2">
                  <Label htmlFor="cpf" className="text-slate-700 text-sm font-medium mb-1.5 block">
                    CPF
                  </Label>
                  <Input
                    id="cpf"
                    value={formData.cpf}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, '');
                      let formatted = value;
                      if (value.length > 3) formatted = value.slice(0, 3) + '.' + value.slice(3);
                      if (value.length > 6) formatted = formatted.slice(0, 7) + '.' + value.slice(6);
                      if (value.length > 9) formatted = formatted.slice(0, 11) + '-' + value.slice(9, 11);
                      setFormData(prev => ({ ...prev, cpf: formatted }));
                    }}
                    placeholder="000.000.000-00"
                    maxLength={14}
                    className="h-11 rounded-full border-slate-200"
                    data-testid="input-member-cpf"
                  />
                </div>

                {isMedico && (
                  <>
                    <div className="col-span-2">
                      <Label className="text-slate-700 text-sm font-medium mb-1.5 block">
                        Especialidades *
                      </Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            role="combobox"
                            type="button"
                            className="w-full h-11 rounded-full border-slate-200 justify-between font-normal"
                            data-testid="select-specialties"
                          >
                            {formData.specialties.length === 0 
                              ? <span className="text-slate-400">Selecione as especialidades...</span>
                              : <span className="truncate">{formData.specialties.length} selecionada(s)</span>
                            }
                            <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-[300px] p-0" align="start">
                          <div className="max-h-[300px] overflow-y-auto p-2">
                            {SPECIALTIES.map(spec => (
                              <div
                                key={spec}
                                className="flex items-center gap-2 px-2 py-2 hover:bg-slate-50 rounded-lg cursor-pointer"
                                onClick={() => handleSpecialtyClick(spec)}
                                data-testid={`checkbox-specialty-${spec}`}
                              >
                                <Checkbox
                                  checked={formData.specialties.includes(spec)}
                                  className="data-[state=checked]:bg-[#4a9f91] data-[state=checked]:border-[#4a9f91]"
                                />
                                <span className="text-sm">{spec}</span>
                              </div>
                            ))}
                          </div>
                        </PopoverContent>
                      </Popover>
                      {formData.specialties.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {formData.specialties.map(spec => (
                            <span
                              key={spec}
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#4a9f91]/10 text-[#4a9f91] rounded-full text-xs font-medium cursor-pointer hover:bg-[#4a9f91]/20 transition-colors"
                              onClick={() => handleEditDuration(spec)}
                              data-testid={`tag-specialty-${spec}`}
                            >
                              {spec}
                              <span className="text-[#4a9f91]/70 ml-0.5">
                                ({formData.specialtyDurations[spec] || 30} min)
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setFormData(prev => ({
                                    ...prev,
                                    specialties: prev.specialties.filter(s => s !== spec),
                                    specialtyDurations: Object.fromEntries(
                                      Object.entries(prev.specialtyDurations).filter(([key]) => key !== spec)
                                    )
                                  }));
                                }}
                                className="hover:bg-[#4a9f91]/30 rounded-full p-0.5 ml-1"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <Label htmlFor="crm" className="text-slate-700 text-sm font-medium mb-1.5 block">
                        CRM/Registro
                      </Label>
                      <Input
                        id="crm"
                        value={formData.crm}
                        onChange={(e) => setFormData(prev => ({ ...prev, crm: formatCRM(e.target.value) }))}
                        placeholder="12345"
                        className="h-11 rounded-full border-slate-200"
                        data-testid="input-crm"
                      />
                    </div>

                    <div>
                      <Label htmlFor="crmUf" className="text-slate-700 text-sm font-medium mb-1.5 block">
                        UF
                      </Label>
                      <Input
                        id="crmUf"
                        value={formData.crmUf}
                        onChange={(e) => setFormData(prev => ({ ...prev, crmUf: e.target.value.toUpperCase().slice(0, 2) }))}
                        placeholder="SP"
                        maxLength={2}
                        className="h-11 rounded-full border-slate-200"
                        data-testid="input-crm-uf"
                      />
                    </div>
                  </>
                )}

                {isMedico && (
                  <div className="col-span-2">
                    <Label className="text-slate-700 text-sm font-medium mb-1.5 block">
                      Modelo de Prontuário
                    </Label>
                    <Select
                      value={formData.medicalRecordType}
                      onValueChange={(v) => setFormData(prev => ({ ...prev, medicalRecordType: v }))}
                    >
                      <SelectTrigger className="h-11 rounded-full border-slate-200" data-testid="select-medical-record-type">
                        <SelectValue placeholder="Selecione o modelo..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="geral">Prontuário Geral</SelectItem>
                        {planTier !== 'basic' && (
                          <SelectItem value="psicologia">Prontuário de Psicologia</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-slate-400 mt-1.5">
                      {formData.specialties?.includes('Psicologia') && formData.specialties?.length > 1
                        ? 'Padrão para consultas sem especialidade definida. Consultas de Psicologia usam automaticamente o prontuário psicológico.'
                        : formData.medicalRecordType === 'psicologia'
                          ? 'Campos específicos para atendimento psicológico'
                          : 'Prontuário médico padrão'}
                    </p>
                  </div>
                )}

                <div>
                  <Label htmlFor="email" className="text-slate-700 text-sm font-medium mb-1.5 block">
                    E-mail
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                    placeholder="email@exemplo.com"
                    className="h-11 rounded-full border-slate-200"
                    data-testid="input-email"
                  />
                </div>

                <div>
                  <Label htmlFor="phone" className="text-slate-700 text-sm font-medium mb-1.5 block">
                    Telefone
                  </Label>
                  <Input
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => setFormData(prev => ({ ...prev, phone: formatPhone(e.target.value) }))}
                    placeholder="(11) 99999-9999"
                    className="h-11 rounded-full border-slate-200"
                    data-testid="input-phone"
                  />
                </div>
              </div>

              {isMedico && (
                <div className="border-t border-slate-200 pt-5">
                  <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-[#4a9f91]" />
                    Configuração Financeira
                  </h3>
                  
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div>
                      <Label htmlFor="price" className="text-slate-700 text-sm font-medium mb-1.5 block">
                        Valor da Consulta (R$) *
                      </Label>
                      <div className="relative">
                        <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <Input
                          id="price"
                          type="number"
                          step="0.01"
                          min="0"
                          value={formData.consultationPrice}
                          onChange={(e) => setFormData(prev => ({ ...prev, consultationPrice: e.target.value }))}
                          className="h-11 rounded-full border-slate-200 pl-9"
                          required
                          data-testid="input-price"
                        />
                      </div>
                    </div>

                    <div>
                      <Label htmlFor="percentage" className="text-slate-700 text-sm font-medium mb-1.5 block">
                        Porcentagem Clínica (%) *
                      </Label>
                      <div className="relative">
                        <Percent className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <Input
                          id="percentage"
                          type="number"
                          step="0.5"
                          min="0"
                          max="100"
                          value={formData.clinicPercentage}
                          onChange={(e) => setFormData(prev => ({ ...prev, clinicPercentage: e.target.value }))}
                          className="h-11 rounded-full border-slate-200 pl-9"
                          required
                          data-testid="input-percentage"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="bg-gradient-to-r from-[#4a9f91]/10 to-[#4a9f91]/5 rounded-2xl p-4">
                    <div className="text-xs text-slate-500 mb-2">Simulação por consulta:</div>
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs text-slate-500">Médico</div>
                        <div className="text-xl font-bold text-slate-800">R$ {doctorRevenue.toFixed(2)}</div>
                      </div>
                      <div className="h-8 w-px bg-slate-200" />
                      <div className="text-right">
                        <div className="text-xs text-slate-500">Clínica</div>
                        <div className="text-xl font-bold text-[#4a9f91]">R$ {clinicRevenue.toFixed(2)}</div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="border-t border-slate-200 pt-5">
                <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[#4a9f91]" />
                  Disponibilidade
                </h3>

                <div className="space-y-3">
                  {formData.workScheduleBlocks.map((block, blockIndex) => {
                    const dayLabelsMap: Record<string, string> = { mon: 'Seg', tue: 'Ter', wed: 'Qua', thu: 'Qui', fri: 'Sex', sat: 'Sáb', sun: 'Dom' };
                    return (
                      <div key={blockIndex} className="bg-slate-50 rounded-2xl p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Bloco {blockIndex + 1}</span>
                          {formData.workScheduleBlocks.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setFormData(prev => ({
                                ...prev,
                                workScheduleBlocks: prev.workScheduleBlocks.filter((_, i) => i !== blockIndex)
                              }))}
                              className="text-slate-400 hover:text-red-500 transition-colors"
                              data-testid={`remove-block-${blockIndex}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {WORK_DAYS.map(day => (
                            <button
                              key={day.value}
                              type="button"
                              onClick={() => {
                                setFormData(prev => {
                                  const newBlocks = [...prev.workScheduleBlocks];
                                  const currentBlock = { ...newBlocks[blockIndex] };
                                  currentBlock.days = currentBlock.days.includes(day.value)
                                    ? currentBlock.days.filter(d => d !== day.value)
                                    : [...currentBlock.days, day.value];
                                  newBlocks[blockIndex] = currentBlock;
                                  return { ...prev, workScheduleBlocks: newBlocks };
                                });
                              }}
                              className={cn(
                                "px-3 py-1.5 rounded-full text-xs font-medium transition-all",
                                block.days.includes(day.value)
                                  ? "bg-[#4a9f91] text-white shadow-md"
                                  : "bg-white text-slate-500 hover:bg-slate-200 border border-slate-200"
                              )}
                              data-testid={`toggle-day-${blockIndex}-${day.value}`}
                            >
                              {day.label}
                            </button>
                          ))}
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <Label className="text-slate-600 text-xs mb-1 block">Início</Label>
                            <div className="relative">
                              <Input
                                type="text"
                                inputMode="numeric"
                                placeholder="08:00"
                                value={block.startTime}
                                onChange={(e) => {
                                  const val = e.target.value.replace(/[^\d:]/g, '');
                                  if (val.length <= 5) {
                                    const formatted = val.length === 2 && !val.includes(':') ? val + ':' : val;
                                    setFormData(prev => {
                                      const newBlocks = [...prev.workScheduleBlocks];
                                      newBlocks[blockIndex] = { ...newBlocks[blockIndex], startTime: formatted };
                                      return { ...prev, workScheduleBlocks: newBlocks };
                                    });
                                  }
                                }}
                                onBlur={() => {
                                  setFormData(prev => {
                                    const newBlocks = [...prev.workScheduleBlocks];
                                    const b = newBlocks[blockIndex];
                                    const parts = b.startTime.replace(/[^\d]/g, '');
                                    if (parts.length >= 3) {
                                      const h = Math.min(23, parseInt(parts.substring(0, 2)));
                                      const m = Math.min(59, parseInt(parts.substring(2, 4) || '0'));
                                      newBlocks[blockIndex] = { ...b, startTime: `${h.toString().padStart(2,'0')}:${m.toString().padStart(2,'0')}` };
                                    }
                                    return { ...prev, workScheduleBlocks: newBlocks };
                                  });
                                }}
                                className="h-9 rounded-full border-slate-200 text-sm pr-10"
                                data-testid={`input-block-start-${blockIndex}`}
                              />
                              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none">Hrs</span>
                            </div>
                          </div>
                          <div>
                            <Label className="text-slate-600 text-xs mb-1 block">Término</Label>
                            <div className="relative">
                              <Input
                                type="text"
                                inputMode="numeric"
                                placeholder="18:00"
                                value={block.endTime}
                                onChange={(e) => {
                                  const val = e.target.value.replace(/[^\d:]/g, '');
                                  if (val.length <= 5) {
                                    const formatted = val.length === 2 && !val.includes(':') ? val + ':' : val;
                                    setFormData(prev => {
                                      const newBlocks = [...prev.workScheduleBlocks];
                                      newBlocks[blockIndex] = { ...newBlocks[blockIndex], endTime: formatted };
                                      return { ...prev, workScheduleBlocks: newBlocks };
                                    });
                                  }
                                }}
                                onBlur={() => {
                                  setFormData(prev => {
                                    const newBlocks = [...prev.workScheduleBlocks];
                                    const b = newBlocks[blockIndex];
                                    const parts = b.endTime.replace(/[^\d]/g, '');
                                    if (parts.length >= 3) {
                                      const h = Math.min(23, parseInt(parts.substring(0, 2)));
                                      const m = Math.min(59, parseInt(parts.substring(2, 4) || '0'));
                                      newBlocks[blockIndex] = { ...b, endTime: `${h.toString().padStart(2,'0')}:${m.toString().padStart(2,'0')}` };
                                    }
                                    return { ...prev, workScheduleBlocks: newBlocks };
                                  });
                                }}
                                className="h-9 rounded-full border-slate-200 text-sm pr-10"
                                data-testid={`input-block-end-${blockIndex}`}
                              />
                              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none">Hrs</span>
                            </div>
                          </div>
                        </div>

                        <div className="text-[10px] text-slate-400">
                          {block.days.map(d => dayLabelsMap[d] || d).join(', ') || 'Nenhum dia'} • {block.startTime} - {block.endTime}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <Button 
                  type="button" 
                  variant="outline" 
                  className="mt-3 rounded-full h-10 w-full text-sm"
                  onClick={() => setFormData(prev => ({
                    ...prev,
                    workScheduleBlocks: [...prev.workScheduleBlocks, { days: [], startTime: '08:00', endTime: '18:00' }]
                  }))}
                  data-testid="button-add-schedule-block"
                >
                  + Adicionar Bloco de Horário
                </Button>

                {schedulePresets.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <Label className="text-slate-700 text-sm font-medium block">
                      Horários salvos
                    </Label>
                    <div className="space-y-2">
                      {schedulePresets.map((preset) => (
                        <div 
                          key={preset.id}
                          className="flex items-center justify-between bg-slate-50 rounded-xl p-3 hover:bg-slate-100 transition-colors cursor-pointer group"
                          onClick={() => handleApplyPreset(preset)}
                          data-testid={`preset-${preset.id}`}
                        >
                          <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4 text-[#4a9f91]" />
                            <span className="text-sm font-medium text-slate-700">{preset.name}</span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              deletePresetMutation.mutate(preset.id);
                            }}
                            className="text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <Label htmlFor="notes" className="text-slate-700 text-sm font-medium mb-1.5 block">
                  Observações
                </Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                  placeholder="Notas internas sobre o profissional..."
                  className="rounded-2xl border-slate-200 min-h-[80px] resize-none"
                  data-testid="input-notes"
                />
              </div>

              <div className="border-t border-slate-200 pt-5">
                <h3 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                  <UserCircle className="h-4 w-4 text-[#4a9f91]" />
                  Acesso ao Sistema
                </h3>

                <div className="flex items-center justify-between bg-slate-50 rounded-2xl p-4 mb-4">
                  <div>
                    <div className="font-medium text-slate-900">Permitir acesso ao sistema</div>
                    <div className="text-xs text-slate-500">O profissional poderá fazer login no sistema</div>
                  </div>
                  <Switch
                    checked={formData.hasLogin}
                    onCheckedChange={(checked) => setFormData(prev => ({ ...prev, hasLogin: checked }))}
                    data-testid="switch-has-login"
                  />
                </div>

                {formData.hasLogin && (
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="username" className="text-slate-700 text-sm font-medium mb-1.5 block">
                        Nome de Usuário *
                      </Label>
                      <Input
                        id="username"
                        value={formData.username}
                        onChange={(e) => setFormData(prev => ({ ...prev, username: e.target.value }))}
                        placeholder="usuario.medico"
                        className="h-11 rounded-full border-slate-200"
                        required={formData.hasLogin}
                        data-testid="input-username"
                      />
                    </div>

                    <div>
                      <Label htmlFor="password" className="text-slate-700 text-sm font-medium mb-1.5 block">
                        Senha {!member ? '*' : ''}
                      </Label>
                      <Input
                        id="password"
                        type="password"
                        value={formData.password}
                        onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
                        placeholder={member ? "Deixe em branco para manter a senha atual" : "Digite a senha"}
                        className="h-11 rounded-full border-slate-200"
                        required={formData.hasLogin && !member}
                        data-testid="input-password"
                      />
                    </div>

                    <div>
                      <Label htmlFor="confirmPassword" className="text-slate-700 text-sm font-medium mb-1.5 block">
                        Confirmar Senha {!member ? '*' : ''}
                      </Label>
                      <Input
                        id="confirmPassword"
                        type="password"
                        value={formData.confirmPassword}
                        onChange={(e) => setFormData(prev => ({ ...prev, confirmPassword: e.target.value }))}
                        placeholder="Confirme a senha"
                        className="h-11 rounded-full border-slate-200"
                        required={formData.hasLogin && !member}
                        data-testid="input-confirm-password"
                      />
                      {formData.password && formData.confirmPassword && formData.password !== formData.confirmPassword && (
                        <p className="text-red-500 text-xs mt-1">As senhas não coincidem</p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between bg-slate-50 rounded-2xl p-4">
                <div>
                  <div className="font-medium text-slate-900">Profissional ativo</div>
                  <div className="text-xs text-slate-500">Desative para ocultar na agenda</div>
                </div>
                <Switch
                  checked={formData.isActive}
                  onCheckedChange={(checked) => setFormData(prev => ({ ...prev, isActive: checked }))}
                  data-testid="switch-active"
                />
              </div>

              {isMedico && moduleTelemedicine && (
                <div className="bg-slate-50 rounded-2xl p-4 space-y-3">
                  <div className="font-medium text-slate-900">Tipo de Atendimento</div>
                  <div className="text-xs text-slate-500 mb-2">Selecione as modalidades de atendimento</div>
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center gap-3">
                      <Checkbox
                        id="attends-in-person"
                        checked={formData.attendsInPerson}
                        onCheckedChange={(checked) => {
                          if (!checked && !formData.attendsTelemedicine) {
                            return;
                          }
                          setFormData(prev => ({ ...prev, attendsInPerson: !!checked }));
                        }}
                        data-testid="checkbox-attends-in-person"
                      />
                      <label htmlFor="attends-in-person" className="text-sm text-slate-700 cursor-pointer">
                        Presencial
                      </label>
                    </div>
                    <div className="flex items-center gap-3">
                      <Checkbox
                        id="attends-telemedicine"
                        checked={formData.attendsTelemedicine}
                        onCheckedChange={(checked) => {
                          if (!checked && !formData.attendsInPerson) {
                            return;
                          }
                          setFormData(prev => ({ ...prev, attendsTelemedicine: !!checked }));
                        }}
                        data-testid="checkbox-attends-telemedicine"
                      />
                      <label htmlFor="attends-telemedicine" className="text-sm text-slate-700 cursor-pointer">
                        Telemedicina
                      </label>
                    </div>
                  </div>
                  {!formData.attendsInPerson && !formData.attendsTelemedicine && (
                    <p className="text-xs text-red-500 mt-2">Selecione pelo menos uma modalidade</p>
                  )}
                </div>
              )}

              {isMedico && conveniosList.length > 0 && (
                <div className="bg-slate-50 rounded-2xl p-4 space-y-3">
                  <div className="font-medium text-slate-900">Convênios Aceitos</div>
                  <div className="text-xs text-slate-500 mb-2">Selecione os convênios aceitos por este profissional</div>
                  <div className="flex flex-col gap-3">
                    {conveniosList.filter(c => c.isActive).map(convenio => {
                      const isChecked = formData.acceptedConvenios.includes(convenio.id);
                      const schedule = formData.convenioSchedules[convenio.id];
                      const dayLabelsMap: Record<string, string> = { mon: 'Seg', tue: 'Ter', wed: 'Qua', thu: 'Qui', fri: 'Sex', sat: 'Sáb', sun: 'Dom' };
                      return (
                        <div key={convenio.id}>
                          <div className="flex items-center gap-3">
                            <Checkbox
                              id={`convenio-${convenio.id}`}
                              checked={isChecked}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  setFormData(prev => ({
                                    ...prev,
                                    acceptedConvenios: [...prev.acceptedConvenios, convenio.id]
                                  }));
                                  setEditingConvenioId(convenio.id);
                                  setEditingSchedule(formData.convenioSchedules[convenio.id] || { type: 'clinic' });
                                  setConvenioScheduleIsNew(true);
                                  setConvenioScheduleModalOpen(true);
                                } else {
                                  setFormData(prev => {
                                    const newSchedules = { ...prev.convenioSchedules };
                                    delete newSchedules[convenio.id];
                                    return {
                                      ...prev,
                                      acceptedConvenios: prev.acceptedConvenios.filter(id => id !== convenio.id),
                                      convenioSchedules: newSchedules
                                    };
                                  });
                                }
                              }}
                              data-testid={`checkbox-convenio-${convenio.id}`}
                            />
                            <label htmlFor={`convenio-${convenio.id}`} className="text-sm text-slate-700 cursor-pointer flex-1">
                              {convenio.name}
                            </label>
                            {isChecked && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingConvenioId(convenio.id);
                                  setEditingSchedule(formData.convenioSchedules[convenio.id] || { type: 'clinic' });
                                  setConvenioScheduleIsNew(false);
                                  setConvenioScheduleModalOpen(true);
                                }}
                                className="text-slate-400 hover:text-[#4a9f91] transition-colors"
                                data-testid={`button-edit-schedule-${convenio.id}`}
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                          {isChecked && schedule && (
                            <div className="ml-9 mt-1 text-xs text-slate-500">
                              {schedule.type === 'clinic' ? (
                                <span>Horário da clínica</span>
                              ) : (
                                <div className="space-y-0.5">
                                  {(schedule.blocks || []).map((block, bi) => (
                                    <div key={bi}>
                                      {block.days?.map(d => dayLabelsMap[d] || d).join(', ')}: {block.startTime} - {block.endTime}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <Dialog open={convenioScheduleModalOpen} onOpenChange={(open) => {
                if (!open && convenioScheduleIsNew && editingConvenioId) {
                  setFormData(prev => ({
                    ...prev,
                    acceptedConvenios: prev.acceptedConvenios.filter(id => id !== editingConvenioId)
                  }));
                }
                setConvenioScheduleModalOpen(open);
              }}>
                <DialogContent className="sm:max-w-[440px] rounded-3xl [&>button]:hidden">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-[#4a9f91]">
                      <Clock className="h-5 w-5" />
                      Horários - {conveniosList.find(c => c.id === editingConvenioId)?.name || ''}
                    </DialogTitle>
                  </DialogHeader>
                  <div className="py-4 space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setEditingSchedule({ type: 'clinic' })}
                        className={cn(
                          "p-4 rounded-2xl border-2 text-left transition-all",
                          editingSchedule.type === 'clinic'
                            ? "border-[#4a9f91] bg-[#4a9f91]/5"
                            : "border-slate-200 hover:border-slate-300"
                        )}
                        data-testid="button-schedule-clinic"
                      >
                        <div className="font-medium text-sm text-slate-900 mb-1">Horário da Clínica</div>
                        <div className="text-xs text-slate-500">Atende nos mesmos horários configurados para a clínica</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingSchedule(prev => ({
                          type: 'custom',
                          blocks: prev.blocks?.length ? prev.blocks : [{
                            days: formData.workDays,
                            startTime: formData.workHoursStart,
                            endTime: formData.workHoursEnd,
                          }]
                        }))}
                        className={cn(
                          "p-4 rounded-2xl border-2 text-left transition-all",
                          editingSchedule.type === 'custom'
                            ? "border-[#4a9f91] bg-[#4a9f91]/5"
                            : "border-slate-200 hover:border-slate-300"
                        )}
                        data-testid="button-schedule-custom"
                      >
                        <div className="font-medium text-sm text-slate-900 mb-1">Horário Personalizado</div>
                        <div className="text-xs text-slate-500">Configurar dias e horários específicos</div>
                      </button>
                    </div>

                    {editingSchedule.type === 'custom' && (
                      <div className="space-y-3 pt-2 max-h-[60vh] overflow-y-auto">
                        {(editingSchedule.blocks || []).map((block, blockIndex) => (
                          <div key={blockIndex} className="bg-slate-50 rounded-xl p-3 space-y-3 relative" data-testid={`schedule-block-${blockIndex}`}>
                            {(editingSchedule.blocks || []).length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSchedule(prev => ({
                                    ...prev,
                                    blocks: (prev.blocks || []).filter((_, i) => i !== blockIndex)
                                  }));
                                }}
                                className="absolute top-2 right-2 p-1 rounded-full text-red-500 hover:bg-red-50 transition-colors"
                                data-testid={`button-delete-block-${blockIndex}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <div>
                              <Label className="text-slate-700 text-sm font-medium mb-2 block">Dias de atendimento</Label>
                              <div className="flex flex-wrap gap-2">
                                {WORK_DAYS.map(day => (
                                  <button
                                    key={day.value}
                                    type="button"
                                    onClick={() => {
                                      setEditingSchedule(prev => {
                                        const newBlocks = [...(prev.blocks || [])];
                                        const currentDays = newBlocks[blockIndex].days || [];
                                        newBlocks[blockIndex] = {
                                          ...newBlocks[blockIndex],
                                          days: currentDays.includes(day.value)
                                            ? currentDays.filter(d => d !== day.value)
                                            : [...currentDays, day.value]
                                        };
                                        return { ...prev, blocks: newBlocks };
                                      });
                                    }}
                                    className={cn(
                                      "px-3 py-1.5 rounded-full text-xs font-medium transition-all",
                                      (block.days || []).includes(day.value)
                                        ? "bg-[#4a9f91] text-white shadow-md"
                                        : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                                    )}
                                    data-testid={`toggle-schedule-day-${blockIndex}-${day.value}`}
                                  >
                                    {day.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <Label className="text-slate-700 text-sm font-medium mb-1.5 block">Horário início</Label>
                                <Input
                                  type="text"
                                  inputMode="numeric"
                                  placeholder="08:00"
                                  value={block.startTime || ''}
                                  onChange={(e) => {
                                    const formatted = formatTimeInput(e.target.value);
                                    setEditingSchedule(prev => {
                                      const newBlocks = [...(prev.blocks || [])];
                                      newBlocks[blockIndex] = { ...newBlocks[blockIndex], startTime: formatted };
                                      return { ...prev, blocks: newBlocks };
                                    });
                                  }}
                                  onBlur={() => {
                                    const val = block.startTime || '';
                                    const digits = val.replace(/\D/g, '');
                                    if (digits.length < 4) {
                                      const padded = digits.padEnd(4, '0');
                                      let h = parseInt(padded.slice(0, 2), 10);
                                      let m = parseInt(padded.slice(2, 4), 10);
                                      if (h > 23) h = 23;
                                      if (m > 59) m = 59;
                                      setEditingSchedule(prev => {
                                        const newBlocks = [...(prev.blocks || [])];
                                        newBlocks[blockIndex] = { ...newBlocks[blockIndex], startTime: `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}` };
                                        return { ...prev, blocks: newBlocks };
                                      });
                                    }
                                  }}
                                  className="h-11 rounded-full border-slate-200"
                                  data-testid={`input-schedule-start-${blockIndex}`}
                                />
                              </div>
                              <div>
                                <Label className="text-slate-700 text-sm font-medium mb-1.5 block">Horário término</Label>
                                <Input
                                  type="text"
                                  inputMode="numeric"
                                  placeholder="18:00"
                                  value={block.endTime || ''}
                                  onChange={(e) => {
                                    const formatted = formatTimeInput(e.target.value);
                                    setEditingSchedule(prev => {
                                      const newBlocks = [...(prev.blocks || [])];
                                      newBlocks[blockIndex] = { ...newBlocks[blockIndex], endTime: formatted };
                                      return { ...prev, blocks: newBlocks };
                                    });
                                  }}
                                  onBlur={() => {
                                    const val = block.endTime || '';
                                    const digits = val.replace(/\D/g, '');
                                    if (digits.length < 4) {
                                      const padded = digits.padEnd(4, '0');
                                      let h = parseInt(padded.slice(0, 2), 10);
                                      let m = parseInt(padded.slice(2, 4), 10);
                                      if (h > 23) h = 23;
                                      if (m > 59) m = 59;
                                      setEditingSchedule(prev => {
                                        const newBlocks = [...(prev.blocks || [])];
                                        newBlocks[blockIndex] = { ...newBlocks[blockIndex], endTime: `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}` };
                                        return { ...prev, blocks: newBlocks };
                                      });
                                    }
                                  }}
                                  className="h-11 rounded-full border-slate-200"
                                  data-testid={`input-schedule-end-${blockIndex}`}
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                        <Button
                          type="button"
                          variant="outline"
                          className="rounded-full w-full text-[#4a9f91] border-[#4a9f91]/30 hover:bg-[#4a9f91]/5"
                          onClick={() => {
                            setEditingSchedule(prev => ({
                              ...prev,
                              blocks: [...(prev.blocks || []), { days: [], startTime: '', endTime: '' }]
                            }));
                          }}
                          data-testid="button-add-schedule-block"
                        >
                          <Plus className="h-4 w-4 mr-1" />
                          Adicionar horário
                        </Button>
                      </div>
                    )}
                  </div>
                  <DialogFooter className="flex gap-3 md:flex-row">
                    <Button
                      type="button"
                      variant="outline"
                      className="rounded-full flex-1"
                      onClick={() => {
                        if (convenioScheduleIsNew && editingConvenioId) {
                          setFormData(prev => ({
                            ...prev,
                            acceptedConvenios: prev.acceptedConvenios.filter(id => id !== editingConvenioId)
                          }));
                        }
                        setConvenioScheduleModalOpen(false);
                      }}
                      data-testid="button-cancel-schedule"
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="button"
                      className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full flex-1"
                      onClick={() => {
                        if (editingConvenioId) {
                          setFormData(prev => ({
                            ...prev,
                            convenioSchedules: {
                              ...prev.convenioSchedules,
                              [editingConvenioId]: editingSchedule
                            }
                          }));
                        }
                        setConvenioScheduleModalOpen(false);
                      }}
                      data-testid="button-save-schedule-convenio"
                    >
                      Salvar
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </div>

          <div className="p-4 border-t border-slate-200 shrink-0 grid grid-cols-2 gap-3">
            <DialogClose asChild>
              <Button type="button" variant="outline" className="rounded-full w-full">
                Cancelar
              </Button>
            </DialogClose>
            <Button 
              type="button" 
              onClick={(e) => {
                e.preventDefault();
                const data: Partial<InsertTeamMember> = {
                  name: formData.name,
                  email: formData.email || null,
                  phone: formData.phone || null,
                  cpf: formData.cpf || null,
                  role: selectedProfessionalType,
                  specialties: isMedico ? formData.specialties : [],
                  specialtyDurations: isMedico ? JSON.stringify(formData.specialtyDurations) : '{}',
                  crm: isMedico ? (formData.crm || null) : null,
                  crmUf: isMedico ? (formData.crmUf || null) : null,
                  consultationPrice: isMedico ? formData.consultationPrice : '0',
                  clinicPercentage: isMedico ? formData.clinicPercentage : '0',
                  color: formData.color,
                  isActive: formData.isActive,
                  attendsInPerson: isMedico ? formData.attendsInPerson : true,
                  attendsTelemedicine: isMedico ? formData.attendsTelemedicine : false,
                  acceptedConvenios: isMedico ? formData.acceptedConvenios : [],
                  convenioSchedules: isMedico ? JSON.stringify(formData.convenioSchedules) : null,
                  workDays: formData.workScheduleBlocks.flatMap(b => b.days).filter((v, i, a) => a.indexOf(v) === i),
                  workHoursStart: formData.workScheduleBlocks[0]?.startTime || formData.workHoursStart,
                  workHoursEnd: formData.workScheduleBlocks[0]?.endTime || formData.workHoursEnd,
                  workScheduleBlocks: JSON.stringify(formData.workScheduleBlocks),
                  notes: formData.notes || null,
                  medicalRecordType: isMedico ? formData.medicalRecordType : 'geral',
                  avatar: formData.avatar || null,
                  hasLogin: formData.hasLogin,
                  username: formData.hasLogin ? formData.username || null : null,
                  password: formData.hasLogin && formData.password ? formData.password : undefined,
                };
                onSave(data);
              }}
              className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full w-full"
              disabled={
                isPending || 
                !formData.name || 
                (isMedico && formData.specialties.length === 0) ||
                (formData.hasLogin && !formData.username) ||
                (formData.hasLogin && !member && !formData.password) ||
                (formData.hasLogin && !!formData.password && formData.password !== formData.confirmPassword)
              }
              data-testid="button-save-member"
            >
              {isPending ? 'Salvando...' : (member ? 'Salvar Alterações' : 'Cadastrar')}
            </Button>
          </div>
        </form>

        <Dialog open={durationModalOpen} onOpenChange={setDurationModalOpen}>
          <DialogContent className="sm:max-w-[400px] rounded-3xl [&>button]:hidden">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-[#4a9f91]">
                <Clock className="h-5 w-5" />
                Tempo de Atendimento
              </DialogTitle>
            </DialogHeader>
            <div className="py-4 space-y-4">
              <p className="text-slate-600 text-sm">
                Defina o tempo esperado de atendimento para <strong>{selectedSpecialtyForDuration}</strong>:
              </p>
              <div className="flex items-center justify-center gap-4">
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 w-10 rounded-full p-0"
                  onClick={() => setTempDuration(prev => Math.max(5, prev - 5))}
                >
                  -
                </Button>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    value={tempDuration}
                    onChange={(e) => setTempDuration(Math.max(5, Math.min(240, parseInt(e.target.value) || 5)))}
                    className="w-20 h-12 text-center text-2xl font-bold rounded-full border-slate-200"
                    min="5"
                    max="240"
                    data-testid="input-specialty-duration"
                  />
                  <span className="text-slate-500 font-medium">min</span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 w-10 rounded-full p-0"
                  onClick={() => setTempDuration(prev => Math.min(240, prev + 5))}
                >
                  +
                </Button>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {[15, 20, 30, 45, 60, 90].map(time => (
                  <Button
                    key={time}
                    type="button"
                    variant={tempDuration === time ? "default" : "outline"}
                    className={cn(
                      "rounded-full px-4 h-9",
                      tempDuration === time && "bg-[#4a9f91] hover:bg-[#5cc4b3]"
                    )}
                    onClick={() => setTempDuration(time)}
                  >
                    {time} min
                  </Button>
                ))}
              </div>
            </div>
            <DialogFooter className="grid grid-cols-2 gap-3">
              <Button 
                type="button"
                variant="outline" 
                className="rounded-full w-full"
                onClick={() => {
                  setDurationModalOpen(false);
                  setSelectedSpecialtyForDuration("");
                }}
              >
                Cancelar
              </Button>
              <Button 
                type="button"
                onClick={formData.specialties.includes(selectedSpecialtyForDuration) ? handleUpdateDuration : handleSaveDuration}
                className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full w-full"
                data-testid="button-save-duration"
              >
                Salvar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}

interface ConflictingAppointment {
  id: string;
  patientName: string;
  date: string;
  time: string;
  specialty?: string;
  patientPhone?: string;
  doctor?: string;
  notes?: string;
}

function DoctorPauseDialog({
  open,
  onOpenChange,
  member
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  member?: TeamMember;
}) {
  const [showForm, setShowForm] = useState(false);
  const [pauseDates, setPauseDates] = useState<Date[]>([]);
  const [startTime, setStartTime] = useState("12:00");
  const [endTime, setEndTime] = useState("13:00");
  const [reason, setReason] = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [conflictModalOpen, setConflictModalOpen] = useState(false);
  const [conflictingAppointments, setConflictingAppointments] = useState<ConflictingAppointment[]>([]);
  const [pendingBreaks, setPendingBreaks] = useState<Array<{
    doctorId: string;
    doctorName: string;
    date: string;
    startTime: string;
    endTime: string;
    reason: string | null;
  }>>([]);
  const [checkingConflicts, setCheckingConflicts] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingBreak, setDeletingBreak] = useState<DoctorBreak | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: breaks = [], isLoading } = useQuery<DoctorBreak[]>({
    queryKey: ['/api/doctor-breaks', member?.id],
    queryFn: async () => {
      if (!member) return [];
      const res = await fetch(`/api/doctor-breaks?doctorId=${member.id}`);
      if (!res.ok) throw new Error('Failed to fetch breaks');
      return res.json();
    },
    enabled: !!member && open
  });

  const createMutation = useMutation({
    mutationFn: async (data: InsertDoctorBreak) => {
      const res = await fetch('/api/doctor-breaks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (!res.ok) throw new Error('Failed to create break');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ predicate: (query) => {
        const key = query.queryKey[0];
        return typeof key === 'string' && key.startsWith('/api/doctor-breaks');
      }});
    },
    onError: () => {
      toast({ title: "Erro ao criar pausa", variant: "destructive" });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/doctor-breaks/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete break');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ predicate: (query) => {
        const key = query.queryKey[0];
        return typeof key === 'string' && key.startsWith('/api/doctor-breaks');
      }});
      setDeleteConfirmOpen(false);
      setDeletingBreak(null);
    },
    onError: () => {
      toast({ title: "Erro ao remover pausa", variant: "destructive" });
    }
  });

  const resetForm = () => {
    setShowForm(false);
    setPauseDates([]);
    setStartTime("12:00");
    setEndTime("13:00");
    setReason("");
    setConflictingAppointments([]);
    setPendingBreaks([]);
  };

  const handleCreate = async () => {
    if (!member || pauseDates.length === 0) return;
    
    setCheckingConflicts(true);
    
    const newBreaks = pauseDates.map(date => ({
      doctorId: member.id,
      doctorName: member.name,
      date: format(date, 'yyyy-MM-dd'),
      startTime,
      endTime,
      reason: reason || null,
    }));

    try {
      const conflictChecks = await Promise.all(
        newBreaks.map(async (brk) => {
          const res = await fetch(`/api/appointments?date=${brk.date}`);
          if (!res.ok) return [];
          const dayAppointments: ConflictingAppointment[] = await res.json();
          
          const breakStart = parseInt(brk.startTime.replace(':', ''));
          const breakEnd = parseInt(brk.endTime.replace(':', ''));
          
          return dayAppointments.filter(apt => {
            if (apt.doctor !== member.name) return false;
            const aptTime = parseInt(apt.time.replace(':', ''));
            return aptTime >= breakStart && aptTime < breakEnd;
          });
        })
      );
      
      const allConflicts = conflictChecks.flat();
      
      if (allConflicts.length > 0) {
        setConflictingAppointments(allConflicts);
        setPendingBreaks(newBreaks);
        setConflictModalOpen(true);
      } else {
        for (const brk of newBreaks) {
          await createMutation.mutateAsync({
            ...brk,
            clinicId: "",
            isActive: true
          });
        }
        toast({ title: "Pausa(s) criada(s) com sucesso!" });
        resetForm();
      }
    } catch (error) {
      console.error('Erro ao verificar conflitos:', error);
      for (const brk of newBreaks) {
        await createMutation.mutateAsync({
          ...brk,
          clinicId: "",
          isActive: true
        });
      }
      toast({ title: "Pausa(s) criada(s) com sucesso!" });
      resetForm();
    } finally {
      setCheckingConflicts(false);
    }
  };

  const handleCancelConflictingAppointment = async (appointmentId: string) => {
    try {
      const apt = conflictingAppointments.find(a => a.id === appointmentId);
      const breakInfo = `[Cancelado devido a pausa do ${member?.name || 'médico'} em ${format(new Date(), 'dd/MM/yyyy HH:mm', { locale: ptBR })}]`;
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
      
      setConflictingAppointments(prev => prev.filter(a => a.id !== appointmentId));
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
      toast({ title: "Consulta cancelada" });
    } catch (error) {
      toast({ title: "Erro ao cancelar consulta", variant: "destructive" });
    }
  };

  const handleMoveToWaitlist = async (appointment: ConflictingAppointment) => {
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientName: appointment.patientName,
          contactPhone: appointment.patientPhone || '(00) 00000-0000',
          doctorId: member?.id,
          doctorName: member?.name,
          specialty: appointment.specialty,
          acceptAnyDoctor: false,
          notes: `Movido da consulta ${format(parse(appointment.date, 'yyyy-MM-dd', new Date()), 'dd/MM/yyyy', { locale: ptBR })} às ${appointment.time} devido a pausa do médico`,
        }),
      });
      if (!res.ok) throw new Error("Failed to add to waitlist");
      
      await fetch(`/api/appointments/${appointment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          status: 'cancelled',
          notes: `[Movido para lista de espera devido a pausa do médico em ${format(new Date(), 'dd/MM/yyyy HH:mm', { locale: ptBR })}]`
        }),
      });
      
      setConflictingAppointments(prev => prev.filter(a => a.id !== appointment.id));
      queryClient.invalidateQueries({ queryKey: ["/api/appointments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/waitlist"] });
      toast({ title: "Paciente movido para lista de espera" });
    } catch (error) {
      toast({ title: "Erro ao mover para lista de espera", variant: "destructive" });
    }
  };

  const handleConfirmConflictResolution = async () => {
    if (conflictingAppointments.length > 0) {
      toast({ title: "Resolva todos os conflitos antes de continuar", variant: "destructive" });
      return;
    }
    
    for (const brk of pendingBreaks) {
      await createMutation.mutateAsync({
        ...brk,
        clinicId: "",
        isActive: true
      });
    }
    toast({ title: "Pausa(s) criada(s) com sucesso!" });
    setConflictModalOpen(false);
    resetForm();
  };

  const handleCancelConflictResolution = () => {
    setConflictModalOpen(false);
    setConflictingAppointments([]);
    setPendingBreaks([]);
  };

  const formatTimeInput = (value: string) => {
    const digits = value.replace(/\D/g, '');
    if (digits.length <= 2) return digits;
    return `${digits.slice(0, 2)}:${digits.slice(2, 4)}`;
  };

  React.useEffect(() => {
    if (!open) resetForm();
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] rounded-3xl [&>button]:hidden max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Coffee className="h-5 w-5 text-amber-500" />
            Pausas Programadas
          </DialogTitle>
        </DialogHeader>
        
        <div className="flex-1 min-h-0 overflow-y-auto py-4">
          <div className="flex items-center gap-3 mb-4 pb-4 border-b">
            <div 
              className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold overflow-hidden"
              style={{ backgroundColor: member?.color || '#4a9f91' }}
            >
              {member?.avatar ? (
                <img src={member.avatar} alt={member?.name} className="w-full h-full object-cover" />
              ) : (
                member?.name?.split(' ').slice(0, 2).map(n => n[0]).join('')
              )}
            </div>
            <div className="flex-1">
              <div className="font-semibold text-slate-900">{member?.name}</div>
              <div className="text-xs text-slate-500">{member?.specialties?.join(', ')}</div>
            </div>
            {!showForm && (
              <Button
                onClick={() => setShowForm(true)}
                size="sm"
                className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
                data-testid="button-add-pause"
              >
                <Plus className="h-4 w-4 mr-1" />
                Nova Pausa
              </Button>
            )}
          </div>

          {showForm && (
            <div className="bg-slate-50 rounded-xl p-4 mb-4 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-medium text-slate-900">Nova Pausa</h4>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={resetForm}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="space-y-3">
                <div>
                  <Label className="text-xs text-slate-500 mb-1.5 block">Datas (selecione uma ou mais)</Label>
                  <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full justify-start text-left font-normal rounded-full h-10"
                        data-testid="button-select-date"
                      >
                        <Calendar className="mr-2 h-4 w-4" />
                        {pauseDates.length > 0 
                          ? `${pauseDates.length} data${pauseDates.length > 1 ? 's' : ''} selecionada${pauseDates.length > 1 ? 's' : ''}`
                          : 'Selecionar datas'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <CalendarComponent
                        mode="multiple"
                        selected={pauseDates}
                        onSelect={(dates) => setPauseDates(dates || [])}
                        locale={ptBR}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-slate-500 mb-1.5 block">Início</Label>
                    <Input
                      type="text"
                      value={startTime}
                      onChange={(e) => setStartTime(formatTimeInput(e.target.value))}
                      placeholder="12:00"
                      className="rounded-full h-10"
                      maxLength={5}
                      data-testid="input-start-time"
                    />
                  </div>
                  <div>
                    <Label className="text-xs text-slate-500 mb-1.5 block">Fim</Label>
                    <Input
                      type="text"
                      value={endTime}
                      onChange={(e) => setEndTime(formatTimeInput(e.target.value))}
                      placeholder="13:00"
                      className="rounded-full h-10"
                      maxLength={5}
                      data-testid="input-end-time"
                    />
                  </div>
                </div>

                <div>
                  <Label className="text-xs text-slate-500 mb-1.5 block">Motivo (opcional)</Label>
                  <Input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Ex: Almoço, Reunião, Férias..."
                    className="rounded-full h-10"
                    data-testid="input-reason"
                  />
                </div>

                <Button
                  onClick={handleCreate}
                  disabled={createMutation.isPending || checkingConflicts || pauseDates.length === 0}
                  className="w-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
                  data-testid="button-save-pause"
                >
                  {checkingConflicts ? 'Verificando conflitos...' : createMutation.isPending ? 'Salvando...' : `Salvar Pausa${pauseDates.length > 1 ? 's' : ''}`}
                </Button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <h4 className="text-sm font-medium text-slate-700 mb-3">Pausas agendadas</h4>
            {isLoading ? (
              <div className="text-center py-4 text-slate-400 text-sm">Carregando...</div>
            ) : breaks.length === 0 ? (
              <div className="text-center py-8 text-slate-400">
                <Coffee className="h-10 w-10 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Nenhuma pausa programada</p>
              </div>
            ) : (
              breaks.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-xl"
                  data-testid={`pause-item-${b.id}`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center">
                      <Coffee className="h-5 w-5 text-amber-500" />
                    </div>
                    <div>
                      <div className="font-medium text-slate-900 text-sm">
                        {format(parse(b.date, 'yyyy-MM-dd', new Date()), 'dd/MM/yyyy', { locale: ptBR })}
                      </div>
                      <div className="text-xs text-slate-500">
                        {b.startTime} - {b.endTime}
                        {b.reason && <span className="ml-2 text-slate-400">• {b.reason}</span>}
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50"
                    onClick={() => { setDeletingBreak(b); setDeleteConfirmOpen(true); }}
                    disabled={deleteMutation.isPending}
                    data-testid={`button-delete-pause-${b.id}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </div>

        <DialogFooter className="flex gap-3 md:flex-row shrink-0 border-t pt-4">
          <DialogClose asChild>
            <Button variant="outline" className="flex-1 rounded-full">Fechar</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>

      <Dialog open={conflictModalOpen} onOpenChange={setConflictModalOpen}>
        <DialogContent className="sm:max-w-[550px] max-h-[85vh] flex flex-col rounded-3xl [&>button]:hidden">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />
              Consultas Conflitantes
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto space-y-3 py-4">
            <p className="text-sm text-slate-600 mb-4">
              As seguintes consultas conflitam com a pausa programada. Resolva cada uma antes de continuar.
            </p>
            {conflictingAppointments.map((apt) => (
              <div key={apt.id} className="p-4 bg-slate-50 rounded-xl space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-medium text-slate-800">{apt.patientName}</div>
                    <div className="text-sm text-slate-600">
                      {format(parse(apt.date, 'yyyy-MM-dd', new Date()), 'dd/MM/yyyy', { locale: ptBR })} às {apt.time}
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
                <CheckCircle className="h-12 w-12 mx-auto mb-2" />
                <p className="font-medium">Todos os conflitos resolvidos!</p>
                <p className="text-sm text-slate-500">Clique em confirmar para adicionar a pausa.</p>
              </div>
            )}
          </div>
          <DialogFooter className="flex gap-3 md:flex-row shrink-0 border-t pt-4">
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

      <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DialogContent className="sm:max-w-[400px] rounded-3xl [&>button]:hidden">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />
              Excluir Pausa
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-slate-600">
              Tem certeza que deseja excluir esta pausa programada?
            </p>
            {deletingBreak && (
              <div className="mt-3 p-3 bg-slate-50 rounded-xl text-sm">
                <div className="font-medium text-slate-800">
                  {format(parse(deletingBreak.date, 'yyyy-MM-dd', new Date()), 'dd/MM/yyyy', { locale: ptBR })}
                </div>
                <div className="text-slate-500">
                  {deletingBreak.startTime} - {deletingBreak.endTime}
                  {deletingBreak.reason && <span className="ml-2">• {deletingBreak.reason}</span>}
                </div>
              </div>
            )}
          </div>
          <DialogFooter className="flex gap-3 md:flex-row">
            <Button
              variant="outline"
              onClick={() => { setDeleteConfirmOpen(false); setDeletingBreak(null); }}
              className="flex-1 rounded-full"
            >
              Cancelar
            </Button>
            <Button
              onClick={() => deletingBreak && deleteMutation.mutate(deletingBreak.id)}
              className="flex-1 bg-red-600 hover:bg-red-700 text-white rounded-full"
              disabled={deleteMutation.isPending}
              data-testid="button-confirm-delete-pause"
            >
              {deleteMutation.isPending ? 'Excluindo...' : 'Excluir'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}

function DeleteConfirmDialog({
  open,
  onOpenChange,
  onConfirm,
  memberName,
  isPending
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  memberName: string;
  isPending: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px] rounded-3xl [&>button]:hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-red-600">
            <AlertTriangle className="h-5 w-5" />
            Confirmar Exclusão
          </DialogTitle>
        </DialogHeader>
        <div className="py-4">
          <p className="text-slate-600">
            Tem certeza que deseja excluir <strong>{memberName}</strong>? 
            Esta ação não pode ser desfeita.
          </p>
        </div>
        <DialogFooter className="grid grid-cols-2 gap-3">
          <DialogClose asChild>
            <Button variant="outline" className="rounded-full w-full">Cancelar</Button>
          </DialogClose>
          <Button 
            onClick={onConfirm}
            className="bg-red-600 hover:bg-red-700 text-white rounded-full w-full"
            disabled={isPending}
            data-testid="button-confirm-delete"
          >
            {isPending ? 'Excluindo...' : 'Excluir'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function EquipePage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [statsExpanded, setStatsExpanded] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | undefined>();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingMember, setDeletingMember] = useState<TeamMember | undefined>();
  const [pauseDialogOpen, setPauseDialogOpen] = useState(false);
  const [pausingMember, setPausingMember] = useState<TeamMember | undefined>();
  const [typeSelectionOpen, setTypeSelectionOpen] = useState(false);
  const [selectedProfessionalType, setSelectedProfessionalType] = useState<ProfessionalType>('medico');
  const [filterType, setFilterType] = useState<'todos' | ProfessionalType>('todos');
  const [limitModalOpen, setLimitModalOpen] = useState(false);
  const [limitModalInfo, setLimitModalInfo] = useState<{ message: string; limit: number; current: number; planTier: string } | null>(null);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: clinicSettings } = useQuery<{ maxTeamMembers?: number; maxAdminUsers?: number; maxConvenios?: number; planTier?: string }>({
    queryKey: ['/api/clinic-settings'],
    queryFn: async () => {
      const res = await fetch('/api/clinic-settings');
      if (!res.ok) return {};
      return res.json();
    }
  });

  const { data: teamMembers = [], isLoading } = useQuery<TeamMember[]>({
    queryKey: ['/api/team'],
    queryFn: async () => {
      const res = await fetch('/api/team');
      if (!res.ok) throw new Error('Failed to fetch team');
      return res.json();
    }
  });

  const { data: allBreaks = [] } = useQuery<DoctorBreak[]>({
    queryKey: ['/api/doctor-breaks/all'],
    queryFn: async () => {
      const res = await fetch('/api/doctor-breaks');
      if (!res.ok) return [];
      return res.json();
    }
  });

  useEffect(() => {
    const socket = io({ transports: ["websocket"] });

    const invalidateBreaks = () => {
      queryClient.invalidateQueries({ predicate: (query) => {
        const key = query.queryKey[0];
        return typeof key === 'string' && key.startsWith('/api/doctor-breaks');
      }});
    };

    socket.on("doctor-breaks:created", invalidateBreaks);
    socket.on("doctor-breaks:updated", invalidateBreaks);
    socket.on("doctor-breaks:deleted", invalidateBreaks);
    socket.on("team:created", () => queryClient.invalidateQueries({ queryKey: ['/api/team'] }));
    socket.on("team:updated", () => queryClient.invalidateQueries({ queryKey: ['/api/team'] }));
    socket.on("team:deleted", () => queryClient.invalidateQueries({ queryKey: ['/api/team'] }));

    return () => {
      socket.disconnect();
    };
  }, [queryClient]);

  const doctorsWithBreaks = new Set(allBreaks.map(b => b.doctorId));

  const createMutation = useMutation({
    mutationFn: async (data: Partial<InsertTeamMember>) => {
      const res = await fetch('/api/team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        if (errorData.error === 'PLAN_LIMIT_REACHED') {
          throw { planLimit: true, ...errorData };
        }
        throw new Error('Failed to create team member');
      }
      return res.json();
    },
    onSuccess: (newMember) => {
      queryClient.setQueryData(['/api/team'], (old: TeamMember[] | undefined) => 
        old ? [...old, newMember] : [newMember]
      );
      setDialogOpen(false);
      toast({ title: "Profissional cadastrado com sucesso!" });
    },
    onError: (error: any) => {
      if (error?.planLimit) {
        setDialogOpen(false);
        setLimitModalInfo({ message: error.message, limit: error.limit, current: error.current, planTier: error.planTier });
        setLimitModalOpen(true);
      } else {
        toast({ title: "Erro ao cadastrar", description: "Tente novamente.", variant: "destructive" });
      }
    }
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<InsertTeamMember> }) => {
      const res = await fetch(`/api/team/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (!res.ok) throw new Error('Failed to update team member');
      return res.json();
    },
    onSuccess: (updatedMember) => {
      queryClient.setQueryData(['/api/team'], (old: TeamMember[] | undefined) => 
        old ? old.map(m => m.id === updatedMember.id ? updatedMember : m) : []
      );
      setDialogOpen(false);
      setEditingMember(undefined);
      toast({ title: "Profissional atualizado com sucesso!" });
    },
    onError: () => {
      toast({ title: "Erro ao atualizar", description: "Tente novamente.", variant: "destructive" });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/team/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete team member');
      return id;
    },
    onSuccess: (deletedId) => {
      queryClient.setQueryData(['/api/team'], (old: TeamMember[] | undefined) => 
        old ? old.filter(m => m.id !== deletedId) : []
      );
      setDeleteDialogOpen(false);
      setDeletingMember(undefined);
      toast({ title: "Profissional excluído com sucesso!" });
    },
    onError: () => {
      toast({ title: "Erro ao excluir", description: "Tente novamente.", variant: "destructive" });
    }
  });

  const handleSave = (data: Partial<InsertTeamMember>) => {
    if (editingMember) {
      updateMutation.mutate({ id: editingMember.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const handleEdit = (member: TeamMember) => {
    setEditingMember(member);
    setSelectedProfessionalType((member.role as ProfessionalType) || 'medico');
    setDialogOpen(true);
  };
  
  const handleOpenNewProfessionalModal = () => {
    const maxTeam = clinicSettings?.maxTeamMembers ?? 999;
    const activeCount = teamMembers.filter(m => m.isActive).length;
    if (maxTeam < 999 && activeCount >= maxTeam) {
      const planName = clinicSettings?.planTier === 'basic' ? 'Básico' : clinicSettings?.planTier === 'premium' ? 'Premium' : 'Enterprise';
      setLimitModalInfo({
        message: `Limite de profissionais atingido. Seu plano ${planName} permite no máximo ${maxTeam} profissional(is).`,
        limit: maxTeam,
        current: activeCount,
        planTier: clinicSettings?.planTier || 'basic'
      });
      setLimitModalOpen(true);
      return;
    }
    setEditingMember(undefined);
    setTypeSelectionOpen(true);
  };
  
  const handleSelectProfessionalType = (type: ProfessionalType) => {
    if (type === 'gerente') {
      const maxAdmin = clinicSettings?.maxAdminUsers ?? 999;
      const gerenteCount = teamMembers.filter(m => m.isActive && m.role === 'gerente').length;
      if (maxAdmin < 999 && gerenteCount >= maxAdmin) {
        const planName = clinicSettings?.planTier === 'basic' ? 'Básico' : clinicSettings?.planTier === 'premium' ? 'Premium' : 'Enterprise';
        setLimitModalInfo({
          message: `Limite de usuários admin (gerência) atingido. Seu plano ${planName} permite no máximo ${maxAdmin} profissional(is) com cargo de gerência.`,
          limit: maxAdmin,
          current: gerenteCount,
          planTier: clinicSettings?.planTier || 'basic'
        });
        setTypeSelectionOpen(false);
        setLimitModalOpen(true);
        return;
      }
    }
    setSelectedProfessionalType(type);
    setTypeSelectionOpen(false);
    setDialogOpen(true);
  };

  const handleDelete = (member: TeamMember) => {
    setDeletingMember(member);
    setDeleteDialogOpen(true);
  };

  const handleToggleActive = (member: TeamMember) => {
    updateMutation.mutate({ id: member.id, data: { isActive: !member.isActive } });
  };

  const filteredMembers = teamMembers.filter(member => {
    const matchesSearch = member.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (member.specialties || []).some(s => s.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesActive = showInactive || member.isActive;
    const memberRole = member.role || 'medico';
    const matchesType = filterType === 'todos' || memberRole === filterType;
    return matchesSearch && matchesActive && matchesType;
  });

  const activeCount = teamMembers.filter(m => m.isActive).length;
  const totalRevenue = teamMembers.reduce((sum, m) => {
    if (!m.isActive) return sum;
    const price = parseFloat(m.consultationPrice || '0');
    const pct = parseFloat(m.clinicPercentage || '0');
    return sum + (price * pct / 100);
  }, 0);

  return (
    <AdminLayout>
      <div className="flex flex-col h-[calc(100dvh-5rem)] bg-slate-50/50 overflow-hidden">
        <div className="border-b border-slate-200 bg-white sticky top-0 z-20">
          {/* Desktop Header */}
          <div className="hidden md:flex md:items-center md:justify-between md:h-20 md:px-6">
            <h1 className="text-sm md:text-2xl font-bold text-[#5e6776] flex items-center gap-2">
              <Users className="h-4 w-4 md:h-6 md:w-6" />
              Equipe
            </h1>

            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Buscar profissional..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 w-64 h-10 bg-slate-50 border-slate-200 rounded-full"
                  data-testid="input-search-team"
                />
              </div>
              
              <Select value={filterType} onValueChange={(v) => setFilterType(v as 'todos' | ProfessionalType)}>
                <SelectTrigger className="w-40 h-10 rounded-full bg-slate-50 border-slate-200" data-testid="select-filter-type">
                  <SelectValue placeholder="Tipo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  <SelectItem value="medico">Médicos</SelectItem>
                  <SelectItem value="recepcao">Recepção</SelectItem>
                  <SelectItem value="gerente">Gerentes</SelectItem>
                </SelectContent>
              </Select>
              
              <Button
                onClick={handleOpenNewProfessionalModal}
                className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full h-10 px-5"
                data-testid="button-add-member"
              >
                <Plus className="h-4 w-4 mr-2" />
                Novo Profissional
              </Button>
            </div>
          </div>

          {/* Mobile Header */}
          <div className="md:hidden p-3 space-y-3">
            <div className="flex items-center justify-between">
              <h1 className="text-lg font-bold text-[#5e6776] flex items-center gap-2">
                <Users className="h-5 w-5" />
                Equipe
              </h1>
              <Button
                onClick={handleOpenNewProfessionalModal}
                className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full h-9 px-4 text-sm"
                data-testid="button-add-member-mobile"
              >
                <Plus className="h-4 w-4 mr-1" />
                Novo
              </Button>
            </div>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Buscar profissional..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 w-full h-10 bg-slate-50 border-slate-200 rounded-full"
                  data-testid="input-search-team-mobile"
                />
              </div>
              <Select value={filterType} onValueChange={(v) => setFilterType(v as 'todos' | ProfessionalType)}>
                <SelectTrigger className="w-28 h-10 rounded-full bg-slate-50 border-slate-200 text-sm" data-testid="select-filter-type-mobile">
                  <SelectValue placeholder="Tipo" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  <SelectItem value="medico">Médicos</SelectItem>
                  <SelectItem value="recepcao">Recepção</SelectItem>
                  <SelectItem value="gerente">Gerentes</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Stats Section - Desktop always visible, Mobile collapsible */}
        <div className="border-b border-slate-200 bg-white">
          {/* Mobile: Collapsible header */}
          <button 
            className="md:hidden flex items-center justify-between w-full px-3 py-2 text-left"
            onClick={() => setStatsExpanded(!statsExpanded)}
          >
            <span className="text-xs font-medium text-slate-600">Estatísticas</span>
            <ChevronDown className={cn(
              "h-4 w-4 text-slate-400 transition-transform",
              statsExpanded && "rotate-180"
            )} />
          </button>
          
          {/* Stats grid - always visible on desktop, toggle on mobile */}
          <div className={cn(
            "p-3 md:p-6 flex items-center gap-6 flex-wrap",
            !statsExpanded && "hidden md:flex"
          )}>
            <div className="flex items-center gap-2">
              <span className="text-slate-400 text-xs">Total:</span>
              <span className="font-semibold text-slate-500">{teamMembers.length}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-slate-300" />
              <span className="text-slate-400 text-xs">{activeCount} ativos</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-slate-300" />
              <span className="text-slate-400 text-xs">{new Set(teamMembers.flatMap(m => m.specialties || [])).size} especialidades</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-slate-300" />
              <span className="text-slate-400 text-xs">R$ {totalRevenue.toFixed(0)} receita clínica</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between px-3 md:px-6 py-2 md:py-3 bg-white">
          <div className="text-xs md:text-sm text-slate-500">
            {filteredMembers.length} {filteredMembers.length === 1 ? 'profissional' : 'profissionais'}
          </div>
          <label className="flex items-center gap-2 text-xs md:text-sm cursor-pointer">
            <Switch
              checked={showInactive}
              onCheckedChange={setShowInactive}
              data-testid="switch-show-inactive"
              className="scale-90 md:scale-100"
            />
            <span className="text-slate-600">Mostrar inativos</span>
          </label>
        </div>

        <div className="flex-1 overflow-y-auto touch-pan-y" style={{ WebkitOverflowScrolling: 'touch' }}>
          <div className="pb-20">
            {isLoading ? (
              <div className="flex items-center justify-center h-64">
                <div className="text-slate-400">Carregando equipe...</div>
              </div>
            ) : filteredMembers.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 text-center px-6">
                <Users className="h-12 w-12 md:h-16 md:w-16 text-slate-200 mb-4" />
                <h3 className="text-base md:text-lg font-semibold text-slate-700 mb-1">
                  {searchQuery ? 'Nenhum resultado' : 'Nenhum profissional cadastrado'}
                </h3>
                <p className="text-xs md:text-sm text-slate-500 mb-4">
                  {searchQuery 
                    ? 'Tente buscar por outro nome ou especialidade'
                    : 'Comece adicionando os médicos e profissionais da clínica'
                  }
                </p>
                {!searchQuery && (
                  <Button
                    onClick={handleOpenNewProfessionalModal}
                    className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full text-sm"
                    data-testid="button-add-first-member"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Adicionar Profissional
                  </Button>
                )}
              </div>
            ) : (
              <div className="bg-white">
                <AnimatePresence>
                  {filteredMembers.map(member => (
                    <TeamMemberCard
                      key={member.id}
                      member={member}
                      onEdit={() => handleEdit(member)}
                      onDelete={() => handleDelete(member)}
                      onToggleActive={() => handleToggleActive(member)}
                      onPauseClick={() => { setPausingMember(member); setPauseDialogOpen(true); }}
                      hasBreaks={doctorsWithBreaks.has(member.id)}
                    />
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Type Selection Modal */}
      <Dialog open={typeSelectionOpen} onOpenChange={setTypeSelectionOpen}>
        <DialogContent className="sm:max-w-[500px] rounded-3xl p-0 [&>button]:hidden">
          <div className="p-6 pb-4 border-b border-slate-200">
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-[#4a9f91]" />
              Selecionar Tipo de Profissional
            </DialogTitle>
          </div>
          <div className="p-6 space-y-3">
            <button
              type="button"
              onClick={() => handleSelectProfessionalType('medico')}
              className="w-full p-4 rounded-2xl border-2 border-slate-200 hover:border-[#4a9f91] hover:bg-[#4a9f91]/5 transition-all flex items-center gap-4 text-left group"
              data-testid="select-type-medico"
            >
              <div className="w-12 h-12 rounded-full bg-[#4a9f91]/10 flex items-center justify-center group-hover:bg-[#4a9f91]/20 transition-colors">
                <Stethoscope className="h-6 w-6 text-[#4a9f91]" />
              </div>
              <div className="flex-1">
                <div className="font-semibold text-slate-900">{ROLE_LABELS.medico}</div>
                <div className="text-sm text-slate-500">{ROLE_DESCRIPTIONS.medico}</div>
              </div>
            </button>
            
            <button
              type="button"
              onClick={() => handleSelectProfessionalType('recepcao')}
              className="w-full p-4 rounded-2xl border-2 border-slate-200 hover:border-[#4a9f91] hover:bg-[#4a9f91]/5 transition-all flex items-center gap-4 text-left group"
              data-testid="select-type-recepcao"
            >
              <div className="w-12 h-12 rounded-full bg-[#4a9f91]/10 flex items-center justify-center group-hover:bg-[#4a9f91]/20 transition-colors">
                <Users className="h-6 w-6 text-[#4a9f91]" />
              </div>
              <div className="flex-1">
                <div className="font-semibold text-slate-900">{ROLE_LABELS.recepcao}</div>
                <div className="text-sm text-slate-500">{ROLE_DESCRIPTIONS.recepcao}</div>
              </div>
            </button>
            
            {(() => {
              const maxAdmin = clinicSettings?.maxAdminUsers ?? 999;
              const gerenteCount = teamMembers.filter(m => m.isActive && m.role === 'gerente').length;
              const gerenteLimitReached = maxAdmin < 999 && gerenteCount >= maxAdmin;
              return (
                <button
                  type="button"
                  onClick={() => handleSelectProfessionalType('gerente')}
                  className={cn(
                    "w-full p-4 rounded-2xl border-2 transition-all flex items-center gap-4 text-left group",
                    gerenteLimitReached
                      ? "border-slate-100 bg-slate-50 cursor-not-allowed opacity-60"
                      : "border-slate-200 hover:border-[#4a9f91] hover:bg-[#4a9f91]/5"
                  )}
                  data-testid="select-type-gerente"
                >
                  <div className={cn(
                    "w-12 h-12 rounded-full flex items-center justify-center transition-colors",
                    gerenteLimitReached ? "bg-slate-100" : "bg-[#4a9f91]/10 group-hover:bg-[#4a9f91]/20"
                  )}>
                    <Building2 className={cn("h-6 w-6", gerenteLimitReached ? "text-slate-400" : "text-[#4a9f91]")} />
                  </div>
                  <div className="flex-1">
                    <div className={cn("font-semibold", gerenteLimitReached ? "text-slate-400" : "text-slate-900")}>{ROLE_LABELS.gerente}</div>
                    <div className="text-sm text-slate-500">{ROLE_DESCRIPTIONS.gerente}</div>
                    {gerenteLimitReached && (
                      <div className="text-xs text-amber-600 mt-1 flex items-center gap-1">
                        <Lock className="h-3 w-3" />
                        Limite atingido ({gerenteCount}/{maxAdmin})
                      </div>
                    )}
                  </div>
                </button>
              );
            })()}
          </div>
          <div className="p-4 border-t border-slate-200">
            <DialogClose asChild>
              <Button variant="outline" className="rounded-full w-full">
                Cancelar
              </Button>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>

      <TeamMemberDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditingMember(undefined);
        }}
        member={editingMember}
        onSave={handleSave}
        isPending={createMutation.isPending || updateMutation.isPending}
        selectedProfessionalType={selectedProfessionalType}
        planTier={clinicSettings?.planTier}
      />

      <DeleteConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={(open) => {
          setDeleteDialogOpen(open);
          if (!open) setDeletingMember(undefined);
        }}
        onConfirm={() => deletingMember && deleteMutation.mutate(deletingMember.id)}
        memberName={deletingMember?.name || ''}
        isPending={deleteMutation.isPending}
      />

      <DoctorPauseDialog
        open={pauseDialogOpen}
        onOpenChange={(open) => {
          setPauseDialogOpen(open);
          if (!open) setPausingMember(undefined);
        }}
        member={pausingMember}
      />

      <AlertDialog open={limitModalOpen} onOpenChange={setLimitModalOpen}>
        <AlertDialogContent className="sm:max-w-[420px]">
          <AlertDialogHeader>
            <div className="flex items-center justify-center mb-2">
              <div className="w-14 h-14 rounded-full bg-amber-100 flex items-center justify-center">
                <Lock className="h-7 w-7 text-amber-600" />
              </div>
            </div>
            <AlertDialogTitle className="text-center text-lg">
              Limite do Plano Atingido
            </AlertDialogTitle>
            <AlertDialogDescription className="text-center text-sm text-slate-600">
              {limitModalInfo?.message}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {limitModalInfo && (
            <div className="bg-slate-50 rounded-xl p-4 space-y-2 mx-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Profissionais cadastrados:</span>
                <span className="font-semibold text-slate-800">{limitModalInfo.current} / {limitModalInfo.limit}</span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-2">
                <div className="bg-amber-500 h-2 rounded-full" style={{ width: '100%' }} />
              </div>
              <p className="text-xs text-slate-500 text-center pt-1">
                Para adicionar mais profissionais, solicite um upgrade do seu plano.
              </p>
            </div>
          )}
          <AlertDialogFooter className="flex gap-3 md:flex-row">
            <AlertDialogCancel className="flex-1 rounded-full" data-testid="button-limit-close">
              Entendi
            </AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}

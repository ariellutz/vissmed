import React, { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import AdminLayout from "@/components/layout/admin-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import type { Client, InsertClient, Appointment, PatientNote, TeamMember, Convenio, AttendanceRecord, PatientCredit } from "@shared/schema";
import { 
  Plus, Search, Users, Phone, Mail, Calendar, Edit2, Trash2, MoreVertical,
  UserCircle, ChevronRight, Heart, AlertTriangle, Clock, FileText, Activity,
  MapPin, CreditCard, X, Save, Filter, Download, Stethoscope, TrendingUp,
  UserCheck, UserX, CalendarCheck, History, Pill, Syringe, DropletIcon, ChevronDown, Wallet, ArrowUpRight, ArrowDownRight, RotateCcw, DollarSign, ShieldCheck, KeyRound, Ban, RefreshCw, Eye, EyeOff, Copy
} from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { format, parseISO, differenceInYears, isAfter, subMonths } from "date-fns";
import jsPDF from "jspdf";
import { ptBR } from "date-fns/locale";

const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const GENDERS = [
  { value: "male", label: "Masculino" },
  { value: "female", label: "Feminino" },
  { value: "other", label: "Outro" },
];
const STATUS_OPTIONS = [
  { value: "active", label: "Ativo", color: "text-emerald-600" },
  { value: "inactive", label: "Inativo", color: "text-slate-500" },
  { value: "blocked", label: "Bloqueado", color: "text-red-600" },
];
const TAG_OPTIONS = ["VIP", "Atenção", "Novo", "Idoso", "Gestante", "Pediátrico"];
const NOTE_TYPES = [
  { value: "general", label: "Geral", icon: FileText, color: "bg-slate-100 text-slate-700" },
  { value: "diagnosis", label: "Diagnóstico", icon: Stethoscope, color: "bg-blue-100 text-blue-700" },
  { value: "prescription", label: "Prescrição", icon: Pill, color: "bg-purple-100 text-purple-700" },
  { value: "exam-result", label: "Resultado de Exame", icon: Activity, color: "bg-amber-100 text-amber-700" },
  { value: "follow-up", label: "Acompanhamento", icon: Heart, color: "bg-rose-100 text-rose-700" },
];

interface ClientFormData {
  fullName: string;
  phone: string;
  email: string;
  birthDate: string;
  gender: string;
  cpf: string;
  rg: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  bloodType: string;
  allergies: string;
  chronicConditions: string;
  medications: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  preferredDoctorId: string;
  convenioId: string;
  convenioNumber: string;
  status: string;
  tags: string[];
  notes: string;
}

const initialFormData: ClientFormData = {
  fullName: "",
  phone: "",
  email: "",
  birthDate: "",
  gender: "",
  cpf: "",
  rg: "",
  address: "",
  city: "",
  state: "",
  zipCode: "",
  bloodType: "",
  allergies: "",
  chronicConditions: "",
  medications: "",
  emergencyContactName: "",
  emergencyContactPhone: "",
  preferredDoctorId: "",
  convenioId: "",
  convenioNumber: "",
  status: "active",
  tags: [],
  notes: "",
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

function calculateAge(birthDate: string): number | null {
  if (!birthDate) return null;
  try {
    return differenceInYears(new Date(), parseISO(birthDate));
  } catch {
    return null;
  }
}

function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 11) {
    return `(${digits.slice(0,2)}) ${digits.slice(2,7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `(${digits.slice(0,2)}) ${digits.slice(2,6)}-${digits.slice(6)}`;
  }
  return phone;
}

function formatPhoneInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits.length ? `(${digits}` : '';
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function formatCPF(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

function formatRG(value: string): string {
  const cleaned = value.replace(/[^0-9Xx]/g, '').toUpperCase().slice(0, 9);
  if (cleaned.length <= 2) return cleaned;
  if (cleaned.length <= 5) return `${cleaned.slice(0, 2)}.${cleaned.slice(2)}`;
  if (cleaned.length <= 8) return `${cleaned.slice(0, 2)}.${cleaned.slice(2, 5)}.${cleaned.slice(5)}`;
  return `${cleaned.slice(0, 2)}.${cleaned.slice(2, 5)}.${cleaned.slice(5, 8)}-${cleaned.slice(8)}`;
}

function formatCEP(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export default function Pacientes() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [formData, setFormData] = useState<ClientFormData>(initialFormData);
  const [activeTab, setActiveTab] = useState("dados");
  const [noteDialogOpen, setNoteDialogOpen] = useState(false);
  const [notesFilterPeriod, setNotesFilterPeriod] = useState<'all' | '7d' | '30d' | '90d'>('all');
  const [deleteNoteDialogOpen, setDeleteNoteDialogOpen] = useState(false);
  const [noteToDelete, setNoteToDelete] = useState<PatientNote | null>(null);
  const [newNoteType, setNewNoteType] = useState("general");
  const [newNoteTitle, setNewNoteTitle] = useState("");
  const [newNoteContent, setNewNoteContent] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [clientToDelete, setClientToDelete] = useState<Client | null>(null);
  const [prontuarioModalOpen, setProntuarioModalOpen] = useState(false);
  const [selectedAppointmentForProntuario, setSelectedAppointmentForProntuario] = useState<Appointment | null>(null);
  const [refundDialogOpen, setRefundDialogOpen] = useState(false);
  const [refundType, setRefundType] = useState<'total' | 'partial' | 'installment'>('total');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundInstallments, setRefundInstallments] = useState('2');
  const [refundDescription, setRefundDescription] = useState('');

  const { data: clients = [], isLoading } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
    queryFn: async () => {
      const res = await fetch("/api/clients");
      if (!res.ok) throw new Error("Failed to fetch clients");
      return res.json();
    },
  });

  const { data: appointments = [] } = useQuery<Appointment[]>({
    queryKey: ["/api/appointments"],
    queryFn: async () => {
      const res = await fetch("/api/appointments");
      if (!res.ok) throw new Error("Failed to fetch appointments");
      return res.json();
    },
  });

  const { data: teamMembers = [] } = useQuery<TeamMember[]>({
    queryKey: ["/api/team"],
    queryFn: async () => {
      const res = await fetch("/api/team");
      if (!res.ok) throw new Error("Failed to fetch team");
      return res.json();
    },
  });

  const { data: convenios = [] } = useQuery<Convenio[]>({
    queryKey: ["/api/convenios"],
    queryFn: async () => {
      const res = await fetch("/api/convenios");
      if (!res.ok) throw new Error("Failed to fetch convenios");
      return res.json();
    },
  });

  const { data: patientNotes = [] } = useQuery<PatientNote[]>({
    queryKey: ["/api/clients", selectedClient?.id, "notes"],
    queryFn: async () => {
      if (!selectedClient?.id) return [];
      const res = await fetch(`/api/clients/${selectedClient.id}/notes`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!selectedClient?.id,
  });

  const { data: selectedAttendanceRecord } = useQuery<AttendanceRecord | null>({
    queryKey: ["/api/attendance-records", selectedAppointmentForProntuario?.id],
    queryFn: async () => {
      if (!selectedAppointmentForProntuario?.id) return null;
      const res = await fetch(`/api/attendance-records/${selectedAppointmentForProntuario.id}`);
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!selectedAppointmentForProntuario?.id && prontuarioModalOpen,
  });

  const { data: patientCreditsData } = useQuery<{ credits: PatientCredit[]; balance: number }>({
    queryKey: ["/api/patient-credits", selectedClient?.id],
    queryFn: async () => {
      if (!selectedClient?.id) return { credits: [], balance: 0 };
      const res = await fetch(`/api/patient-credits/${selectedClient.id}`);
      if (!res.ok) return { credits: [], balance: 0 };
      return res.json();
    },
    enabled: !!selectedClient?.id && detailOpen,
  });

  const patientCreditsList = patientCreditsData?.credits || [];
  const patientCreditBalance = patientCreditsData?.balance || 0;

  const refundMutation = useMutation({
    mutationFn: async (data: { clientId: string; amount: number; refundType: string; installments?: number; description?: string }) => {
      const res = await fetch("/api/patient-credits/refund", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Erro ao processar devolução");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patient-credits", selectedClient?.id] });
      setRefundDialogOpen(false);
      setRefundAmount('');
      setRefundInstallments('2');
      setRefundDescription('');
      setRefundType('total');
      toast({ title: "Devolução processada com sucesso!" });
    },
    onError: (error: Error) => {
      toast({ title: error.message || "Erro ao processar devolução", variant: "destructive" });
    },
  });

  const createClientMutation = useMutation({
    mutationFn: async (data: InsertClient) => {
      const res = await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create client");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients"] });
      setDialogOpen(false);
      setFormData(initialFormData);
      toast({ title: "Paciente cadastrado com sucesso!" });
    },
    onError: () => {
      toast({ title: "Erro ao cadastrar paciente", variant: "destructive" });
    },
  });

  const updateClientMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<InsertClient> }) => {
      const res = await fetch(`/api/clients/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to update client");
      return res.json();
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients"] });
      setSelectedClient(updated);
      setEditMode(false);
      toast({ title: "Paciente atualizado com sucesso!" });
    },
    onError: () => {
      toast({ title: "Erro ao atualizar paciente", variant: "destructive" });
    },
  });

  const deleteClientMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/clients/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete client");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients"] });
      setDeleteDialogOpen(false);
      setDetailOpen(false);
      setClientToDelete(null);
      toast({ title: "Paciente removido com sucesso!" });
    },
    onError: () => {
      toast({ title: "Erro ao remover paciente", variant: "destructive" });
    },
  });

  const createNoteMutation = useMutation({
    mutationFn: async (data: { clientId: string; type: string; title: string; content: string }) => {
      const res = await fetch(`/api/clients/${data.clientId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create note");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients", selectedClient?.id, "notes"] });
      setNoteDialogOpen(false);
      setNewNoteType("general");
      setNewNoteTitle("");
      setNewNoteContent("");
      toast({ title: "Nota adicionada com sucesso!" });
    },
    onError: () => {
      toast({ title: "Erro ao adicionar nota", variant: "destructive" });
    },
  });

  const deleteNoteMutation = useMutation({
    mutationFn: async (noteId: string) => {
      const res = await fetch(`/api/clients/${selectedClient?.id}/notes/${noteId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete note");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/clients", selectedClient?.id, "notes"] });
      toast({ title: "Nota removida!" });
    },
  });

  const filteredClients = useMemo(() => {
    return clients.filter((client) => {
      const matchesSearch = searchQuery === "" || 
        client.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        client.phone?.includes(searchQuery) ||
        client.phoneDigits?.includes(searchQuery.replace(/\D/g, "")) ||
        client.cpf?.includes(searchQuery) ||
        client.email?.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesStatus = statusFilter === "all" || client.status === statusFilter;
      
      return matchesSearch && matchesStatus;
    });
  }, [clients, searchQuery, statusFilter]);

  const kpis = useMemo(() => {
    const today = new Date();
    const lastMonth = subMonths(today, 1);
    
    const total = clients.length;
    const active = clients.filter(c => c.status === "active").length;
    const newThisMonth = clients.filter(c => isAfter(new Date(c.createdAt), lastMonth)).length;
    const withConvenio = clients.filter(c => c.convenioId).length;
    
    return { total, active, newThisMonth, withConvenio };
  }, [clients]);

  const clientAppointments = useMemo(() => {
    if (!selectedClient) return [];
    return appointments
      .filter(apt => apt.clientId === selectedClient.id)
      .sort((a, b) => {
        const dateA = `${a.date}T${a.time}`;
        const dateB = `${b.date}T${b.time}`;
        return dateB.localeCompare(dateA);
      });
  }, [selectedClient, appointments]);

  const handleOpenCreate = () => {
    setFormData(initialFormData);
    setEditMode(false);
    setDialogOpen(true);
  };

  const handleOpenDetail = (client: Client) => {
    setSelectedClient(client);
    setActiveTab("dados");
    setEditMode(false);
    setDetailOpen(true);
    populateFormFromClient(client);
  };

  const populateFormFromClient = (client: Client) => {
    setFormData({
      fullName: client.fullName || "",
      phone: client.phone || "",
      email: client.email || "",
      birthDate: client.birthDate || "",
      gender: client.gender || "",
      cpf: client.cpf || "",
      rg: client.rg || "",
      address: client.address || "",
      city: client.city || "",
      state: client.state || "",
      zipCode: client.zipCode || "",
      bloodType: client.bloodType || "",
      allergies: client.allergies?.join(", ") || "",
      chronicConditions: client.chronicConditions?.join(", ") || "",
      medications: client.medications?.join(", ") || "",
      emergencyContactName: client.emergencyContactName || "",
      emergencyContactPhone: client.emergencyContactPhone || "",
      preferredDoctorId: client.preferredDoctorId || "",
      convenioId: client.convenioId || "",
      convenioNumber: client.convenioNumber || "",
      status: client.status,
      tags: client.tags || [],
      notes: client.notes || "",
    });
  };

  const handleSubmitCreate = () => {
    if (!formData.fullName.trim()) {
      toast({ title: "Nome é obrigatório", variant: "destructive" });
      return;
    }

    const clientData: InsertClient = {
      fullName: formData.fullName.trim(),
      clinicId: "",
      phone: formData.phone || null,
      phoneDigits: formData.phone?.replace(/\D/g, "") || null,
      email: formData.email || null,
      birthDate: formData.birthDate || null,
      gender: formData.gender || null,
      cpf: formData.cpf || null,
      rg: formData.rg || null,
      address: formData.address || null,
      city: formData.city || null,
      state: formData.state || null,
      zipCode: formData.zipCode || null,
      bloodType: formData.bloodType || null,
      allergies: formData.allergies ? formData.allergies.split(",").map(s => s.trim()).filter(Boolean) : null,
      chronicConditions: formData.chronicConditions ? formData.chronicConditions.split(",").map(s => s.trim()).filter(Boolean) : null,
      medications: formData.medications ? formData.medications.split(",").map(s => s.trim()).filter(Boolean) : null,
      emergencyContactName: formData.emergencyContactName || null,
      emergencyContactPhone: formData.emergencyContactPhone || null,
      preferredDoctorId: formData.preferredDoctorId || null,
      convenioId: formData.convenioId || null,
      convenioNumber: formData.convenioNumber || null,
      status: formData.status,
      tags: formData.tags.length > 0 ? formData.tags : null,
      notes: formData.notes || null,
    };

    createClientMutation.mutate(clientData);
  };

  const handleSaveEdit = () => {
    if (!selectedClient) return;

    const clientData: Partial<InsertClient> = {
      fullName: formData.fullName.trim(),
      phone: formData.phone || null,
      phoneDigits: formData.phone?.replace(/\D/g, "") || null,
      email: formData.email || null,
      birthDate: formData.birthDate || null,
      gender: formData.gender || null,
      cpf: formData.cpf || null,
      rg: formData.rg || null,
      address: formData.address || null,
      city: formData.city || null,
      state: formData.state || null,
      zipCode: formData.zipCode || null,
      bloodType: formData.bloodType || null,
      allergies: formData.allergies ? formData.allergies.split(",").map(s => s.trim()).filter(Boolean) : null,
      chronicConditions: formData.chronicConditions ? formData.chronicConditions.split(",").map(s => s.trim()).filter(Boolean) : null,
      medications: formData.medications ? formData.medications.split(",").map(s => s.trim()).filter(Boolean) : null,
      emergencyContactName: formData.emergencyContactName || null,
      emergencyContactPhone: formData.emergencyContactPhone || null,
      preferredDoctorId: formData.preferredDoctorId || null,
      convenioId: formData.convenioId || null,
      convenioNumber: formData.convenioNumber || null,
      status: formData.status,
      tags: formData.tags.length > 0 ? formData.tags : null,
      notes: formData.notes || null,
    };

    updateClientMutation.mutate({ id: selectedClient.id, data: clientData });
  };

  const toggleTag = (tag: string) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags.includes(tag) 
        ? prev.tags.filter(t => t !== tag)
        : [...prev.tags, tag],
    }));
  };

  const getPreferredDoctor = (doctorId: string | null) => {
    if (!doctorId) return null;
    return teamMembers.find(m => m.id === doctorId);
  };

  const getConvenio = (convenioId: string | null) => {
    if (!convenioId) return null;
    return convenios.find(c => c.id === convenioId);
  };

  return (
    <AdminLayout>
      <div className="flex flex-col h-[calc(100vh-5rem)] bg-white">
        {/* Header - fixo */}
        <div className="shrink-0 border-b border-slate-300 bg-white z-10 shadow-[0_4px_6px_-1px_rgba(0,0,0,0.05)]">
          {/* Top Row - Title and Action */}
          <div className="flex items-center justify-between px-6 py-4">
            <div className="flex items-center gap-8">
              <h1 className="text-sm md:text-2xl font-bold text-[#5e6776] flex items-center gap-2">
                <Users className="h-4 w-4 md:h-6 md:w-6 text-[#4a9f91]" />
                Pacientes
              </h1>
              
              {/* Inline Stats */}
              <div className="hidden md:flex items-center gap-6">
                <div className="flex items-center gap-2">
                  <span className="text-xl font-bold text-slate-800">{kpis.total}</span>
                  <span className="text-xs text-slate-400">Total</span>
                </div>
                <div className="w-px h-4 bg-slate-200" />
                <div className="flex items-center gap-2">
                  <span className="text-xl font-bold text-emerald-600">{kpis.active}</span>
                  <span className="text-xs text-slate-400">Ativos</span>
                </div>
                <div className="w-px h-4 bg-slate-200" />
                <div className="flex items-center gap-2">
                  <span className="text-xl font-bold text-[#4a9f91]">{kpis.newThisMonth}</span>
                  <span className="text-xs text-slate-400">Este mês</span>
                </div>
                <div className="w-px h-4 bg-slate-200" />
                <div className="flex items-center gap-2">
                  <span className="text-xl font-bold text-slate-600">{kpis.withConvenio}</span>
                  <span className="text-xs text-slate-400">Convênio</span>
                </div>
              </div>
            </div>
            
            <Button 
              onClick={handleOpenCreate}
              className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full h-9 px-5 text-[13px] font-medium border-0"
              data-testid="button-add-patient"
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Novo Paciente
            </Button>
          </div>

          {/* Bottom Row - Search and Filters */}
          <div className="flex items-center gap-3 px-6 pb-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar paciente..."
                className="pl-9 h-9 rounded-full border-slate-300 bg-slate-50 text-sm"
                data-testid="input-search-patients"
              />
            </div>
            
            <div className="flex items-center bg-slate-100 rounded-full p-1">
              <button
                onClick={() => setStatusFilter('all')}
                className={cn(
                  "px-3 h-7 rounded-full text-xs font-medium transition-all",
                  statusFilter === 'all' 
                    ? "bg-white shadow-sm text-slate-900" 
                    : "text-slate-500 hover:text-slate-700"
                )}
                data-testid="filter-all"
              >
                Todos
              </button>
              <button
                onClick={() => setStatusFilter('active')}
                className={cn(
                  "px-3 h-7 rounded-full text-xs font-medium transition-all",
                  statusFilter === 'active' 
                    ? "bg-white shadow-sm text-slate-900" 
                    : "text-slate-500 hover:text-slate-700"
                )}
                data-testid="filter-active"
              >
                Ativos
              </button>
              <button
                onClick={() => setStatusFilter('inactive')}
                className={cn(
                  "px-3 h-7 rounded-full text-xs font-medium transition-all",
                  statusFilter === 'inactive' 
                    ? "bg-white shadow-sm text-slate-900" 
                    : "text-slate-500 hover:text-slate-700"
                )}
                data-testid="filter-inactive"
              >
                Inativos
              </button>
            </div>
          </div>
        </div>

        {/* Patient List */}
        <ScrollArea className="flex-1 px-6 py-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-20">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-[#4a9f91]"></div>
            </div>
          ) : filteredClients.length === 0 ? (
            <div className="text-center py-20">
              <Users className="h-16 w-16 mx-auto text-slate-300 mb-4" />
              <h3 className="text-lg font-medium text-slate-600 mb-2">Nenhum paciente encontrado</h3>
              <p className="text-sm text-slate-400 mb-4">
                {searchQuery ? "Tente uma busca diferente" : "Cadastre seu primeiro paciente"}
              </p>
              <Button 
                onClick={handleOpenCreate}
                className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
              >
                <Plus className="h-4 w-4 mr-2" />
                Cadastrar Paciente
              </Button>
            </div>
          ) : (
            <div className="grid gap-3">
              <AnimatePresence mode="popLayout">
                {filteredClients.map((client, index) => {
                  const age = calculateAge(client.birthDate || "");
                  const preferredDoc = getPreferredDoctor(client.preferredDoctorId);
                  const convenio = getConvenio(client.convenioId);
                  const statusInfo = STATUS_OPTIONS.find(s => s.value === client.status);
                  const clientApts = appointments.filter(a => 
                    a.clientId === client.id || 
                    a.patientName.toLowerCase() === client.fullName.toLowerCase()
                  );
                  const aptCount = clientApts.length;
                  const completedApts = clientApts
                    .filter(a => ['completed', 'in-progress', 'checkin'].includes(a.status))
                    .sort((a, b) => b.date.localeCompare(a.date));
                  const lastAppointmentDate = completedApts.length > 0 ? completedApts[0].date : null;

                  return (
                    <motion.div
                      key={client.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ delay: index * 0.03 }}
                      onClick={() => handleOpenDetail(client)}
                      className="py-3 px-2 hover:bg-slate-50 transition-all cursor-pointer group border-b border-slate-300 last:border-b-0"
                      data-testid={`patient-card-${client.id}`}
                    >
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="bg-white border border-[#4a9f91] text-[#4a9f91] text-xs font-medium">
                            {client.fullName.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <h3 className="text-sm font-medium text-slate-700 truncate max-w-[150px] md:max-w-none">{client.fullName}</h3>
                            <span className={cn("text-[10px] shrink-0", statusInfo?.color)}>
                              {statusInfo?.label}
                            </span>
                            {client.tags && client.tags.length > 0 && (
                              <>
                                <span className="text-slate-300 hidden md:inline">|</span>
                                {client.tags.map((tag, i) => (
                                  <span key={tag} className="text-[10px] text-[#4a9f91] hidden md:inline">
                                    {tag}{i < client.tags!.length - 1 && <span className="mx-1 text-slate-300">•</span>}
                                  </span>
                                ))}
                              </>
                            )}
                          </div>
                          
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                            {client.phone && (
                              <span className="flex items-center gap-1">
                                <Phone className="h-2.5 w-2.5 shrink-0" />
                                {formatPhone(client.phone)}
                              </span>
                            )}
                            {age !== null && (
                              <span className="flex items-center gap-1">
                                <Calendar className="h-2.5 w-2.5 shrink-0" />
                                {age} anos
                              </span>
                            )}
                            {convenio && (
                              <span className="hidden md:flex items-center gap-1">
                                <CreditCard className="h-2.5 w-2.5 shrink-0" />
                                {convenio.name}
                              </span>
                            )}
                            <span className="flex items-center gap-1">
                              <CalendarCheck className="h-2.5 w-2.5 shrink-0" />
                              {aptCount} consulta{aptCount !== 1 ? 's' : ''}
                            </span>
                            {lastAppointmentDate && (
                              <span className="hidden md:flex items-center gap-1">
                                <Clock className="h-2.5 w-2.5 shrink-0" />
                                Última: {format(parseISO(lastAppointmentDate), 'dd/MM/yyyy', { locale: ptBR })}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="rounded-full h-7 w-7"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <MoreVertical className="h-3.5 w-3.5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="rounded-xl">
                              <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleOpenDetail(client); }}>
                                <UserCircle className="h-4 w-4 mr-2" />
                                Ver Perfil
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={(e) => { e.stopPropagation(); handleOpenDetail(client); setEditMode(true); }}>
                                <Edit2 className="h-4 w-4 mr-2" />
                                Editar
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem 
                                onClick={(e) => { e.stopPropagation(); setClientToDelete(client); setDeleteDialogOpen(true); }}
                                className="text-red-600"
                              >
                                <Trash2 className="h-4 w-4 mr-2" />
                                Excluir
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                        
                        <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-[#4a9f91] transition-colors" />
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </ScrollArea>
      </div>

      {/* Create Patient Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl h-[90vh] overflow-hidden flex flex-col p-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <UserCircle className="h-5 w-5 text-[#4a9f91]" />
              Novo Paciente
            </DialogTitle>
          </DialogHeader>
          
          <ScrollArea className="flex-1 px-6 py-4">
            <div className="space-y-6">
              {/* Basic Info */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                  <UserCircle className="h-4 w-4" />
                  Dados Pessoais
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <Label>Nome Completo *</Label>
                    <Input
                      value={formData.fullName}
                      onChange={(e) => {
                        const value = e.target.value.replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
                        setFormData({ ...formData, fullName: value });
                      }}
                      className="rounded-full border-slate-200"
                      placeholder="Nome completo do paciente"
                      data-testid="input-fullname"
                    />
                  </div>
                  <div>
                    <Label>Telefone</Label>
                    <Input
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: formatPhoneInput(e.target.value) })}
                      className="rounded-full"
                      placeholder="(11) 99999-9999"
                      data-testid="input-phone"
                    />
                  </div>
                  <div>
                    <Label>Email</Label>
                    <Input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="rounded-full"
                      placeholder="email@exemplo.com"
                      data-testid="input-email"
                    />
                  </div>
                  <div>
                    <Label>Data de Nascimento</Label>
                    <Input
                      type="date"
                      value={formData.birthDate}
                      onChange={(e) => setFormData({ ...formData, birthDate: e.target.value })}
                      className="rounded-full"
                      data-testid="input-birthdate"
                    />
                  </div>
                  <div>
                    <Label>Idade</Label>
                    <Input
                      type="number"
                      min="0"
                      max="150"
                      value={formData.birthDate ? calculateAge(formData.birthDate) || '' : ''}
                      onChange={(e) => {
                        const age = parseInt(e.target.value);
                        if (!isNaN(age) && age >= 0 && age <= 150) {
                          const birthYear = new Date().getFullYear() - age;
                          setFormData({ ...formData, birthDate: `${birthYear}-01-01` });
                        } else if (e.target.value === '') {
                          setFormData({ ...formData, birthDate: '' });
                        }
                      }}
                      placeholder="Idade"
                      className="rounded-full"
                      data-testid="input-age"
                    />
                  </div>
                  <div>
                    <Label>Sexo</Label>
                    <Select value={formData.gender} onValueChange={(v) => setFormData({ ...formData, gender: v })}>
                      <SelectTrigger className="rounded-full" data-testid="select-gender">
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        {GENDERS.map(g => (
                          <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>CPF</Label>
                    <Input
                      value={formData.cpf}
                      onChange={(e) => setFormData({ ...formData, cpf: formatCPF(e.target.value) })}
                      className="rounded-full"
                      placeholder="000.000.000-00"
                      data-testid="input-cpf"
                    />
                  </div>
                  <div>
                    <Label>RG</Label>
                    <Input
                      value={formData.rg}
                      onChange={(e) => setFormData({ ...formData, rg: formatRG(e.target.value) })}
                      className="rounded-full"
                      placeholder="00.000.000-0"
                      data-testid="input-rg"
                    />
                  </div>
                </div>
              </div>

              {/* Address */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                  <MapPin className="h-4 w-4" />
                  Endereço
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <Label>Endereço</Label>
                    <Input
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      className="rounded-full"
                      placeholder="Rua, número, complemento"
                    />
                  </div>
                  <div>
                    <Label>Cidade</Label>
                    <Input
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      className="rounded-full"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label>Estado</Label>
                      <Input
                        value={formData.state}
                        onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                        className="rounded-full"
                        placeholder="SP"
                      />
                    </div>
                    <div>
                      <Label>CEP</Label>
                      <Input
                        value={formData.zipCode}
                        onChange={(e) => setFormData({ ...formData, zipCode: formatCEP(e.target.value) })}
                        className="rounded-full"
                        placeholder="00000-000"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Medical Info */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                  <Heart className="h-4 w-4" />
                  Informações Médicas
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Tipo Sanguíneo</Label>
                    <Select value={formData.bloodType} onValueChange={(v) => setFormData({ ...formData, bloodType: v })}>
                      <SelectTrigger className="rounded-full">
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        {BLOOD_TYPES.map(bt => (
                          <SelectItem key={bt} value={bt}>{bt}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Alergias</Label>
                    <Input
                      value={formData.allergies}
                      onChange={(e) => setFormData({ ...formData, allergies: e.target.value })}
                      className="rounded-full"
                      placeholder="Separadas por vírgula"
                    />
                  </div>
                  <div>
                    <Label>Condições Crônicas</Label>
                    <Input
                      value={formData.chronicConditions}
                      onChange={(e) => setFormData({ ...formData, chronicConditions: e.target.value })}
                      className="rounded-full"
                      placeholder="Separadas por vírgula"
                    />
                  </div>
                  <div>
                    <Label>Medicamentos em Uso</Label>
                    <Input
                      value={formData.medications}
                      onChange={(e) => setFormData({ ...formData, medications: e.target.value })}
                      className="rounded-full"
                      placeholder="Separados por vírgula"
                    />
                  </div>
                </div>
              </div>

              {/* Emergency Contact */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" />
                  Contato de Emergência
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Nome</Label>
                    <Input
                      value={formData.emergencyContactName}
                      onChange={(e) => setFormData({ ...formData, emergencyContactName: e.target.value })}
                      className="rounded-full"
                    />
                  </div>
                  <div>
                    <Label>Telefone</Label>
                    <Input
                      value={formData.emergencyContactPhone}
                      onChange={(e) => setFormData({ ...formData, emergencyContactPhone: formatPhoneInput(e.target.value) })}
                      className="rounded-full"
                      placeholder="(11) 99999-9999"
                    />
                  </div>
                </div>
              </div>

              {/* Convenio & Doctor */}
              <div>
                <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                  <CreditCard className="h-4 w-4" />
                  Convênio e Preferências
                </h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Convênio</Label>
                    <Select value={formData.convenioId || "none"} onValueChange={(v) => setFormData({ ...formData, convenioId: v === "none" ? "" : v })}>
                      <SelectTrigger className="rounded-full">
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Nenhum (Particular)</SelectItem>
                        {convenios.map(c => (
                          <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Nº Carteirinha</Label>
                    <Input
                      value={formData.convenioNumber}
                      onChange={(e) => setFormData({ ...formData, convenioNumber: e.target.value })}
                      className="rounded-full"
                    />
                  </div>
                  <div className="col-span-2">
                    <Label>Médico Preferido</Label>
                    <Select value={formData.preferredDoctorId || "none"} onValueChange={(v) => setFormData({ ...formData, preferredDoctorId: v === "none" ? "" : v })}>
                      <SelectTrigger className="rounded-full">
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Nenhum</SelectItem>
                        {teamMembers.filter(m => m.isActive).map(m => (
                          <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Tags */}
              <div>
                <Label className="mb-2 block">Tags</Label>
                <div className="flex flex-wrap gap-2">
                  {TAG_OPTIONS.map(tag => (
                    <Badge
                      key={tag}
                      variant={formData.tags.includes(tag) ? "default" : "outline"}
                      className={cn(
                        "cursor-pointer transition-all border-0",
                        formData.tags.includes(tag) 
                          ? "bg-[#4a9f91] hover:bg-[#5cc4b3] text-white" 
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      )}
                      onClick={() => toggleTag(tag)}
                    >
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Notes */}
              <div>
                <Label>Observações Gerais</Label>
                <Textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="rounded-xl min-h-[80px]"
                  placeholder="Anotações sobre o paciente..."
                />
              </div>
            </div>
          </ScrollArea>

          <DialogFooter className="flex gap-3 sm:flex-row px-6 py-4 border-t shrink-0">
            <Button variant="outline" onClick={() => setDialogOpen(false)} className="flex-1 rounded-full">
              Cancelar
            </Button>
            <Button 
              onClick={handleSubmitCreate}
              disabled={createClientMutation.isPending}
              className="flex-1 bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
            >
              Cadastrar Paciente
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Patient Detail Panel */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-4xl h-[95vh] overflow-hidden flex flex-col p-0 rounded-2xl" hideCloseButton>
          {selectedClient && (
            <>
              {/* Header */}
              <div className="shrink-0 border-b border-slate-300 px-6 py-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <h2 className="text-lg font-semibold text-slate-800">{selectedClient.fullName}</h2>
                    {selectedClient.tags && selectedClient.tags.length > 0 && (
                      <div className="flex items-center gap-2">
                        <div className="w-px h-4 bg-slate-200" />
                        {selectedClient.tags.map((tag, i) => (
                          <span key={tag} className="text-[#4a9f91] text-xs font-medium">
                            {tag}{i < selectedClient.tags!.length - 1 && <span className="mx-1 text-slate-300">•</span>}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="hidden md:flex items-center gap-4 text-slate-400 text-xs">
                      {selectedClient.phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          {formatPhone(selectedClient.phone)}
                        </span>
                      )}
                      {selectedClient.email && (
                        <span className="flex items-center gap-1">
                          <Mail className="h-3 w-3" />
                          {selectedClient.email}
                        </span>
                      )}
                      {calculateAge(selectedClient.birthDate || "") !== null && (
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {calculateAge(selectedClient.birthDate || "")} anos
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {editMode ? (
                      <>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => { setEditMode(false); populateFormFromClient(selectedClient); }}
                          className="rounded-full text-slate-500 hover:text-slate-700 h-8 px-3 text-xs"
                        >
                          Cancelar
                        </Button>
                        <Button 
                          size="sm"
                          onClick={handleSaveEdit}
                          disabled={updateClientMutation.isPending}
                          className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white h-8 px-4 text-xs border-0"
                        >
                          Salvar
                        </Button>
                      </>
                    ) : (
                      <Button 
                        size="sm"
                        onClick={() => { setActiveTab("dados"); setEditMode(true); }}
                        className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white h-8 px-8 text-xs border-0"
                      >
                        Editar
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {/* Tabs */}
              <div className="shrink-0 border-b border-slate-300 px-6">
                <div className="flex items-center gap-1 -mb-px">
                  <button
                    onClick={() => setActiveTab("dados")}
                    className={cn(
                      "px-4 py-3 text-xs font-medium border-b-2 transition-colors",
                      activeTab === "dados" 
                        ? "border-[#4a9f91] text-[#4a9f91]" 
                        : "border-transparent text-slate-500 hover:text-slate-700"
                    )}
                  >
                    Dados
                  </button>
                  <button
                    onClick={() => setActiveTab("historico")}
                    className={cn(
                      "px-4 py-3 text-xs font-medium border-b-2 transition-colors",
                      activeTab === "historico" 
                        ? "border-[#4a9f91] text-[#4a9f91]" 
                        : "border-transparent text-slate-500 hover:text-slate-700"
                    )}
                  >
                    Histórico
                  </button>
                  <button
                    onClick={() => setActiveTab("notas")}
                    className={cn(
                      "px-4 py-3 text-xs font-medium border-b-2 transition-colors",
                      activeTab === "notas" 
                        ? "border-[#4a9f91] text-[#4a9f91]" 
                        : "border-transparent text-slate-500 hover:text-slate-700"
                    )}
                  >
                    Notas Clínicas
                  </button>
                  <button
                    onClick={() => setActiveTab("portal")}
                    className={cn(
                      "px-4 py-3 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5",
                      activeTab === "portal"
                        ? "border-[#4a9f91] text-[#4a9f91]"
                        : "border-transparent text-slate-500 hover:text-slate-700"
                    )}
                    data-testid="tab-portal"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Acesso ao Portal
                  </button>
                  <button
                    onClick={() => setActiveTab("creditos")}
                    className={cn(
                      "px-4 py-3 text-xs font-medium border-b-2 transition-colors flex items-center gap-1.5",
                      activeTab === "creditos" 
                        ? "border-[#4a9f91] text-[#4a9f91]" 
                        : "border-transparent text-slate-500 hover:text-slate-700"
                    )}
                    data-testid="tab-credits"
                  >
                    <Wallet className="h-3.5 w-3.5" />
                    Créditos
                    {patientCreditBalance > 0 && (
                      <span className="ml-1 bg-emerald-100 text-emerald-700 text-[10px] font-semibold px-1.5 py-0.5 rounded-full">
                        R$ {patientCreditBalance.toFixed(2)}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              <ScrollArea className="flex-1 overflow-y-auto">
                {activeTab === "dados" && (
                  <div className="p-6 space-y-6">
                    {editMode ? (
                      /* Edit Form */
                      <div className="space-y-6">
                        {/* Personal Info */}
                        <div>
                          <h3 className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-4">Dados Pessoais</h3>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="col-span-2">
                              <Label>Nome Completo</Label>
                              <Input
                                value={formData.fullName}
                                onChange={(e) => {
                                  const value = e.target.value.replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
                                  setFormData({ ...formData, fullName: value });
                                }}
                                className="rounded-full"
                              />
                            </div>
                            <div>
                              <Label>Telefone</Label>
                              <Input
                                value={formData.phone}
                                onChange={(e) => setFormData({ ...formData, phone: formatPhoneInput(e.target.value) })}
                                className="rounded-full"
                              />
                            </div>
                            <div>
                              <Label>Email</Label>
                              <Input
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                className="rounded-full"
                              />
                            </div>
                            <div>
                              <Label>Data de Nascimento</Label>
                              <Input
                                type="date"
                                value={formData.birthDate}
                                onChange={(e) => {
                                  setFormData({ ...formData, birthDate: e.target.value });
                                }}
                                className="rounded-full"
                              />
                            </div>
                            <div>
                              <Label>Idade</Label>
                              <Input
                                type="number"
                                min="0"
                                max="150"
                                value={formData.birthDate ? calculateAge(formData.birthDate) || '' : ''}
                                onChange={(e) => {
                                  const age = parseInt(e.target.value);
                                  if (!isNaN(age) && age >= 0 && age <= 150) {
                                    const birthYear = new Date().getFullYear() - age;
                                    setFormData({ ...formData, birthDate: `${birthYear}-01-01` });
                                  } else if (e.target.value === '') {
                                    setFormData({ ...formData, birthDate: '' });
                                  }
                                }}
                                placeholder="Idade"
                                className="rounded-full"
                              />
                            </div>
                            <div>
                              <Label>Sexo</Label>
                              <Select value={formData.gender} onValueChange={(v) => setFormData({ ...formData, gender: v })}>
                                <SelectTrigger className="rounded-full">
                                  <SelectValue placeholder="Selecione" />
                                </SelectTrigger>
                                <SelectContent>
                                  {GENDERS.map(g => (
                                    <SelectItem key={g.value} value={g.value}>{g.label}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <Label>CPF</Label>
                              <Input
                                value={formData.cpf}
                                onChange={(e) => setFormData({ ...formData, cpf: formatCPF(e.target.value) })}
                                className="rounded-full"
                              />
                            </div>
                            <div>
                              <Label>RG</Label>
                              <Input
                                value={formData.rg}
                                onChange={(e) => setFormData({ ...formData, rg: formatRG(e.target.value) })}
                                className="rounded-full"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Medical Info */}
                        <div>
                          <h3 className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-4">Informações Médicas</h3>
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <Label>Tipo Sanguíneo</Label>
                              <Select value={formData.bloodType} onValueChange={(v) => setFormData({ ...formData, bloodType: v })}>
                                <SelectTrigger className="rounded-full">
                                  <SelectValue placeholder="Selecione" />
                                </SelectTrigger>
                                <SelectContent>
                                  {BLOOD_TYPES.map(bt => (
                                    <SelectItem key={bt} value={bt}>{bt}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <Label>Alergias</Label>
                              <Input
                                value={formData.allergies}
                                onChange={(e) => setFormData({ ...formData, allergies: e.target.value })}
                                className="rounded-full"
                                placeholder="Separadas por vírgula"
                              />
                            </div>
                            <div>
                              <Label>Condições Crônicas</Label>
                              <Input
                                value={formData.chronicConditions}
                                onChange={(e) => setFormData({ ...formData, chronicConditions: e.target.value })}
                                className="rounded-full"
                              />
                            </div>
                            <div>
                              <Label>Medicamentos</Label>
                              <Input
                                value={formData.medications}
                                onChange={(e) => setFormData({ ...formData, medications: e.target.value })}
                                className="rounded-full"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Address */}
                        <div>
                          <h3 className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-4">Endereço</h3>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="col-span-2">
                              <Label>Endereço</Label>
                              <Input
                                value={formData.address}
                                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                                className="rounded-full"
                                placeholder="Rua, número, complemento"
                              />
                            </div>
                            <div>
                              <Label>Cidade</Label>
                              <Input
                                value={formData.city}
                                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                                className="rounded-full"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <Label>Estado</Label>
                                <Input
                                  value={formData.state}
                                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                                  className="rounded-full"
                                  placeholder="SP"
                                />
                              </div>
                              <div>
                                <Label>CEP</Label>
                                <Input
                                  value={formData.zipCode}
                                  onChange={(e) => setFormData({ ...formData, zipCode: formatCEP(e.target.value) })}
                                  className="rounded-full"
                                  placeholder="00000-000"
                                />
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Emergency Contact */}
                        <div>
                          <h3 className="text-xs font-medium text-red-500 uppercase tracking-wider mb-4">Contato de Emergência</h3>
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <Label>Nome</Label>
                              <Input
                                value={formData.emergencyContactName}
                                onChange={(e) => setFormData({ ...formData, emergencyContactName: e.target.value })}
                                className="rounded-full"
                              />
                            </div>
                            <div>
                              <Label>Telefone</Label>
                              <Input
                                value={formData.emergencyContactPhone}
                                onChange={(e) => setFormData({ ...formData, emergencyContactPhone: formatPhoneInput(e.target.value) })}
                                className="rounded-full"
                                placeholder="(11) 99999-9999"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Convenio & Preferences */}
                        <div>
                          <h3 className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-4">Convênio e Preferências</h3>
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <Label>Convênio</Label>
                              <Select value={formData.convenioId || "none"} onValueChange={(v) => setFormData({ ...formData, convenioId: v === "none" ? "" : v })}>
                                <SelectTrigger className="rounded-full">
                                  <SelectValue placeholder="Selecione" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="none">Nenhum (Particular)</SelectItem>
                                  {convenios.map(c => (
                                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <Label>Nº Carteirinha</Label>
                              <Input
                                value={formData.convenioNumber}
                                onChange={(e) => setFormData({ ...formData, convenioNumber: e.target.value })}
                                className="rounded-full"
                              />
                            </div>
                            <div className="col-span-2">
                              <Label>Médico Preferido</Label>
                              <Select value={formData.preferredDoctorId || "none"} onValueChange={(v) => setFormData({ ...formData, preferredDoctorId: v === "none" ? "" : v })}>
                                <SelectTrigger className="rounded-full">
                                  <SelectValue placeholder="Selecione" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="none">Nenhum</SelectItem>
                                  {teamMembers.filter(m => m.isActive).map(m => (
                                    <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                        </div>

                        {/* Status & Tags */}
                        <div>
                          <h3 className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-4">Status e Tags</h3>
                          <div className="space-y-4">
                            <div>
                              <Label>Status</Label>
                              <Select value={formData.status} onValueChange={(v) => setFormData({ ...formData, status: v })}>
                                <SelectTrigger className="rounded-full">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {STATUS_OPTIONS.map(s => (
                                    <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div>
                              <Label className="mb-2 block">Tags</Label>
                              <div className="flex flex-wrap gap-2">
                                {TAG_OPTIONS.map(tag => (
                                  <label
                                    key={tag}
                                    className="flex items-center gap-2 px-2 py-1 cursor-pointer"
                                  >
                                    <Checkbox
                                      checked={formData.tags.includes(tag)}
                                      onCheckedChange={() => toggleTag(tag)}
                                      className="h-4 w-4 rounded-full border-slate-300 data-[state=checked]:bg-[#4a9f91] data-[state=checked]:border-[#4a9f91]"
                                    />
                                    <span className="text-sm text-slate-700">{tag}</span>
                                  </label>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Notes */}
                        <div>
                          <h3 className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-4">Observações</h3>
                          <Textarea
                            value={formData.notes}
                            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                            className="rounded-xl min-h-[80px]"
                            placeholder="Anotações sobre o paciente..."
                          />
                        </div>
                      </div>
                    ) : (
                      /* View Mode */
                      <div className="space-y-6">
                        {/* Personal Data Grid */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 md:gap-x-8 gap-y-3 md:gap-y-4">
                          <div>
                            <p className="text-[11px] text-slate-400 uppercase tracking-wide mb-1">Telefone</p>
                            <p className="text-[13px] text-slate-800">{selectedClient.phone ? formatPhone(selectedClient.phone) : '-'}</p>
                          </div>
                          <div>
                            <p className="text-[11px] text-slate-400 uppercase tracking-wide mb-1">Email</p>
                            <p className="text-[13px] text-slate-800">{selectedClient.email || '-'}</p>
                          </div>
                          <div>
                            <p className="text-[11px] text-slate-400 uppercase tracking-wide mb-1">Nascimento</p>
                            <p className="text-[13px] text-slate-800">{selectedClient.birthDate ? formatBrazilianDate(selectedClient.birthDate) : '-'}</p>
                          </div>
                          <div>
                            <p className="text-[11px] text-slate-400 uppercase tracking-wide mb-1">Sexo</p>
                            <p className="text-[13px] text-slate-800">{GENDERS.find(g => g.value === selectedClient.gender)?.label || '-'}</p>
                          </div>
                          <div>
                            <p className="text-[11px] text-slate-400 uppercase tracking-wide mb-1">CPF</p>
                            <p className="text-[13px] text-slate-800">{selectedClient.cpf || '-'}</p>
                          </div>
                          <div>
                            <p className="text-[11px] text-slate-400 uppercase tracking-wide mb-1">RG</p>
                            <p className="text-[13px] text-slate-800">{selectedClient.rg || '-'}</p>
                          </div>
                          <div>
                            <p className="text-[11px] text-slate-400 uppercase tracking-wide mb-1">Tipo Sanguíneo</p>
                            <p className="text-[13px] text-slate-800 font-medium">{selectedClient.bloodType || '-'}</p>
                          </div>
                          <div>
                            <p className="text-[11px] text-slate-400 uppercase tracking-wide mb-1">Convênio</p>
                            <p className="text-[13px] text-slate-800">{getConvenio(selectedClient.convenioId)?.name || 'Particular'}</p>
                          </div>
                        </div>

                        <div className="border-t border-slate-300 pt-5">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
                            {/* Left - Address & Emergency */}
                            <div className="space-y-5">
                              <div>
                                <p className="text-[11px] text-slate-400 uppercase tracking-wide mb-2">Endereço</p>
                                <p className="text-[13px] text-slate-800 leading-relaxed">
                                  {selectedClient.address || '-'}
                                  {(selectedClient.city || selectedClient.state) && <br />}
                                  {selectedClient.city}{selectedClient.state && ` - ${selectedClient.state}`}
                                  {selectedClient.zipCode && <><br />CEP: {selectedClient.zipCode}</>}
                                </p>
                              </div>
                              <div>
                                <p className="text-[11px] text-red-500 uppercase tracking-wide mb-2">Contato de Emergência</p>
                                <p className="text-[13px] text-slate-800">
                                  {selectedClient.emergencyContactName || '-'}
                                  {selectedClient.emergencyContactPhone && (
                                    <span className="text-slate-500 ml-2">
                                      {formatPhone(selectedClient.emergencyContactPhone)}
                                    </span>
                                  )}
                                </p>
                              </div>
                              <div>
                                <p className="text-[11px] text-slate-400 uppercase tracking-wide mb-2">Convênio / Carteirinha / Médico Preferido</p>
                                <p className="text-[13px] text-slate-800">
                                  {getConvenio(selectedClient.convenioId)?.name || 'Particular'}
                                  {selectedClient.convenioNumber && (
                                    <span className="text-slate-500 ml-1">
                                      — Nº {selectedClient.convenioNumber}
                                    </span>
                                  )}
                                  {getPreferredDoctor(selectedClient.preferredDoctorId) && (
                                    <span className="text-slate-500 ml-2">
                                      • {getPreferredDoctor(selectedClient.preferredDoctorId)?.name}
                                    </span>
                                  )}
                                </p>
                              </div>
                            </div>

                            {/* Right - Medical Info */}
                            <div className="space-y-4">
                              <div>
                                <p className="text-[11px] text-slate-400 uppercase tracking-wide mb-2">Alergias</p>
                                <p className="text-[13px] text-red-600">
                                  {selectedClient.allergies && selectedClient.allergies.length > 0 
                                    ? selectedClient.allergies.join(', ')
                                    : <span className="text-slate-400">Nenhuma</span>
                                  }
                                </p>
                              </div>
                              <div>
                                <p className="text-[11px] text-slate-400 uppercase tracking-wide mb-2">Condições Crônicas</p>
                                <p className="text-[13px] text-amber-600">
                                  {selectedClient.chronicConditions && selectedClient.chronicConditions.length > 0 
                                    ? selectedClient.chronicConditions.join(', ')
                                    : <span className="text-slate-400">Nenhuma</span>
                                  }
                                </p>
                              </div>
                              <div>
                                <p className="text-[11px] text-slate-400 uppercase tracking-wide mb-2">Medicamentos em Uso</p>
                                <p className="text-[13px] text-purple-600">
                                  {selectedClient.medications && selectedClient.medications.length > 0 
                                    ? selectedClient.medications.join(', ')
                                    : <span className="text-slate-400">Nenhum</span>
                                  }
                                </p>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Notes */}
                        {selectedClient.notes && (
                          <div className="border-t border-slate-300 pt-5">
                            <p className="text-[11px] text-slate-400 uppercase tracking-wide mb-2">Observações</p>
                            <p className="text-[13px] text-slate-600 whitespace-pre-wrap leading-relaxed">{selectedClient.notes}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === "historico" && (
                  <div className="p-6">
                    <div className="flex items-center justify-between mb-4">
                      <p className="text-[11px] text-slate-400 uppercase tracking-wide">Histórico de Consultas</p>
                      <span className="text-[13px] font-medium text-[#4a9f91]">
                        {clientAppointments.length} consulta{clientAppointments.length !== 1 ? 's' : ''}
                      </span>
                    </div>
                    
                    {clientAppointments.length === 0 ? (
                      <div className="text-center py-12">
                        <History className="h-12 w-12 mx-auto text-slate-300 mb-3" />
                        <p className="text-slate-500">Nenhuma consulta registrada</p>
                      </div>
                    ) : (
                      <div className="relative">
                        <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-slate-200" />
                        <div className="space-y-4">
                          {clientAppointments.map((apt) => (
                            <div key={apt.id} className="relative pl-14">
                              <div className={cn(
                                "absolute left-4 w-4 h-4 rounded-full border-2 bg-white",
                                apt.status === 'completed' ? "border-emerald-500" :
                                apt.status === 'cancelled' ? "border-red-500" :
                                apt.status === 'no-show' ? "border-amber-500" : "border-[#4a9f91]"
                              )} />
                              <div 
                                className={cn(
                                  "bg-white rounded-xl border border-slate-300 p-4 hover:shadow-sm transition-shadow",
                                  apt.status === 'completed' && "cursor-pointer hover:border-[#4a9f91]"
                                )}
                                onClick={() => {
                                  if (apt.status === 'completed') {
                                    setSelectedAppointmentForProntuario(apt);
                                    setProntuarioModalOpen(true);
                                  }
                                }}
                              >
                                <div className="flex items-start justify-between">
                                  <div>
                                    <p className="text-[13px] font-medium text-slate-800">
                                      {formatBrazilianDate(apt.date)} às {apt.time}
                                    </p>
                                    <p className="text-[13px] text-slate-500">
                                      {apt.doctor} - {apt.specialty || apt.type}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className="text-[11px] text-slate-400">
                                      {apt.status === 'completed' ? 'Concluída' :
                                       apt.status === 'cancelled' ? 'Cancelada' :
                                       apt.status === 'no-show' ? 'Não Compareceu' :
                                       apt.status === 'scheduled' ? 'Agendada' :
                                       apt.status === 'confirmed' ? 'Confirmada' :
                                       apt.status}
                                    </span>
                                    {apt.status === 'completed' && (
                                      <ChevronRight className="h-4 w-4 text-slate-400" />
                                    )}
                                  </div>
                                </div>
                                {apt.notes && (
                                  <p className="text-[13px] text-slate-500 mt-2 pt-2 border-t border-slate-300">
                                    {apt.notes}
                                  </p>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === "notas" && (
                  <div className="p-6">
                    <div className="flex items-center justify-between mb-4">
                      <p className="text-[11px] text-slate-400 uppercase tracking-wide">Notas Clínicas</p>
                      <div className="flex items-center gap-2">
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button 
                              variant="ghost" 
                              size="icon"
                              className="rounded-full text-slate-500 hover:text-[#4a9f91]"
                            >
                              <Filter className="h-4 w-4" />
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-48 p-2" align="end">
                            <div className="space-y-1">
                              <Button variant="ghost" className="w-full justify-start rounded-full text-sm h-8" onClick={() => setNotesFilterPeriod('all')}>
                                Todas
                              </Button>
                              <Button variant="ghost" className="w-full justify-start rounded-full text-sm h-8" onClick={() => setNotesFilterPeriod('7d')}>
                                Últimos 7 dias
                              </Button>
                              <Button variant="ghost" className="w-full justify-start rounded-full text-sm h-8" onClick={() => setNotesFilterPeriod('30d')}>
                                Últimos 30 dias
                              </Button>
                              <Button variant="ghost" className="w-full justify-start rounded-full text-sm h-8" onClick={() => setNotesFilterPeriod('90d')}>
                                Últimos 90 dias
                              </Button>
                            </div>
                          </PopoverContent>
                        </Popover>
                        <Button 
                          onClick={() => setNoteDialogOpen(true)}
                          className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full gap-2"
                          size="sm"
                        >
                          <Plus className="h-4 w-4" />
                          Nova Nota
                        </Button>
                      </div>
                    </div>

                    {(() => {
                      const filteredNotes = patientNotes.filter(note => {
                        if (notesFilterPeriod === 'all') return true;
                        const noteDate = new Date(note.createdAt);
                        const now = new Date();
                        const days = notesFilterPeriod === '7d' ? 7 : notesFilterPeriod === '30d' ? 30 : 90;
                        const cutoff = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
                        return noteDate >= cutoff;
                      });
                      return filteredNotes.length === 0 ? (
                      <div className="text-center py-12">
                        <FileText className="h-12 w-12 mx-auto text-slate-300 mb-3" />
                        <p className="text-slate-500">{patientNotes.length === 0 ? 'Nenhuma nota clínica registrada' : 'Nenhuma nota no período selecionado'}</p>
                        <Button 
                          onClick={() => setNoteDialogOpen(true)}
                          variant="outline"
                          className="mt-4 rounded-full"
                        >
                          Adicionar primeira nota
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredNotes.map((note) => {
                          const noteType = NOTE_TYPES.find(t => t.value === note.type) || NOTE_TYPES[0];
                          const NoteIcon = noteType.icon;
                          return (
                            <div key={note.id} className="border-b border-slate-300 pb-4 last:border-b-0">
                              <div className="flex items-start justify-between">
                                <div>
                                  <div className="flex items-center gap-2 mb-1">
                                    <p className="text-[13px] font-medium text-slate-800">{note.title || noteType.label}</p>
                                    <span className="text-[11px] text-slate-400">{noteType.label}</span>
                                  </div>
                                  <p className="text-[13px] text-slate-600 whitespace-pre-wrap">{note.content}</p>
                                  <p className="text-[11px] text-slate-400 mt-2">
                                    {note.doctorName && `${note.doctorName} • `}
                                    {format(new Date(note.createdAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                                  </p>
                                </div>
                                <Button 
                                  variant="ghost" 
                                  size="icon" 
                                  className="rounded-full text-slate-400 hover:text-red-500"
                                  onClick={() => {
                                    setNoteToDelete(note);
                                    setDeleteNoteDialogOpen(true);
                                  }}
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
                )}

                {activeTab === "creditos" && (
                  <div className="p-6">
                    <div className="bg-gradient-to-r from-[#4a9f91]/10 to-[#5cc4b3]/10 rounded-2xl p-6 mb-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-[11px] text-slate-500 uppercase tracking-wide mb-1">Saldo de Créditos</p>
                          <p className={cn(
                            "text-3xl font-bold",
                            patientCreditBalance > 0 ? "text-emerald-600" : patientCreditBalance < 0 ? "text-red-600" : "text-slate-400"
                          )} data-testid="text-credit-balance">
                            R$ {patientCreditBalance.toFixed(2)}
                          </p>
                        </div>
                        {patientCreditBalance > 0 && (
                          <Button
                            onClick={() => {
                              setRefundType('total');
                              setRefundAmount(patientCreditBalance.toFixed(2));
                              setRefundDescription('');
                              setRefundInstallments('2');
                              setRefundDialogOpen(true);
                            }}
                            variant="outline"
                            className="rounded-full border-red-300 text-red-600 hover:bg-red-50 hover:border-red-400 gap-2"
                            size="sm"
                            data-testid="button-refund-credit"
                          >
                            <RotateCcw className="h-4 w-4" />
                            Devolver Crédito
                          </Button>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between mb-4">
                      <p className="text-[11px] text-slate-400 uppercase tracking-wide">Histórico de Transações</p>
                      <span className="text-[13px] font-medium text-slate-500">
                        {patientCreditsList.length} transaç{patientCreditsList.length !== 1 ? 'ões' : 'ão'}
                      </span>
                    </div>

                    {patientCreditsList.length === 0 ? (
                      <div className="text-center py-12">
                        <Wallet className="h-12 w-12 mx-auto text-slate-300 mb-3" />
                        <p className="text-slate-500">Nenhuma transação de crédito registrada</p>
                        <p className="text-[13px] text-slate-400 mt-1">Créditos são gerados automaticamente ao registrar pagamentos</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {patientCreditsList.map((credit) => {
                          const isPayment = credit.type === 'payment';
                          const isConsumption = credit.type === 'consumption';
                          const isRefund = credit.type === 'refund';
                          const creditAmount = parseFloat(String(credit.amount));
                          const creditBalance = parseFloat(String(credit.balance));

                          return (
                            <div key={credit.id} className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 hover:border-slate-300 transition-colors" data-testid={`row-credit-${credit.id}`}>
                              <div className={cn(
                                "w-9 h-9 rounded-full flex items-center justify-center shrink-0",
                                isPayment ? "bg-emerald-100" : isConsumption ? "bg-blue-100" : "bg-red-100"
                              )}>
                                {isPayment && <ArrowDownRight className="h-4 w-4 text-emerald-600" />}
                                {isConsumption && <ArrowUpRight className="h-4 w-4 text-blue-600" />}
                                {isRefund && <RotateCcw className="h-4 w-4 text-red-600" />}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-[13px] font-medium text-slate-800 truncate">
                                  {credit.description || (isPayment ? 'Pagamento' : isConsumption ? 'Consumo de crédito' : 'Devolução')}
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  {format(new Date(credit.createdAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                                  {credit.paymentMethod && ` • ${credit.paymentMethod}`}
                                  {isRefund && credit.refundType === 'installment' && credit.refundInstallmentNumber && credit.refundInstallments && (
                                    <span> • Parcela {credit.refundInstallmentNumber}/{credit.refundInstallments}</span>
                                  )}
                                </p>
                              </div>
                              <div className="text-right shrink-0">
                                <p className={cn(
                                  "text-[13px] font-semibold",
                                  creditAmount > 0 ? "text-emerald-600" : "text-red-600"
                                )}>
                                  {creditAmount > 0 ? '+' : ''}R$ {Math.abs(creditAmount).toFixed(2)}
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  Saldo: R$ {creditBalance.toFixed(2)}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === "portal" && selectedClient && (
                  <PortalAccessTab clientId={selectedClient.id} clinicSlug={null} />
                )}
              </ScrollArea>

              {/* Fixed Footer */}
              <div className="shrink-0 border-t bg-white p-4">
                <Button 
                  variant="outline"
                  onClick={() => setDetailOpen(false)}
                  className="w-full border-2 border-slate-400 hover:bg-slate-100 hover:border-slate-500 text-slate-700 rounded-full h-11"
                >
                  Fechar
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Add Note Dialog */}
      <Dialog open={noteDialogOpen} onOpenChange={setNoteDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-[#4a9f91]" />
              Nova Nota Clínica
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>Tipo</Label>
              <Select value={newNoteType} onValueChange={setNewNoteType}>
                <SelectTrigger className="rounded-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {NOTE_TYPES.map(t => (
                    <SelectItem key={t.value} value={t.value}>
                      <span className="flex items-center gap-2">
                        <t.icon className="h-4 w-4" />
                        {t.label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Título (opcional)</Label>
              <Input
                value={newNoteTitle}
                onChange={(e) => setNewNoteTitle(e.target.value)}
                className="rounded-full"
                placeholder="Título da nota"
              />
            </div>
            <div>
              <Label>Conteúdo</Label>
              <Textarea
                value={newNoteContent}
                onChange={(e) => setNewNoteContent(e.target.value)}
                className="rounded-xl min-h-[120px]"
                placeholder="Digite a nota clínica..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNoteDialogOpen(false)} className="rounded-full">
              Cancelar
            </Button>
            <Button 
              onClick={() => {
                if (!newNoteContent.trim() || !selectedClient) return;
                createNoteMutation.mutate({
                  clientId: selectedClient.id,
                  type: newNoteType,
                  title: newNoteTitle,
                  content: newNoteContent,
                });
              }}
              disabled={!newNoteContent.trim() || createNoteMutation.isPending}
              className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
            >
              Salvar Nota
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Patient Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />
              Confirmar Exclusão
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-600 py-4">
            Tem certeza que deseja excluir o paciente <strong>{clientToDelete?.fullName}</strong>? Esta ação não pode ser desfeita.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)} className="rounded-full">
              Cancelar
            </Button>
            <Button 
              onClick={() => clientToDelete && deleteClientMutation.mutate(clientToDelete.id)}
              disabled={deleteClientMutation.isPending}
              className="bg-red-600 hover:bg-red-700 text-white rounded-full"
            >
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Note Confirmation Dialog */}
      <Dialog open={deleteNoteDialogOpen} onOpenChange={setDeleteNoteDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />
              Excluir Nota Clínica
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-600 py-4">
            Tem certeza que deseja excluir esta nota clínica? Esta ação não pode ser desfeita.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteNoteDialogOpen(false)} className="rounded-full">
              Cancelar
            </Button>
            <Button 
              onClick={() => {
                if (noteToDelete) {
                  deleteNoteMutation.mutate(noteToDelete.id);
                  setDeleteNoteDialogOpen(false);
                  setNoteToDelete(null);
                }
              }}
              disabled={deleteNoteMutation.isPending}
              className="bg-red-600 hover:bg-red-700 text-white rounded-full"
            >
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Refund Credit Dialog */}
      <Dialog open={refundDialogOpen} onOpenChange={setRefundDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <RotateCcw className="h-5 w-5 text-red-600" />
              Devolver Crédito
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="bg-slate-50 rounded-xl p-4">
              <p className="text-[11px] text-slate-400 uppercase tracking-wide mb-1">Saldo Atual</p>
              <p className="text-xl font-bold text-emerald-600" data-testid="text-refund-balance">R$ {patientCreditBalance.toFixed(2)}</p>
            </div>

            <div>
              <Label className="mb-2 block">Tipo de Devolução</Label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => {
                    setRefundType('total');
                    setRefundAmount(patientCreditBalance.toFixed(2));
                  }}
                  className={cn(
                    "p-3 rounded-xl border-2 text-center transition-all",
                    refundType === 'total'
                      ? "border-[#4a9f91] bg-[#4a9f91]/5"
                      : "border-slate-200 hover:border-slate-300"
                  )}
                  data-testid="button-refund-total"
                >
                  <DollarSign className="h-5 w-5 mx-auto mb-1 text-[#4a9f91]" />
                  <p className="text-xs font-medium text-slate-700">Total</p>
                </button>
                <button
                  onClick={() => {
                    setRefundType('partial');
                    setRefundAmount('');
                  }}
                  className={cn(
                    "p-3 rounded-xl border-2 text-center transition-all",
                    refundType === 'partial'
                      ? "border-[#4a9f91] bg-[#4a9f91]/5"
                      : "border-slate-200 hover:border-slate-300"
                  )}
                  data-testid="button-refund-partial"
                >
                  <CreditCard className="h-5 w-5 mx-auto mb-1 text-[#4a9f91]" />
                  <p className="text-xs font-medium text-slate-700">Parcial</p>
                </button>
                <button
                  onClick={() => {
                    setRefundType('installment');
                    setRefundAmount(patientCreditBalance.toFixed(2));
                    setRefundInstallments('2');
                  }}
                  className={cn(
                    "p-3 rounded-xl border-2 text-center transition-all",
                    refundType === 'installment'
                      ? "border-[#4a9f91] bg-[#4a9f91]/5"
                      : "border-slate-200 hover:border-slate-300"
                  )}
                  data-testid="button-refund-installment"
                >
                  <Calendar className="h-5 w-5 mx-auto mb-1 text-[#4a9f91]" />
                  <p className="text-xs font-medium text-slate-700">Parcelada</p>
                </button>
              </div>
            </div>

            {(refundType === 'partial' || refundType === 'installment') && (
              <div>
                <Label>Valor da Devolução (R$)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={patientCreditBalance}
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(e.target.value)}
                  className="rounded-full"
                  placeholder="0,00"
                  data-testid="input-refund-amount"
                />
              </div>
            )}

            {refundType === 'installment' && (
              <div>
                <Label>Número de Parcelas</Label>
                <Select value={refundInstallments} onValueChange={setRefundInstallments}>
                  <SelectTrigger className="rounded-full" data-testid="select-refund-installments">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[2, 3, 4, 5, 6, 8, 10, 12].map(n => (
                      <SelectItem key={n} value={String(n)}>
                        {n}x de R$ {(parseFloat(refundAmount || '0') / n).toFixed(2)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div>
              <Label>Descrição (opcional)</Label>
              <Textarea
                value={refundDescription}
                onChange={(e) => setRefundDescription(e.target.value)}
                className="rounded-xl min-h-[60px]"
                placeholder="Motivo da devolução..."
                data-testid="input-refund-description"
              />
            </div>

            {refundType === 'total' && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                <p className="text-[13px] text-amber-700 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Todo o saldo de R$ {patientCreditBalance.toFixed(2)} será devolvido.
                </p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRefundDialogOpen(false)} className="rounded-full">
              Cancelar
            </Button>
            <Button
              onClick={() => {
                if (!selectedClient) return;
                const amount = refundType === 'total' ? patientCreditBalance : parseFloat(refundAmount);
                if (isNaN(amount) || amount <= 0) {
                  toast({ title: "Informe um valor válido", variant: "destructive" });
                  return;
                }
                if (amount > patientCreditBalance) {
                  toast({ title: "Valor excede o saldo disponível", variant: "destructive" });
                  return;
                }
                refundMutation.mutate({
                  clientId: selectedClient.id,
                  amount,
                  refundType,
                  installments: refundType === 'installment' ? parseInt(refundInstallments) : undefined,
                  description: refundDescription || undefined,
                });
              }}
              disabled={refundMutation.isPending}
              className="bg-red-600 hover:bg-red-700 text-white rounded-full gap-2"
              data-testid="button-confirm-refund"
            >
              <RotateCcw className="h-4 w-4" />
              Confirmar Devolução
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Prontuário View Modal */}
      <Dialog open={prontuarioModalOpen} onOpenChange={(open) => {
        setProntuarioModalOpen(open);
        if (!open) setSelectedAppointmentForProntuario(null);
      }}>
        <DialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-hidden flex flex-col p-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-[#4a9f91]" />
              Prontuário do Atendimento
            </DialogTitle>
            {selectedAppointmentForProntuario && (
              <p className="text-sm text-slate-500">
                {formatBrazilianDate(selectedAppointmentForProntuario.date)} às {selectedAppointmentForProntuario.time} - {selectedAppointmentForProntuario.doctor}
              </p>
            )}
          </DialogHeader>
          
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4">
            {selectedAttendanceRecord ? (
              <div className="space-y-6">
                {/* Sinais Vitais */}
                <div>
                  <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                    <Activity className="h-4 w-4 text-[#4a9f91]" />
                    Sinais Vitais
                  </h4>
                  <div className="grid grid-cols-3 gap-3">
                    {selectedAttendanceRecord.bloodPressure && (
                      <div className="bg-slate-50 rounded-lg p-3">
                        <p className="text-xs text-slate-500">Pressão Arterial</p>
                        <p className="font-medium text-slate-800">{selectedAttendanceRecord.bloodPressure} mmHg</p>
                      </div>
                    )}
                    {selectedAttendanceRecord.heartRate && (
                      <div className="bg-slate-50 rounded-lg p-3">
                        <p className="text-xs text-slate-500">Freq. Cardíaca</p>
                        <p className="font-medium text-slate-800">{selectedAttendanceRecord.heartRate} bpm</p>
                      </div>
                    )}
                    {selectedAttendanceRecord.temperature && (
                      <div className="bg-slate-50 rounded-lg p-3">
                        <p className="text-xs text-slate-500">Temperatura</p>
                        <p className="font-medium text-slate-800">{selectedAttendanceRecord.temperature} °C</p>
                      </div>
                    )}
                    {selectedAttendanceRecord.oxygenSaturation && (
                      <div className="bg-slate-50 rounded-lg p-3">
                        <p className="text-xs text-slate-500">SpO2</p>
                        <p className="font-medium text-slate-800">{selectedAttendanceRecord.oxygenSaturation}%</p>
                      </div>
                    )}
                    {selectedAttendanceRecord.weight && (
                      <div className="bg-slate-50 rounded-lg p-3">
                        <p className="text-xs text-slate-500">Peso</p>
                        <p className="font-medium text-slate-800">{selectedAttendanceRecord.weight} kg</p>
                      </div>
                    )}
                    {selectedAttendanceRecord.height && (
                      <div className="bg-slate-50 rounded-lg p-3">
                        <p className="text-xs text-slate-500">Altura</p>
                        <p className="font-medium text-slate-800">{selectedAttendanceRecord.height} cm</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Anamnese */}
                {selectedAttendanceRecord.mainComplaint && (
                  <div>
                    <h4 className="text-sm font-semibold text-slate-700 mb-2">Queixa Principal</h4>
                    <p className="text-sm text-slate-600 bg-slate-50 rounded-lg p-3">{selectedAttendanceRecord.mainComplaint}</p>
                  </div>
                )}

                {selectedAttendanceRecord.historyPresentIllness && (
                  <div>
                    <h4 className="text-sm font-semibold text-slate-700 mb-2">História da Doença Atual</h4>
                    <p className="text-sm text-slate-600 bg-slate-50 rounded-lg p-3 whitespace-pre-wrap">{selectedAttendanceRecord.historyPresentIllness}</p>
                  </div>
                )}

                {selectedAttendanceRecord.physicalExamination && (
                  <div>
                    <h4 className="text-sm font-semibold text-slate-700 mb-2">Exame Físico</h4>
                    <p className="text-sm text-slate-600 bg-slate-50 rounded-lg p-3 whitespace-pre-wrap">{selectedAttendanceRecord.physicalExamination}</p>
                  </div>
                )}

                {/* Diagnóstico e Conduta */}
                {selectedAttendanceRecord.diagnosis && (
                  <div>
                    <h4 className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                      <Stethoscope className="h-4 w-4 text-[#4a9f91]" />
                      Diagnóstico
                    </h4>
                    <p className="text-sm text-slate-600 bg-blue-50 rounded-lg p-3 whitespace-pre-wrap">{selectedAttendanceRecord.diagnosis}</p>
                  </div>
                )}

                {selectedAttendanceRecord.treatmentPlan && (
                  <div>
                    <h4 className="text-sm font-semibold text-slate-700 mb-2">Plano de Tratamento</h4>
                    <p className="text-sm text-slate-600 bg-emerald-50 rounded-lg p-3 whitespace-pre-wrap">{selectedAttendanceRecord.treatmentPlan}</p>
                  </div>
                )}

                {selectedAttendanceRecord.prescriptions && (
                  <div>
                    <h4 className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                      <Pill className="h-4 w-4 text-purple-600" />
                      Prescrição
                    </h4>
                    <p className="text-sm text-slate-600 bg-purple-50 rounded-lg p-3 whitespace-pre-wrap">{selectedAttendanceRecord.prescriptions}</p>
                  </div>
                )}

                {selectedAttendanceRecord.examRequests && (
                  <div>
                    <h4 className="text-sm font-semibold text-slate-700 mb-2">Exames Solicitados</h4>
                    <p className="text-sm text-slate-600 bg-amber-50 rounded-lg p-3 whitespace-pre-wrap">{selectedAttendanceRecord.examRequests}</p>
                  </div>
                )}

                {selectedAttendanceRecord.returnDate && (
                  <div className="flex items-center gap-2 text-sm text-slate-600">
                    <Calendar className="h-4 w-4 text-[#4a9f91]" />
                    <span>Retorno: {formatBrazilianDate(selectedAttendanceRecord.returnDate)}</span>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-12">
                <FileText className="h-12 w-12 mx-auto text-slate-300 mb-3" />
                <p className="text-slate-500">Nenhum registro de prontuário encontrado para este atendimento.</p>
              </div>
            )}
          </div>

          <div className="shrink-0 border-t bg-white p-4 flex gap-3">
            <Button 
              variant="outline"
              onClick={() => {
                if (!selectedAppointmentForProntuario || !selectedClient || !selectedAttendanceRecord) return;
                
                const doc = new jsPDF();
                const pageWidth = doc.internal.pageSize.getWidth();
                const pageHeight = doc.internal.pageSize.getHeight();
                const margin = 20;
                let y = margin;
                
                doc.setFontSize(11);
                doc.setFont("helvetica", "bold");
                doc.text("PRONTUÁRIO MÉDICO", pageWidth / 2, y, { align: "center" });
                y += 5;
                
                doc.setFontSize(7);
                doc.setFont("helvetica", "normal");
                doc.text("Documento oficial conforme Resolução CFM nº 1.638/2002", pageWidth / 2, y, { align: "center" });
                y += 8;
                
                doc.setDrawColor(0);
                doc.line(margin, y, pageWidth - margin, y);
                y += 6;
                
                doc.setFontSize(9);
                doc.setFont("helvetica", "bold");
                doc.text("IDENTIFICAÇÃO DO PACIENTE", margin, y);
                y += 5;
                
                doc.setFontSize(7);
                doc.setFont("helvetica", "normal");
                doc.text(`Nome: ${selectedClient.fullName || '-'}`, margin, y);
                y += 4;
                doc.text(`Data de Nascimento: ${selectedClient.birthDate ? formatBrazilianDate(selectedClient.birthDate) : '-'}`, margin, y);
                doc.text(`CPF: ${selectedClient.cpf || '-'}`, pageWidth / 2, y);
                y += 4;
                doc.text(`Telefone: ${selectedClient.phone || '-'}`, margin, y);
                doc.text(`RG: ${selectedClient.rg || '-'}`, pageWidth / 2, y);
                y += 6;
                
                doc.setDrawColor(200);
                doc.line(margin, y, pageWidth - margin, y);
                y += 6;
                
                doc.setFontSize(9);
                doc.setFont("helvetica", "bold");
                doc.text("DADOS DO ATENDIMENTO", margin, y);
                y += 5;
                
                doc.setFontSize(7);
                doc.setFont("helvetica", "normal");
                doc.text(`Data: ${formatBrazilianDate(selectedAppointmentForProntuario.date)}`, margin, y);
                doc.text(`Hora: ${selectedAppointmentForProntuario.time}`, pageWidth / 2, y);
                y += 4;
                doc.text(`Médico(a): ${selectedAppointmentForProntuario.doctor}`, margin, y);
                y += 4;
                doc.text(`Especialidade: ${selectedAppointmentForProntuario.specialty || '-'}`, margin, y);
                y += 6;
                
                doc.setDrawColor(200);
                doc.line(margin, y, pageWidth - margin, y);
                y += 6;
                
                doc.setFontSize(9);
                doc.setFont("helvetica", "bold");
                doc.text("SINAIS VITAIS", margin, y);
                y += 5;
                
                doc.setFontSize(7);
                doc.setFont("helvetica", "normal");
                const vitals = [
                  `PA: ${selectedAttendanceRecord.bloodPressure || '-'} mmHg`,
                  `FC: ${selectedAttendanceRecord.heartRate || '-'} bpm`,
                  `Temp: ${selectedAttendanceRecord.temperature || '-'} °C`,
                  `SpO2: ${selectedAttendanceRecord.oxygenSaturation || '-'}%`,
                ];
                doc.text(vitals.join('   |   '), margin, y);
                y += 4;
                doc.text(`Peso: ${selectedAttendanceRecord.weight || '-'} kg   |   Altura: ${selectedAttendanceRecord.height || '-'} cm`, margin, y);
                y += 6;
                
                doc.setDrawColor(200);
                doc.line(margin, y, pageWidth - margin, y);
                y += 6;
                
                doc.setFontSize(9);
                doc.setFont("helvetica", "bold");
                doc.text("ANAMNESE E EXAME CLÍNICO", margin, y);
                y += 5;
                
                doc.setFontSize(7);
                doc.setFont("helvetica", "bold");
                doc.text("Queixa Principal:", margin, y);
                y += 3;
                doc.setFont("helvetica", "normal");
                const mainComplaint = doc.splitTextToSize(selectedAttendanceRecord.mainComplaint || '-', pageWidth - margin * 2);
                doc.text(mainComplaint, margin, y);
                y += mainComplaint.length * 3 + 3;
                
                if (selectedAttendanceRecord.historyPresentIllness) {
                  doc.setFont("helvetica", "bold");
                  doc.text("História da Doença Atual:", margin, y);
                  y += 3;
                  doc.setFont("helvetica", "normal");
                  const history = doc.splitTextToSize(selectedAttendanceRecord.historyPresentIllness, pageWidth - margin * 2);
                  doc.text(history, margin, y);
                  y += history.length * 3 + 3;
                }
                
                if (selectedAttendanceRecord.physicalExamination) {
                  doc.setFont("helvetica", "bold");
                  doc.text("Exame Físico:", margin, y);
                  y += 3;
                  doc.setFont("helvetica", "normal");
                  const exam = doc.splitTextToSize(selectedAttendanceRecord.physicalExamination, pageWidth - margin * 2);
                  doc.text(exam, margin, y);
                  y += exam.length * 3 + 3;
                }
                
                if (y > pageHeight - 60) {
                  doc.addPage();
                  y = margin;
                }
                
                doc.setDrawColor(200);
                doc.line(margin, y, pageWidth - margin, y);
                y += 6;
                
                doc.setFontSize(9);
                doc.setFont("helvetica", "bold");
                doc.text("DIAGNÓSTICO E CONDUTA", margin, y);
                y += 5;
                
                doc.setFontSize(7);
                doc.setFont("helvetica", "bold");
                doc.text("Hipótese Diagnóstica:", margin, y);
                y += 3;
                doc.setFont("helvetica", "normal");
                const diagnosis = doc.splitTextToSize(selectedAttendanceRecord.diagnosis || '-', pageWidth - margin * 2);
                doc.text(diagnosis, margin, y);
                y += diagnosis.length * 3 + 3;
                
                doc.setFont("helvetica", "bold");
                doc.text("Plano Terapêutico:", margin, y);
                y += 3;
                doc.setFont("helvetica", "normal");
                const treatment = doc.splitTextToSize(selectedAttendanceRecord.treatmentPlan || '-', pageWidth - margin * 2);
                doc.text(treatment, margin, y);
                y += treatment.length * 3 + 3;
                
                if (selectedAttendanceRecord.prescriptions) {
                  doc.setFont("helvetica", "bold");
                  doc.text("Prescrição:", margin, y);
                  y += 3;
                  doc.setFont("helvetica", "normal");
                  const prescriptions = doc.splitTextToSize(selectedAttendanceRecord.prescriptions, pageWidth - margin * 2);
                  doc.text(prescriptions, margin, y);
                  y += prescriptions.length * 3 + 3;
                }
                
                if (selectedAttendanceRecord.examRequests) {
                  doc.setFont("helvetica", "bold");
                  doc.text("Exames Solicitados:", margin, y);
                  y += 3;
                  doc.setFont("helvetica", "normal");
                  const exams = doc.splitTextToSize(selectedAttendanceRecord.examRequests, pageWidth - margin * 2);
                  doc.text(exams, margin, y);
                  y += exams.length * 3 + 3;
                }
                
                if (selectedAttendanceRecord.returnDate) {
                  doc.text(`Retorno: ${formatBrazilianDate(selectedAttendanceRecord.returnDate)}`, margin, y);
                  y += 6;
                }
                
                y = pageHeight - 40;
                doc.setDrawColor(0);
                doc.line(margin + 20, y, pageWidth - margin - 20, y);
                y += 4;
                doc.setFontSize(7);
                doc.setFont("helvetica", "normal");
                doc.text("Assinatura e Carimbo do Médico(a)", pageWidth / 2, y, { align: "center" });
                y += 4;
                doc.text(`${selectedAppointmentForProntuario.doctor}`, pageWidth / 2, y, { align: "center" });
                y += 6;
                
                doc.setFontSize(6);
                doc.text(`Documento gerado em ${format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}`, pageWidth / 2, y, { align: "center" });
                
                doc.save(`prontuario_${selectedClient.fullName?.replace(/\s+/g, '_') || 'paciente'}_${format(new Date(), 'ddMMyyyy')}.pdf`);
              }}
              disabled={!selectedAttendanceRecord}
              className="flex-1 rounded-full border-[#4a9f91] text-[#4a9f91] hover:bg-[#4a9f91]/10"
            >
              <Download className="w-4 h-4 mr-2" />
              Baixar PDF
            </Button>
            <Button 
              onClick={() => setProntuarioModalOpen(false)}
              className="flex-1 bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
            >
              Fechar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}

// ============================================================================
// Portal Access Tab — admin-side management of patient portal credentials
// ============================================================================

type PortalAccessData = {
  portalEmail: string | null;
  portalUsername: string | null;
  portalAccessEnabled: boolean;
  portalEmailVerified: boolean;
  hasPassword: boolean;
  portalLastAccess: string | null;
  portalLgpdAcceptedAt: string | null;
};

function generatePassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let out = "";
  for (let i = 0; i < 10; i++) out += chars.charAt(Math.floor(Math.random() * chars.length));
  return out;
}

function PortalAccessTab({ clientId }: { clientId: string; clinicSlug: string | null }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [emailInput, setEmailInput] = useState("");
  const [usernameInput, setUsernameInput] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [revokeConfirm, setRevokeConfirm] = useState(false);

  const { data, isLoading } = useQuery<PortalAccessData>({
    queryKey: ["/api/clients", clientId, "portal-access"],
    queryFn: async () => {
      const res = await fetch(`/api/clients/${clientId}/portal-access`);
      if (!res.ok) throw new Error("Falha ao carregar acesso");
      const d = await res.json();
      setEmailInput(d.portalEmail || "");
      setUsernameInput(d.portalUsername || "");
      return d;
    },
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/clients", clientId, "portal-access"] });
    queryClient.invalidateQueries({ queryKey: ["/api/clients"] });
  };

  const updateMut = useMutation({
    mutationFn: async (body: Partial<{ portalEmail: string | null; portalUsername: string | null; portalAccessEnabled: boolean }>) => {
      const res = await fetch(`/api/clients/${clientId}/portal-access`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || "Falha ao salvar");
      return out;
    },
    onSuccess: () => { invalidate(); toast({ title: "Acesso atualizado" }); },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const resetMut = useMutation({
    mutationFn: async (password: string) => {
      const res = await fetch(`/api/clients/${clientId}/portal-access/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: password, ensureUsername: true }),
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || "Falha ao redefinir senha");
      return out;
    },
    onSuccess: () => { invalidate(); toast({ title: "Senha definida com sucesso" }); },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  const revokeMut = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/clients/${clientId}/portal-access/revoke`, { method: "POST" });
      if (!res.ok) {
        const out = await res.json().catch(() => ({}));
        throw new Error(out.error || "Falha ao revogar");
      }
      return true;
    },
    onSuccess: () => { invalidate(); setRevokeConfirm(false); setNewPassword(""); toast({ title: "Acesso revogado" }); },
    onError: (e: Error) => toast({ title: e.message, variant: "destructive" }),
  });

  if (isLoading || !data) {
    return <div className="p-6 text-sm text-slate-500">Carregando acesso ao portal...</div>;
  }

  const emailDirty = (emailInput || "") !== (data.portalEmail || "");
  const usernameDirty = (usernameInput || "") !== (data.portalUsername || "");
  const fieldsDirty = emailDirty || usernameDirty;

  const copy = (text: string) => {
    navigator.clipboard.writeText(text).then(
      () => toast({ title: "Copiado para a área de transferência" }),
      () => toast({ title: "Não foi possível copiar", variant: "destructive" }),
    );
  };

  return (
    <div className="p-6 space-y-6" data-testid="portal-access-tab">
      {/* Status */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-400 mb-1">Status do acesso</p>
            <div className="flex items-center gap-2">
              <span className={cn(
                "inline-flex h-2 w-2 rounded-full",
                data.portalAccessEnabled ? "bg-emerald-500" : "bg-slate-300"
              )} />
              <span className="text-sm font-medium text-slate-800">
                {data.portalAccessEnabled ? "Ativo" : "Desativado"}
              </span>
              {data.hasPassword ? (
                <span className="ml-2 text-xs text-emerald-600">• Senha cadastrada</span>
              ) : (
                <span className="ml-2 text-xs text-amber-600">• Sem senha</span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-2">
              Último acesso: {data.portalLastAccess ? format(new Date(data.portalLastAccess), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR }) : "—"}
            </p>
            <p className="text-xs text-slate-400">
              LGPD: {data.portalLgpdAcceptedAt ? `aceito em ${format(new Date(data.portalLgpdAcceptedAt), "dd/MM/yyyy", { locale: ptBR })}` : "não aceito"}
            </p>
          </div>
          <Button
            variant={data.portalAccessEnabled ? "outline" : "default"}
            size="sm"
            className={cn(
              "rounded-full",
              data.portalAccessEnabled ? "" : "bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
            )}
            onClick={() => updateMut.mutate({ portalAccessEnabled: !data.portalAccessEnabled })}
            disabled={updateMut.isPending}
            data-testid="button-toggle-portal-access"
          >
            {data.portalAccessEnabled ? "Desativar" : "Ativar"}
          </Button>
        </div>
      </div>

      {/* Credenciais */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-medium text-slate-800">Credenciais</h3>
            <p className="text-xs text-slate-500">E-mail e nome de usuário usados pelo paciente para entrar no portal.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label className="text-xs">E-mail do portal</Label>
            <div className="flex gap-2 mt-1">
              <Input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="paciente@exemplo.com"
                className="rounded-full"
                data-testid="input-portal-email"
              />
              {data.portalEmail && (
                <Button type="button" variant="ghost" size="icon" className="rounded-full shrink-0" onClick={() => copy(data.portalEmail!)} title="Copiar">
                  <Copy className="h-4 w-4" />
                </Button>
              )}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              {data.portalEmailVerified ? "E-mail verificado pelo paciente." : "Não verificado. Será necessário OTP no próximo acesso."}
            </p>
          </div>

          <div>
            <Label className="text-xs">Nome de usuário</Label>
            <div className="flex gap-2 mt-1">
              <Input
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value.toLowerCase().replace(/\s+/g, ""))}
                onKeyDown={(e) => { if (e.key === " ") e.preventDefault(); }}
                placeholder="ex: maria.silva"
                className="rounded-full"
                data-testid="input-portal-username"
              />
              {data.portalUsername && (
                <Button type="button" variant="ghost" size="icon" className="rounded-full shrink-0" onClick={() => copy(data.portalUsername!)} title="Copiar">
                  <Copy className="h-4 w-4" />
                </Button>
              )}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">Mínimo 3 caracteres, único por clínica.</p>
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            className="rounded-full"
            disabled={!fieldsDirty || updateMut.isPending}
            onClick={() => { setEmailInput(data.portalEmail || ""); setUsernameInput(data.portalUsername || ""); }}
          >
            Cancelar
          </Button>
          <Button
            className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
            disabled={!fieldsDirty || updateMut.isPending}
            onClick={() => updateMut.mutate({
              ...(emailDirty ? { portalEmail: emailInput.trim() || null } : {}),
              ...(usernameDirty ? { portalUsername: usernameInput.trim() || null } : {}),
            })}
            data-testid="button-save-credentials"
          >
            <Save className="h-4 w-4 mr-2" /> Salvar credenciais
          </Button>
        </div>
      </div>

      {/* Senha */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div>
          <h3 className="text-sm font-medium text-slate-800 flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#4a9f91]" /> Redefinir senha
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Use quando o paciente esquecer a senha e não conseguir recuperar pelo e-mail.
            Informe a senha temporária ao paciente por um canal seguro e oriente a trocar no primeiro acesso.
          </p>
        </div>

        <div className="flex flex-col md:flex-row gap-2">
          <div className="flex-1 relative">
            <Input
              type={showPassword ? "text" : "password"}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Mínimo 8 caracteres"
              className="rounded-full pr-20"
              data-testid="input-new-password"
            />
            <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center">
              <Button type="button" variant="ghost" size="icon" className="rounded-full h-8 w-8" onClick={() => setShowPassword((s) => !s)}>
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
              {newPassword && (
                <Button type="button" variant="ghost" size="icon" className="rounded-full h-8 w-8" onClick={() => copy(newPassword)} title="Copiar">
                  <Copy className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            className="rounded-full"
            onClick={() => { const p = generatePassword(); setNewPassword(p); setShowPassword(true); }}
            data-testid="button-generate-password"
          >
            <RefreshCw className="h-4 w-4 mr-2" /> Gerar
          </Button>
          <Button
            className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
            disabled={newPassword.length < 8 || resetMut.isPending}
            onClick={() => resetMut.mutate(newPassword)}
            data-testid="button-reset-password"
          >
            <KeyRound className="h-4 w-4 mr-2" /> Aplicar nova senha
          </Button>
        </div>
        <p className="text-[11px] text-slate-400">
          Esta ação ativa o acesso automaticamente. Se o paciente ainda não tiver um nome de usuário, geraremos um a partir do nome completo.
        </p>
      </div>

      {/* Revogar */}
      <div className="rounded-2xl border border-red-200 bg-red-50/40 p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-sm font-medium text-red-700 flex items-center gap-2">
              <Ban className="h-4 w-4" /> Revogar acesso ao portal
            </h3>
            <p className="text-xs text-red-600/80 mt-1">
              Apaga a senha e desativa o acesso. O paciente precisará passar pelo fluxo de recuperação ou
              ser reativado pela clínica para entrar novamente. Os dados do prontuário não são afetados.
            </p>
          </div>
          {!revokeConfirm ? (
            <Button
              variant="outline"
              size="sm"
              className="rounded-full border-red-300 text-red-700 hover:bg-red-100"
              onClick={() => setRevokeConfirm(true)}
              disabled={!data.hasPassword && !data.portalAccessEnabled}
              data-testid="button-revoke-portal"
            >
              Revogar
            </Button>
          ) : (
            <div className="flex gap-2 shrink-0">
              <Button variant="outline" size="sm" className="rounded-full" onClick={() => setRevokeConfirm(false)}>
                Cancelar
              </Button>
              <Button
                size="sm"
                className="rounded-full bg-red-600 hover:bg-red-700 text-white"
                disabled={revokeMut.isPending}
                onClick={() => revokeMut.mutate()}
                data-testid="button-confirm-revoke-portal"
              >
                Confirmar
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

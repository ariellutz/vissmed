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
import type { Client, InsertClient, Appointment, PatientNote, TeamMember, Convenio, AttendanceRecord } from "@shared/schema";
import { 
  Plus, Search, Users, Phone, Mail, Calendar, Edit2, Trash2, MoreVertical,
  UserCircle, ChevronRight, Heart, AlertTriangle, Clock, FileText, Activity,
  MapPin, CreditCard, X, Save, Filter, Download, Stethoscope, TrendingUp,
  UserCheck, UserX, CalendarCheck, History, Pill, Syringe, DropletIcon, ChevronDown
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
      <div className="flex flex-col h-full bg-gradient-to-br from-slate-50 to-slate-100/50">
        {/* Header */}
        <div className="flex-shrink-0 bg-white border-b border-slate-200 p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-800">Pacientes</h1>
              <p className="text-sm text-slate-500 mt-1">Gestão completa de prontuários e histórico</p>
            </div>
            <Button 
              onClick={handleOpenCreate}
              className="bg-[#17a2b8] hover:bg-[#138496] text-white rounded-full px-6 gap-2"
              data-testid="button-add-patient"
            >
              <Plus className="h-4 w-4" />
              Novo Paciente
            </Button>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-4 gap-4 mb-6">
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-slate-50 rounded-2xl p-4 border border-slate-200"
            >
              <div className="flex items-center gap-3">
                <div className="bg-slate-200 rounded-full p-2">
                  <Users className="h-5 w-5 text-slate-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-800">{kpis.total}</p>
                  <p className="text-xs text-slate-500">Total de Pacientes</p>
                </div>
              </div>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-slate-50 rounded-2xl p-4 border border-slate-200"
            >
              <div className="flex items-center gap-3">
                <div className="bg-slate-200 rounded-full p-2">
                  <UserCheck className="h-5 w-5 text-slate-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-800">{kpis.active}</p>
                  <p className="text-xs text-slate-500">Pacientes Ativos</p>
                </div>
              </div>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="bg-slate-50 rounded-2xl p-4 border border-slate-200"
            >
              <div className="flex items-center gap-3">
                <div className="bg-slate-200 rounded-full p-2">
                  <TrendingUp className="h-5 w-5 text-slate-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-800">{kpis.newThisMonth}</p>
                  <p className="text-xs text-slate-500">Novos este Mês</p>
                </div>
              </div>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="bg-slate-50 rounded-2xl p-4 border border-slate-200"
            >
              <div className="flex items-center gap-3">
                <div className="bg-slate-200 rounded-full p-2">
                  <CreditCard className="h-5 w-5 text-slate-600" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-800">{kpis.withConvenio}</p>
                  <p className="text-xs text-slate-500">Com Convênio</p>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Search and Filters */}
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por nome, telefone, CPF ou email..."
                className="pl-10 rounded-full border-slate-200"
                data-testid="input-search-patients"
              />
            </div>
            
            <Tabs value={statusFilter} onValueChange={setStatusFilter} className="bg-white rounded-full border border-slate-200">
              <TabsList className="bg-transparent p-1 gap-1">
                <TabsTrigger 
                  value="all" 
                  className="rounded-full data-[state=active]:bg-[#17a2b8] data-[state=active]:text-white"
                  data-testid="filter-all"
                >
                  Todos
                </TabsTrigger>
                <TabsTrigger 
                  value="active" 
                  className="rounded-full data-[state=active]:bg-emerald-500 data-[state=active]:text-white"
                  data-testid="filter-active"
                >
                  Ativos
                </TabsTrigger>
                <TabsTrigger 
                  value="inactive" 
                  className="rounded-full data-[state=active]:bg-slate-500 data-[state=active]:text-white"
                  data-testid="filter-inactive"
                >
                  Inativos
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </div>

        {/* Patient List */}
        <ScrollArea className="flex-1 p-6">
          {isLoading ? (
            <div className="flex items-center justify-center py-20">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-[#17a2b8]"></div>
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
                className="bg-[#17a2b8] hover:bg-[#138496] text-white rounded-full"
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
                      className="py-3 px-2 hover:bg-slate-50 transition-all cursor-pointer group border-b border-slate-100 last:border-b-0"
                      data-testid={`patient-card-${client.id}`}
                    >
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="bg-[#17a2b8] text-white text-xs font-medium">
                            {client.fullName.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-medium text-slate-700 truncate">{client.fullName}</h3>
                            <span className={cn("text-[10px]", statusInfo?.color)}>
                              {statusInfo?.label}
                            </span>
                            {client.tags && client.tags.length > 0 && (
                              <>
                                <span className="text-slate-300">|</span>
                                {client.tags.map((tag, i) => (
                                  <span key={tag} className="text-[10px] text-[#17a2b8]">
                                    {tag}{i < client.tags!.length - 1 && <span className="mx-1 text-slate-300">•</span>}
                                  </span>
                                ))}
                              </>
                            )}
                          </div>
                          
                          <div className="flex items-center gap-3 text-xs text-slate-400">
                            {client.phone && (
                              <span className="flex items-center gap-1">
                                <Phone className="h-2.5 w-2.5" />
                                {formatPhone(client.phone)}
                              </span>
                            )}
                            {age !== null && (
                              <span className="flex items-center gap-1">
                                <Calendar className="h-2.5 w-2.5" />
                                {age} anos
                              </span>
                            )}
                            {convenio && (
                              <span className="flex items-center gap-1">
                                <CreditCard className="h-2.5 w-2.5" />
                                {convenio.name}
                              </span>
                            )}
                            <span className="flex items-center gap-1">
                              <CalendarCheck className="h-2.5 w-2.5" />
                              {aptCount} consulta{aptCount !== 1 ? 's' : ''}
                            </span>
                            {lastAppointmentDate && (
                              <span className="flex items-center gap-1">
                                <Clock className="h-2.5 w-2.5" />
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
                        
                        <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-[#17a2b8] transition-colors" />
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
              <UserCircle className="h-5 w-5 text-[#17a2b8]" />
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
                      onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                      className="rounded-full"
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
                        "cursor-pointer transition-all",
                        formData.tags.includes(tag) 
                          ? "bg-[#17a2b8] hover:bg-[#138496] text-white" 
                          : "hover:border-[#17a2b8]/50"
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

          <DialogFooter className="px-6 py-4 border-t shrink-0">
            <Button variant="outline" onClick={() => setDialogOpen(false)} className="rounded-full">
              Cancelar
            </Button>
            <Button 
              onClick={handleSubmitCreate}
              disabled={createClientMutation.isPending}
              className="bg-[#17a2b8] hover:bg-[#138496] text-white rounded-full gap-2"
            >
              <Save className="h-4 w-4" />
              Cadastrar Paciente
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Patient Detail Panel */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-4xl h-[95vh] overflow-hidden flex flex-col p-0" hideCloseButton>
          {selectedClient && (
            <>
              {/* Header */}
              <div className="shrink-0 bg-slate-50 border-b p-6">
                <div className="flex items-start gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-1">
                      <h2 className="text-xl font-semibold text-slate-800">{selectedClient.fullName}</h2>
                      {selectedClient.tags && selectedClient.tags.length > 0 && (
                        <>
                          <span className="text-slate-300">|</span>
                          {selectedClient.tags.map((tag, i) => (
                            <span key={tag} className="text-[#17a2b8] text-sm">
                              {tag}{i < selectedClient.tags!.length - 1 && <span className="ml-2 text-slate-300">•</span>}
                            </span>
                          ))}
                        </>
                      )}
                    </div>
                    <div className="flex items-center gap-4 text-slate-500 text-sm">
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
                  <div className="flex gap-2">
                    {editMode ? (
                      <>
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => { setEditMode(false); populateFormFromClient(selectedClient); }}
                          className="rounded-full border-slate-200 text-slate-600 hover:bg-slate-100"
                        >
                          Cancelar
                        </Button>
                        <Button 
                          size="sm"
                          onClick={handleSaveEdit}
                          disabled={updateClientMutation.isPending}
                          className="rounded-full bg-[#17a2b8] hover:bg-[#138496] text-white"
                        >
                          <Save className="h-4 w-4 mr-1" />
                          Salvar
                        </Button>
                      </>
                    ) : activeTab === "dados" ? (
                      <Button 
                        size="sm"
                        onClick={() => setEditMode(true)}
                        className="rounded-full bg-[#17a2b8] hover:bg-[#138496] text-white"
                      >
                        <Edit2 className="h-4 w-4 mr-1" />
                        Editar
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>

              {/* Tabs */}
              <div className="shrink-0 border-b bg-white">
                <Tabs value={activeTab} onValueChange={setActiveTab}>
                  <TabsList className="bg-transparent h-12 px-6 gap-2">
                    <TabsTrigger value="dados" className="rounded-full data-[state=active]:bg-[#17a2b8]/10 data-[state=active]:text-[#17a2b8]">
                      <UserCircle className="h-4 w-4 mr-2" />
                      Dados
                    </TabsTrigger>
                    <TabsTrigger value="historico" className="rounded-full data-[state=active]:bg-[#17a2b8]/10 data-[state=active]:text-[#17a2b8]">
                      <History className="h-4 w-4 mr-2" />
                      Histórico
                    </TabsTrigger>
                    <TabsTrigger value="notas" className="rounded-full data-[state=active]:bg-[#17a2b8]/10 data-[state=active]:text-[#17a2b8]">
                      <FileText className="h-4 w-4 mr-2" />
                      Notas Clínicas
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              <ScrollArea className="flex-1 overflow-y-auto">
                {activeTab === "dados" && (
                  <div className="p-6 space-y-6">
                    {editMode ? (
                      /* Edit Form */
                      <div className="space-y-6">
                        {/* Personal Info */}
                        <div className="bg-slate-50 rounded-2xl p-4">
                          <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                            <UserCircle className="h-4 w-4" />
                            Dados Pessoais
                          </h3>
                          <div className="grid grid-cols-2 gap-4">
                            <div className="col-span-2">
                              <Label>Nome Completo</Label>
                              <Input
                                value={formData.fullName}
                                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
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
                        <div className="bg-slate-50 rounded-2xl p-4">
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
                        <div className="bg-slate-50 rounded-2xl p-4">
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

                        {/* Emergency Contact */}
                        <div className="bg-slate-50 rounded-2xl p-4">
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

                        {/* Convenio & Preferences */}
                        <div className="bg-slate-50 rounded-2xl p-4">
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

                        {/* Status & Tags */}
                        <div className="bg-slate-50 rounded-2xl p-4">
                          <h3 className="text-sm font-semibold text-slate-700 mb-3">Status e Tags</h3>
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
                                      className="h-4 w-4 rounded-full border-slate-300 data-[state=checked]:bg-[#17a2b8] data-[state=checked]:border-[#17a2b8]"
                                    />
                                    <span className="text-sm text-slate-700">{tag}</span>
                                  </label>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Notes */}
                        <div className="bg-slate-50 rounded-2xl p-4">
                          <h3 className="text-sm font-semibold text-slate-700 mb-3">Observações Gerais</h3>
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
                      <div className="grid grid-cols-2 gap-6">
                        {/* Left Column */}
                        <div className="space-y-4">
                          {/* Personal Info Card */}
                          <div className="bg-slate-50 rounded-2xl p-4">
                            <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                              <UserCircle className="h-4 w-4 text-[#17a2b8]" />
                              Dados Pessoais
                            </h3>
                            <div className="space-y-2 text-sm">
                              <div className="flex justify-between">
                                <span className="text-slate-500">Nome</span>
                                <span className="font-medium">{selectedClient.fullName}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-500">Telefone</span>
                                <span className="font-medium">{selectedClient.phone ? formatPhone(selectedClient.phone) : '-'}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-500">Email</span>
                                <span className="font-medium">{selectedClient.email || '-'}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-500">Nascimento</span>
                                <span className="font-medium">
                                  {selectedClient.birthDate ? formatBrazilianDate(selectedClient.birthDate) : '-'}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-500">Idade</span>
                                <span className="font-medium">
                                  {selectedClient.birthDate ? `${calculateAge(selectedClient.birthDate)} anos` : '-'}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-500">Sexo</span>
                                <span className="font-medium">{GENDERS.find(g => g.value === selectedClient.gender)?.label || '-'}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-500">CPF</span>
                                <span className="font-medium">{selectedClient.cpf || '-'}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-500">RG</span>
                                <span className="font-medium">{selectedClient.rg || '-'}</span>
                              </div>
                            </div>
                          </div>

                          {/* Address Card */}
                          <div className="bg-slate-50 rounded-2xl p-4">
                            <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                              <MapPin className="h-4 w-4 text-[#17a2b8]" />
                              Endereço
                            </h3>
                            <div className="space-y-2 text-sm">
                              <div className="flex justify-between">
                                <span className="text-slate-500">Endereço</span>
                                <span className="font-medium">{selectedClient.address || '-'}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-500">Cidade/Estado</span>
                                <span className="font-medium">
                                  {selectedClient.city || selectedClient.state 
                                    ? `${selectedClient.city || ''}${selectedClient.state ? ` - ${selectedClient.state}` : ''}`
                                    : '-'}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-500">CEP</span>
                                <span className="font-medium">{selectedClient.zipCode || '-'}</span>
                              </div>
                            </div>
                          </div>

                          {/* Emergency Contact */}
                          <div className="bg-red-50 rounded-2xl p-4 border border-red-100">
                            <h3 className="text-sm font-semibold text-red-700 mb-3 flex items-center gap-2">
                              <AlertTriangle className="h-4 w-4" />
                              Contato de Emergência
                            </h3>
                            <div className="space-y-2 text-sm">
                              <div className="flex justify-between">
                                <span className="text-slate-500">Nome</span>
                                <span className="font-medium">{selectedClient.emergencyContactName || '-'}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-500">Telefone</span>
                                <span className="font-medium">
                                  {selectedClient.emergencyContactPhone ? formatPhone(selectedClient.emergencyContactPhone) : '-'}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Right Column */}
                        <div className="space-y-4">
                          {/* Medical Info Card */}
                          <div className="bg-rose-50 rounded-2xl p-4 border border-rose-100">
                            <h3 className="text-sm font-semibold text-rose-700 mb-3 flex items-center gap-2">
                              <Heart className="h-4 w-4" />
                              Informações Médicas
                            </h3>
                            <div className="space-y-3">
                              <div className="flex items-center gap-2">
                                <DropletIcon className="h-4 w-4 text-red-500" />
                                <span className="text-sm">Tipo sanguíneo: <strong>{selectedClient.bloodType || '-'}</strong></span>
                              </div>
                              <div>
                                <p className="text-xs text-slate-500 mb-1">Alergias</p>
                                <div className="flex flex-wrap gap-2">
                                  {selectedClient.allergies && selectedClient.allergies.length > 0 ? (
                                    selectedClient.allergies.map((a, i) => (
                                      <span key={i} className="text-sm text-red-600">{a}</span>
                                    ))
                                  ) : (
                                    <span className="text-sm text-slate-400">Nenhuma registrada</span>
                                  )}
                                </div>
                              </div>
                              <div>
                                <p className="text-xs text-slate-500 mb-1">Condições Crônicas</p>
                                <div className="flex flex-wrap gap-2">
                                  {selectedClient.chronicConditions && selectedClient.chronicConditions.length > 0 ? (
                                    selectedClient.chronicConditions.map((c, i) => (
                                      <span key={i} className="text-sm text-amber-600">{c}</span>
                                    ))
                                  ) : (
                                    <span className="text-sm text-slate-400">Nenhuma registrada</span>
                                  )}
                                </div>
                              </div>
                              <div>
                                <p className="text-xs text-slate-500 mb-1">Medicamentos em Uso</p>
                                <div className="flex flex-wrap gap-2">
                                  {selectedClient.medications && selectedClient.medications.length > 0 ? (
                                    selectedClient.medications.map((m, i) => (
                                      <span key={i} className="text-sm text-purple-600 flex items-center gap-1">
                                        <Pill className="h-3 w-3" />
                                        {m}
                                      </span>
                                    ))
                                  ) : (
                                    <span className="text-sm text-slate-400">Nenhum registrado</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Convenio Card */}
                          <div className="bg-purple-50 rounded-2xl p-4 border border-purple-100">
                            <h3 className="text-sm font-semibold text-purple-700 mb-3 flex items-center gap-2">
                              <CreditCard className="h-4 w-4" />
                              Convênio e Preferências
                            </h3>
                            <div className="space-y-2 text-sm">
                              <div className="flex justify-between">
                                <span className="text-slate-500">Convênio</span>
                                <span className="font-medium">{getConvenio(selectedClient.convenioId)?.name || '-'}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-500">Carteirinha</span>
                                <span className="font-medium">{selectedClient.convenioNumber || '-'}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-500">Médico Preferido</span>
                                <span className="font-medium">{getPreferredDoctor(selectedClient.preferredDoctorId)?.name || '-'}</span>
                              </div>
                            </div>
                          </div>

                          {/* Notes */}
                          <div className="bg-slate-50 rounded-2xl p-4">
                            <h3 className="text-sm font-semibold text-slate-700 mb-2">Observações</h3>
                            <p className="text-sm text-slate-600 whitespace-pre-wrap">{selectedClient.notes || 'Nenhuma observação registrada.'}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === "historico" && (
                  <div className="p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-slate-800">Histórico de Consultas</h3>
                      <span className="text-base font-medium text-[#17a2b8]">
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
                                apt.status === 'no-show' ? "border-amber-500" : "border-[#17a2b8]"
                              )} />
                              <div 
                                className={cn(
                                  "bg-white rounded-xl border border-slate-200 p-4 hover:shadow-sm transition-shadow",
                                  apt.status === 'completed' && "cursor-pointer hover:border-[#17a2b8]"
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
                                    <p className="font-medium text-slate-800">
                                      {formatBrazilianDate(apt.date)} às {apt.time}
                                    </p>
                                    <p className="text-sm text-slate-500">
                                      {apt.doctor} - {apt.specialty || apt.type}
                                    </p>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs text-slate-400">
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
                                  <p className="text-sm text-slate-500 mt-2 pt-2 border-t border-slate-100">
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
                      <h3 className="text-lg font-semibold text-slate-800">Notas Clínicas</h3>
                      <div className="flex items-center gap-2">
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button 
                              variant="ghost" 
                              size="icon"
                              className="rounded-full text-slate-500 hover:text-[#17a2b8]"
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
                          className="bg-[#17a2b8] hover:bg-[#138496] text-white rounded-full gap-2"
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
                            <div key={note.id} className="bg-white rounded-xl border border-slate-200 p-4">
                              <div className="flex items-start justify-between">
                                <div className="flex items-start gap-3">
                                  <div className={cn("p-2 rounded-full", noteType.color)}>
                                    <NoteIcon className="h-4 w-4" />
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-2 mb-1">
                                      <h4 className="font-medium text-slate-800">{note.title || noteType.label}</h4>
                                      <span className="text-xs text-slate-500">{noteType.label}</span>
                                    </div>
                                    <p className="text-sm text-slate-600 whitespace-pre-wrap">{note.content}</p>
                                    <p className="text-xs text-slate-400 mt-2">
                                      {note.doctorName && `${note.doctorName} • `}
                                      {format(new Date(note.createdAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                                    </p>
                                  </div>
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
              <FileText className="h-5 w-5 text-[#17a2b8]" />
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
              className="bg-[#17a2b8] hover:bg-[#138496] text-white rounded-full"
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

      {/* Prontuário View Modal */}
      <Dialog open={prontuarioModalOpen} onOpenChange={(open) => {
        setProntuarioModalOpen(open);
        if (!open) setSelectedAppointmentForProntuario(null);
      }}>
        <DialogContent className="sm:max-w-[600px] max-h-[85vh] overflow-hidden flex flex-col p-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-[#17a2b8]" />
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
                    <Activity className="h-4 w-4 text-[#17a2b8]" />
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
                      <Stethoscope className="h-4 w-4 text-[#17a2b8]" />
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
                    <Calendar className="h-4 w-4 text-[#17a2b8]" />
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
              className="flex-1 rounded-full border-[#17a2b8] text-[#17a2b8] hover:bg-[#17a2b8]/10"
            >
              <Download className="w-4 h-4 mr-2" />
              Baixar PDF
            </Button>
            <Button 
              onClick={() => setProntuarioModalOpen(false)}
              className="flex-1 bg-[#17a2b8] hover:bg-[#138496] text-white rounded-full"
            >
              Fechar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}

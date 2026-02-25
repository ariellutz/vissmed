import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { format, startOfMonth, endOfMonth, subMonths, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import AdminLayout from "@/components/layout/admin-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose, DialogDescription } from "@/components/ui/dialog";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import type { Convenio, InsertConvenio, Appointment, TeamMember } from "@shared/schema";
import { 
  Plus, 
  Search, 
  ShieldCheck,
  Percent, 
  Phone, 
  Mail, 
  Edit2, 
  Trash2, 
  MoreVertical,
  Building2,
  X,
  Check,
  AlertTriangle,
  MapPin,
  FileText,
  Hash,
  User,
  Calendar as CalendarIcon,
  ClipboardList,
  Clock,
  Download,
  Lock
} from "lucide-react";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel } from "@/components/ui/alert-dialog";
import jsPDF from "jspdf";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface ConvenioFormData {
  name: string;
  code: string;
  discountPercentage: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  address: string;
  notes: string;
  isActive: boolean;
}

const initialFormData: ConvenioFormData = {
  name: "",
  code: "",
  discountPercentage: "0",
  contactName: "",
  contactPhone: "",
  contactEmail: "",
  address: "",
  notes: "",
  isActive: true,
};

// Component to fetch and display usage count for a convenio
function ConvenioUsageCount({ convenioId }: { convenioId: string }) {
  const { data } = useQuery<{ count: number }>({
    queryKey: ['/api/convenios', convenioId, 'usage-count'],
    queryFn: async () => {
      const res = await fetch(`/api/convenios/${convenioId}/usage-count`);
      if (!res.ok) return { count: 0 };
      return res.json();
    },
  });
  
  return (
    <div className="flex items-center gap-2 text-gray-500 text-sm">
      <ClipboardList className="w-4 h-4" />
      <span>{data?.count || 0} atendimentos</span>
    </div>
  );
}

export default function ConveniosPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isUsageModalOpen, setIsUsageModalOpen] = useState(false);
  const [selectedConvenio, setSelectedConvenio] = useState<Convenio | null>(null);
  const [formData, setFormData] = useState<ConvenioFormData>(initialFormData);
  const [usageDateRange, setUsageDateRange] = useState<{ start: Date; end: Date }>({
    start: startOfMonth(new Date()),
    end: endOfMonth(new Date()),
  });
  
  const [limitModalOpen, setLimitModalOpen] = useState(false);
  const [limitModalInfo, setLimitModalInfo] = useState<{ message: string; limit: number; current: number } | null>(null);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: clinicSettings } = useQuery<{ maxConvenios?: number; planTier?: string }>({
    queryKey: ['/api/clinic-settings'],
    queryFn: async () => {
      const res = await fetch('/api/clinic-settings');
      if (!res.ok) return {};
      return res.json();
    }
  });

  const { data: convenios = [], isLoading } = useQuery<Convenio[]>({
    queryKey: ["/api/convenios"],
    queryFn: async () => {
      const res = await fetch('/api/convenios');
      if (!res.ok) throw new Error("Failed to fetch convenios");
      return res.json();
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

  const createMutation = useMutation({
    mutationFn: async (data: InsertConvenio) => {
      const response = await fetch("/api/convenios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        if (errorData.error === 'PLAN_LIMIT_REACHED') {
          throw { planLimit: true, ...errorData };
        }
        throw new Error("Failed to create convenio");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/convenios"] });
      toast({ title: "Convênio cadastrado com sucesso!" });
      handleCloseModal();
    },
    onError: (error: any) => {
      if (error?.planLimit) {
        handleCloseModal();
        setLimitModalInfo({ message: error.message, limit: error.limit, current: error.current });
        setLimitModalOpen(true);
      } else {
        toast({ title: "Erro ao cadastrar convênio", variant: "destructive" });
      }
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<InsertConvenio> }) => {
      const response = await fetch(`/api/convenios/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error("Failed to update convenio");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/convenios"] });
      toast({ title: "Convênio atualizado com sucesso!" });
      handleCloseModal();
    },
    onError: () => {
      toast({ title: "Erro ao atualizar convênio", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/convenios/${id}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Failed to delete convenio");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/convenios"] });
      toast({ title: "Convênio removido com sucesso!" });
      setIsDeleteModalOpen(false);
      setSelectedConvenio(null);
    },
    onError: () => {
      toast({ title: "Erro ao remover convênio", variant: "destructive" });
    },
  });

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedConvenio(null);
    setFormData(initialFormData);
  };

  const handleOpenCreateModal = () => {
    const maxConv = clinicSettings?.maxConvenios ?? 999;
    const activeCount = convenios.filter(c => c.isActive).length;
    if (maxConv < 999 && activeCount >= maxConv) {
      const planName = clinicSettings?.planTier === 'basic' ? 'Básico' : clinicSettings?.planTier === 'premium' ? 'Premium' : 'Enterprise';
      setLimitModalInfo({
        message: `Limite de convênios atingido. Seu plano ${planName} permite no máximo ${maxConv} convênio(s).`,
        limit: maxConv,
        current: activeCount
      });
      setLimitModalOpen(true);
      return;
    }
    setFormData(initialFormData);
    setSelectedConvenio(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (convenio: Convenio) => {
    setSelectedConvenio(convenio);
    setFormData({
      name: convenio.name,
      code: convenio.code || "",
      discountPercentage: convenio.discountPercentage || "0",
      contactName: convenio.contactName || "",
      contactPhone: convenio.contactPhone || "",
      contactEmail: convenio.contactEmail || "",
      address: convenio.address || "",
      notes: convenio.notes || "",
      isActive: convenio.isActive,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = () => {
    if (!formData.name.trim()) {
      toast({ title: "Nome do convênio é obrigatório", variant: "destructive" });
      return;
    }

    const data: InsertConvenio = {
      name: formData.name,
      code: formData.code || null,
      discountPercentage: formData.discountPercentage,
      contactName: formData.contactName || null,
      contactPhone: formData.contactPhone || null,
      contactEmail: formData.contactEmail || null,
      address: formData.address || null,
      notes: formData.notes || null,
      isActive: formData.isActive,
    };

    if (selectedConvenio) {
      updateMutation.mutate({ id: selectedConvenio.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  // Query for convenio appointments (for usage modal)
  const { data: convenioAppointments = [], isLoading: loadingAppointments } = useQuery<Appointment[]>({
    queryKey: ['/api/convenios', selectedConvenio?.id, 'appointments', format(usageDateRange.start, 'yyyy-MM-dd'), format(usageDateRange.end, 'yyyy-MM-dd')],
    queryFn: async () => {
      if (!selectedConvenio) return [];
      const startDate = format(usageDateRange.start, 'yyyy-MM-dd');
      const endDate = format(usageDateRange.end, 'yyyy-MM-dd');
      const res = await fetch(`/api/convenios/${selectedConvenio.id}/appointments?startDate=${startDate}&endDate=${endDate}`);
      if (!res.ok) throw new Error("Failed to fetch appointments");
      return res.json();
    },
    enabled: !!selectedConvenio && isUsageModalOpen,
  });

  const handleOpenUsageModal = (convenio: Convenio) => {
    setSelectedConvenio(convenio);
    setUsageDateRange({
      start: startOfMonth(new Date()),
      end: endOfMonth(new Date()),
    });
    setIsUsageModalOpen(true);
  };

  const handleCloseUsageModal = () => {
    setIsUsageModalOpen(false);
    setSelectedConvenio(null);
  };

  const filteredConvenios = convenios.filter((convenio) =>
    convenio.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (convenio.code && convenio.code.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const activeCount = convenios.filter(c => c.isActive).length;
  const inactiveCount = convenios.filter(c => !c.isActive).length;

  return (
    <AdminLayout>
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-sm md:text-2xl font-bold text-[#5e6776] flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 md:h-6 md:w-6 text-[#4a9f91]" />
                Convênios
              </h1>
            </div>
            
            <Button
              onClick={handleOpenCreateModal}
              className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full px-6"
              data-testid="button-add-convenio"
            >
              <Plus className="w-4 h-4 mr-2" />
              Novo Convênio
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl p-6"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-[#4a9f91]/10 flex items-center justify-center">
                  <ShieldCheck className="w-6 h-6 text-[#4a9f91]" />
                </div>
                <div>
                  <p className="text-gray-500 text-sm">Total de Convênios</p>
                  <p className="text-3xl font-bold text-gray-800" data-testid="text-total-convenios">
                    {convenios.length}
                  </p>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="rounded-2xl p-6"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-[#4a9f91]/10 flex items-center justify-center">
                  <Check className="w-6 h-6 text-[#4a9f91]" />
                </div>
                <div>
                  <p className="text-gray-500 text-sm">Ativos</p>
                  <p className="text-3xl font-bold text-gray-800" data-testid="text-active-convenios">
                    {activeCount}
                  </p>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="rounded-2xl p-6"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-[#4a9f91]/10 flex items-center justify-center">
                  <X className="w-6 h-6 text-[#4a9f91]" />
                </div>
                <div>
                  <p className="text-gray-500 text-sm">Inativos</p>
                  <p className="text-3xl font-bold text-gray-800" data-testid="text-inactive-convenios">
                    {inactiveCount}
                  </p>
                </div>
              </div>
            </motion.div>
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
            <div className="flex flex-col md:flex-row gap-4 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <Input
                  placeholder="Buscar convênios..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 bg-gray-50 border-gray-300 text-gray-800 placeholder:text-gray-400 rounded-full focus:border-[#4a9f91] focus:ring-[#4a9f91]"
                  data-testid="input-search-convenios"
                />
              </div>
            </div>

            {isLoading ? (
              <div className="flex items-center justify-center py-20">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#4a9f91]" />
              </div>
            ) : filteredConvenios.length === 0 ? (
              <div className="text-center py-20">
                <ShieldCheck className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500 text-lg">Nenhum convênio encontrado</p>
                <p className="text-gray-400 text-sm mt-1">
                  {searchQuery ? "Tente ajustar sua busca" : "Clique em 'Novo Convênio' para adicionar"}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <AnimatePresence>
                  {filteredConvenios.map((convenio, index) => (
                    <motion.div
                      key={convenio.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ delay: index * 0.05 }}
                      onClick={() => handleOpenUsageModal(convenio)}
                      className={cn(
                        "relative bg-white border rounded-2xl p-5 group hover:border-[#4a9f91] hover:shadow-md transition-all duration-300 cursor-pointer",
                        convenio.isActive ? "border-gray-200" : "border-gray-200 opacity-75"
                      )}
                      data-testid={`card-convenio-${convenio.id}`}
                    >
                      <div className="absolute top-3 right-3" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-full"
                              data-testid={`button-menu-convenio-${convenio.id}`}
                            >
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            className="bg-white border-gray-200 text-gray-700"
                          >
                            <DropdownMenuItem
                              onClick={() => handleOpenEditModal(convenio)}
                              className="hover:bg-gray-100 cursor-pointer"
                              data-testid={`button-edit-convenio-${convenio.id}`}
                            >
                              <Edit2 className="w-4 h-4 mr-2" />
                              Editar
                            </DropdownMenuItem>
                            <DropdownMenuSeparator className="bg-gray-200" />
                            <DropdownMenuItem
                              onClick={() => {
                                setSelectedConvenio(convenio);
                                setIsDeleteModalOpen(true);
                              }}
                              className="text-red-500 hover:bg-red-50 cursor-pointer"
                              data-testid={`button-delete-convenio-${convenio.id}`}
                            >
                              <Trash2 className="w-4 h-4 mr-2" />
                              Excluir
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>

                      <div className="flex items-start gap-4">
                        <div
                          className={cn(
                            "w-14 h-14 rounded-2xl flex items-center justify-center shrink-0",
                            convenio.isActive ? "bg-[#4a9f91]/10" : "bg-gray-100"
                          )}
                        >
                          <ShieldCheck
                            className={cn(
                              "w-7 h-7",
                              convenio.isActive ? "text-[#4a9f91]" : "text-gray-400"
                            )}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="text-gray-800 font-semibold text-lg truncate" data-testid={`text-name-convenio-${convenio.id}`}>
                            {convenio.name}
                          </h3>
                          {convenio.code && (
                            <p className="text-gray-500 text-sm flex items-center gap-1 mt-1">
                              <Hash className="w-3 h-3" />
                              {convenio.code}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-gray-500 text-sm flex items-center gap-1">
                            <Percent className="w-4 h-4" />
                            Desconto
                          </span>
                          <span className="text-[#4a9f91] font-bold text-lg" data-testid={`text-discount-convenio-${convenio.id}`}>
                            {convenio.discountPercentage}%
                          </span>
                        </div>

                        {convenio.contactName && (
                          <div className="flex items-center gap-2 text-gray-500 text-sm">
                            <User className="w-4 h-4" />
                            <span className="truncate">{convenio.contactName}</span>
                          </div>
                        )}

                        {convenio.contactPhone && (
                          <div className="flex items-center gap-2 text-gray-500 text-sm">
                            <Phone className="w-4 h-4" />
                            <span>{convenio.contactPhone}</span>
                          </div>
                        )}

                        {convenio.contactEmail && (
                          <div className="flex items-center gap-2 text-gray-500 text-sm">
                            <Mail className="w-4 h-4" />
                            <span className="truncate">{convenio.contactEmail}</span>
                          </div>
                        )}

                        <ConvenioUsageCount convenioId={convenio.id} />
                      </div>

                      </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>
        </div>
      </div>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="bg-white border-gray-200 text-gray-800 max-w-2xl max-h-[90vh] flex flex-col p-0">
          <DialogHeader className="p-6 pb-4 border-b border-gray-200 shrink-0">
            <DialogTitle className="text-xl font-bold flex items-center gap-2 text-gray-800">
              <ShieldCheck className="w-6 h-6 text-[#4a9f91]" />
              {selectedConvenio ? "Editar Convênio" : "Novo Convênio"}
            </DialogTitle>
          </DialogHeader>

          <ScrollArea className="flex-1 overflow-y-auto">
            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <Label className="text-gray-600 flex items-center gap-2 mb-2">
                    <Building2 className="w-4 h-4" />
                    Nome do Convênio *
                  </Label>
                  <Input
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Ex: Unimed, Bradesco Saúde..."
                    className="bg-gray-50 border-gray-300 text-gray-800 rounded-full focus:border-[#4a9f91] focus:ring-[#4a9f91]"
                    data-testid="input-convenio-name"
                  />
                </div>

                <div>
                  <Label className="text-gray-600 flex items-center gap-2 mb-2">
                    <Hash className="w-4 h-4" />
                    Código
                  </Label>
                  <Input
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    placeholder="Código interno"
                    className="bg-gray-50 border-gray-300 text-gray-800 rounded-full focus:border-[#4a9f91] focus:ring-[#4a9f91]"
                    data-testid="input-convenio-code"
                  />
                </div>

                <div>
                  <Label className="text-gray-600 flex items-center gap-2 mb-2">
                    <Percent className="w-4 h-4" />
                    Desconto (%)
                  </Label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={formData.discountPercentage}
                    onChange={(e) => setFormData({ ...formData, discountPercentage: e.target.value })}
                    placeholder="0"
                    className="bg-gray-50 border-gray-300 text-gray-800 rounded-full focus:border-[#4a9f91] focus:ring-[#4a9f91]"
                    data-testid="input-convenio-discount"
                  />
                </div>
              </div>

              <div className="border-t border-gray-200 pt-6">
                <h3 className="text-gray-800 font-semibold mb-4">Informações de Contato</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-gray-600 flex items-center gap-2 mb-2">
                      <User className="w-4 h-4" />
                      Nome do Contato
                    </Label>
                    <Input
                      value={formData.contactName}
                      onChange={(e) => setFormData({ ...formData, contactName: e.target.value })}
                      placeholder="Nome do responsável"
                      className="bg-gray-50 border-gray-300 text-gray-800 rounded-full focus:border-[#4a9f91] focus:ring-[#4a9f91]"
                      data-testid="input-convenio-contact-name"
                    />
                  </div>

                  <div>
                    <Label className="text-gray-600 flex items-center gap-2 mb-2">
                      <Phone className="w-4 h-4" />
                      Telefone
                    </Label>
                    <Input
                      value={formData.contactPhone}
                      onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                      placeholder="(00) 00000-0000"
                      className="bg-gray-50 border-gray-300 text-gray-800 rounded-full focus:border-[#4a9f91] focus:ring-[#4a9f91]"
                      data-testid="input-convenio-contact-phone"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <Label className="text-gray-600 flex items-center gap-2 mb-2">
                      <Mail className="w-4 h-4" />
                      Email
                    </Label>
                    <Input
                      type="email"
                      value={formData.contactEmail}
                      onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                      placeholder="contato@convenio.com.br"
                      className="bg-gray-50 border-gray-300 text-gray-800 rounded-full focus:border-[#4a9f91] focus:ring-[#4a9f91]"
                      data-testid="input-convenio-contact-email"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <Label className="text-gray-600 flex items-center gap-2 mb-2">
                      <MapPin className="w-4 h-4" />
                      Endereço
                    </Label>
                    <Input
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      placeholder="Endereço completo"
                      className="bg-gray-50 border-gray-300 text-gray-800 rounded-full focus:border-[#4a9f91] focus:ring-[#4a9f91]"
                      data-testid="input-convenio-address"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-gray-200 pt-6">
                <Label className="text-gray-600 flex items-center gap-2 mb-2">
                  <FileText className="w-4 h-4" />
                  Observações
                </Label>
                <Textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Informações adicionais sobre o convênio..."
                  rows={3}
                  className="bg-gray-50 border-gray-300 text-gray-800 rounded-xl focus:border-[#4a9f91] focus:ring-[#4a9f91]"
                  data-testid="input-convenio-notes"
                />
              </div>

              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-200">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center",
                    formData.isActive ? "bg-green-100" : "bg-gray-200"
                  )}>
                    {formData.isActive ? (
                      <Check className="w-5 h-5 text-green-600" />
                    ) : (
                      <X className="w-5 h-5 text-gray-500" />
                    )}
                  </div>
                  <div>
                    <p className="text-gray-800 font-medium">Status do Convênio</p>
                    <p className="text-gray-500 text-sm">
                      {formData.isActive ? "Convênio ativo e disponível" : "Convênio inativo"}
                    </p>
                  </div>
                </div>
                <Switch
                  checked={formData.isActive}
                  onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
                  className="data-[state=checked]:bg-[#4a9f91]"
                  data-testid="switch-convenio-active"
                />
              </div>
            </div>
          </ScrollArea>

          <DialogFooter className="p-6 pt-4 border-t border-gray-200 shrink-0 flex gap-3 sm:flex-row">
            <DialogClose asChild>
              <Button
                variant="outline"
                className="flex-1 border-gray-300 text-gray-600 hover:bg-gray-100 rounded-full"
                data-testid="button-cancel-convenio"
              >
                Cancelar
              </Button>
            </DialogClose>
            <Button
              onClick={handleSubmit}
              disabled={createMutation.isPending || updateMutation.isPending}
              className="flex-1 bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
              data-testid="button-save-convenio"
            >
              {(createMutation.isPending || updateMutation.isPending) ? (
                <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white mr-2" />
              ) : null}
              {selectedConvenio ? "Salvar Alterações" : "Cadastrar Convênio"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isDeleteModalOpen} onOpenChange={setIsDeleteModalOpen}>
        <DialogContent className="bg-white border-gray-200 text-gray-800 max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2 text-gray-800">
              <AlertTriangle className="w-6 h-6 text-red-500" />
              Confirmar Exclusão
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-gray-600">
              Tem certeza que deseja excluir o convênio{" "}
              <span className="text-gray-800 font-semibold">{selectedConvenio?.name}</span>?
            </p>
            <p className="text-red-500 text-sm mt-2">
              Esta ação não pode ser desfeita.
            </p>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button
                variant="outline"
                className="border-gray-300 text-gray-600 hover:bg-gray-100 rounded-full"
                data-testid="button-cancel-delete"
              >
                Cancelar
              </Button>
            </DialogClose>
            <Button
              onClick={() => selectedConvenio && deleteMutation.mutate(selectedConvenio.id)}
              disabled={deleteMutation.isPending}
              className="bg-red-500 hover:bg-red-600 text-white rounded-full"
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? (
                <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white mr-2" />
              ) : null}
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Usage Details Modal */}
      <Dialog open={isUsageModalOpen} onOpenChange={(open) => !open && handleCloseUsageModal()}>
        <DialogContent className="bg-white border-gray-200 text-gray-800 max-w-2xl max-h-[85vh] flex flex-col p-0">
          <DialogHeader className="px-4 sm:px-6 py-3 sm:py-4 border-b border-gray-200 shrink-0">
            <DialogTitle className="text-base sm:text-xl font-bold flex items-center gap-2 text-gray-800">
              <ClipboardList className="w-5 h-5 sm:w-6 sm:h-6 text-[#4a9f91]" />
              Atendimentos - {selectedConvenio?.name}
            </DialogTitle>
          </DialogHeader>

          <div className="px-4 sm:px-6 py-3 sm:pb-4 border-b border-gray-200 shrink-0">
            <Label className="text-gray-600 mb-2 block text-xs sm:text-sm">Período</Label>
            <div className="flex gap-2 sm:gap-3 items-center">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start text-left font-normal rounded-full border-gray-300 text-xs sm:text-sm h-8 sm:h-10" data-testid="button-usage-start-date">
                    <CalendarIcon className="mr-1.5 sm:mr-2 h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    {format(usageDateRange.start, "dd/MM/yyyy", { locale: ptBR })}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 bg-white" align="start">
                  <Calendar
                    mode="single"
                    selected={usageDateRange.start}
                    onSelect={(date) => date && setUsageDateRange(prev => ({ ...prev, start: date }))}
                    locale={ptBR}
                  />
                </PopoverContent>
              </Popover>
              <span className="text-gray-500 text-xs sm:text-sm shrink-0">até</span>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start text-left font-normal rounded-full border-gray-300 text-xs sm:text-sm h-8 sm:h-10" data-testid="button-usage-end-date">
                    <CalendarIcon className="mr-1.5 sm:mr-2 h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    {format(usageDateRange.end, "dd/MM/yyyy", { locale: ptBR })}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 bg-white" align="start">
                  <Calendar
                    mode="single"
                    selected={usageDateRange.end}
                    onSelect={(date) => date && setUsageDateRange(prev => ({ ...prev, end: date }))}
                    locale={ptBR}
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="flex gap-2 mt-3 items-center">
              <Select
                onValueChange={(value) => {
                  if (value === "current") {
                    setUsageDateRange({
                      start: startOfMonth(new Date()),
                      end: endOfMonth(new Date()),
                    });
                  } else if (value === "previous") {
                    setUsageDateRange({
                      start: startOfMonth(subMonths(new Date(), 1)),
                      end: endOfMonth(subMonths(new Date(), 1)),
                    });
                  } else if (value === "last3") {
                    setUsageDateRange({
                      start: startOfMonth(subMonths(new Date(), 2)),
                      end: endOfMonth(new Date()),
                    });
                  }
                }}
                data-testid="select-period-preset"
              >
                <SelectTrigger className="flex-1 rounded-full border-gray-300 text-gray-600 text-[10px] sm:text-xs h-7 sm:h-8">
                  <SelectValue placeholder="Período rápido" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="current">Este mês</SelectItem>
                  <SelectItem value="previous">Mês anterior</SelectItem>
                  <SelectItem value="last3">Últimos 3 meses</SelectItem>
                </SelectContent>
              </Select>
              <Button
                variant="outline"
                size="sm"
                className="flex-1 rounded-full border-[#4a9f91] text-[#4a9f91] hover:bg-[#4a9f91]/10 text-[10px] sm:text-xs h-7 sm:h-8 px-2 sm:px-3"
                onClick={() => {
                  if (!selectedConvenio || convenioAppointments.length === 0) return;
                  
                  const discountPct = selectedConvenio.discountPercentage ? parseFloat(selectedConvenio.discountPercentage) : 0;
                  let totalCovered = 0;
                  let totalClinic = 0;
                  
                  const appointmentsWithValues = convenioAppointments.map((appointment) => {
                    const doctor = teamMembers.find(m => m.name === appointment.doctor);
                    const originalPrice = doctor?.consultationPrice ? parseFloat(doctor.consultationPrice) : 0;
                    const coveredByConvenio = originalPrice * (discountPct / 100);
                    const paidByPatient = originalPrice - coveredByConvenio;
                    totalCovered += coveredByConvenio;
                    totalClinic += paidByPatient;
                    return { ...appointment, originalPrice, coveredByConvenio, paidByPatient };
                  });
                  
                  const doc = new jsPDF();
                  const pageWidth = doc.internal.pageSize.getWidth();
                  
                  doc.setFontSize(18);
                  doc.setFont("helvetica", "bold");
                  doc.text(`Relatório - ${selectedConvenio.name}`, pageWidth / 2, 20, { align: "center" });
                  
                  doc.setFontSize(10);
                  doc.setFont("helvetica", "normal");
                  doc.text(`Período: ${format(usageDateRange.start, "dd/MM/yyyy", { locale: ptBR })} até ${format(usageDateRange.end, "dd/MM/yyyy", { locale: ptBR })}`, pageWidth / 2, 28, { align: "center" });
                  
                  let y = 45;
                  
                  doc.setFontSize(12);
                  doc.setFont("helvetica", "bold");
                  doc.text("Resumo", 14, y);
                  y += 8;
                  
                  doc.setFontSize(10);
                  doc.setFont("helvetica", "normal");
                  doc.text(`Total de atendimentos: ${convenioAppointments.length}`, 14, y);
                  y += 6;
                  doc.text(`Desconto do convênio: ${discountPct}%`, 14, y);
                  y += 6;
                  doc.text(`Total coberto pelo convênio: R$ ${totalCovered.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, 14, y);
                  y += 6;
                  doc.text(`Total pago na clínica: R$ ${totalClinic.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, 14, y);
                  y += 12;
                  
                  doc.setFontSize(12);
                  doc.setFont("helvetica", "bold");
                  doc.text("Atendimentos", 14, y);
                  y += 8;
                  
                  doc.setFontSize(9);
                  doc.setFont("helvetica", "bold");
                  doc.text("Paciente", 14, y);
                  doc.text("Carteirinha", 55, y);
                  doc.text("Data", 95, y);
                  doc.text("Médico", 120, y);
                  doc.text("Valor", 165, y);
                  doc.text("Coberto", 185, y);
                  y += 6;
                  
                  doc.setFont("helvetica", "normal");
                  appointmentsWithValues.forEach((apt) => {
                    if (y > 270) {
                      doc.addPage();
                      y = 20;
                    }
                    doc.text(apt.patientName.substring(0, 18), 14, y);
                    doc.text(apt.convenioNumber || "-", 55, y);
                    doc.text(format(parseISO(apt.date), "dd/MM/yyyy", { locale: ptBR }), 95, y);
                    doc.text(apt.doctor.substring(0, 18), 120, y);
                    doc.text(`R$ ${apt.originalPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, 165, y);
                    doc.text(`R$ ${apt.coveredByConvenio.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, 185, y);
                    y += 5;
                  });
                  
                  doc.save(`relatorio_${selectedConvenio.name.replace(/\s+/g, '_')}_${format(new Date(), 'ddMMyyyy')}.pdf`);
                }}
                disabled={convenioAppointments.length === 0}
                data-testid="button-download-report"
              >
                <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1" />
                Baixar PDF
              </Button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto">
            <div className="px-4 sm:px-6 py-4 sm:py-6">
              {loadingAppointments ? (
                <div className="flex items-center justify-center py-10">
                  <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-[#4a9f91]" />
                </div>
              ) : convenioAppointments.length === 0 ? (
                <div className="text-center py-10">
                  <ClipboardList className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500">Nenhum atendimento encontrado no período</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {(() => {
                    const discountPct = selectedConvenio?.discountPercentage ? parseFloat(selectedConvenio.discountPercentage) : 0;
                    let totalCovered = 0;
                    let totalClinic = 0;
                    
                    const appointmentsWithValues = convenioAppointments.map((appointment) => {
                      const doctor = teamMembers.find(m => m.name === appointment.doctor);
                      const originalPrice = doctor?.consultationPrice ? parseFloat(doctor.consultationPrice) : 0;
                      const coveredByConvenio = originalPrice * (discountPct / 100);
                      const paidByPatient = originalPrice - coveredByConvenio;
                      totalCovered += coveredByConvenio;
                      totalClinic += paidByPatient;
                      return { ...appointment, originalPrice, coveredByConvenio, paidByPatient };
                    });
                    
                    return (
                      <>
                        <div className="p-3 sm:p-4 bg-[#4a9f91]/10 rounded-xl border border-[#4a9f91]/20 mb-4">
                          <div className="grid grid-cols-2 gap-3 sm:gap-4">
                            <div>
                              <p className="text-[10px] sm:text-xs text-gray-500">Atendimentos</p>
                              <p className="text-sm sm:text-lg font-bold text-gray-800">{convenioAppointments.length}</p>
                            </div>
                            <div>
                              <p className="text-[10px] sm:text-xs text-gray-500">Desconto do Convênio</p>
                              <p className="text-sm sm:text-lg font-bold text-[#4a9f91]">{discountPct}%</p>
                            </div>
                            <div>
                              <p className="text-[10px] sm:text-xs text-gray-500">Total coberto pelo convênio</p>
                              <p className="text-sm sm:text-lg font-bold text-emerald-600">
                                R$ {totalCovered.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                              </p>
                            </div>
                            <div>
                              <p className="text-[10px] sm:text-xs text-gray-500">Total pago na clínica</p>
                              <p className="text-sm sm:text-lg font-bold text-gray-800">
                                R$ {totalClinic.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                              </p>
                            </div>
                          </div>
                        </div>
                        
                        {appointmentsWithValues.map((appointment) => (
                          <div
                            key={appointment.id}
                            className="p-3 sm:p-4 bg-gray-50 rounded-xl border border-gray-200"
                            data-testid={`card-usage-appointment-${appointment.id}`}
                          >
                            <div className="flex items-start justify-between">
                              <div>
                                <p className="font-medium text-gray-800 text-xs sm:text-base">{appointment.patientName}</p>
                                <p className="text-[10px] sm:text-sm text-gray-500 flex items-center gap-1 mt-1">
                                  <CalendarIcon className="w-3 h-3" />
                                  {format(parseISO(appointment.date), "dd/MM/yyyy", { locale: ptBR })}
                                  <Clock className="w-3 h-3 ml-1 sm:ml-2" />
                                  {appointment.time}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="text-[10px] sm:text-sm text-gray-600">{appointment.doctor}</p>
                                <p className="text-[10px] sm:text-xs text-gray-400">
                                  {appointment.type === 'consultation' ? 'Consulta' : 
                                   appointment.type === 'follow-up' ? 'Retorno' : 
                                   appointment.type === 'exam' ? 'Exame' : appointment.type}
                                </p>
                              </div>
                            </div>
                            <div className="mt-2 sm:mt-3 pt-2 sm:pt-3 border-t border-gray-200 flex items-center justify-between text-[10px] sm:text-sm">
                              <div>
                                <span className="text-gray-500">Valor original:</span>
                                <span className="font-medium text-gray-700 ml-1">
                                  R$ {appointment.originalPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                </span>
                              </div>
                              <div>
                                <span className="text-gray-500">Coberto:</span>
                                <span className="font-medium text-emerald-600 ml-1">
                                  R$ {appointment.coveredByConvenio.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                </span>
                              </div>
                            </div>
                            {appointment.convenioNumber && (
                              <p className="text-[10px] sm:text-xs text-gray-500 mt-1.5 sm:mt-2">
                                Carteirinha: {appointment.convenioNumber}
                              </p>
                            )}
                          </div>
                        ))}
                      </>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>

          <DialogFooter className="px-4 sm:px-6 py-3 sm:py-4 border-t border-gray-200 shrink-0 flex gap-2 sm:gap-3 sm:flex-row">
            <Button
              variant="outline"
              onClick={handleCloseUsageModal}
              className="flex-1 border-gray-300 text-gray-600 hover:bg-gray-100 rounded-full text-xs sm:text-sm"
              data-testid="button-close-usage-modal"
            >
              Fechar
            </Button>
            <Button
              onClick={() => {
                handleCloseUsageModal();
                if (selectedConvenio) handleOpenEditModal(selectedConvenio);
              }}
              className="flex-1 bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full text-xs sm:text-sm"
              data-testid="button-edit-from-usage"
            >
              Editar Convênio
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
                <span className="text-slate-500">Convênios cadastrados:</span>
                <span className="font-semibold text-slate-800">{limitModalInfo.current} / {limitModalInfo.limit}</span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-2">
                <div className="bg-amber-500 h-2 rounded-full" style={{ width: '100%' }} />
              </div>
              <p className="text-xs text-slate-500 text-center pt-1">
                Para adicionar mais convênios, solicite um upgrade do seu plano.
              </p>
            </div>
          )}
          <AlertDialogFooter className="flex gap-3 sm:flex-row">
            <AlertDialogCancel className="flex-1 rounded-full" data-testid="button-limit-close">
              Entendi
            </AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}

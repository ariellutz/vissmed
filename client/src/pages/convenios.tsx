import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import AdminLayout from "@/components/layout/admin-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import type { Convenio, InsertConvenio } from "@shared/schema";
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
  User
} from "lucide-react";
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

export default function ConveniosPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedConvenio, setSelectedConvenio] = useState<Convenio | null>(null);
  const [formData, setFormData] = useState<ConvenioFormData>(initialFormData);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: convenios = [], isLoading } = useQuery<Convenio[]>({
    queryKey: ["/api/convenios"],
    queryFn: async () => {
      const res = await fetch('/api/convenios');
      if (!res.ok) throw new Error("Failed to fetch convenios");
      return res.json();
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: InsertConvenio) => {
      const response = await fetch("/api/convenios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error("Failed to create convenio");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/convenios"] });
      toast({ title: "Convênio cadastrado com sucesso!" });
      handleCloseModal();
    },
    onError: () => {
      toast({ title: "Erro ao cadastrar convênio", variant: "destructive" });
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
              <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-3">
                <ShieldCheck className="w-8 h-8 text-[#17a2b8]" />
                Convênios
              </h1>
              <p className="text-gray-500 mt-1">
                Gerencie os convênios e planos de saúde da clínica
              </p>
            </div>
            
            <Button
              onClick={handleOpenCreateModal}
              className="bg-[#17a2b8] hover:bg-[#138496] text-white rounded-full px-6"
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
              className="bg-white border border-[#17a2b8]/20 rounded-2xl p-6 shadow-sm"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-[#17a2b8]/10 flex items-center justify-center">
                  <ShieldCheck className="w-6 h-6 text-[#17a2b8]" />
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
              className="bg-white border border-green-200 rounded-2xl p-6 shadow-sm"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
                  <Check className="w-6 h-6 text-green-600" />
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
              className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm"
            >
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">
                  <X className="w-6 h-6 text-gray-500" />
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
                  className="pl-10 bg-gray-50 border-gray-300 text-gray-800 placeholder:text-gray-400 rounded-full focus:border-[#17a2b8] focus:ring-[#17a2b8]"
                  data-testid="input-search-convenios"
                />
              </div>
            </div>

            {isLoading ? (
              <div className="flex items-center justify-center py-20">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#17a2b8]" />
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
                      className={cn(
                        "relative bg-white border rounded-2xl p-5 group hover:border-[#17a2b8] hover:shadow-md transition-all duration-300",
                        convenio.isActive ? "border-gray-200" : "border-gray-200 opacity-75"
                      )}
                      data-testid={`card-convenio-${convenio.id}`}
                    >
                      <div className="absolute top-3 right-3">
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
                            convenio.isActive ? "bg-[#17a2b8]/10" : "bg-gray-100"
                          )}
                        >
                          <ShieldCheck
                            className={cn(
                              "w-7 h-7",
                              convenio.isActive ? "text-[#17a2b8]" : "text-gray-400"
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
                          <span className="text-[#17a2b8] font-bold text-lg" data-testid={`text-discount-convenio-${convenio.id}`}>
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
                      </div>

                      <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between">
                        <span
                          className={cn(
                            "text-xs font-medium px-3 py-1 rounded-full",
                            convenio.isActive
                              ? "bg-green-100 text-green-600"
                              : "bg-gray-100 text-gray-500"
                          )}
                          data-testid={`status-convenio-${convenio.id}`}
                        >
                          {convenio.isActive ? "Ativo" : "Inativo"}
                        </span>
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
              <ShieldCheck className="w-6 h-6 text-[#17a2b8]" />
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
                    className="bg-gray-50 border-gray-300 text-gray-800 rounded-full focus:border-[#17a2b8] focus:ring-[#17a2b8]"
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
                    className="bg-gray-50 border-gray-300 text-gray-800 rounded-full focus:border-[#17a2b8] focus:ring-[#17a2b8]"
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
                    className="bg-gray-50 border-gray-300 text-gray-800 rounded-full focus:border-[#17a2b8] focus:ring-[#17a2b8]"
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
                      className="bg-gray-50 border-gray-300 text-gray-800 rounded-full focus:border-[#17a2b8] focus:ring-[#17a2b8]"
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
                      className="bg-gray-50 border-gray-300 text-gray-800 rounded-full focus:border-[#17a2b8] focus:ring-[#17a2b8]"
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
                      className="bg-gray-50 border-gray-300 text-gray-800 rounded-full focus:border-[#17a2b8] focus:ring-[#17a2b8]"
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
                      className="bg-gray-50 border-gray-300 text-gray-800 rounded-full focus:border-[#17a2b8] focus:ring-[#17a2b8]"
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
                  className="bg-gray-50 border-gray-300 text-gray-800 rounded-xl focus:border-[#17a2b8] focus:ring-[#17a2b8]"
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
                  className="data-[state=checked]:bg-[#17a2b8]"
                  data-testid="switch-convenio-active"
                />
              </div>
            </div>
          </ScrollArea>

          <DialogFooter className="p-6 pt-4 border-t border-gray-200 shrink-0">
            <DialogClose asChild>
              <Button
                variant="outline"
                className="border-gray-300 text-gray-600 hover:bg-gray-100 rounded-full"
                data-testid="button-cancel-convenio"
              >
                Cancelar
              </Button>
            </DialogClose>
            <Button
              onClick={handleSubmit}
              disabled={createMutation.isPending || updateMutation.isPending}
              className="bg-[#17a2b8] hover:bg-[#138496] text-white rounded-full"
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
    </AdminLayout>
  );
}

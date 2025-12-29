import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Building2, Users, AlertCircle, Plus, LogOut } from "lucide-react";

interface Clinic {
  id: number;
  name: string;
  cnpj: string;
  email: string;
  phone: string;
  address: string;
  plan: "basic" | "premium" | "enterprise";
  status: "active" | "suspended" | "cancelled";
}

interface ClinicStats {
  total: number;
  active: number;
  suspended: number;
}

export default function MasterDashboard() {
  const { logout } = useAuth();
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [stats, setStats] = useState<ClinicStats>({ total: 0, active: 0, suspended: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const planDefaults = {
    basic: { credits: 150, price: "59.90" },
    premium: { credits: 350, price: "89.90" },
    enterprise: { credits: 800, price: "150.00" },
  };

  const [formData, setFormData] = useState({
    name: "",
    cnpj: "",
    email: "",
    phone: "",
    address: "",
    plan: "basic" as "basic" | "premium" | "enterprise",
    moduleWaitlist: true,
    moduleAiTranscription: true,
    monthlyCredits: 150,
    monthlyPrice: "59.90",
    adminName: "",
    adminUsername: "",
    adminPassword: "",
  });

  const handlePlanChange = (value: "basic" | "premium" | "enterprise") => {
    const defaults = planDefaults[value];
    setFormData({
      ...formData,
      plan: value,
      monthlyCredits: defaults.credits,
      monthlyPrice: defaults.price,
    });
  };

  const fetchClinics = async () => {
    try {
      setIsLoading(true);
      const response = await fetch("/api/master/clinics", {
        credentials: "include",
      });
      if (response.ok) {
        const data = await response.json();
        setClinics(data);
        const total = data.length;
        const active = data.filter((c: Clinic) => c.status === "active").length;
        const suspended = data.filter((c: Clinic) => c.status === "suspended").length;
        setStats({ total, active, suspended });
      }
    } catch (error) {
      console.error("Erro ao buscar clínicas:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchClinics();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const payload = {
        clinic: {
          name: formData.name,
          cnpj: formData.cnpj,
          email: formData.email,
          phone: formData.phone,
          address: formData.address,
          planTier: formData.plan,
          moduleWaitlist: formData.moduleWaitlist,
          moduleAiTranscription: formData.moduleAiTranscription,
          monthlyCredits: formData.monthlyCredits,
          monthlyPrice: formData.monthlyPrice,
        },
        admin: {
          name: formData.adminName,
          username: formData.adminUsername,
          password: formData.adminPassword,
        },
      };
      const response = await fetch("/api/master/clinics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        setIsModalOpen(false);
        setFormData({
          name: "",
          cnpj: "",
          email: "",
          phone: "",
          address: "",
          plan: "basic",
          moduleWaitlist: true,
          moduleAiTranscription: true,
          monthlyCredits: 150,
          monthlyPrice: "59.90",
          adminName: "",
          adminUsername: "",
          adminPassword: "",
        });
        fetchClinics();
      }
    } catch (error) {
      console.error("Erro ao criar clínica:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogout = () => {
    logout();
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return (
          <Badge className="bg-green-500 text-white border-green-600" data-testid="badge-status-active">
            Ativa
          </Badge>
        );
      case "suspended":
        return (
          <Badge className="bg-yellow-500 text-white border-yellow-600" data-testid="badge-status-suspended">
            Suspensa
          </Badge>
        );
      case "cancelled":
        return (
          <Badge className="bg-red-500 text-white border-red-600" data-testid="badge-status-cancelled">
            Cancelada
          </Badge>
        );
      default:
        return <Badge data-testid="badge-status-unknown">{status}</Badge>;
    }
  };

  const getPlanLabel = (plan: string) => {
    const labels: Record<string, string> = {
      basic: "Básico",
      premium: "Premium",
      enterprise: "Enterprise",
    };
    return labels[plan] || plan;
  };

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-slate-800 text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-3">
              <img
                src="/assets/vissmed-logo.png"
                alt="Vissmed Logo"
                className="h-8 w-auto"
                data-testid="img-logo"
              />
            </div>
            <Button
              variant="ghost"
              className="text-white hover:bg-slate-700 rounded-full"
              onClick={handleLogout}
              data-testid="button-logout"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Sair
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-2xl font-bold text-gray-900" data-testid="text-page-title">
            Painel Master - Vissmed
          </h1>
          <Button
            onClick={() => setIsModalOpen(true)}
            className="rounded-full"
            data-testid="button-new-clinic"
          >
            <Plus className="w-4 h-4 mr-2" />
            Nova Clínica
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6" data-testid="card-stats-total">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-blue-100 rounded-full">
                <Building2 className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Total de Clínicas</p>
                <p className="text-2xl font-bold text-gray-900" data-testid="text-stats-total">
                  {stats.total}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6" data-testid="card-stats-active">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-green-100 rounded-full">
                <Users className="w-6 h-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Clínicas Ativas</p>
                <p className="text-2xl font-bold text-gray-900" data-testid="text-stats-active">
                  {stats.active}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6" data-testid="card-stats-suspended">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-yellow-100 rounded-full">
                <AlertCircle className="w-6 h-6 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Clínicas Suspensas</p>
                <p className="text-2xl font-bold text-gray-900" data-testid="text-stats-suspended">
                  {stats.suspended}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow" data-testid="table-clinics-container">
          <div className="px-6 py-4 border-b">
            <h2 className="text-lg font-semibold text-gray-900">Clínicas Cadastradas</h2>
          </div>
          {isLoading ? (
            <div className="p-8 text-center text-gray-500">Carregando...</div>
          ) : clinics.length === 0 ? (
            <div className="p-8 text-center text-gray-500" data-testid="text-empty-clinics">
              Nenhuma clínica cadastrada
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>CNPJ</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Plano</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {clinics.map((clinic) => (
                  <TableRow key={clinic.id} data-testid={`row-clinic-${clinic.id}`}>
                    <TableCell className="font-medium" data-testid={`text-clinic-name-${clinic.id}`}>
                      {clinic.name}
                    </TableCell>
                    <TableCell data-testid={`text-clinic-cnpj-${clinic.id}`}>
                      {clinic.cnpj}
                    </TableCell>
                    <TableCell data-testid={`text-clinic-email-${clinic.id}`}>
                      {clinic.email}
                    </TableCell>
                    <TableCell data-testid={`text-clinic-plan-${clinic.id}`}>
                      {getPlanLabel(clinic.plan)}
                    </TableCell>
                    <TableCell>{getStatusBadge(clinic.status)}</TableCell>
                    <TableCell>
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-full"
                        data-testid={`button-edit-clinic-${clinic.id}`}
                      >
                        Editar
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </main>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col" data-testid="modal-new-clinic">
          <DialogHeader className="shrink-0">
            <DialogTitle>Nova Clínica</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
            <div className="flex-1 min-h-0 overflow-y-auto pr-2">
              <div className="grid gap-6 py-4">
                <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-3">Dados da Clínica</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Nome da Clínica</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                      data-testid="input-clinic-name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="cnpj">CNPJ</Label>
                    <Input
                      id="cnpj"
                      value={formData.cnpj}
                      onChange={(e) => setFormData({ ...formData, cnpj: e.target.value })}
                      required
                      data-testid="input-clinic-cnpj"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      required
                      data-testid="input-clinic-email"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone">Telefone</Label>
                    <Input
                      id="phone"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      required
                      data-testid="input-clinic-phone"
                    />
                  </div>
                  <div className="space-y-2 col-span-2">
                    <Label htmlFor="address">Endereço</Label>
                    <Input
                      id="address"
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      required
                      data-testid="input-clinic-address"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="plan">Plano</Label>
                    <Select
                      value={formData.plan}
                      onValueChange={handlePlanChange}
                    >
                      <SelectTrigger data-testid="select-clinic-plan">
                        <SelectValue placeholder="Selecione o plano" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="basic" data-testid="select-item-basic">Básico - R$ 59,90/mês</SelectItem>
                        <SelectItem value="premium" data-testid="select-item-premium">Premium - R$ 89,90/mês</SelectItem>
                        <SelectItem value="enterprise" data-testid="select-item-enterprise">Enterprise - R$ 150,00/mês</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="bg-gray-50 rounded-lg p-4">
                <h3 className="text-sm font-semibold text-gray-700 mb-3">Módulos do Plano</h3>
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Checkbox
                      id="moduleWaitlist"
                      checked={formData.moduleWaitlist}
                      onCheckedChange={(checked) => setFormData({ ...formData, moduleWaitlist: !!checked })}
                      data-testid="checkbox-module-waitlist"
                    />
                    <Label htmlFor="moduleWaitlist" className="text-sm font-normal cursor-pointer">
                      Lista de Espera Inteligente
                    </Label>
                  </div>
                  <div className="flex items-center gap-3">
                    <Checkbox
                      id="moduleAiTranscription"
                      checked={formData.moduleAiTranscription}
                      onCheckedChange={(checked) => setFormData({ ...formData, moduleAiTranscription: !!checked })}
                      data-testid="checkbox-module-ai"
                    />
                    <Label htmlFor="moduleAiTranscription" className="text-sm font-normal cursor-pointer">
                      Consulta transcrita por IA
                    </Label>
                  </div>
                  <div className="grid grid-cols-2 gap-4 mt-4">
                    <div className="space-y-2">
                      <Label htmlFor="monthlyCredits">Créditos Mensais</Label>
                      <Input
                        id="monthlyCredits"
                        type="number"
                        value={formData.monthlyCredits}
                        onChange={(e) => setFormData({ ...formData, monthlyCredits: parseInt(e.target.value) || 0 })}
                        data-testid="input-monthly-credits"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="monthlyPrice">Valor Mensal (R$)</Label>
                      <Input
                        id="monthlyPrice"
                        type="text"
                        value={formData.monthlyPrice}
                        onChange={(e) => setFormData({ ...formData, monthlyPrice: e.target.value })}
                        data-testid="input-monthly-price"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-3">Dados do Administrador</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="adminName">Nome do Admin</Label>
                    <Input
                      id="adminName"
                      value={formData.adminName}
                      onChange={(e) => setFormData({ ...formData, adminName: e.target.value })}
                      required
                      data-testid="input-admin-name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="adminUsername">Usuário</Label>
                    <Input
                      id="adminUsername"
                      value={formData.adminUsername}
                      onChange={(e) => setFormData({ ...formData, adminUsername: e.target.value })}
                      required
                      data-testid="input-admin-username"
                    />
                  </div>
                  <div className="space-y-2 col-span-2">
                    <Label htmlFor="adminPassword">Senha</Label>
                    <Input
                      id="adminPassword"
                      type="password"
                      value={formData.adminPassword}
                      onChange={(e) => setFormData({ ...formData, adminPassword: e.target.value })}
                      required
                      data-testid="input-admin-password"
                    />
                  </div>
                </div>
              </div>
            </div>
            </div>

            <DialogFooter className="shrink-0 pt-4 border-t mt-4 flex gap-3 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsModalOpen(false)}
                className="flex-1 rounded-full"
                data-testid="button-cancel"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 rounded-full"
                data-testid="button-submit-clinic"
              >
                {isSubmitting ? "Criando..." : "Criar Clínica"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
import { Building2, Users, AlertCircle, Plus, LogOut, Trash2, User, DoorOpen, Key, Search, Wallet, CheckCircle2, History, Calendar, Loader2, ChevronLeft, ChevronRight, ChevronDown, Eye } from "lucide-react";
import { toast } from "sonner";

interface Clinic {
  id: number;
  name: string;
  cnpj: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  planTier: "basic" | "premium" | "enterprise";
  status: "active" | "suspended" | "cancelled";
  moduleWaitlist?: boolean;
  moduleAiTranscription?: boolean;
  moduleTelemedicine?: boolean;
  moduleAutoConfirmation?: boolean;
  moduleOnlinePayments?: boolean;
  onlineFeePixPercent?: string;
  onlineFeeCreditPercent?: string;
  onlineFeeDebitPercent?: string;
  onlineFeeApplePayPercent?: string;
  onlineFeeGooglePayPercent?: string;
  monthlyCredits?: number;
  currentCredits?: number;
  monthlyMessageCredits?: number;
  currentMessageCredits?: number;
  creditsResetDay?: number;
  monthlyPrice?: string;
}

interface ClinicStats {
  total: number;
  active: number;
  suspended: number;
}

interface ClinicRevenue {
  clinicId: string;
  totalRevenue: string;
}

export default function MasterDashboard() {
  const { user, logout } = useAuth();
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [clinicRevenues, setClinicRevenues] = useState<ClinicRevenue[]>([]);
  const [stats, setStats] = useState<ClinicStats>({ total: 0, active: 0, suspended: 0 });
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedClinic, setSelectedClinic] = useState<Clinic | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [adminPasswordData, setAdminPasswordData] = useState({
    newPassword: "",
    confirmPassword: "",
  });
  const [isResettingAdminPassword, setIsResettingAdminPassword] = useState(false);
  const [isEnteringClinic, setIsEnteringClinic] = useState(false);
  const [clinicAdminName, setClinicAdminName] = useState("");
  const [editFormData, setEditFormData] = useState({
    name: "",
    cnpj: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    plan: "basic" as "basic" | "premium" | "enterprise",
    status: "active" as "active" | "suspended" | "cancelled",
    moduleWaitlist: true,
    moduleAiTranscription: true,
    moduleTelemedicine: false,
    moduleAutoConfirmation: false,
    moduleOnlinePayments: false,
    onlineFeePixPercent: '0',
    onlineFeeCreditPercent: '0',
    onlineFeeDebitPercent: '0',
    onlineFeeApplePayPercent: '0',
    onlineFeeGooglePayPercent: '0',
    monthlyCredits: 250,
    currentCredits: 250,
    monthlyMessageCredits: 100,
    currentMessageCredits: 100,
    creditsResetDay: 1,
    monthlyPrice: "59.90",
  });

  const [repasseMonth, setRepasseMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [repasseData, setRepasseData] = useState<any[]>([]);
  const [repasseLoading, setRepasseLoading] = useState(false);
  const [transferHistory, setTransferHistory] = useState<any[]>([]);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyClinicFilter, setHistoryClinicFilter] = useState<string>('');
  const [historyLoading, setHistoryLoading] = useState(false);
  const [creatingTransfer, setCreatingTransfer] = useState<string | null>(null);
  const [transactionsModalOpen, setTransactionsModalOpen] = useState(false);
  const [transactionsData, setTransactionsData] = useState<any[]>([]);
  const [transactionsLoading, setTransactionsLoading] = useState(false);
  const [transactionsClinicName, setTransactionsClinicName] = useState('');
  const [clinicsSectionOpen, setClinicsSectionOpen] = useState(false);

  const planDefaults = {
    basic: { credits: 250, messageCredits: 100, price: "59.90" },
    premium: { credits: 350, messageCredits: 200, price: "89.90" },
    enterprise: { credits: 800, messageCredits: 500, price: "150.00" },
  };

  const formatCNPJ = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 14);
    return digits
      .replace(/(\d{2})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1/$2')
      .replace(/(\d{4})(\d)/, '$1-$2');
  };

  const formatPhone = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 11);
    if (digits.length <= 10) {
      return digits
        .replace(/(\d{2})(\d)/, '($1) $2')
        .replace(/(\d{4})(\d)/, '$1-$2');
    }
    return digits
      .replace(/(\d{2})(\d)/, '($1) $2')
      .replace(/(\d{5})(\d)/, '$1-$2');
  };

  const formatWhatsAppLink = (phone: string) => {
    const cleaned = phone.replace(/\D/g, '');
    const formatted = cleaned.startsWith('55') ? cleaned : `55${cleaned}`;
    return `https://wa.me/${formatted}`;
  };

  const getClinicRevenue = (clinicId: number): string => {
    const revenue = clinicRevenues.find(r => r.clinicId === String(clinicId));
    const value = parseFloat(revenue?.totalRevenue || "0");
    return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  };

  const [formData, setFormData] = useState({
    name: "",
    cnpj: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    plan: "basic" as "basic" | "premium" | "enterprise",
    moduleWaitlist: true,
    moduleAiTranscription: true,
    moduleTelemedicine: false,
    moduleAutoConfirmation: false,
    moduleOnlinePayments: false,
    onlineFeePixPercent: '0',
    onlineFeeCreditPercent: '0',
    onlineFeeDebitPercent: '0',
    onlineFeeApplePayPercent: '0',
    onlineFeeGooglePayPercent: '0',
    monthlyCredits: 250,
    monthlyMessageCredits: 100,
    creditsResetDay: 1,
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
      monthlyMessageCredits: defaults.messageCredits,
      monthlyPrice: defaults.price,
    });
  };

  const fetchClinics = async () => {
    try {
      setIsLoading(true);
      const [clinicsResponse, revenuesResponse] = await Promise.all([
        fetch("/api/master/clinics", { credentials: "include" }),
        fetch("/api/master/clinics/revenues", { credentials: "include" }),
      ]);
      
      if (clinicsResponse.ok) {
        const data = await clinicsResponse.json();
        setClinics(data);
        const total = data.length;
        const active = data.filter((c: Clinic) => c.status === "active").length;
        const suspended = data.filter((c: Clinic) => c.status === "suspended").length;
        setStats({ total, active, suspended });
      }
      
      if (revenuesResponse.ok) {
        const revenuesData = await revenuesResponse.json();
        setClinicRevenues(revenuesData);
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
          city: formData.city,
          state: formData.state,
          planTier: formData.plan,
          moduleWaitlist: formData.moduleWaitlist,
          moduleAiTranscription: formData.moduleAiTranscription,
          moduleTelemedicine: formData.moduleTelemedicine,
          moduleAutoConfirmation: formData.moduleAutoConfirmation,
          moduleOnlinePayments: formData.moduleOnlinePayments,
          onlineFeePixPercent: formData.onlineFeePixPercent,
          onlineFeeCreditPercent: formData.onlineFeeCreditPercent,
          onlineFeeDebitPercent: formData.onlineFeeDebitPercent,
          onlineFeeApplePayPercent: formData.onlineFeeApplePayPercent,
          onlineFeeGooglePayPercent: formData.onlineFeeGooglePayPercent,
          monthlyCredits: formData.monthlyCredits,
          monthlyMessageCredits: formData.monthlyMessageCredits,
          creditsResetDay: formData.creditsResetDay,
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
          city: "",
          state: "",
          plan: "basic",
          moduleWaitlist: true,
          moduleAiTranscription: true,
          moduleTelemedicine: false,
          moduleAutoConfirmation: false,
          moduleOnlinePayments: false,
          onlineFeePixPercent: '0',
          onlineFeeCreditPercent: '0',
          onlineFeeDebitPercent: '0',
          onlineFeeApplePayPercent: '0',
          onlineFeeGooglePayPercent: '0',
          monthlyCredits: 250,
          monthlyMessageCredits: 100,
          creditsResetDay: 1,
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

  const handleOpenEditModal = async (clinic: Clinic) => {
    setSelectedClinic(clinic);
    setClinicAdminName("");
    setEditFormData({
      name: clinic.name || "",
      cnpj: clinic.cnpj || "",
      email: clinic.email || "",
      phone: clinic.phone || "",
      address: clinic.address || "",
      city: clinic.city || "",
      state: clinic.state || "",
      plan: clinic.planTier || "basic",
      status: clinic.status || "active",
      moduleWaitlist: clinic.moduleWaitlist ?? true,
      moduleAiTranscription: clinic.moduleAiTranscription ?? true,
      moduleTelemedicine: clinic.moduleTelemedicine ?? false,
      moduleAutoConfirmation: clinic.moduleAutoConfirmation ?? false,
      moduleOnlinePayments: clinic.moduleOnlinePayments ?? false,
      onlineFeePixPercent: clinic.onlineFeePixPercent || '0',
      onlineFeeCreditPercent: clinic.onlineFeeCreditPercent || '0',
      onlineFeeDebitPercent: clinic.onlineFeeDebitPercent || '0',
      onlineFeeApplePayPercent: clinic.onlineFeeApplePayPercent || '0',
      onlineFeeGooglePayPercent: clinic.onlineFeeGooglePayPercent || '0',
      monthlyCredits: clinic.monthlyCredits || 250,
      currentCredits: clinic.currentCredits ?? clinic.monthlyCredits ?? 250,
      monthlyMessageCredits: clinic.monthlyMessageCredits || 100,
      currentMessageCredits: clinic.currentMessageCredits ?? clinic.monthlyMessageCredits ?? 100,
      creditsResetDay: clinic.creditsResetDay || 1,
      monthlyPrice: clinic.monthlyPrice || "59.90",
    });
    setIsEditModalOpen(true);
    try {
      const response = await fetch(`/api/master/clinics/${clinic.id}`, {
        credentials: "include",
      });
      if (response.ok) {
        const data = await response.json();
        setEditFormData({
          name: data.name || "",
          cnpj: data.cnpj || "",
          email: data.email || "",
          phone: data.phone || "",
          address: data.address || "",
          city: data.city || "",
          state: data.state || "",
          plan: data.planTier || "basic",
          status: data.status || "active",
          moduleWaitlist: data.moduleWaitlist ?? true,
          moduleAiTranscription: data.moduleAiTranscription ?? true,
          moduleTelemedicine: data.moduleTelemedicine ?? false,
          moduleAutoConfirmation: data.moduleAutoConfirmation ?? false,
          moduleOnlinePayments: data.moduleOnlinePayments ?? false,
          onlineFeePixPercent: data.onlineFeePixPercent || '0',
          onlineFeeCreditPercent: data.onlineFeeCreditPercent || '0',
          onlineFeeDebitPercent: data.onlineFeeDebitPercent || '0',
          onlineFeeApplePayPercent: data.onlineFeeApplePayPercent || '0',
          onlineFeeGooglePayPercent: data.onlineFeeGooglePayPercent || '0',
          monthlyCredits: data.monthlyCredits || 250,
          currentCredits: data.currentCredits ?? data.monthlyCredits ?? 250,
          monthlyMessageCredits: data.monthlyMessageCredits || 100,
          currentMessageCredits: data.currentMessageCredits ?? data.monthlyMessageCredits ?? 100,
          creditsResetDay: data.creditsResetDay || 1,
          monthlyPrice: data.monthlyPrice || "59.90",
        });
        if (data.admins && data.admins.length > 0) {
          setClinicAdminName(data.admins[0].name || "");
        }
      }
    } catch (error) {
      console.error("Erro ao buscar dados da clínica:", error);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClinic) return;
    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/master/clinics/${selectedClinic.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: editFormData.name,
          cnpj: editFormData.cnpj,
          email: editFormData.email,
          phone: editFormData.phone,
          address: editFormData.address,
          city: editFormData.city,
          state: editFormData.state,
          planTier: editFormData.plan,
          status: editFormData.status,
          moduleWaitlist: editFormData.moduleWaitlist,
          moduleAiTranscription: editFormData.moduleAiTranscription,
          moduleTelemedicine: editFormData.moduleTelemedicine,
          moduleAutoConfirmation: editFormData.moduleAutoConfirmation,
          moduleOnlinePayments: editFormData.moduleOnlinePayments,
          onlineFeePixPercent: editFormData.onlineFeePixPercent,
          onlineFeeCreditPercent: editFormData.onlineFeeCreditPercent,
          onlineFeeDebitPercent: editFormData.onlineFeeDebitPercent,
          onlineFeeApplePayPercent: editFormData.onlineFeeApplePayPercent,
          onlineFeeGooglePayPercent: editFormData.onlineFeeGooglePayPercent,
          monthlyCredits: editFormData.monthlyCredits,
          currentCredits: editFormData.currentCredits,
          monthlyMessageCredits: editFormData.monthlyMessageCredits,
          currentMessageCredits: editFormData.currentMessageCredits,
          creditsResetDay: editFormData.creditsResetDay,
          monthlyPrice: editFormData.monthlyPrice,
        }),
      });

      if (response.ok) {
        toast.success("Clínica atualizada com sucesso!");
        setIsEditModalOpen(false);
        fetchClinics();
      } else {
        const error = await response.json();
        toast.error(error.error || "Erro ao atualizar clínica");
      }
    } catch (error) {
      console.error("Erro ao atualizar clínica:", error);
      toast.error("Erro ao atualizar clínica");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteClinic = async () => {
    if (!selectedClinic) return;
    setIsDeleting(true);

    try {
      const response = await fetch(`/api/master/clinics/${selectedClinic.id}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (response.ok) {
        toast.success("Clínica excluída com sucesso!");
        setIsDeleteDialogOpen(false);
        setIsEditModalOpen(false);
        fetchClinics();
      } else {
        const error = await response.json();
        toast.error(error.error || "Erro ao excluir clínica");
      }
    } catch (error) {
      console.error("Erro ao excluir clínica:", error);
      toast.error("Erro ao excluir clínica");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleEditPlanChange = (value: "basic" | "premium" | "enterprise") => {
    const defaults = planDefaults[value];
    setEditFormData({
      ...editFormData,
      plan: value,
      monthlyCredits: defaults.credits,
      monthlyMessageCredits: defaults.messageCredits,
      monthlyPrice: defaults.price,
    });
  };

  const handleEnterClinic = async () => {
    if (!selectedClinic) return;
    setIsEnteringClinic(true);
    
    try {
      const response = await fetch(`/api/master/clinics/${selectedClinic.id}/impersonate`, {
        method: "POST",
        credentials: "include",
      });
      
      if (response.ok) {
        toast.success(`Acessando ${selectedClinic.name}...`);
        window.location.href = "/";
      } else {
        const error = await response.json();
        toast.error(error.error || "Erro ao acessar clínica");
      }
    } catch (error) {
      console.error("Erro ao acessar clínica:", error);
      toast.error("Erro ao acessar clínica");
    } finally {
      setIsEnteringClinic(false);
    }
  };

  const handleResetAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClinic) return;
    
    if (adminPasswordData.newPassword !== adminPasswordData.confirmPassword) {
      toast.error("As senhas não coincidem");
      return;
    }
    
    if (adminPasswordData.newPassword.length < 6) {
      toast.error("A nova senha deve ter pelo menos 6 caracteres");
      return;
    }
    
    setIsResettingAdminPassword(true);
    
    try {
      const response = await fetch(`/api/master/clinics/${selectedClinic.id}/reset-admin-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ newPassword: adminPasswordData.newPassword }),
      });
      
      if (response.ok) {
        toast.success("Senha do administrador alterada com sucesso!");
        setAdminPasswordData({ newPassword: "", confirmPassword: "" });
      } else {
        const error = await response.json();
        toast.error(error.error || "Erro ao alterar senha");
      }
    } catch (error) {
      console.error("Erro ao alterar senha:", error);
      toast.error("Erro ao alterar senha");
    } finally {
      setIsResettingAdminPassword(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast.error("As senhas não coincidem");
      return;
    }
    
    if (passwordData.newPassword.length < 6) {
      toast.error("A nova senha deve ter pelo menos 6 caracteres");
      return;
    }
    
    setIsChangingPassword(true);
    
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          currentPassword: passwordData.currentPassword,
          newPassword: passwordData.newPassword,
        }),
      });
      
      if (response.ok) {
        toast.success("Senha alterada com sucesso!");
        setPasswordData({ currentPassword: "", newPassword: "", confirmPassword: "" });
        setIsProfileModalOpen(false);
      } else {
        const error = await response.json();
        toast.error(error.error || "Erro ao alterar senha");
      }
    } catch (error) {
      console.error("Erro ao alterar senha:", error);
      toast.error("Erro ao alterar senha");
    } finally {
      setIsChangingPassword(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return (
          <span className="text-green-600 font-medium" data-testid="badge-status-active">
            Ativa
          </span>
        );
      case "suspended":
        return (
          <span className="text-yellow-600 font-medium" data-testid="badge-status-suspended">
            Suspensa
          </span>
        );
      case "cancelled":
        return (
          <span className="text-red-600 font-medium" data-testid="badge-status-cancelled">
            Cancelada
          </span>
        );
      default:
        return <span data-testid="badge-status-unknown">{status}</span>;
    }
  };

  const fetchRepasseData = async () => {
    setRepasseLoading(true);
    try {
      const [year, month] = repasseMonth.split('-');
      const startDate = `${year}-${month}-01`;
      const lastDay = new Date(parseInt(year), parseInt(month), 0).getDate();
      const endDate = `${year}-${month}-${String(lastDay).padStart(2, '0')}`;
      const res = await fetch(`/api/master/online-payments/summary?start=${startDate}&end=${endDate}`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setRepasseData(data);
      }
    } catch (error) {
      console.error('Error fetching repasse data:', error);
    }
    setRepasseLoading(false);
  };

  const fetchTransferHistory = async (clinicId?: string) => {
    setHistoryLoading(true);
    try {
      const params = new URLSearchParams();
      if (clinicId) params.set('clinicId', clinicId);
      const res = await fetch(`/api/master/payment-transfers?${params}`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setTransferHistory(data);
      }
    } catch (error) {
      console.error('Error fetching transfer history:', error);
    }
    setHistoryLoading(false);
  };

  const handleCreateTransfer = async (clinicSummary: any) => {
    setCreatingTransfer(clinicSummary.clinicId);
    try {
      const [year, month] = repasseMonth.split('-');
      const startDate = `${year}-${month}-01`;
      const lastDay = new Date(parseInt(year), parseInt(month), 0).getDate();
      const endDate = `${year}-${month}-${String(lastDay).padStart(2, '0')}`;
      
      const res = await fetch('/api/master/payment-transfers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          clinicId: clinicSummary.clinicId,
          clinicName: clinicSummary.clinicName,
          periodStart: startDate,
          periodEnd: endDate,
          grossAmount: clinicSummary.grossAmount.toFixed(2),
          feeAmount: clinicSummary.feeAmount.toFixed(2),
          netAmount: clinicSummary.netAmount.toFixed(2),
          appointmentCount: clinicSummary.appointmentCount,
          methodBreakdown: JSON.stringify(clinicSummary.methodBreakdown),
          status: 'paid',
          paidAt: new Date().toISOString(),
        }),
      });
      if (res.ok) {
        toast.success(`Repasse de ${clinicSummary.clinicName} confirmado com sucesso!`);
        fetchTransferHistory();
      } else {
        toast.error('Erro ao confirmar repasse');
      }
    } catch (error) {
      toast.error('Erro ao confirmar repasse');
    }
    setCreatingTransfer(null);
  };

  const fetchTransactions = async (clinicId: string, clinicName: string) => {
    setTransactionsClinicName(clinicName);
    setTransactionsModalOpen(true);
    setTransactionsLoading(true);
    try {
      const [year, month] = repasseMonth.split('-');
      const startDate = `${year}-${month}-01`;
      const lastDay = new Date(parseInt(year), parseInt(month), 0).getDate();
      const endDate = `${year}-${month}-${String(lastDay).padStart(2, '0')}`;
      const res = await fetch(`/api/master/online-payments/transactions?clinicId=${clinicId}&start=${startDate}&end=${endDate}`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setTransactionsData(data);
      }
    } catch (error) {
      console.error('Error fetching transactions:', error);
    }
    setTransactionsLoading(false);
  };

  useEffect(() => {
    if (user?.role === 'master') {
      fetchRepasseData();
      fetchTransferHistory();
    }
  }, [repasseMonth]);

  const navigateMonth = (direction: number) => {
    const [year, month] = repasseMonth.split('-').map(Number);
    const date = new Date(year, month - 1 + direction, 1);
    setRepasseMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
  };

  const getMonthLabel = () => {
    const [year, month] = repasseMonth.split('-').map(Number);
    const date = new Date(year, month - 1, 1);
    return date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  };

  const isTransferDone = (clinicId: string) => {
    const [year, month] = repasseMonth.split('-');
    const startDate = `${year}-${month}-01`;
    const lastDay = new Date(parseInt(year), parseInt(month), 0).getDate();
    const endDate = `${year}-${month}-${String(lastDay).padStart(2, '0')}`;
    return transferHistory.some(t => t.clinicId === clinicId && t.periodStart === startDate && t.periodEnd === endDate);
  };

  const getMethodLabel = (method: string) => {
    const labels: Record<string, string> = {
      pix_online: 'PIX Online',
      credito_online: 'Crédito Online',
      debito_online: 'Débito Online',
      apple_pay: 'Apple Pay',
      google_pay: 'Google Pay',
    };
    return labels[method] || method;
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
      <header className="bg-[#4a9f91] text-white shadow-lg sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-3">
              <img
                src="/assets/vissmed-logo.png"
                alt="Vissmed Logo"
                className="h-8 w-auto brightness-0 invert"
                data-testid="img-logo"
              />
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                className="text-white hover:bg-[#5cc4b3] rounded-full"
                onClick={() => setIsProfileModalOpen(true)}
                data-testid="button-profile"
              >
                <User className="w-4 h-4 mr-2" />
                Minha Conta
              </Button>
              <Button
                variant="ghost"
                className="text-white hover:bg-[#5cc4b3] rounded-full"
                onClick={handleLogout}
                data-testid="button-logout"
              >
                <LogOut className="w-4 h-4 mr-2" />
                Sair
              </Button>
            </div>
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-sm md:text-2xl font-bold text-[#5e6776] flex items-center gap-2" data-testid="text-page-title">
            <Building2 className="h-4 w-4 md:h-6 md:w-6 text-[#4a9f91]" />
            Painel Master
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
              <div className="p-3">
                <Building2 className="w-6 h-6 text-[#4a9f91]" />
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
              <div className="p-3">
                <Users className="w-6 h-6 text-[#4a9f91]" />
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
              <div className="p-3">
                <AlertCircle className="w-6 h-6 text-[#4a9f91]" />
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
          <button
            className="w-full px-6 py-4 border-b flex items-center justify-between cursor-pointer hover:bg-slate-50 transition-colors"
            onClick={() => setClinicsSectionOpen(!clinicsSectionOpen)}
          >
            <h2 className="text-lg font-semibold text-gray-900">Clínicas Cadastradas</h2>
            <div className="flex items-center gap-3">
              <span className="text-sm text-slate-500">{stats.total} clínica(s)</span>
              <ChevronDown className={`h-5 w-5 text-slate-400 transition-transform ${clinicsSectionOpen ? 'rotate-180' : ''}`} />
            </div>
          </button>
          {clinicsSectionOpen && (
          <>
          <div className="px-6 py-3 border-b flex items-center justify-end">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Buscar por nome..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-64 rounded-full pl-10"
                data-testid="input-search-clinic"
              />
            </div>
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
                  <TableHead>WhatsApp</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Plano</TableHead>
                  <TableHead>Receita Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-center">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {clinics
                  .filter((clinic) => 
                    clinic.name.toLowerCase().includes(searchQuery.toLowerCase())
                  )
                  .map((clinic) => (
                  <TableRow key={clinic.id} data-testid={`row-clinic-${clinic.id}`}>
                    <TableCell className="font-medium" data-testid={`text-clinic-name-${clinic.id}`}>
                      {clinic.name}
                    </TableCell>
                    <TableCell data-testid={`text-clinic-phone-${clinic.id}`}>
                      {clinic.phone ? (
                        <a
                          href={formatWhatsAppLink(clinic.phone)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center hover:opacity-80 transition-opacity"
                          title={clinic.phone}
                        >
                          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="#25D366">
                            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                          </svg>
                        </a>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </TableCell>
                    <TableCell data-testid={`text-clinic-email-${clinic.id}`}>
                      {clinic.email}
                    </TableCell>
                    <TableCell data-testid={`text-clinic-plan-${clinic.id}`}>
                      {getPlanLabel(clinic.planTier)}
                    </TableCell>
                    <TableCell data-testid={`text-clinic-revenue-${clinic.id}`} className="font-medium text-green-600">
                      {getClinicRevenue(clinic.id)}
                    </TableCell>
                    <TableCell>{getStatusBadge(clinic.status)}</TableCell>
                    <TableCell className="text-center">
                      <Button
                        size="sm"
                        className="rounded-full px-8"
                        onClick={() => handleOpenEditModal(clinic)}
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
          </>
          )}
        </div>

        {/* Repasses de Pagamento Online Section */}
        <div className="bg-white rounded-lg shadow mt-8" data-testid="section-repasses">
          <div className="px-6 py-4 border-b flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-[#4a9f91]" />
              <h2 className="text-lg font-semibold text-gray-900">Repasses de Pagamento Online</h2>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => {
                  fetchTransferHistory();
                  setHistoryModalOpen(true);
                }}
                data-testid="button-transfer-history"
              >
                <History className="w-4 h-4 mr-2" />
                Histórico
              </Button>
              <div className="flex items-center gap-1 bg-slate-50 rounded-full px-1">
                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" onClick={() => navigateMonth(-1)}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-sm font-medium text-slate-700 capitalize min-w-[140px] text-center">{getMonthLabel()}</span>
                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" onClick={() => navigateMonth(1)}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          {repasseLoading ? (
            <div className="p-8 text-center text-gray-500 flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Carregando dados...
            </div>
          ) : repasseData.length === 0 ? (
            <div className="p-8 text-center text-gray-400">
              <Wallet className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>Nenhum pagamento online encontrado neste período</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-4 p-6 border-b bg-slate-50/50">
                <div className="text-center">
                  <p className="text-xs text-slate-500 uppercase tracking-wide">Total Bruto</p>
                  <p className="text-xl font-bold text-slate-800" data-testid="text-repasse-total-gross">
                    R$ {repasseData.reduce((s, c) => s + c.grossAmount, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-slate-500 uppercase tracking-wide">Total Taxas</p>
                  <p className="text-xl font-bold text-red-500" data-testid="text-repasse-total-fees">
                    - R$ {repasseData.reduce((s, c) => s + c.feeAmount, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-slate-500 uppercase tracking-wide">Total Líquido</p>
                  <p className="text-xl font-bold text-[#4a9f91]" data-testid="text-repasse-total-net">
                    R$ {repasseData.reduce((s, c) => s + c.netAmount, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                </div>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Clínica</TableHead>
                    <TableHead className="text-center">Consultas</TableHead>
                    <TableHead className="text-right">Bruto</TableHead>
                    <TableHead className="text-right">Taxas</TableHead>
                    <TableHead className="text-right">Líquido</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                    <TableHead className="text-center">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {repasseData.map((clinic) => {
                    const done = isTransferDone(clinic.clinicId);
                    return (
                      <TableRow key={clinic.clinicId} className={done ? 'bg-green-50/50' : ''}>
                        <TableCell className="font-medium">
                          <button
                            className="text-[#4a9f91] hover:underline cursor-pointer font-medium text-left"
                            onClick={() => fetchTransactions(clinic.clinicId, clinic.clinicName)}
                            data-testid={`button-view-transactions-${clinic.clinicId}`}
                          >
                            {clinic.clinicName}
                          </button>
                        </TableCell>
                        <TableCell className="text-center">{clinic.appointmentCount}</TableCell>
                        <TableCell className="text-right">R$ {clinic.grossAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</TableCell>
                        <TableCell className="text-right text-red-500">- R$ {clinic.feeAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</TableCell>
                        <TableCell className="text-right font-semibold text-[#4a9f91]">R$ {clinic.netAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</TableCell>
                        <TableCell className="text-center">
                          {done ? (
                            <span className="inline-flex items-center gap-1 text-green-600 text-sm font-medium">
                              <CheckCircle2 className="h-4 w-4" />
                              Repassado
                            </span>
                          ) : (
                            <span className="text-amber-500 text-sm font-medium">Pendente</span>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          <div className="flex items-center justify-center gap-1">
                            {!done && (
                              <Button
                                size="sm"
                                className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-xs px-4"
                                onClick={() => handleCreateTransfer(clinic)}
                                disabled={creatingTransfer === clinic.clinicId}
                                data-testid={`button-confirm-transfer-${clinic.clinicId}`}
                              >
                                {creatingTransfer === clinic.clinicId ? (
                                  <Loader2 className="h-3 w-3 animate-spin mr-1" />
                                ) : (
                                  <CheckCircle2 className="h-3 w-3 mr-1" />
                                )}
                                Confirmar
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              className="rounded-full text-xs"
                              onClick={() => {
                                setHistoryClinicFilter(clinic.clinicId);
                                fetchTransferHistory(clinic.clinicId);
                                setHistoryModalOpen(true);
                              }}
                              data-testid={`button-view-history-${clinic.clinicId}`}
                            >
                              <Eye className="h-3 w-3 mr-1" />
                              Ver
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </>
          )}
        </div>
      </main>
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0" hideCloseButton data-testid="modal-new-clinic">
          <DialogHeader className="shrink-0 bg-[#4a9f91] text-white px-6 py-4 rounded-t-lg">
            <DialogTitle className="text-white">Nova Clínica</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
            <div className="flex-1 min-h-0 overflow-y-auto px-6 pr-4">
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
                      onChange={(e) => setFormData({ ...formData, cnpj: formatCNPJ(e.target.value) })}
                      placeholder="00.000.000/0000-00"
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
                      onChange={(e) => setFormData({ ...formData, phone: formatPhone(e.target.value) })}
                      placeholder="(00) 00000-0000"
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
                    <Label htmlFor="city">Cidade</Label>
                    <Input
                      id="city"
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      required
                      data-testid="input-clinic-city"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="state">Estado</Label>
                    <Input
                      id="state"
                      value={formData.state}
                      onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                      placeholder="RS"
                      maxLength={2}
                      required
                      data-testid="input-clinic-state"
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
                        <SelectItem value="basic" data-testid="select-item-basic">Básico</SelectItem>
                        <SelectItem value="premium" data-testid="select-item-premium">Premium</SelectItem>
                        <SelectItem value="enterprise" data-testid="select-item-enterprise">Enterprise</SelectItem>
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
                  <div className="flex items-center gap-3">
                    <Checkbox
                      id="moduleTelemedicine"
                      checked={formData.moduleTelemedicine}
                      onCheckedChange={(checked) => setFormData({ ...formData, moduleTelemedicine: !!checked })}
                      data-testid="checkbox-module-telemedicine"
                    />
                    <Label htmlFor="moduleTelemedicine" className="text-sm font-normal cursor-pointer">
                      Telemedicina
                    </Label>
                  </div>
                  <div className="flex items-center gap-3">
                    <Checkbox
                      id="moduleAutoConfirmation"
                      checked={formData.moduleAutoConfirmation}
                      onCheckedChange={(checked) => setFormData({ ...formData, moduleAutoConfirmation: !!checked })}
                      data-testid="checkbox-module-auto-confirmation"
                    />
                    <Label htmlFor="moduleAutoConfirmation" className="text-sm font-normal cursor-pointer">
                      Confirmação de Agenda Automatizada
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="moduleOnlinePayments"
                      checked={formData.moduleOnlinePayments}
                      onCheckedChange={(checked) => setFormData({ ...formData, moduleOnlinePayments: !!checked })}
                    />
                    <Label htmlFor="moduleOnlinePayments" className="text-sm font-normal cursor-pointer">
                      Pagamentos Online (Stripe)
                    </Label>
                  </div>
                  {formData.moduleOnlinePayments && (
                    <div className="ml-6 mt-2 p-3 bg-blue-50 rounded-lg space-y-3 border border-blue-200/50">
                      <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Taxas por Transação Online (%)</p>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">PIX</Label>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            max="100"
                            value={formData.onlineFeePixPercent}
                            onChange={(e) => setFormData({ ...formData, onlineFeePixPercent: e.target.value })}
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Crédito</Label>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            max="100"
                            value={formData.onlineFeeCreditPercent}
                            onChange={(e) => setFormData({ ...formData, onlineFeeCreditPercent: e.target.value })}
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Débito</Label>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            max="100"
                            value={formData.onlineFeeDebitPercent}
                            onChange={(e) => setFormData({ ...formData, onlineFeeDebitPercent: e.target.value })}
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Apple Pay</Label>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            max="100"
                            value={formData.onlineFeeApplePayPercent}
                            onChange={(e) => setFormData({ ...formData, onlineFeeApplePayPercent: e.target.value })}
                            className="h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Google Pay</Label>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            max="100"
                            value={formData.onlineFeeGooglePayPercent}
                            onChange={(e) => setFormData({ ...formData, onlineFeeGooglePayPercent: e.target.value })}
                            className="h-8 text-sm"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-4 mt-4">
                    <div className="space-y-2">
                      <Label htmlFor="monthlyCredits">Créditos Mensais de IA</Label>
                      <Input
                        id="monthlyCredits"
                        type="number"
                        value={formData.monthlyCredits}
                        onChange={(e) => setFormData({ ...formData, monthlyCredits: parseInt(e.target.value) || 0 })}
                        data-testid="input-monthly-credits"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="monthlyMessageCredits">Créditos de Disparo de Mensagens</Label>
                      <Input
                        id="monthlyMessageCredits"
                        type="number"
                        value={formData.monthlyMessageCredits}
                        onChange={(e) => setFormData({ ...formData, monthlyMessageCredits: parseInt(e.target.value) || 0 })}
                        data-testid="input-monthly-message-credits"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4 mt-4">
                    <div className="space-y-2">
                      <Label htmlFor="creditsResetDay">Dia de Renovação</Label>
                      <Select
                        value={String(formData.creditsResetDay)}
                        onValueChange={(value) => setFormData({ ...formData, creditsResetDay: parseInt(value) })}
                      >
                        <SelectTrigger id="creditsResetDay" data-testid="select-credits-reset-day">
                          <SelectValue placeholder="Selecionar dia" />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                            <SelectItem key={day} value={String(day)}>
                              Dia {day}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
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

            <DialogFooter className="shrink-0 bg-white border-t px-6 py-4 flex gap-3 sm:flex-row">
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

      {/* Edit Clinic Modal */}
      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0" hideCloseButton data-testid="modal-edit-clinic">
          <DialogHeader className="shrink-0 bg-[#4a9f91] text-white px-6 py-4 rounded-t-lg">
            <DialogTitle className="text-white">Editar Clínica</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleEditSubmit} className="flex flex-col flex-1 min-h-0">
            <div className="flex-1 min-h-0 overflow-y-auto px-6 pr-4">
              <div className="grid gap-6 py-4">
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-3">Dados da Clínica</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="edit-name">Nome da Clínica</Label>
                      <Input
                        id="edit-name"
                        value={editFormData.name}
                        onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                        required
                        data-testid="input-edit-clinic-name"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-cnpj">CNPJ</Label>
                      <Input
                        id="edit-cnpj"
                        value={editFormData.cnpj}
                        onChange={(e) => setEditFormData({ ...editFormData, cnpj: formatCNPJ(e.target.value) })}
                        placeholder="00.000.000/0000-00"
                        required
                        data-testid="input-edit-clinic-cnpj"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-email">Email</Label>
                      <Input
                        id="edit-email"
                        type="email"
                        value={editFormData.email}
                        onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
                        required
                        data-testid="input-edit-clinic-email"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-phone">Telefone</Label>
                      <Input
                        id="edit-phone"
                        value={editFormData.phone}
                        onChange={(e) => setEditFormData({ ...editFormData, phone: formatPhone(e.target.value) })}
                        placeholder="(00) 00000-0000"
                        required
                        data-testid="input-edit-clinic-phone"
                      />
                    </div>
                    <div className="space-y-2 col-span-2">
                      <Label htmlFor="edit-address">Endereço</Label>
                      <Input
                        id="edit-address"
                        value={editFormData.address}
                        onChange={(e) => setEditFormData({ ...editFormData, address: e.target.value })}
                        required
                        data-testid="input-edit-clinic-address"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-city">Cidade</Label>
                      <Input
                        id="edit-city"
                        value={editFormData.city}
                        onChange={(e) => setEditFormData({ ...editFormData, city: e.target.value })}
                        required
                        data-testid="input-edit-clinic-city"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-state">Estado</Label>
                      <Input
                        id="edit-state"
                        value={editFormData.state}
                        onChange={(e) => setEditFormData({ ...editFormData, state: e.target.value })}
                        placeholder="RS"
                        maxLength={2}
                        required
                        data-testid="input-edit-clinic-state"
                      />
                    </div>
                    <div className="space-y-2 col-span-2">
                      <Label htmlFor="edit-admin">Administrador</Label>
                      <Input
                        id="edit-admin"
                        value={clinicAdminName || "Não definido"}
                        disabled
                        className="bg-slate-50"
                        data-testid="input-edit-clinic-admin"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-plan">Plano</Label>
                      <Select
                        value={editFormData.plan}
                        onValueChange={handleEditPlanChange}
                      >
                        <SelectTrigger data-testid="select-edit-clinic-plan">
                          <SelectValue placeholder="Selecione o plano" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="basic">Básico</SelectItem>
                          <SelectItem value="premium">Premium</SelectItem>
                          <SelectItem value="enterprise">Enterprise</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-status">Status</Label>
                      <Select
                        value={editFormData.status}
                        onValueChange={(value: "active" | "suspended" | "cancelled") => setEditFormData({ ...editFormData, status: value })}
                      >
                        <SelectTrigger data-testid="select-edit-clinic-status">
                          <SelectValue placeholder="Selecione o status" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="active">Ativa</SelectItem>
                          <SelectItem value="suspended">Suspensa</SelectItem>
                          <SelectItem value="cancelled">Cancelada</SelectItem>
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
                        id="edit-moduleWaitlist"
                        checked={editFormData.moduleWaitlist}
                        onCheckedChange={(checked) => setEditFormData({ ...editFormData, moduleWaitlist: !!checked })}
                        data-testid="checkbox-edit-module-waitlist"
                      />
                      <Label htmlFor="edit-moduleWaitlist" className="text-sm font-normal cursor-pointer">
                        Lista de Espera Inteligente
                      </Label>
                    </div>
                    <div className="flex items-center gap-3">
                      <Checkbox
                        id="edit-moduleAiTranscription"
                        checked={editFormData.moduleAiTranscription}
                        onCheckedChange={(checked) => setEditFormData({ ...editFormData, moduleAiTranscription: !!checked })}
                        data-testid="checkbox-edit-module-ai"
                      />
                      <Label htmlFor="edit-moduleAiTranscription" className="text-sm font-normal cursor-pointer">
                        Consulta transcrita por IA
                      </Label>
                    </div>
                    <div className="flex items-center gap-3">
                      <Checkbox
                        id="edit-moduleTelemedicine"
                        checked={editFormData.moduleTelemedicine}
                        onCheckedChange={(checked) => setEditFormData({ ...editFormData, moduleTelemedicine: !!checked })}
                        data-testid="checkbox-edit-module-telemedicine"
                      />
                      <Label htmlFor="edit-moduleTelemedicine" className="text-sm font-normal cursor-pointer">
                        Telemedicina
                      </Label>
                    </div>
                    <div className="flex items-center gap-3">
                      <Checkbox
                        id="edit-moduleAutoConfirmation"
                        checked={editFormData.moduleAutoConfirmation}
                        onCheckedChange={(checked) => setEditFormData({ ...editFormData, moduleAutoConfirmation: !!checked })}
                        data-testid="checkbox-edit-module-auto-confirmation"
                      />
                      <Label htmlFor="edit-moduleAutoConfirmation" className="text-sm font-normal cursor-pointer">
                        Confirmação de Agenda Automatizada
                      </Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="edit-moduleOnlinePayments"
                        checked={editFormData.moduleOnlinePayments}
                        onCheckedChange={(checked) => setEditFormData({ ...editFormData, moduleOnlinePayments: !!checked })}
                      />
                      <Label htmlFor="edit-moduleOnlinePayments" className="text-sm font-normal cursor-pointer">
                        Pagamentos Online (Stripe)
                      </Label>
                    </div>
                    {editFormData.moduleOnlinePayments && (
                      <div className="ml-6 mt-2 p-3 bg-blue-50 rounded-lg space-y-3 border border-blue-200/50">
                        <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Taxas por Transação Online (%)</p>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <Label className="text-xs">PIX</Label>
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              max="100"
                              value={editFormData.onlineFeePixPercent}
                              onChange={(e) => setEditFormData({ ...editFormData, onlineFeePixPercent: e.target.value })}
                              className="h-8 text-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Crédito</Label>
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              max="100"
                              value={editFormData.onlineFeeCreditPercent}
                              onChange={(e) => setEditFormData({ ...editFormData, onlineFeeCreditPercent: e.target.value })}
                              className="h-8 text-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Débito</Label>
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              max="100"
                              value={editFormData.onlineFeeDebitPercent}
                              onChange={(e) => setEditFormData({ ...editFormData, onlineFeeDebitPercent: e.target.value })}
                              className="h-8 text-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Apple Pay</Label>
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              max="100"
                              value={editFormData.onlineFeeApplePayPercent}
                              onChange={(e) => setEditFormData({ ...editFormData, onlineFeeApplePayPercent: e.target.value })}
                              className="h-8 text-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Google Pay</Label>
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              max="100"
                              value={editFormData.onlineFeeGooglePayPercent}
                              onChange={(e) => setEditFormData({ ...editFormData, onlineFeeGooglePayPercent: e.target.value })}
                              className="h-8 text-sm"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-4 mt-4">
                      <div className="space-y-2">
                        <Label htmlFor="edit-monthlyCredits">Limite Mensal de IA</Label>
                        <Input
                          id="edit-monthlyCredits"
                          type="number"
                          value={editFormData.monthlyCredits}
                          onChange={(e) => setEditFormData({ ...editFormData, monthlyCredits: parseInt(e.target.value) || 0 })}
                          data-testid="input-edit-monthly-credits"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="edit-currentCredits">Créditos Atuais de IA</Label>
                        <Input
                          id="edit-currentCredits"
                          type="number"
                          value={editFormData.currentCredits}
                          onChange={(e) => setEditFormData({ ...editFormData, currentCredits: parseInt(e.target.value) || 0 })}
                          data-testid="input-edit-current-credits"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4 mt-4">
                      <div className="space-y-2">
                        <Label htmlFor="edit-currentMessageCredits">Créditos de Disparo de Mensagens</Label>
                        <Input
                          id="edit-currentMessageCredits"
                          type="number"
                          value={editFormData.currentMessageCredits}
                          onChange={(e) => setEditFormData({ ...editFormData, currentMessageCredits: parseInt(e.target.value) || 0 })}
                          data-testid="input-edit-current-message-credits"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4 mt-4">
                      <div className="space-y-2">
                        <Label htmlFor="edit-creditsResetDay">Dia de Renovação</Label>
                        <Select
                          value={String(editFormData.creditsResetDay)}
                          onValueChange={(value) => setEditFormData({ ...editFormData, creditsResetDay: parseInt(value) })}
                        >
                          <SelectTrigger id="edit-creditsResetDay" data-testid="select-edit-credits-reset-day">
                            <SelectValue placeholder="Selecionar dia" />
                          </SelectTrigger>
                          <SelectContent>
                            {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                              <SelectItem key={day} value={String(day)}>
                                Dia {day}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="edit-monthlyPrice">Valor Mensal (R$)</Label>
                        <Input
                          id="edit-monthlyPrice"
                          type="text"
                          value={editFormData.monthlyPrice}
                          onChange={(e) => setEditFormData({ ...editFormData, monthlyPrice: e.target.value })}
                          data-testid="input-edit-monthly-price"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-4 border-t border-slate-200">
                  <h3 className="text-sm font-semibold text-teal-700 mb-2">Acesso à Clínica</h3>
                  <p className="text-xs text-slate-500 mb-3">Entrar diretamente na conta da clínica como administrador.</p>
                  <Button
                    type="button"
                    className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]"
                    onClick={handleEnterClinic}
                    disabled={isEnteringClinic}
                    data-testid="button-enter-clinic"
                  >
                    <DoorOpen className="w-4 h-4 mr-2" />
                    {isEnteringClinic ? "Acessando..." : "Entrar na Clínica"}
                  </Button>
                </div>

                <div className="p-4 border-t border-slate-200">
                  <h3 className="text-sm font-semibold text-amber-700 mb-3">Alterar Senha do Administrador</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="admin-newPassword" className="text-xs">Nova Senha</Label>
                      <Input
                        id="admin-newPassword"
                        type="password"
                        value={adminPasswordData.newPassword}
                        onChange={(e) => setAdminPasswordData({ ...adminPasswordData, newPassword: e.target.value })}
                        placeholder="Mínimo 6 caracteres"
                        data-testid="input-admin-new-password"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="admin-confirmPassword" className="text-xs">Confirmar Senha</Label>
                      <Input
                        id="admin-confirmPassword"
                        type="password"
                        value={adminPasswordData.confirmPassword}
                        onChange={(e) => setAdminPasswordData({ ...adminPasswordData, confirmPassword: e.target.value })}
                        placeholder="Repita a senha"
                        data-testid="input-admin-confirm-password"
                      />
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-full mt-3 border-amber-300 text-amber-700 hover:bg-amber-100"
                    onClick={handleResetAdminPassword}
                    disabled={isResettingAdminPassword || !adminPasswordData.newPassword || !adminPasswordData.confirmPassword}
                    data-testid="button-reset-admin-password"
                  >
                    <Key className="w-4 h-4 mr-2" />
                    {isResettingAdminPassword ? "Alterando..." : "Alterar Senha"}
                  </Button>
                </div>

                <div className="p-4 border-t border-slate-200">
                  <h3 className="text-sm font-semibold text-red-700 mb-2">Zona de Perigo</h3>
                  <p className="text-xs text-slate-500 mb-3">Esta ação não pode ser desfeita. Todos os dados da clínica serão excluídos permanentemente.</p>
                  <Button
                    type="button"
                    variant="destructive"
                    className="rounded-full"
                    onClick={() => setIsDeleteDialogOpen(true)}
                    data-testid="button-delete-clinic"
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Excluir Clínica
                  </Button>
                </div>
              </div>
            </div>

            <DialogFooter className="shrink-0 bg-white border-t px-6 py-4 flex gap-3 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsEditModalOpen(false)}
                className="flex-1 rounded-full"
                data-testid="button-edit-cancel"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 rounded-full"
                data-testid="button-edit-submit"
              >
                {isSubmitting ? "Salvando..." : "Salvar Alterações"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar Exclusão</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir a clínica <strong>{selectedClinic?.name}</strong>?
              <br /><br />
              Esta ação é irreversível e todos os dados serão perdidos permanentemente, incluindo:
              <ul className="list-disc list-inside mt-2 text-left">
                <li>Pacientes e prontuários</li>
                <li>Agendamentos</li>
                <li>Equipe médica</li>
                <li>Configurações</li>
              </ul>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex gap-3 sm:flex-row">
            <AlertDialogCancel 
              className="flex-1 rounded-full"
              data-testid="button-delete-cancel"
            >
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteClinic}
              disabled={isDeleting}
              className="flex-1 rounded-full bg-red-600 hover:bg-red-700"
              data-testid="button-delete-confirm"
            >
              {isDeleting ? "Excluindo..." : "Sim, Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Profile Modal */}
      <Dialog open={isProfileModalOpen} onOpenChange={setIsProfileModalOpen}>
        <DialogContent className="max-w-md" data-testid="modal-profile">
          <DialogHeader>
            <DialogTitle>Minha Conta</DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">Informações do Usuário</h3>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500">Nome:</span>
                  <span className="text-sm font-medium">{user?.name || "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500">Usuário:</span>
                  <span className="text-sm font-medium">{user?.username || "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500">Perfil:</span>
                  <span className="text-sm font-medium">Master Admin</span>
                </div>
              </div>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-4">
              <h3 className="text-sm font-semibold text-gray-700">Alterar Senha</h3>
              <div className="space-y-3">
                <div className="space-y-2">
                  <Label htmlFor="currentPassword">Senha Atual</Label>
                  <Input
                    id="currentPassword"
                    type="password"
                    value={passwordData.currentPassword}
                    onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                    required
                    data-testid="input-current-password"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="newPassword">Nova Senha</Label>
                  <Input
                    id="newPassword"
                    type="password"
                    value={passwordData.newPassword}
                    onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                    required
                    data-testid="input-new-password"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">Confirmar Nova Senha</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    value={passwordData.confirmPassword}
                    onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                    required
                    data-testid="input-confirm-password"
                  />
                </div>
              </div>
              <DialogFooter className="flex gap-3 sm:flex-row pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setPasswordData({ currentPassword: "", newPassword: "", confirmPassword: "" });
                    setIsProfileModalOpen(false);
                  }}
                  className="flex-1 rounded-full"
                  data-testid="button-profile-cancel"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={isChangingPassword}
                  className="flex-1 rounded-full"
                  data-testid="button-change-password"
                >
                  {isChangingPassword ? "Alterando..." : "Alterar Senha"}
                </Button>
              </DialogFooter>
            </form>
          </div>
        </DialogContent>
      </Dialog>
      {/* Transactions Detail Modal */}
      <Dialog open={transactionsModalOpen} onOpenChange={setTransactionsModalOpen}>
        <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col p-0" hideCloseButton>
          <DialogHeader className="shrink-0 bg-[#4a9f91] text-white px-6 py-4 rounded-t-lg">
            <DialogTitle className="text-white flex items-center gap-2">
              <Wallet className="h-5 w-5" />
              Transações Online — {transactionsClinicName}
            </DialogTitle>
          </DialogHeader>
          <div className="px-4 py-2 bg-slate-50 border-b">
            <p className="text-xs text-slate-500 capitalize">{getMonthLabel()} • {transactionsData.length} transação(ões)</p>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto">
            {transactionsLoading ? (
              <div className="p-8 text-center text-gray-500 flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Carregando transações...
              </div>
            ) : transactionsData.length === 0 ? (
              <div className="p-8 text-center text-gray-400">
                <Wallet className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>Nenhuma transação online neste período</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead>Horário</TableHead>
                    <TableHead>Paciente</TableHead>
                    <TableHead>Médico</TableHead>
                    <TableHead>Especialidade</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Pagamento</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactionsData.map((tx) => (
                    <TableRow key={tx.id}>
                      <TableCell className="text-sm">
                        {new Date(tx.date + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                      </TableCell>
                      <TableCell className="text-sm">{tx.time}</TableCell>
                      <TableCell className="font-medium text-sm">{tx.patientName}</TableCell>
                      <TableCell className="text-sm">{tx.doctor}</TableCell>
                      <TableCell className="text-sm text-slate-500">{tx.specialty || '-'}</TableCell>
                      <TableCell className="text-sm">
                        {tx.attendanceType === 'telemedicina' ? (
                          <span className="text-blue-600">Telemedicina</span>
                        ) : (
                          <span className="text-slate-600">Presencial</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-xs font-medium">
                          {getMethodLabel(tx.paymentMethod || '')}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-semibold text-sm text-[#4a9f91]">
                        R$ {parseFloat(tx.paymentAmount || '0').toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
          <div className="shrink-0 px-6 py-3 border-t bg-slate-50 flex items-center justify-between">
            <div className="text-sm text-slate-600">
              <span className="font-medium">Total:</span>{' '}
              <span className="font-bold text-[#4a9f91]">
                R$ {transactionsData.reduce((s, tx) => s + (parseFloat(tx.paymentAmount || '0') || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <Button
              variant="outline"
              className="rounded-full"
              onClick={() => setTransactionsModalOpen(false)}
            >
              Fechar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={historyModalOpen} onOpenChange={setHistoryModalOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh] flex flex-col p-0" hideCloseButton>
          <DialogHeader className="shrink-0 bg-[#4a9f91] text-white px-6 py-4 rounded-t-lg">
            <DialogTitle className="text-white flex items-center gap-2">
              <History className="h-5 w-5" />
              Histórico de Repasses
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 min-h-0 overflow-y-auto">
            <div className="p-4">
              <div className="flex items-center gap-3 mb-4">
                <Select value={historyClinicFilter} onValueChange={(val) => {
                  setHistoryClinicFilter(val);
                  fetchTransferHistory(val === 'all' ? undefined : val);
                }}>
                  <SelectTrigger className="w-64 rounded-full">
                    <SelectValue placeholder="Filtrar por clínica" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas as clínicas</SelectItem>
                    {clinics.map(c => (
                      <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {historyLoading ? (
                <div className="p-8 text-center text-gray-500 flex items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Carregando...
                </div>
              ) : transferHistory.length === 0 ? (
                <div className="p-8 text-center text-gray-400">
                  <History className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>Nenhum repasse registrado</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Clínica</TableHead>
                      <TableHead>Período</TableHead>
                      <TableHead className="text-right">Bruto</TableHead>
                      <TableHead className="text-right">Taxas</TableHead>
                      <TableHead className="text-right">Líquido</TableHead>
                      <TableHead className="text-center">Status</TableHead>
                      <TableHead>Data</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transferHistory.map((transfer) => (
                      <TableRow key={transfer.id}>
                        <TableCell className="font-medium">{transfer.clinicName}</TableCell>
                        <TableCell className="text-sm text-slate-500">
                          {new Date(transfer.periodStart + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} - {new Date(transfer.periodEnd + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                        </TableCell>
                        <TableCell className="text-right">R$ {parseFloat(transfer.grossAmount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</TableCell>
                        <TableCell className="text-right text-red-500">- R$ {parseFloat(transfer.feeAmount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</TableCell>
                        <TableCell className="text-right font-semibold text-[#4a9f91]">R$ {parseFloat(transfer.netAmount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</TableCell>
                        <TableCell className="text-center">
                          {transfer.status === 'paid' ? (
                            <span className="inline-flex items-center gap-1 text-green-600 text-sm font-medium">
                              <CheckCircle2 className="h-4 w-4" />
                              Pago
                            </span>
                          ) : (
                            <span className="text-amber-500 text-sm font-medium">Pendente</span>
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-slate-500">
                          {transfer.paidAt ? new Date(transfer.paidAt).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </div>
          <DialogFooter className="flex gap-3 sm:flex-row px-6 py-4 border-t">
            <Button
              variant="outline"
              className="flex-1 rounded-full"
              onClick={() => {
                setHistoryModalOpen(false);
                setHistoryClinicFilter('');
              }}
            >
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

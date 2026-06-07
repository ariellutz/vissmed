import React, { useState, useMemo, useEffect } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import AdminLayout from "@/components/layout/admin-layout";
import cashRegisterIcon from "@assets/image_1778248803189.png";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { 
  format, 
  startOfDay, 
  endOfDay, 
  startOfWeek, 
  endOfWeek, 
  startOfMonth, 
  endOfMonth
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { 
  Wallet, 
  TrendingUp, 
  Users, 
  Building2, 
  Receipt, 
  CheckCircle, 
  XCircle, 
  AlertCircle,
  Download,
  Calendar as CalendarIcon,
  Settings,
  Loader2,
  DollarSign,
  ArrowUpCircle,
  ArrowDownCircle,
  Clock,
  LockKeyhole,
  Unlock,
  Plus,
  Trash2,
  X,
  History,
  CircleDollarSign,
  BanknoteIcon,
  CreditCard,
  Stethoscope,
  RotateCcw,
  Search,
  ArrowLeft,
  FileText
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import jsPDF from "jspdf";
import { cn } from "@/lib/utils";
import vissmedLogoWhite from "@/assets/vissmed-logo-white.png";
import vissmedPocketLogo from "@/assets/vissmed-pocket-logo.png";

type PeriodFilter = "hoje" | "semana" | "mes" | "custom";

interface FinanceSummary {
  totalRevenue: number;
  totalAppointments: number;
  completedAppointments: number;
  cancelledAppointments: number;
  noShowAppointments: number;
  cancellationRate: number;
  noShowRate: number;
  completionRate: number;
  averageTicket: number;
}

interface DoctorRevenue {
  doctorName: string;
  profileImage: string | null;
  totalRevenue: number;
  totalFees: number;
  netRevenue: number;
  appointmentCount: number;
  clinicPercentage: number;
  doctorPayout: number;
  clinicShare: number;
}

interface ConvenioRevenue {
  convenioId: string | null;
  convenioName: string;
  totalRevenue: number;
  appointmentCount: number;
  averageTicket: number;
}

interface AppointmentTypeRevenueApi {
  consultation: { revenue: number; count: number };
  follow_up: { revenue: number; count: number };
  exam: { revenue: number; count: number };
}

interface AppointmentTypeRevenue {
  type: string;
  label: string;
  count: number;
  revenue: number;
}

interface PaymentMethodRevenueApi {
  [key: string]: { revenue: number; count: number };
}

interface PaymentMethodRevenue {
  method: string;
  label: string;
  count: number;
  revenue: number;
  percentage: number;
}

interface CashDrawerSummary {
  totalCash: number;
  cashCount: number;
  totalChange: number;
  expectedCash: number;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

function formatDateBR(date: Date): string {
  return format(date, "dd/MM/yyyy", { locale: ptBR });
}

interface CashTransaction {
  id: string;
  sessionId: string;
  type: string;
  amount: string;
  description: string | null;
  category: string;
  createdBy: string;
  createdAt: string;
  paymentMethod: string | null;
  appointmentId: string | null;
}

interface CashSession {
  id: string;
  clinicId: string | null;
  openedBy: string;
  openedAt: string;
  closedBy: string | null;
  closedAt: string | null;
  openingBalance: string;
  closingBalance: string | null;
  expectedBalance: string | null;
  difference: string | null;
  status: string;
  notes: string | null;
  transactions?: CashTransaction[];
}

export default function FinanceiroPage() {
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>("mes");
  const [customStartDate, setCustomStartDate] = useState<Date | undefined>(undefined);
  const [customEndDate, setCustomEndDate] = useState<Date | undefined>(undefined);
  const [startDateOpen, setStartDateOpen] = useState(false);
  const [endDateOpen, setEndDateOpen] = useState(false);
  const [feesModalOpen, setFeesModalOpen] = useState(false);
  const [feesForm, setFeesForm] = useState({
    creditFeePercentage: "0",
    debitFeePercentage: "0",
    pixFeePercentage: "0",
    pixOnlineFeePercentage: "0",
    creditoOnlineFeePercentage: "0",
    debitoOnlineFeePercentage: "0"
  });
  const [savingFees, setSavingFees] = useState(false);
  const [caixaOpen, setCaixaOpen] = useState(false);
  const [openCaixaModal, setOpenCaixaModal] = useState(false);
  const [closeCaixaModal, setCloseCaixaModal] = useState(false);
  const [addTransactionModal, setAddTransactionModal] = useState(false);
  const [historyModal, setHistoryModal] = useState(false);
  const [selectedHistorySession, setSelectedHistorySession] = useState<CashSession | null>(null);
  const [openingBalance, setOpeningBalance] = useState("");
  const [openingNotes, setOpeningNotes] = useState("");
  const [closingBalance, setClosingBalance] = useState("");
  const [closingNotes, setClosingNotes] = useState("");
  const [cashSearchTerm, setCashSearchTerm] = useState("");
  const [txType, setTxType] = useState<"entry" | "withdrawal">("entry");
  const [txAmount, setTxAmount] = useState("");
  const [txDescription, setTxDescription] = useState("");
  const [txCategory, setTxCategory] = useState("");
  const [nfseModal, setNfseModal] = useState(false);
  const [nfseTransaction, setNfseTransaction] = useState<CashTransaction | null>(null);
  const [nfseForm, setNfseForm] = useState({
    cpf_cnpj: "",
    nome: "",
    email: "",
    discriminacao: "Consulta médica",
    valor: "",
    codigo_servico: "0801",
    aliquota_iss: "5",
  });
  const [nfseLoading, setNfseLoading] = useState(false);
  const [nfseResult, setNfseResult] = useState<{ success: boolean; ref?: string; status?: string; error?: string } | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { startDate, endDate } = useMemo(() => {
    const now = new Date();
    switch (periodFilter) {
      case "hoje":
        return { startDate: startOfDay(now), endDate: endOfDay(now) };
      case "semana":
        return { startDate: startOfWeek(now, { locale: ptBR }), endDate: endOfWeek(now, { locale: ptBR }) };
      case "mes":
        return { startDate: startOfMonth(now), endDate: endOfMonth(now) };
      case "custom":
        return {
          startDate: customStartDate ? startOfDay(customStartDate) : startOfMonth(now),
          endDate: customEndDate ? endOfDay(customEndDate) : endOfMonth(now),
        };
      default:
        return { startDate: startOfMonth(now), endDate: endOfMonth(now) };
    }
  }, [periodFilter, customStartDate, customEndDate]);

  const dateParams = useMemo(() => {
    return `startDate=${format(startDate, "yyyy-MM-dd")}&endDate=${format(endDate, "yyyy-MM-dd")}`;
  }, [startDate, endDate]);

  const { data: summary, isLoading: loadingSummary } = useQuery<FinanceSummary>({
    queryKey: ["/api/finance/summary", dateParams],
    queryFn: async () => {
      const res = await fetch(`/api/finance/summary?${dateParams}`);
      if (!res.ok) throw new Error("Failed to fetch summary");
      return res.json();
    },
    refetchInterval: 10000,
  });

  const { data: doctorRevenue = [], isLoading: loadingDoctors } = useQuery<DoctorRevenue[]>({
    queryKey: ["/api/finance/by-doctor", dateParams],
    queryFn: async () => {
      const res = await fetch(`/api/finance/by-doctor?${dateParams}`);
      if (!res.ok) throw new Error("Failed to fetch doctor revenue");
      return res.json();
    },
    refetchInterval: 10000,
  });

  const { data: convenioRevenue = [], isLoading: loadingConvenios } = useQuery<ConvenioRevenue[]>({
    queryKey: ["/api/finance/by-convenio", dateParams],
    queryFn: async () => {
      const res = await fetch(`/api/finance/by-convenio?${dateParams}`);
      if (!res.ok) throw new Error("Failed to fetch convenio revenue");
      return res.json();
    },
    refetchInterval: 10000,
  });

  const { data: appointmentTypeRevenue = [], isLoading: loadingAppointmentTypes } = useQuery<AppointmentTypeRevenue[]>({
    queryKey: ["/api/finance/by-appointment-type", dateParams],
    queryFn: async () => {
      const res = await fetch(`/api/finance/by-appointment-type?${dateParams}`);
      if (!res.ok) throw new Error("Failed to fetch appointment type revenue");
      const data: AppointmentTypeRevenueApi = await res.json();
      const labels: Record<string, string> = {
        consultation: "Consulta",
        follow_up: "Retorno",
        exam: "Exame",
      };
      const result: AppointmentTypeRevenue[] = [];
      for (const [key, value] of Object.entries(data)) {
        if (value && (value.revenue > 0 || value.count > 0)) {
          result.push({
            type: key,
            label: labels[key] || key,
            count: value.count,
            revenue: value.revenue,
          });
        }
      }
      return result;
    },
    refetchInterval: 10000,
  });

  const { data: paymentMethodRevenue = [], isLoading: loadingPaymentMethods } = useQuery<PaymentMethodRevenue[]>({
    queryKey: ["/api/finance/by-payment-method", dateParams],
    refetchInterval: 10000,
    queryFn: async () => {
      const res = await fetch(`/api/finance/by-payment-method?${dateParams}`);
      if (!res.ok) throw new Error("Failed to fetch payment method revenue");
      const data: PaymentMethodRevenueApi = await res.json();
      const labels: Record<string, string> = {
        dinheiro: "Dinheiro",
        credito: "Cartão de Crédito",
        debito: "Cartão de Débito",
        pix: "PIX",
        pix_online: "PIX Online",
        credito_online: "Crédito Online",
        debito_online: "Débito Online",
        apple_pay: "Apple Pay",
        google_pay: "Google Pay",
        cortesia: "Cortesia",
        credito_paciente: "Crédito do Paciente",
      };
      const total = Object.values(data).reduce((sum, v) => sum + (v?.revenue || 0), 0);
      const result: PaymentMethodRevenue[] = [];
      for (const [key, value] of Object.entries(data)) {
        if (value && (value.revenue > 0 || value.count > 0)) {
          result.push({
            method: key,
            label: labels[key] || key,
            count: value.count,
            revenue: value.revenue,
            percentage: total > 0 ? (value.revenue / total) * 100 : 0,
          });
        }
      }
      return result;
    },
  });

  const { data: cashDrawerSummary, isLoading: loadingCashDrawer } = useQuery<CashDrawerSummary>({
    queryKey: ["/api/finance/cash-drawer", dateParams],
    queryFn: async () => {
      const res = await fetch(`/api/finance/cash-drawer?${dateParams}`);
      if (!res.ok) throw new Error("Failed to fetch cash drawer summary");
      return res.json();
    },
    refetchInterval: 10000,
  });

  const { data: clinicSettings } = useQuery({
    queryKey: ["/api/clinic-settings"],
    queryFn: async () => {
      const res = await fetch("/api/clinic-settings", { credentials: "include" });
      if (!res.ok) return null;
      return res.json();
    }
  });

  const { data: nfseEmissions = [] } = useQuery<any[]>({
    queryKey: ["/api/nfse/list"],
    queryFn: async () => {
      const res = await fetch("/api/nfse/list", { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    refetchInterval: 30000,
  });

  const nfseBySource = useMemo(() => {
    const m = new Map<string, any>();
    for (const e of nfseEmissions) {
      if (e.sourceId) m.set(e.sourceId, e);
    }
    return m;
  }, [nfseEmissions]);

  const nfseStatusLabel = (status: string) => {
    switch (status) {
      case 'autorizado': return 'NFS-e autorizada';
      case 'processando_autorizacao': return 'NFS-e processando';
      case 'cancelado': return 'NFS-e cancelada';
      case 'erro_autorizacao': return 'NFS-e com erro';
      default: return status;
    }
  };

  const cancelNfse = async (ref: string) => {
    try {
      const res = await fetch(`/api/nfse/cancel/${ref}`, { method: "POST", credentials: "include" });
      const data = await res.json();
      if (res.ok) {
        toast({ title: "NFS-e cancelada" });
        queryClient.invalidateQueries({ queryKey: ["/api/nfse/list"] });
      } else {
        toast({ title: "Erro ao cancelar", description: data.error || "Tente novamente", variant: "destructive" });
      }
    } catch (err: any) {
      toast({ title: "Erro de conexão", description: err.message, variant: "destructive" });
    }
  };

  const { data: paymentFees, isLoading: loadingFees, refetch: refetchFees } = useQuery({
    queryKey: ["/api/finance/payment-fees"],
    queryFn: async () => {
      const res = await fetch("/api/finance/payment-fees", { credentials: "include" });
      if (!res.ok) return null;
      return res.json();
    }
  });

  useEffect(() => {
    if (paymentFees) {
      setFeesForm({
        creditFeePercentage: String(paymentFees.creditFeePercentage || 0),
        debitFeePercentage: String(paymentFees.debitFeePercentage || 0),
        pixFeePercentage: String(paymentFees.pixFeePercentage || 0),
        pixOnlineFeePercentage: String(paymentFees.pixOnlineFeePercentage || 0),
        creditoOnlineFeePercentage: String(paymentFees.creditoOnlineFeePercentage || 0),
        debitoOnlineFeePercentage: String(paymentFees.debitoOnlineFeePercentage || 0)
      });
    }
  }, [paymentFees]);

  const { data: currentCashSession, isLoading: loadingCashSession } = useQuery<CashSession | null>({
    queryKey: ["/api/cash-register/current"],
    queryFn: async () => {
      const res = await fetch("/api/cash-register/current", { credentials: "include" });
      if (!res.ok) return null;
      return res.json();
    },
    refetchInterval: caixaOpen ? 5000 : 30000,
  });

  const { data: cashHistory = [] } = useQuery<CashSession[]>({
    queryKey: ["/api/cash-register/sessions", dateParams],
    queryFn: async () => {
      const res = await fetch(`/api/cash-register/sessions?${dateParams}`, { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: historyModal,
  });

  const invalidateCash = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/cash-register/current"] });
    queryClient.invalidateQueries({ queryKey: ["/api/cash-register/sessions"] });
  };

  const openCaixaMutation = useMutation({
    mutationFn: async (data: { openingBalance: number; notes?: string }) => {
      const res = await fetch("/api/cash-register/open", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Erro ao abrir caixa");
      }
      return res.json();
    },
    onSuccess: () => {
      invalidateCash();
      setOpenCaixaModal(false);
      setOpeningBalance("");
      setOpeningNotes("");
      toast({ title: "Caixa aberto com sucesso!" });
    },
    onError: (err: Error) => {
      toast({ title: err.message, variant: "destructive" });
    },
  });

  const closeCaixaMutation = useMutation({
    mutationFn: async (data: { closingBalance: number; notes?: string }) => {
      const res = await fetch("/api/cash-register/close", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Erro ao fechar caixa");
      }
      return res.json();
    },
    onSuccess: () => {
      invalidateCash();
      setCloseCaixaModal(false);
      setClosingBalance("");
      setClosingNotes("");
      toast({ title: "Caixa fechado com sucesso!" });
    },
    onError: (err: Error) => {
      toast({ title: err.message, variant: "destructive" });
    },
  });

  const addTransactionMutation = useMutation({
    mutationFn: async (data: { type: string; amount: number; description: string; category: string }) => {
      const res = await fetch("/api/cash-register/transaction", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Erro ao registrar movimentação");
      }
      return res.json();
    },
    onSuccess: () => {
      invalidateCash();
      setAddTransactionModal(false);
      setTxAmount("");
      setTxDescription("");
      setTxCategory("");
      toast({ title: "Movimentação registrada!" });
    },
    onError: (err: Error) => {
      toast({ title: err.message, variant: "destructive" });
    },
  });

  const deleteTransactionMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/cash-register/transaction/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Erro ao excluir");
      return res.json();
    },
    onSuccess: () => {
      invalidateCash();
      toast({ title: "Movimentação excluída!" });
    },
  });

  const cashSessionBalance = useMemo(() => {
    if (!currentCashSession?.transactions) return 0;
    const opening = parseFloat(currentCashSession.openingBalance) || 0;
    let balance = opening;
    for (const tx of currentCashSession.transactions) {
      const amt = parseFloat(tx.amount) || 0;
      if (tx.type === 'entry') balance += amt;
      else if (tx.type === 'withdrawal') balance -= amt;
    }
    return balance;
  }, [currentCashSession]);

  const cashTotals = useMemo(() => {
    if (!currentCashSession?.transactions) return { entries: 0, withdrawals: 0, entryCount: 0, withdrawalCount: 0 };
    let entries = 0, withdrawals = 0, entryCount = 0, withdrawalCount = 0;
    for (const tx of currentCashSession.transactions) {
      const amt = parseFloat(tx.amount) || 0;
      if (tx.type === 'entry') { entries += amt; entryCount++; }
      else if (tx.type === 'withdrawal') { withdrawals += amt; withdrawalCount++; }
    }
    return { entries, withdrawals, entryCount, withdrawalCount };
  }, [currentCashSession]);

  const formatCurrencyInput = (value: string): string => {
    const digits = value.replace(/\D/g, '');
    if (!digits) return '';
    const num = parseInt(digits) / 100;
    return num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const parseCurrencyInput = (value: string): number => {
    if (!value) return 0;
    return parseFloat(value.replace(/\./g, '').replace(',', '.')) || 0;
  };

  const sortedDoctorRevenue = useMemo(() => {
    return [...doctorRevenue].sort((a, b) => b.totalRevenue - a.totalRevenue);
  }, [doctorRevenue]);

  const maxDoctorRevenue = useMemo(() => {
    return Math.max(...sortedDoctorRevenue.map(d => d.totalRevenue), 1);
  }, [sortedDoctorRevenue]);

  const totalPaymentMethodRevenue = useMemo(() => {
    return paymentMethodRevenue.reduce((acc, p) => acc + p.revenue, 0) || 1;
  }, [paymentMethodRevenue]);

  const { totalDoctorPayout, totalClinicShare, totalFees } = useMemo(() => {
    const totalPayout = doctorRevenue.reduce((acc, d) => acc + d.doctorPayout, 0);
    const totalShare = doctorRevenue.reduce((acc, d) => acc + d.clinicShare, 0);
    const fees = doctorRevenue.reduce((acc, d) => acc + (d.totalFees || 0), 0);
    return { totalDoctorPayout: totalPayout, totalClinicShare: totalShare, totalFees: fees };
  }, [doctorRevenue]);

  const paymentMethodColors: Record<string, string> = {
    dinheiro: "#22c55e",
    credito: "#3b82f6",
    debito: "#8b5cf6",
    pix: "#06b6d4",
    credito_paciente: "#4a9f91",
  };

  const handleExportPDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    let y = 15;

    // Título
    doc.setFontSize(14);
    doc.setTextColor(74, 159, 145);
    doc.text("Relatório Financeiro - Vissmed", pageWidth / 2, y, { align: "center" });
    y += 6;

    doc.setFontSize(8);
    doc.setTextColor(100);
    doc.text(`Período: ${formatDateBR(startDate)} - ${formatDateBR(endDate)}`, pageWidth / 2, y, { align: "center" });
    y += 10;

    // Taxas de Cartão Configuradas
    if (paymentFees) {
      doc.setFontSize(10);
      doc.setTextColor(0);
      doc.text("Taxas de Cartão Configuradas", 14, y);
      y += 5;

      doc.setFontSize(7);
      doc.setTextColor(60);
      doc.text(`Crédito: ${paymentFees.creditFeePercentage}%   |   Débito: ${paymentFees.debitFeePercentage}%   |   PIX: ${paymentFees.pixFeePercentage}%`, 14, y);
      y += 8;
    }

    // Resumo Financeiro
    doc.setFontSize(10);
    doc.setTextColor(0);
    doc.text("Resumo Financeiro", 14, y);
    y += 5;

    doc.setFontSize(7);
    doc.setTextColor(60);
    const summaryData = [
      ["Receita Total (Bruta)", formatCurrency(summary?.totalRevenue || 0)],
      ["Taxas Cartão/PIX", `-${formatCurrency(totalFees)}`],
      ["Receita Líquida", formatCurrency((summary?.totalRevenue || 0) - totalFees)],
      ["Repasse Médicos", formatCurrency(totalDoctorPayout)],
      ["Receita Clínica", formatCurrency(totalClinicShare)],
      ["Ticket Médio", formatCurrency(summary?.averageTicket || 0)],
    ];
    summaryData.forEach(([label, value]) => {
      doc.text(label, 14, y);
      doc.text(value, 70, y);
      y += 4;
    });
    y += 4;

    // Indicadores de Desempenho
    doc.setFontSize(10);
    doc.setTextColor(0);
    doc.text("Indicadores de Desempenho", 14, y);
    y += 5;

    doc.setFontSize(7);
    doc.setTextColor(60);
    const performanceData = [
      ["Taxa de Conclusão", formatPercent(summary?.completionRate || 0)],
      ["Taxa de Cancelamento", formatPercent(summary?.cancellationRate || 0)],
      ["Taxa de No-Show", formatPercent(summary?.noShowRate || 0)],
      ["Total de Atendimentos", String(summary?.totalAppointments || 0)],
    ];
    performanceData.forEach(([label, value]) => {
      doc.text(label, 14, y);
      doc.text(value, 70, y);
      y += 4;
    });
    y += 6;

    // Receita por Médico
    if (sortedDoctorRevenue.length > 0) {
      doc.setFontSize(10);
      doc.setTextColor(0);
      doc.text("Receita por Médico", 14, y);
      y += 5;

      doc.setFontSize(6);
      doc.setTextColor(100);
      doc.text("Médico", 14, y);
      doc.text("Atend.", 50, y);
      doc.text("Bruta", 65, y);
      doc.text("Taxas", 90, y);
      doc.text("Líquida", 110, y);
      doc.text("Repasse", 135, y);
      doc.text("%", 155, y);
      doc.text("Clínica", 165, y);
      doc.text("%", 190, y);
      y += 4;

      doc.setTextColor(60);
      sortedDoctorRevenue.forEach((doctor) => {
        if (y > 280) {
          doc.addPage();
          y = 15;
        }
        const name = doctor.doctorName.length > 18 ? doctor.doctorName.substring(0, 18) + "..." : doctor.doctorName;
        doc.text(name, 14, y);
        doc.text(String(doctor.appointmentCount), 50, y);
        doc.text(formatCurrency(doctor.totalRevenue), 65, y);
        doc.text(`-${formatCurrency(doctor.totalFees || 0)}`, 90, y);
        doc.text(formatCurrency(doctor.netRevenue), 110, y);
        doc.text(formatCurrency(doctor.doctorPayout), 135, y);
        doc.text(`${100 - doctor.clinicPercentage}%`, 155, y);
        doc.text(formatCurrency(doctor.clinicShare), 165, y);
        doc.text(`${doctor.clinicPercentage}%`, 190, y);
        y += 4;
      });
      y += 6;
    }

    // Receita por Convênio
    if (convenioRevenue.length > 0) {
      if (y > 250) {
        doc.addPage();
        y = 15;
      }

      doc.setFontSize(10);
      doc.setTextColor(0);
      doc.text("Receita por Convênio", 14, y);
      y += 5;

      doc.setFontSize(6);
      doc.setTextColor(100);
      doc.text("Convênio", 14, y);
      doc.text("Atend.", 80, y);
      doc.text("Receita", 100, y);
      doc.text("Ticket Médio", 140, y);
      y += 4;

      doc.setTextColor(60);
      convenioRevenue.forEach((convenio) => {
        if (y > 280) {
          doc.addPage();
          y = 15;
        }
        const name = convenio.convenioName.length > 35 ? convenio.convenioName.substring(0, 35) + "..." : convenio.convenioName;
        doc.text(name, 14, y);
        doc.text(String(convenio.appointmentCount), 80, y);
        doc.text(formatCurrency(convenio.totalRevenue), 100, y);
        doc.text(formatCurrency(convenio.averageTicket), 140, y);
        y += 4;
      });
      y += 6;
    }

    // Formas de Pagamento
    if (paymentMethodRevenue.length > 0) {
      if (y > 250) {
        doc.addPage();
        y = 15;
      }

      doc.setFontSize(10);
      doc.setTextColor(0);
      doc.text("Formas de Pagamento", 14, y);
      y += 5;

      doc.setFontSize(6);
      doc.setTextColor(100);
      doc.text("Forma", 14, y);
      doc.text("Qtd.", 60, y);
      doc.text("Receita", 80, y);
      doc.text("%", 110, y);
      doc.text("Taxa Config.", 130, y);
      doc.text("Desconto", 160, y);
      y += 4;

      doc.setTextColor(60);
      paymentMethodRevenue.forEach((payment) => {
        if (y > 280) {
          doc.addPage();
          y = 15;
        }
        const percentage = (payment.revenue / totalPaymentMethodRevenue) * 100;
        let feeRate = "0%";
        let feeAmount = 0;
        if (paymentFees) {
          if (payment.method === "credito" || payment.method === "credit_card") {
            feeRate = `${paymentFees.creditFeePercentage}%`;
            feeAmount = payment.revenue * (parseFloat(String(paymentFees.creditFeePercentage)) / 100);
          } else if (payment.method === "debito" || payment.method === "debit_card") {
            feeRate = `${paymentFees.debitFeePercentage}%`;
            feeAmount = payment.revenue * (parseFloat(String(paymentFees.debitFeePercentage)) / 100);
          } else if (payment.method === "pix") {
            feeRate = `${paymentFees.pixFeePercentage}%`;
            feeAmount = payment.revenue * (parseFloat(String(paymentFees.pixFeePercentage)) / 100);
          }
        }
        doc.text(payment.label, 14, y);
        doc.text(String(payment.count), 60, y);
        doc.text(formatCurrency(payment.revenue), 80, y);
        doc.text(formatPercent(percentage), 110, y);
        doc.text(feeRate, 130, y);
        doc.text(`-${formatCurrency(feeAmount)}`, 160, y);
        y += 4;
      });
      y += 6;
    }

    // Controle de Caixa
    if (cashDrawerSummary) {
      if (y > 250) {
        doc.addPage();
        y = 15;
      }

      doc.setFontSize(10);
      doc.setTextColor(0);
      doc.text("Controle de Caixa", 14, y);
      y += 5;

      doc.setFontSize(7);
      doc.setTextColor(60);
      const cashData = [
        ["Total Recebido em Dinheiro", formatCurrency(cashDrawerSummary.totalCash)],
        ["Pagamentos em Dinheiro", String(cashDrawerSummary.cashCount)],
        ["Ticket Médio em Dinheiro", formatCurrency(cashDrawerSummary.cashCount > 0 ? cashDrawerSummary.totalCash / cashDrawerSummary.cashCount : 0)],
      ];
      cashData.forEach(([label, value]) => {
        doc.text(label, 14, y);
        doc.text(value, 70, y);
        y += 4;
      });
      y += 6;
    }

    // Tipo de Atendimento
    if (appointmentTypeRevenue.length > 0) {
      if (y > 250) {
        doc.addPage();
        y = 15;
      }

      doc.setFontSize(10);
      doc.setTextColor(0);
      doc.text("Tipo de Atendimento", 14, y);
      y += 5;

      doc.setFontSize(6);
      doc.setTextColor(100);
      doc.text("Tipo", 14, y);
      doc.text("Qtd.", 80, y);
      doc.text("Receita", 100, y);
      y += 4;

      doc.setTextColor(60);
      appointmentTypeRevenue.forEach((type) => {
        if (y > 280) {
          doc.addPage();
          y = 15;
        }
        doc.text(type.label, 14, y);
        doc.text(String(type.count), 80, y);
        doc.text(formatCurrency(type.revenue), 100, y);
        y += 4;
      });
    }

    // Rodapé
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFontSize(6);
      doc.setTextColor(150);
      doc.text(`Vissmed - Relatório gerado em ${format(new Date(), "dd/MM/yyyy 'às' HH:mm")}`, 14, 290);
      doc.text(`Página ${i} de ${totalPages}`, pageWidth - 14, 290, { align: "right" });
    }

    doc.save(`relatorio-financeiro-${format(startDate, "yyyy-MM-dd")}-${format(endDate, "yyyy-MM-dd")}.pdf`);
  };

  const handleSaveFees = async () => {
    setSavingFees(true);
    try {
      const res = await fetch("/api/finance/payment-fees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          creditFeePercentage: feesForm.creditFeePercentage || "0",
          debitFeePercentage: feesForm.debitFeePercentage || "0",
          pixFeePercentage: feesForm.pixFeePercentage || "0",
          pixOnlineFeePercentage: feesForm.pixOnlineFeePercentage || "0",
          creditoOnlineFeePercentage: feesForm.creditoOnlineFeePercentage || "0",
          debitoOnlineFeePercentage: feesForm.debitoOnlineFeePercentage || "0"
        })
      });
      if (res.ok) {
        refetchFees();
        setFeesModalOpen(false);
      }
    } catch (error) {
      console.error("Error saving fees:", error);
    } finally {
      setSavingFees(false);
    }
  };

  return (
    <AdminLayout>
      <div className="flex flex-col h-[calc(100vh-5rem)]">
        <div className="shrink-0 border-b border-slate-300 bg-white z-10 shadow-[0_4px_6px_-1px_rgba(0,0,0,0.05)]">
          <div className="flex items-center justify-between px-6 py-4">
            <div className="flex items-center gap-3">
              <h1 className="text-sm md:text-2xl font-bold text-[#5e6776] flex items-center gap-2" data-testid="text-page-title">
                <Wallet className="h-4 w-4 md:h-6 md:w-6 text-[#4a9f91]" />
                Financeiro
              </h1>
            </div>

            <div className="flex items-center gap-2 md:gap-3">
              <div className="hidden md:flex gap-1 bg-slate-100 p-1 rounded-full">
                <Button
                  variant={periodFilter === "hoje" ? "default" : "ghost"}
                  size="sm"
                  className={`rounded-full px-4 w-24 text-sm ${periodFilter === "hoje" ? "bg-[#4a9f91] hover:bg-[#5cc4b3]" : ""}`}
                  onClick={() => setPeriodFilter("hoje")}
                  data-testid="button-filter-hoje"
                >
                  Hoje
                </Button>
                <Button
                  variant={periodFilter === "semana" ? "default" : "ghost"}
                  size="sm"
                  className={`rounded-full px-4 w-24 text-sm ${periodFilter === "semana" ? "bg-[#4a9f91] hover:bg-[#5cc4b3]" : ""}`}
                  onClick={() => setPeriodFilter("semana")}
                  data-testid="button-filter-semana"
                >
                  Semana
                </Button>
                <Button
                  variant={periodFilter === "mes" ? "default" : "ghost"}
                  size="sm"
                  className={`rounded-full px-4 w-24 text-sm ${periodFilter === "mes" ? "bg-[#4a9f91] hover:bg-[#5cc4b3]" : ""}`}
                  onClick={() => setPeriodFilter("mes")}
                  data-testid="button-filter-mes"
                >
                  Mês
                </Button>
                <Button
                  variant={periodFilter === "custom" ? "default" : "ghost"}
                  size="sm"
                  className={`rounded-full px-4 w-24 text-sm ${periodFilter === "custom" ? "bg-[#4a9f91] hover:bg-[#5cc4b3]" : ""}`}
                  onClick={() => setPeriodFilter("custom")}
                  data-testid="button-filter-custom"
                >
                  <CalendarIcon className="h-4 w-4 mr-1" />
                  Período
                </Button>
              </div>
              <div className="md:hidden flex gap-1 bg-slate-100 p-1 rounded-full">
                <Button
                  variant={periodFilter === "hoje" ? "default" : "ghost"}
                  size="sm"
                  className={`rounded-full px-2 text-xs ${periodFilter === "hoje" ? "bg-[#4a9f91] hover:bg-[#5cc4b3]" : ""}`}
                  onClick={() => setPeriodFilter("hoje")}
                  data-testid="button-filter-hoje-mobile"
                >
                  Hoje
                </Button>
                <Button
                  variant={periodFilter === "semana" ? "default" : "ghost"}
                  size="sm"
                  className={`rounded-full px-2 text-xs ${periodFilter === "semana" ? "bg-[#4a9f91] hover:bg-[#5cc4b3]" : ""}`}
                  onClick={() => setPeriodFilter("semana")}
                  data-testid="button-filter-semana-mobile"
                >
                  Sem
                </Button>
                <Button
                  variant={periodFilter === "mes" ? "default" : "ghost"}
                  size="sm"
                  className={`rounded-full px-2 text-xs ${periodFilter === "mes" ? "bg-[#4a9f91] hover:bg-[#5cc4b3]" : ""}`}
                  onClick={() => setPeriodFilter("mes")}
                  data-testid="button-filter-mes-mobile"
                >
                  Mês
                </Button>
                <Button
                  variant={periodFilter === "custom" ? "default" : "ghost"}
                  size="sm"
                  className={`rounded-full px-2 text-xs ${periodFilter === "custom" ? "bg-[#4a9f91] hover:bg-[#5cc4b3]" : ""}`}
                  onClick={() => setPeriodFilter("custom")}
                  data-testid="button-filter-custom-mobile"
                >
                  <CalendarIcon className="h-3.5 w-3.5" />
                </Button>
              </div>
              <button
                onClick={() => setCaixaOpen(true)}
                className="text-[#4a9f91] hover:text-[#5cc4b3] transition-colors"
                title="Fluxo de Caixa"
                data-testid="btn-open-caixa"
              >
                <span
                  className="block h-6 w-6 md:h-7 md:w-7 bg-current"
                  style={{
                    WebkitMaskImage: `url(${cashRegisterIcon})`,
                    maskImage: `url(${cashRegisterIcon})`,
                    WebkitMaskRepeat: "no-repeat",
                    maskRepeat: "no-repeat",
                    WebkitMaskSize: "contain",
                    maskSize: "contain",
                    WebkitMaskPosition: "center",
                    maskPosition: "center",
                  }}
                />
              </button>
              <Button
                variant="outline"
                size="sm"
                className="rounded-full px-3 md:px-4 border-slate-300 text-xs md:text-sm"
                onClick={handleExportPDF}
                data-testid="button-export-pdf"
              >
                <Download className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="rounded-full px-3 md:px-4 border-slate-300 text-xs md:text-sm"
                onClick={() => setFeesModalOpen(true)}
                data-testid="button-config-fees"
              >
                <Settings className="h-4 w-4 mr-1" />
                Taxas
              </Button>
            </div>
          </div>

          {periodFilter === "custom" && (
            <div className="flex flex-wrap gap-4 items-center px-6 pb-4">
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-slate-600">De:</label>
                <Popover open={startDateOpen} onOpenChange={setStartDateOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-40 rounded-full border-slate-300 justify-start text-left font-normal",
                        !customStartDate && "text-muted-foreground"
                      )}
                      data-testid="input-custom-start-date"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {customStartDate ? formatDateBR(customStartDate) : "Selecione"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <CalendarComponent
                      mode="single"
                      selected={customStartDate}
                      onSelect={(date) => {
                        setCustomStartDate(date);
                        setStartDateOpen(false);
                      }}
                      locale={ptBR}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-slate-600">Até:</label>
                <Popover open={endDateOpen} onOpenChange={setEndDateOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-40 rounded-full border-slate-300 justify-start text-left font-normal",
                        !customEndDate && "text-muted-foreground"
                      )}
                      data-testid="input-custom-end-date"
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {customEndDate ? formatDateBR(customEndDate) : "Selecione"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <CalendarComponent
                      mode="single"
                      selected={customEndDate}
                      onSelect={(date) => {
                        setCustomEndDate(date);
                        setEndDateOpen(false);
                      }}
                      locale={ptBR}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          )}
        </div>

        <ScrollArea className="flex-1">
        <div className="p-4 md:px-6 md:py-6 pb-12">
          {/* KPIs principais */}
          <div className="grid grid-cols-2 gap-3 md:flex md:flex-wrap md:items-center md:gap-6 mb-6 md:mb-8 py-3 md:py-4 border-b border-slate-300 relative">
            <div data-testid="card-receita-total">
              <span className="text-[10px] md:text-sm font-medium text-slate-600 block">Receita Total</span>
              {loadingSummary ? (
                <Skeleton className="h-7 w-28" />
              ) : (
                <span className="text-sm md:text-xl font-bold text-slate-800" data-testid="text-receita-total">
                  {formatCurrency(summary?.totalRevenue || 0)}
                </span>
              )}
            </div>
            <span className="text-slate-400 text-xl hidden md:inline">|</span>
            <div data-testid="card-repasse-medicos">
              <span className="text-[10px] md:text-sm font-medium text-slate-600 block">Repasse Médicos</span>
              {loadingDoctors ? (
                <Skeleton className="h-7 w-28" />
              ) : (
                <span className="text-sm md:text-xl font-bold text-slate-800" data-testid="text-repasse-medicos">
                  {formatCurrency(totalDoctorPayout)}
                </span>
              )}
            </div>
            <span className="text-slate-400 text-xl hidden md:inline">|</span>
            <div data-testid="card-receita-clinica">
              <span className="text-[10px] md:text-sm font-medium text-slate-600 block">Receita Clínica</span>
              {loadingDoctors ? (
                <Skeleton className="h-7 w-28" />
              ) : (
                <span className="text-sm md:text-xl font-bold text-slate-800" data-testid="text-receita-clinica">
                  {formatCurrency(totalClinicShare)}
                </span>
              )}
            </div>
            <span className="text-slate-400 text-xl hidden md:inline">|</span>
            <div data-testid="card-ticket-medio">
              <span className="text-[10px] md:text-sm font-medium text-slate-600 block">Ticket Médio</span>
              {loadingSummary ? (
                <Skeleton className="h-7 w-28" />
              ) : (
                <span className="text-sm md:text-xl font-bold text-slate-800" data-testid="text-ticket-medio">
                  {formatCurrency(summary?.averageTicket || 0)}
                </span>
              )}
            </div>
            {totalFees > 0 && (
              <>
                <span className="text-slate-400 text-xl hidden md:inline">|</span>
                <div data-testid="card-taxas-cartao">
                  <span className="text-[10px] md:text-sm font-medium text-slate-600 block">Taxas Cartão/PIX</span>
                  {loadingDoctors ? (
                    <Skeleton className="h-7 w-28" />
                  ) : (
                    <span className="text-sm md:text-xl font-bold text-red-600" data-testid="text-taxas-cartao">
                      -{formatCurrency(totalFees)}
                    </span>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Taxas de desempenho */}
          <div className="grid grid-cols-3 gap-2 md:flex md:flex-wrap md:items-center md:gap-6 mb-6 md:mb-8" data-testid="taxas-container">
            <div data-testid="taxa-conclusao">
              <span className="text-[10px] md:text-sm font-medium text-slate-600 block md:inline">Conclusão</span>
              {loadingSummary ? (
                <Skeleton className="h-5 w-12" />
              ) : (
                <span className="text-sm md:text-lg font-bold text-emerald-600 block md:inline md:ml-2" data-testid="text-taxa-conclusao">
                  {formatPercent(summary?.completionRate || 0)}
                </span>
              )}
            </div>
            <span className="text-slate-400 text-xl hidden md:inline">|</span>
            <div data-testid="taxa-cancelamento">
              <span className="text-[10px] md:text-sm font-medium text-slate-600 block md:inline">Cancelamento</span>
              {loadingSummary ? (
                <Skeleton className="h-5 w-12" />
              ) : (
                <span className="text-sm md:text-lg font-bold text-red-600 block md:inline md:ml-2" data-testid="text-taxa-cancelamento">
                  {formatPercent(summary?.cancellationRate || 0)}
                </span>
              )}
            </div>
            <span className="text-slate-400 text-xl hidden md:inline">|</span>
            <div data-testid="taxa-noshow">
              <span className="text-[10px] md:text-sm font-medium text-slate-600 block md:inline">No-Show</span>
              {loadingSummary ? (
                <Skeleton className="h-5 w-12" />
              ) : (
                <span className="text-sm md:text-lg font-bold text-amber-600 block md:inline md:ml-2" data-testid="text-taxa-noshow">
                  {formatPercent(summary?.noShowRate || 0)}
                </span>
              )}
            </div>
          </div>

          {/* Receita por Médico */}
          <div className="mb-8 mt-6 md:mt-[50px] pt-4 md:pt-8 border-t border-slate-300" data-testid="card-receita-por-medico">
            <h2 className="text-lg font-bold text-slate-800 mb-4">Receita por Médico</h2>
            {loadingDoctors ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            ) : sortedDoctorRevenue.length === 0 ? (
              <p className="text-slate-600 py-6">Nenhum dado encontrado para o período selecionado</p>
            ) : (
              <div className="border-t border-slate-300">
                {sortedDoctorRevenue.map((doctor, index) => (
                  <div 
                    key={`${doctor.doctorName}-${index}`} 
                    className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 md:gap-0 py-4 border-b border-slate-300"
                    data-testid={`row-doctor-${index}`}
                  >
                    <div className="flex items-center gap-3 md:gap-4">
                      {doctor.profileImage ? (
                        <img 
                          src={doctor.profileImage} 
                          alt={doctor.doctorName}
                          className="w-8 h-8 md:w-10 md:h-10 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <div 
                          className="w-8 h-8 md:w-10 md:h-10 rounded-full flex items-center justify-center text-white text-xs md:text-sm font-bold shrink-0"
                          style={{ backgroundColor: "#4a9f91" }}
                        >
                          {doctor.doctorName.split(" ").slice(0, 2).map(n => n[0]).join("")}
                        </div>
                      )}
                      <div>
                        <span className="font-semibold text-slate-900 block text-xs md:text-base">{doctor.doctorName}</span>
                        <span className="text-[10px] md:text-sm text-slate-600">{doctor.appointmentCount} atendimentos</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 md:flex md:items-center gap-x-3 gap-y-2 md:gap-6 text-left md:text-right w-full md:w-auto pl-11 md:pl-0">
                      <div>
                        <span className="text-[10px] md:text-xs text-slate-600 block">Receita Bruta</span>
                        <span className="font-semibold text-slate-900 text-xs md:text-base">{formatCurrency(doctor.totalRevenue)}</span>
                      </div>
                      {(doctor.totalFees || 0) > 0 && (
                        <div>
                          <span className="text-[10px] md:text-xs text-slate-600 block">Taxas</span>
                          <span className="font-medium text-red-600 text-xs md:text-base">-{formatCurrency(doctor.totalFees)}</span>
                        </div>
                      )}
                      <div>
                        <span className="text-[10px] md:text-xs text-slate-600 block">Valor Líquido</span>
                        <span className="font-semibold text-slate-900 text-xs md:text-base">{formatCurrency(doctor.netRevenue)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] md:text-xs text-slate-600 block">Repasse ({formatPercent(100 - doctor.clinicPercentage)})</span>
                        <span className="font-medium text-slate-800 text-xs md:text-base">{formatCurrency(doctor.doctorPayout)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] md:text-xs text-slate-600 block">Clínica ({formatPercent(doctor.clinicPercentage)})</span>
                        <span className="font-bold text-[#4a9f91] text-xs md:text-base">{formatCurrency(doctor.clinicShare)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Grid com Convênios e Pagamentos */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-12 mb-8 mt-6 md:mt-[50px] pt-4 md:pt-8 border-t border-slate-300">
            {/* Receita por Convênio */}
            <div data-testid="card-receita-por-convenio">
              <h2 className="text-sm md:text-lg font-bold text-slate-800 mb-3 md:mb-4">Receita por Convênio</h2>
              {loadingConvenios ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : convenioRevenue.length === 0 ? (
                <p className="text-slate-600 py-6">Nenhum dado encontrado</p>
              ) : (
                <div className="border-t border-slate-300">
                  {convenioRevenue.map((convenio, index) => (
                    <div 
                      key={convenio.convenioId || `particular-${index}`} 
                      className="flex items-center justify-between py-2.5 md:py-3 border-b border-slate-300"
                      data-testid={`row-convenio-${convenio.convenioId || 'particular'}`}
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-900 text-xs md:text-base">{convenio.convenioName}</span>
                        <span className="text-[10px] md:text-sm text-slate-600 ml-1 md:ml-2">• {convenio.appointmentCount} atend.</span>
                      </div>
                      <div className="text-right shrink-0 ml-2">
                        <span className="font-bold text-slate-900 text-xs md:text-base">{formatCurrency(convenio.totalRevenue)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Formas de Pagamento */}
            <div data-testid="card-formas-pagamento" className="md:border-l md:border-slate-300 md:pl-12">
              <h2 className="text-sm md:text-lg font-bold text-slate-800 mb-3 md:mb-4">Formas de Pagamento</h2>
              {loadingPaymentMethods ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : paymentMethodRevenue.length === 0 ? (
                <p className="text-slate-600 py-6">Nenhum dado encontrado</p>
              ) : (
                <div className="border-t border-slate-300">
                  {paymentMethodRevenue.map((payment) => {
                    const percentage = (payment.revenue / totalPaymentMethodRevenue) * 100;
                    return (
                      <div 
                        key={payment.method} 
                        className="flex items-center justify-between py-2.5 md:py-3 border-b border-slate-300"
                        data-testid={`row-payment-method-${payment.method}`}
                      >
                        <div className="flex items-center gap-1.5 md:gap-2 min-w-0">
                          <div 
                            className="w-2.5 h-2.5 md:w-3 md:h-3 rounded-full bg-[#4a9f91] shrink-0"
                          />
                          <span className="font-semibold text-slate-900 text-xs md:text-base">{payment.label}</span>
                          <span className="text-[10px] md:text-sm text-slate-600">• {payment.count}x</span>
                        </div>
                        <div className="text-right shrink-0 ml-2">
                          <span className="font-bold text-slate-900 text-xs md:text-base">{formatCurrency(payment.revenue)}</span>
                          <span className="text-[10px] md:text-sm text-slate-600 ml-1 md:ml-2">({formatPercent(percentage)})</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Sangria do Caixa */}
          <div data-testid="card-sangria-caixa" className="mt-6 md:mt-[50px] mb-8 pt-4 md:pt-8 border-t border-slate-300">
            <h2 className="text-lg font-bold text-slate-800 mb-4">Controle de Caixa</h2>
            {loadingCashDrawer ? (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-24 w-full" />
                ))}
              </div>
            ) : (
              <div className="flex flex-col md:flex-row md:divide-x md:divide-slate-300">
                <div className="p-4 flex-1" data-testid="card-total-dinheiro">
                  <div className="text-xs md:text-sm text-slate-600 font-medium mb-1">Total Recebido em Dinheiro</div>
                  <div className="text-xl md:text-2xl font-bold text-slate-900">
                    {formatCurrency(cashDrawerSummary?.totalCash || 0)}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Valor que deve estar no caixa
                  </div>
                </div>
                
                <div className="p-4 flex-1" data-testid="card-quantidade-pagamentos">
                  <div className="text-xs md:text-sm text-slate-600 font-medium mb-1">Pagamentos em Dinheiro</div>
                  <div className="text-xl md:text-2xl font-bold text-slate-900">
                    {cashDrawerSummary?.cashCount || 0}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Total de transações
                  </div>
                </div>
                
                <div className="p-4 flex-1" data-testid="card-ticket-medio-dinheiro">
                  <div className="text-xs md:text-sm text-slate-600 font-medium mb-1">Ticket Médio em Dinheiro</div>
                  <div className="text-xl md:text-2xl font-bold text-slate-900">
                    {formatCurrency((cashDrawerSummary?.cashCount || 0) > 0 
                      ? (cashDrawerSummary?.totalCash || 0) / (cashDrawerSummary?.cashCount || 1)
                      : 0
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Valor médio por pagamento
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Receita por Tipo de Atendimento */}
          <div data-testid="card-receita-por-tipo" className="mt-6 md:mt-[50px] mb-6 pt-4 md:pt-8 border-t border-slate-300">
            <h2 className="text-sm md:text-lg font-bold text-slate-800 mb-3 md:mb-4">Tipo de Atendimento</h2>
            {loadingAppointmentTypes ? (
              <div className="flex gap-8">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-16 w-40" />
                ))}
              </div>
            ) : appointmentTypeRevenue.length === 0 ? (
              <p className="text-slate-600 py-6">Nenhum dado encontrado</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 md:flex md:flex-wrap md:gap-8">
                {appointmentTypeRevenue.map((type) => (
                  <div 
                    key={type.type}
                    className="flex items-center gap-2 md:gap-4"
                    data-testid={`card-appointment-type-${type.type}`}
                  >
                    <span className="font-semibold text-slate-800 text-xs md:text-base">{type.label}:</span>
                    <span className="text-sm md:text-xl font-bold text-slate-900">{type.count}</span>
                    <span className="text-sm md:text-xl font-bold text-[#4a9f91]">{formatCurrency(type.revenue)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        {/* Footer */}
        <div className="bg-white/70 backdrop-blur-md py-2 md:py-3 px-3 md:px-6 border-t border-slate-300">
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-[10px] md:text-xs text-[#5e6776] font-medium whitespace-nowrap">
              Vissmed - Painel de Gestão
            </span>
            <span className="text-[10px] md:text-xs text-[#5e6776] font-medium whitespace-nowrap">Versão 1.0</span>
          </div>
        </div>
        </ScrollArea>
      </div>
      <Dialog open={feesModalOpen} onOpenChange={setFeesModalOpen}>
        <DialogContent className="md:max-w-md" hideCloseButton>
          <DialogHeader>
            <DialogTitle>Configurar Taxas de Cartão</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="creditFee">Crédito (%)</Label>
              <Input
                id="creditFee"
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={feesForm.creditFeePercentage}
                onChange={(e) => setFeesForm(prev => ({ ...prev, creditFeePercentage: e.target.value }))}
                data-testid="input-credit-fee"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="debitFee">Débito (%)</Label>
              <Input
                id="debitFee"
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={feesForm.debitFeePercentage}
                onChange={(e) => setFeesForm(prev => ({ ...prev, debitFeePercentage: e.target.value }))}
                data-testid="input-debit-fee"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pixFee">PIX (%)</Label>
              <Input
                id="pixFee"
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={feesForm.pixFeePercentage}
                onChange={(e) => setFeesForm(prev => ({ ...prev, pixFeePercentage: e.target.value }))}
                data-testid="input-pix-fee"
              />
            </div>
            {clinicSettings?.moduleOnlinePayments && (
              <div className="pt-3 border-t">
                <p className="text-xs text-slate-500 mb-3">Taxas de Pagamento Online (definidas pelo administrador da plataforma)</p>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    {parseFloat(clinicSettings.onlineFeePixPercent || '0') > 0 && (
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-500">PIX</Label>
                      <Input
                        type="text"
                        value={`${clinicSettings.onlineFeePixPercent}%`}
                        disabled
                        className="bg-slate-100 text-slate-600 cursor-not-allowed h-9"
                      />
                    </div>
                    )}
                    {parseFloat(clinicSettings.onlineFeeCreditPercent || '0') > 0 && (
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-500">Crédito</Label>
                      <Input
                        type="text"
                        value={`${clinicSettings.onlineFeeCreditPercent}%`}
                        disabled
                        className="bg-slate-100 text-slate-600 cursor-not-allowed h-9"
                      />
                    </div>
                    )}
                    {parseFloat(clinicSettings.onlineFeeDebitPercent || '0') > 0 && (
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-500">Débito</Label>
                      <Input
                        type="text"
                        value={`${clinicSettings.onlineFeeDebitPercent}%`}
                        disabled
                        className="bg-slate-100 text-slate-600 cursor-not-allowed h-9"
                      />
                    </div>
                    )}
                    {parseFloat(clinicSettings.onlineFeeApplePayPercent || '0') > 0 && (
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-500">Apple Pay</Label>
                      <Input
                        type="text"
                        value={`${clinicSettings.onlineFeeApplePayPercent}%`}
                        disabled
                        className="bg-slate-100 text-slate-600 cursor-not-allowed h-9"
                      />
                    </div>
                    )}
                    {parseFloat(clinicSettings.onlineFeeGooglePayPercent || '0') > 0 && (
                    <div className="space-y-1">
                      <Label className="text-xs text-slate-500">Google Pay</Label>
                      <Input
                        type="text"
                        value={`${clinicSettings.onlineFeeGooglePayPercent}%`}
                        disabled
                        className="bg-slate-100 text-slate-600 cursor-not-allowed h-9"
                      />
                    </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
          <DialogFooter className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1 rounded-full"
              onClick={() => setFeesModalOpen(false)}
              data-testid="button-cancel-fees"
            >
              Cancelar
            </Button>
            <Button
              className="flex-1 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]"
              onClick={handleSaveFees}
              disabled={savingFees}
              data-testid="button-save-fees"
            >
              {savingFees ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  Salvando...
                </>
              ) : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Fullscreen Caixa Dialog */}
      <Dialog open={caixaOpen} onOpenChange={setCaixaOpen}>
        <DialogContent className="max-w-full w-full h-full max-h-full m-0 p-0 rounded-none flex flex-col [&>button]:hidden">
          <div className="shrink-0 bg-white border-b border-slate-200">
            <div className="max-w-6xl mx-auto px-4 md:px-6">
              <div className="flex items-center h-14 md:h-16">
                <div className="flex items-center gap-3 shrink-0">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="rounded-full h-8 w-8 p-0 text-slate-500 hover:bg-slate-100"
                    onClick={() => setCaixaOpen(false)}
                    data-testid="btn-back-financeiro"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                  <h2 className="text-base md:text-lg font-semibold text-slate-800">Fluxo de Caixa</h2>
                </div>
                <div className="flex-1 flex justify-center">
                  {currentCashSession ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-400">
                        Aberto por {currentCashSession.openedBy} às {format(new Date(currentCashSession.openedAt), "HH:mm", { locale: ptBR })}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                      <span className="text-[11px] text-slate-400">Fechado</span>
                    </div>
                  )}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="rounded-full gap-1.5 text-slate-500 hover:text-slate-700 hover:bg-slate-100 h-8 px-3 text-xs shrink-0"
                  onClick={() => setHistoryModal(true)}
                  data-testid="btn-cash-history"
                >
                  <History className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Histórico</span>
                </Button>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto" style={{ backgroundColor: "#efefea" }}>
            {!currentCashSession ? (
              <div className="flex flex-col items-center justify-center h-full min-h-[400px] gap-5">
                <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center">
                  <LockKeyhole className="h-7 w-7 text-slate-400 stroke-[1.5]" />
                </div>
                <div className="text-center">
                  <h3 className="text-lg font-semibold text-slate-700">Caixa Fechado</h3>
                  <p className="text-sm text-slate-400 mt-1">Abra o caixa para começar a registrar movimentações</p>
                </div>
                <Button
                  onClick={() => setOpenCaixaModal(true)}
                  className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white gap-2 px-6 py-2.5 h-auto text-sm"
                  data-testid="btn-abrir-caixa"
                >
                  <Unlock className="h-4 w-4 stroke-[1.5]" />
                  Abrir Caixa
                </Button>
              </div>
            ) : (
              <div className="flex flex-col h-full">
                <div className="sticky top-0 z-10 backdrop-blur-sm border-b border-slate-200/80" style={{ backgroundColor: "#f5f5f0" }}>
                  <div className="max-w-6xl mx-auto px-4 md:px-6 pt-5 md:pt-6 pb-4 space-y-4">
                    <div className="flex items-center divide-x divide-slate-300">
                      <div className="flex-1 px-4 py-3">
                        <div className="flex items-center gap-1.5 mb-2">
                          <DollarSign className="h-3.5 w-3.5 text-slate-400 stroke-[1.5]" />
                          <p className="text-[11px] text-slate-500 font-medium uppercase tracking-wide">Saldo Inicial</p>
                        </div>
                        <p className="text-lg md:text-xl font-bold text-slate-800">{formatCurrency(parseFloat(currentCashSession.openingBalance) || 0)}</p>
                      </div>
                      <div className="flex-1 px-4 py-3">
                        <div className="flex items-center gap-1.5 mb-2">
                          <ArrowUpCircle className="h-3.5 w-3.5 text-emerald-500 stroke-[1.5]" />
                          <p className="text-[11px] text-emerald-600 font-medium uppercase tracking-wide">Entradas</p>
                        </div>
                        <p className="text-lg md:text-xl font-bold text-emerald-700">{formatCurrency(cashTotals.entries)}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">{cashTotals.entryCount} movimentações</p>
                      </div>
                      <div className="flex-1 px-4 py-3">
                        <div className="flex items-center gap-1.5 mb-2">
                          <ArrowDownCircle className="h-3.5 w-3.5 text-red-500 stroke-[1.5]" />
                          <p className="text-[11px] text-red-600 font-medium uppercase tracking-wide">Saídas</p>
                        </div>
                        <p className="text-lg md:text-xl font-bold text-red-700">{formatCurrency(cashTotals.withdrawals)}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">{cashTotals.withdrawalCount} movimentações</p>
                      </div>
                      <div className="flex-1 px-4 py-3">
                        <div className="flex items-center gap-1.5 mb-2">
                          <Wallet className="h-3.5 w-3.5 text-[#4a9f91] stroke-[1.5]" />
                          <p className="text-[11px] text-[#4a9f91] font-medium uppercase tracking-wide">Saldo Atual</p>
                        </div>
                        <p className={cn("text-lg md:text-xl font-bold", cashSessionBalance >= 0 ? "text-[#4a9f91]" : "text-red-700")}>{formatCurrency(cashSessionBalance)}</p>
                      </div>
                    </div>

                    <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
                      <div className="flex gap-2">
                        <Button
                          onClick={() => { setTxType("entry"); setAddTransactionModal(true); }}
                          variant="outline"
                          className="rounded-full border-emerald-200 text-emerald-700 hover:bg-emerald-50 gap-1.5 h-9 w-[106px] text-xs font-medium"
                          data-testid="btn-add-entrada"
                        >
                          <ArrowUpCircle className="h-3.5 w-3.5 stroke-[1.5]" />
                          Entrada
                        </Button>
                        <Button
                          onClick={() => { setTxType("withdrawal"); setAddTransactionModal(true); }}
                          variant="outline"
                          className="rounded-full border-red-200 text-red-600 hover:bg-red-50 gap-1.5 h-9 w-[106px] text-xs font-medium"
                          data-testid="btn-add-saida"
                        >
                          <ArrowDownCircle className="h-3.5 w-3.5 stroke-[1.5]" />
                          Saída
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => setCloseCaixaModal(true)}
                          className="rounded-full border-slate-200 text-slate-500 hover:bg-slate-50 gap-1.5 h-9 w-[106px] text-xs font-medium"
                          data-testid="btn-fechar-caixa"
                        >
                          <LockKeyhole className="h-3.5 w-3.5 stroke-[1.5]" />
                          Fechar
                        </Button>
                      </div>
                      <div className="flex-1 relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                        <Input
                          value={cashSearchTerm}
                          onChange={(e) => setCashSearchTerm(e.target.value)}
                          placeholder="Pesquisar..."
                          className="pl-9 rounded-full h-9 text-xs border-slate-200 bg-white"
                          data-testid="input-cash-search"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex-1 max-w-6xl mx-auto w-full px-4 md:px-6 py-5">
                <div className="bg-white rounded-xl border border-slate-200/80 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Movimentações</h3>
                    {currentCashSession.transactions && currentCashSession.transactions.length > 0 && (
                      <span className="text-[11px] text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full font-medium" data-testid="text-cash-tx-count">
                        {currentCashSession.transactions.length}
                      </span>
                    )}
                  </div>
                  {(!currentCashSession.transactions || currentCashSession.transactions.length === 0) ? (
                    <div className="p-10 text-center">
                      <CircleDollarSign className="h-6 w-6 mx-auto mb-2 text-slate-300 stroke-[1.5]" />
                      <p className="text-xs text-slate-400">Nenhuma movimentação registrada</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-300">
                      {(() => {
                        const normalize = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                        const searchTerm = cashSearchTerm.trim();
                        const filtered = [...currentCashSession.transactions].reverse().filter((tx) => {
                          if (!searchTerm) return true;
                          const term = normalize(searchTerm);
                          const catLabels: Record<string, string> = {
                            abertura: 'Fundo de Caixa', suprimento: 'Suprimento', sangria: 'Sangria',
                            retirada: 'Retirada', pagamento: 'Pagamento Manual', pagamento_consulta: 'Pagamento Consulta',
                            pagamento_fornecedor: 'Pagamento Fornecedor', credito_paciente: 'Credito Paciente',
                            estorno: 'Estorno', avulso: 'Avulso', despesa: 'Despesa', outro: 'Outro',
                          };
                          return normalize(tx.description || '').includes(term)
                            || normalize(catLabels[tx.category] || tx.category || '').includes(term)
                            || normalize(tx.createdBy || '').includes(term)
                            || String(tx.amount).includes(searchTerm);
                        });
                        return filtered;
                      })().map((tx) => {
                        const isEntry = tx.type === 'entry';
                        const categoryLabels: Record<string, string> = {
                          abertura: 'Fundo de Caixa',
                          suprimento: 'Suprimento',
                          sangria: 'Sangria',
                          retirada: 'Retirada',
                          pagamento: 'Pagamento Manual',
                          pagamento_consulta: 'Pagamento Consulta',
                          pagamento_fornecedor: 'Pagamento Fornecedor',
                          credito_paciente: 'Crédito Paciente',
                          estorno: 'Estorno',
                          avulso: 'Avulso',
                          despesa: 'Despesa',
                          outro: 'Outro',
                        };
                        const isAutomatic = ['pagamento_consulta', 'credito_paciente', 'estorno'].includes(tx.category);
                        return (
                          <div key={tx.id} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50/50 transition-colors group" data-testid={`cash-tx-${tx.id}`}>
                            <div className="w-7 h-7 flex items-center justify-center shrink-0">
                              {tx.category === 'pagamento_consulta' ? <Stethoscope className="h-3.5 w-3.5 text-[#4a9f91] stroke-[1.5]" />
                                : tx.category === 'credito_paciente' ? <Wallet className="h-3.5 w-3.5 text-amber-600 stroke-[1.5]" />
                                : tx.category === 'estorno' ? <RotateCcw className="h-3.5 w-3.5 text-orange-600 stroke-[1.5]" />
                                : isEntry ? <ArrowUpCircle className="h-3.5 w-3.5 text-emerald-600 stroke-[1.5]" /> : <ArrowDownCircle className="h-3.5 w-3.5 text-red-600 stroke-[1.5]" />}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-slate-700 truncate">
                                {tx.description || categoryLabels[tx.category] || (isEntry ? 'Entrada' : 'Saída')}
                              </p>
                              <div className="flex items-center gap-1 text-[11px] text-slate-400 mt-0.5">
                                <span>{categoryLabels[tx.category] || tx.category}</span>
                                {isAutomatic && <span className="text-[#4a9f91]">• auto</span>}
                                <span>• {tx.createdBy}</span>
                                <span>• {format(new Date(tx.createdAt), "HH:mm", { locale: ptBR })}</span>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <span className={cn("text-sm font-semibold tabular-nums", 
                                tx.category === 'pagamento_consulta' ? "text-[#4a9f91]" :
                                isEntry ? "text-emerald-600" : "text-red-600")}>
                                {isEntry ? "+" : "−"} {formatCurrency(parseFloat(tx.amount) || 0)}
                              </span>
                            </div>
                            <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                              {tx.type === 'entry' && tx.category === 'pagamento_consulta' && (() => {
                                const em = nfseBySource.get(tx.id);
                                if (em && em.status !== 'erro_autorizacao' && em.status !== 'cancelado') {
                                  return (
                                    <>
                                      {em.status === 'autorizado' && (
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          className="h-7 w-7 p-0 text-slate-400 hover:text-[#4a9f91] rounded-lg"
                                          onClick={(e) => { e.stopPropagation(); window.open(`/api/nfse/pdf/${em.ref}`, '_blank'); }}
                                          title="Baixar PDF da NFS-e"
                                          data-testid={`btn-nfse-pdf-${tx.id}`}
                                        >
                                          <Download className="h-3.5 w-3.5" />
                                        </Button>
                                      )}
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-7 w-7 p-0 text-slate-400 hover:text-red-500 rounded-lg"
                                        onClick={(e) => { e.stopPropagation(); cancelNfse(em.ref); }}
                                        title={em.status === 'processando_autorizacao' ? 'NFS-e processando — cancelar' : 'Cancelar NFS-e'}
                                        data-testid={`btn-nfse-cancel-${tx.id}`}
                                      >
                                        <XCircle className="h-3.5 w-3.5" />
                                      </Button>
                                    </>
                                  );
                                }
                                return (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 w-7 p-0 text-slate-400 hover:text-[#4a9f91] rounded-lg"
                                  onClick={async (e) => {
                                    e.stopPropagation();
                                    setNfseTransaction(tx);
                                    const parts = (tx.description || '').split(' - ');
                                    const patientName = parts[0] || '';
                                    setNfseForm({
                                      cpf_cnpj: "",
                                      nome: patientName,
                                      email: "",
                                      discriminacao: `Consulta médica - ${tx.description || 'Atendimento'}`,
                                      valor: tx.amount,
                                      codigo_servico: clinicSettings?.nfseItemListaServico || "0801",
                                      aliquota_iss: clinicSettings?.nfseAliquotaIss || "5",
                                    });
                                    setNfseResult(null);
                                    setNfseModal(true);
                                    if (tx.appointmentId) {
                                      try {
                                        const aptRes = await fetch(`/api/appointments/${tx.appointmentId}`, { credentials: 'include' });
                                        if (aptRes.ok) {
                                          const apt = await aptRes.json();
                                          if (apt.clientId) {
                                            const clientRes = await fetch(`/api/clients/${apt.clientId}`, { credentials: 'include' });
                                            if (clientRes.ok) {
                                              const client = await clientRes.json();
                                              const cpfRaw = (client.cpf || '').replace(/\D/g, '');
                                              let cpfFormatted = cpfRaw;
                                              if (cpfRaw.length <= 11) {
                                                cpfFormatted = cpfRaw.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
                                              } else {
                                                cpfFormatted = cpfRaw.replace(/(\d{2})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1/$2').replace(/(\d{4})(\d{1,2})$/, '$1-$2');
                                              }
                                              setNfseForm(prev => ({
                                                ...prev,
                                                cpf_cnpj: cpfRaw ? cpfFormatted : prev.cpf_cnpj,
                                                nome: client.name || prev.nome,
                                                email: client.email || prev.email,
                                              }));
                                            }
                                          }
                                        }
                                      } catch {}
                                    }
                                  }}
                                  title="Emitir NFS-e"
                                  data-testid={`btn-nfse-${tx.id}`}
                                >
                                  <FileText className="h-3.5 w-3.5" />
                                </Button>
                                );
                              })()}
                              {tx.category !== 'abertura' && !isAutomatic && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 w-7 p-0 text-slate-400 hover:text-red-500 rounded-lg"
                                  onClick={() => deleteTransactionMutation.mutate(tx.id)}
                                  data-testid={`btn-delete-tx-${tx.id}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
      {/* Modal Abrir Caixa */}
      <Dialog open={openCaixaModal} onOpenChange={setOpenCaixaModal}>
        <DialogContent className="md:max-w-[420px] p-0 flex flex-col [&>button]:hidden">
          <DialogHeader className="px-6 pt-6 pb-4 border-b">
            <DialogTitle className="flex items-center gap-2">
              <Unlock className="h-5 w-5 text-[#4a9f91]" />
              Abrir Caixa
            </DialogTitle>
            <DialogDescription className="sr-only">Definir saldo inicial do caixa</DialogDescription>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="space-y-2">
              <Label>Troco Inicial (R$)</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">R$</span>
                <Input
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(formatCurrencyInput(e.target.value))}
                  placeholder="0,00"
                  className="pl-10 rounded-full"
                  data-testid="input-opening-balance"
                />
              </div>
              <p className="text-xs text-slate-400">Valor em dinheiro disponível para troco</p>
            </div>
            <div className="space-y-2">
              <Label>Observações (opcional)</Label>
              <Textarea
                value={openingNotes}
                onChange={(e) => setOpeningNotes(e.target.value)}
                placeholder="Ex: Caixa manhã, troco conferido..."
                className="resize-none"
                rows={2}
                data-testid="input-opening-notes"
              />
            </div>
          </div>
          <DialogFooter className="flex gap-3 md:flex-row px-6 py-4 border-t">
            <Button variant="outline" onClick={() => setOpenCaixaModal(false)} className="flex-1 rounded-full">
              Cancelar
            </Button>
            <Button
              onClick={() => openCaixaMutation.mutate({ openingBalance: parseCurrencyInput(openingBalance), notes: openingNotes || undefined })}
              disabled={openCaixaMutation.isPending}
              className="flex-1 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
              data-testid="btn-confirm-abrir-caixa"
            >
              {openCaixaMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Abrir Caixa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Modal Fechar Caixa */}
      <Dialog open={closeCaixaModal} onOpenChange={setCloseCaixaModal}>
        <DialogContent className="md:max-w-[420px] p-0 flex flex-col [&>button]:hidden">
          <DialogHeader className="px-6 pt-6 pb-4 border-b">
            <DialogTitle className="flex items-center gap-2">
              <LockKeyhole className="h-5 w-5 text-red-500" />
              Fechar Caixa
            </DialogTitle>
            <DialogDescription className="sr-only">Conferir e fechar caixa</DialogDescription>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="bg-slate-50 rounded-xl p-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Saldo esperado:</span>
                <span className="font-bold text-[#4a9f91]">{formatCurrency(cashSessionBalance)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-400">
                <span>Inicial: {formatCurrency(parseFloat(currentCashSession?.openingBalance || '0'))}</span>
                <span>+ Entradas: {formatCurrency(cashTotals.entries)}</span>
                <span>- Saídas: {formatCurrency(cashTotals.withdrawals)}</span>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Valor Contado no Caixa (R$)</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">R$</span>
                <Input
                  value={closingBalance}
                  onChange={(e) => setClosingBalance(formatCurrencyInput(e.target.value))}
                  placeholder="0,00"
                  className="pl-10 rounded-full"
                  data-testid="input-closing-balance"
                />
              </div>
            </div>
            {closingBalance && (() => {
              const counted = parseCurrencyInput(closingBalance);
              const diff = counted - cashSessionBalance;
              if (Math.abs(diff) < 0.01) return null;
              return (
                <div className={cn("p-3 rounded-xl", diff > 0 ? "bg-blue-50 border border-blue-200" : "bg-red-50 border border-red-200")}>
                  <div className="flex justify-between text-sm">
                    <span className={diff > 0 ? "text-blue-600" : "text-red-600"}>
                      {diff > 0 ? "Sobra:" : "Diferença (falta):"}
                    </span>
                    <span className={cn("font-bold", diff > 0 ? "text-blue-700" : "text-red-700")}>
                      {diff > 0 ? "+" : ""}{formatCurrency(diff)}
                    </span>
                  </div>
                </div>
              );
            })()}
            <div className="space-y-2">
              <Label>Observações (opcional)</Label>
              <Textarea
                value={closingNotes}
                onChange={(e) => setClosingNotes(e.target.value)}
                placeholder="Ex: Conferência OK, sobra de troco..."
                className="resize-none"
                rows={2}
                data-testid="input-closing-notes"
              />
            </div>
          </div>
          <DialogFooter className="flex gap-3 md:flex-row px-6 py-4 border-t">
            <Button variant="outline" onClick={() => setCloseCaixaModal(false)} className="flex-1 rounded-full">
              Cancelar
            </Button>
            <Button
              onClick={() => closeCaixaMutation.mutate({ closingBalance: parseCurrencyInput(closingBalance), notes: closingNotes || undefined })}
              disabled={closeCaixaMutation.isPending || !closingBalance}
              className="flex-1 rounded-full bg-red-600 hover:bg-red-700 text-white"
              data-testid="btn-confirm-fechar-caixa"
            >
              {closeCaixaMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Fechar Caixa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Modal Nova Movimentação */}
      <Dialog open={addTransactionModal} onOpenChange={setAddTransactionModal}>
        <DialogContent className="md:max-w-[420px] p-0 flex flex-col [&>button]:hidden">
          <DialogHeader className="px-6 pt-6 pb-4 border-b">
            <DialogTitle className="flex items-center gap-2">
              {txType === 'entry' ? (
                <><ArrowUpCircle className="h-5 w-5 text-emerald-600" /> Registrar Entrada</>
              ) : (
                <><ArrowDownCircle className="h-5 w-5 text-red-600" /> Registrar Saída</>
              )}
            </DialogTitle>
            <DialogDescription className="sr-only">Adicionar movimentação ao caixa</DialogDescription>
          </DialogHeader>
          <div className="p-6 space-y-4">
            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select value={txCategory} onValueChange={setTxCategory}>
                <SelectTrigger className="rounded-full" data-testid="select-tx-category">
                  <SelectValue placeholder="Selecione a categoria" />
                </SelectTrigger>
                <SelectContent>
                  {txType === 'entry' ? (
                    <>
                      <SelectItem value="suprimento">Suprimento (Reforço de Caixa)</SelectItem>
                      <SelectItem value="pagamento">Pagamento de Consulta</SelectItem>
                      <SelectItem value="avulso">Venda Avulsa</SelectItem>
                      <SelectItem value="outro">Outro</SelectItem>
                    </>
                  ) : (
                    <>
                      <SelectItem value="sangria">Sangria (Retirada de Segurança)</SelectItem>
                      <SelectItem value="retirada">Retirada</SelectItem>
                      <SelectItem value="pagamento_fornecedor">Pagamento Fornecedor</SelectItem>
                      <SelectItem value="despesa">Despesa</SelectItem>
                      <SelectItem value="outro">Outro</SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Valor (R$)</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">R$</span>
                <Input
                  value={txAmount}
                  onChange={(e) => setTxAmount(formatCurrencyInput(e.target.value))}
                  placeholder="0,00"
                  className="pl-10 rounded-full"
                  data-testid="input-tx-amount"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Descrição</Label>
              <Textarea
                value={txDescription}
                onChange={(e) => setTxDescription(e.target.value)}
                placeholder={txType === 'entry' ? "Ex: Pagamento consulta João, reforço de caixa..." : "Ex: Sangria para cofre, pagamento farmácia..."}
                className="resize-none"
                rows={2}
                data-testid="input-tx-description"
              />
            </div>
          </div>
          <DialogFooter className="flex gap-3 md:flex-row px-6 py-4 border-t">
            <Button variant="outline" onClick={() => setAddTransactionModal(false)} className="flex-1 rounded-full">
              Cancelar
            </Button>
            <Button
              onClick={() => addTransactionMutation.mutate({
                type: txType,
                amount: parseCurrencyInput(txAmount),
                description: txDescription,
                category: txCategory,
              })}
              disabled={addTransactionMutation.isPending || !txCategory || !txAmount}
              className={cn("flex-1 rounded-full text-white", txType === 'entry' ? "bg-emerald-600 hover:bg-emerald-700" : "bg-red-600 hover:bg-red-700")}
              data-testid="btn-confirm-tx"
            >
              {addTransactionMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirmar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Modal Histórico de Caixas */}
      <Dialog open={historyModal} onOpenChange={setHistoryModal}>
        <DialogContent className="md:max-w-[600px] p-0 flex flex-col max-h-[85vh] [&>button]:hidden">
          <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <History className="h-5 w-5 text-[#4a9f91]" />
              Histórico de Caixas
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              Período: {formatDateBR(startDate)} - {formatDateBR(endDate)}
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-3">
            {cashHistory.length === 0 ? (
              <div className="text-center py-8 text-slate-400">
                <History className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Nenhum caixa encontrado no período</p>
              </div>
            ) : (
              cashHistory.map((session) => {
                const opening = parseFloat(session.openingBalance) || 0;
                const closing = session.closingBalance ? parseFloat(session.closingBalance) : null;
                const expected = session.expectedBalance ? parseFloat(session.expectedBalance) : null;
                const diff = session.difference ? parseFloat(session.difference) : null;
                return (
                  <div
                    key={session.id}
                    className="p-4 border border-slate-200 rounded-xl hover:border-[#4a9f91]/30 transition-colors cursor-pointer"
                    onClick={async () => {
                      const res = await fetch(`/api/cash-register/sessions/${session.id}`, { credentials: "include" });
                      if (res.ok) {
                        const full = await res.json();
                        setSelectedHistorySession(full);
                      }
                    }}
                    data-testid={`cash-history-${session.id}`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className={cn("w-2.5 h-2.5 rounded-full", session.status === 'open' ? "bg-emerald-500 animate-pulse" : "bg-slate-400")} />
                        <span className="text-sm font-semibold text-slate-800">
                          {format(new Date(session.openedAt), "dd/MM/yyyy", { locale: ptBR })}
                        </span>
                      </div>
                      <span className={cn("text-xs font-medium px-2 py-0.5 rounded-full", session.status === 'open' ? "text-emerald-700 bg-emerald-50" : "text-slate-500 bg-slate-100")}>
                        {session.status === 'open' ? 'Aberto' : 'Fechado'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <span className="text-slate-500 block">Abertura</span>
                        <span className="font-medium text-slate-700">{format(new Date(session.openedAt), "HH:mm")} • {session.openedBy}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Saldo Inicial</span>
                        <span className="font-medium text-slate-700">{formatCurrency(opening)}</span>
                      </div>
                      {closing !== null && (
                        <div>
                          <span className="text-slate-500 block">Saldo Final</span>
                          <span className="font-medium text-slate-700">{formatCurrency(closing)}</span>
                          {diff !== null && Math.abs(diff) >= 0.01 && (
                            <span className={cn("text-[10px] ml-1", diff > 0 ? "text-blue-600" : "text-red-600")}>
                              ({diff > 0 ? '+' : ''}{formatCurrency(diff)})
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <DialogFooter className="flex gap-3 md:flex-row px-6 py-4 border-t shrink-0">
            <Button variant="outline" onClick={() => setHistoryModal(false)} className="flex-1 rounded-full">
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Modal Detalhe Sessão Histórico */}
      <Dialog open={!!selectedHistorySession} onOpenChange={(open) => { if (!open) setSelectedHistorySession(null); }}>
        <DialogContent className="md:max-w-[500px] p-0 flex flex-col max-h-[85vh] [&>button]:hidden">
          <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5 text-[#4a9f91]" />
              Detalhes do Caixa
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              {selectedHistorySession && format(new Date(selectedHistorySession.openedAt), "dd/MM/yyyy", { locale: ptBR })}
            </DialogDescription>
          </DialogHeader>
          {selectedHistorySession && (
            <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-50 rounded-lg p-3">
                  <p className="text-xs text-slate-500">Aberto por</p>
                  <p className="text-sm font-medium text-slate-700">{selectedHistorySession.openedBy}</p>
                  <p className="text-xs text-slate-400">{format(new Date(selectedHistorySession.openedAt), "HH:mm", { locale: ptBR })}</p>
                </div>
                {selectedHistorySession.closedBy && selectedHistorySession.closedAt && (
                  <div className="bg-slate-50 rounded-lg p-3">
                    <p className="text-xs text-slate-500">Fechado por</p>
                    <p className="text-sm font-medium text-slate-700">{selectedHistorySession.closedBy}</p>
                    <p className="text-xs text-slate-400">{format(new Date(selectedHistorySession.closedAt), "HH:mm", { locale: ptBR })}</p>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-white border rounded-lg p-3 text-center">
                  <p className="text-xs text-slate-500">Inicial</p>
                  <p className="text-sm font-bold text-slate-800">{formatCurrency(parseFloat(selectedHistorySession.openingBalance) || 0)}</p>
                </div>
                {selectedHistorySession.expectedBalance && (
                  <div className="bg-white border rounded-lg p-3 text-center">
                    <p className="text-xs text-slate-500">Esperado</p>
                    <p className="text-sm font-bold text-[#4a9f91]">{formatCurrency(parseFloat(selectedHistorySession.expectedBalance) || 0)}</p>
                  </div>
                )}
                {selectedHistorySession.closingBalance && (
                  <div className="bg-white border rounded-lg p-3 text-center">
                    <p className="text-xs text-slate-500">Contado</p>
                    <p className="text-sm font-bold text-slate-800">{formatCurrency(parseFloat(selectedHistorySession.closingBalance) || 0)}</p>
                  </div>
                )}
              </div>
              {selectedHistorySession.difference && Math.abs(parseFloat(selectedHistorySession.difference)) >= 0.01 && (
                <div className={cn("p-3 rounded-xl text-center", parseFloat(selectedHistorySession.difference) > 0 ? "bg-blue-50 border border-blue-200" : "bg-red-50 border border-red-200")}>
                  <span className={cn("text-sm font-bold", parseFloat(selectedHistorySession.difference) > 0 ? "text-blue-700" : "text-red-700")}>
                    {parseFloat(selectedHistorySession.difference) > 0 ? "Sobra" : "Falta"}: {formatCurrency(Math.abs(parseFloat(selectedHistorySession.difference)))}
                  </span>
                </div>
              )}
              {selectedHistorySession.notes && (
                <div className="bg-slate-50 rounded-lg p-3">
                  <p className="text-xs text-slate-500 mb-1">Observações</p>
                  <p className="text-sm text-slate-700">{selectedHistorySession.notes}</p>
                </div>
              )}
              {selectedHistorySession.transactions && selectedHistorySession.transactions.length > 0 && (
                <div className="border rounded-xl overflow-hidden">
                  <div className="px-4 py-2 border-b bg-slate-50">
                    <p className="text-xs font-semibold text-slate-600">Movimentações ({selectedHistorySession.transactions.length})</p>
                  </div>
                  <div className="divide-y divide-slate-100 max-h-[250px] overflow-y-auto">
                    {[...selectedHistorySession.transactions].reverse().map((tx) => {
                      const isEntry = tx.type === 'entry';
                      const isAutoTx = ['pagamento_consulta', 'credito_paciente', 'estorno'].includes(tx.category);
                      const hIconBg = tx.category === 'pagamento_consulta' ? 'bg-[#4a9f91]/10' 
                        : tx.category === 'credito_paciente' ? 'bg-amber-100'
                        : tx.category === 'estorno' ? 'bg-orange-100'
                        : isEntry ? 'bg-emerald-100' : 'bg-red-100';
                      return (
                        <div key={tx.id} className="flex items-center gap-2 px-4 py-2">
                          <div className={cn("w-6 h-6 rounded-full flex items-center justify-center", hIconBg)}>
                            {tx.category === 'pagamento_consulta' ? <Stethoscope className="h-3 w-3 text-[#4a9f91]" />
                              : tx.category === 'credito_paciente' ? <Wallet className="h-3 w-3 text-amber-600" />
                              : tx.category === 'estorno' ? <RotateCcw className="h-3 w-3 text-orange-600" />
                              : isEntry ? <ArrowUpCircle className="h-3 w-3 text-emerald-600" /> : <ArrowDownCircle className="h-3 w-3 text-red-600" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium text-slate-700 truncate">{tx.description || tx.category}</p>
                            <p className="text-[10px] text-slate-400">
                              {format(new Date(tx.createdAt), "HH:mm")} • {tx.createdBy}
                              {isAutoTx && <span className="text-[#4a9f91] ml-1">• auto</span>}
                            </p>
                          </div>
                          <span className={cn("text-xs font-bold", 
                            tx.category === 'pagamento_consulta' ? "text-[#4a9f91]" :
                            isEntry ? "text-emerald-600" : "text-red-600")}>
                            {isEntry ? '+' : '-'}{formatCurrency(parseFloat(tx.amount) || 0)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
          <DialogFooter className="flex gap-3 md:flex-row px-6 py-4 border-t shrink-0">
            <Button variant="outline" onClick={() => setSelectedHistorySession(null)} className="flex-1 rounded-full">
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={nfseModal} onOpenChange={(open) => { if (!open) { setNfseModal(false); setNfseResult(null); } }}>
        <DialogContent className="md:max-w-[500px] p-0 flex flex-col max-h-[85vh] [&>button]:hidden">
          <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-[#4a9f91]" />
              Emitir NFS-e
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              {nfseTransaction?.description || 'Emissão de nota fiscal de serviço'}
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-4">
            {nfseResult ? (
              <div className={cn("p-4 rounded-xl text-center space-y-2", nfseResult.success ? "bg-emerald-50 border border-emerald-200" : "bg-red-50 border border-red-200")}>
                <div className={cn("w-12 h-12 rounded-full mx-auto flex items-center justify-center", nfseResult.success ? "bg-emerald-100" : "bg-red-100")}>
                  {nfseResult.success ? <CheckCircle className="h-6 w-6 text-emerald-600" /> : <XCircle className="h-6 w-6 text-red-600" />}
                </div>
                <p className={cn("text-sm font-semibold", nfseResult.success ? "text-emerald-700" : "text-red-700")}>
                  {nfseResult.success ? "NFS-e enviada para processamento!" : "Erro ao emitir NFS-e"}
                </p>
                {nfseResult.success && nfseResult.ref && (
                  <p className="text-xs text-slate-500">Referência: {nfseResult.ref}</p>
                )}
                {nfseResult.success && nfseResult.status && (
                  <p className="text-xs text-[#4a9f91] font-medium">Status: {nfseResult.status === 'processando_autorizacao' ? 'Processando autorização' : nfseResult.status}</p>
                )}
                {!nfseResult.success && nfseResult.error && (
                  <p className="text-xs text-red-600">{nfseResult.error}</p>
                )}
              </div>
            ) : (
              <>
                <div className="bg-slate-50 rounded-xl p-3 space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Valor do serviço:</span>
                    <span className="font-bold text-[#4a9f91]">{formatCurrency(parseFloat(nfseForm.valor) || 0)}</span>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>CPF/CNPJ do Tomador *</Label>
                  <Input
                    value={nfseForm.cpf_cnpj}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/\D/g, '').slice(0, 14);
                      let formatted = raw;
                      if (raw.length <= 11) {
                        formatted = raw
                          .replace(/(\d{3})(\d)/, '$1.$2')
                          .replace(/(\d{3})(\d)/, '$1.$2')
                          .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
                      } else {
                        formatted = raw
                          .replace(/(\d{2})(\d)/, '$1.$2')
                          .replace(/(\d{3})(\d)/, '$1.$2')
                          .replace(/(\d{3})(\d)/, '$1/$2')
                          .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
                      }
                      setNfseForm(prev => ({ ...prev, cpf_cnpj: formatted }));
                    }}
                    placeholder="000.000.000-00 ou 00.000.000/0001-00"
                    className="rounded-full"
                    data-testid="input-nfse-cpf"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Nome / Razão Social *</Label>
                  <Input
                    value={nfseForm.nome}
                    onChange={(e) => setNfseForm(prev => ({ ...prev, nome: e.target.value }))}
                    placeholder="Nome completo ou razão social"
                    className="rounded-full"
                    data-testid="input-nfse-nome"
                  />
                </div>
                <div className="space-y-2">
                  <Label>E-mail (opcional)</Label>
                  <Input
                    value={nfseForm.email}
                    onChange={(e) => setNfseForm(prev => ({ ...prev, email: e.target.value }))}
                    placeholder="email@exemplo.com"
                    className="rounded-full"
                    data-testid="input-nfse-email"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Descrição do Serviço *</Label>
                  <Textarea
                    value={nfseForm.discriminacao}
                    onChange={(e) => setNfseForm(prev => ({ ...prev, discriminacao: e.target.value }))}
                    placeholder="Descrição detalhada do serviço prestado"
                    className="resize-none"
                    rows={2}
                    data-testid="input-nfse-descricao"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Código do Serviço</Label>
                    <Input
                      value={nfseForm.codigo_servico}
                      onChange={(e) => setNfseForm(prev => ({ ...prev, codigo_servico: e.target.value }))}
                      placeholder="0801"
                      className="rounded-full"
                      data-testid="input-nfse-codigo"
                    />
                    <p className="text-[10px] text-slate-400">0801 = Serviços médicos</p>
                  </div>
                  <div className="space-y-2">
                    <Label>Alíquota ISS (%)</Label>
                    <Input
                      value={nfseForm.aliquota_iss}
                      onChange={(e) => setNfseForm(prev => ({ ...prev, aliquota_iss: e.target.value }))}
                      placeholder="5"
                      className="rounded-full"
                      data-testid="input-nfse-aliquota"
                    />
                  </div>
                </div>
              </>
            )}
          </div>
          <DialogFooter className="flex gap-3 md:flex-row px-6 py-4 border-t shrink-0">
            <Button variant="outline" onClick={() => { setNfseModal(false); setNfseResult(null); }} className="flex-1 rounded-full">
              {nfseResult ? "Fechar" : "Cancelar"}
            </Button>
            {!nfseResult && (
              <Button
                onClick={async () => {
                  if (!nfseForm.cpf_cnpj || !nfseForm.nome || !nfseForm.discriminacao) {
                    toast({ title: "Preencha os campos obrigatórios", variant: "destructive" });
                    return;
                  }
                  setNfseLoading(true);
                  try {
                    const res = await fetch("/api/nfse/emit", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      credentials: "include",
                      body: JSON.stringify({
                        transactionId: nfseTransaction?.id,
                        cpf_cnpj_tomador: nfseForm.cpf_cnpj,
                        razao_social_tomador: nfseForm.nome,
                        email_tomador: nfseForm.email || undefined,
                        discriminacao: nfseForm.discriminacao,
                        valor_servicos: nfseForm.valor,
                        codigo_servico_municipal: nfseForm.codigo_servico,
                        aliquota_iss: nfseForm.aliquota_iss,
                      }),
                    });
                    const data = await res.json();
                    if (res.ok && data.success) {
                      setNfseResult({ success: true, ref: data.ref, status: data.status });
                      queryClient.invalidateQueries({ queryKey: ["/api/nfse/list"] });
                      toast({ title: "NFS-e enviada para processamento!" });
                    } else {
                      setNfseResult({ success: false, error: data.error || "Erro desconhecido" });
                    }
                  } catch (err: any) {
                    setNfseResult({ success: false, error: err.message || "Erro de conexão" });
                  } finally {
                    setNfseLoading(false);
                  }
                }}
                disabled={nfseLoading || !nfseForm.cpf_cnpj || !nfseForm.nome}
                className="flex-1 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
                data-testid="btn-emit-nfse"
              >
                {nfseLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Emitir NFS-e"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}

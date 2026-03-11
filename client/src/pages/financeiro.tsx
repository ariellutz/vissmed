import React, { useState, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import AdminLayout from "@/components/layout/admin-layout";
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
  Loader2
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import jsPDF from "jspdf";
import { cn } from "@/lib/utils";
import vissmedLogoWhite from "@/assets/vissmed-logo-white.png";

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
      <ScrollArea className="h-[calc(100vh-5rem)]">
        <div className="p-4 md:p-8 max-w-7xl mx-auto pt-6 sm:pt-20 pb-12">
          {/* Header com título e filtros */}
          <div className="flex flex-col gap-6 mb-8">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <h1 className="text-sm md:text-2xl font-bold text-[#5e6776] flex items-center gap-2" data-testid="text-page-title">
                <Wallet className="h-4 w-4 md:h-6 md:w-6 text-[#4a9f91]" />
                Financeiro
              </h1>

              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <div className="flex flex-wrap gap-1 bg-slate-100 p-1 rounded-full">
                  <Button
                    variant={periodFilter === "hoje" ? "default" : "ghost"}
                    size="sm"
                    className={`rounded-full w-auto px-2 sm:px-4 sm:w-24 text-xs sm:text-sm ${periodFilter === "hoje" ? "bg-[#4a9f91] hover:bg-[#5cc4b3]" : ""}`}
                    onClick={() => setPeriodFilter("hoje")}
                    data-testid="button-filter-hoje"
                  >
                    Hoje
                  </Button>
                  <Button
                    variant={periodFilter === "semana" ? "default" : "ghost"}
                    size="sm"
                    className={`rounded-full w-auto px-2 sm:px-4 sm:w-24 text-xs sm:text-sm ${periodFilter === "semana" ? "bg-[#4a9f91] hover:bg-[#5cc4b3]" : ""}`}
                    onClick={() => setPeriodFilter("semana")}
                    data-testid="button-filter-semana"
                  >
                    Semana
                  </Button>
                  <Button
                    variant={periodFilter === "mes" ? "default" : "ghost"}
                    size="sm"
                    className={`rounded-full w-auto px-2 sm:px-4 sm:w-24 text-xs sm:text-sm ${periodFilter === "mes" ? "bg-[#4a9f91] hover:bg-[#5cc4b3]" : ""}`}
                    onClick={() => setPeriodFilter("mes")}
                    data-testid="button-filter-mes"
                  >
                    Mês
                  </Button>
                  <Button
                    variant={periodFilter === "custom" ? "default" : "ghost"}
                    size="sm"
                    className={`rounded-full w-auto px-2 sm:px-4 sm:w-24 text-xs sm:text-sm ${periodFilter === "custom" ? "bg-[#4a9f91] hover:bg-[#5cc4b3]" : ""}`}
                    onClick={() => setPeriodFilter("custom")}
                    data-testid="button-filter-custom"
                  >
                    <CalendarIcon className="h-4 w-4 mr-1" />
                    Período
                  </Button>
                </div>
                <div className="flex w-full sm:w-auto gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-full flex-1 sm:flex-none px-2 sm:px-4 border-slate-300 text-xs sm:text-sm"
                    onClick={handleExportPDF}
                    data-testid="button-export-pdf"
                  >
                    <Download className="h-4 w-4 mr-1 sm:mr-2" />
                    Exportar PDF
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="rounded-full flex-1 sm:flex-none px-2 sm:px-4 border-slate-300 text-xs sm:text-sm"
                    onClick={() => setFeesModalOpen(true)}
                    data-testid="button-config-fees"
                  >
                    <Settings className="h-4 w-4 mr-1 sm:mr-2" />
                    Taxas
                  </Button>
                </div>
              </div>
            </div>

            {periodFilter === "custom" && (
              <div className="flex flex-wrap gap-4 items-center">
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

          {/* KPIs principais */}
          <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center sm:gap-6 mb-6 sm:mb-8 py-3 sm:py-4 border-b border-slate-300">
            <div data-testid="card-receita-total">
              <span className="text-[10px] sm:text-sm font-medium text-slate-600 block">Receita Total</span>
              {loadingSummary ? (
                <Skeleton className="h-7 w-28" />
              ) : (
                <span className="text-sm sm:text-xl font-bold text-slate-900" data-testid="text-receita-total">
                  {formatCurrency(summary?.totalRevenue || 0)}
                </span>
              )}
            </div>
            <span className="text-slate-400 text-xl hidden sm:inline">|</span>
            <div data-testid="card-repasse-medicos">
              <span className="text-[10px] sm:text-sm font-medium text-slate-600 block">Repasse Médicos</span>
              {loadingDoctors ? (
                <Skeleton className="h-7 w-28" />
              ) : (
                <span className="text-sm sm:text-xl font-bold text-slate-900" data-testid="text-repasse-medicos">
                  {formatCurrency(totalDoctorPayout)}
                </span>
              )}
            </div>
            <span className="text-slate-400 text-xl hidden sm:inline">|</span>
            <div data-testid="card-receita-clinica">
              <span className="text-[10px] sm:text-sm font-medium text-slate-600 block">Receita Clínica</span>
              {loadingDoctors ? (
                <Skeleton className="h-7 w-28" />
              ) : (
                <span className="text-sm sm:text-xl font-bold text-[#4a9f91]" data-testid="text-receita-clinica">
                  {formatCurrency(totalClinicShare)}
                </span>
              )}
            </div>
            <span className="text-slate-400 text-xl hidden sm:inline">|</span>
            <div data-testid="card-ticket-medio">
              <span className="text-[10px] sm:text-sm font-medium text-slate-600 block">Ticket Médio</span>
              {loadingSummary ? (
                <Skeleton className="h-7 w-28" />
              ) : (
                <span className="text-sm sm:text-xl font-bold text-slate-900" data-testid="text-ticket-medio">
                  {formatCurrency(summary?.averageTicket || 0)}
                </span>
              )}
            </div>
            {totalFees > 0 && (
              <>
                <span className="text-slate-400 text-xl hidden sm:inline">|</span>
                <div data-testid="card-taxas-cartao">
                  <span className="text-[10px] sm:text-sm font-medium text-slate-600 block">Taxas Cartão/PIX</span>
                  {loadingDoctors ? (
                    <Skeleton className="h-7 w-28" />
                  ) : (
                    <span className="text-sm sm:text-xl font-bold text-red-600" data-testid="text-taxas-cartao">
                      -{formatCurrency(totalFees)}
                    </span>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Taxas de desempenho */}
          <div className="grid grid-cols-3 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-6 mb-6 sm:mb-8" data-testid="taxas-container">
            <div data-testid="taxa-conclusao">
              <span className="text-[10px] sm:text-sm font-medium text-slate-600 block sm:inline">Conclusão</span>
              {loadingSummary ? (
                <Skeleton className="h-5 w-12" />
              ) : (
                <span className="text-sm sm:text-lg font-bold text-emerald-600 block sm:inline sm:ml-2" data-testid="text-taxa-conclusao">
                  {formatPercent(summary?.completionRate || 0)}
                </span>
              )}
            </div>
            <span className="text-slate-400 text-xl hidden sm:inline">|</span>
            <div data-testid="taxa-cancelamento">
              <span className="text-[10px] sm:text-sm font-medium text-slate-600 block sm:inline">Cancelamento</span>
              {loadingSummary ? (
                <Skeleton className="h-5 w-12" />
              ) : (
                <span className="text-sm sm:text-lg font-bold text-red-600 block sm:inline sm:ml-2" data-testid="text-taxa-cancelamento">
                  {formatPercent(summary?.cancellationRate || 0)}
                </span>
              )}
            </div>
            <span className="text-slate-400 text-xl hidden sm:inline">|</span>
            <div data-testid="taxa-noshow">
              <span className="text-[10px] sm:text-sm font-medium text-slate-600 block sm:inline">No-Show</span>
              {loadingSummary ? (
                <Skeleton className="h-5 w-12" />
              ) : (
                <span className="text-sm sm:text-lg font-bold text-amber-600 block sm:inline sm:ml-2" data-testid="text-taxa-noshow">
                  {formatPercent(summary?.noShowRate || 0)}
                </span>
              )}
            </div>
          </div>

          {/* Receita por Médico */}
          <div className="mb-8 mt-12" data-testid="card-receita-por-medico">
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
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-0 py-4 border-b border-slate-300"
                    data-testid={`row-doctor-${index}`}
                  >
                    <div className="flex items-center gap-3 sm:gap-4">
                      {doctor.profileImage ? (
                        <img 
                          src={doctor.profileImage} 
                          alt={doctor.doctorName}
                          className="w-8 h-8 sm:w-10 sm:h-10 rounded-full object-cover shrink-0"
                        />
                      ) : (
                        <div 
                          className="w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center text-white text-xs sm:text-sm font-bold shrink-0"
                          style={{ backgroundColor: "#4a9f91" }}
                        >
                          {doctor.doctorName.split(" ").slice(0, 2).map(n => n[0]).join("")}
                        </div>
                      )}
                      <div>
                        <span className="font-semibold text-slate-900 block text-xs sm:text-base">{doctor.doctorName}</span>
                        <span className="text-[10px] sm:text-sm text-slate-600">{doctor.appointmentCount} atendimentos</span>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 sm:flex sm:items-center gap-x-3 gap-y-2 sm:gap-6 text-left sm:text-right w-full sm:w-auto pl-11 sm:pl-0">
                      <div>
                        <span className="text-[10px] sm:text-xs text-slate-600 block">Receita Bruta</span>
                        <span className="font-semibold text-slate-900 text-xs sm:text-base">{formatCurrency(doctor.totalRevenue)}</span>
                      </div>
                      {(doctor.totalFees || 0) > 0 && (
                        <div>
                          <span className="text-[10px] sm:text-xs text-slate-600 block">Taxas</span>
                          <span className="font-medium text-red-600 text-xs sm:text-base">-{formatCurrency(doctor.totalFees)}</span>
                        </div>
                      )}
                      <div>
                        <span className="text-[10px] sm:text-xs text-slate-600 block">Valor Líquido</span>
                        <span className="font-semibold text-slate-900 text-xs sm:text-base">{formatCurrency(doctor.netRevenue)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] sm:text-xs text-slate-600 block">Repasse ({formatPercent(100 - doctor.clinicPercentage)})</span>
                        <span className="font-medium text-slate-800 text-xs sm:text-base">{formatCurrency(doctor.doctorPayout)}</span>
                      </div>
                      <div>
                        <span className="text-[10px] sm:text-xs text-slate-600 block">Clínica ({formatPercent(doctor.clinicPercentage)})</span>
                        <span className="font-bold text-[#4a9f91] text-xs sm:text-base">{formatCurrency(doctor.clinicShare)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Grid com Convênios e Pagamentos */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-12 mb-8 mt-6 sm:mt-12">
            {/* Receita por Convênio */}
            <div data-testid="card-receita-por-convenio">
              <h2 className="text-sm sm:text-lg font-bold text-slate-800 mb-3 sm:mb-4">Receita por Convênio</h2>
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
                      className="flex items-center justify-between py-2.5 sm:py-3 border-b border-slate-300"
                      data-testid={`row-convenio-${convenio.convenioId || 'particular'}`}
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-slate-900 text-xs sm:text-base">{convenio.convenioName}</span>
                        <span className="text-[10px] sm:text-sm text-slate-600 ml-1 sm:ml-2">• {convenio.appointmentCount} atend.</span>
                      </div>
                      <div className="text-right shrink-0 ml-2">
                        <span className="font-bold text-slate-900 text-xs sm:text-base">{formatCurrency(convenio.totalRevenue)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Formas de Pagamento */}
            <div data-testid="card-formas-pagamento" className="lg:border-l lg:border-slate-300 lg:pl-12">
              <h2 className="text-sm sm:text-lg font-bold text-slate-800 mb-3 sm:mb-4">Formas de Pagamento</h2>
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
                        className="flex items-center justify-between py-2.5 sm:py-3 border-b border-slate-300"
                        data-testid={`row-payment-method-${payment.method}`}
                      >
                        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                          <div 
                            className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-[#4a9f91] shrink-0"
                          />
                          <span className="font-semibold text-slate-900 text-xs sm:text-base">{payment.label}</span>
                          <span className="text-[10px] sm:text-sm text-slate-600">• {payment.count}x</span>
                        </div>
                        <div className="text-right shrink-0 ml-2">
                          <span className="font-bold text-slate-900 text-xs sm:text-base">{formatCurrency(payment.revenue)}</span>
                          <span className="text-[10px] sm:text-sm text-slate-600 ml-1 sm:ml-2">({formatPercent(percentage)})</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Sangria do Caixa */}
          <div data-testid="card-sangria-caixa" className="mt-12 mb-8">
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
                  <div className="text-xs sm:text-sm text-slate-600 font-medium mb-1">Total Recebido em Dinheiro</div>
                  <div className="text-xl sm:text-2xl font-bold text-slate-900">
                    {formatCurrency(cashDrawerSummary?.totalCash || 0)}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Valor que deve estar no caixa
                  </div>
                </div>
                
                <div className="p-4 flex-1" data-testid="card-quantidade-pagamentos">
                  <div className="text-xs sm:text-sm text-slate-600 font-medium mb-1">Pagamentos em Dinheiro</div>
                  <div className="text-xl sm:text-2xl font-bold text-slate-900">
                    {cashDrawerSummary?.cashCount || 0}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Total de transações
                  </div>
                </div>
                
                <div className="p-4 flex-1" data-testid="card-ticket-medio-dinheiro">
                  <div className="text-xs sm:text-sm text-slate-600 font-medium mb-1">Ticket Médio em Dinheiro</div>
                  <div className="text-xl sm:text-2xl font-bold text-slate-900">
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
          <div data-testid="card-receita-por-tipo" className="mt-6 sm:mt-[50px] mb-6 pt-4 sm:pt-8 border-t border-slate-300">
            <h2 className="text-sm sm:text-lg font-bold text-slate-800 mb-3 sm:mb-4">Tipo de Atendimento</h2>
            {loadingAppointmentTypes ? (
              <div className="flex gap-8">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-16 w-40" />
                ))}
              </div>
            ) : appointmentTypeRevenue.length === 0 ? (
              <p className="text-slate-600 py-6">Nenhum dado encontrado</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:gap-8">
                {appointmentTypeRevenue.map((type) => (
                  <div 
                    key={type.type}
                    className="flex items-center gap-2 sm:gap-4"
                    data-testid={`card-appointment-type-${type.type}`}
                  >
                    <span className="font-semibold text-slate-800 text-xs sm:text-base">{type.label}:</span>
                    <span className="text-sm sm:text-xl font-bold text-slate-900">{type.count}</span>
                    <span className="text-sm sm:text-xl font-bold text-[#4a9f91]">{formatCurrency(type.revenue)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        {/* Footer */}
        <div className="bg-white/70 backdrop-blur-md py-2 sm:py-3 px-3 sm:px-6 border-t border-slate-300">
          <div className="flex items-center justify-between max-w-7xl mx-auto">
            <span className="text-[10px] sm:text-xs text-[#4a9f91] font-medium whitespace-nowrap">
              Vissmed - Painel de Gestão
            </span>
            <img src={vissmedLogoWhite} alt="Vissmed" className="h-4" style={{ filter: 'brightness(0) saturate(100%) invert(55%) sepia(30%) saturate(600%) hue-rotate(130deg)' }} />
            <span className="text-[10px] sm:text-xs text-[#4a9f91] font-medium whitespace-nowrap">Versão 1.0</span>
          </div>
        </div>
      </ScrollArea>

      <Dialog open={feesModalOpen} onOpenChange={setFeesModalOpen}>
        <DialogContent className="sm:max-w-md" hideCloseButton>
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
    </AdminLayout>
  );
}

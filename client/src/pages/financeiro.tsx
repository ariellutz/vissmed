import React, { useState, useMemo } from "react";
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
  Calendar as CalendarIcon
} from "lucide-react";
import jsPDF from "jspdf";
import { cn } from "@/lib/utils";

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
  totalRevenue: number;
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

interface PaymentTypeRevenueApi {
  particular: { revenue: number; count: number };
  convenio: { revenue: number; count: number };
}

interface PaymentTypeRevenue {
  paymentType: string;
  label: string;
  count: number;
  revenue: number;
  percentage: number;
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
  });

  const { data: doctorRevenue = [], isLoading: loadingDoctors } = useQuery<DoctorRevenue[]>({
    queryKey: ["/api/finance/by-doctor", dateParams],
    queryFn: async () => {
      const res = await fetch(`/api/finance/by-doctor?${dateParams}`);
      if (!res.ok) throw new Error("Failed to fetch doctor revenue");
      return res.json();
    },
  });

  const { data: convenioRevenue = [], isLoading: loadingConvenios } = useQuery<ConvenioRevenue[]>({
    queryKey: ["/api/finance/by-convenio", dateParams],
    queryFn: async () => {
      const res = await fetch(`/api/finance/by-convenio?${dateParams}`);
      if (!res.ok) throw new Error("Failed to fetch convenio revenue");
      return res.json();
    },
  });

  const { data: paymentTypeRevenue = [], isLoading: loadingPaymentTypes } = useQuery<PaymentTypeRevenue[]>({
    queryKey: ["/api/finance/by-payment-type", dateParams],
    queryFn: async () => {
      const res = await fetch(`/api/finance/by-payment-type?${dateParams}`);
      if (!res.ok) throw new Error("Failed to fetch payment type revenue");
      const data: PaymentTypeRevenueApi = await res.json();
      const total = (data.particular?.revenue || 0) + (data.convenio?.revenue || 0);
      const result: PaymentTypeRevenue[] = [];
      if (data.particular && (data.particular.revenue > 0 || data.particular.count > 0)) {
        result.push({
          paymentType: "particular",
          label: "Particular",
          count: data.particular.count,
          revenue: data.particular.revenue,
          percentage: total > 0 ? (data.particular.revenue / total) * 100 : 0,
        });
      }
      if (data.convenio && (data.convenio.revenue > 0 || data.convenio.count > 0)) {
        result.push({
          paymentType: "convenio",
          label: "Convênio",
          count: data.convenio.count,
          revenue: data.convenio.revenue,
          percentage: total > 0 ? (data.convenio.revenue / total) * 100 : 0,
        });
      }
      return result;
    },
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
  });

  const sortedDoctorRevenue = useMemo(() => {
    return [...doctorRevenue].sort((a, b) => b.totalRevenue - a.totalRevenue);
  }, [doctorRevenue]);

  const maxDoctorRevenue = useMemo(() => {
    return Math.max(...sortedDoctorRevenue.map(d => d.totalRevenue), 1);
  }, [sortedDoctorRevenue]);

  const totalPaymentRevenue = useMemo(() => {
    return paymentTypeRevenue.reduce((acc, p) => acc + p.revenue, 0) || 1;
  }, [paymentTypeRevenue]);

  const { totalDoctorPayout, totalClinicShare } = useMemo(() => {
    const totalPayout = doctorRevenue.reduce((acc, d) => acc + d.doctorPayout, 0);
    const totalShare = doctorRevenue.reduce((acc, d) => acc + d.clinicShare, 0);
    return { totalDoctorPayout: totalPayout, totalClinicShare: totalShare };
  }, [doctorRevenue]);

  const paymentTypeColors: Record<string, string> = {
    particular: "#4a9f91",
    convenio: "#f59e0b",
  };

  const handleExportPDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    let y = 20;

    doc.setFontSize(18);
    doc.setTextColor(23, 162, 184);
    doc.text("Relatório Financeiro", pageWidth / 2, y, { align: "center" });
    y += 10;

    doc.setFontSize(12);
    doc.setTextColor(100);
    doc.text(`Período: ${formatDateBR(startDate)} - ${formatDateBR(endDate)}`, pageWidth / 2, y, { align: "center" });
    y += 15;

    doc.setFontSize(14);
    doc.setTextColor(0);
    doc.text("Resumo Financeiro", 14, y);
    y += 8;

    doc.setFontSize(10);
    doc.setTextColor(60);
    const summaryData = [
      ["Receita Total", formatCurrency(summary?.totalRevenue || 0)],
      ["Repasse Médicos", formatCurrency(totalDoctorPayout)],
      ["Receita Clínica", formatCurrency(totalClinicShare)],
      ["Ticket Médio", formatCurrency(summary?.averageTicket || 0)],
    ];
    summaryData.forEach(([label, value]) => {
      doc.text(label, 14, y);
      doc.text(value, 100, y);
      y += 6;
    });
    y += 5;

    doc.setFontSize(14);
    doc.setTextColor(0);
    doc.text("Indicadores de Desempenho", 14, y);
    y += 8;

    doc.setFontSize(10);
    doc.setTextColor(60);
    const performanceData = [
      ["Taxa de Conclusão", formatPercent(summary?.completionRate || 0)],
      ["Taxa de Cancelamento", formatPercent(summary?.cancellationRate || 0)],
      ["Taxa de No-Show", formatPercent(summary?.noShowRate || 0)],
      ["Total de Atendimentos", String(summary?.totalAppointments || 0)],
    ];
    performanceData.forEach(([label, value]) => {
      doc.text(label, 14, y);
      doc.text(value, 100, y);
      y += 6;
    });
    y += 10;

    if (sortedDoctorRevenue.length > 0) {
      doc.setFontSize(14);
      doc.setTextColor(0);
      doc.text("Receita por Médico", 14, y);
      y += 8;

      doc.setFontSize(9);
      doc.setTextColor(100);
      doc.text("Médico", 14, y);
      doc.text("Atend.", 70, y);
      doc.text("Receita", 90, y);
      doc.text("Repasse", 120, y);
      doc.text("Clínica", 150, y);
      y += 6;

      doc.setTextColor(60);
      sortedDoctorRevenue.forEach((doctor) => {
        if (y > 270) {
          doc.addPage();
          y = 20;
        }
        const name = doctor.doctorName.length > 25 ? doctor.doctorName.substring(0, 25) + "..." : doctor.doctorName;
        doc.text(name, 14, y);
        doc.text(String(doctor.appointmentCount), 70, y);
        doc.text(formatCurrency(doctor.totalRevenue), 90, y);
        doc.text(formatCurrency(doctor.doctorPayout), 120, y);
        doc.text(formatCurrency(doctor.clinicShare), 150, y);
        y += 5;
      });
      y += 10;
    }

    if (convenioRevenue.length > 0) {
      if (y > 250) {
        doc.addPage();
        y = 20;
      }

      doc.setFontSize(14);
      doc.setTextColor(0);
      doc.text("Receita por Convênio", 14, y);
      y += 8;

      doc.setFontSize(9);
      doc.setTextColor(100);
      doc.text("Convênio", 14, y);
      doc.text("Atend.", 80, y);
      doc.text("Receita", 100, y);
      doc.text("Ticket Médio", 140, y);
      y += 6;

      doc.setTextColor(60);
      convenioRevenue.forEach((convenio) => {
        if (y > 270) {
          doc.addPage();
          y = 20;
        }
        const name = convenio.convenioName.length > 30 ? convenio.convenioName.substring(0, 30) + "..." : convenio.convenioName;
        doc.text(name, 14, y);
        doc.text(String(convenio.appointmentCount), 80, y);
        doc.text(formatCurrency(convenio.totalRevenue), 100, y);
        doc.text(formatCurrency(convenio.averageTicket), 140, y);
        y += 5;
      });
    }

    doc.save(`relatorio-financeiro-${format(startDate, "yyyy-MM-dd")}-${format(endDate, "yyyy-MM-dd")}.pdf`);
  };

  return (
    <AdminLayout>
      <ScrollArea className="h-[calc(100vh-5rem)]">
        <div className="p-4 md:p-8 max-w-7xl mx-auto pt-20 pb-12">
          {/* Header com título e filtros */}
          <div className="flex flex-col gap-6 mb-8">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <h1 className="text-2xl font-bold text-[#5e6776] flex items-center gap-2" data-testid="text-page-title">
                <Wallet className="h-6 w-6 text-[#4a9f91]" />
                Financeiro
              </h1>

              <div className="flex items-center gap-3">
                <div className="flex gap-1 bg-slate-100 p-1 rounded-full">
                  <Button
                    variant={periodFilter === "hoje" ? "default" : "ghost"}
                    size="sm"
                    className={`rounded-full px-4 ${periodFilter === "hoje" ? "bg-[#4a9f91] hover:bg-[#5cc4b3]" : ""}`}
                    onClick={() => setPeriodFilter("hoje")}
                    data-testid="button-filter-hoje"
                  >
                    Hoje
                  </Button>
                  <Button
                    variant={periodFilter === "semana" ? "default" : "ghost"}
                    size="sm"
                    className={`rounded-full px-4 ${periodFilter === "semana" ? "bg-[#4a9f91] hover:bg-[#5cc4b3]" : ""}`}
                    onClick={() => setPeriodFilter("semana")}
                    data-testid="button-filter-semana"
                  >
                    Semana
                  </Button>
                  <Button
                    variant={periodFilter === "mes" ? "default" : "ghost"}
                    size="sm"
                    className={`rounded-full px-4 ${periodFilter === "mes" ? "bg-[#4a9f91] hover:bg-[#5cc4b3]" : ""}`}
                    onClick={() => setPeriodFilter("mes")}
                    data-testid="button-filter-mes"
                  >
                    Mês
                  </Button>
                  <Button
                    variant={periodFilter === "custom" ? "default" : "ghost"}
                    size="sm"
                    className={`rounded-full px-4 ${periodFilter === "custom" ? "bg-[#4a9f91] hover:bg-[#5cc4b3]" : ""}`}
                    onClick={() => setPeriodFilter("custom")}
                    data-testid="button-filter-custom"
                  >
                    <CalendarIcon className="h-4 w-4 mr-1" />
                    Período
                  </Button>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full px-4 border-slate-300"
                  onClick={handleExportPDF}
                  data-testid="button-export-pdf"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Exportar PDF
                </Button>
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

          {/* KPIs principais em cards minimalistas */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <div className="p-5 border border-slate-200 rounded-2xl" data-testid="card-receita-total">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="h-5 w-5 text-[#4a9f91]" />
                <span className="text-sm text-slate-500">Receita Total</span>
              </div>
              {loadingSummary ? (
                <Skeleton className="h-8 w-28" />
              ) : (
                <span className="text-2xl font-bold text-slate-900" data-testid="text-receita-total">
                  {formatCurrency(summary?.totalRevenue || 0)}
                </span>
              )}
            </div>

            <div className="p-5 border border-slate-200 rounded-2xl" data-testid="card-repasse-medicos">
              <div className="flex items-center gap-2 mb-2">
                <Users className="h-5 w-5 text-[#4a9f91]" />
                <span className="text-sm text-slate-500">Repasse Médicos</span>
              </div>
              {loadingDoctors ? (
                <Skeleton className="h-8 w-28" />
              ) : (
                <span className="text-2xl font-bold text-slate-900" data-testid="text-repasse-medicos">
                  {formatCurrency(totalDoctorPayout)}
                </span>
              )}
            </div>

            <div className="p-5 border border-slate-200 rounded-2xl" data-testid="card-receita-clinica">
              <div className="flex items-center gap-2 mb-2">
                <Building2 className="h-5 w-5 text-[#4a9f91]" />
                <span className="text-sm text-slate-500">Receita Clínica</span>
              </div>
              {loadingDoctors ? (
                <Skeleton className="h-8 w-28" />
              ) : (
                <span className="text-2xl font-bold text-[#4a9f91]" data-testid="text-receita-clinica">
                  {formatCurrency(totalClinicShare)}
                </span>
              )}
            </div>

            <div className="p-5 border border-slate-200 rounded-2xl" data-testid="card-ticket-medio">
              <div className="flex items-center gap-2 mb-2">
                <Receipt className="h-5 w-5 text-[#4a9f91]" />
                <span className="text-sm text-slate-500">Ticket Médio</span>
              </div>
              {loadingSummary ? (
                <Skeleton className="h-8 w-28" />
              ) : (
                <span className="text-2xl font-bold text-slate-900" data-testid="text-ticket-medio">
                  {formatCurrency(summary?.averageTicket || 0)}
                </span>
              )}
            </div>
          </div>

          {/* Taxas de desempenho */}
          <div className="flex flex-wrap gap-6 mb-8 p-4 border border-slate-200 rounded-2xl" data-testid="taxas-container">
            <div className="flex items-center gap-3" data-testid="taxa-conclusao">
              <div className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center">
                <CheckCircle className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Conclusão</span>
                {loadingSummary ? (
                  <Skeleton className="h-5 w-12" />
                ) : (
                  <span className="text-lg font-bold text-emerald-600" data-testid="text-taxa-conclusao">
                    {formatPercent(summary?.completionRate || 0)}
                  </span>
                )}
              </div>
            </div>
            <div className="w-px h-12 bg-slate-200" />
            <div className="flex items-center gap-3" data-testid="taxa-cancelamento">
              <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center">
                <XCircle className="h-5 w-5 text-red-500" />
              </div>
              <div>
                <span className="text-xs text-slate-500 block">Cancelamento</span>
                {loadingSummary ? (
                  <Skeleton className="h-5 w-12" />
                ) : (
                  <span className="text-lg font-bold text-red-600" data-testid="text-taxa-cancelamento">
                    {formatPercent(summary?.cancellationRate || 0)}
                  </span>
                )}
              </div>
            </div>
            <div className="w-px h-12 bg-slate-200" />
            <div className="flex items-center gap-3" data-testid="taxa-noshow">
              <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center">
                <AlertCircle className="h-5 w-5 text-amber-500" />
              </div>
              <div>
                <span className="text-xs text-slate-500 block">No-Show</span>
                {loadingSummary ? (
                  <Skeleton className="h-5 w-12" />
                ) : (
                  <span className="text-lg font-bold text-amber-600" data-testid="text-taxa-noshow">
                    {formatPercent(summary?.noShowRate || 0)}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Receita por Médico */}
          <div className="mb-8 border border-slate-200 rounded-2xl overflow-hidden" data-testid="card-receita-por-medico">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-800">Receita por Médico</h2>
            </div>
            {loadingDoctors ? (
              <div className="p-5 space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-14 w-full rounded-xl" />
                ))}
              </div>
            ) : sortedDoctorRevenue.length === 0 ? (
              <div className="p-8 text-center text-slate-500">Nenhum dado encontrado para o período selecionado</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {sortedDoctorRevenue.map((doctor, index) => (
                  <div 
                    key={`${doctor.doctorName}-${index}`} 
                    className="flex items-center justify-between px-5 py-4 hover:bg-slate-50 transition-colors"
                    data-testid={`row-doctor-${index}`}
                  >
                    <div className="flex items-center gap-4">
                      <div 
                        className="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold"
                        style={{ backgroundColor: "#4a9f91" }}
                      >
                        {doctor.doctorName.split(" ").slice(0, 2).map(n => n[0]).join("")}
                      </div>
                      <div>
                        <span className="font-semibold text-slate-900 block">{doctor.doctorName}</span>
                        <span className="text-sm text-slate-500">{doctor.appointmentCount} atendimentos</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-8 text-right">
                      <div>
                        <span className="text-xs text-slate-500 block">Receita Bruta</span>
                        <span className="font-semibold text-slate-900">{formatCurrency(doctor.totalRevenue)}</span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-500 block">Repasse ({formatPercent(100 - doctor.clinicPercentage)})</span>
                        <span className="font-medium text-slate-700">{formatCurrency(doctor.doctorPayout)}</span>
                      </div>
                      <div>
                        <span className="text-xs text-slate-500 block">Clínica</span>
                        <span className="font-bold text-[#4a9f91]">{formatCurrency(doctor.clinicShare)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Grid com Convênios e Pagamentos */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            {/* Receita por Convênio */}
            <div className="border border-slate-200 rounded-2xl overflow-hidden" data-testid="card-receita-por-convenio">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-lg font-bold text-slate-800">Receita por Convênio</h2>
              </div>
              {loadingConvenios ? (
                <div className="p-5 space-y-3">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-12 w-full rounded-xl" />
                  ))}
                </div>
              ) : convenioRevenue.length === 0 ? (
                <div className="p-8 text-center text-slate-500">Nenhum dado encontrado</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {convenioRevenue.map((convenio, index) => (
                    <div 
                      key={convenio.convenioId || `particular-${index}`} 
                      className="flex items-center justify-between px-5 py-3"
                      data-testid={`row-convenio-${convenio.convenioId || 'particular'}`}
                    >
                      <div>
                        <span className="font-medium text-slate-900">{convenio.convenioName}</span>
                        <span className="text-sm text-slate-500 ml-2">{convenio.appointmentCount} atend.</span>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-slate-900">{formatCurrency(convenio.totalRevenue)}</span>
                        <span className="text-sm text-slate-500 ml-2">ticket {formatCurrency(convenio.averageTicket)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Receita por Tipo de Pagamento */}
            <div className="border border-slate-200 rounded-2xl overflow-hidden" data-testid="card-receita-por-pagamento">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="text-lg font-bold text-slate-800">Tipo de Pagamento</h2>
              </div>
              {loadingPaymentTypes ? (
                <div className="p-5 space-y-3">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-12 w-full rounded-xl" />
                  ))}
                </div>
              ) : paymentTypeRevenue.length === 0 ? (
                <div className="p-8 text-center text-slate-500">Nenhum dado encontrado</div>
              ) : (
                <div className="p-5 space-y-4">
                  {paymentTypeRevenue.map((payment) => {
                    const percentage = (payment.revenue / totalPaymentRevenue) * 100;
                    const color = paymentTypeColors[payment.paymentType] || "#6b7280";
                    return (
                      <div key={payment.paymentType} data-testid={`row-payment-${payment.paymentType}`}>
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium text-slate-900">{payment.label}</span>
                          <div className="flex items-center gap-3">
                            <span className="text-sm text-slate-500">{payment.count}x</span>
                            <span className="font-bold text-slate-900">{formatCurrency(payment.revenue)}</span>
                          </div>
                        </div>
                        <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div 
                            className="h-full rounded-full transition-all"
                            style={{ width: `${percentage}%`, backgroundColor: color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Receita por Tipo de Atendimento */}
          <div className="border border-slate-200 rounded-2xl overflow-hidden" data-testid="card-receita-por-tipo">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-lg font-bold text-slate-800">Tipo de Atendimento</h2>
            </div>
            {loadingAppointmentTypes ? (
              <div className="p-5 flex gap-4">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-20 w-40 rounded-xl" />
                ))}
              </div>
            ) : appointmentTypeRevenue.length === 0 ? (
              <div className="p-8 text-center text-slate-500">Nenhum dado encontrado</div>
            ) : (
              <div className="p-5 flex flex-wrap gap-4">
                {appointmentTypeRevenue.map((type) => (
                  <div 
                    key={type.type}
                    className="flex-1 min-w-[140px] p-4 bg-slate-50 rounded-xl"
                    data-testid={`card-appointment-type-${type.type}`}
                  >
                    <span className="text-sm text-slate-500 block mb-1">{type.label}</span>
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-bold text-slate-900">{type.count}</span>
                      <span className="text-lg font-bold text-[#4a9f91]">{formatCurrency(type.revenue)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </ScrollArea>
    </AdminLayout>
  );
}

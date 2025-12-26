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
    particular: "#17a2b8",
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
        <div className="p-6 md:p-8 max-w-7xl mx-auto space-y-6 pt-24 pb-12">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-full bg-[#17a2b8]/10">
                <Wallet className="h-6 w-6 text-[#17a2b8]" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-900" data-testid="text-page-title">
                  Financeiro
                </h1>
                <p className="text-slate-500 text-[12px]">
                  {formatDateBR(startDate)} - {formatDateBR(endDate)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex gap-1 bg-slate-100 p-1 rounded-full">
                <Button
                  variant={periodFilter === "hoje" ? "default" : "ghost"}
                  size="sm"
                  className={`rounded-full ${periodFilter === "hoje" ? "bg-[#17a2b8] hover:bg-[#138496]" : ""}`}
                  onClick={() => setPeriodFilter("hoje")}
                  data-testid="button-filter-hoje"
                >
                  Hoje
                </Button>
                <Button
                  variant={periodFilter === "semana" ? "default" : "ghost"}
                  size="sm"
                  className={`rounded-full ${periodFilter === "semana" ? "bg-[#17a2b8] hover:bg-[#138496]" : ""}`}
                  onClick={() => setPeriodFilter("semana")}
                  data-testid="button-filter-semana"
                >
                  Semana
                </Button>
                <Button
                  variant={periodFilter === "mes" ? "default" : "ghost"}
                  size="sm"
                  className={`rounded-full ${periodFilter === "mes" ? "bg-[#17a2b8] hover:bg-[#138496]" : ""}`}
                  onClick={() => setPeriodFilter("mes")}
                  data-testid="button-filter-mes"
                >
                  Mês
                </Button>
                <Button
                  variant={periodFilter === "custom" ? "default" : "ghost"}
                  size="sm"
                  className={`rounded-full ${periodFilter === "custom" ? "bg-[#17a2b8] hover:bg-[#138496]" : ""}`}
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
                className="rounded-full"
                onClick={handleExportPDF}
                data-testid="button-export-pdf"
              >
                <Download className="h-4 w-4 mr-2" />
                Exportar PDF
              </Button>
            </div>
          </div>

          {periodFilter === "custom" && (
            <div className="flex flex-wrap gap-4 items-center bg-slate-50 p-4 rounded-xl">
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-slate-700">De:</label>
                <Popover open={startDateOpen} onOpenChange={setStartDateOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-40 rounded-full justify-start text-left font-normal",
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
                <label className="text-sm font-medium text-slate-700">Até:</label>
                <Popover open={endDateOpen} onOpenChange={setEndDateOpen}>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-40 rounded-full justify-start text-left font-normal",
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

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="flex flex-col" data-testid="card-receita-total">
              <div className="relative bg-white/80 backdrop-blur-sm rounded-xl p-5 border border-white/50 shadow-lg">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium text-slate-600">Receita Total</span>
                  <TrendingUp className="h-5 w-5 text-[#17a2b8]" />
                </div>
                {loadingSummary ? (
                  <Skeleton className="h-8 w-32" />
                ) : (
                  <div className="text-2xl font-bold text-slate-900" data-testid="text-receita-total">
                    {formatCurrency(summary?.totalRevenue || 0)}
                  </div>
                )}
              </div>
              <div className="h-8 bg-gradient-to-b from-slate-200/40 to-transparent rounded-b-xl mx-2 transform scale-y-[-1] opacity-30 blur-[1px]" />
            </div>

            <div className="flex flex-col" data-testid="card-repasse-medicos">
              <div className="relative bg-white/80 backdrop-blur-sm rounded-xl p-5 border border-white/50 shadow-lg">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium text-slate-600">Repasse Médicos</span>
                  <Users className="h-5 w-5 text-[#17a2b8]" />
                </div>
                {loadingDoctors ? (
                  <Skeleton className="h-8 w-32" />
                ) : (
                  <div className="text-2xl font-bold text-slate-900" data-testid="text-repasse-medicos">
                    {formatCurrency(totalDoctorPayout)}
                  </div>
                )}
              </div>
              <div className="h-8 bg-gradient-to-b from-slate-200/40 to-transparent rounded-b-xl mx-2 transform scale-y-[-1] opacity-30 blur-[1px]" />
            </div>

            <div className="flex flex-col" data-testid="card-receita-clinica">
              <div className="relative bg-white/80 backdrop-blur-sm rounded-xl p-5 border border-white/50 shadow-lg">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium text-slate-600">Receita Clínica</span>
                  <Building2 className="h-5 w-5 text-[#17a2b8]" />
                </div>
                {loadingDoctors ? (
                  <Skeleton className="h-8 w-32" />
                ) : (
                  <div className="text-2xl font-bold text-[#17a2b8]" data-testid="text-receita-clinica">
                    {formatCurrency(totalClinicShare)}
                  </div>
                )}
              </div>
              <div className="h-8 bg-gradient-to-b from-slate-200/40 to-transparent rounded-b-xl mx-2 transform scale-y-[-1] opacity-30 blur-[1px]" />
            </div>

            <div className="flex flex-col" data-testid="card-ticket-medio">
              <div className="relative bg-white/80 backdrop-blur-sm rounded-xl p-5 border border-white/50 shadow-lg">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-medium text-slate-600">Ticket Médio</span>
                  <Receipt className="h-5 w-5 text-[#17a2b8]" />
                </div>
                {loadingSummary ? (
                  <Skeleton className="h-8 w-32" />
                ) : (
                  <div className="text-2xl font-bold text-slate-900" data-testid="text-ticket-medio">
                    {formatCurrency(summary?.averageTicket || 0)}
                  </div>
                )}
              </div>
              <div className="h-8 bg-gradient-to-b from-slate-200/40 to-transparent rounded-b-xl mx-2 transform scale-y-[-1] opacity-30 blur-[1px]" />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-6 py-4 px-4" data-testid="taxas-container">
            <div className="flex items-center gap-2" data-testid="taxa-conclusao">
              <CheckCircle className="h-5 w-5 text-emerald-600" />
              <span className="text-sm font-medium text-emerald-700">Taxa de Conclusão</span>
              {loadingSummary ? (
                <Skeleton className="h-6 w-16" />
              ) : (
                <span className="text-lg font-bold text-emerald-700" data-testid="text-taxa-conclusao">
                  {formatPercent(summary?.completionRate || 0)}
                </span>
              )}
            </div>
            <span className="text-slate-300 text-xl">|</span>
            <div className="flex items-center gap-2" data-testid="taxa-cancelamento">
              <XCircle className="h-5 w-5 text-red-600" />
              <span className="text-sm font-medium text-red-700">Taxa de Cancelamento</span>
              {loadingSummary ? (
                <Skeleton className="h-6 w-16" />
              ) : (
                <span className="text-lg font-bold text-red-700" data-testid="text-taxa-cancelamento">
                  {formatPercent(summary?.cancellationRate || 0)}
                </span>
              )}
            </div>
            <span className="text-slate-300 text-xl">|</span>
            <div className="flex items-center gap-2" data-testid="taxa-noshow">
              <AlertCircle className="h-5 w-5 text-amber-600" />
              <span className="text-sm font-medium text-amber-700">Taxa de No-Show</span>
              {loadingSummary ? (
                <Skeleton className="h-6 w-16" />
              ) : (
                <span className="text-lg font-bold text-amber-700" data-testid="text-taxa-noshow">
                  {formatPercent(summary?.noShowRate || 0)}
                </span>
              )}
            </div>
          </div>

          <Card className="border-0 shadow-md" data-testid="card-receita-por-medico">
            <CardHeader>
              <CardTitle className="text-lg font-semibold text-slate-900">Receita por Médico</CardTitle>
            </CardHeader>
            <CardContent>
              {loadingDoctors ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : sortedDoctorRevenue.length === 0 ? (
                <p className="text-slate-500 text-center py-8">Nenhum dado encontrado para o período selecionado</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-slate-200">
                        <th className="text-left py-3 px-2 text-sm font-medium text-slate-600">Médico</th>
                        <th className="text-center py-3 px-2 text-sm font-medium text-slate-600">Atendimentos</th>
                        <th className="text-right py-3 px-2 text-sm font-medium text-slate-600">Receita Bruta</th>
                        <th className="text-center py-3 px-2 text-sm font-medium text-slate-600">Repasse (%)</th>
                        <th className="text-right py-3 px-2 text-sm font-medium text-slate-600">Repasse (R$)</th>
                        <th className="text-right py-3 px-2 text-sm font-medium text-slate-600">Receita Clínica</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedDoctorRevenue.map((doctor, index) => (
                        <tr 
                          key={`${doctor.doctorName}-${index}`} 
                          className="border-b border-slate-100 hover:bg-slate-50"
                          data-testid={`row-doctor-${index}`}
                        >
                          <td className="py-3 px-2">
                            <div className="flex items-center gap-3">
                              <div 
                                className="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold"
                                style={{ backgroundColor: "#17a2b8" }}
                              >
                                {doctor.doctorName.split(" ").slice(0, 2).map(n => n[0]).join("")}
                              </div>
                              <span className="font-medium text-slate-900">{doctor.doctorName}</span>
                            </div>
                          </td>
                          <td className="text-center py-3 px-2 text-slate-700">{doctor.appointmentCount}</td>
                          <td className="text-right py-3 px-2">
                            <div className="flex flex-col items-end gap-1">
                              <span className="font-medium text-slate-900">{formatCurrency(doctor.totalRevenue)}</span>
                              <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div 
                                  className="h-full bg-[#17a2b8] rounded-full transition-all"
                                  style={{ width: `${(doctor.totalRevenue / maxDoctorRevenue) * 100}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="text-center py-3 px-2 text-slate-700">
                            {formatPercent(100 - doctor.clinicPercentage)}
                          </td>
                          <td className="text-right py-3 px-2 text-slate-700">
                            {formatCurrency(doctor.doctorPayout)}
                          </td>
                          <td className="text-right py-3 px-2 font-medium text-[#17a2b8]">
                            {formatCurrency(doctor.clinicShare)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border-0 shadow-md" data-testid="card-receita-por-convenio">
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-slate-900">Receita por Convênio</CardTitle>
              </CardHeader>
              <CardContent>
                {loadingConvenios ? (
                  <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-12 w-full" />
                    ))}
                  </div>
                ) : convenioRevenue.length === 0 ? (
                  <p className="text-slate-500 text-center py-8">Nenhum dado encontrado</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-slate-200">
                          <th className="text-left py-2 px-2 text-sm font-medium text-slate-600">Convênio</th>
                          <th className="text-center py-2 px-2 text-sm font-medium text-slate-600">Atend.</th>
                          <th className="text-right py-2 px-2 text-sm font-medium text-slate-600">Receita</th>
                          <th className="text-right py-2 px-2 text-sm font-medium text-slate-600">Ticket</th>
                        </tr>
                      </thead>
                      <tbody>
                        {convenioRevenue.map((convenio, index) => (
                          <tr 
                            key={convenio.convenioId || `particular-${index}`} 
                            className="border-b border-slate-100"
                            data-testid={`row-convenio-${convenio.convenioId || 'particular'}`}
                          >
                            <td className="py-2 px-2 font-medium text-slate-900">{convenio.convenioName}</td>
                            <td className="text-center py-2 px-2 text-slate-700">{convenio.appointmentCount}</td>
                            <td className="text-right py-2 px-2 text-slate-900">{formatCurrency(convenio.totalRevenue)}</td>
                            <td className="text-right py-2 px-2 text-slate-600">{formatCurrency(convenio.averageTicket)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-0 shadow-md" data-testid="card-receita-por-pagamento">
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-slate-900">Receita por Tipo de Pagamento</CardTitle>
              </CardHeader>
              <CardContent>
                {loadingPaymentTypes ? (
                  <div className="space-y-4">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-10 w-full" />
                    ))}
                  </div>
                ) : paymentTypeRevenue.length === 0 ? (
                  <p className="text-slate-500 text-center py-8">Nenhum dado encontrado</p>
                ) : (
                  <div className="space-y-4">
                    {paymentTypeRevenue.map((payment) => {
                      const percentage = (payment.revenue / totalPaymentRevenue) * 100;
                      const color = paymentTypeColors[payment.paymentType] || "#6b7280";
                      return (
                        <div key={payment.paymentType} data-testid={`row-payment-${payment.paymentType}`}>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-sm font-medium text-slate-700">{payment.label}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-sm text-slate-600">{payment.count}x</span>
                              <span className="text-sm font-semibold text-slate-900">
                                {formatCurrency(payment.revenue)}
                              </span>
                            </div>
                          </div>
                          <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                            <div 
                              className="h-full rounded-full transition-all"
                              style={{ 
                                width: `${percentage}%`,
                                backgroundColor: color
                              }}
                            />
                          </div>
                          <div className="text-right text-xs text-slate-500 mt-1">
                            {formatPercent(percentage)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card className="border-0 shadow-md" data-testid="card-receita-por-tipo">
            <CardHeader>
              <CardTitle className="text-lg font-semibold text-slate-900">Receita por Tipo de Atendimento</CardTitle>
            </CardHeader>
            <CardContent>
              {loadingAppointmentTypes ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-24 w-full" />
                  ))}
                </div>
              ) : appointmentTypeRevenue.length === 0 ? (
                <p className="text-slate-500 text-center py-8">Nenhum dado encontrado</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {appointmentTypeRevenue.map((type) => (
                    <div 
                      key={type.type}
                      className="bg-slate-50 rounded-xl p-4"
                      data-testid={`card-appointment-type-${type.type}`}
                    >
                      <div className="text-sm text-slate-600 mb-1">{type.label}</div>
                      <div className="text-2xl font-bold text-slate-900">{type.count}</div>
                      <div className="text-lg font-semibold text-[#17a2b8]">
                        {formatCurrency(type.revenue)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </ScrollArea>
    </AdminLayout>
  );
}

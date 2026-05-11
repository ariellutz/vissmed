import { useMemo, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import { Calendar, FileText, Wallet, CreditCard, CalendarPlus, ArrowRight, Video, MapPin, Check, X, Activity, CheckCircle2, Clock, Stethoscope } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  CartesianGrid,
} from "recharts";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import { usePatient, patientApi } from "@/hooks/use-patient";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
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
import PatientLayout from "./layout";
import patientIcon from "@assets/image_1778260794312.png";

const STATUS_LABEL: Record<string, string> = {
  scheduled: "Agendada",
  confirmed: "Confirmada",
  "in-progress": "Em andamento",
  completed: "Concluída",
  cancelled: "Cancelada",
  "no-show": "Falta",
};

export default function PatientHomePage() {
  const params = useParams<{ clinicSlug: string }>();
  const { patient, clinic } = usePatient();
  const isMobile = useIsMobile();
  const { toast } = useToast();
  const [confirmCancel, setConfirmCancel] = useState<string | null>(null);
  const base = `/p/${params.clinicSlug}/portal`;

  const { data: appointments = [] } = useQuery<any[]>({
    queryKey: ["/api/patient-portal/appointments"],
  });
  const { data: credits } = useQuery<{ balance: number }>({
    queryKey: ["/api/patient-portal/credits"],
  });

  const confirmMut = useMutation({
    mutationFn: (id: string) => patientApi("POST", `/api/patient-portal/appointments/${id}/confirm`),
    onSuccess: () => {
      toast({ title: "Consulta confirmada" });
      queryClient.invalidateQueries({ queryKey: ["/api/patient-portal/appointments"] });
    },
    onError: (e: any) => toast({ variant: "destructive", title: "Erro", description: e.message }),
  });

  const cancelMut = useMutation({
    mutationFn: (id: string) => patientApi("POST", `/api/patient-portal/appointments/${id}/cancel`),
    onSuccess: () => {
      toast({ title: "Consulta cancelada", description: "Se houve pagamento, foi convertido em crédito." });
      queryClient.invalidateQueries({ queryKey: ["/api/patient-portal/appointments"] });
      setConfirmCancel(null);
    },
    onError: (e: any) => {
      toast({ variant: "destructive", title: "Não foi possível cancelar", description: e.message });
      setConfirmCancel(null);
    },
  });

  const upcoming = appointments
    .filter((a) => a.status !== "cancelled" && a.status !== "completed" && a.status !== "no-show")
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];

  const canConfirm = upcoming && ["scheduled"].includes(upcoming.status);
  const canCancel = upcoming && ["scheduled", "confirmed"].includes(upcoming.status);
  const canJoinTele = upcoming && upcoming.attendanceType === "telemedicina" && upcoming.telemedicineRoomId;

  const stats = useMemo(() => {
    const completed = appointments.filter((a) => a.status === "completed").length;
    const upcomingCount = appointments.filter((a) => !["cancelled", "completed", "no-show"].includes(a.status)).length;
    const total = appointments.length;
    const specialties = new Set(appointments.filter((a) => a.specialty).map((a) => a.specialty)).size;
    return { completed, upcomingCount, total, specialties };
  }, [appointments]);

  const monthlyData = useMemo(() => {
    const now = new Date();
    const months: { key: string; label: string; total: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      months.push({ key, label: format(d, "MMM", { locale: ptBR }), total: 0 });
    }
    appointments.forEach((a) => {
      if (!a.date) return;
      const key = a.date.slice(0, 7);
      const m = months.find((x) => x.key === key);
      if (m) m.total++;
    });
    return months;
  }, [appointments]);

  const specialtyData = useMemo(() => {
    const counts: Record<string, number> = {};
    appointments
      .filter((a) => a.status === "completed" && a.specialty)
      .forEach((a) => {
        counts[a.specialty] = (counts[a.specialty] || 0) + 1;
      });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [appointments]);

  const SPEC_COLORS = ["#4a9f91", "#5cc4b3", "#7dd3c5", "#a8e0d6", "#cdeae4", "#e6f5f1"];

  const upcomingDt = upcoming?.date && upcoming?.time
    ? new Date(`${upcoming.date}T${upcoming.time.length === 5 ? upcoming.time + ":00" : upcoming.time}`)
    : null;
  const upcomingValid = upcomingDt && !isNaN(upcomingDt.getTime());

  return (
    <PatientLayout>
      <div className="space-y-12 py-2">
        {/* Greeting */}
        <header className="sticky top-14 md:top-0 z-10 -mx-4 md:-mx-8 px-4 md:px-8 pt-4 pb-8 bg-gray-50 relative flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <svg
            aria-hidden="true"
            className="absolute bottom-0 left-0 right-0 w-full h-3 pointer-events-none"
            viewBox="0 0 1200 12"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="digi-fade-home" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                <stop offset="15%" stopColor="#ffffff" stopOpacity="1" />
                <stop offset="85%" stopColor="#ffffff" stopOpacity="1" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
              <mask id="digi-mask-home">
                <rect width="1200" height="12" fill="url(#digi-fade-home)" />
              </mask>
            </defs>
            <g mask="url(#digi-mask-home)" strokeLinecap="round">
              {/* base dashed digital line */}
              <line
                x1="0" y1="6" x2="540" y2="6"
                stroke="#cbd5e1"
                strokeWidth="1"
                strokeDasharray="4 6"
              />
              <line
                x1="660" y1="6" x2="1200" y2="6"
                stroke="#cbd5e1"
                strokeWidth="1"
                strokeDasharray="4 6"
              />
              {/* ECG-style pulse with teal glow */}
              <path
                d="M540 6 L 555 6 L 562 1.5 L 569 10.5 L 576 6 L 590 6 L 600 0.5 L 610 11.5 L 620 6 L 631 6 L 638 1.5 L 645 10.5 L 652 6 L 660 6"
                fill="none"
                stroke="#4a9f91"
                strokeWidth="1.25"
                style={{ filter: "drop-shadow(0 0 3px rgba(92,196,179,0.9))" }}
              />
              {/* digital tick marks */}
              <g stroke="#94a3b8" strokeWidth="1" opacity="0.45">
                {Array.from({ length: 60 }).map((_, i) => {
                  const x = i * 20 + 4;
                  if (x > 520 && x < 680) return null;
                  return <line key={i} x1={x} y1="4" x2={x} y2="8" />;
                })}
              </g>
              {/* glowing data nodes */}
              {[120, 280, 380, 820, 980, 1080].map((x, i) => (
                <circle
                  key={i}
                  cx={x}
                  cy="6"
                  r="1.6"
                  fill="#4a9f91"
                  style={{ filter: "drop-shadow(0 0 2px rgba(74,159,145,0.9))" }}
                />
              ))}
            </g>
          </svg>
          <div>
            <p className="text-sm text-gray-500">{clinic?.name}</p>
            <h1 className="text-3xl md:text-4xl font-medium text-gray-700 mt-1 flex items-center gap-3">
              <img
                src={patientIcon}
                alt=""
                aria-hidden="true"
                className="h-8 w-8 md:h-9 md:w-9 object-contain"
                data-testid="img-patient-icon"
              />
              <span>Olá, {patient?.name?.split(" ")[0]}</span>
            </h1>
            <p className="text-gray-500 mt-2 text-sm">Bem-vindo ao seu portal de paciente.</p>
          </div>
          <Link href={`${base}/agendar`} data-testid="button-agendar-consulta">
            <Button className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white px-5 w-full md:w-auto">
              <CalendarPlus className="h-4 w-4 mr-2" /> Agendar consulta
            </Button>
          </Link>
        </header>

        {/* Próxima consulta */}
        <section data-testid="section-next-appointment" className="pb-6 border-b border-gray-200/70">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs uppercase tracking-wider text-gray-500 font-medium">Próxima consulta</h2>
            {upcoming && (
              <Link
                data-testid="link-view-appointment"
                href={`${base}/consultas`}
                className="text-xs text-[#4a9f91] hover:underline flex items-center gap-1"
              >
                Ver todas <ArrowRight className="h-3 w-3" />
              </Link>
            )}
          </div>

          {upcoming && upcomingValid ? (
            <div className="flex items-start gap-5 border-l-2 border-[#4a9f91] pl-5">
              <div className="hidden md:flex flex-col items-center justify-center text-center min-w-[68px]">
                <div className="text-3xl font-light text-gray-900 leading-none">
                  {format(upcomingDt!, "dd")}
                </div>
                <div className="text-xs uppercase text-gray-500 mt-1">
                  {format(upcomingDt!, "MMM", { locale: ptBR })}
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-lg md:text-xl font-medium text-gray-900">
                  {format(upcomingDt!, "EEEE, dd 'de' MMMM", { locale: ptBR })}
                </div>
                <div className="text-sm text-gray-600 mt-0.5">
                  {format(upcomingDt!, "HH:mm")} · {upcoming.doctor}
                  {upcoming.specialty ? ` · ${upcoming.specialty}` : ""}
                </div>
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mt-3">
                  <div className="flex items-center gap-3 text-xs text-gray-500">
                    <span className="flex items-center gap-1">
                      {upcoming.attendanceType === "telemedicina" ? (
                        <><Video className="h-3.5 w-3.5" /> Telemedicina</>
                      ) : (
                        <><MapPin className="h-3.5 w-3.5" /> Presencial</>
                      )}
                    </span>
                    <span>·</span>
                    <span>{STATUS_LABEL[upcoming.status] || upcoming.status}</span>
                  </div>

                  {(canConfirm || canCancel || canJoinTele) && (
                    <div className="flex flex-wrap gap-2">
                      {canConfirm && (
                        <Button
                          size="sm"
                          data-testid="button-home-confirm"
                          onClick={() => confirmMut.mutate(upcoming.id)}
                          disabled={confirmMut.isPending}
                          className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
                        >
                          <Check className="h-4 w-4 mr-1" /> Confirmar
                        </Button>
                      )}
                      {canJoinTele && (
                        <a href={`/videochamada/${upcoming.telemedicineRoomId}`} target="_blank" rel="noreferrer">
                          <Button
                            size="sm"
                            variant="outline"
                            data-testid="button-home-join-tele"
                            className="rounded-full"
                          >
                            <Video className="h-4 w-4 mr-1" /> Entrar na sala
                          </Button>
                        </a>
                      )}
                      {canCancel && (
                        <Button
                          size="sm"
                          variant="outline"
                          data-testid="button-home-cancel"
                          onClick={() => setConfirmCancel(upcoming.id)}
                          className="rounded-full text-red-600 border-red-200 hover:bg-red-50"
                        >
                          <X className="h-4 w-4 mr-1" /> Cancelar
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="border-l-2 border-gray-200 pl-5 text-sm text-gray-500">
              Você não tem consultas agendadas.{" "}
              <Link href={`${base}/agendar`} className="text-[#4a9f91] hover:underline">
                Agendar agora
              </Link>
              .
            </div>
          )}
        </section>

        {/* Atalhos */}
        <section className="pb-6 border-b border-gray-200/70">
          <h2 className="text-xs uppercase tracking-wider text-gray-500 font-medium mb-4">Atalhos</h2>
          <div className="grid grid-cols-2 md:grid-cols-4">
            <Shortcut index={0} href={`${base}/consultas`} icon={Calendar} label="Consultas" testid="shortcut-consultas" />
            <Shortcut index={1} href={`${base}/documentos`} icon={FileText} label="Documentos" testid="shortcut-documentos" />
            <Shortcut index={2} href={`${base}/financeiro`} icon={CreditCard} label="Financeiro" testid="shortcut-financeiro" />
            <Shortcut
              index={3}
              href={`${base}/creditos`}
              icon={Wallet}
              label="Créditos"
              hint={credits ? `R$ ${credits.balance.toFixed(2)}` : undefined}
              testid="shortcut-creditos"
            />
          </div>
        </section>

        {/* Sua atividade */}
        <section data-testid="section-activity">
          <h2 className="text-xs uppercase tracking-wider text-gray-500 font-medium mb-4">Sua atividade</h2>

          {/* Stats strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-1 mb-8">
            <Stat icon={CheckCircle2} label="Concluídas" value={stats.completed} testid="stat-completed" />
            <Stat icon={Clock} label="Próximas" value={stats.upcomingCount} testid="stat-upcoming" sep />
            <Stat icon={Activity} label="Total" value={stats.total} testid="stat-total" sep />
            <Stat icon={Stethoscope} label="Especialidades" value={stats.specialties} testid="stat-specialties" sep />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Consultas por mês */}
            <div data-testid="chart-monthly">
              <div className="flex items-baseline justify-between mb-3">
                <h3 className="text-sm font-medium text-gray-900">Consultas por mês</h3>
                <span className="text-xs text-gray-500">últimos 6 meses</span>
              </div>
              {stats.total === 0 ? (
                <EmptyChart>Sem histórico ainda.</EmptyChart>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#6b7280" }} axisLine={false} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#6b7280" }} axisLine={false} tickLine={false} />
                      <Tooltip
                        cursor={{ fill: "#f9fafb" }}
                        contentStyle={{ borderRadius: 8, border: "1px solid #e5e7eb", fontSize: 12 }}
                        formatter={(v: any) => [`${v} consulta${v === 1 ? "" : "s"}`, ""]}
                        labelFormatter={(l) => l}
                      />
                      <Bar dataKey="total" fill="#4a9f91" radius={[6, 6, 0, 0]} maxBarSize={42} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Distribuição por especialidade */}
            <div data-testid="chart-specialty">
              <div className="flex items-baseline justify-between mb-3">
                <h3 className="text-sm font-medium text-gray-900">Por especialidade</h3>
                <span className="text-xs text-gray-500">consultas concluídas</span>
              </div>
              {specialtyData.length === 0 ? (
                <EmptyChart>Você ainda não realizou consultas.</EmptyChart>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={specialtyData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={45}
                        outerRadius={75}
                        paddingAngle={2}
                      >
                        {specialtyData.map((_, i) => (
                          <Cell key={i} fill={SPEC_COLORS[i % SPEC_COLORS.length]} stroke="white" strokeWidth={2} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ borderRadius: 8, border: "1px solid #e5e7eb", fontSize: 12 }}
                        formatter={(v: any, n: any) => [`${v} consulta${v === 1 ? "" : "s"}`, n]}
                      />
                      <Legend
                        verticalAlign={isMobile ? "bottom" : "middle"}
                        align={isMobile ? "center" : "right"}
                        layout={isMobile ? "horizontal" : "vertical"}
                        iconType="circle"
                        wrapperStyle={{ fontSize: 12, color: "#374151" }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      <AlertDialog open={!!confirmCancel} onOpenChange={(o) => !o && setConfirmCancel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar consulta?</AlertDialogTitle>
            <AlertDialogDescription>
              Cancelamentos só podem ser feitos com mais de 4 horas de antecedência. Se a consulta já foi paga, o valor será convertido em créditos para uso futuro nesta clínica.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex gap-3 sm:flex-row">
            <AlertDialogCancel className="flex-1 rounded-full">Manter</AlertDialogCancel>
            <AlertDialogAction
              data-testid="button-home-confirm-cancel"
              className="flex-1 rounded-full bg-red-600 hover:bg-red-700"
              onClick={() => confirmCancel && cancelMut.mutate(confirmCancel)}
            >
              Cancelar consulta
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PatientLayout>
  );
}

function Stat({ icon: Icon, label, value, testid, sep }: any) {
  return (
    <div
      data-testid={testid}
      className={`flex items-center gap-3 py-3 px-4 ${sep ? "border-l border-gray-200/70" : ""}`}
    >
      <div className="h-10 w-10 rounded-full flex items-center justify-center text-[#4a9f91]">
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <div className="text-xl font-semibold text-gray-900 leading-none">{value}</div>
        <div className="text-xs text-gray-500 mt-1">{label}</div>
      </div>
    </div>
  );
}

function EmptyChart({ children }: { children: React.ReactNode }) {
  return (
    <div className="h-56 flex items-center justify-center text-sm text-gray-400">{children}</div>
  );
}

function Shortcut({ href, icon: Icon, label, hint, testid, index = 0 }: any) {
  const sepMobile = index % 2 === 1 ? "border-l border-gray-200/70" : "";
  const sepDesktop = index > 0 ? "md:border-l md:border-gray-200/70" : "md:border-l-0";
  return (
    <Link
      href={href}
      data-testid={testid}
      className={`group flex items-center gap-3 py-4 px-4 hover:bg-gray-50 transition-colors ${sepMobile} ${sepDesktop}`}
    >
      <div className="h-10 w-10 rounded-full flex items-center justify-center text-[#4a9f91] group-hover:bg-white transition-colors">
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <div className="text-sm font-medium text-gray-900">{label}</div>
        {hint && <div className="text-xs text-gray-500 mt-0.5">{hint}</div>}
      </div>
    </Link>
  );
}

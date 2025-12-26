import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import AdminLayout from "@/components/layout/admin-layout";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Users, 
  UserCheck, 
  UserX, 
  Cpu, 
  Stethoscope,
  Calendar,
  ClipboardList,
  RefreshCw,
  Activity
} from "lucide-react";

interface DashboardStats {
  appointments: {
    total: number;
    completed: number;
    cancelled: number;
    noShow: number;
    completionRate: number;
    cancellationRate: number;
    noShowRate: number;
  };
  patients: {
    total: number;
    active: number;
    inactive: number;
    activeRate: number;
  };
  breaks: {
    total: number;
    activeBreaks: number;
  };
  aiUsage: {
    credits: number;
    maxCredits: number;
    usageRate: number;
    totalRecordings: number;
  };
  scheduleOccupancy: {
    totalSlots: number;
    scheduled: number;
    occupancyRate: number;
  };
  topSpecialties: Array<{ specialty: string; count: number }>;
  appointmentsByType: {
    consultation: number;
    followUp: number;
    exam: number;
  };
}

interface CircularProgressProps {
  value: number;
  label: string;
  gradient: { from: string; to: string };
  size?: number;
  strokeWidth?: number;
  delay?: number;
}

function CircularProgress({ 
  value, 
  label, 
  gradient, 
  size = 140, 
  strokeWidth = 10,
  delay = 0 
}: CircularProgressProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const gradientId = `gradient-${label.replace(/\s/g, '-')}`;
  
  return (
    <div className="flex flex-col items-center gap-3" data-testid={`progress-${label.toLowerCase().replace(/\s/g, '-')}`}>
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="transform -rotate-90">
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={gradient.from} />
              <stop offset="100%" stopColor={gradient.to} />
            </linearGradient>
          </defs>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="rgba(255,255,255,0.1)"
            strokeWidth={strokeWidth}
            fill="none"
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={`url(#${gradientId})`}
            strokeWidth={strokeWidth}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: circumference - (value / 100) * circumference }}
            transition={{ duration: 1.5, delay, ease: "easeOut" }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <motion.span 
            className="text-2xl font-bold text-white"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: delay + 0.5 }}
          >
            {value.toFixed(1)}%
          </motion.span>
        </div>
      </div>
      <span className="text-sm text-cyan-200 font-medium text-center">{label}</span>
    </div>
  );
}

interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  subtitle?: string;
  delay?: number;
}

function StatCard({ title, value, icon, subtitle, delay = 0 }: StatCardProps) {
  return (
    <motion.div
      className="relative overflow-hidden rounded-2xl p-5 backdrop-blur-xl bg-white/5 border border-white/10 shadow-xl"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      data-testid={`card-${title.toLowerCase().replace(/\s/g, '-')}`}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent pointer-events-none" />
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-3">
          <span className="text-cyan-200 text-sm font-medium">{title}</span>
          <div className="p-2 rounded-full bg-cyan-500/20 text-cyan-400">
            {icon}
          </div>
        </div>
        <div className="text-3xl font-bold text-white mb-1">{value}</div>
        {subtitle && <div className="text-xs text-slate-400">{subtitle}</div>}
      </div>
    </motion.div>
  );
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("pt-BR").format(value);
}

export default function DashboardPage() {
  const { data: stats, isLoading, error } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/stats"],
    queryFn: async () => {
      const res = await fetch("/api/dashboard/stats");
      if (!res.ok) throw new Error("Falha ao carregar estatísticas");
      return res.json();
    },
  });

  const currentDate = format(new Date(), "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR });

  if (error) {
    return (
      <AdminLayout>
        <div className="min-h-screen bg-[#0a192f] flex items-center justify-center">
          <div className="text-center text-white">
            <Activity className="h-12 w-12 mx-auto mb-4 text-red-400" />
            <h2 className="text-xl font-semibold mb-2">Erro ao carregar dados</h2>
            <p className="text-slate-400">Tente novamente mais tarde</p>
          </div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="min-h-screen bg-[#0a192f] relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 left-1/4 w-[600px] h-[600px] rounded-full bg-cyan-500/5 blur-[150px]" />
          <div className="absolute bottom-0 right-1/4 w-[500px] h-[500px] rounded-full bg-teal-500/5 blur-[120px]" />
        </div>

        <div className="relative z-10 p-6 md:p-8 max-w-7xl mx-auto pt-24 pb-12">
          <motion.div 
            className="mb-8"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <h1 className="text-3xl md:text-4xl font-bold text-white mb-2" data-testid="text-dashboard-title">
              Dashboard
            </h1>
            <p className="text-cyan-200 capitalize" data-testid="text-current-date">{currentDate}</p>
          </motion.div>

          <motion.div 
            className="rounded-3xl backdrop-blur-xl bg-white/5 border border-white/10 p-6 md:p-8 mb-8 shadow-2xl"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.1 }}
          >
            <h2 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
              <Activity className="h-5 w-5 text-cyan-400" />
              Indicadores de Desempenho
            </h2>
            
            {isLoading ? (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-8 justify-items-center">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="flex flex-col items-center gap-3">
                    <Skeleton className="w-[140px] h-[140px] rounded-full bg-white/10" />
                    <Skeleton className="h-4 w-24 bg-white/10" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-8 justify-items-center">
                <CircularProgress
                  value={stats?.appointments.completionRate || 0}
                  label="Taxa de Conclusão"
                  gradient={{ from: "#22c55e", to: "#16a34a" }}
                  delay={0}
                />
                <CircularProgress
                  value={stats?.appointments.cancellationRate || 0}
                  label="Taxa de Cancelamento"
                  gradient={{ from: "#ef4444", to: "#dc2626" }}
                  delay={0.1}
                />
                <CircularProgress
                  value={stats?.appointments.noShowRate || 0}
                  label="Taxa de No-Show"
                  gradient={{ from: "#f59e0b", to: "#d97706" }}
                  delay={0.2}
                />
                <CircularProgress
                  value={stats?.scheduleOccupancy.occupancyRate || 0}
                  label="Ocupação da Agenda"
                  gradient={{ from: "#17a2b8", to: "#0d8ca3" }}
                  delay={0.3}
                />
              </div>
            )}
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            {isLoading ? (
              [...Array(3)].map((_, i) => (
                <Skeleton key={i} className="h-32 rounded-2xl bg-white/10" />
              ))
            ) : (
              <>
                <StatCard
                  title="Total de Pacientes"
                  value={formatNumber(stats?.patients.total || 0)}
                  icon={<Users className="h-5 w-5" />}
                  delay={0.4}
                />
                <StatCard
                  title="Pacientes Ativos"
                  value={formatNumber(stats?.patients.active || 0)}
                  icon={<UserCheck className="h-5 w-5" />}
                  subtitle={`${(stats?.patients.activeRate || 0).toFixed(1)}% do total`}
                  delay={0.5}
                />
                <StatCard
                  title="Pacientes Inativos"
                  value={formatNumber(stats?.patients.inactive || 0)}
                  icon={<UserX className="h-5 w-5" />}
                  delay={0.6}
                />
              </>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            <motion.div
              className="rounded-2xl backdrop-blur-xl bg-white/5 border border-white/10 p-6 shadow-xl"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.7 }}
              data-testid="card-ai-usage"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                  <Cpu className="h-5 w-5 text-cyan-400" />
                  Uso de IA
                </h3>
                <span className="text-sm text-cyan-200">
                  {formatNumber(stats?.aiUsage.totalRecordings || 0)} gravações
                </span>
              </div>
              
              {isLoading ? (
                <Skeleton className="h-6 w-full rounded-full bg-white/10" />
              ) : (
                <>
                  <div className="mb-2 flex justify-between text-sm">
                    <span className="text-slate-400">Créditos utilizados</span>
                    <span className="text-white font-medium">
                      {formatNumber(stats?.aiUsage.credits || 0)} / {formatNumber(stats?.aiUsage.maxCredits || 0)}
                    </span>
                  </div>
                  <div className="h-4 bg-white/10 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-teal-400"
                      initial={{ width: 0 }}
                      animate={{ width: `${stats?.aiUsage.usageRate || 0}%` }}
                      transition={{ duration: 1, delay: 0.8, ease: "easeOut" }}
                    />
                  </div>
                  <p className="text-xs text-slate-400 mt-2">
                    {(stats?.aiUsage.usageRate || 0).toFixed(1)}% do limite mensal
                  </p>
                </>
              )}
            </motion.div>

            <motion.div
              className="rounded-2xl backdrop-blur-xl bg-white/5 border border-white/10 p-6 shadow-xl"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.8 }}
              data-testid="card-top-specialties"
            >
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <Stethoscope className="h-5 w-5 text-cyan-400" />
                Top Especialidades
              </h3>
              
              {isLoading ? (
                <div className="space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-8 w-full rounded bg-white/10" />
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  {stats?.topSpecialties.slice(0, 5).map((specialty, index) => {
                    const maxCount = stats.topSpecialties[0]?.count || 1;
                    const percentage = (specialty.count / maxCount) * 100;
                    return (
                      <div key={specialty.specialty} data-testid={`specialty-${index}`}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="text-slate-300">{specialty.specialty}</span>
                          <span className="text-cyan-200 font-medium">{formatNumber(specialty.count)}</span>
                        </div>
                        <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                          <motion.div
                            className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-teal-400"
                            initial={{ width: 0 }}
                            animate={{ width: `${percentage}%` }}
                            transition={{ duration: 0.8, delay: 0.9 + index * 0.1, ease: "easeOut" }}
                          />
                        </div>
                      </div>
                    );
                  })}
                  {(!stats?.topSpecialties || stats.topSpecialties.length === 0) && (
                    <p className="text-slate-400 text-sm">Nenhuma especialidade registrada</p>
                  )}
                </div>
              )}
            </motion.div>
          </div>

          <motion.div
            className="rounded-2xl backdrop-blur-xl bg-white/5 border border-white/10 p-6 shadow-xl"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.9 }}
            data-testid="card-appointments-by-type"
          >
            <h3 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
              <Calendar className="h-5 w-5 text-cyan-400" />
              Agendamentos por Tipo
            </h3>
            
            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-24 rounded-xl bg-white/10" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                  { label: "Consulta", value: stats?.appointmentsByType.consultation || 0, icon: <ClipboardList className="h-6 w-6" />, color: "from-green-500 to-emerald-400" },
                  { label: "Retorno", value: stats?.appointmentsByType.followUp || 0, icon: <RefreshCw className="h-6 w-6" />, color: "from-blue-500 to-cyan-400" },
                  { label: "Exame", value: stats?.appointmentsByType.exam || 0, icon: <Activity className="h-6 w-6" />, color: "from-purple-500 to-pink-400" },
                ].map((item, index) => {
                  const total = (stats?.appointmentsByType.consultation || 0) + 
                               (stats?.appointmentsByType.followUp || 0) + 
                               (stats?.appointmentsByType.exam || 0);
                  const percentage = total > 0 ? (item.value / total) * 100 : 0;
                  
                  return (
                    <motion.div
                      key={item.label}
                      className="relative overflow-hidden rounded-xl p-5 bg-white/5 border border-white/10"
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.4, delay: 1 + index * 0.1 }}
                      data-testid={`type-${item.label.toLowerCase()}`}
                    >
                      <div className="flex items-center gap-3 mb-3">
                        <div className={`p-2 rounded-full bg-gradient-to-r ${item.color} text-white`}>
                          {item.icon}
                        </div>
                        <span className="text-slate-300 font-medium">{item.label}</span>
                      </div>
                      <div className="text-2xl font-bold text-white mb-2">
                        {formatNumber(item.value)}
                      </div>
                      <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                        <motion.div
                          className={`h-full rounded-full bg-gradient-to-r ${item.color}`}
                          initial={{ width: 0 }}
                          animate={{ width: `${percentage}%` }}
                          transition={{ duration: 0.8, delay: 1.1 + index * 0.1, ease: "easeOut" }}
                        />
                      </div>
                      <p className="text-xs text-slate-400 mt-2">{percentage.toFixed(1)}% do total</p>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-8">
            {isLoading ? (
              [...Array(2)].map((_, i) => (
                <Skeleton key={i} className="h-24 rounded-2xl bg-white/10" />
              ))
            ) : (
              <>
                <motion.div
                  className="relative overflow-hidden rounded-2xl p-5 backdrop-blur-xl bg-white/5 border border-white/10 shadow-xl"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 1.2 }}
                  data-testid="card-total-appointments"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/10 to-transparent pointer-events-none" />
                  <div className="relative z-10 flex items-center justify-between">
                    <div>
                      <span className="text-cyan-200 text-sm font-medium">Total de Agendamentos</span>
                      <div className="text-3xl font-bold text-white mt-1">
                        {formatNumber(stats?.appointments.total || 0)}
                      </div>
                      <div className="text-xs text-slate-400 mt-1">
                        {formatNumber(stats?.appointments.completed || 0)} concluídos
                      </div>
                    </div>
                    <div className="p-3 rounded-full bg-cyan-500/20 text-cyan-400">
                      <Calendar className="h-6 w-6" />
                    </div>
                  </div>
                </motion.div>

                <motion.div
                  className="relative overflow-hidden rounded-2xl p-5 backdrop-blur-xl bg-white/5 border border-white/10 shadow-xl"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 1.3 }}
                  data-testid="card-schedule-info"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-teal-500/10 to-transparent pointer-events-none" />
                  <div className="relative z-10 flex items-center justify-between">
                    <div>
                      <span className="text-cyan-200 text-sm font-medium">Slots Agendados</span>
                      <div className="text-3xl font-bold text-white mt-1">
                        {formatNumber(stats?.scheduleOccupancy.scheduled || 0)}
                      </div>
                      <div className="text-xs text-slate-400 mt-1">
                        de {formatNumber(stats?.scheduleOccupancy.totalSlots || 0)} disponíveis
                      </div>
                    </div>
                    <div className="p-3 rounded-full bg-teal-500/20 text-teal-400">
                      <ClipboardList className="h-6 w-6" />
                    </div>
                  </div>
                </motion.div>
              </>
            )}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}

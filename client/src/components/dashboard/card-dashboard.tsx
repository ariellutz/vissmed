import React from "react";
import { motion } from "framer-motion";
import {
  Calendar,
  Users,
  ClipboardList,
  Gauge,
  Stethoscope,
  Wallet,
  ShieldCheck,
  MoreVertical,
  CheckCircle,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Appointment, Client, TeamMember, Convenio } from "@shared/schema";

const cardModules = [
  {
    id: "agenda",
    label: "Agenda",
    icon: Calendar,
    path: "/dashboard/agenda",
    size: "large",
    row: 1,
  },
  {
    id: "pacientes",
    label: "Pacientes",
    icon: Users,
    path: "/dashboard/pacientes",
    size: "small",
    row: 1,
  },
  {
    id: "prontuario-small",
    label: "Prontuário",
    icon: CheckCircle,
    path: "/dashboard/prontuario",
    size: "small",
    row: 1,
  },
  {
    id: "prontuario",
    label: "Prontuário",
    icon: ClipboardList,
    path: "/dashboard/prontuario",
    size: "large",
    row: 2,
  },
  {
    id: "dashboard",
    label: "Dashboard",
    icon: Gauge,
    path: "/dashboard/estatisticas",
    size: "medium",
    row: 2,
  },
  {
    id: "equipe",
    label: "Equipe",
    icon: Stethoscope,
    path: "/dashboard/equipe",
    size: "large",
    row: 3,
  },
  {
    id: "financeiro",
    label: "Financeiro",
    icon: Wallet,
    path: "/dashboard/financeiro",
    size: "small",
    row: 3,
  },
  {
    id: "convenios",
    label: "Convênios",
    icon: ShieldCheck,
    path: "/dashboard/convenios",
    size: "small",
    row: 3,
  },
];

const prontuarioSmallData = [
  { label: "Prontuário", checked: true },
  { label: "Prontuário", sublabel: "Completo", checked: true },
  { label: "Financeiro", sublabel: "Em dia", checked: true },
];

const prontuarioData = [
  { name: "Resumo Geral", avatar: "", data: "-", dept: "Visualizar dados" },
  { name: "Histórico", avatar: "", data: "-", dept: "Ver prontuários" },
];

const financeiroData = [
  { label: "Receitas", value: "" },
  { label: "Pendentes", value: "-" },
  { label: "Total", value: "-" },
];

export function CardDashboard() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();

  const getAllowedModules = () => {
    const role = user?.role;
    if (role === "doctor") {
      return ["agenda", "prontuario", "prontuario-small", "pacientes"];
    }
    if (role === "recepcao") {
      return ["agenda", "pacientes", "convenios"];
    }
    return cardModules.map((m) => m.id);
  };

  const allowedModuleIds = getAllowedModules();
  const filteredModules = cardModules.filter((m) => allowedModuleIds.includes(m.id));

  const handleNavigate = (path: string) => {
    setLocation(path);
  };

  const row1Modules = filteredModules.filter((m) => m.row === 1);
  const row2Modules = filteredModules.filter((m) => m.row === 2);
  const row3Modules = filteredModules.filter((m) => m.row === 3);

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-[#17a2b8] to-[#138496] p-4 md:p-6 pt-6 md:pt-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col gap-4 md:gap-6">
          {row1Modules.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 md:gap-6">
              {row1Modules.map((module) => (
                <DashboardCard
                  key={module.id}
                  module={module}
                  onClick={() => handleNavigate(module.path)}
                />
              ))}
            </div>
          )}

          {row2Modules.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
              {row2Modules.map((module) => (
                <DashboardCard
                  key={module.id}
                  module={module}
                  onClick={() => handleNavigate(module.path)}
                />
              ))}
            </div>
          )}

          {row3Modules.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 md:gap-6">
              {row3Modules.map((module) => (
                <DashboardCard
                  key={module.id}
                  module={module}
                  onClick={() => handleNavigate(module.path)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface DashboardCardProps {
  module: (typeof cardModules)[0];
  onClick: () => void;
}

function DashboardCard({ module, onClick }: DashboardCardProps) {
  const Icon = module.icon;
  const isLarge = module.size === "large";
  const isMedium = module.size === "medium";

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      whileHover={{ scale: 1.02 }}
      onClick={onClick}
      className={cn(
        "bg-white rounded-xl shadow-lg cursor-pointer overflow-hidden",
        isLarge && "md:col-span-2",
        isMedium && "md:col-span-1"
      )}
      data-testid={`card-${module.id}`}
    >
      <div className="p-4 md:p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-teal-50">
              <Icon className="w-5 h-5 text-[#17a2b8]" />
            </div>
            <h3 className="font-semibold text-gray-800 text-lg">{module.label}</h3>
          </div>
          <button
            onClick={(e) => e.stopPropagation()}
            className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
            data-testid={`menu-${module.id}`}
          >
            <MoreVertical className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        <CardContent moduleId={module.id} />
      </div>
    </motion.div>
  );
}

function CardContent({ moduleId }: { moduleId: string }) {
  switch (moduleId) {
    case "agenda":
      return <AgendaContent />;
    case "pacientes":
      return <PacientesContent />;
    case "prontuario-small":
      return <ProntuarioSmallContent />;
    case "prontuario":
      return <ProntuarioContent />;
    case "dashboard":
      return <DashboardContent />;
    case "equipe":
      return <EquipeContent />;
    case "financeiro":
      return <FinanceiroContent />;
    case "convenios":
      return <ConveniosContent />;
    default:
      return null;
  }
}

function LoadingState() {
  return (
    <div className="flex items-center justify-center py-4">
      <Loader2 className="w-5 h-5 text-[#17a2b8] animate-spin" />
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="text-center py-4">
      <p className="text-sm text-gray-500">{message}</p>
    </div>
  );
}

function AgendaContent() {
  const { data: appointments, isLoading, isError } = useQuery<Appointment[]>({
    queryKey: ["/api/appointments"],
  });

  if (isLoading) return <LoadingState />;
  if (isError) return <EmptyState message="Erro ao carregar agenda" />;

  const today = new Date().toISOString().split('T')[0];
  const upcomingAppointments = appointments
    ?.filter(apt => apt.date >= today && apt.status !== 'cancelled')
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.time.localeCompare(b.time);
    })
    .slice(0, 4) || [];

  if (upcomingAppointments.length === 0) {
    return <EmptyState message="Nenhum agendamento próximo" />;
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[1fr_100px_70px] gap-2 text-xs text-gray-500 font-medium pb-1 border-b border-gray-100">
        <span></span>
        <span>Data</span>
        <span>Horário</span>
      </div>
      {upcomingAppointments.map((apt) => (
        <div key={apt.id} className="grid grid-cols-[1fr_100px_70px] gap-2 items-center py-1.5">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-400 to-red-400 flex items-center justify-center text-white text-xs font-medium">
              {apt.patientName.charAt(0).toUpperCase()}
            </div>
            <span className="text-sm text-gray-700 font-medium truncate">{apt.patientName}</span>
          </div>
          <span className="text-xs text-gray-500">
            {format(parseISO(apt.date), "dd/MM/yyyy", { locale: ptBR })}
          </span>
          <span className="text-xs text-gray-500">{apt.time}</span>
        </div>
      ))}
    </div>
  );
}

function PacientesContent() {
  const { data: clients, isLoading, isError } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  if (isLoading) return <LoadingState />;
  if (isError) return <EmptyState message="Erro ao carregar pacientes" />;

  const recentClients = clients
    ?.sort((a, b) => {
      const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return dateB - dateA;
    })
    .slice(0, 4) || [];

  if (recentClients.length === 0) {
    return <EmptyState message="Nenhum paciente cadastrado" />;
  }

  return (
    <div className="space-y-3">
      {recentClients.map((client) => (
        <div key={client.id} className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-cyan-400 to-teal-500 flex items-center justify-center text-white text-sm font-medium">
            {client.fullName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-gray-800 truncate">{client.fullName}</p>
            <p className="text-xs text-gray-500">
              {client.phone || (client.cpf ? `CPF: ${client.cpf}` : 'Sem telefone')}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}

function ProntuarioSmallContent() {
  return (
    <div className="space-y-3">
      {prontuarioSmallData.map((item, index) => (
        <div key={index} className="flex items-center gap-2">
          <CheckCircle className="w-5 h-5 text-[#17a2b8]" />
          <div>
            <p className="text-sm font-medium text-gray-800">{item.label}</p>
            {item.sublabel && <p className="text-xs text-gray-500">{item.sublabel}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}

function ProntuarioContent() {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[1fr_80px_120px] gap-2 text-xs text-gray-500 font-medium pb-1 border-b border-gray-100">
        <span className="flex items-center gap-1">
          <Users className="w-3 h-3" /> Seção
        </span>
        <span>Info</span>
        <span>Ação</span>
      </div>
      {prontuarioData.map((item, index) => (
        <div key={index} className="grid grid-cols-[1fr_80px_120px] gap-2 items-center py-1.5">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-400 to-pink-400 flex items-center justify-center text-white text-xs font-medium">
              {item.name.charAt(0)}
            </div>
            <span className="text-sm text-gray-700 font-medium">{item.name}</span>
          </div>
          <span className="text-xs text-gray-500">{item.data}</span>
          <span className="text-xs text-gray-500">{item.dept}</span>
        </div>
      ))}
    </div>
  );
}

function DashboardContent() {
  return (
    <div className="flex gap-4">
      <div className="flex-1">
        <p className="text-xs text-gray-500 mb-2">Resumo</p>
        <div className="flex items-center gap-4">
          <div className="relative w-20 h-20">
            <div className="w-full h-full rounded-full border-8 border-[#17a2b8]" />
            <div
              className="absolute top-0 left-0 w-full h-full rounded-full border-8 border-transparent border-t-gray-200"
              style={{ transform: "rotate(240deg)" }}
            />
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-[#17a2b8]" />
              <span className="text-gray-600">Atendidos</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-gray-300" />
              <span className="text-gray-600">Pendentes</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
              <span className="text-gray-600">Confirmados</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1">
        <p className="text-xs text-gray-500 mb-2">Tendência</p>
        <div className="flex items-end gap-1 h-20">
          {[40, 60, 80, 50, 70, 85, 55].map((height, index) => (
            <div
              key={index}
              className="flex-1 bg-gradient-to-t from-[#17a2b8] to-[#5bc0de] rounded-t"
              style={{ height: `${height}%` }}
            />
          ))}
        </div>
        <div className="flex justify-between mt-1 text-[8px] text-gray-400">
          {[20, 40, 60, 80].map((n) => (
            <span key={n}>{n}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

function EquipeContent() {
  const { data: teamMembers, isLoading, isError } = useQuery<TeamMember[]>({
    queryKey: ["/api/team"],
  });

  if (isLoading) return <LoadingState />;
  if (isError) return <EmptyState message="Erro ao carregar equipe" />;

  const activeMembers = teamMembers
    ?.filter(member => member.isActive)
    .slice(0, 4) || [];

  if (activeMembers.length === 0) {
    return <EmptyState message="Nenhum membro na equipe" />;
  }

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'medico': return 'Médico';
      case 'recepcao': return 'Recepção';
      case 'gerente': return 'Gerente';
      default: return role;
    }
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[1fr_100px_80px] gap-2 text-xs text-gray-500 font-medium pb-1 border-b border-gray-100">
        <span></span>
        <span>Cargo</span>
        <span>CRM</span>
      </div>
      {activeMembers.map((member) => (
        <div key={member.id} className="grid grid-cols-[1fr_100px_80px] gap-2 items-center py-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white text-xs font-medium flex-shrink-0">
              {member.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <span className="text-sm text-gray-700 font-medium block truncate">{member.name}</span>
              {member.specialties && member.specialties.length > 0 && (
                <span className="text-[10px] text-gray-400 truncate block">{member.specialties[0]}</span>
              )}
            </div>
          </div>
          <span className="text-xs text-gray-600">{getRoleLabel(member.role)}</span>
          <span className="text-xs text-gray-500">{member.crm || '-'}</span>
        </div>
      ))}
    </div>
  );
}

function FinanceiroContent() {
  return (
    <div className="space-y-3">
      {financeiroData.map((item, index) => (
        <div key={index} className="flex items-center justify-between py-1">
          <span className="text-sm text-gray-700">{item.label}</span>
          {item.value && <span className="text-sm font-semibold text-gray-800">{item.value}</span>}
        </div>
      ))}
    </div>
  );
}

function ConveniosContent() {
  const { data: convenios, isLoading, isError } = useQuery<Convenio[]>({
    queryKey: ["/api/convenios"],
  });

  if (isLoading) return <LoadingState />;
  if (isError) return <EmptyState message="Erro ao carregar convênios" />;

  const activeConvenios = convenios
    ?.filter(conv => conv.isActive)
    .slice(0, 4) || [];

  if (activeConvenios.length === 0) {
    return <EmptyState message="Nenhum convênio cadastrado" />;
  }

  return (
    <div className="space-y-3">
      {activeConvenios.map((convenio) => (
        <div key={convenio.id} className="flex items-center justify-between py-1">
          <span className="text-sm text-gray-700 truncate">{convenio.name}</span>
          {convenio.discountPercentage && Number(convenio.discountPercentage) > 0 && (
            <span className="text-sm font-semibold text-gray-800">
              {Number(convenio.discountPercentage).toFixed(0)}%
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

export default CardDashboard;

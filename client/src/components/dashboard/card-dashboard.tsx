import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Calendar,
  Users,
  ClipboardList,
  MonitorCheck,
  UserCheck,
  Shield,
  Lock,
  Settings,
} from "lucide-react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { toast } from "sonner";
import bgDashboard from "@/assets/bg-dashboard-optimized.jpg";
import { WhatsappConfigModal } from "./whatsapp-config-modal";

const navigationCards = [
  {
    id: "agenda",
    label: "Agenda",
    icon: Calendar,
    path: "/dashboard/agenda",
    row: 1,
  },
  {
    id: "pacientes",
    label: "Pacientes",
    icon: Users,
    path: "/dashboard/pacientes",
    row: 1,
  },
  {
    id: "prontuario",
    label: "Prontuário",
    icon: ClipboardList,
    path: "/dashboard/prontuario",
    row: 1,
    highlighted: true,
  },
  {
    id: "dashboard",
    label: "Dashboard",
    icon: MonitorCheck,
    path: "/dashboard/estatisticas",
    row: 2,
  },
  {
    id: "equipe",
    label: "Equipe",
    icon: UserCheck,
    path: "/dashboard/equipe",
    row: 2,
  },
  {
    id: "financeiro",
    label: "Financeiro",
    icon: Shield,
    path: "/dashboard/financeiro",
    row: 2,
  },
];

const rolePermissions: Record<string, string[]> = {
  doctor: ["prontuario", "pacientes"],
  recepcao: ["agenda", "pacientes", "equipe"],
  gerente: ["agenda", "pacientes", "dashboard", "equipe", "financeiro"],
  admin: ["agenda", "pacientes", "prontuario", "dashboard", "equipe", "financeiro"],
  master: ["agenda", "pacientes", "prontuario", "dashboard", "equipe", "financeiro"],
  user: ["agenda", "pacientes", "prontuario", "dashboard", "equipe", "financeiro"],
};

function CardDashboard() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const [showWhatsappConfig, setShowWhatsappConfig] = useState(false);
  
  const userRole = user?.role || "user";
  const allowedMenus = rolePermissions[userRole] || [];

  const handleCardClick = (cardId: string, path: string) => {
    if (!allowedMenus.includes(cardId)) {
      toast.error("Você não tem permissão para acessar este módulo");
      return;
    }
    setLocation(path);
  };

  const row1Cards = navigationCards.filter((card) => card.row === 1);
  const row2Cards = navigationCards.filter((card) => card.row === 2);

  return (
    <div 
      className="fixed inset-0 top-20 flex items-center justify-center px-8 overflow-hidden pb-16"
      style={{ 
        backgroundImage: `linear-gradient(rgba(0, 76, 72, 0.6), rgba(0, 76, 72, 0.6)), url(${bgDashboard})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        backgroundColor: '#004c48'
      }}
    >
      <div className="w-full max-w-3xl space-y-3">
        <div className="text-center text-white text-2xl tracking-[0.5em] mb-2">...</div>
        <div className="grid grid-cols-3 gap-3">
          {row1Cards.map((card, index) => (
            <NavigationCard
              key={card.id}
              card={card}
              index={index}
              onClick={() => handleCardClick(card.id, card.path)}
              isLocked={!allowedMenus.includes(card.id)}
            />
          ))}
        </div>

        <div className="grid grid-cols-3 gap-3 max-w-[75%] mx-auto">
          {row2Cards.map((card, index) => (
            <NavigationCard
              key={card.id}
              card={card}
              index={index + 4}
              onClick={() => handleCardClick(card.id, card.path)}
              isLocked={!allowedMenus.includes(card.id)}
            />
          ))}
        </div>
        <div className="text-center text-white text-2xl tracking-[0.5em] mt-2">...</div>
      </div>
      {userRole === 'admin' && (
        <button
          onClick={() => setShowWhatsappConfig(true)}
          data-testid="button-settings"
          className="fixed bottom-16 right-6 z-50 w-12 h-12 rounded-full bg-[#019da9] hover:bg-[#017d87] text-white flex items-center justify-center shadow-lg transition-all duration-200 hover:scale-110"
          title="Configurações"
        >
          <Settings className="w-6 h-6" />
        </button>
      )}
      <footer className="fixed bottom-0 left-0 right-0 py-4 px-6 text-white/70 text-sm border-t border-[#019da9]">
        <div className="flex items-center justify-between max-w-7xl mx-auto">
          <span>Vissmed - Sistema de Gestão de Clínicas e Consultórios Médicos</span>
          <span>Versão 0.5</span>
        </div>
      </footer>
      <WhatsappConfigModal
        open={showWhatsappConfig}
        onClose={() => setShowWhatsappConfig(false)}
      />
    </div>
  );
}

interface NavigationCardProps {
  card: {
    id: string;
    label: string;
    icon: React.ElementType;
    path: string;
    highlighted?: boolean;
  };
  index: number;
  onClick: () => void;
  isLocked?: boolean;
}

function NavigationCard({ card, index, onClick, isLocked = false }: NavigationCardProps) {
  const Icon = card.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.3 }}
      onClick={onClick}
      data-testid={`nav-card-${card.id}`}
      className="aspect-square rounded-xl cursor-pointer flex flex-col items-center justify-center gap-2 transition-all duration-200 relative hover:scale-105 hover:bg-[#5cc4b3] bg-[#004c48]"
    >
      {isLocked && (
        <div className="absolute top-2 right-2">
          <Lock className="w-4 h-4 text-white/70" />
        </div>
      )}
      <div className="w-10 h-10 flex items-center justify-center">
        <Icon className={`w-8 h-8 stroke-[1.5] ${isLocked ? "text-white/50" : "text-white"}`} />
      </div>
      <span className={`text-sm font-medium ${isLocked ? "text-white/50" : "text-white"}`}>{card.label}</span>
    </motion.div>
  );
}

export { CardDashboard };
export default CardDashboard;

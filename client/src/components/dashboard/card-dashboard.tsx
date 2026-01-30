import React from "react";
import { motion } from "framer-motion";
import {
  Calendar,
  Users,
  ClipboardList,
  LayoutGrid,
  MonitorCheck,
  UserCheck,
  Shield,
} from "lucide-react";
import { useLocation } from "wouter";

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
    icon: LayoutGrid,
    path: "/dashboard/estatisticas",
    row: 1,
  },
  {
    id: "dashboard2",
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

function CardDashboard() {
  const [, setLocation] = useLocation();

  const handleCardClick = (path: string) => {
    setLocation(path);
  };

  const row1Cards = navigationCards.filter((card) => card.row === 1);
  const row2Cards = navigationCards.filter((card) => card.row === 2);

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#3cb3a0] via-[#3aad99] to-[#2d9d8a] flex flex-col items-center pt-24 px-6">
      <h1 className="text-white text-2xl font-normal mb-10 tracking-wide">
        Acessos
      </h1>

      <div className="w-full max-w-4xl space-y-4">
        <div className="grid grid-cols-4 gap-4">
          {row1Cards.map((card, index) => (
            <NavigationCard
              key={card.id}
              card={card}
              index={index}
              onClick={() => handleCardClick(card.path)}
            />
          ))}
        </div>

        <div className="grid grid-cols-3 gap-4 max-w-[75%] mx-auto">
          {row2Cards.map((card, index) => (
            <NavigationCard
              key={card.id}
              card={card}
              index={index + 4}
              onClick={() => handleCardClick(card.path)}
            />
          ))}
        </div>
      </div>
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
}

function NavigationCard({ card, index, onClick }: NavigationCardProps) {
  const Icon = card.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.3 }}
      onClick={onClick}
      data-testid={`nav-card-${card.id}`}
      className={`
        aspect-square rounded-2xl cursor-pointer
        flex flex-col items-center justify-center gap-3
        transition-all duration-200 hover:scale-105 hover:shadow-lg
        ${
          card.highlighted
            ? "bg-[#4fc9b5] shadow-md"
            : "bg-[#3aad99]/60 hover:bg-[#3aad99]/80"
        }
      `}
    >
      <div className="w-12 h-12 flex items-center justify-center">
        <Icon className="w-10 h-10 text-white stroke-[1.5]" />
      </div>
      <span className="text-white text-base font-medium">{card.label}</span>
    </motion.div>
  );
}

export { CardDashboard };
export default CardDashboard;

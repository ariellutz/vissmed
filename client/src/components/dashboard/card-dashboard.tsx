import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Calendar,
  Users,
  ClipboardList,
  MonitorCheck,
  Stethoscope,
  DollarSign,
  Lock,
  ShieldCheck,
  Settings,
  Share2,
  Copy,
  Check,
  ExternalLink,
} from "lucide-react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import bgDashboard from "@/assets/bg-dashboard-optimized.jpg";
import { WhatsappConfigModal } from "./whatsapp-config-modal";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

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
    icon: Stethoscope,
    path: "/dashboard/equipe",
    row: 2,
  },
  {
    id: "financeiro",
    label: "Financeiro",
    icon: DollarSign,
    path: "/dashboard/financeiro",
    row: 2,
  },
  {
    id: "convenios",
    label: "Convênios",
    icon: ShieldCheck,
    path: "/dashboard/convenios",
    row: 2,
  },
];

const rolePermissions: Record<string, string[]> = {
  doctor: ["prontuario", "pacientes"],
  recepcao: ["agenda", "pacientes", "equipe", "convenios"],
  gerente: ["agenda", "pacientes", "dashboard", "equipe", "financeiro", "convenios"],
  admin: ["agenda", "pacientes", "prontuario", "dashboard", "equipe", "financeiro", "convenios"],
  master: ["agenda", "pacientes", "prontuario", "dashboard", "equipe", "financeiro", "convenios"],
  user: ["agenda", "pacientes", "prontuario", "dashboard", "equipe", "financeiro", "convenios"],
};

function CardDashboard() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const [showWhatsappConfig, setShowWhatsappConfig] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const clinicId = user?.clinicId;

  const { data: clinicData } = useQuery<{ slug?: string }>({
    queryKey: ["clinic-settings-slug", clinicId],
    queryFn: async () => {
      const res = await fetch(`/api/public/clinic/${clinicId}`);
      if (!res.ok) return {};
      return res.json();
    },
    enabled: !!clinicId,
  });

  const clinicSlug = clinicData?.slug;
  const publicUrl = clinicSlug ? `${window.location.origin}/agendar/${clinicSlug}` : (clinicId ? `${window.location.origin}/agendar/${clinicId}` : '');

  const userRole = user?.role || "user";
  const allowedMenus = rolePermissions[userRole] || [];

  const handleCardClick = (cardId: string, path: string) => {
    if (!allowedMenus.includes(cardId)) {
      toast.error("Você não tem permissão para acessar este módulo");
      return;
    }
    setLocation(path);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      toast.success("Link copiado!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Erro ao copiar link");
    }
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
              onShareClick={card.id === 'agenda' && clinicId ? () => setShareModalOpen(true) : undefined}
            />
          ))}
        </div>

        <div className="grid grid-cols-4 gap-3 max-w-full mx-auto">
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
      <Dialog open={shareModalOpen} onOpenChange={setShareModalOpen}>
        <DialogContent className="sm:max-w-[450px] p-0 [&>button[class*='absolute']]:hidden" data-testid="modal-share-agenda">
          <DialogHeader className="px-6 pt-6 pb-4 border-b bg-[#4a9f91] rounded-t-lg">
            <DialogTitle className="text-white flex items-center gap-2">
              <Share2 className="w-5 h-5" />
              Compartilhar Agenda Online
            </DialogTitle>
          </DialogHeader>
          <div className="px-6 py-5 space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-700">Url Personalizada</label>
              <div className="flex gap-2">
                <Input
                  value={publicUrl}
                  readOnly
                  className="flex-1 bg-slate-50 text-sm"
                  data-testid="input-public-url"
                />
                <Button
                  onClick={handleCopyLink}
                  variant="outline"
                  className="rounded-full shrink-0 px-4"
                  data-testid="button-copy-link"
                >
                  {copied ? (
                    <><Check className="w-4 h-4 mr-1 text-green-600" /> Copiado</>
                  ) : (
                    <><Copy className="w-4 h-4 mr-1" /> Copiar</>
                  )}
                </Button>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => window.open(publicUrl, '_blank')}
                variant="outline"
                className="flex-1 rounded-full"
                data-testid="button-open-link"
              >
                <ExternalLink className="w-4 h-4 mr-1" />
                Abrir Página
              </Button>
              <Button
                onClick={() => setShareModalOpen(false)}
                className="flex-1 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
                data-testid="button-close-share"
              >
                Fechar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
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
  onShareClick?: () => void;
}

function NavigationCard({ card, index, onClick, isLocked = false, onShareClick }: NavigationCardProps) {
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
      {onShareClick && !isLocked && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onShareClick();
          }}
          data-testid="button-share-agenda"
          className="absolute top-2 right-2 p-1 rounded-full hover:bg-white/20 transition-colors pl-[10px] pr-[10px] pt-[10px] pb-[10px]"
          title="Compartilhar link de agendamento"
        >
          <Share2 className="w-4 h-4 text-white/70 hover:text-white" />
        </button>
      )}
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

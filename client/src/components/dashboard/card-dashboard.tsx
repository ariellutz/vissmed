import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Calendar,
  Users,
  ClipboardList,
  BarChart3,
  Stethoscope,
  DollarSign,
  Lock,
  ShieldCheck,
  Settings,
  Share2,
  Copy,
  Check,
  ExternalLink,
  Monitor,
  Loader2,
} from "lucide-react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import bgDashboard from "@/assets/bg-dashboard-optimized.jpg";
import { WhatsappConfigModal } from "./whatsapp-config-modal";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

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
    icon: BarChart3,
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
  recepcao: ["agenda", "pacientes", "equipe"],
  gerente: ["agenda", "pacientes", "dashboard", "equipe", "financeiro", "convenios"],
  admin: ["agenda", "pacientes", "prontuario", "dashboard", "equipe", "financeiro", "convenios"],
  master: ["agenda", "pacientes", "prontuario", "dashboard", "equipe", "financeiro", "convenios"],
  user: ["agenda", "pacientes", "prontuario", "dashboard", "equipe", "financeiro"],
};

function CardDashboard() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const [showWhatsappConfig, setShowWhatsappConfig] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showTvPanelConfig, setShowTvPanelConfig] = useState(false);
  const [tvCopied, setTvCopied] = useState(false);
  const queryClient = useQueryClient();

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

  const { data: tvPanelConfig } = useQuery({
    queryKey: ["/api/tv-panel-config"],
    queryFn: async () => {
      const res = await fetch("/api/tv-panel-config");
      if (!res.ok) return null;
      return res.json();
    },
  });

  const [tvForm, setTvForm] = useState({
    headerMessage: 'Bem-vindo',
    footerMessage: '',
    tickerMessage: '',
    primaryColor: '#4a9f91',
    backgroundColor: '#0f172a',
    textColor: '#ffffff',
    showDoctorName: true,
    showSpecialty: true,
    showTime: true,
    maxItems: 8,
    refreshInterval: 15,
    isActive: true,
  });

  React.useEffect(() => {
    if (tvPanelConfig) {
      setTvForm({
        headerMessage: tvPanelConfig.headerMessage || 'Bem-vindo',
        footerMessage: tvPanelConfig.footerMessage || '',
        tickerMessage: tvPanelConfig.tickerMessage || '',
        primaryColor: tvPanelConfig.primaryColor || '#4a9f91',
        backgroundColor: tvPanelConfig.backgroundColor || '#0f172a',
        textColor: tvPanelConfig.textColor || '#ffffff',
        showDoctorName: tvPanelConfig.showDoctorName ?? true,
        showSpecialty: tvPanelConfig.showSpecialty ?? true,
        showTime: tvPanelConfig.showTime ?? true,
        maxItems: tvPanelConfig.maxItems || 8,
        refreshInterval: tvPanelConfig.refreshInterval || 15,
        isActive: tvPanelConfig.isActive ?? true,
      });
    }
  }, [tvPanelConfig]);

  const saveTvConfig = useMutation({
    mutationFn: async (config: typeof tvForm) => {
      const res = await fetch("/api/tv-panel-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      if (!res.ok) throw new Error("Failed to save");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tv-panel-config"] });
      toast.success("Configurações salvas com sucesso!");
      setShowTvPanelConfig(false);
    },
    onError: () => {
      toast.error("Erro ao salvar configurações");
    },
  });

  const tvPanelUrl = clinicId ? `${window.location.origin}/painel/${clinicId}` : '';
  const handleCopyTvLink = async () => {
    try {
      await navigator.clipboard.writeText(tvPanelUrl);
      setTvCopied(true);
      toast.success("Link copiado!");
      setTimeout(() => setTvCopied(false), 2000);
    } catch {
      toast.error("Erro ao copiar link");
    }
  };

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
      className="fixed inset-0 top-20 flex items-center justify-center px-4 md:px-8 overflow-hidden md:pb-16 pb-8 pt-2 md:pt-0"
      style={{ 
        backgroundImage: `linear-gradient(rgba(0, 76, 72, 0.6), rgba(0, 76, 72, 0.6)), url(${bgDashboard})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        backgroundColor: '#004c48'
      }}
    >
      <div className="w-full hidden md:flex flex-col items-center justify-center gap-3" style={{ maxHeight: 'calc(100vh - 5rem - 4rem)', height: '100%', maxWidth: 'min(48rem, calc((100vh - 5rem - 4rem - 5rem) * 1.4))' }}>
        <div className="flex items-center justify-center gap-2 shrink-0">
          <span className="w-2 h-2 rounded-full bg-white/40" />
          <span className="w-2 h-2 rounded-full bg-white/40" />
          <span className="w-2 h-2 rounded-full bg-white/40" />
        </div>
        
        <div className="grid grid-cols-3 gap-3 w-full shrink-0">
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
        <div className="grid grid-cols-4 gap-3 max-w-full mx-auto w-full shrink-0">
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
        <div className="flex items-center justify-center gap-2 shrink-0">
          <span className="w-2 h-2 rounded-full bg-white/40" />
          <span className="w-2 h-2 rounded-full bg-white/40" />
          <span className="w-2 h-2 rounded-full bg-white/40" />
        </div>
      </div>

      <div className="md:hidden w-full h-full flex flex-col gap-[1.5vh]" style={{ maxHeight: 'calc(100vh - 5rem - 2.5rem)' }}>
          {(() => {
            const allCards = [...row1Cards, ...row2Cards];
            const circularCardIds = ['dashboard', 'equipe', 'financeiro'];
            const renderCard = (card: typeof allCards[0], idx: number, customOnClick?: () => void) => {
              const Icon = card.icon;
              const locked = !customOnClick && !allowedMenus.includes(card.id);
              const isCircular = circularCardIds.includes(card.id);
              if (isCircular) {
                return (
                  <motion.div
                    key={card.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.04, duration: 0.25 }}
                    onClick={() => customOnClick ? customOnClick() : handleCardClick(card.id, card.path)}
                    data-testid={`nav-card-${card.id}`}
                    className="cursor-pointer flex items-center justify-center relative active:scale-[0.98] bg-[#004c48] transition-transform rounded-full w-auto aspect-square mx-auto"
                    style={{ height: '75%', maxHeight: '100%' }}
                  >
                    {locked && (
                      <div className="absolute top-1 right-1">
                        <Lock className="w-3 h-3 text-white/40" />
                      </div>
                    )}
                    <Icon className={`w-7 h-7 stroke-[1.5] ${locked ? 'text-white/40' : 'text-white'}`} />
                  </motion.div>
                );
              }
              return (
                <motion.div
                  key={card.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.04, duration: 0.25 }}
                  onClick={() => customOnClick ? customOnClick() : handleCardClick(card.id, card.path)}
                  data-testid={`nav-card-${card.id}`}
                  className="rounded-xl cursor-pointer flex flex-col items-center justify-center gap-1 relative active:scale-[0.98] bg-[#004c48] transition-transform h-full"
                >
                  {card.id === 'agenda' && !locked && clinicId && (
                    <button
                      onClick={(e) => { e.stopPropagation(); setShareModalOpen(true); }}
                      data-testid="button-share-agenda-mobile"
                      className="absolute top-2 right-2 p-1.5 rounded-full"
                    >
                      <Share2 className="w-4 h-4 text-white/60" />
                    </button>
                  )}
                  {locked && (
                    <div className="absolute top-2 right-2">
                      <Lock className="w-4 h-4 text-white/40" />
                    </div>
                  )}
                  <Icon className={`w-7 h-7 stroke-[1.5] ${locked ? 'text-white/40' : 'text-white'}`} />
                  <span className="text-[8px] font-semibold tracking-wide uppercase text-white/20" style={{ textShadow: '0 1px 1px rgba(255,255,255,0.08)' }}>{card.label}</span>
                </motion.div>
              );
            };
            const showTv = userRole === 'admin' || userRole === 'master';
            const showSettings = userRole === 'admin';
            const extraCards: { id: string; label: string; icon: React.ElementType; onClick: () => void }[] = [];
            if (showTv) extraCards.push({ id: 'painel-tv', label: 'Painel TV', icon: Monitor, onClick: () => setShowTvPanelConfig(true) });
            if (showSettings) extraCards.push({ id: 'configuracoes', label: 'Configurações', icon: Settings, onClick: () => setShowWhatsappConfig(true) });
            return (
              <>
                <div className="flex-[1.2] min-h-0">{renderCard(allCards[0], 0)}</div>
                <div className="flex-[1.2] min-h-0 grid grid-cols-2 gap-[1.5vh]">
                  {renderCard(allCards[1], 1)}
                  {renderCard(allCards[2], 2)}
                </div>
                <div className="flex-1 min-h-0 grid grid-cols-3 gap-[1.5vh] items-center">
                  {renderCard(allCards[3], 3)}
                  {renderCard(allCards[4], 4)}
                  {renderCard(allCards[5], 5)}
                </div>
                {extraCards.length === 2 ? (
                  <div className="flex-1 min-h-0 grid grid-cols-3 gap-[1.5vh] items-center">
                    {renderCard(allCards[6], 6)}
                    {extraCards.map((ec, i) => renderCard(
                      { id: ec.id, label: ec.label, icon: ec.icon, path: '', row: 2 } as typeof allCards[0],
                      7 + i, ec.onClick
                    ))}
                  </div>
                ) : extraCards.length === 1 ? (
                  <div className="flex-[1.2] min-h-0 grid grid-cols-2 gap-[1.5vh]">
                    {renderCard(allCards[6], 6)}
                    {extraCards.map((ec, i) => renderCard(
                      { id: ec.id, label: ec.label, icon: ec.icon, path: '', row: 2 } as typeof allCards[0],
                      7 + i, ec.onClick
                    ))}
                  </div>
                ) : (
                  <div className="flex-[1.2] min-h-0">{renderCard(allCards[6], 6)}</div>
                )}
              </>
            );
          })()}
        </div>
      {(userRole === 'admin' || userRole === 'master') && (
        <button
          onClick={() => setShowTvPanelConfig(true)}
          data-testid="button-tv-panel"
          className="hidden md:flex fixed bottom-16 left-6 z-50 w-12 h-12 rounded-full bg-transparent border-2 border-white text-white items-center justify-center transition-all duration-200 hover:scale-110 hover:bg-white/10"
          title="Painel de Atendimento"
        >
          <Monitor className="w-6 h-6" />
        </button>
      )}
      {userRole === 'admin' && (
        <button
          onClick={() => setShowWhatsappConfig(true)}
          data-testid="button-settings"
          className="hidden md:flex fixed bottom-16 right-6 z-50 w-12 h-12 rounded-full bg-transparent border-2 border-white text-white items-center justify-center transition-all duration-200 hover:scale-110 hover:bg-white/10"
          title="Configurações"
        >
          <Settings className="w-6 h-6" />
        </button>
      )}
      <footer className="fixed bottom-0 left-0 right-0 py-4 px-6 text-white/70 text-sm border-t border-[#019da9] hidden md:block">
        <div className="flex items-center justify-between max-w-7xl mx-auto">
          <span>Vissmed - Sistema de Gestão de Clínicas e Consultórios Médicos</span>
          <span>Versão 1.0</span>
        </div>
      </footer>
      <footer className="fixed bottom-0 left-0 right-0 py-2 px-4 text-white/50 text-[10px] md:hidden text-center">
        Vissmed v1.0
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
      <Dialog open={showTvPanelConfig} onOpenChange={setShowTvPanelConfig}>
        <DialogContent className="sm:max-w-[500px] max-h-[85vh] flex flex-col p-0 [&>button[class*='absolute']]:hidden" data-testid="modal-tv-panel-config">
          <DialogHeader className="px-6 pt-6 pb-4 border-b bg-[#4a9f91] rounded-t-lg shrink-0">
            <DialogTitle className="text-white flex items-center gap-2">
              <Monitor className="w-5 h-5" />
              Painel de Atendimento
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4 space-y-5">
            <Button
              onClick={handleCopyTvLink}
              variant="outline"
              className="w-full rounded-full"
              data-testid="button-copy-tv-link"
            >
              {tvCopied ? (
                <><Check className="w-4 h-4 mr-1 text-green-600" /> Copiado</>
              ) : (
                <><Copy className="w-4 h-4 mr-1" /> Copiar Link do Painel</>
              )}
            </Button>

            <div className="space-y-2">
              <Label className="text-sm font-medium">Mensagem de Boas-vindas</Label>
              <Input
                value={tvForm.headerMessage}
                onChange={(e) => setTvForm(prev => ({ ...prev, headerMessage: e.target.value }))}
                placeholder="Ex: Bem-vindo à Clínica Saúde"
                data-testid="input-header-message"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium">Informações Importantes</Label>
              <Input
                value={tvForm.tickerMessage}
                onChange={(e) => setTvForm(prev => ({ ...prev, tickerMessage: e.target.value }))}
                placeholder="Ex: Não esqueça de trazer seus documentos. Consultas com atraso serão reagendadas."
                data-testid="input-ticker-message"
              />
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium">Mensagem do Rodapé</Label>
              <Input
                value={tvForm.footerMessage}
                onChange={(e) => setTvForm(prev => ({ ...prev, footerMessage: e.target.value }))}
                placeholder="Ex: Wi-Fi: clinica123 | Senha: 12345"
                data-testid="input-footer-message"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label className="text-xs">Cor Principal</Label>
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-full border border-[#4a9f91] overflow-hidden relative cursor-pointer">
                    <input
                      type="color"
                      value={tvForm.primaryColor}
                      onChange={(e) => setTvForm(prev => ({ ...prev, primaryColor: e.target.value }))}
                      className="absolute inset-[-8px] w-[calc(100%+16px)] h-[calc(100%+16px)] cursor-pointer appearance-none bg-transparent p-0 border-0"
                      style={{ outline: 'none' }}
                      data-testid="input-primary-color"
                    />
                  </div>
                  <span className="text-xs text-slate-500">{tvForm.primaryColor}</span>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Cor do Fundo</Label>
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-full border border-[#4a9f91] overflow-hidden relative cursor-pointer">
                    <input
                      type="color"
                      value={tvForm.backgroundColor}
                      onChange={(e) => setTvForm(prev => ({ ...prev, backgroundColor: e.target.value }))}
                      className="absolute inset-[-8px] w-[calc(100%+16px)] h-[calc(100%+16px)] cursor-pointer appearance-none bg-transparent p-0 border-0"
                      style={{ outline: 'none' }}
                      data-testid="input-bg-color"
                    />
                  </div>
                  <span className="text-xs text-slate-500">{tvForm.backgroundColor}</span>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Cor do Texto</Label>
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-full border border-[#4a9f91] overflow-hidden relative cursor-pointer">
                    <input
                      type="color"
                      value={tvForm.textColor}
                      onChange={(e) => setTvForm(prev => ({ ...prev, textColor: e.target.value }))}
                      className="absolute inset-[-8px] w-[calc(100%+16px)] h-[calc(100%+16px)] cursor-pointer appearance-none bg-transparent p-0 border-0"
                      style={{ outline: 'none' }}
                      data-testid="input-text-color"
                    />
                  </div>
                  <span className="text-xs text-slate-500">{tvForm.textColor}</span>
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t">
              <Label className="text-sm font-medium">Informações Exibidas</Label>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-700">Nome do Médico</span>
                  <input
                    type="checkbox"
                    checked={tvForm.showDoctorName}
                    onChange={(e) => setTvForm(prev => ({ ...prev, showDoctorName: e.target.checked }))}
                    className="w-4 h-4 accent-[#4a9f91]"
                    data-testid="toggle-show-doctor"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-700">Especialidade</span>
                  <input
                    type="checkbox"
                    checked={tvForm.showSpecialty}
                    onChange={(e) => setTvForm(prev => ({ ...prev, showSpecialty: e.target.checked }))}
                    className="w-4 h-4 accent-[#4a9f91]"
                    data-testid="toggle-show-specialty"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-700">Horário</span>
                  <input
                    type="checkbox"
                    checked={tvForm.showTime}
                    onChange={(e) => setTvForm(prev => ({ ...prev, showTime: e.target.checked }))}
                    className="w-4 h-4 accent-[#4a9f91]"
                    data-testid="toggle-show-time"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 border-t">
              <div className="space-y-2">
                <Label className="text-xs">Máximo de Itens</Label>
                <Input
                  type="number"
                  min={1}
                  max={20}
                  value={tvForm.maxItems}
                  onChange={(e) => setTvForm(prev => ({ ...prev, maxItems: parseInt(e.target.value) || 8 }))}
                  data-testid="input-max-items"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Atualização (segundos)</Label>
                <Input
                  type="number"
                  min={5}
                  max={120}
                  value={tvForm.refreshInterval}
                  onChange={(e) => setTvForm(prev => ({ ...prev, refreshInterval: parseInt(e.target.value) || 15 }))}
                  data-testid="input-refresh-interval"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t">
              <div>
                <span className="text-sm font-medium text-slate-700">Painel Ativo</span>
                <p className="text-xs text-slate-500">Ative para exibir o painel no televisor</p>
              </div>
              <input
                type="checkbox"
                checked={tvForm.isActive}
                onChange={(e) => setTvForm(prev => ({ ...prev, isActive: e.target.checked }))}
                className="w-4 h-4 accent-[#4a9f91]"
                data-testid="toggle-panel-active"
              />
            </div>

            <Button
              onClick={() => window.open(tvPanelUrl, '_blank')}
              variant="outline"
              className="w-full rounded-full"
              data-testid="button-preview-tv"
            >
              <ExternalLink className="w-4 h-4 mr-2" />
              Visualizar Painel
            </Button>
          </div>
          <div className="shrink-0 px-6 py-4 border-t flex gap-3">
            <Button
              variant="outline"
              className="flex-1 rounded-full"
              onClick={() => setShowTvPanelConfig(false)}
              data-testid="button-cancel-tv-config"
            >
              Cancelar
            </Button>
            <Button
              className="flex-1 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
              onClick={() => saveTvConfig.mutate(tvForm)}
              disabled={saveTvConfig.isPending}
              data-testid="button-save-tv-config"
            >
              {saveTvConfig.isPending ? (
                <><Loader2 className="w-4 h-4 animate-spin mr-2" />Salvando...</>
              ) : "Salvar"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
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
  isMobile?: boolean;
}

function NavigationCard({ card, index, onClick, isLocked = false, onShareClick, isMobile = false }: NavigationCardProps) {
  const Icon = card.icon;

  if (isMobile) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: index * 0.04, duration: 0.3 }}
        onClick={onClick}
        data-testid={`nav-card-${card.id}`}
        className="rounded-xl cursor-pointer flex items-center gap-3 px-4 py-4 transition-all duration-200 relative active:scale-95 bg-[#004c48] active:bg-[#5cc4b3]"
      >
        {onShareClick && !isLocked && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onShareClick();
            }}
            data-testid="button-share-agenda-mobile"
            className="absolute top-2 right-2 p-1.5 rounded-full hover:bg-white/20 transition-colors"
            title="Compartilhar link de agendamento"
          >
            <Share2 className="w-3.5 h-3.5 text-white/70" />
          </button>
        )}
        {isLocked && (
          <div className="absolute top-2 right-2">
            <Lock className="w-3.5 h-3.5 text-white/70" />
          </div>
        )}
        <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
          <Icon className={`w-5 h-5 stroke-[1.5] ${isLocked ? "text-white/50" : "text-white"}`} />
        </div>
        <span className={`text-sm font-medium ${isLocked ? "text-white/50" : "text-white"}`}>{card.label}</span>
      </motion.div>
    );
  }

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
      <span className={`text-[10px] font-semibold tracking-wide uppercase ${isLocked ? "text-white/20" : "text-white/20"}`} style={{ textShadow: '0 1px 1px rgba(255,255,255,0.08)' }}>{card.label}</span>
    </motion.div>
  );
}

export { CardDashboard };
export default CardDashboard;

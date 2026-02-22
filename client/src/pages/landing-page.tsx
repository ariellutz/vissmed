import { useRef, useState, useEffect, useCallback } from "react";
import { Link } from "wouter";
import { motion, useInView } from "framer-motion";
import logoWhite from "@/assets/vissmed-logo-white.png";
import logoPocket from "@/assets/vissmed-pocket-logo.png";
import heroBg from "@/assets/images/hero-bg-gen6.png";
import ctaVideo from "@assets/0_Brain_Medical_1920x1080_1771771353082.mp4";
import phoneScreen1 from "@assets/001x_1771770249548.png";
import phoneScreen2 from "@assets/002x_1771770249547.png";
import phoneScreen3 from "@assets/003x_1771770249546.png";
import phoneScreen4 from "@assets/004x_1771770249544.png";
import {
  Calendar,
  Bell,
  CheckCircle,
  AlertCircle,
  Clock,
  FileText,
  Brain,
  Video,
  MessageSquare,
  Users,
  Monitor,
  Globe,
  BarChart3,
  UserCog,
  Code,
  Building2,
  Zap,
  Wifi,
  Smartphone,
  CircleDot,
  LayoutGrid,
  SlidersHorizontal,
  CalendarDays,
  ClipboardList,
  Mic,
  Search,
  TrendingUp,
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  Play,
  X,
  Check,
  Menu,
} from "lucide-react";

const TEAL = "#4a9f91";
const TEAL_HOVER = "#5cc4b3";
const DARK = "#3a3a3a";
const MID_GRAY = "#666";
const LIGHT_BG = "#f0f0f0";
const LIGHTER_BG = "#f7f7f7";

function AnimatedSection({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 25 }}
      animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 25 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

const features = [
  {
    icon: Clock, title: "Agenda Inteligente",
    desc: "Agenda contínua 24h com verificação automática de conflitos, múltiplos tipos de atendimento e sistema completo de status em tempo real.",
    details: [
      "Linha do tempo contínua de 24 horas com visualização completa",
      "Verificação automática de conflitos de horário",
      "Múltiplos tipos de atendimento: presencial, telemedicina, retorno",
      "Sistema de status em tempo real: agendado, check-in, em atendimento, finalizado",
      "Integração direta com WhatsApp para confirmações",
      "Filtro por profissional, especialidade e tipo de atendimento",
      "Drag and drop para reagendamento rápido",
    ],
  },
  {
    icon: FileText, title: "Prontuário Eletrônico",
    desc: "Prontuário médico com histórico completo. Template especializado para Psicologia com demanda, avaliação, plano terapêutico e evolução.",
    details: [
      "Histórico completo de atendimentos do paciente",
      "Template especializado para Psicologia: demanda, avaliação, plano terapêutico",
      "Evolução por sessão com registro detalhado",
      "Campos personalizáveis por especialidade",
      "Anexo de arquivos e documentos",
      "Impressão de receitas e atestados",
      "Busca rápida no histórico do paciente",
    ],
  },
  {
    icon: Brain, title: "Inteligência Artificial",
    desc: "Transcrição automática de consultas. IA extrai resumo, queixa principal, sintomas, diagnóstico e tratamento automaticamente.",
    details: [
      "Gravação de consultas com transcrição instantânea",
      "IA extrai automaticamente: resumo, queixa principal, sintomas",
      "Sugestão automática de diagnóstico e plano de tratamento",
      "Aplique sugestões da IA direto no prontuário com um clique",
      "Acompanhamento visual de evolução psicológica",
      "Gráficos de progresso do paciente ao longo das sessões",
      "Análise de padrões e tendências no tratamento",
    ],
  },
  {
    icon: Video, title: "Telemedicina",
    desc: "Videochamadas integradas com pagamento online via PIX e cartão. Fluxo completo do agendamento ao prontuário na plataforma.",
    details: [
      "Videochamadas integradas direto na plataforma",
      "Pagamento online via PIX e cartão de crédito/débito",
      "Checkout seguro via Stripe com múltiplas opções",
      "Fluxo completo: agendamento → pagamento → consulta → prontuário",
      "Sala de espera virtual para o paciente",
      "Compartilhamento de tela durante a consulta",
      "Confirmação automática após pagamento aprovado",
    ],
  },
  {
    icon: MessageSquare, title: "WhatsApp Automatizado",
    desc: "Lembretes automáticos configuráveis, confirmação e cancelamento direto no WhatsApp. Tudo sem intervenção manual da equipe.",
    details: [
      "Lembretes automáticos configuráveis: 48h, 24h, 2h antes",
      "Confirmação de consulta pelo paciente via link no WhatsApp",
      "Cancelamento direto com formulário de motivo",
      "Fila de espera inteligente com notificação de vagas",
      "Notificação automática de novo agendamento",
      "Templates personalizáveis por tipo de mensagem",
      "Histórico completo de mensagens enviadas",
    ],
  },
  {
    icon: Users, title: "Gestão de Pacientes",
    desc: "Cadastro completo com dados pessoais, médicos e convênio. Histórico de consultas, frequência, tags e categorização.",
    details: [
      "Cadastro completo: dados pessoais, contato, endereço",
      "Dados médicos e informações de convênio",
      "Histórico completo de consultas e atendimentos",
      "Sistema de tags e categorização de pacientes",
      "Controle de frequência e faltas",
      "Busca rápida por nome, CPF ou telefone",
      "Exportação de dados e relatórios",
    ],
  },
  {
    icon: Monitor, title: "Painel TV",
    desc: "Display em tempo real da fila de atendimento na recepção. Chamada de pacientes pelo painel com personalização completa.",
    details: [
      "Display em tempo real na TV da recepção",
      "Fila de atendimento com status: aguardando e em atendimento",
      "Chamada de pacientes com destaque visual",
      "Personalização completa: cores, mensagens, logo",
      "Privacidade: nomes parcialmente ocultos automaticamente",
      "Auto-atualização configurável (intervalo de refresh)",
      "URL pública para qualquer TV com navegador",
    ],
  },
  {
    icon: Globe, title: "Agendamento Online",
    desc: "Página pública para pacientes agendarem sozinhos. Link compartilhável com fluxo guiado completo.",
    details: [
      "Página pública sem necessidade de login",
      "Fluxo guiado: tipo de atendimento → especialidade → profissional",
      "Seleção de data e horário com disponibilidade em tempo real",
      "Cadastro automático de novos pacientes",
      "Link compartilhável por WhatsApp, e-mail ou redes sociais",
      "Integração com agenda do profissional",
      "Confirmação instantânea do agendamento",
    ],
  },
  {
    icon: BarChart3, title: "Dashboard",
    desc: "Painel com indicadores em tempo real, estatísticas de atendimento, tracking de confirmação e relatórios financeiros.",
    details: [
      "Indicadores em tempo real de atendimentos do dia",
      "Estatísticas de agendamentos, confirmações e faltas",
      "Tracking de canal de confirmação (WhatsApp, manual, online)",
      "Relatórios financeiros com receita por período",
      "Gráficos de ocupação por profissional",
      "Comparativo mensal de desempenho",
      "Exportação de relatórios em diferentes formatos",
    ],
  },
  {
    icon: UserCog, title: "Gestão de Equipe",
    desc: "Cadastro de profissionais com especialidades e horários. Controle de acesso por perfil com login independente para médicos.",
    details: [
      "Cadastro de profissionais com múltiplas especialidades",
      "Configuração de horários de trabalho por dia da semana",
      "Login independente para médicos com acesso restrito",
      "Perfis de acesso: master, admin, usuário, médico",
      "Foto e informações profissionais",
      "Configuração de duração padrão de consulta",
      "Gestão de tipos de atendimento por profissional",
    ],
  },
  {
    icon: Code, title: "API REST",
    desc: "Acesso externo completo ao sistema via API. Integre o Vissmed com qualquer outro sistema da sua clínica.",
    details: [
      "API REST completa com documentação",
      "Endpoints para todos os módulos do sistema",
      "Autenticação segura via token",
      "Integração com sistemas externos de ERP e faturamento",
      "Webhooks para eventos do sistema",
      "Suporte a operações CRUD completas",
      "Rate limiting e controle de acesso",
    ],
  },
  {
    icon: Building2, title: "Multi-clínica",
    desc: "Suporte a múltiplas unidades com gestão centralizada. Controle todas as suas clínicas em um só painel.",
    details: [
      "Gestão centralizada de múltiplas unidades",
      "Dashboard consolidado de todas as clínicas",
      "Configurações independentes por unidade",
      "Profissionais podem atuar em múltiplas unidades",
      "Relatórios comparativos entre clínicas",
      "Repasses financeiros por unidade",
      "Controle de créditos de mensagem por clínica",
    ],
  },
];

const highlights = [
  { icon: Zap, title: "100% Automatizado", desc: "Processos totalmente automáticos sem intervenção manual da equipe." },
  { icon: Wifi, title: "Telemedicina Integrada", desc: "Videochamadas direto no sistema com pagamento online integrado." },
  { icon: MessageSquare, title: "WhatsApp Automático", desc: "Lembretes, confirmações e notificações enviadas automaticamente." },
  { icon: Brain, title: "Prontuário com IA", desc: "Transcrição e análise inteligente de consultas por inteligência artificial." },
];

const whatsappSteps = [
  { icon: Calendar, title: "Agendamento criado", sub: "Consulta registrada no sistema" },
  { icon: Bell, title: "Lembretes automáticos", sub: "48h, 24h, 2h antes" },
  { icon: CheckCircle, title: "Confirmação pelo paciente", sub: "Link direto no WhatsApp" },
  { icon: AlertCircle, title: "Não compareceu?", sub: "Notificação automática" },
];

const mobileFeatures = [
  { icon: CircleDot, text: "Menu circular intuitivo" },
  { icon: LayoutGrid, text: "Cards de status com ações rápidas" },
  { icon: SlidersHorizontal, text: "Estatísticas e filtros adaptados" },
  { icon: CalendarDays, text: "Agenda completa na palma da mão" },
  { icon: ClipboardList, text: "Prontuário eletrônico mobile" },
];

const aiCards = [
  { icon: Mic, title: "Transcrição Automática", desc: "Grave consultas e receba transcrição instantânea" },
  { icon: Search, title: "Análise Inteligente", desc: "IA extrai resumo, diagnóstico, sintomas e tratamento" },
  { icon: TrendingUp, title: "Evolução Psicológica", desc: "Gráficos visuais de acompanhamento do paciente" },
];

const slides = [
  {
    icon: Zap,
    title: "Plataforma Vissmed",
    desc: "Plataforma completa de gest\u00e3o para cl\u00ednicas e consult\u00f3rios m\u00e9dicos. Agenda inteligente com linha do tempo 24h, prontu\u00e1rio eletr\u00f4nico com templates especializados, telemedicina com pagamento integrado, WhatsApp 100% automatizado e intelig\u00eancia artificial para transcri\u00e7\u00e3o e an\u00e1lise de consultas. Tudo em um s\u00f3 sistema.",
  },
  {
    icon: Clock,
    title: "Agenda Inteligente 24h",
    desc: "Linha do tempo cont\u00ednua com visualiza\u00e7\u00e3o completa do dia. Verifica\u00e7\u00e3o autom\u00e1tica de conflitos, m\u00faltiplos tipos de atendimento, sistema de status em tempo real e integra\u00e7\u00e3o direta com WhatsApp e prontu\u00e1rio.",
  },
  {
    icon: MessageSquare,
    title: "WhatsApp 100% Automatizado",
    desc: "Lembretes configuráveis enviados automaticamente antes da consulta. Confirma\u00e7\u00e3o e cancelamento pelo pr\u00f3prio paciente via link no WhatsApp. Fila de espera inteligente com notifica\u00e7\u00e3o de vagas. Zero interven\u00e7\u00e3o manual.",
  },
  {
    icon: Brain,
    title: "Intelig\u00eancia Artificial M\u00e9dica",
    desc: "Grave consultas e receba transcri\u00e7\u00e3o instant\u00e2nea. A IA analisa e extrai automaticamente resumo, queixa principal, sintomas, diagn\u00f3stico e plano de tratamento. Aplique as sugest\u00f5es direto no prontu\u00e1rio.",
  },
];

export default function LandingPage() {
  const featuresRef = useRef<HTMLDivElement>(null);
  const scrollToFeatures = () => featuresRef.current?.scrollIntoView({ behavior: "smooth" });
  const [slideIndex, setSlideIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [selectedFeature, setSelectedFeature] = useState<number | null>(null);
  const [phoneScreenIndex, setPhoneScreenIndex] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const phoneScreens = [phoneScreen1, phoneScreen2, phoneScreen3, phoneScreen4];
  const prevSlide = useCallback(() => { setAutoPlay(false); setSlideIndex((p) => (p - 1 + slides.length) % slides.length); }, []);
  const nextSlide = useCallback(() => { setAutoPlay(false); setSlideIndex((p) => (p + 1) % slides.length); }, []);

  useEffect(() => {
    if (!autoPlay) return;
    const timer = setInterval(() => {
      setSlideIndex((p) => (p + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [autoPlay]);

  useEffect(() => {
    const timer = setInterval(() => {
      setPhoneScreenIndex((p) => (p + 1) % 4);
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="min-h-screen bg-white" style={{ fontFamily: "'Inter', sans-serif" }}>
      {/* ══════════════════ TOP NAV BAR ══════════════════ */}
      <nav className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-4 md:px-10 h-14" style={{ backgroundColor: DARK }}>
        <div className="flex items-center gap-8">
          <img src={logoPocket} alt="Vissmed" className="h-9 w-auto object-contain" style={{ filter: "brightness(0) invert(1)" }} data-testid="img-logo" />
          <div className="hidden md:flex items-center">
            {["Funcionalidades", "WhatsApp", "Mobile", "IA"].map((item, i) => (
              <span key={i} className="flex items-center">
                {i > 0 && <span className="text-white/30 text-xs">|</span>}
                <button
                  onClick={() => {
                    const id = ["funcionalidades", "whatsapp", "mobile", "ia"][i];
                    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="px-4 py-1.5 text-xs font-medium transition-colors"
                  style={i === 0 ? { color: TEAL } : { color: "rgba(255,255,255,0.7)" }}
                  onMouseEnter={(e) => { if (i !== 0) e.currentTarget.style.color = "#fff"; }}
                  onMouseLeave={(e) => { if (i !== 0) e.currentTarget.style.color = "rgba(255,255,255,0.7)"; }}
                >
                  {item}
                </button>
              </span>
            ))}
          </div>
        </div>
        <div className="hidden md:flex items-center gap-2">
          <button
            onClick={() => document.getElementById("cta")?.scrollIntoView({ behavior: "smooth" })}
            className="w-[110px] text-center py-2.5 text-xs font-semibold text-white rounded-full cursor-pointer"
            style={{ backgroundColor: TEAL }}
            data-testid="button-contact"
          >
            Fale Conosco
          </button>
          <Link href="/auth">
            <span className="inline-block w-[110px] text-center py-2.5 text-xs font-semibold text-white/80 rounded-full border border-white/20 hover:bg-white/10 transition-colors cursor-pointer" data-testid="button-login">
              Login
            </span>
          </Link>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="md:hidden flex items-center justify-center w-10 h-10 text-white cursor-pointer"
          data-testid="button-mobile-menu"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </nav>
      {mobileMenuOpen && (
        <div className="fixed top-14 left-0 right-0 z-50 md:hidden" style={{ backgroundColor: DARK }}>
          <div className="flex flex-col px-6 py-4 gap-1">
            {["Funcionalidades", "WhatsApp", "Mobile", "IA"].map((item, i) => (
              <button
                key={i}
                onClick={() => {
                  setMobileMenuOpen(false);
                  const id = ["funcionalidades", "whatsapp", "mobile", "ia"][i];
                  document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
                }}
                className="text-left px-3 py-2.5 text-sm font-medium text-white/70 hover:text-white transition-colors"
              >
                {item}
              </button>
            ))}
            <div className="border-t border-white/10 my-2" />
            <button
              onClick={() => { setMobileMenuOpen(false); document.getElementById("cta")?.scrollIntoView({ behavior: "smooth" }); }}
              className="w-full text-center py-2.5 text-sm font-semibold text-white rounded-full cursor-pointer"
              style={{ backgroundColor: TEAL }}
            >
              Fale Conosco
            </button>
            <Link href="/auth" onClick={() => setMobileMenuOpen(false)}>
              <span className="block w-full text-center py-2.5 text-sm font-semibold text-white/80 rounded-full border border-white/20 mt-2 cursor-pointer">
                Login
              </span>
            </Link>
          </div>
        </div>
      )}
      <div className="h-14" />
      {/* ══════════════════ HERO ══════════════════ */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${heroBg})` }} />
        <div className="absolute inset-0" style={{ background: "linear-gradient(135deg, rgba(0,41,38,0.82) 0%, rgba(0,76,72,0.72) 50%, rgba(74,159,145,0.55) 100%)" }} />

        <div className="relative z-10 max-w-6xl mx-auto px-6 md:px-10 py-20 md:py-32">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
            <div>
              <div className="space-y-3 mb-10">
                {[
                  { icon: Clock, text: "Agenda inteligente 24h" },
                  { icon: MessageSquare, text: "WhatsApp 100% automatizado" },
                  { icon: Brain, text: "Prontuário com IA" },
                ].map((item, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -25 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.4, delay: 0.3 + i * 0.12 }}
                    className="flex items-center gap-3 px-4 py-2.5 rounded-sm"
                    style={{ backgroundColor: "rgba(255,255,255,0.08)", borderLeft: `3px solid ${TEAL}` }}
                  >
                    <item.icon className="w-4 h-4 flex-shrink-0" style={{ color: TEAL_HOVER }} />
                    <span className="text-sm font-medium text-white/90">{item.text}</span>
                  </motion.div>
                ))}
              </div>

              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.7 }}
                className="flex flex-col sm:flex-row gap-3"
              >
                <button
                  onClick={() => document.getElementById("cta")?.scrollIntoView({ behavior: "smooth" })}
                  className="flex sm:inline-flex w-full sm:w-auto items-center justify-center gap-2 px-7 py-3 text-sm font-bold text-white rounded-sm transition-colors duration-300 cursor-pointer"
                  style={{ backgroundColor: TEAL }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = TEAL_HOVER)}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = TEAL)}
                  data-testid="button-start-now"
                >
                  Começar Agora
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={scrollToFeatures}
                  className="flex sm:inline-flex w-full sm:w-auto items-center justify-center gap-2 px-7 py-3 text-sm font-medium text-white/80 border border-white/20 rounded-sm hover:bg-white/10 transition-colors cursor-pointer"
                  data-testid="button-see-features"
                >
                  Funcionalidades
                </button>
              </motion.div>
            </div>

            <div className="text-left md:text-right">
            </div>
          </div>
        </div>

        {/* Bottom tabs bar */}
        <div className="relative z-10" style={{ backgroundColor: "rgba(0,0,0,0.4)", backdropFilter: "blur(8px)" }}>
          <div className="max-w-6xl mx-auto px-6 md:px-10 flex items-center overflow-x-auto scrollbar-hide">
            {["Início", "Funcionalidades", "WhatsApp", "Contato"].map((tab, i) => (
              <button
                key={i}
                onClick={() => {
                  if (i === 0) window.scrollTo({ top: 0, behavior: "smooth" });
                  else if (i === 1) scrollToFeatures();
                  else if (i === 2) document.getElementById("whatsapp")?.scrollIntoView({ behavior: "smooth" });
                  else if (i === 3) document.getElementById("cta")?.scrollIntoView({ behavior: "smooth" });
                }}
                className="px-3 md:px-6 py-3.5 text-[11px] md:text-xs font-medium transition-all duration-200 whitespace-nowrap flex-shrink-0"
                style={i === 1 ? { backgroundColor: TEAL, color: "#fff" } : { color: "rgba(255,255,255,0.55)" }}
                onMouseEnter={(e) => { if (i !== 1) e.currentTarget.style.color = "#fff"; }}
                onMouseLeave={(e) => { if (i !== 1) e.currentTarget.style.color = "rgba(255,255,255,0.55)"; }}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </section>
      {/* ══════════════════ YOUR PROJECT / SLIDER SECTION ══════════════════ */}
      <section className="py-14 md:py-20" style={{ backgroundColor: LIGHTER_BG }}>
        <div className="max-w-5xl mx-auto px-6 md:px-10">
          <AnimatedSection>
            <div className="flex items-start gap-6 md:gap-10">
              <button onClick={prevSlide} className="hidden md:flex w-10 h-10 rounded-full items-center justify-center flex-shrink-0 mt-4 border cursor-pointer hover:border-gray-400 transition-colors" style={{ borderColor: "#ccc", color: MID_GRAY }}>
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div className="flex-1">
                <div className="mb-4">
                  <h2 className="text-xl md:text-2xl font-bold" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", color: DARK }}>
                    {slides[slideIndex].title}
                  </h2>
                </div>
                <p className="text-sm leading-relaxed" style={{ color: MID_GRAY }}>
                  {slides[slideIndex].desc}
                </p>
                <div className="flex items-center gap-2 mt-6">
                  {slides.map((_, i) => (
                    <button key={i} onClick={() => setSlideIndex(i)} className="w-3 h-3 rounded-full cursor-pointer transition-colors" style={{ backgroundColor: i === slideIndex ? TEAL : "#ccc" }} />
                  ))}
                </div>
              </div>
              <button onClick={nextSlide} className="hidden md:flex w-10 h-10 rounded-full items-center justify-center flex-shrink-0 mt-4 border cursor-pointer hover:border-gray-400 transition-colors" style={{ borderColor: "#ccc", color: MID_GRAY }}>
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </AnimatedSection>
        </div>
      </section>
      {/* ══════════════════ FEATURES GRID ══════════════════ */}
      <section ref={featuresRef} id="funcionalidades" className="py-16 md:py-24" style={{ backgroundColor: LIGHTER_BG }}>
        <div className="max-w-6xl mx-auto px-6 md:px-10">
          <AnimatedSection className="text-center mb-12">
            <p className="text-xs font-bold uppercase tracking-[0.2em] mb-3" style={{ color: TEAL }}>Funcionalidades</p>
            <h2 className="text-2xl md:text-3xl font-bold" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", color: DARK }}>
              Tudo que sua clínica precisa
            </h2>
            <p className="mt-3 text-sm max-w-lg mx-auto" style={{ color: MID_GRAY }}>
              Ferramentas integradas para otimizar cada etapa do atendimento médico.
            </p>
          </AnimatedSection>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-5">
            {features.slice(0, 6).map((f, i) => (
              <AnimatedSection key={i}>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.35, delay: i * 0.06 }}
                  className="bg-white rounded-lg p-6 hover:shadow-lg transition-all duration-300 group h-full"
                  style={{ border: "1px solid #e8e8e8" }}
                  data-testid={`card-feature-${i}`}
                >
                  <div className="flex items-start gap-4 mb-3">
                    <div className="w-11 h-11 rounded-lg flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform duration-300" style={{ backgroundColor: `${TEAL}12` }}>
                      <f.icon className="w-5 h-5" style={{ color: TEAL }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-bold mb-1" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", color: DARK }}>{f.title}</h3>
                      <p className="text-[12px] leading-relaxed" style={{ color: MID_GRAY }}>{f.desc}</p>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button onClick={() => setSelectedFeature(i)} className="text-[11px] font-semibold px-4 py-1.5 rounded-full cursor-pointer text-white hover:opacity-90 transition-opacity" style={{ backgroundColor: TEAL }} data-testid={`button-saiba-mais-${i}`}>
                      Saiba Mais
                    </button>
                  </div>
                </motion.div>
              </AnimatedSection>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.slice(6).map((f, i) => (
              <AnimatedSection key={i}>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.35, delay: i * 0.06 }}
                  className="bg-white rounded-lg p-6 hover:shadow-lg transition-all duration-300 group h-full"
                  style={{ border: "1px solid #e8e8e8" }}
                  data-testid={`card-feature-${i + 6}`}
                >
                  <div className="flex items-start gap-4 mb-3">
                    <div className="w-11 h-11 rounded-lg flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform duration-300" style={{ backgroundColor: `${TEAL}12` }}>
                      <f.icon className="w-5 h-5" style={{ color: TEAL }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-bold mb-1" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", color: DARK }}>{f.title}</h3>
                      <p className="text-[12px] leading-relaxed" style={{ color: MID_GRAY }}>{f.desc}</p>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button onClick={() => setSelectedFeature(i + 6)} className="text-[11px] font-semibold px-4 py-1.5 rounded-full cursor-pointer text-white hover:opacity-90 transition-opacity" style={{ backgroundColor: TEAL }} data-testid={`button-saiba-mais-${i + 6}`}>
                      Saiba Mais
                    </button>
                  </div>
                </motion.div>
              </AnimatedSection>
            ))}
          </div>
        </div>
      </section>
      {/* ══════════════════ WHATSAPP SECTION ══════════════════ */}
      <section id="whatsapp" className="py-14 md:py-20 bg-white">
        <div className="max-w-5xl mx-auto px-6 md:px-10">
          <AnimatedSection className="text-center mb-12">
            <svg className="w-16 h-16 mb-5 mx-auto" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M24 4C12.954 4 4 12.954 4 24c0 3.535.922 6.855 2.535 9.738L4 44l10.533-2.463A19.92 19.92 0 0024 44c11.046 0 20-8.954 20-20S35.046 4 24 4z" fill="#25D366"/>
              <path d="M34.6 28.8c-.6-.3-3.5-1.7-4-1.9-.5-.2-.9-.3-1.3.3s-1.5 1.9-1.8 2.3c-.3.4-.7.4-1.3.1-.6-.3-2.5-.9-4.7-2.9-1.7-1.6-2.9-3.5-3.2-4.1-.3-.6 0-.9.3-1.2.2-.2.6-.6.8-.9.2-.3.3-.5.5-.9.2-.4.1-.7 0-1-.1-.3-1.3-3.1-1.8-4.2-.5-1.1-.9-1-1.3-1h-1.1c-.4 0-1 .1-1.5.7-.5.6-2 2-2 4.8s2.1 5.6 2.3 6c.3.4 4 6.1 9.7 8.6 1.4.6 2.4 1 3.2 1.2 1.4.4 2.6.4 3.6.2 1.1-.2 3.5-1.4 4-2.8.5-1.4.5-2.5.3-2.8-.1-.3-.5-.4-1.1-.7z" fill="#fff"/>
            </svg>
            <h2 className="text-2xl md:text-3xl font-bold" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", color: DARK }}>
              Automação Completa de Mensagens
            </h2>
            <p className="mt-3 text-sm" style={{ color: MID_GRAY }}>Sua equipe não precisa fazer nada. O Vissmed cuida de toda a comunicação.</p>
          </AnimatedSection>

          <AnimatedSection>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {whatsappSteps.map((step, i) => (
                <div key={i} className="relative" data-testid={`whatsapp-step-${i}`}>
                  <div className="bg-white border border-gray-200 rounded-sm p-5 text-center hover:shadow-md transition-shadow duration-300 h-full">
                    <div className="text-[10px] font-black tracking-[0.25em] mb-3" style={{ color: "#bbb" }}>PASSO {String(i + 1).padStart(2, "0")}</div>
                    <div className="w-12 h-12 rounded-full mx-auto mb-3 flex items-center justify-center border-2" style={{ borderColor: TEAL, backgroundColor: `${TEAL}0d` }}>
                      <step.icon className="w-5 h-5" style={{ color: TEAL }} />
                    </div>
                    <h4 className="text-sm font-bold mb-1" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", color: DARK }}>{step.title}</h4>
                    <p className="text-[12px]" style={{ color: "#999" }}>{step.sub}</p>
                  </div>
                  {i < 3 && (
                    <div className="hidden lg:flex absolute top-1/2 -right-2.5 -translate-y-1/2 z-10">
                      <ChevronRight className="w-4 h-4" style={{ color: "#ccc" }} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </AnimatedSection>

          <AnimatedSection className="text-center mt-8">
            <div className="inline-flex items-center gap-2 px-5 py-2 rounded-sm bg-white">
              <Bell className="w-4 h-4" style={{ color: TEAL }} />
              <span className="text-[12px]" style={{ color: MID_GRAY }}>Fila de espera inteligente com notificação automática de vagas disponíveis</span>
            </div>
          </AnimatedSection>
        </div>
      </section>
      {/* ══════════════════ STATS ROW ══════════════════ */}
      <section className="py-10 md:py-14" style={{ backgroundColor: DARK }}>
        <div className="max-w-6xl mx-auto px-6 md:px-10">
          <AnimatedSection>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {highlights.map((h, i) => (
                <div key={i} className="flex items-start gap-4" data-testid={`stat-item-${i}`}>
                  <div className="w-10 h-10 rounded-full flex-shrink-0 flex items-center justify-center" style={{ backgroundColor: TEAL }}>
                    <h.icon className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white mb-1" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{h.title}</h4>
                    <p className="text-[11px] text-white/50 leading-relaxed">{h.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </AnimatedSection>
        </div>
      </section>
      {/* ══════════════════ MOBILE SECTION ══════════════════ */}
      <section id="mobile" className="py-14 md:py-20 bg-white">
        <div className="max-w-6xl mx-auto px-6 md:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-14 items-center">
            <AnimatedSection>
              <p className="text-xs font-bold uppercase tracking-[0.2em] mb-4" style={{ color: TEAL }}>Mobile</p>
              <h2 className="text-2xl md:text-3xl font-bold mb-4 leading-tight" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", color: DARK }}>
                Gestão Completa no Seu Bolso
              </h2>
              <p className="text-sm mb-8 leading-relaxed" style={{ color: MID_GRAY }}>
                Interface otimizada para celular com todas as funcionalidades do desktop
              </p>
              <div className="space-y-1">
                {mobileFeatures.map((item, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -15 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.3, delay: i * 0.06 }}
                    className="flex items-center gap-3 py-2.5 px-3 border-b border-gray-100"
                    data-testid={`mobile-feature-${i}`}
                  >
                    <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${TEAL}0d`, border: `1px solid ${TEAL}25` }}>
                      <item.icon className="w-4 h-4" style={{ color: TEAL }} />
                    </div>
                    <span className="text-sm font-medium" style={{ color: DARK }}>{item.text}</span>
                  </motion.div>
                ))}
              </div>
            </AnimatedSection>

            <AnimatedSection className="flex justify-center">
              <div className="relative">
                <div
                  className="w-[240px] h-[500px] rounded-[2.5rem] border-[7px] overflow-hidden relative flex flex-col"
                  style={{ borderColor: DARK, backgroundColor: "#000" }}
                >
                  <div className="shrink-0 h-7 flex items-center justify-between px-5 pt-1" style={{ backgroundColor: "#1a1a1a" }}>
                    <span className="text-[8px] text-white/60 font-medium">9:41</span>
                    <div className="flex items-center gap-1">
                      <div className="w-3 h-1.5 rounded-sm border border-white/40 relative">
                        <div className="absolute inset-0.5 rounded-sm" style={{ backgroundColor: TEAL }} />
                      </div>
                    </div>
                  </div>
                  <div className="flex-1 relative overflow-hidden" style={{ backgroundColor: "#f5f5f5" }}>
                    {phoneScreens.map((screen, i) => (
                      <motion.img
                        key={i}
                        src={screen}
                        alt={`Vissmed tela ${i + 1}`}
                        className="absolute inset-0 w-full h-full object-cover object-top"
                        initial={false}
                        animate={{ opacity: phoneScreenIndex === i ? 1 : 0 }}
                        transition={{ duration: 0.6 }}
                      />
                    ))}
                  </div>
                  <div className="shrink-0 h-8 flex items-center justify-center" style={{ backgroundColor: "#1a1a1a" }}>
                    <div className="flex items-center gap-1.5">
                      {phoneScreens.map((_, i) => (
                        <div key={i} className="w-2 h-2 rounded-full transition-colors duration-300" style={{ backgroundColor: phoneScreenIndex === i ? TEAL : "rgba(255,255,255,0.3)" }} />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </AnimatedSection>
          </div>
        </div>
      </section>
      {/* ══════════════════ AI SECTION ══════════════════ */}
      <section id="ia" className="py-14 md:py-20" style={{ backgroundColor: LIGHTER_BG }}>
        <div className="max-w-5xl mx-auto px-6 md:px-10">
          <AnimatedSection className="text-center mb-12">
            <p className="text-xs font-bold uppercase tracking-[0.2em] mb-4" style={{ color: TEAL }}>Inteligência Artificial</p>
            <h2 className="text-2xl md:text-3xl font-bold" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", color: DARK }}>
              IA a Serviço da Saúde
            </h2>
            <p className="mt-3 text-sm" style={{ color: MID_GRAY }}>
              Tecnologia avançada para otimizar consultas e acompanhamento de pacientes.
            </p>
          </AnimatedSection>

          <AnimatedSection>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {aiCards.map((card, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.35, delay: i * 0.08 }}
                  className="bg-white border border-gray-200 rounded-sm p-6 text-center hover:shadow-md transition-shadow duration-300 group"
                  data-testid={`card-ai-${i}`}
                >
                  <div className="w-14 h-14 rounded-full mx-auto mb-4 flex items-center justify-center border-2 group-hover:scale-105 transition-transform duration-300" style={{ borderColor: TEAL, backgroundColor: `${TEAL}0d` }}>
                    <card.icon className="w-6 h-6" style={{ color: TEAL }} />
                  </div>
                  <h3 className="text-sm font-bold mb-2" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", color: DARK }}>{card.title}</h3>
                  <p className="text-[12px] leading-relaxed" style={{ color: MID_GRAY }}>{card.desc}</p>
                </motion.div>
              ))}
            </div>
          </AnimatedSection>
        </div>
      </section>
      {/* ══════════════════ CTA ══════════════════ */}
      <section id="cta" className="relative py-16 md:py-24 overflow-hidden">
        <video
          autoPlay
          loop
          muted
          playsInline
          className="absolute inset-0 w-full h-full object-cover"
          src={ctaVideo}
        />
        <div className="absolute inset-0" style={{ background: "linear-gradient(135deg, rgba(0,41,38,0.88) 0%, rgba(0,76,72,0.82) 50%, rgba(0,41,38,0.88) 100%)" }} />
        <div className="relative z-10 max-w-5xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            <AnimatedSection>
              <h2 className="text-2xl md:text-3xl font-bold text-white mb-4" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Pronto para transformar sua clínica?
              </h2>
              <p className="text-white/50 text-sm mb-8">
                Comece a usar o Vissmed hoje mesmo e automatize a gestão do seu consultório.
              </p>
              <Link href="/auth">
                <span
                  className="inline-flex items-center gap-2 px-8 py-3 text-sm font-bold text-white rounded-sm transition-colors duration-300 cursor-pointer"
                  style={{ backgroundColor: TEAL }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = TEAL_HOVER)}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = TEAL)}
                  data-testid="button-cta-access"
                >
                  Acessar o Sistema
                  <ArrowRight className="w-4 h-4" />
                </span>
              </Link>
            </AnimatedSection>

            <AnimatedSection>
              <div className="bg-white/5 rounded-lg p-6 border border-white/10">
                <h3 className="text-lg font-bold text-white mb-4" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Fale Conosco</h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = e.target as HTMLFormElement;
                    const nome = (form.elements.namedItem("ctaName") as HTMLInputElement).value;
                    const email = (form.elements.namedItem("ctaEmail") as HTMLInputElement).value;
                    const clinica = (form.elements.namedItem("ctaClinic") as HTMLInputElement).value;
                    const mensagem = (form.elements.namedItem("ctaMessage") as HTMLTextAreaElement).value;
                    const text = `*Contato via Vissmed*%0A%0A*Nome:* ${encodeURIComponent(nome)}%0A*E-mail:* ${encodeURIComponent(email)}%0A*Clínica:* ${encodeURIComponent(clinica)}%0A*Mensagem:* ${encodeURIComponent(mensagem)}`;
                    window.open(`https://wa.me/5551983237805?text=${text}`, "_blank");
                  }}
                  className="space-y-3"
                  data-testid="form-cta-contact"
                >
                  <input
                    name="ctaName"
                    type="text"
                    required
                    placeholder="Seu nome"
                    className="w-full px-4 py-2.5 rounded-sm text-sm bg-white/10 border border-white/15 text-white placeholder-white/40 outline-none focus:border-white/30 transition-colors"
                    data-testid="input-cta-name"
                  />
                  <input
                    name="ctaEmail"
                    type="email"
                    required
                    placeholder="Seu e-mail"
                    className="w-full px-4 py-2.5 rounded-sm text-sm bg-white/10 border border-white/15 text-white placeholder-white/40 outline-none focus:border-white/30 transition-colors"
                    data-testid="input-cta-email"
                  />
                  <input
                    name="ctaClinic"
                    type="text"
                    placeholder="Nome da clínica"
                    className="w-full px-4 py-2.5 rounded-sm text-sm bg-white/10 border border-white/15 text-white placeholder-white/40 outline-none focus:border-white/30 transition-colors"
                    data-testid="input-cta-clinic"
                  />
                  <textarea
                    name="ctaMessage"
                    required
                    placeholder="Sua mensagem"
                    rows={3}
                    className="w-full px-4 py-2.5 rounded-sm text-sm bg-white/10 border border-white/15 text-white placeholder-white/40 outline-none focus:border-white/30 transition-colors resize-none"
                    data-testid="input-cta-message"
                  />
                  <button
                    type="submit"
                    className="w-full flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold text-white rounded-sm transition-colors duration-300 cursor-pointer"
                    style={{ backgroundColor: TEAL }}
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = TEAL_HOVER)}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = TEAL)}
                    data-testid="button-cta-send"
                  >
                    Enviar pelo WhatsApp
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12c0 1.77.46 3.43 1.27 4.87L2 22l5.23-1.23A9.96 9.96 0 0012 22c5.52 0 10-4.48 10-10S17.52 2 12 2zm5.18 14.15c-.22.62-1.29 1.18-1.78 1.26-.49.07-.93.2-3.12-.65-2.64-1.03-4.33-3.72-4.46-3.89-.13-.17-1.09-1.45-1.09-2.77s.69-1.96.93-2.23c.25-.27.54-.34.72-.34.18 0 .36 0 .51.01.16.01.38-.06.6.46.22.52.75 1.84.82 1.97.07.13.11.28.02.45-.09.17-.13.28-.27.43-.13.15-.28.33-.4.45-.13.13-.27.27-.12.53.15.27.69 1.13 1.48 1.83.99.87 1.82 1.14 2.09 1.27.27.13.42.11.58-.07.15-.18.67-.78.85-1.05.18-.27.36-.22.6-.13.25.09 1.56.74 1.83.87.27.13.45.2.52.31.07.11.07.65-.15 1.27z"/></svg>
                  </button>
                </form>
              </div>
            </AnimatedSection>
          </div>
        </div>
      </section>
      {/* ══════════════════ FOOTER ══════════════════ */}
      <footer className="py-8 border-t border-gray-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 md:px-10 flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src={logoPocket} alt="Vissmed" className="h-7 w-auto" style={{ filter: "invert(1)" }} />
            <span className="text-xs" style={{ color: MID_GRAY }}>Sistema de Gestão de Clínicas e Consultórios Médicos</span>
          </div>
          <p className="text-[11px]" style={{ color: "#aaa" }}>&copy; 2026 Vissmed. Todos os direitos reservados.</p>
        </div>
      </footer>
      {selectedFeature !== null && (() => {
        const f = features[selectedFeature];
        const Icon = f.icon;
        return (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" onClick={() => setSelectedFeature(null)}>
            <div className="absolute inset-0 bg-black/50" />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.2 }}
              className="relative bg-white rounded-sm w-full max-w-lg max-h-[85vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="shrink-0 px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center border-2" style={{ borderColor: TEAL, backgroundColor: `${TEAL}0d` }}>
                    <Icon className="w-5 h-5" style={{ color: TEAL }} />
                  </div>
                  <h3 className="text-lg font-bold" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", color: DARK }}>{f.title}</h3>
                </div>
                <button onClick={() => setSelectedFeature(null)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-gray-100 transition-colors cursor-pointer" data-testid="button-close-modal">
                  <X className="w-4 h-4" style={{ color: MID_GRAY }} />
                </button>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
                <p className="text-sm leading-relaxed mb-6" style={{ color: MID_GRAY }}>{f.desc}</p>
                <div className="space-y-3">
                  {f.details.map((detail, di) => (
                    <div key={di} className="flex items-start gap-3">
                      <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ backgroundColor: `${TEAL}15` }}>
                        <Check className="w-3 h-3" style={{ color: TEAL }} />
                      </div>
                      <span className="text-[13px] leading-relaxed" style={{ color: DARK }}>{detail}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="shrink-0 px-6 py-4 border-t border-gray-100">
                <button
                  onClick={() => { setSelectedFeature(null); setTimeout(() => document.getElementById("cta")?.scrollIntoView({ behavior: "smooth" }), 100); }}
                  className="flex items-center justify-center gap-2 w-full py-3 text-sm font-bold text-white rounded-sm transition-colors duration-300 cursor-pointer"
                  style={{ backgroundColor: TEAL }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = TEAL_HOVER)}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = TEAL)}
                >
                  Fale Conosco
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          </div>
        );
      })()}
    </div>
  );
}

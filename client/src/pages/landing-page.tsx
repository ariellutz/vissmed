import { useRef, useState, useEffect, useCallback } from "react";
import { Link } from "wouter";
import { motion, useInView } from "framer-motion";
import logoWhite from "@/assets/vissmed-logo-white.png";
import heroBg from "@/assets/images/hero-bg-gen6.png";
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
  const prevSlide = useCallback(() => { setAutoPlay(false); setSlideIndex((p) => (p - 1 + slides.length) % slides.length); }, []);
  const nextSlide = useCallback(() => { setAutoPlay(false); setSlideIndex((p) => (p + 1) % slides.length); }, []);

  useEffect(() => {
    if (!autoPlay) return;
    const timer = setInterval(() => {
      setSlideIndex((p) => (p + 1) % slides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [autoPlay]);

  return (
    <div className="min-h-screen bg-white" style={{ fontFamily: "'Inter', sans-serif" }}>

      {/* ══════════════════ TOP NAV BAR ══════════════════ */}
      <nav className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6 md:px-10 h-14" style={{ backgroundColor: DARK }}>
        <div className="flex items-center gap-8">
          <img src={logoWhite} alt="Vissmed" className="h-6" data-testid="img-logo" />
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
        <Link href="/auth">
          <span className="px-5 py-2.5 text-xs font-semibold text-white rounded-full" style={{ backgroundColor: TEAL }} data-testid="button-access-system">
            Acessar Sistema
          </span>
        </Link>
      </nav>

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
                <Link href="/auth">
                  <span
                    className="inline-flex items-center justify-center gap-2 px-7 py-3 text-sm font-bold text-white rounded-sm transition-colors duration-300 cursor-pointer"
                    style={{ backgroundColor: TEAL }}
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = TEAL_HOVER)}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = TEAL)}
                    data-testid="button-start-now"
                  >
                    Começar Agora
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </Link>
                <button
                  onClick={scrollToFeatures}
                  className="inline-flex items-center justify-center gap-2 px-7 py-3 text-sm font-medium text-white/80 border border-white/20 rounded-sm hover:bg-white/10 transition-colors cursor-pointer"
                  data-testid="button-see-features"
                >
                  Funcionalidades
                </button>
              </motion.div>
            </div>

            <div className="text-left md:text-right">
              <motion.p
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.15 }}
                className="text-sm md:text-base leading-relaxed max-w-md md:ml-auto"
                style={{ color: "rgba(255,255,255,0.6)" }}
              >
                Automatize agendamentos, prontuários, WhatsApp, telemedicina e muito mais.
                Tudo em uma única plataforma pensada para clínicas e consultórios médicos.
              </motion.p>
            </div>
          </div>
        </div>

        {/* Bottom tabs bar */}
        <div className="relative z-10" style={{ backgroundColor: "rgba(0,0,0,0.4)", backdropFilter: "blur(8px)" }}>
          <div className="max-w-6xl mx-auto px-6 md:px-10 flex items-center">
            {["Início", "Funcionalidades", "WhatsApp", "Contato"].map((tab, i) => (
              <button
                key={i}
                onClick={() => {
                  if (i === 0) window.scrollTo({ top: 0, behavior: "smooth" });
                  else if (i === 1) scrollToFeatures();
                  else if (i === 2) document.getElementById("whatsapp")?.scrollIntoView({ behavior: "smooth" });
                  else if (i === 3) document.getElementById("cta")?.scrollIntoView({ behavior: "smooth" });
                }}
                className="px-5 md:px-6 py-3.5 text-xs font-medium transition-all duration-200"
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
      <section ref={featuresRef} id="funcionalidades" className="py-14 md:py-20 bg-white">
        <div className="max-w-6xl mx-auto px-6 md:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

            {/* Left sidebar - links */}
            <div className="lg:col-span-3">
              <AnimatedSection>
                <div className="border-l-[3px]" style={{ borderColor: TEAL }}>
                  {features.slice(0, 6).map((f, i) => (
                    <div key={i} className="pl-4 py-2.5 border-b border-gray-100">
                      <p className="text-sm font-semibold" style={{ color: DARK }}>{f.title}</p>
                      <p className="text-[11px] mt-0.5" style={{ color: "#999" }}>{f.desc.slice(0, 50)}...</p>
                    </div>
                  ))}
                </div>
              </AnimatedSection>
            </div>

            {/* Right - feature cards grid */}
            <div className="lg:col-span-9">
              <AnimatedSection>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {features.slice(0, 6).map((f, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 20 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.15 }}
                      transition={{ duration: 0.35, delay: i * 0.06 }}
                      className="bg-white border border-gray-200 rounded-sm p-5 hover:shadow-md transition-shadow duration-300 group"
                      data-testid={`card-feature-${i}`}
                    >
                      <div className="w-12 h-12 rounded-full mx-auto mb-4 flex items-center justify-center border-2 group-hover:scale-105 transition-transform duration-300" style={{ borderColor: TEAL, backgroundColor: `${TEAL}0d` }}>
                        <f.icon className="w-5 h-5" style={{ color: TEAL }} />
                      </div>
                      <h3 className="text-center text-sm font-bold mb-2" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", color: DARK }}>{f.title}</h3>
                      <p className="text-center text-[12px] leading-relaxed" style={{ color: MID_GRAY }}>{f.desc}</p>
                      <div className="mt-4 text-center">
                        <button onClick={() => setSelectedFeature(i)} className="inline-block text-[11px] font-semibold px-4 py-1.5 border rounded-sm cursor-pointer hover:bg-[#4a9f91] hover:text-white transition-colors" style={{ borderColor: TEAL, color: TEAL }} data-testid={`button-saiba-mais-${i}`}>
                          Saiba Mais
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </AnimatedSection>
            </div>
          </div>
        </div>
      </section>

      {/* ══════════════════ MORE FEATURES ROW ══════════════════ */}
      <section className="py-10 md:py-14" style={{ backgroundColor: LIGHT_BG }}>
        <div className="max-w-6xl mx-auto px-6 md:px-10">
          <AnimatedSection>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {features.slice(6).map((f, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.35, delay: i * 0.06 }}
                  className="bg-white border border-gray-200 rounded-sm p-5 hover:shadow-md transition-shadow duration-300 group"
                  data-testid={`card-feature-${i + 6}`}
                >
                  <div className="w-12 h-12 rounded-full mx-auto mb-4 flex items-center justify-center border-2 group-hover:scale-105 transition-transform duration-300" style={{ borderColor: TEAL, backgroundColor: `${TEAL}0d` }}>
                    <f.icon className="w-5 h-5" style={{ color: TEAL }} />
                  </div>
                  <h3 className="text-center text-sm font-bold mb-2" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", color: DARK }}>{f.title}</h3>
                  <p className="text-center text-[12px] leading-relaxed" style={{ color: MID_GRAY }}>{f.desc}</p>
                  <div className="mt-4 text-center">
                    <button onClick={() => setSelectedFeature(i + 6)} className="inline-block text-[11px] font-semibold px-4 py-1.5 border rounded-sm cursor-pointer hover:bg-[#4a9f91] hover:text-white transition-colors" style={{ borderColor: TEAL, color: TEAL }} data-testid={`button-saiba-mais-${i + 6}`}>
                      Saiba Mais
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* ══════════════════ WHATSAPP SECTION ══════════════════ */}
      <section id="whatsapp" className="py-14 md:py-20 bg-white">
        <div className="max-w-5xl mx-auto px-6 md:px-10">
          <AnimatedSection className="text-center mb-12">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-sm mb-5" style={{ backgroundColor: `${TEAL}12`, border: `1px solid ${TEAL}30` }}>
              <MessageSquare className="w-4 h-4" style={{ color: TEAL }} />
              <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: TEAL }}>WhatsApp</span>
            </div>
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
            <div className="inline-flex items-center gap-2 px-5 py-2 border border-gray-200 rounded-sm bg-white">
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
                  className="w-[240px] h-[480px] rounded-[2.5rem] border-[7px] p-3 overflow-hidden"
                  style={{ borderColor: DARK, background: `linear-gradient(180deg, #f8f8f8 0%, ${LIGHT_BG} 100%)` }}
                >
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-24 h-6 rounded-b-2xl" style={{ backgroundColor: DARK }} />
                  <div className="mt-7 space-y-2">
                    <div className="h-9 rounded-lg flex items-center justify-center" style={{ backgroundColor: TEAL }}>
                      <span className="text-white text-[10px] font-bold tracking-wider">VISSMED</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { Icon: Calendar, label: "Agenda" },
                        { Icon: Users, label: "Pacientes" },
                        { Icon: FileText, label: "Prontuário" },
                        { Icon: BarChart3, label: "Dashboard" },
                      ].map(({ Icon, label }, i) => (
                        <div key={i} className="bg-white rounded-md p-2 flex flex-col items-center gap-0.5 border border-gray-100">
                          <Icon className="w-3.5 h-3.5" style={{ color: TEAL }} />
                          <span className="text-[8px] font-medium" style={{ color: MID_GRAY }}>{label}</span>
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-center py-1.5">
                      <div className="w-14 h-14 rounded-full flex items-center justify-center" style={{ border: `2px solid ${TEAL}`, backgroundColor: `${TEAL}08` }}>
                        <div className="grid grid-cols-3 gap-0.5">
                          {Array.from({ length: 9 }).map((_, i) => (
                            <div key={i} className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: i % 2 === 0 ? TEAL : `${TEAL}40` }} />
                          ))}
                        </div>
                      </div>
                    </div>
                    {[1, 2, 3].map((_, i) => (
                      <div key={i} className="bg-white rounded-md p-1.5 flex items-center gap-1.5 border border-gray-100">
                        <div className="w-6 h-6 rounded-full" style={{ backgroundColor: `${TEAL}0d` }} />
                        <div className="flex-1 space-y-0.5">
                          <div className="h-1.5 rounded-full bg-gray-200 w-3/4" />
                          <div className="h-1 rounded-full bg-gray-100 w-1/2" />
                        </div>
                      </div>
                    ))}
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
      <section id="cta" className="py-16 md:py-24" style={{ backgroundColor: DARK }}>
        <div className="max-w-3xl mx-auto px-6 text-center">
          <AnimatedSection>
            <h2 className="text-2xl md:text-3xl font-bold text-white mb-4" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              Pronto para transformar sua <span style={{ color: TEAL, fontStyle: "italic" }}>clínica</span>?
            </h2>
            <p className="text-white/50 text-sm mb-10 max-w-md mx-auto">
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
        </div>
      </section>

      {/* ══════════════════ FOOTER ══════════════════ */}
      <footer className="py-8 border-t border-gray-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 md:px-10 flex flex-col md:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded flex items-center justify-center" style={{ backgroundColor: TEAL }}>
              <span className="text-white text-[10px] font-black">V</span>
            </div>
            <span className="text-xs" style={{ color: MID_GRAY }}>Vissmed - Sistema de Gestão de Clínicas e Consultórios Médicos</span>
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
                <Link href="/auth">
                  <span
                    className="flex items-center justify-center gap-2 w-full py-3 text-sm font-bold text-white rounded-sm transition-colors duration-300 cursor-pointer"
                    style={{ backgroundColor: TEAL }}
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = TEAL_HOVER)}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = TEAL)}
                  >
                    Começar a Usar
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </Link>
              </div>
            </motion.div>
          </div>
        );
      })()}
    </div>
  );
}

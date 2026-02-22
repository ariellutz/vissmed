import { useRef } from "react";
import { Link } from "wouter";
import { motion, useInView } from "framer-motion";
import logoWhite from "@/assets/vissmed-logo-white.png";
import heroBg from "@/assets/images/hero-bg.jpg";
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
} from "lucide-react";

function AnimatedSection({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-80px" });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 40 }}
      animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 40 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

const features = [
  {
    icon: Clock,
    title: "Agenda Inteligente 24h",
    description:
      "Agenda contínua com visualização em linha do tempo. Agendamento em tempo real com verificação automática de conflitos, múltiplos tipos de atendimento e sistema completo de status.",
  },
  {
    icon: FileText,
    title: "Prontuário Eletrônico Completo",
    description:
      "Prontuário médico com histórico completo de consultas. Template especializado para Psicologia com seções de demanda, avaliação, relações, plano terapêutico e evolução.",
  },
  {
    icon: Brain,
    title: "Inteligência Artificial",
    description:
      "Gravação e transcrição automática de consultas. A IA analisa e extrai resumo, queixa principal, sintomas, diagnóstico e tratamento. Acompanhamento de evolução psicológica com gráficos visuais.",
  },
  {
    icon: Video,
    title: "Telemedicina",
    description:
      "Videochamadas integradas diretamente no sistema. Pagamento online via PIX e cartão. Fluxo completo do agendamento ao prontuário, tudo sem sair da plataforma.",
  },
  {
    icon: MessageSquare,
    title: "WhatsApp 100% Automatizado",
    description:
      "Após o agendamento, o sistema cuida de tudo. Envia lembretes automáticos configuráveis, solicita confirmação ou cancelamento direto no WhatsApp do paciente. Notifica automaticamente quando o paciente não comparece. Tudo sem intervenção manual da equipe.",
  },
  {
    icon: Users,
    title: "Gestão de Pacientes",
    description:
      "Cadastro completo com dados pessoais, médicos e convênio. Histórico de consultas, frequência, tags e categorização. Notas clínicas e acompanhamento contínuo.",
  },
  {
    icon: Monitor,
    title: "Painel TV para Sala de Espera",
    description:
      "Display em tempo real da fila de atendimento no televisor da recepção. Chamada de pacientes pelo painel. Personalização completa de cores, mensagens e informações exibidas.",
  },
  {
    icon: Globe,
    title: "Agendamento Online",
    description:
      "Página pública para pacientes agendarem sozinhos. Link compartilhável por médico ou clínica. Fluxo guiado: tipo de atendimento, especialidade, médico, data/hora e dados do paciente.",
  },
  {
    icon: BarChart3,
    title: "Dashboard e Analytics",
    description:
      "Painel com indicadores em tempo real. Estatísticas de atendimento, tracking de canais de confirmação e relatórios financeiros detalhados.",
  },
  {
    icon: UserCog,
    title: "Gestão de Equipe",
    description:
      "Cadastro de profissionais com especialidades e horários. Controle de acesso por perfil: master, admin, usuário e médico. Login independente para médicos.",
  },
  {
    icon: Code,
    title: "API REST Completa",
    description:
      "Acesso externo completo ao sistema via API. Integre o Vissmed com qualquer outro sistema da sua clínica.",
  },
  {
    icon: Building2,
    title: "Multi-clínica",
    description:
      "Suporte a múltiplas unidades com gestão centralizada. Controle todas as suas clínicas em um só painel.",
  },
];

const statsItems = [
  { icon: Zap, label: "100% Automatizado" },
  { icon: Wifi, label: "Telemedicina Integrada" },
  { icon: MessageSquare, label: "WhatsApp Automático" },
  { icon: Brain, label: "Prontuário com IA" },
];

const whatsappSteps = [
  { icon: Calendar, title: "Agendamento criado", subtitle: "Consulta registrada no sistema" },
  { icon: Bell, title: "Lembretes automáticos", subtitle: "48h, 24h, 2h antes" },
  { icon: CheckCircle, title: "Confirmação pelo paciente", subtitle: "Link direto no WhatsApp" },
  { icon: AlertCircle, title: "Não compareceu?", subtitle: "Notificação automática" },
];

const mobileFeatures = [
  { icon: CircleDot, text: "Menu circular intuitivo" },
  { icon: LayoutGrid, text: "Cards de status com ações rápidas" },
  { icon: SlidersHorizontal, text: "Estatísticas e filtros adaptados" },
  { icon: CalendarDays, text: "Agenda completa na palma da mão" },
  { icon: ClipboardList, text: "Prontuário eletrônico mobile" },
];

const aiCards = [
  {
    icon: Mic,
    title: "Transcrição Automática",
    description: "Grave consultas e receba transcrição instantânea",
  },
  {
    icon: Search,
    title: "Análise Inteligente",
    description: "IA extrai resumo, diagnóstico, sintomas e tratamento",
  },
  {
    icon: TrendingUp,
    title: "Evolução Psicológica",
    description: "Gráficos visuais de acompanhamento do paciente",
  },
];


export default function LandingPage() {
  const featuresRef = useRef<HTMLDivElement>(null);

  const scrollToFeatures = () => {
    featuresRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen" style={{ scrollBehavior: "smooth", fontFamily: "'Inter', sans-serif" }}>
      {/* HERO */}
      <section
        className="relative min-h-screen flex flex-col overflow-hidden"
      >
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: `url(${heroBg})` }}
        />
        <div className="absolute inset-0" style={{ background: "linear-gradient(135deg, rgba(0,76,72,0.88) 0%, rgba(74,159,145,0.82) 100%)" }} />

        {/* Nav */}
        <nav className="relative z-10 flex items-center justify-between px-6 md:px-12 py-5">
          <img src={logoWhite} alt="Vissmed" className="h-8 md:h-10" data-testid="img-logo" />
          <Link href="/auth">
            <span
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-semibold transition-colors"
              style={{ backgroundColor: "#4a9f91", color: "#fff" }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "#5cc4b3")}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "#4a9f91")}
              data-testid="button-access-system"
            >
              Acessar Sistema
              <ArrowRight className="w-4 h-4" />
            </span>
          </Link>
        </nav>

        {/* Hero content */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center">
          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7 }}
            className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-white max-w-4xl leading-tight"
            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
          >
            Gestão Inteligente para Clínicas e Consultórios Médicos
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="mt-6 text-base sm:text-lg md:text-xl text-white/80 max-w-2xl"
          >
            Automatize agendamentos, prontuários, WhatsApp, telemedicina e muito mais. Tudo em uma única plataforma.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.4 }}
            className="mt-10 flex flex-col sm:flex-row gap-4"
          >
            <Link href="/auth">
              <span
                className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full text-base font-semibold transition-colors cursor-pointer"
                style={{ backgroundColor: "#fff", color: "#004c48" }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "#e0f5f2")}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "#fff")}
                data-testid="button-start-now"
              >
                Começar Agora
                <ChevronRight className="w-5 h-5" />
              </span>
            </Link>
            <button
              onClick={scrollToFeatures}
              className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full text-base font-semibold border-2 border-white/40 text-white hover:bg-white/10 transition-colors cursor-pointer"
              data-testid="button-see-features"
            >
              Conhecer Funcionalidades
            </button>
          </motion.div>
        </div>

        <div className="absolute bottom-0 left-0 right-0 pointer-events-none">
          <svg viewBox="0 0 1440 180" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-[80px] md:h-[120px] block">
            <path d="M0,180 L0,80 C120,120 240,140 360,130 C480,120 600,70 720,60 C840,50 960,90 1080,100 C1200,110 1320,90 1440,70 L1440,180 Z" fill="white" />
            <path d="M0,180 L0,110 C160,130 320,150 480,140 C640,130 800,100 960,95 C1120,90 1280,110 1440,100 L1440,180 Z" fill="white" fillOpacity="0.5" />
          </svg>
        </div>
      </section>

      {/* STATS BAR */}
      <section className="py-12 md:py-16 bg-white">
        <div className="max-w-6xl mx-auto px-6">
          <AnimatedSection>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-8">
              {statsItems.map((item, i) => (
                <div key={i} className="flex flex-col items-center text-center gap-3" data-testid={`stat-item-${i}`}>
                  <div
                    className="w-14 h-14 rounded-2xl flex items-center justify-center"
                    style={{ backgroundColor: "#4a9f911a" }}
                  >
                    <item.icon className="w-7 h-7" style={{ color: "#4a9f91" }} />
                  </div>
                  <span
                    className="text-sm md:text-base font-semibold text-slate-800"
                    style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                  >
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* FEATURES GRID */}
      <section ref={featuresRef} className="py-20 md:py-24 bg-slate-50" id="funcionalidades">
        <div className="max-w-7xl mx-auto px-6">
          <AnimatedSection className="text-center mb-16">
            <h2
              className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              Tudo que sua clínica precisa em um só lugar
            </h2>
            <p className="mt-4 text-slate-600 max-w-2xl mx-auto text-base md:text-lg">
              Funcionalidades completas para automatizar e otimizar a gestão do seu consultório.
            </p>
          </AnimatedSection>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.5, delay: (i % 3) * 0.1 }}
                  className="group bg-white rounded-2xl p-6 border border-slate-100 shadow-sm hover:shadow-lg hover:border-[#4a9f91]/30 transition-all duration-300"
                  data-testid={`card-feature-${i}`}
                >
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300"
                    style={{ backgroundColor: "#4a9f911a" }}
                  >
                    <feature.icon className="w-6 h-6" style={{ color: "#4a9f91" }} />
                  </div>
                  <h3
                    className="text-lg font-bold text-slate-800 mb-2"
                    style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                  >
                    {feature.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{feature.description}</p>
                </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* WHATSAPP HIGHLIGHT */}
      <section className="py-20 md:py-24" style={{ backgroundColor: "#004c48" }}>
        <div className="max-w-6xl mx-auto px-6">
          <AnimatedSection className="text-center mb-16">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 mb-6">
              <MessageSquare className="w-5 h-5 text-green-400" />
              <span className="text-green-400 font-semibold text-sm">WhatsApp Integration</span>
            </div>
            <h2
              className="text-2xl sm:text-3xl md:text-4xl font-bold text-white"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              WhatsApp 100% Automatizado
            </h2>
            <p className="mt-4 text-white/70 max-w-xl mx-auto text-base md:text-lg">
              Sua equipe não precisa fazer nada. O Vissmed cuida de toda a comunicação.
            </p>
          </AnimatedSection>

          <AnimatedSection>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {whatsappSteps.map((step, i) => (
                <div key={i} className="relative" data-testid={`whatsapp-step-${i}`}>
                  <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-6 text-center border border-white/10 hover:bg-white/15 transition-colors">
                    <div className="w-14 h-14 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-4">
                      <step.icon className="w-7 h-7 text-green-400" />
                    </div>
                    <div className="text-xs font-bold text-white/40 mb-2">PASSO {i + 1}</div>
                    <h4
                      className="text-base font-bold text-white mb-1"
                      style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                    >
                      {step.title}
                    </h4>
                    <p className="text-sm text-white/60">{step.subtitle}</p>
                  </div>
                  {i < 3 && (
                    <div className="hidden lg:flex absolute top-1/2 -right-3 transform -translate-y-1/2 z-10">
                      <ChevronRight className="w-6 h-6 text-white/30" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </AnimatedSection>

          <AnimatedSection className="text-center mt-12">
            <div className="inline-flex items-center gap-3 px-6 py-3 rounded-full bg-white/5 border border-white/10">
              <Bell className="w-5 h-5 text-green-400" />
              <span className="text-white/80 text-sm md:text-base">
                Fila de espera inteligente com notificação automática de vagas disponíveis
              </span>
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* MOBILE SECTION */}
      <section className="py-20 md:py-24 bg-white">
        <div className="max-w-6xl mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <AnimatedSection>
              <h2
                className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900 mb-4"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                Gestão Completa no Seu Bolso
              </h2>
              <p className="text-slate-600 text-base md:text-lg mb-8">
                Interface otimizada para celular com todas as funcionalidades do desktop
              </p>
              <div className="space-y-4">
                {mobileFeatures.map((item, i) => (
                  <div key={i} className="flex items-center gap-4" data-testid={`mobile-feature-${i}`}>
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{ backgroundColor: "#4a9f911a" }}
                    >
                      <item.icon className="w-5 h-5" style={{ color: "#4a9f91" }} />
                    </div>
                    <span className="text-slate-700 font-medium">{item.text}</span>
                  </div>
                ))}
              </div>
            </AnimatedSection>

            {/* Phone mockup */}
            <AnimatedSection className="flex justify-center">
              <div className="relative">
                <div
                  className="w-64 h-[500px] rounded-[3rem] border-[6px] p-4 relative overflow-hidden"
                  style={{
                    borderColor: "#1e293b",
                    background: "linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)",
                  }}
                >
                  {/* Phone notch */}
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-6 bg-slate-800 rounded-b-2xl" />

                  {/* Phone content */}
                  <div className="mt-8 space-y-3">
                    {/* Status bar mockup */}
                    <div
                      className="h-10 rounded-xl flex items-center justify-center"
                      style={{ backgroundColor: "#4a9f91" }}
                    >
                      <span className="text-white text-xs font-semibold">Vissmed</span>
                    </div>

                    {/* Mini feature cards */}
                    <div className="grid grid-cols-2 gap-2">
                      {[Calendar, Users, FileText, BarChart3].map((Icon, i) => (
                        <div
                          key={i}
                          className="bg-white rounded-lg p-3 flex flex-col items-center gap-1.5 shadow-sm border border-slate-100"
                        >
                          <Icon className="w-5 h-5" style={{ color: "#4a9f91" }} />
                          <div className="w-full h-1.5 rounded-full bg-slate-100" />
                        </div>
                      ))}
                    </div>

                    {/* Circular menu mockup */}
                    <div className="flex justify-center py-3">
                      <div
                        className="w-20 h-20 rounded-full flex items-center justify-center"
                        style={{ border: "3px solid #4a9f91", backgroundColor: "#4a9f910d" }}
                      >
                        <div className="grid grid-cols-3 gap-1">
                          {Array.from({ length: 9 }).map((_, i) => (
                            <div
                              key={i}
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: i % 2 === 0 ? "#4a9f91" : "#4a9f9166" }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* List items */}
                    {[1, 2, 3].map((_, i) => (
                      <div key={i} className="bg-white rounded-lg p-2.5 flex items-center gap-2 shadow-sm border border-slate-100">
                        <div className="w-8 h-8 rounded-full" style={{ backgroundColor: "#4a9f911a" }} />
                        <div className="flex-1 space-y-1">
                          <div className="h-2 rounded-full bg-slate-200 w-3/4" />
                          <div className="h-1.5 rounded-full bg-slate-100 w-1/2" />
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

      {/* AI SECTION */}
      <section className="py-20 md:py-24 bg-slate-50">
        <div className="max-w-6xl mx-auto px-6">
          <AnimatedSection className="text-center mb-16">
            <h2
              className="text-2xl sm:text-3xl md:text-4xl font-bold text-slate-900"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              Inteligência Artificial a Serviço da Saúde
            </h2>
            <p className="mt-4 text-slate-600 max-w-xl mx-auto text-base md:text-lg">
              Tecnologia avançada para otimizar consultas e acompanhamento de pacientes.
            </p>
          </AnimatedSection>

          <AnimatedSection>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {aiCards.map((card, i) => (
                <div
                  key={i}
                  className="group bg-white rounded-2xl p-8 border border-slate-100 shadow-sm hover:shadow-lg hover:border-[#4a9f91]/30 transition-all duration-300 text-center"
                  data-testid={`card-ai-${i}`}
                >
                  <div
                    className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-5 group-hover:scale-110 transition-transform duration-300"
                    style={{ background: "linear-gradient(135deg, #4a9f911a, #4a9f9133)" }}
                  >
                    <card.icon className="w-8 h-8" style={{ color: "#4a9f91" }} />
                  </div>
                  <h3
                    className="text-lg font-bold text-slate-800 mb-3"
                    style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                  >
                    {card.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{card.description}</p>
                </div>
              ))}
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* CTA SECTION */}
      <section
        className="py-20 md:py-24"
        style={{ background: "linear-gradient(135deg, #004c48 0%, #4a9f91 100%)" }}
      >
        <div className="max-w-3xl mx-auto px-6 text-center">
          <AnimatedSection>
            <h2
              className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-4"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              Pronto para transformar sua clínica?
            </h2>
            <p className="text-white/80 text-base md:text-lg mb-10 max-w-xl mx-auto">
              Comece a usar o Vissmed hoje mesmo e automatize a gestão do seu consultório.
            </p>
            <Link href="/auth">
              <span
                className="inline-flex items-center gap-2 px-10 py-4 rounded-full text-lg font-bold transition-colors cursor-pointer"
                style={{ backgroundColor: "#fff", color: "#004c48" }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "#e0f5f2")}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "#fff")}
                data-testid="button-cta-access"
              >
                Acessar o Sistema
                <ArrowRight className="w-5 h-5" />
              </span>
            </Link>
          </AnimatedSection>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="py-12" style={{ backgroundColor: "#002926" }}>
        <div className="max-w-6xl mx-auto px-6 text-center">
          <img src={logoWhite} alt="Vissmed" className="h-8 mx-auto mb-4" data-testid="img-footer-logo" />
          <p className="text-white/60 text-sm mb-2">
            Vissmed - Sistema de Gestão de Clínicas e Consultórios Médicos
          </p>
          <p className="text-white/40 text-xs">
            &copy; 2026 Vissmed. Todos os direitos reservados.
          </p>
        </div>
      </footer>
    </div>
  );
}

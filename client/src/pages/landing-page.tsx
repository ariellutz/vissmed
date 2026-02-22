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

const jakarta = { fontFamily: "'Plus Jakarta Sans', sans-serif" };

function AnimatedSection({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-60px" });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 30 }}
      animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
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
    description: "Agenda contínua com visualização em linha do tempo. Agendamento em tempo real com verificação automática de conflitos, múltiplos tipos de atendimento e sistema completo de status.",
    accent: "#4a9f91",
  },
  {
    icon: FileText,
    title: "Prontuário Eletrônico Completo",
    description: "Prontuário médico com histórico completo de consultas. Template especializado para Psicologia com seções de demanda, avaliação, relações, plano terapêutico e evolução.",
    accent: "#3b82f6",
  },
  {
    icon: Brain,
    title: "Inteligência Artificial",
    description: "Gravação e transcrição automática de consultas. A IA analisa e extrai resumo, queixa principal, sintomas, diagnóstico e tratamento. Acompanhamento de evolução psicológica com gráficos visuais.",
    accent: "#8b5cf6",
  },
  {
    icon: Video,
    title: "Telemedicina",
    description: "Videochamadas integradas diretamente no sistema. Pagamento online via PIX e cartão. Fluxo completo do agendamento ao prontuário, tudo sem sair da plataforma.",
    accent: "#ef4444",
  },
  {
    icon: MessageSquare,
    title: "WhatsApp Automatizado",
    description: "Após o agendamento, o sistema cuida de tudo. Envia lembretes automáticos, solicita confirmação ou cancelamento direto no WhatsApp do paciente. Tudo sem intervenção manual.",
    accent: "#22c55e",
  },
  {
    icon: Users,
    title: "Gestão de Pacientes",
    description: "Cadastro completo com dados pessoais, médicos e convênio. Histórico de consultas, frequência, tags e categorização. Notas clínicas e acompanhamento contínuo.",
    accent: "#f59e0b",
  },
  {
    icon: Monitor,
    title: "Painel TV para Sala de Espera",
    description: "Display em tempo real da fila de atendimento no televisor da recepção. Chamada de pacientes pelo painel. Personalização completa de cores, mensagens e informações exibidas.",
    accent: "#06b6d4",
  },
  {
    icon: Globe,
    title: "Agendamento Online",
    description: "Página pública para pacientes agendarem sozinhos. Link compartilhável por médico ou clínica. Fluxo guiado: tipo de atendimento, especialidade, médico, data/hora e dados do paciente.",
    accent: "#ec4899",
  },
  {
    icon: BarChart3,
    title: "Dashboard e Analytics",
    description: "Painel com indicadores em tempo real. Estatísticas de atendimento, tracking de canais de confirmação e relatórios financeiros detalhados.",
    accent: "#14b8a6",
  },
  {
    icon: UserCog,
    title: "Gestão de Equipe",
    description: "Cadastro de profissionais com especialidades e horários. Controle de acesso por perfil: master, admin, usuário e médico. Login independente para médicos.",
    accent: "#6366f1",
  },
  {
    icon: Code,
    title: "API REST Completa",
    description: "Acesso externo completo ao sistema via API. Integre o Vissmed com qualquer outro sistema da sua clínica.",
    accent: "#64748b",
  },
  {
    icon: Building2,
    title: "Multi-clínica",
    description: "Suporte a múltiplas unidades com gestão centralizada. Controle todas as suas clínicas em um só painel.",
    accent: "#d946ef",
  },
];

const statsItems = [
  { icon: Zap, label: "100% Automatizado", desc: "Processos sem intervenção manual" },
  { icon: Wifi, label: "Telemedicina Integrada", desc: "Videochamadas direto no sistema" },
  { icon: MessageSquare, label: "WhatsApp Automático", desc: "Lembretes e confirmações" },
  { icon: Brain, label: "Prontuário com IA", desc: "Transcrição e análise inteligente" },
];

const whatsappSteps = [
  { icon: Calendar, step: "01", title: "Agendamento criado", subtitle: "Consulta registrada no sistema" },
  { icon: Bell, step: "02", title: "Lembretes automáticos", subtitle: "48h, 24h, 2h antes" },
  { icon: CheckCircle, step: "03", title: "Confirmação pelo paciente", subtitle: "Link direto no WhatsApp" },
  { icon: AlertCircle, step: "04", title: "Não compareceu?", subtitle: "Notificação automática" },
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
    gradient: "from-teal-500 to-emerald-500",
  },
  {
    icon: Search,
    title: "Análise Inteligente",
    description: "IA extrai resumo, diagnóstico, sintomas e tratamento",
    gradient: "from-blue-500 to-indigo-500",
  },
  {
    icon: TrendingUp,
    title: "Evolução Psicológica",
    description: "Gráficos visuais de acompanhamento do paciente",
    gradient: "from-violet-500 to-purple-500",
  },
];

export default function LandingPage() {
  const featuresRef = useRef<HTMLDivElement>(null);

  const scrollToFeatures = () => {
    featuresRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-white" style={{ scrollBehavior: "smooth", fontFamily: "'Inter', sans-serif" }}>

      {/* ═══════ HERO ═══════ */}
      <section className="relative min-h-screen flex flex-col overflow-hidden">
        <div className="absolute inset-0 bg-cover bg-center bg-no-repeat" style={{ backgroundImage: `url(${heroBg})` }} />
        <div className="absolute inset-0" style={{ background: "linear-gradient(160deg, rgba(0,41,38,0.92) 0%, rgba(0,76,72,0.85) 40%, rgba(74,159,145,0.78) 100%)" }} />

        <nav className="relative z-10 flex items-center justify-between px-6 md:px-16 py-6">
          <img src={logoWhite} alt="Vissmed" className="h-8 md:h-10" data-testid="img-logo" />
          <Link href="/auth">
            <span
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-semibold bg-white/10 text-white border border-white/20 hover:bg-white/20 transition-all duration-300 backdrop-blur-sm"
              data-testid="button-access-system"
            >
              Acessar Sistema
              <ArrowRight className="w-4 h-4" />
            </span>
          </Link>
        </nav>

        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center pb-20">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-white/10 border border-white/15 backdrop-blur-sm mb-8"
          >
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-white/90 text-sm font-medium">Plataforma completa para clínicas</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold text-white max-w-4xl leading-[1.1] tracking-tight"
            style={jakarta}
          >
            Gestão Inteligente para Clínicas e Consultórios
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.25 }}
            className="mt-6 text-base sm:text-lg md:text-xl text-white/70 max-w-2xl leading-relaxed"
          >
            Automatize agendamentos, prontuários, WhatsApp, telemedicina e muito mais. Tudo em uma única plataforma.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            className="mt-10 flex flex-col sm:flex-row gap-4"
          >
            <Link href="/auth">
              <span
                className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full text-base font-bold transition-all duration-300 cursor-pointer shadow-lg shadow-black/20 hover:shadow-xl hover:shadow-black/30 hover:-translate-y-0.5"
                style={{ backgroundColor: "#4a9f91", color: "#fff" }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "#5cc4b3")}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "#4a9f91")}
                data-testid="button-start-now"
              >
                Começar Agora
                <ChevronRight className="w-5 h-5" />
              </span>
            </Link>
            <button
              onClick={scrollToFeatures}
              className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full text-base font-semibold border border-white/25 text-white hover:bg-white/10 transition-all duration-300 cursor-pointer backdrop-blur-sm"
              data-testid="button-see-features"
            >
              Conhecer Funcionalidades
            </button>
          </motion.div>
        </div>
      </section>

      {/* ═══════ STATS BAR ═══════ */}
      <section className="relative z-10 -mt-16 pb-8">
        <div className="max-w-5xl mx-auto px-6">
          <AnimatedSection>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
              {statsItems.map((item, i) => (
                <div
                  key={i}
                  className="bg-white rounded-2xl p-5 md:p-6 shadow-lg shadow-black/5 border border-gray-100 text-center hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
                  data-testid={`stat-item-${i}`}
                >
                  <div className="w-12 h-12 rounded-xl mx-auto mb-3 flex items-center justify-center" style={{ backgroundColor: "#4a9f910f" }}>
                    <item.icon className="w-6 h-6" style={{ color: "#4a9f91" }} />
                  </div>
                  <h4 className="text-sm md:text-base font-bold text-gray-900" style={jakarta}>{item.label}</h4>
                  <p className="text-xs text-gray-400 mt-1 hidden md:block">{item.desc}</p>
                </div>
              ))}
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* ═══════ FEATURES GRID ═══════ */}
      <section ref={featuresRef} className="py-20 md:py-28 bg-white" id="funcionalidades">
        <div className="max-w-6xl mx-auto px-6">
          <AnimatedSection className="text-center mb-16 md:mb-20">
            <p className="text-sm font-bold uppercase tracking-[0.2em] mb-4" style={{ color: "#4a9f91" }}>Funcionalidades</p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-gray-900 leading-tight" style={jakarta}>
              Tudo que sua clínica precisa<br className="hidden md:block" /> em um só lugar
            </h2>
            <p className="mt-5 text-gray-500 max-w-xl mx-auto text-base md:text-lg leading-relaxed">
              Funcionalidades completas para automatizar e otimizar a gestão do seu consultório.
            </p>
          </AnimatedSection>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6">
            {features.map((feature, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 25 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.4, delay: (i % 3) * 0.08 }}
                className="group relative bg-white rounded-2xl p-6 border border-gray-100 hover:border-gray-200 shadow-sm hover:shadow-xl transition-all duration-400 hover:-translate-y-1 overflow-hidden"
                data-testid={`card-feature-${i}`}
              >
                <div className="absolute top-0 left-0 w-full h-[3px] opacity-0 group-hover:opacity-100 transition-opacity duration-400" style={{ backgroundColor: feature.accent }} />
                <div className="flex items-start gap-4">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform duration-300 group-hover:scale-110"
                    style={{ backgroundColor: `${feature.accent}12` }}
                  >
                    <feature.icon className="w-5 h-5" style={{ color: feature.accent }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-[15px] font-bold text-gray-900 mb-1.5" style={jakarta}>
                      {feature.title}
                    </h3>
                    <p className="text-[13px] text-gray-500 leading-relaxed">{feature.description}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════ WHATSAPP SECTION ═══════ */}
      <section className="py-20 md:py-28" style={{ backgroundColor: "#fafbfc" }}>
        <div className="max-w-6xl mx-auto px-6">
          <AnimatedSection className="text-center mb-16 md:mb-20">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-green-50 border border-green-100 mb-6">
              <MessageSquare className="w-4 h-4 text-green-600" />
              <span className="text-green-700 font-semibold text-xs uppercase tracking-wider">WhatsApp</span>
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-gray-900" style={jakarta}>
              Automação completa de mensagens
            </h2>
            <p className="mt-4 text-gray-500 max-w-lg mx-auto text-base md:text-lg">
              Sua equipe não precisa fazer nada. O Vissmed cuida de toda a comunicação.
            </p>
          </AnimatedSection>

          <AnimatedSection>
            <div className="relative">
              <div className="hidden lg:block absolute top-1/2 left-[12.5%] right-[12.5%] h-px bg-gradient-to-r from-transparent via-gray-200 to-transparent -translate-y-1/2 z-0" />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {whatsappSteps.map((step, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.4, delay: i * 0.1 }}
                    className="relative z-10"
                    data-testid={`whatsapp-step-${i}`}
                  >
                    <div className="bg-white rounded-2xl p-6 text-center border border-gray-100 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 h-full">
                      <div className="text-[11px] font-black tracking-[0.2em] text-gray-300 mb-4">{step.step}</div>
                      <div className="w-14 h-14 rounded-2xl bg-green-50 border border-green-100 flex items-center justify-center mx-auto mb-4">
                        <step.icon className="w-6 h-6 text-green-600" />
                      </div>
                      <h4 className="text-sm font-bold text-gray-900 mb-1" style={jakarta}>{step.title}</h4>
                      <p className="text-xs text-gray-400">{step.subtitle}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </AnimatedSection>

          <AnimatedSection className="text-center mt-10">
            <div className="inline-flex items-center gap-3 px-5 py-2.5 rounded-full bg-white border border-gray-100 shadow-sm">
              <Bell className="w-4 h-4 text-green-600" />
              <span className="text-gray-600 text-sm">
                Fila de espera inteligente com notificação automática de vagas disponíveis
              </span>
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* ═══════ MOBILE SECTION ═══════ */}
      <section className="py-20 md:py-28 bg-white overflow-hidden">
        <div className="max-w-6xl mx-auto px-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <AnimatedSection>
              <p className="text-sm font-bold uppercase tracking-[0.2em] mb-4" style={{ color: "#4a9f91" }}>Mobile</p>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-gray-900 mb-4 leading-tight" style={jakarta}>
                Gestão Completa<br />no Seu Bolso
              </h2>
              <p className="text-gray-500 text-base md:text-lg mb-10 leading-relaxed">
                Interface otimizada para celular com todas as funcionalidades do desktop
              </p>
              <div className="space-y-3">
                {mobileFeatures.map((item, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.35, delay: i * 0.08 }}
                    className="flex items-center gap-4 p-3 rounded-xl hover:bg-gray-50 transition-colors duration-200"
                    data-testid={`mobile-feature-${i}`}
                  >
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: "#4a9f910f" }}>
                      <item.icon className="w-5 h-5" style={{ color: "#4a9f91" }} />
                    </div>
                    <span className="text-gray-700 font-medium text-sm md:text-base">{item.text}</span>
                  </motion.div>
                ))}
              </div>
            </AnimatedSection>

            <AnimatedSection className="flex justify-center">
              <div className="relative">
                <div className="absolute -inset-8 rounded-full opacity-30" style={{ background: "radial-gradient(circle, rgba(74,159,145,0.15) 0%, transparent 70%)" }} />
                <div
                  className="relative w-[260px] h-[520px] rounded-[3rem] border-[8px] border-gray-900 p-3 overflow-hidden shadow-2xl"
                  style={{ background: "linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)" }}
                >
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-28 h-7 bg-gray-900 rounded-b-2xl z-10" />

                  <div className="mt-8 space-y-2.5">
                    <div className="h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: "#4a9f91" }}>
                      <span className="text-white text-xs font-bold tracking-wide">VISSMED</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { Icon: Calendar, label: "Agenda" },
                        { Icon: Users, label: "Pacientes" },
                        { Icon: FileText, label: "Prontuário" },
                        { Icon: BarChart3, label: "Dashboard" },
                      ].map(({ Icon, label }, i) => (
                        <div key={i} className="bg-white rounded-lg p-2.5 flex flex-col items-center gap-1 shadow-sm border border-gray-100">
                          <Icon className="w-4 h-4" style={{ color: "#4a9f91" }} />
                          <span className="text-[9px] font-medium text-gray-500">{label}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-center py-2">
                      <div className="w-16 h-16 rounded-full flex items-center justify-center" style={{ border: "2px solid #4a9f91", backgroundColor: "#4a9f9108" }}>
                        <div className="grid grid-cols-3 gap-0.5">
                          {Array.from({ length: 9 }).map((_, i) => (
                            <div key={i} className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: i % 2 === 0 ? "#4a9f91" : "#4a9f9140" }} />
                          ))}
                        </div>
                      </div>
                    </div>

                    {[1, 2, 3].map((_, i) => (
                      <div key={i} className="bg-white rounded-lg p-2 flex items-center gap-2 shadow-sm border border-gray-100">
                        <div className="w-7 h-7 rounded-full" style={{ backgroundColor: "#4a9f910f" }} />
                        <div className="flex-1 space-y-1">
                          <div className="h-1.5 rounded-full bg-gray-200 w-3/4" />
                          <div className="h-1 rounded-full bg-gray-100 w-1/2" />
                        </div>
                        <div className="w-1.5 h-1.5 rounded-full bg-green-400" />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </AnimatedSection>
          </div>
        </div>
      </section>

      {/* ═══════ AI SECTION ═══════ */}
      <section className="py-20 md:py-28" style={{ backgroundColor: "#fafbfc" }}>
        <div className="max-w-5xl mx-auto px-6">
          <AnimatedSection className="text-center mb-16">
            <p className="text-sm font-bold uppercase tracking-[0.2em] mb-4" style={{ color: "#4a9f91" }}>Inteligência Artificial</p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-gray-900" style={jakarta}>
              IA a Serviço da Saúde
            </h2>
            <p className="mt-4 text-gray-500 max-w-lg mx-auto text-base md:text-lg">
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
                  transition={{ duration: 0.4, delay: i * 0.1 }}
                  className="group relative bg-white rounded-2xl p-7 border border-gray-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 text-center overflow-hidden"
                  data-testid={`card-ai-${i}`}
                >
                  <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${card.gradient} flex items-center justify-center mx-auto mb-5 shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                    <card.icon className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="text-base font-bold text-gray-900 mb-2" style={jakarta}>{card.title}</h3>
                  <p className="text-sm text-gray-500 leading-relaxed">{card.description}</p>
                </motion.div>
              ))}
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* ═══════ CTA ═══════ */}
      <section className="py-20 md:py-28 relative overflow-hidden">
        <div className="absolute inset-0" style={{ background: "linear-gradient(160deg, #002926 0%, #004c48 40%, #4a9f91 100%)" }} />
        <div className="absolute inset-0 opacity-5" style={{ backgroundImage: "radial-gradient(circle at 20% 50%, white 1px, transparent 1px), radial-gradient(circle at 80% 80%, white 1px, transparent 1px)", backgroundSize: "60px 60px, 90px 90px" }} />
        <div className="relative z-10 max-w-3xl mx-auto px-6 text-center">
          <AnimatedSection>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white mb-5 leading-tight" style={jakarta}>
              Pronto para transformar<br className="hidden sm:block" /> sua clínica?
            </h2>
            <p className="text-white/60 text-base md:text-lg mb-10 max-w-md mx-auto">
              Comece a usar o Vissmed hoje mesmo e automatize a gestão do seu consultório.
            </p>
            <Link href="/auth">
              <span
                className="inline-flex items-center gap-2 px-10 py-4 rounded-full text-base font-bold transition-all duration-300 cursor-pointer shadow-lg hover:shadow-xl hover:-translate-y-0.5"
                style={{ backgroundColor: "#fff", color: "#004c48" }}
                onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = "#e0f5f2"; }}
                onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = "#fff"; }}
                data-testid="button-cta-access"
              >
                Acessar o Sistema
                <ArrowRight className="w-5 h-5" />
              </span>
            </Link>
          </AnimatedSection>
        </div>
      </section>

      {/* ═══════ FOOTER ═══════ */}
      <footer className="py-10 border-t border-gray-100 bg-white">
        <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: "#4a9f91" }}>
              <span className="text-white text-xs font-black">V</span>
            </div>
            <span className="text-sm text-gray-500">Vissmed - Sistema de Gestão de Clínicas e Consultórios Médicos</span>
          </div>
          <p className="text-gray-400 text-xs">
            &copy; 2026 Vissmed. Todos os direitos reservados.
          </p>
        </div>
      </footer>
    </div>
  );
}

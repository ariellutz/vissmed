import { useRef } from "react";
import { Link } from "wouter";
import { motion, useInView } from "framer-motion";
import logoWhite from "@/assets/vissmed-logo-white.png";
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
  Stethoscope,
  Heart,
  Shield,
  Activity,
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
      "Agenda cont\u00ednua com visualiza\u00e7\u00e3o em linha do tempo. Agendamento em tempo real com verifica\u00e7\u00e3o autom\u00e1tica de conflitos, m\u00faltiplos tipos de atendimento e sistema completo de status.",
  },
  {
    icon: FileText,
    title: "Prontu\u00e1rio Eletr\u00f4nico Completo",
    description:
      "Prontu\u00e1rio m\u00e9dico com hist\u00f3rico completo de consultas. Template especializado para Psicologia com se\u00e7\u00f5es de demanda, avalia\u00e7\u00e3o, rela\u00e7\u00f5es, plano terap\u00eautico e evolu\u00e7\u00e3o.",
  },
  {
    icon: Brain,
    title: "Intelig\u00eancia Artificial",
    description:
      "Grava\u00e7\u00e3o e transcri\u00e7\u00e3o autom\u00e1tica de consultas. A IA analisa e extrai resumo, queixa principal, sintomas, diagn\u00f3stico e tratamento. Acompanhamento de evolu\u00e7\u00e3o psicol\u00f3gica com gr\u00e1ficos visuais.",
  },
  {
    icon: Video,
    title: "Telemedicina",
    description:
      "Videochamadas integradas diretamente no sistema. Pagamento online via PIX e cart\u00e3o. Fluxo completo do agendamento ao prontu\u00e1rio, tudo sem sair da plataforma.",
  },
  {
    icon: MessageSquare,
    title: "WhatsApp 100% Automatizado",
    description:
      "Ap\u00f3s o agendamento, o sistema cuida de tudo. Envia lembretes autom\u00e1ticos configur\u00e1veis, solicita confirma\u00e7\u00e3o ou cancelamento direto no WhatsApp do paciente. Notifica automaticamente quando o paciente n\u00e3o comparece. Tudo sem interven\u00e7\u00e3o manual da equipe.",
  },
  {
    icon: Users,
    title: "Gest\u00e3o de Pacientes",
    description:
      "Cadastro completo com dados pessoais, m\u00e9dicos e conv\u00eanio. Hist\u00f3rico de consultas, frequ\u00eancia, tags e categoriza\u00e7\u00e3o. Notas cl\u00ednicas e acompanhamento cont\u00ednuo.",
  },
  {
    icon: Monitor,
    title: "Painel TV para Sala de Espera",
    description:
      "Display em tempo real da fila de atendimento no televisor da recep\u00e7\u00e3o. Chamada de pacientes pelo painel. Personaliza\u00e7\u00e3o completa de cores, mensagens e informa\u00e7\u00f5es exibidas.",
  },
  {
    icon: Globe,
    title: "Agendamento Online",
    description:
      "P\u00e1gina p\u00fablica para pacientes agendarem sozinhos. Link compartilh\u00e1vel por m\u00e9dico ou cl\u00ednica. Fluxo guiado: tipo de atendimento, especialidade, m\u00e9dico, data/hora e dados do paciente.",
  },
  {
    icon: BarChart3,
    title: "Dashboard e Analytics",
    description:
      "Painel com indicadores em tempo real. Estat\u00edsticas de atendimento, tracking de canais de confirma\u00e7\u00e3o e relat\u00f3rios financeiros detalhados.",
  },
  {
    icon: UserCog,
    title: "Gest\u00e3o de Equipe",
    description:
      "Cadastro de profissionais com especialidades e hor\u00e1rios. Controle de acesso por perfil: master, admin, usu\u00e1rio e m\u00e9dico. Login independente para m\u00e9dicos.",
  },
  {
    icon: Code,
    title: "API REST Completa",
    description:
      "Acesso externo completo ao sistema via API. Integre o Vissmed com qualquer outro sistema da sua cl\u00ednica.",
  },
  {
    icon: Building2,
    title: "Multi-cl\u00ednica",
    description:
      "Suporte a m\u00faltiplas unidades com gest\u00e3o centralizada. Controle todas as suas cl\u00ednicas em um s\u00f3 painel.",
  },
];

const statsItems = [
  { icon: Zap, label: "100% Automatizado" },
  { icon: Wifi, label: "Telemedicina Integrada" },
  { icon: MessageSquare, label: "WhatsApp Autom\u00e1tico" },
  { icon: Brain, label: "Prontu\u00e1rio com IA" },
];

const whatsappSteps = [
  { icon: Calendar, title: "Agendamento criado", subtitle: "Consulta registrada no sistema" },
  { icon: Bell, title: "Lembretes autom\u00e1ticos", subtitle: "48h, 24h, 2h antes" },
  { icon: CheckCircle, title: "Confirma\u00e7\u00e3o pelo paciente", subtitle: "Link direto no WhatsApp" },
  { icon: AlertCircle, title: "N\u00e3o compareceu?", subtitle: "Notifica\u00e7\u00e3o autom\u00e1tica" },
];

const mobileFeatures = [
  { icon: CircleDot, text: "Menu circular intuitivo" },
  { icon: LayoutGrid, text: "Cards de status com a\u00e7\u00f5es r\u00e1pidas" },
  { icon: SlidersHorizontal, text: "Estat\u00edsticas e filtros adaptados" },
  { icon: CalendarDays, text: "Agenda completa na palma da m\u00e3o" },
  { icon: ClipboardList, text: "Prontu\u00e1rio eletr\u00f4nico mobile" },
];

const aiCards = [
  {
    icon: Mic,
    title: "Transcri\u00e7\u00e3o Autom\u00e1tica",
    description: "Grave consultas e receba transcri\u00e7\u00e3o instant\u00e2nea",
  },
  {
    icon: Search,
    title: "An\u00e1lise Inteligente",
    description: "IA extrai resumo, diagn\u00f3stico, sintomas e tratamento",
  },
  {
    icon: TrendingUp,
    title: "Evolu\u00e7\u00e3o Psicol\u00f3gica",
    description: "Gr\u00e1ficos visuais de acompanhamento do paciente",
  },
];

function FloatingIcon({
  icon: Icon,
  className,
  delay = 0,
}: {
  icon: React.ElementType;
  className: string;
  delay?: number;
}) {
  return (
    <motion.div
      className={`absolute ${className}`}
      initial={{ opacity: 0, scale: 0 }}
      animate={{ opacity: 0.15, scale: 1 }}
      transition={{ delay, duration: 1, ease: "easeOut" }}
    >
      <motion.div
        animate={{ y: [0, -12, 0] }}
        transition={{ duration: 4 + delay, repeat: Infinity, ease: "easeInOut" }}
      >
        <Icon className="w-10 h-10 md:w-14 md:h-14 text-white" />
      </motion.div>
    </motion.div>
  );
}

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
        style={{ background: "linear-gradient(135deg, #004c48 0%, #4a9f91 100%)" }}
      >
        {/* Floating icons */}
        <FloatingIcon icon={Stethoscope} className="top-[18%] left-[8%]" delay={0.2} />
        <FloatingIcon icon={Heart} className="top-[25%] right-[10%]" delay={0.5} />
        <FloatingIcon icon={Calendar} className="bottom-[30%] left-[15%]" delay={0.8} />
        <FloatingIcon icon={Shield} className="top-[40%] right-[20%]" delay={1.1} />
        <FloatingIcon icon={Activity} className="bottom-[20%] right-[8%]" delay={1.4} />
        <FloatingIcon icon={Brain} className="top-[60%] left-[5%]" delay={0.6} />
        <FloatingIcon icon={FileText} className="top-[15%] right-[30%]" delay={1.0} />
        <FloatingIcon icon={MessageSquare} className="bottom-[35%] right-[35%]" delay={1.3} />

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
            Gest\u00e3o Inteligente para Cl\u00ednicas e Consult\u00f3rios M\u00e9dicos
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2 }}
            className="mt-6 text-base sm:text-lg md:text-xl text-white/80 max-w-2xl"
          >
            Automatize agendamentos, prontu\u00e1rios, WhatsApp, telemedicina e muito mais. Tudo em uma \u00fanica plataforma.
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
                Come\u00e7ar Agora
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

        {/* Bottom wave */}
        <div className="absolute bottom-0 left-0 right-0">
          <svg viewBox="0 0 1440 100" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full">
            <path
              d="M0 60C240 20 480 80 720 60C960 40 1200 80 1440 50V100H0V60Z"
              fill="white"
            />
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
              Tudo que sua cl\u00ednica precisa em um s\u00f3 lugar
            </h2>
            <p className="mt-4 text-slate-600 max-w-2xl mx-auto text-base md:text-lg">
              Funcionalidades completas para automatizar e otimizar a gest\u00e3o do seu consult\u00f3rio.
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
              Sua equipe n\u00e3o precisa fazer nada. O Vissmed cuida de toda a comunica\u00e7\u00e3o.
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
                Fila de espera inteligente com notifica\u00e7\u00e3o autom\u00e1tica de vagas dispon\u00edveis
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
                Gest\u00e3o Completa no Seu Bolso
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
              Intelig\u00eancia Artificial a Servi\u00e7o da Sa\u00fade
            </h2>
            <p className="mt-4 text-slate-600 max-w-xl mx-auto text-base md:text-lg">
              Tecnologia avan\u00e7ada para otimizar consultas e acompanhamento de pacientes.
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
              Pronto para transformar sua cl\u00ednica?
            </h2>
            <p className="text-white/80 text-base md:text-lg mb-10 max-w-xl mx-auto">
              Comece a usar o Vissmed hoje mesmo e automatize a gest\u00e3o do seu consult\u00f3rio.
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
            Vissmed - Sistema de Gest\u00e3o de Cl\u00ednicas e Consult\u00f3rios M\u00e9dicos
          </p>
          <p className="text-white/40 text-xs">
            &copy; 2026 Vissmed. Todos os direitos reservados.
          </p>
        </div>
      </footer>
    </div>
  );
}

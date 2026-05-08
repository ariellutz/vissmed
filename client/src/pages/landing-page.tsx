import { useRef, useState, useEffect } from "react";
import { Link } from "wouter";
import { motion, useInView, AnimatePresence } from "framer-motion";
import logoPocket from "@/assets/vissmed-pocket-logo.png";
import aiBrainImg from "@/assets/images/ai-brain.png";
import medicalTechImg from "@/assets/images/medical-tech.png";
import whatsappHologramImg from "@/assets/images/whatsapp-hologram.png";
import whatsappAutomationImg from "@/assets/images/whatsapp-automation.png";
import telemedicineHologramImg from "@/assets/images/telemedicine-hologram.png";
import dashboardHologramImg from "@/assets/images/dashboard-hologram.png";
import agendaHologramImg from "@/assets/images/agenda-hologram.png";
import phoneScreen1 from "@assets/001x_1771770249548.png";
import phoneScreen2 from "@assets/002x_1771770249547.png";
import phoneScreen3 from "@assets/003x_1771770249546.png";
import phoneScreen4 from "@assets/004x_1771770249544.png";
import telemedicineSectionImg from "@/assets/images/telemedicine-section.png";
import {
  Calendar, Bell, CheckCircle, AlertCircle, Clock, FileText, Brain, Video,
  MessageSquare, Users, Monitor, Globe, BarChart3, UserCog, Code, Building2,
  Zap, CircleDot, LayoutGrid, SlidersHorizontal, CalendarDays,
  ClipboardList, Mic, Search, TrendingUp, ArrowRight, ChevronRight,
  X, Check, Menu, Shield, Sparkles, CreditCard,
  Fingerprint, FileBadge, Stethoscope, Star, Rocket,
} from "lucide-react";

const TEAL = "#4a9f91";
const TEAL_HOVER = "#5cc4b3";

function AnimatedSection({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-60px" });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 30 }}
      animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
      transition={{ duration: 0.6, ease: "easeOut", delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function AnimatedCounter({ target, suffix = "", prefix = "" }: { target: number; suffix?: string; prefix?: string }) {
  const [count, setCount] = useState(0);
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true });
  useEffect(() => {
    if (!isInView) return;
    let frame: number;
    const duration = 1800;
    const start = performance.now();
    const animate = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.floor(eased * target));
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [isInView, target]);
  return <span ref={ref}>{prefix}{count}{suffix}</span>;
}

function SectionHeader({ eyebrow, title, highlight, subtitle, align = "center" }: { eyebrow: string; title: string; highlight?: string; subtitle?: string; align?: "center" | "left" }) {
  const isCenter = align === "center";
  return (
    <div className={isCenter ? "text-center mb-16 max-w-3xl mx-auto" : "mb-10"}>
      <p className="text-xs font-semibold uppercase tracking-[0.25em] mb-3" style={{ color: TEAL }}>{eyebrow}</p>
      <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        {title}
        {highlight && <> <span style={{ color: TEAL }}>{highlight}</span></>}
      </h2>
      {subtitle && <p className="text-base text-gray-500 leading-relaxed">{subtitle}</p>}
    </div>
  );
}

const features = [
  { icon: Clock, title: "Agenda Inteligente", desc: "Agenda contínua 24h com verificação automática de conflitos, múltiplos tipos de atendimento e status em tempo real.", image: agendaHologramImg, details: ["Linha do tempo contínua de 24 horas com visualização completa", "Verificação automática de conflitos de horário", "Múltiplos tipos de atendimento: presencial, telemedicina, retorno", "Sistema de status em tempo real: agendado, check-in, em atendimento, finalizado", "Integração direta com WhatsApp para confirmações", "Filtro por profissional, especialidade e tipo de atendimento", "Drag and drop para reagendamento rápido"] },
  { icon: FileText, title: "Prontuário Eletrônico", desc: "Prontuário médico com histórico completo. Template especializado para Psicologia com demanda, avaliação, plano terapêutico e evolução.", image: medicalTechImg, details: ["Histórico completo de atendimentos do paciente", "Template especializado para Psicologia: demanda, avaliação, plano terapêutico", "Evolução por sessão com registro detalhado", "Campos personalizáveis por especialidade", "Anexo de arquivos e documentos", "Impressão de receitas e atestados", "Busca rápida no histórico do paciente"] },
  { icon: Brain, title: "Inteligência Artificial", desc: "Transcrição automática de consultas. IA extrai resumo, queixa principal, sintomas, diagnóstico e tratamento automaticamente.", image: aiBrainImg, details: ["Gravação de consultas com transcrição instantânea", "IA extrai automaticamente: resumo, queixa principal, sintomas", "Sugestão automática de diagnóstico e plano de tratamento", "Aplique sugestões da IA direto no prontuário com um clique", "Acompanhamento visual de evolução psicológica", "Gráficos de progresso do paciente ao longo das sessões", "Análise de padrões e tendências no tratamento"] },
  { icon: Video, title: "Telemedicina", desc: "Videochamadas integradas com pagamento online via PIX e cartão. Fluxo completo do agendamento ao prontuário na plataforma.", image: telemedicineHologramImg, details: ["Videochamadas integradas direto na plataforma", "Pagamento online via PIX e cartão de crédito/débito", "Checkout seguro via Stripe com múltiplas opções", "Fluxo completo: agendamento → pagamento → consulta → prontuário", "Sala de espera virtual para o paciente", "Compartilhamento de tela durante a consulta", "Confirmação automática após pagamento aprovado"] },
  { icon: MessageSquare, title: "WhatsApp Automatizado", desc: "Lembretes automáticos configuráveis, confirmação e cancelamento direto no WhatsApp. Tudo sem intervenção manual da equipe.", image: whatsappHologramImg, details: ["Lembretes automáticos configuráveis: 48h, 24h, 2h antes", "Confirmação de consulta pelo paciente via link no WhatsApp", "Cancelamento direto com formulário de motivo", "Fila de espera inteligente com notificação de vagas", "Notificação automática de novo agendamento", "Templates personalizáveis por tipo de mensagem", "Histórico completo de mensagens enviadas"] },
  { icon: Users, title: "Gestão de Pacientes", desc: "Cadastro completo com dados pessoais, médicos e convênio. Histórico de consultas, frequência, tags e categorização.", image: null, details: ["Cadastro completo: dados pessoais, contato, endereço", "Dados médicos e informações de convênio", "Histórico completo de consultas e atendimentos", "Sistema de tags e categorização de pacientes", "Controle de frequência e faltas", "Busca rápida por nome, CPF ou telefone", "Exportação de dados e relatórios"] },
  { icon: Monitor, title: "Painel TV", desc: "Display em tempo real da fila de atendimento na recepção. Chamada de pacientes pelo painel com personalização completa.", image: null, details: ["Display em tempo real na TV da recepção", "Fila de atendimento com status: aguardando e em atendimento", "Chamada de pacientes com destaque visual", "Personalização completa: cores, mensagens, logo", "Privacidade: nomes parcialmente ocultos automaticamente", "Auto-atualização configurável (intervalo de refresh)", "URL pública para qualquer TV com navegador"] },
  { icon: Globe, title: "Agendamento Online", desc: "Página pública para pacientes agendarem sozinhos. Link compartilhável com fluxo guiado completo.", image: null, details: ["Página pública sem necessidade de login", "Fluxo guiado: tipo de atendimento → especialidade → profissional", "Seleção de data e horário com disponibilidade em tempo real", "Cadastro automático de novos pacientes", "Link compartilhável por WhatsApp, e-mail ou redes sociais", "Integração com agenda do profissional", "Confirmação instantânea do agendamento"] },
  { icon: BarChart3, title: "Dashboard", desc: "Painel com indicadores em tempo real, estatísticas de atendimento, tracking de confirmação e relatórios financeiros.", image: dashboardHologramImg, details: ["Indicadores em tempo real de atendimentos do dia", "Estatísticas de agendamentos, confirmações e faltas", "Tracking de canal de confirmação (WhatsApp, manual, online)", "Relatórios financeiros com receita por período", "Gráficos de ocupação por profissional", "Comparativo mensal de desempenho", "Exportação de relatórios em diferentes formatos"] },
  { icon: UserCog, title: "Gestão de Equipe", desc: "Cadastro de profissionais com especialidades e horários. Controle de acesso por perfil com login independente para médicos.", image: null, details: ["Cadastro de profissionais com múltiplas especialidades", "Configuração de horários de trabalho por dia da semana", "Login independente para médicos com acesso restrito", "Perfis de acesso: master, admin, usuário, médico", "Foto e informações profissionais", "Configuração de duração padrão de consulta", "Gestão de tipos de atendimento por profissional"] },
  { icon: Code, title: "API REST", desc: "Acesso externo completo ao sistema via API. Integre o Vissmed com qualquer outro sistema da sua clínica.", image: null, details: ["API REST completa com documentação", "Endpoints para todos os módulos do sistema", "Autenticação segura via token", "Integração com sistemas externos de ERP e faturamento", "Webhooks para eventos do sistema", "Suporte a operações CRUD completas", "Rate limiting e controle de acesso"] },
  { icon: Building2, title: "Multi-clínica", desc: "Suporte a múltiplas unidades com gestão centralizada. Controle todas as suas clínicas em um só painel.", image: null, details: ["Gestão centralizada de múltiplas unidades", "Dashboard consolidado de todas as clínicas", "Configurações independentes por unidade", "Profissionais podem atuar em múltiplas unidades", "Relatórios comparativos entre clínicas", "Repasses financeiros por unidade", "Controle de créditos de mensagem por clínica"] },
];

const timelineSteps = [
  { year: "Problema", title: "Gestão Manual", desc: "Clínicas perdendo horas com agendas de papel, confirmações manuais e prontuários desorganizados.", icon: AlertCircle },
  { year: "Solução", title: "Nasce o Vissmed", desc: "Uma plataforma completa que automatiza 100% da gestão clínica, do agendamento ao prontuário.", icon: Sparkles },
  { year: "IA", title: "Inteligência Artificial", desc: "Transcrição automática de consultas, análise inteligente e sugestões de diagnóstico em tempo real.", icon: Brain },
  { year: "Futuro", title: "Automação Total", desc: "WhatsApp automático, telemedicina integrada, dashboard em tempo real. Zero intervenção manual.", icon: Zap },
];

const stats = [
  { value: 100, suffix: "%", label: "Automatizado" },
  { value: 24, suffix: "h", label: "Agenda Contínua" },
  { value: 12, suffix: "+", label: "Módulos Integrados" },
  { value: 0, suffix: "", label: "Intervenção Manual" },
];

function HeroDashboard() {
  const linePoints = [25, 38, 30, 52, 45, 62, 50, 70, 60, 55, 68, 78, 65, 82, 74, 70, 80, 88, 76, 85];
  const linePath = linePoints.map((p, i) => {
    const x = i * 16;
    const y = 100 - p;
    if (i === 0) return `M${x},${y}`;
    const prevY = 100 - linePoints[i - 1];
    const prevX = (i - 1) * 16;
    return `C${prevX + 8},${prevY} ${x - 8},${y} ${x},${y}`;
  }).join(" ");
  const areaPath = `${linePath} L${(linePoints.length - 1) * 16},100 L0,100 Z`;
  const bars = [{ label: "Seg", h: 55 }, { label: "Ter", h: 72 }, { label: "Qua", h: 40 }, { label: "Qui", h: 85 }, { label: "Sex", h: 65 }, { label: "Sáb", h: 30 }];
  const donutSegs = [{ pct: 55, color: TEAL, label: "Presencial" }, { pct: 25, color: TEAL_HOVER, label: "Telemedicina" }, { pct: 20, color: "#a78bfa", label: "Retorno" }];
  let acc = 0;
  const circ = 2 * Math.PI * 44;

  return (
    <div className="relative w-full bg-white rounded-3xl border border-gray-200 shadow-sm p-6 overflow-hidden" data-testid="hero-dashboard">
      <div className="flex items-start justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ backgroundColor: `${TEAL}15` }}>
            <span className="text-lg font-bold" style={{ color: TEAL, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>24</span>
          </div>
          <div>
            <p className="text-xs text-gray-500 font-medium">Consultas hoje</p>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span className="text-[11px] text-gray-600">18 confirmadas · 4 pendentes</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex flex-col gap-1">
            {donutSegs.map((s, i) => (
              <div key={i} className="flex items-center gap-1.5 text-[10px] text-gray-500">
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: s.color }} />
                {s.label} <span className="font-semibold text-gray-700">{s.pct}%</span>
              </div>
            ))}
          </div>
          <div className="w-[80px] shrink-0">
            <svg viewBox="0 0 110 110" className="w-full h-auto">
              {donutSegs.map((seg, i) => {
                const offset = acc;
                acc += seg.pct;
                const dashLen = (seg.pct / 100) * circ;
                const dashGap = circ - dashLen;
                const dashOffset = -((offset / 100) * circ);
                return (
                  <motion.circle
                    key={i} cx="55" cy="55" r="44" fill="none"
                    stroke={seg.color}
                    strokeWidth="9"
                    strokeDasharray={`${dashLen} ${dashGap}`}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="round"
                    transform="rotate(-90 55 55)"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 1, delay: 0.4 + i * 0.15 }}
                  />
                );
              })}
              <text x="55" y="50" textAnchor="middle" dominantBaseline="middle" fill="#0f172a" fontSize="18" fontWeight="700" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>247</text>
              <text x="55" y="68" textAnchor="middle" dominantBaseline="middle" fill="#94a3b8" fontSize="7">consultas/mês</text>
            </svg>
          </div>
        </div>
      </div>

      <div className="border-t border-gray-100 pt-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] text-gray-500 font-medium">Receita mensal</span>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
            <TrendingUp className="w-3 h-3" /> +18.4%
          </span>
        </div>
        <svg viewBox="0 0 304 110" className="w-full h-auto">
          <defs>
            <linearGradient id="hAreaG" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={TEAL} stopOpacity="0.18" />
              <stop offset="100%" stopColor={TEAL} stopOpacity="0" />
            </linearGradient>
          </defs>
          <motion.path d={areaPath} fill="url(#hAreaG)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 0.6 }} />
          <motion.path d={linePath} fill="none" stroke={TEAL} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.6, delay: 0.6, ease: "easeOut" }} />
          <motion.circle cx={(linePoints.length - 1) * 16} cy={100 - linePoints[linePoints.length - 1]} r="3.5" fill={TEAL}
            initial={{ scale: 0 }} animate={{ scale: [1, 1.2, 1] }} transition={{ scale: { duration: 2, repeat: Infinity }, delay: 2.2 }} />
        </svg>
      </div>

      <div className="grid grid-cols-2 gap-4 mt-6 pt-4 border-t border-gray-100">
        <div>
          <p className="text-xs text-gray-500 font-medium mb-2">Atendimentos / dia</p>
          <div className="flex items-end gap-2 h-[70px]">
            {bars.map((b, i) => (
              <div key={i} className="flex flex-col items-center gap-1 flex-1">
                <motion.div
                  className="w-full rounded-t-sm"
                  style={{ backgroundColor: TEAL }}
                  initial={{ height: 0 }}
                  animate={{ height: b.h }}
                  transition={{ duration: 0.5, delay: 0.9 + i * 0.06 }}
                />
                <span className="text-[9px] text-gray-400">{b.label}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-3">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50">
            <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-white">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
            <div>
              <p className="text-sm font-bold text-gray-900">R$ 48.520</p>
              <p className="text-[10px] text-emerald-700 font-medium">receita do mês</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 rounded-xl" style={{ backgroundColor: `${TEAL}10` }}>
            <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-white">
              <Users className="w-4 h-4" style={{ color: TEAL }} />
            </div>
            <div>
              <p className="text-sm font-bold text-gray-900">1.842</p>
              <p className="text-[10px] font-medium" style={{ color: TEAL }}>pacientes ativos</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const featuresRef = useRef<HTMLDivElement>(null);
  const [selectedFeature, setSelectedFeature] = useState<number | null>(null);
  const [billingAnnual, setBillingAnnual] = useState(true);
  const [phoneScreenIndex, setPhoneScreenIndex] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const phoneScreens = [phoneScreen1, phoneScreen2, phoneScreen3, phoneScreen4];

  useEffect(() => {
    const timer = setInterval(() => setPhoneScreenIndex((p) => (p + 1) % 4), 3000);
    return () => clearInterval(timer);
  }, []);

  const scrollTo = (id: string) => {
    setMobileMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  const navItems = [
    { label: "Funcionalidades", id: "funcionalidades" },
    { label: "História", id: "historia" },
    { label: "WhatsApp", id: "whatsapp" },
    { label: "IA", id: "ia" },
    { label: "Mobile", id: "mobile" },
    { label: "Telemedicina", id: "telemedicina" },
    { label: "Assinatura", id: "assinatura" },
    { label: "Planos", id: "planos" },
  ];

  return (
    <div className="min-h-screen bg-white text-gray-900" style={{ fontFamily: "'Inter', sans-serif" }}>
      {/* NAV */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/85 backdrop-blur-md border-b border-gray-200">
        <div className="max-w-7xl mx-auto flex items-center justify-between px-4 md:px-8 h-16">
          <div className="flex items-center gap-8 min-w-0">
            <img src={logoPocket} alt="Vissmed" className="h-8 w-auto shrink-0" style={{ filter: "invert(1)" }} data-testid="img-logo" />
            <div className="hidden md:flex items-center gap-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => scrollTo(item.id)}
                  className="px-3 py-2 text-xs font-medium text-gray-600 hover:text-gray-900 transition-colors rounded-full whitespace-nowrap"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="hidden md:flex items-center gap-3 shrink-0">
            <button
              onClick={() => scrollTo("cta")}
              className="px-5 py-2 text-xs font-semibold rounded-full border transition-all hover:bg-gray-50"
              style={{ color: TEAL, borderColor: `${TEAL}40` }}
              data-testid="button-contact"
            >
              Fale Conosco
            </button>
            <Link href="/auth">
              <span
                className="inline-block px-5 py-2 text-xs font-semibold text-white rounded-full transition-all cursor-pointer hover:opacity-90"
                style={{ backgroundColor: TEAL }}
                data-testid="button-login"
              >
                Entrar
              </span>
            </Link>
          </div>
          <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="md:hidden text-gray-700 p-2" data-testid="button-mobile-menu">
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </nav>

      {mobileMenuOpen && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="fixed top-16 left-0 right-0 z-50 md:hidden bg-white border-b border-gray-200 shadow-sm"
        >
          <div className="flex flex-col px-6 py-4 gap-1">
            {navItems.map((item) => (
              <button key={item.id} onClick={() => scrollTo(item.id)} className="text-left px-3 py-3 text-sm text-gray-700 hover:text-gray-900 transition-colors">
                {item.label}
              </button>
            ))}
            <div className="border-t border-gray-200 my-2" />
            <button onClick={() => scrollTo("cta")} className="w-full py-3 text-sm font-semibold text-white rounded-full" style={{ backgroundColor: TEAL }}>
              Fale Conosco
            </button>
            <Link href="/auth" onClick={() => setMobileMenuOpen(false)}>
              <span className="block w-full text-center py-3 text-sm font-semibold rounded-full border mt-2 cursor-pointer" style={{ color: TEAL, borderColor: `${TEAL}40` }}>Entrar</span>
            </Link>
          </div>
        </motion.div>
      )}

      <div className="h-16" />

      {/* HERO */}
      <section className="relative overflow-hidden bg-gradient-to-b from-gray-50 to-white">
        <div className="absolute -top-20 -right-20 w-[500px] h-[500px] rounded-full opacity-20 pointer-events-none" style={{ background: `radial-gradient(circle, ${TEAL}, transparent 70%)` }} />
        <div className="relative z-10 max-w-7xl mx-auto px-6 md:px-8 py-16 md:py-24">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            <div>
              <motion.div
                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium mb-6 border"
                style={{ color: TEAL, borderColor: `${TEAL}40`, backgroundColor: `${TEAL}08` }}
              >
                <Sparkles className="w-3.5 h-3.5" /> Plataforma completa para clínicas
              </motion.div>
              <motion.h1
                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.1 }}
                className="text-4xl md:text-6xl font-bold leading-tight text-gray-900 mb-6"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                O futuro da<br />
                <span style={{ color: TEAL }}>gestão clínica</span>
              </motion.h1>
              <motion.p
                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.2 }}
                className="text-base md:text-lg text-gray-600 mb-10 max-w-xl leading-relaxed"
              >
                Plataforma completa com inteligência artificial, automação total via WhatsApp, telemedicina integrada e prontuário eletrônico inteligente. Tudo em um só sistema.
              </motion.p>
              <motion.div
                initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.3 }}
                className="flex flex-col md:flex-row gap-3"
              >
                <button
                  onClick={() => scrollTo("cta")}
                  className="group flex items-center justify-center gap-2 px-8 py-3.5 text-sm font-semibold text-white rounded-full transition-all hover:opacity-90 shadow-sm"
                  style={{ backgroundColor: TEAL }}
                  data-testid="button-start-now"
                >
                  Começar agora
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </button>
                <button
                  onClick={() => featuresRef.current?.scrollIntoView({ behavior: "smooth" })}
                  className="flex items-center justify-center gap-2 px-8 py-3.5 text-sm font-semibold rounded-full border transition-all hover:bg-gray-50"
                  style={{ color: TEAL, borderColor: `${TEAL}50` }}
                  data-testid="button-see-features"
                >
                  Ver funcionalidades
                </button>
              </motion.div>
            </div>
            <motion.div
              initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7, delay: 0.3 }}
              className="hidden md:block"
            >
              <HeroDashboard />
            </motion.div>
          </div>
        </div>
      </section>

      {/* STATS */}
      <section className="relative py-12 md:py-16 bg-white border-y border-gray-200">
        <div className="max-w-6xl mx-auto px-6 md:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((s, i) => (
              <AnimatedSection key={i} delay={i * 0.08}>
                <div className="text-center">
                  <div className="text-3xl md:text-4xl font-bold mb-1" style={{ color: TEAL, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                    <AnimatedCounter target={s.value} suffix={s.suffix} />
                  </div>
                  <p className="text-xs text-gray-500 font-medium">{s.label}</p>
                </div>
              </AnimatedSection>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section ref={featuresRef} id="funcionalidades" className="relative py-20 md:py-28 bg-gray-50">
        <div className="max-w-7xl mx-auto px-6 md:px-8">
          <AnimatedSection>
            <SectionHeader
              eyebrow="Funcionalidades"
              title="Tudo que sua clínica precisa"
              subtitle="12 módulos integrados para automatizar cada etapa do atendimento médico."
            />
          </AnimatedSection>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {features.map((f, i) => (
              <AnimatedSection key={i} delay={(i % 3) * 0.05}>
                <motion.div
                  whileHover={{ y: -3 }}
                  onClick={() => setSelectedFeature(i)}
                  className="bg-white rounded-2xl p-6 h-full flex flex-col cursor-pointer border border-gray-200 hover:border-gray-300 hover:shadow-md transition-all group"
                  data-testid={`card-feature-${i}`}
                >
                  <div className="flex items-start gap-4 mb-4">
                    <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${TEAL}12` }}>
                      <f.icon className="w-5 h-5" style={{ color: TEAL }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-base font-semibold text-gray-900 mb-1" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{f.title}</h3>
                      <p className="text-sm leading-relaxed text-gray-500">{f.desc}</p>
                    </div>
                  </div>
                  <div className="mt-auto flex justify-end">
                    <span className="text-xs font-semibold flex items-center gap-1 transition-colors" style={{ color: TEAL }}>
                      Saiba mais <ChevronRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </motion.div>
              </AnimatedSection>
            ))}
          </div>
        </div>
      </section>

      {/* HISTORY / TIMELINE */}
      <section id="historia" className="relative py-20 md:py-28 bg-white">
        <div className="max-w-5xl mx-auto px-6 md:px-8">
          <AnimatedSection>
            <SectionHeader eyebrow="Nossa história" title="Do problema à revolução" subtitle="Como o Vissmed está transformando a gestão de clínicas e consultórios no Brasil." />
          </AnimatedSection>
          <div className="relative">
            <div className="absolute left-1/2 top-0 bottom-0 w-px -translate-x-1/2 hidden md:block bg-gray-200" />
            {timelineSteps.map((step, i) => (
              <AnimatedSection key={i} delay={i * 0.1}>
                <div className={`flex flex-col md:flex-row items-center gap-8 mb-14 last:mb-0 ${i % 2 === 1 ? "md:flex-row-reverse" : ""}`}>
                  <div className={`flex-1 ${i % 2 === 1 ? "md:text-right" : ""}`}>
                    <span className="text-xs font-semibold uppercase tracking-wider mb-2 inline-block" style={{ color: TEAL }}>{step.year}</span>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{step.title}</h3>
                    <p className="text-sm text-gray-600 leading-relaxed">{step.desc}</p>
                  </div>
                  <div className="relative z-10">
                    <div className="w-14 h-14 rounded-full flex items-center justify-center shadow-md" style={{ backgroundColor: TEAL }}>
                      <step.icon className="w-6 h-6 text-white" />
                    </div>
                  </div>
                  <div className="flex-1" />
                </div>
              </AnimatedSection>
            ))}
          </div>
        </div>
      </section>

      {/* WHATSAPP */}
      <section id="whatsapp" className="relative py-20 md:py-28 bg-gray-50">
        <div className="max-w-6xl mx-auto px-6 md:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-14 items-center">
            <AnimatedSection>
              <p className="text-xs font-semibold uppercase tracking-[0.25em] mb-3 text-emerald-600">WhatsApp</p>
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-5" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Automação 100% sem intervenção humana
              </h2>
              <p className="text-base text-gray-600 mb-8 leading-relaxed">
                Lembretes, confirmações e cancelamentos acontecem automaticamente. Sua equipe não precisa fazer absolutamente nada.
              </p>
              <div className="space-y-3">
                {[
                  { icon: Calendar, title: "Agendamento criado", desc: "Consulta registrada no sistema" },
                  { icon: Bell, title: "Lembretes automáticos", desc: "48h, 24h e 2h antes da consulta" },
                  { icon: CheckCircle, title: "Confirmação pelo paciente", desc: "Link direto no WhatsApp" },
                  { icon: AlertCircle, title: "Fila de espera inteligente", desc: "Notificação automática de vagas" },
                ].map((step, i) => (
                  <div key={i} className="flex items-center gap-4 p-4 rounded-xl bg-white border border-gray-200" data-testid={`whatsapp-step-${i}`}>
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 bg-emerald-50">
                      <step.icon className="w-5 h-5 text-emerald-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-semibold text-gray-900">{step.title}</h4>
                      <p className="text-xs text-gray-500 mt-0.5">{step.desc}</p>
                    </div>
                    <span className="text-xs font-semibold text-emerald-600 tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                  </div>
                ))}
              </div>
            </AnimatedSection>
            <AnimatedSection delay={0.15}>
              <div className="flex justify-center">
                <motion.img
                  src={whatsappAutomationImg}
                  alt="WhatsApp Automation"
                  className="w-[360px] md:w-[440px]"
                  animate={{ y: [0, -10, 0] }}
                  transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
                />
              </div>
            </AnimatedSection>
          </div>
        </div>
      </section>

      {/* AI SECTION */}
      <section id="ia" className="relative py-20 md:py-28 bg-white">
        <div className="max-w-6xl mx-auto px-6 md:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-14 items-center">
            <AnimatedSection>
              <div className="flex justify-center">
                <motion.img
                  src={aiBrainImg}
                  alt="AI Brain"
                  className="w-[360px] md:w-[460px]"
                  animate={{ y: [0, -10, 0] }}
                  transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                />
              </div>
            </AnimatedSection>
            <AnimatedSection delay={0.15}>
              <p className="text-xs font-semibold uppercase tracking-[0.25em] mb-3" style={{ color: TEAL }}>Inteligência Artificial</p>
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-5" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                IA que entende medicina
              </h2>
              <p className="text-base text-gray-600 mb-8 leading-relaxed">
                Grave consultas e deixe a inteligência artificial fazer o resto. Transcrição, análise, diagnóstico e plano de tratamento — tudo automático.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  { icon: Mic, title: "Transcrição", desc: "Gravação instantânea" },
                  { icon: Search, title: "Análise", desc: "Extração inteligente" },
                  { icon: TrendingUp, title: "Evolução", desc: "Gráficos de progresso" },
                ].map((card, i) => (
                  <div key={i} className="bg-white rounded-xl p-5 text-center border border-gray-200 hover:border-gray-300 hover:shadow-sm transition-all" data-testid={`card-ai-${i}`}>
                    <div className="w-12 h-12 rounded-xl mx-auto mb-3 flex items-center justify-center" style={{ backgroundColor: `${TEAL}12` }}>
                      <card.icon className="w-5 h-5" style={{ color: TEAL }} />
                    </div>
                    <h4 className="text-sm font-semibold text-gray-900 mb-1">{card.title}</h4>
                    <p className="text-xs text-gray-500">{card.desc}</p>
                  </div>
                ))}
              </div>
            </AnimatedSection>
          </div>
        </div>
      </section>

      {/* MOBILE */}
      <section id="mobile" className="relative py-20 md:py-28 bg-gray-50">
        <div className="max-w-6xl mx-auto px-6 md:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-14 items-center">
            <AnimatedSection>
              <p className="text-xs font-semibold uppercase tracking-[0.25em] mb-3" style={{ color: TEAL }}>Mobile</p>
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-5" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Gestão completa no seu bolso
              </h2>
              <p className="text-base text-gray-600 mb-8 leading-relaxed">
                Interface otimizada para celular com todas as funcionalidades do desktop. Gerencie sua clínica de qualquer lugar.
              </p>
              <div className="space-y-2">
                {[
                  { icon: CircleDot, text: "Menu circular intuitivo" },
                  { icon: LayoutGrid, text: "Cards de status com ações rápidas" },
                  { icon: SlidersHorizontal, text: "Estatísticas e filtros adaptados" },
                  { icon: CalendarDays, text: "Agenda completa na palma da mão" },
                  { icon: ClipboardList, text: "Prontuário eletrônico mobile" },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3 py-3 px-4 rounded-xl bg-white border border-gray-200" data-testid={`mobile-feature-${i}`}>
                    <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${TEAL}12` }}>
                      <item.icon className="w-4 h-4" style={{ color: TEAL }} />
                    </div>
                    <span className="text-sm font-medium text-gray-700">{item.text}</span>
                  </div>
                ))}
              </div>
            </AnimatedSection>
            <AnimatedSection className="flex justify-center" delay={0.15}>
              <div className="relative">
                <div className="relative w-[260px] h-[520px] rounded-[2.5rem] border-[6px] overflow-hidden bg-black border-gray-200 shadow-xl">
                  <div className="h-7 flex items-center justify-between px-5 pt-1 bg-black">
                    <span className="text-[8px] text-white/60 font-medium">9:41</span>
                  </div>
                  <div className="relative overflow-hidden" style={{ height: "calc(100% - 60px)" }}>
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
                  <div className="h-8 flex items-center justify-center bg-black">
                    <div className="flex items-center gap-1.5">
                      {phoneScreens.map((_, i) => (
                        <div key={i} className="w-2 h-2 rounded-full transition-colors duration-300" style={{ backgroundColor: phoneScreenIndex === i ? TEAL : "rgba(255,255,255,0.25)" }} />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </AnimatedSection>
          </div>
        </div>
      </section>

      {/* TELEMEDICINE */}
      <section id="telemedicina" className="relative py-20 md:py-28 bg-white">
        <div className="max-w-6xl mx-auto px-6 md:px-8">
          <AnimatedSection>
            <SectionHeader
              eyebrow="Telemedicina"
              title="Consultas a distância,"
              highlight="sem limites"
              subtitle="Videochamada integrada com pagamento online, prontuário em tempo real e lembretes automáticos. Do agendamento à prescrição, tudo em uma única plataforma."
            />
          </AnimatedSection>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-14 items-center mb-16">
            <AnimatedSection>
              <div className="flex justify-center">
                <motion.img
                  src={telemedicineSectionImg}
                  alt="Telemedicina Vissmed"
                  className="w-[380px] md:w-[480px]"
                  animate={{ y: [0, -10, 0] }}
                  transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
                />
              </div>
            </AnimatedSection>
            <AnimatedSection delay={0.15}>
              <div className="space-y-4">
                {[
                  { icon: Globe, title: "Agendamento online", desc: "O paciente escolhe médico, especialidade e horário pelo link público. Sem ligações, sem espera." },
                  { icon: CreditCard, title: "Pagamento integrado", desc: "PIX ou cartão de crédito via Stripe. Pagamento confirmado automaticamente antes da consulta." },
                  { icon: Video, title: "Videochamada no sistema", desc: "Médico e paciente se conectam direto na plataforma. Prontuário aberto ao lado para registro em tempo real." },
                  { icon: FileText, title: "Prontuário automático", desc: "Evolução, prescrições, exames e diagnósticos registrados durante a chamada. Tudo salvo automaticamente." },
                  { icon: Brain, title: "IA na teleconsulta", desc: "Transcrição automática da consulta com análise inteligente. Sugestões de diagnóstico em segundos." },
                  { icon: Bell, title: "Lembretes automáticos", desc: "WhatsApp envia lembretes 48h, 24h e 2h antes. O paciente nunca esquece da consulta." },
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-4" data-testid={`tele-feature-${i}`}>
                    <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${TEAL}12` }}>
                      <item.icon className="w-5 h-5" style={{ color: TEAL }} />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-gray-900 mb-1">{item.title}</h4>
                      <p className="text-sm text-gray-500 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </AnimatedSection>
          </div>

          <AnimatedSection delay={0.2}>
            <div className="rounded-2xl p-8 md:p-10 bg-gray-50 border border-gray-200">
              <h3 className="text-xl md:text-2xl font-bold text-gray-900 mb-3 text-center" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Fluxo completo da teleconsulta
              </h3>
              <p className="text-sm text-gray-500 text-center mb-10 max-w-xl mx-auto">
                Do primeiro clique ao prontuário finalizado — veja como cada etapa funciona de forma integrada.
              </p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                {[
                  { step: "01", label: "Agendamento", desc: "Paciente escolhe horário online", icon: Calendar },
                  { step: "02", label: "Pagamento", desc: "PIX ou cartão via Stripe", icon: CreditCard },
                  { step: "03", label: "Videochamada", desc: "Consulta com prontuário ao vivo", icon: Video },
                  { step: "04", label: "Prontuário", desc: "Registro completo e automático", icon: FileText },
                ].map((item, i) => (
                  <div key={i} className="text-center" data-testid={`tele-step-${i}`}>
                    <div className="w-14 h-14 rounded-2xl mx-auto mb-3 flex items-center justify-center bg-white border border-gray-200">
                      <item.icon className="w-6 h-6" style={{ color: TEAL }} />
                    </div>
                    <span className="text-[10px] font-bold tracking-widest block mb-1" style={{ color: TEAL }}>{item.step}</span>
                    <h4 className="text-sm font-semibold text-gray-900 mb-1">{item.label}</h4>
                    <p className="text-xs text-gray-500">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* DIGITAL SIGNATURE */}
      <section id="assinatura" className="relative py-20 md:py-28 bg-gray-50">
        <div className="max-w-6xl mx-auto px-6 md:px-8">
          <AnimatedSection>
            <SectionHeader
              eyebrow="Documentação clínica"
              title="Assinatura digital"
              highlight="integrada"
              subtitle="Emita e assine documentos médicos com validade jurídica diretamente pelo sistema. Sem impressão, sem carimbo, sem complicação."
            />
          </AnimatedSection>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-14 items-start">
            <AnimatedSection>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] mb-5" style={{ color: TEAL }}>Documentos suportados</p>
              <div className="space-y-3">
                {[
                  { icon: ClipboardList, title: "Receitas e prescrições", desc: "Receita simples, controle especial e uso contínuo. Geradas a partir do prontuário com assinatura digital válida." },
                  { icon: FileText, title: "Atestados médicos", desc: "Atestado de comparecimento, afastamento e declarações diversas. Prontos para download pelo paciente." },
                  { icon: Search, title: "Pedidos de exames", desc: "Exames laboratoriais, de imagem e complementares. Vinculados ao prontuário com rastreabilidade." },
                  { icon: FileBadge, title: "Laudos e relatórios", desc: "Relatórios para convênios, seguradoras e encaminhamentos. Formatados automaticamente." },
                  { icon: Stethoscope, title: "Encaminhamentos", desc: "Encaminhamento para especialistas com histórico clínico, exames e diagnóstico do paciente." },
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-4 p-4 rounded-xl bg-white border border-gray-200" data-testid={`sig-doc-${i}`}>
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${TEAL}12` }}>
                      <item.icon className="w-5 h-5" style={{ color: TEAL }} />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-gray-900 mb-1">{item.title}</h4>
                      <p className="text-sm text-gray-500 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </AnimatedSection>
            <AnimatedSection delay={0.15}>
              <div className="space-y-5">
                <div className="rounded-2xl p-7 bg-white border border-gray-200">
                  <div className="flex items-center gap-3 mb-5">
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${TEAL}12` }}>
                      <Fingerprint className="w-5 h-5" style={{ color: TEAL }} />
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Como funciona</h3>
                  </div>
                  <div className="space-y-4">
                    {[
                      "O médico preenche o prontuário normalmente durante a consulta",
                      "O sistema gera o documento automaticamente com os dados clínicos",
                      "O médico revisa e assina digitalmente com um clique",
                      "O paciente acessa e baixa o documento pelo sistema",
                    ].map((text, i) => (
                      <div key={i} className="flex items-start gap-4" data-testid={`sig-step-${i}`}>
                        <span className="text-xs font-bold tracking-wider mt-0.5 flex-shrink-0 tabular-nums" style={{ color: TEAL }}>{String(i + 1).padStart(2, "0")}</span>
                        <p className="text-sm text-gray-600 leading-relaxed">{text}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl p-5 bg-white border border-gray-200">
                  <div className="flex items-center gap-3 mb-2">
                    <Shield className="w-5 h-5" style={{ color: TEAL }} />
                    <h4 className="text-sm font-semibold text-gray-900">Certificado ICP-Brasil</h4>
                  </div>
                  <p className="text-sm text-gray-500 leading-relaxed">
                    Suporte para certificados digitais A1 e A3 com validade jurídica plena. Assinatura conforme padrões CFM e Lei 14.063/2020.
                  </p>
                </div>
              </div>
            </AnimatedSection>
          </div>
        </div>
      </section>

      {/* PLANOS */}
      <section id="planos" className="relative py-20 md:py-28 bg-white">
        <div className="max-w-6xl mx-auto px-6 md:px-8">
          <AnimatedSection>
            <SectionHeader
              eyebrow="Planos"
              title="Escolha o plano"
              highlight="ideal"
              subtitle="Todos os planos incluem agenda, prontuário, gestão de pacientes e painel TV. Escale conforme sua clínica cresce."
            />
          </AnimatedSection>

          <AnimatedSection delay={0.1}>
            <div className="flex items-center justify-center gap-3 mb-10">
              <span className={`text-sm font-medium ${!billingAnnual ? "text-gray-900" : "text-gray-400"}`}>Mensal</span>
              <button
                onClick={() => setBillingAnnual(!billingAnnual)}
                className="relative w-14 h-7 rounded-full transition-all"
                style={{ backgroundColor: billingAnnual ? TEAL : "#e5e7eb" }}
                data-testid="toggle-billing"
              >
                <motion.div className="absolute top-1 w-5 h-5 rounded-full bg-white shadow" animate={{ left: billingAnnual ? 32 : 4 }} transition={{ duration: 0.2 }} />
              </button>
              <span className={`text-sm font-medium ${billingAnnual ? "text-gray-900" : "text-gray-400"}`}>Anual</span>
              {billingAnnual && (
                <span className="text-[10px] font-bold px-2.5 py-1 rounded-full text-white" style={{ backgroundColor: TEAL }}>
                  Economize até 22%
                </span>
              )}
            </div>
          </AnimatedSection>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { name: "Básico", desc: "Consultórios e clínicas pequenas", priceMonthly: 197, priceAnnual: 167, discount: 15, popular: false, icon: Zap, features: [
                { text: "Até 3 profissionais", included: true }, { text: "2 usuários admin", included: true }, { text: "Pacientes ilimitados", included: true }, { text: "Agendamentos ilimitados", included: true }, { text: "Prontuário geral", included: true }, { text: "50 créditos IA/mês", included: true }, { text: "100 créditos WhatsApp/mês", included: true }, { text: "Fila de espera", included: true }, { text: "Agendamento online público", included: true }, { text: "Painel TV", included: true }, { text: "Até 5 convênios", included: true }, { text: "Telemedicina", included: false }, { text: "Pagamento online (Stripe)", included: false }, { text: "API REST v1", included: false }, { text: "IA Psicologia", included: false },
              ] },
              { name: "Premium", desc: "Clínicas médias com automação completa", priceMonthly: 397, priceAnnual: 327, discount: 18, popular: true, icon: Star, features: [
                { text: "Até 10 profissionais", included: true }, { text: "5 usuários admin", included: true }, { text: "Pacientes ilimitados", included: true }, { text: "Agendamentos ilimitados", included: true }, { text: "Prontuário geral + Psicologia", included: true }, { text: "500 créditos IA/mês", included: true }, { text: "500 créditos WhatsApp/mês", included: true }, { text: "Fila de espera", included: true }, { text: "Agendamento online público", included: true }, { text: "Painel TV", included: true }, { text: "Até 20 convênios", included: true }, { text: "Telemedicina integrada", included: true }, { text: "Pagamento online (PIX, Cartão, Apple/Google Pay)", included: true }, { text: "API REST v1 (2 API Keys)", included: true }, { text: "IA Psicologia + Chat por voz", included: true }, { text: "Assinatura digital", included: true }, { text: "Lembretes automáticos", included: true }, { text: "Suporte WhatsApp 24h", included: true },
              ] },
              { name: "Enterprise", desc: "Clínicas grandes e redes multi-unidade", priceMonthly: 697, priceAnnual: 547, discount: 22, popular: false, icon: Rocket, features: [
                { text: "Profissionais ilimitados", included: true }, { text: "Usuários admin ilimitados", included: true }, { text: "Pacientes ilimitados", included: true }, { text: "Agendamentos ilimitados", included: true }, { text: "Prontuário completo + Templates", included: true }, { text: "2.000 créditos IA/mês", included: true }, { text: "2.000 créditos WhatsApp/mês", included: true }, { text: "Tudo do Premium +", included: true }, { text: "Convênios ilimitados", included: true }, { text: "API Keys ilimitadas", included: true }, { text: "Dashboard multi-unidade", included: true }, { text: "Repasses automatizados", included: true }, { text: "Text-to-Speech (narração IA)", included: true }, { text: "Suporte prioritário (SLA 4h)", included: true }, { text: "Onboarding + treinamento incluso", included: true }, { text: "Customizações sob consulta", included: true },
              ] },
            ].map((plan, i) => (
              <AnimatedSection key={i} delay={i * 0.1}>
                <div
                  className={`rounded-2xl h-full flex flex-col bg-white transition-all ${plan.popular ? "border-2 shadow-lg" : "border border-gray-200 hover:border-gray-300"}`}
                  style={plan.popular ? { borderColor: TEAL } : undefined}
                  data-testid={`card-plan-${plan.name.toLowerCase()}`}
                >
                  {plan.popular && (
                    <div className="text-center py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white rounded-t-2xl" style={{ backgroundColor: TEAL }}>
                      Mais popular
                    </div>
                  )}
                  <div className="p-7 flex-1 flex flex-col">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${TEAL}12` }}>
                        <plan.icon className="w-5 h-5" style={{ color: TEAL }} />
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{plan.name}</h3>
                        <p className="text-xs text-gray-500">{plan.desc}</p>
                      </div>
                    </div>
                    <div className="my-6">
                      <div className="flex items-end gap-1">
                        <span className="text-sm text-gray-500">R$</span>
                        <motion.span
                          key={billingAnnual ? "annual" : "monthly"}
                          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                          className="text-4xl font-bold text-gray-900"
                          style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                        >
                          {billingAnnual ? plan.priceAnnual : plan.priceMonthly}
                        </motion.span>
                        <span className="text-sm text-gray-500 mb-1">/mês</span>
                      </div>
                      {billingAnnual && (
                        <div className="mt-1 flex items-center gap-2">
                          <span className="text-xs text-gray-400 line-through">R$ {plan.priceMonthly}/mês</span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ color: TEAL, backgroundColor: `${TEAL}15` }}>
                            -{plan.discount}%
                          </span>
                        </div>
                      )}
                      {billingAnnual && (
                        <p className="text-xs text-gray-400 mt-1">
                          R$ {(plan.priceAnnual * 12).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}/ano
                        </p>
                      )}
                    </div>
                    <div className="flex-1 space-y-2.5 mb-6">
                      {plan.features.map((f, fi) => (
                        <div key={fi} className="flex items-start gap-2.5">
                          {f.included ? (
                            <Check className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: TEAL }} />
                          ) : (
                            <X className="w-4 h-4 flex-shrink-0 mt-0.5 text-gray-300" />
                          )}
                          <span className={`text-sm leading-relaxed ${f.included ? "text-gray-700" : "text-gray-400"}`}>{f.text}</span>
                        </div>
                      ))}
                    </div>
                    <button
                      onClick={() => scrollTo("cta")}
                      className={`w-full py-3 text-sm font-semibold rounded-full transition-all ${plan.popular ? "text-white hover:opacity-90 shadow-sm" : "border hover:bg-gray-50"}`}
                      style={plan.popular ? { backgroundColor: TEAL } : { color: TEAL, borderColor: `${TEAL}50` }}
                      data-testid={`button-plan-${plan.name.toLowerCase()}`}
                    >
                      Começar agora
                    </button>
                  </div>
                </div>
              </AnimatedSection>
            ))}
          </div>

          <AnimatedSection delay={0.3}>
            <div className="mt-12 text-center">
              <p className="text-sm text-gray-500 mb-4">Precisa de mais créditos? Compre pacotes avulsos a qualquer momento.</p>
              <div className="flex flex-wrap justify-center gap-3">
                {[
                  { label: "+100 créditos IA", price: "R$ 49,90" },
                  { label: "+200 créditos WhatsApp", price: "R$ 39,90" },
                  { label: "Profissional adicional", price: "a partir de R$ 29,90/mês" },
                ].map((addon, i) => (
                  <div key={i} className="flex items-center gap-2 px-4 py-2 rounded-full text-xs border border-gray-200 bg-white" data-testid={`addon-${i}`}>
                    <span className="text-gray-600">{addon.label}</span>
                    <span className="font-semibold" style={{ color: TEAL }}>{addon.price}</span>
                  </div>
                ))}
              </div>
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* SECURITY */}
      <section className="relative py-20 md:py-28 bg-gray-50">
        <div className="max-w-6xl mx-auto px-6 md:px-8">
          <AnimatedSection>
            <SectionHeader
              eyebrow="Infraestrutura"
              title="Segurança, controle e"
              highlight="escalabilidade"
              subtitle="Por trás de cada funcionalidade, uma infraestrutura robusta que garante a proteção dos dados, o controle total e o crescimento da sua operação."
            />
          </AnimatedSection>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-10">
            {[
              { icon: Building2, title: "Multi-clínica", desc: "Gerencie múltiplas unidades com um único painel master. Cada clínica tem seus dados isolados, mas você acompanha tudo de um lugar só." },
              { icon: Shield, title: "Segurança total", desc: "Dados criptografados, sessões protegidas e controle de acesso por função. Médicos só veem o que precisam." },
              { icon: Monitor, title: "Painel TV", desc: "Tela de chamada para a recepção. Exibe a fila de atendimento em tempo real com nomes protegidos por privacidade." },
              { icon: Users, title: "Fila de espera", desc: "Quando um paciente cancela, o sistema notifica automaticamente via WhatsApp quem está na fila." },
              { icon: CreditCard, title: "Créditos de paciente", desc: "Consultas canceladas com pagamento geram crédito automático. O paciente usa o saldo em futuros agendamentos." },
              { icon: UserCog, title: "Controle de acesso", desc: "4 níveis de permissão: master, admin, usuário e médico. Cada perfil vê apenas os módulos autorizados." },
            ].map((item, i) => (
              <AnimatedSection key={i} delay={(i % 3) * 0.08}>
                <div className="bg-white rounded-2xl p-6 h-full border border-gray-200 hover:border-gray-300 hover:shadow-sm transition-all" data-testid={`infra-card-${i}`}>
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-4" style={{ backgroundColor: `${TEAL}12` }}>
                    <item.icon className="w-5 h-5" style={{ color: TEAL }} />
                  </div>
                  <h3 className="text-base font-semibold text-gray-900 mb-2" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{item.title}</h3>
                  <p className="text-sm text-gray-500 leading-relaxed">{item.desc}</p>
                </div>
              </AnimatedSection>
            ))}
          </div>
          <AnimatedSection delay={0.3}>
            <div className="rounded-2xl p-8 md:p-10 bg-white border border-gray-200">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
                {[
                  { value: "256", suffix: "-bit", label: "Criptografia AES" },
                  { value: "99.9", suffix: "%", label: "Uptime garantido" },
                  { value: "4", suffix: "", label: "Níveis de acesso" },
                  { value: "24", suffix: "/7", label: "Monitoramento" },
                ].map((stat, i) => (
                  <div key={i} data-testid={`infra-stat-${i}`}>
                    <div className="text-2xl md:text-3xl font-bold mb-1" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", color: TEAL }}>
                      {stat.value}<span className="text-lg">{stat.suffix}</span>
                    </div>
                    <p className="text-xs text-gray-500 font-medium">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* CTA */}
      <section id="cta" className="relative py-20 md:py-28 bg-white border-t border-gray-200">
        <div className="max-w-5xl mx-auto px-6 md:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            <AnimatedSection>
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-5" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Pronto para o <span style={{ color: TEAL }}>futuro</span>?
              </h2>
              <p className="text-base text-gray-600 mb-8 leading-relaxed">
                Comece a usar o Vissmed hoje e automatize completamente a gestão do seu consultório com inteligência artificial.
              </p>
              <Link href="/auth">
                <span
                  className="inline-flex items-center gap-2 px-8 py-3.5 text-sm font-semibold text-white rounded-full transition-all cursor-pointer hover:opacity-90 shadow-sm"
                  style={{ backgroundColor: TEAL }}
                  data-testid="button-cta-access"
                >
                  Acessar o sistema
                  <ArrowRight className="w-4 h-4" />
                </span>
              </Link>
            </AnimatedSection>

            <AnimatedSection delay={0.15}>
              <div className="rounded-2xl p-7 bg-gray-50 border border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900 mb-5" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Fale conosco
                </h3>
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
                  <input name="ctaName" type="text" required placeholder="Seu nome" className="w-full px-4 py-3 rounded-xl text-sm bg-white border border-gray-200 text-gray-900 placeholder-gray-400 outline-none focus:border-[#4a9f91] transition-colors" data-testid="input-cta-name" />
                  <input name="ctaEmail" type="email" required placeholder="Seu e-mail" className="w-full px-4 py-3 rounded-xl text-sm bg-white border border-gray-200 text-gray-900 placeholder-gray-400 outline-none focus:border-[#4a9f91] transition-colors" data-testid="input-cta-email" />
                  <input name="ctaClinic" type="text" placeholder="Nome da clínica" className="w-full px-4 py-3 rounded-xl text-sm bg-white border border-gray-200 text-gray-900 placeholder-gray-400 outline-none focus:border-[#4a9f91] transition-colors" data-testid="input-cta-clinic" />
                  <textarea name="ctaMessage" required placeholder="Sua mensagem" rows={3} className="w-full px-4 py-3 rounded-xl text-sm bg-white border border-gray-200 text-gray-900 placeholder-gray-400 outline-none focus:border-[#4a9f91] transition-colors resize-none" data-testid="input-cta-message" />
                  <button
                    type="submit"
                    className="w-full flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white rounded-full transition-all hover:opacity-90 shadow-sm"
                    style={{ backgroundColor: TEAL }}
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

      {/* FOOTER */}
      <footer className="py-10 bg-gray-50 border-t border-gray-200">
        <div className="max-w-7xl mx-auto px-6 md:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img src={logoPocket} alt="Vissmed" className="h-7 w-auto" style={{ filter: "invert(1)" }} />
              <span className="text-xs text-gray-500">Sistema de gestão de clínicas e consultórios médicos</span>
            </div>
            <p className="text-xs text-gray-400">&copy; 2026 Vissmed. Todos os direitos reservados.</p>
          </div>
        </div>
      </footer>

      {/* FEATURE MODAL */}
      <AnimatePresence>
        {selectedFeature !== null && (() => {
          const f = features[selectedFeature];
          const Icon = f.icon;
          return (
            <motion.div
              key="modal-overlay"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-[60] flex items-center justify-center p-4"
              onClick={() => setSelectedFeature(null)}
            >
              <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 10 }}
                transition={{ duration: 0.25 }}
                className="relative w-full max-w-lg max-h-[85vh] flex flex-col rounded-2xl overflow-hidden bg-white border border-gray-200 shadow-xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="shrink-0 px-6 py-5 flex items-center justify-between border-b border-gray-200">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${TEAL}12` }}>
                      <Icon className="w-5 h-5" style={{ color: TEAL }} />
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{f.title}</h3>
                  </div>
                  <button onClick={() => setSelectedFeature(null)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-gray-100 transition-colors cursor-pointer" data-testid="button-close-modal">
                    <X className="w-4 h-4 text-gray-500" />
                  </button>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
                  {f.image && (
                    <div className="flex justify-center mb-6">
                      <img src={f.image} alt={f.title} className="w-32 h-32 object-contain" />
                    </div>
                  )}
                  <p className="text-sm leading-relaxed text-gray-600 mb-6">{f.desc}</p>
                  <div className="space-y-3">
                    {f.details.map((detail, di) => (
                      <div key={di} className="flex items-start gap-3">
                        <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ backgroundColor: `${TEAL}15` }}>
                          <Check className="w-3 h-3" style={{ color: TEAL }} />
                        </div>
                        <span className="text-sm text-gray-700 leading-relaxed">{detail}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="shrink-0 px-6 py-4 border-t border-gray-200">
                  <button
                    onClick={() => setSelectedFeature(null)}
                    className="w-full py-3 text-sm font-semibold text-white rounded-full transition-all hover:opacity-90"
                    style={{ backgroundColor: TEAL }}
                  >
                    Fechar
                  </button>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
}

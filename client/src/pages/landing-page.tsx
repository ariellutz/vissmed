import { useRef, useState, useEffect, useId } from "react";
import { Link } from "wouter";
import { motion, useInView, AnimatePresence } from "framer-motion";
import logoPocket from "@/assets/vissmed-pocket-logo.png";
import aiBrainImg from "@/assets/images/ai-brain.png";
import medicalTechImg from "@/assets/images/medical-tech.png";
import mobileHologramImg from "@/assets/images/mobile-hologram.png";
import whatsappHologramImg from "@/assets/images/whatsapp-hologram.png";
import whatsappAutomationImg from "@/assets/images/whatsapp-automation.png";
import telemedicineHologramImg from "@/assets/images/telemedicine-hologram.png";
import dashboardHologramImg from "@/assets/images/dashboard-hologram.png";
import agendaHologramImg from "@/assets/images/agenda-hologram.png";
import ctaVideo from "@assets/0_Brain_Medical_1920x1080_1771771353082.mp4";
import phoneScreen1 from "@assets/001x_1771770249548.png";
import phoneScreen2 from "@assets/002x_1771770249547.png";
import phoneScreen3 from "@assets/003x_1771770249546.png";
import phoneScreen4 from "@assets/004x_1771770249544.png";
import {
  Calendar, Bell, CheckCircle, AlertCircle, Clock, FileText, Brain, Video,
  MessageSquare, Users, Monitor, Globe, BarChart3, UserCog, Code, Building2,
  Zap, Wifi, Smartphone, CircleDot, LayoutGrid, SlidersHorizontal, CalendarDays,
  ClipboardList, Mic, Search, TrendingUp, ArrowRight, ChevronRight, ChevronLeft,
  Play, X, Check, Menu, Shield, Sparkles, Activity, Database, CreditCard,
  Volume2, Pause, PenTool, Fingerprint, FileBadge, Stamp, Stethoscope, Star, Rocket,
} from "lucide-react";
import whatsappAudioFile from "@/assets/whatsapp-automation-explainer.mp3";
import aiAudioFile from "@/assets/ai-explainer.mp3";
import historyAudioFile from "@/assets/history-explainer.mp3";
import mobileAudioFile from "@/assets/mobile-explainer.mp3";
import telemedicineAudioFile from "@/assets/telemedicine-explainer.mp3";
import signatureAudioFile from "@/assets/signature-explainer.mp3";
import telemedicineSectionImg from "@/assets/images/telemedicine-section.png";

const CYAN = "#00e5ff";
const TEAL = "#4a9f91";
const TEAL_LIGHT = "#5cc4b3";
const DARK_BG = "#0a0f1a";
const DARK_CARD = "#0d1526";
const DARK_CARD_BORDER = "#1a2744";
const ACCENT_GLOW = "rgba(0, 229, 255, 0.15)";

function AnimatedSection({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-60px" });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 40 }}
      animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 40 }}
      transition={{ duration: 0.7, ease: "easeOut", delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

function GlowingLine() {
  const id = useId();
  const gradientId = `hb-${id.replace(/:/g, '')}`;
  const maskId = `mask-${id.replace(/:/g, '')}`;
  return (
    <div className="relative h-8 w-full my-12 md:my-20 flex items-center overflow-hidden">
      <div className="absolute left-0 right-0 top-1/2 h-px bg-gradient-to-r from-transparent via-cyan-500/15 to-transparent" />
      <svg className="absolute left-0 right-0 top-1/2 -translate-y-1/2 w-full h-8 overflow-visible" preserveAspectRatio="none" viewBox="0 0 1200 32">
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="transparent" />
            <stop offset="30%" stopColor="rgba(0,229,255,0.6)" />
            <stop offset="50%" stopColor="rgba(0,229,255,1)" />
            <stop offset="70%" stopColor="rgba(0,229,255,0.6)" />
            <stop offset="100%" stopColor="transparent" />
          </linearGradient>
          <mask id={maskId}>
            <motion.rect
              x="-400"
              y="0"
              width="400"
              height="32"
              fill="white"
              animate={{ x: [-400, 1600] }}
              transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
            />
          </mask>
        </defs>
        <path
          d="M0,16 L100,16 L115,6 L130,26 L145,6 L160,26 L175,16 L300,16 L315,6 L330,26 L345,6 L360,26 L375,16 L500,16 L515,6 L530,26 L545,6 L560,26 L575,16 L700,16 L715,6 L730,26 L745,6 L760,26 L775,16 L900,16 L915,6 L930,26 L945,6 L960,26 L975,16 L1100,16 L1115,6 L1130,26 L1145,6 L1160,26 L1175,16 L1200,16"
          fill="none"
          stroke="rgba(0,229,255,0.08)"
          strokeWidth="1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M0,16 L100,16 L115,6 L130,26 L145,6 L160,26 L175,16 L300,16 L315,6 L330,26 L345,6 L360,26 L375,16 L500,16 L515,6 L530,26 L545,6 L560,26 L575,16 L700,16 L715,6 L730,26 L745,6 L760,26 L775,16 L900,16 L915,6 L930,26 L945,6 L960,26 L975,16 L1100,16 L1115,6 L1130,26 L1145,6 L1160,26 L1175,16 L1200,16"
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          mask={`url(#${maskId})`}
          style={{ filter: "drop-shadow(0 0 4px rgba(0,229,255,0.5))" }}
        />
      </svg>
    </div>
  );
}

function FloatingParticles() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {Array.from({ length: 20 }).map((_, i) => (
        <motion.div
          key={i}
          className="absolute w-1 h-1 rounded-full"
          style={{
            backgroundColor: i % 3 === 0 ? CYAN : i % 3 === 1 ? TEAL : "rgba(255,255,255,0.3)",
            left: `${Math.random() * 100}%`,
            top: `${Math.random() * 100}%`,
          }}
          animate={{
            y: [0, -30, 0],
            opacity: [0.2, 0.8, 0.2],
            scale: [1, 1.5, 1],
          }}
          transition={{
            duration: 3 + Math.random() * 4,
            repeat: Infinity,
            delay: Math.random() * 3,
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  );
}

function AnimatedCounter({ target, suffix = "", prefix = "" }: { target: number; suffix?: string; prefix?: string }) {
  const [count, setCount] = useState(0);
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true });

  useEffect(() => {
    if (!isInView) return;
    let frame: number;
    const duration = 2000;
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

  return (
    <span ref={ref}>
      {prefix}{count}{suffix}
    </span>
  );
}

const features = [
  {
    icon: Clock, title: "Agenda Inteligente",
    desc: "Agenda contínua 24h com verificação automática de conflitos, múltiplos tipos de atendimento e sistema completo de status em tempo real.",
    image: agendaHologramImg,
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
    image: medicalTechImg,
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
    image: aiBrainImg,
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
    image: telemedicineHologramImg,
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
    image: whatsappHologramImg,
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
    image: null,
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
    image: null,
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
    image: null,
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
    image: dashboardHologramImg,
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
    image: null,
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
    image: null,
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
    image: null,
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
  { value: 0, suffix: "", label: "Intervenção Manual", prefix: "" },
];

function HeroDashboard() {
  const linePoints = [25, 38, 30, 52, 45, 62, 50, 70, 60, 55, 68, 78, 65, 82, 74, 70, 80, 88, 76, 85];
  const linePath = linePoints.map((p, i) => {
    const x = i * 16;
    const y = 100 - p;
    if (i === 0) return `M${x},${y}`;
    const prev = linePoints[i - 1];
    const prevX = (i - 1) * 16;
    const prevY = 100 - prev;
    return `C${prevX + 8},${prevY} ${x - 8},${y} ${x},${y}`;
  }).join(' ');
  const areaPath = `${linePath} L${(linePoints.length - 1) * 16},100 L0,100 Z`;

  const bars = [
    { label: "Seg", h: 50 }, { label: "Ter", h: 68 }, { label: "Qua", h: 38 },
    { label: "Qui", h: 80 }, { label: "Sex", h: 60 }, { label: "Sáb", h: 28 },
  ];

  const donutSegs = [
    { pct: 55, color: TEAL, label: "Presencial" },
    { pct: 25, color: CYAN, label: "Telemedicina" },
    { pct: 20, color: "#a78bfa", label: "Retorno" },
  ];
  let acc = 0;
  const circ = 2 * Math.PI * 44;

  return (
    <div className="relative w-full flex flex-col gap-7" data-testid="hero-dashboard">
      <motion.div
        className="flex items-stretch gap-4"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.4 }}
      >
        <div className="flex items-center gap-3 flex-1">
          <motion.div
            className="w-12 h-12 rounded-xl flex items-center justify-center"
            style={{ background: `linear-gradient(135deg, ${TEAL}18, ${CYAN}18)` }}
            animate={{ boxShadow: [`0 0 0px ${CYAN}00`, `0 0 15px ${CYAN}15`, `0 0 0px ${CYAN}00`] }}
            transition={{ duration: 3, repeat: Infinity }}
          >
            <span className="text-lg font-black text-white" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>24</span>
          </motion.div>
          <div className="min-w-0">
            <p className="text-[11px] text-white/80 font-bold leading-tight">Consultas Hoje</p>
            <div className="flex items-center gap-1 mt-0.5">
              <motion.div
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: "#22c55e", boxShadow: "0 0 6px rgba(34,197,94,0.5)" }}
                animate={{ scale: [1, 1.4, 1] }}
                transition={{ duration: 1.5, repeat: Infinity }}
              />
              <span className="text-[8px] text-green-400/70 whitespace-nowrap">18 confirmadas</span>
              <span className="text-[8px] text-white/15">|</span>
              <span className="text-[8px] text-amber-400/50 whitespace-nowrap">4 pendentes</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-green-400" />
          <div>
            <p className="text-sm text-white/90 font-black" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>R$ 48.5k</p>
            <p className="text-[7px] text-green-400/50 uppercase tracking-wider">receita/mês</p>
          </div>
        </div>
      </motion.div>

      <div className="flex gap-4">
        <motion.div
          className="flex-1 min-w-0"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6 }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] text-white/40 font-semibold">Receita Mensal</span>
            <div className="flex items-center gap-1">
              <TrendingUp className="w-2.5 h-2.5 text-green-400" />
              <span className="text-[9px] text-green-400 font-bold">+18.4%</span>
            </div>
          </div>
          <svg viewBox="0 0 304 100" className="w-full h-auto overflow-visible">
            <defs>
              <linearGradient id="heroLineG" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={TEAL} />
                <stop offset="100%" stopColor={CYAN} />
              </linearGradient>
              <linearGradient id="heroAreaG" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={CYAN} stopOpacity="0.15" />
                <stop offset="100%" stopColor={CYAN} stopOpacity="0" />
              </linearGradient>
              <filter id="lineGlow">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
            </defs>
            {[0, 25, 50, 75, 100].map((y) => (
              <line key={y} x1="0" y1={y} x2="304" y2={y} stroke="rgba(255,255,255,0.03)" strokeWidth="0.5" />
            ))}
            <motion.path
              d={areaPath}
              fill="url(#heroAreaG)"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1.5, delay: 0.8 }}
            />
            <motion.path
              d={linePath}
              fill="none"
              stroke="url(#heroLineG)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              filter="url(#lineGlow)"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 2.5, delay: 0.8, ease: "easeOut" }}
            />
            <motion.circle
              cx={(linePoints.length - 1) * 16}
              cy={100 - linePoints[linePoints.length - 1]}
              r="3"
              fill={CYAN}
              initial={{ scale: 0 }}
              animate={{ scale: [1, 1.3, 1] }}
              transition={{ scale: { duration: 2, repeat: Infinity }, delay: 3.3 }}
              style={{ filter: `drop-shadow(0 0 8px ${CYAN})` }}
            />
            <motion.circle
              cx={(linePoints.length - 1) * 16}
              cy={100 - linePoints[linePoints.length - 1]}
              r="8"
              fill="none"
              stroke={CYAN}
              strokeWidth="0.6"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: [1, 2.5], opacity: [0.4, 0] }}
              transition={{ duration: 2, repeat: Infinity, delay: 3.3 }}
            />
          </svg>
          <div className="flex items-center justify-between mt-1">
            <span className="text-[8px] text-white/15">01</span>
            <span className="text-[8px] text-white/15">10</span>
            <span className="text-[8px] text-white/15">20</span>
            <span className="text-[8px] text-white/20">Fev 2026</span>
          </div>
        </motion.div>

        <motion.div
          className="w-[120px] shrink-0"
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.7 }}
        >
          <svg viewBox="0 0 110 110" className="w-full h-auto">
            <defs>
              <linearGradient id="heroDonutG1" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={TEAL} />
                <stop offset="100%" stopColor={CYAN} />
              </linearGradient>
            </defs>
            {donutSegs.map((seg, i) => {
              const offset = acc;
              acc += seg.pct;
              const dashLen = (seg.pct / 100) * circ;
              const dashGap = circ - dashLen;
              const dashOffset = -((offset / 100) * circ);
              return (
                <motion.circle
                  key={i}
                  cx="55" cy="55" r="44"
                  fill="none"
                  stroke={i === 0 ? "url(#heroDonutG1)" : seg.color}
                  strokeWidth={i === 0 ? "8" : "6"}
                  strokeDasharray={`${dashLen} ${dashGap}`}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="round"
                  transform="rotate(-90 55 55)"
                  initial={{ pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 1.2, delay: 0.8 + i * 0.15, ease: "easeOut" }}
                  style={{ filter: `drop-shadow(0 0 5px ${seg.color}40)` }}
                />
              );
            })}
            <text x="55" y="50" textAnchor="middle" dominantBaseline="middle" fill="white" fontSize="15" fontWeight="900" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>247</text>
            <text x="55" y="66" textAnchor="middle" dominantBaseline="middle" fill="rgba(255,255,255,0.3)" fontSize="6.5">consultas</text>
          </svg>
          <div className="flex flex-col gap-0.5 mt-1">
            {donutSegs.map((seg, i) => (
              <motion.div
                key={i}
                className="flex items-center gap-1 justify-end"
                initial={{ opacity: 0, x: 5 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 1.3 + i * 0.08 }}
              >
                <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: seg.color, boxShadow: `0 0 4px ${seg.color}50` }} />
                <span className="text-[7px] text-white/35">{seg.label}</span>
                <span className="text-[7px] text-white/55 font-bold">{seg.pct}%</span>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>

      <div className="flex gap-4 items-end">
        <motion.div
          className="flex-1 min-w-0"
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 1 }}
        >
          <span className="text-[10px] text-white/40 font-semibold">Atendimentos por Dia</span>
          <div className="flex items-end gap-2.5 mt-2 h-[75px]">
            {bars.map((bar, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1">
                <motion.div
                  className="w-full max-w-[18px] rounded-t-sm relative overflow-hidden"
                  style={{ background: `linear-gradient(to top, ${TEAL}50, ${CYAN}80)` }}
                  initial={{ height: 0 }}
                  animate={{ height: bar.h }}
                  transition={{ duration: 0.6, delay: 1.2 + i * 0.07, ease: "easeOut" }}
                >
                  <motion.div
                    className="absolute inset-0"
                    style={{ background: `linear-gradient(to top, transparent, ${CYAN}30)` }}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0, 0.5, 0] }}
                    transition={{ duration: 2, repeat: Infinity, delay: 2 + i * 0.3 }}
                  />
                </motion.div>
                <span className="text-[7px] text-white/20">{bar.label}</span>
              </div>
            ))}
          </div>
        </motion.div>

        <motion.div
          className="shrink-0 flex flex-col gap-3"
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 1.3 }}
        >
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-cyan-400/60" />
            <div>
              <p className="text-xs text-white/80 font-bold leading-tight">1.842</p>
              <p className="text-[7px] text-cyan-400/35 uppercase tracking-wider">pacientes</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-purple-400/60" />
            <div>
              <p className="text-xs text-white/80 font-bold leading-tight">96%</p>
              <p className="text-[7px] text-purple-400/35 uppercase tracking-wider">ocupação</p>
            </div>
          </div>
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.6 }}
      >
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <motion.div
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: "#22c55e", boxShadow: "0 0 8px rgba(34,197,94,0.6)" }}
              animate={{ scale: [1, 1.4, 1], opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            />
            <span className="text-[9px] text-white/25">Sistema online</span>
          </div>
          <div className="flex-1 h-px" style={{ background: `linear-gradient(to right, transparent, ${CYAN}10, transparent)` }} />
          <motion.div
            className="flex items-center gap-1"
            animate={{ opacity: [0.3, 0.7, 0.3] }}
            transition={{ duration: 3, repeat: Infinity }}
          >
            <Activity className="w-3 h-3 text-cyan-400/30" />
            <span className="text-[9px] text-white/20">Tempo real</span>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}

export default function LandingPage() {
  const featuresRef = useRef<HTMLDivElement>(null);
  const [selectedFeature, setSelectedFeature] = useState<number | null>(null);
  const [billingAnnual, setBillingAnnual] = useState(true);
  const [phoneScreenIndex, setPhoneScreenIndex] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [whatsappAudioPlaying, setWhatsappAudioPlaying] = useState(false);
  const [whatsappAudioProgress, setWhatsappAudioProgress] = useState(0);
  const whatsappAudioRef = useRef<HTMLAudioElement | null>(null);
  const [aiAudioPlaying, setAiAudioPlaying] = useState(false);
  const [aiAudioProgress, setAiAudioProgress] = useState(0);
  const aiAudioRef = useRef<HTMLAudioElement | null>(null);
  const [historyAudioPlaying, setHistoryAudioPlaying] = useState(false);
  const [historyAudioProgress, setHistoryAudioProgress] = useState(0);
  const historyAudioRef = useRef<HTMLAudioElement | null>(null);
  const [mobileAudioPlaying, setMobileAudioPlaying] = useState(false);
  const [mobileAudioProgress, setMobileAudioProgress] = useState(0);
  const mobileAudioRef = useRef<HTMLAudioElement | null>(null);
  const [teleAudioPlaying, setTeleAudioPlaying] = useState(false);
  const [teleAudioProgress, setTeleAudioProgress] = useState(0);
  const teleAudioRef = useRef<HTMLAudioElement | null>(null);
  const [sigAudioPlaying, setSigAudioPlaying] = useState(false);
  const [sigAudioProgress, setSigAudioProgress] = useState(0);
  const sigAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const audio = new Audio(whatsappAudioFile);
    whatsappAudioRef.current = audio;
    audio.addEventListener("timeupdate", () => {
      if (audio.duration) setWhatsappAudioProgress(audio.currentTime / audio.duration);
    });
    audio.addEventListener("ended", () => {
      setWhatsappAudioPlaying(false);
      setWhatsappAudioProgress(0);
    });
    const aiAudio = new Audio(aiAudioFile);
    aiAudioRef.current = aiAudio;
    aiAudio.addEventListener("timeupdate", () => {
      if (aiAudio.duration) setAiAudioProgress(aiAudio.currentTime / aiAudio.duration);
    });
    aiAudio.addEventListener("ended", () => {
      setAiAudioPlaying(false);
      setAiAudioProgress(0);
    });
    const historyAudio = new Audio(historyAudioFile);
    historyAudioRef.current = historyAudio;
    historyAudio.addEventListener("timeupdate", () => {
      if (historyAudio.duration) setHistoryAudioProgress(historyAudio.currentTime / historyAudio.duration);
    });
    historyAudio.addEventListener("ended", () => {
      setHistoryAudioPlaying(false);
      setHistoryAudioProgress(0);
    });
    const mobileAudio = new Audio(mobileAudioFile);
    mobileAudioRef.current = mobileAudio;
    mobileAudio.addEventListener("timeupdate", () => {
      if (mobileAudio.duration) setMobileAudioProgress(mobileAudio.currentTime / mobileAudio.duration);
    });
    mobileAudio.addEventListener("ended", () => {
      setMobileAudioPlaying(false);
      setMobileAudioProgress(0);
    });
    const teleAudio = new Audio(telemedicineAudioFile);
    teleAudioRef.current = teleAudio;
    teleAudio.addEventListener("timeupdate", () => {
      if (teleAudio.duration) setTeleAudioProgress(teleAudio.currentTime / teleAudio.duration);
    });
    teleAudio.addEventListener("ended", () => {
      setTeleAudioPlaying(false);
      setTeleAudioProgress(0);
    });
    const sigAudio = new Audio(signatureAudioFile);
    sigAudioRef.current = sigAudio;
    sigAudio.addEventListener("timeupdate", () => {
      if (sigAudio.duration) setSigAudioProgress(sigAudio.currentTime / sigAudio.duration);
    });
    sigAudio.addEventListener("ended", () => {
      setSigAudioPlaying(false);
      setSigAudioProgress(0);
    });
    return () => { audio.pause(); audio.src = ""; aiAudio.pause(); aiAudio.src = ""; historyAudio.pause(); historyAudio.src = ""; mobileAudio.pause(); mobileAudio.src = ""; teleAudio.pause(); teleAudio.src = ""; sigAudio.pause(); sigAudio.src = ""; };
  }, []);

  const toggleWhatsappAudio = () => {
    const audio = whatsappAudioRef.current;
    if (!audio) return;
    if (whatsappAudioPlaying) {
      audio.pause();
    } else {
      audio.play();
    }
    setWhatsappAudioPlaying(!whatsappAudioPlaying);
  };

  const toggleAiAudio = () => {
    const audio = aiAudioRef.current;
    if (!audio) return;
    if (aiAudioPlaying) {
      audio.pause();
    } else {
      audio.play();
    }
    setAiAudioPlaying(!aiAudioPlaying);
  };

  const toggleHistoryAudio = () => {
    const audio = historyAudioRef.current;
    if (!audio) return;
    if (historyAudioPlaying) {
      audio.pause();
    } else {
      audio.play();
    }
    setHistoryAudioPlaying(!historyAudioPlaying);
  };

  const toggleMobileAudio = () => {
    const audio = mobileAudioRef.current;
    if (!audio) return;
    if (mobileAudioPlaying) {
      audio.pause();
    } else {
      audio.play();
    }
    setMobileAudioPlaying(!mobileAudioPlaying);
  };

  const toggleTeleAudio = () => {
    const audio = teleAudioRef.current;
    if (!audio) return;
    if (teleAudioPlaying) {
      audio.pause();
    } else {
      audio.play();
    }
    setTeleAudioPlaying(!teleAudioPlaying);
  };

  const toggleSigAudio = () => {
    const audio = sigAudioRef.current;
    if (!audio) return;
    if (sigAudioPlaying) {
      audio.pause();
    } else {
      audio.play();
    }
    setSigAudioPlaying(!sigAudioPlaying);
  };
  const phoneScreens = [phoneScreen1, phoneScreen2, phoneScreen3, phoneScreen4];

  useEffect(() => {
    const timer = setInterval(() => setPhoneScreenIndex((p) => (p + 1) % 4), 3000);
    return () => clearInterval(timer);
  }, []);

  const scrollTo = (id: string) => {
    setMobileMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: DARK_BG, fontFamily: "'Inter', sans-serif", color: "#e0e6ed" }}>
      {/* NAV */}
      <nav className="fixed top-0 left-0 right-0 z-50 backdrop-blur-xl border-b" style={{ backgroundColor: "rgba(10,15,26,0.85)", borderColor: DARK_CARD_BORDER }}>
        <div className="max-w-7xl mx-auto flex items-center justify-between px-4 md:px-8 h-16">
          <div className="flex items-center gap-8">
            <img src={logoPocket} alt="Vissmed" className="h-9 w-auto" style={{ filter: "brightness(0) invert(1)" }} data-testid="img-logo" />
            <div className="hidden md:flex items-center gap-1">
              {[
                { label: "Funcionalidades", id: "funcionalidades" },
                { label: "História", id: "historia" },
                { label: "WhatsApp", id: "whatsapp" },
                { label: "IA", id: "ia" },
                { label: "Mobile", id: "mobile" },
                { label: "Telemedicina", id: "telemedicina" },
                { label: "Assinatura", id: "assinatura" },
                { label: "Planos", id: "planos" },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => scrollTo(item.id)}
                  className="px-4 py-2 text-xs font-medium text-white/60 hover:text-cyan-400 transition-colors rounded-lg"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          <div className="hidden md:flex items-center gap-3">
            <button
              onClick={() => scrollTo("cta")}
              className="px-6 py-2.5 text-xs font-bold text-white rounded-full transition-all duration-300 hover:shadow-[0_0_20px_rgba(0,229,255,0.3)]"
              style={{ background: `linear-gradient(135deg, ${TEAL}, ${CYAN})` }}
              data-testid="button-contact"
            >
              Fale Conosco
            </button>
            <Link href="/auth">
              <span className="inline-block px-6 py-2.5 text-xs font-semibold text-cyan-400 rounded-full border border-cyan-500/30 hover:bg-cyan-500/10 transition-all cursor-pointer" data-testid="button-login">
                Login
              </span>
            </Link>
          </div>
          <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="md:hidden text-white p-2" data-testid="button-mobile-menu">
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </nav>

      {mobileMenuOpen && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="fixed top-16 left-0 right-0 z-50 md:hidden border-b backdrop-blur-xl"
          style={{ backgroundColor: "rgba(10,15,26,0.95)", borderColor: DARK_CARD_BORDER }}
        >
          <div className="flex flex-col px-6 py-4 gap-1">
            {["Funcionalidades", "História", "WhatsApp", "IA", "Mobile", "Telemedicina", "Assinatura", "Planos"].map((label, i) => (
              <button key={i} onClick={() => scrollTo(["funcionalidades", "historia", "whatsapp", "ia", "mobile", "telemedicina", "assinatura", "planos"][i])} className="text-left px-3 py-3 text-sm text-white/70 hover:text-cyan-400 transition-colors">
                {label}
              </button>
            ))}
            <div className="border-t border-white/10 my-2" />
            <button onClick={() => scrollTo("cta")} className="w-full py-3 text-sm font-bold text-white rounded-full" style={{ background: `linear-gradient(135deg, ${TEAL}, ${CYAN})` }}>
              Fale Conosco
            </button>
            <Link href="/auth" onClick={() => setMobileMenuOpen(false)}>
              <span className="block w-full text-center py-3 text-sm font-semibold text-cyan-400 rounded-full border border-cyan-500/30 mt-2 cursor-pointer">Login</span>
            </Link>
          </div>
        </motion.div>
      )}

      <div className="h-16" />

      {/* HERO */}
      <section className="relative overflow-hidden min-h-[90vh] flex items-center" style={{ background: `linear-gradient(135deg, ${DARK_BG} 0%, #081520 30%, #0a2035 55%, #061a2a 80%, ${DARK_BG} 100%)` }}>
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-0 right-0 w-[600px] h-[600px] rounded-full blur-[120px] opacity-20" style={{ background: `radial-gradient(circle, ${CYAN}, transparent 70%)` }} />
          <div className="absolute bottom-0 left-0 w-[400px] h-[400px] rounded-full blur-[100px] opacity-10" style={{ background: `radial-gradient(circle, ${TEAL}, transparent 70%)` }} />
        </div>
        <FloatingParticles />

        <div className="relative z-10 max-w-7xl mx-auto px-6 md:px-8 py-20 md:py-32 w-full">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <motion.h1
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, delay: 0.1 }}
                className="text-4xl md:text-5xl lg:text-6xl font-black leading-tight mb-6"
                style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              >
                <span className="text-white">O Futuro da</span>
                <br />
                <span className="bg-clip-text text-transparent" style={{ backgroundImage: `linear-gradient(135deg, ${CYAN}, ${TEAL_LIGHT})` }}>
                  Gestão Clínica
                </span>
              </motion.h1>

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.2 }}
                className="text-base md:text-lg text-white/50 mb-10 max-w-xl leading-relaxed"
              >
                Plataforma completa com inteligência artificial, automação total via WhatsApp, telemedicina integrada e prontuário eletrônico inteligente. Tudo em um só sistema.
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.35 }}
                className="flex flex-col sm:flex-row gap-4"
              >
                <button
                  onClick={() => scrollTo("cta")}
                  className="group flex items-center justify-center gap-2 px-8 py-4 text-sm font-bold text-white rounded-full transition-all duration-300 hover:shadow-[0_0_30px_rgba(0,229,255,0.4)] hover:scale-105"
                  style={{ background: `linear-gradient(135deg, ${TEAL}, ${CYAN})` }}
                  data-testid="button-start-now"
                >
                  Começar Agora
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </button>
                <button
                  onClick={() => featuresRef.current?.scrollIntoView({ behavior: "smooth" })}
                  className="flex items-center justify-center gap-2 px-8 py-4 text-sm font-medium text-cyan-400 border border-cyan-500/30 rounded-full hover:bg-cyan-500/10 transition-all"
                  data-testid="button-see-features"
                >
                  Ver Funcionalidades
                </button>
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, x: 40, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              transition={{ duration: 0.8, delay: 0.3 }}
              className="hidden lg:block"
            >
              <HeroDashboard />
            </motion.div>
          </div>
        </div>

        <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-cyan-500/30 to-transparent" />
      </section>

      {/* STATS */}
      <section className="relative py-16 md:py-20" style={{ backgroundColor: DARK_CARD }}>
        <div className="max-w-7xl mx-auto px-6 md:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
            {stats.map((s, i) => (
              <AnimatedSection key={i} delay={i * 0.1}>
                <div className="text-center">
                  <div className="text-4xl md:text-5xl font-black mb-2" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", color: CYAN }}>
                    <AnimatedCounter target={s.value} suffix={s.suffix} prefix={s.prefix || ""} />
                  </div>
                  <p className="text-sm text-white/40 font-medium">{s.label}</p>
                </div>
              </AnimatedSection>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section ref={featuresRef} id="funcionalidades" className="relative py-20 md:py-32">
        <FloatingParticles />
        <div className="max-w-7xl mx-auto px-6 md:px-8 relative z-10">
          <AnimatedSection className="text-center mb-16">
            <p className="text-xs font-bold uppercase tracking-[0.3em] mb-4 text-cyan-400">Funcionalidades</p>
            <h2 className="text-3xl md:text-4xl font-black text-white mb-4" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              Tudo que sua clínica precisa
            </h2>
            <p className="text-sm text-white/40 max-w-lg mx-auto">
              12 módulos integrados para automatizar cada etapa do atendimento médico.
            </p>
          </AnimatedSection>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((f, i) => (
              <AnimatedSection key={i} delay={i * 0.05}>
                <motion.div
                  whileHover={{ y: -5, borderColor: "rgba(0,229,255,0.3)" }}
                  className="rounded-xl p-6 h-full flex flex-col cursor-pointer transition-all duration-300 group"
                  style={{ backgroundColor: DARK_CARD, border: `1px solid ${DARK_CARD_BORDER}` }}
                  onClick={() => setSelectedFeature(i)}
                  data-testid={`card-feature-${i}`}
                >
                  <div className="flex items-start gap-4 mb-4">
                    <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 transition-all duration-300 group-hover:shadow-[0_0_15px_rgba(0,229,255,0.3)]" style={{ background: `linear-gradient(135deg, rgba(0,229,255,0.1), rgba(74,159,145,0.1))`, border: `1px solid rgba(0,229,255,0.2)` }}>
                      <f.icon className="w-5 h-5 text-cyan-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-bold text-white mb-1" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{f.title}</h3>
                      <p className="text-[12px] leading-relaxed text-white/40">{f.desc}</p>
                    </div>
                  </div>
                  <div className="mt-auto flex justify-end">
                    <span className="text-[11px] font-semibold text-cyan-400 group-hover:text-cyan-300 flex items-center gap-1 transition-colors">
                      Saiba mais <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>
                </motion.div>
              </AnimatedSection>
            ))}
          </div>
        </div>
      </section>

      <GlowingLine />

      {/* HISTORY / TIMELINE */}
      <section id="historia" className="relative py-20 md:py-32">
        <div className="max-w-5xl mx-auto px-6 md:px-8">
          <AnimatedSection className="text-center mb-16">
            <p className="text-xs font-bold uppercase tracking-[0.3em] mb-4 text-cyan-400">Nossa História</p>
            <h2 className="text-3xl md:text-4xl font-black text-white mb-4" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              Do Problema à Revolução
            </h2>
            <p className="text-sm text-white/40 max-w-lg mx-auto">
              Como o Vissmed está transformando a gestão de clínicas e consultórios no Brasil.
            </p>
          </AnimatedSection>

          <div className="relative">
            <div className="absolute left-1/2 top-0 bottom-0 w-px -translate-x-1/2 hidden md:block" style={{ background: `linear-gradient(to bottom, transparent, ${CYAN}40, transparent)` }} />

            {timelineSteps.map((step, i) => (
              <AnimatedSection key={i} delay={i * 0.15}>
                <div className={`flex flex-col md:flex-row items-center gap-8 mb-16 last:mb-0 ${i % 2 === 1 ? 'md:flex-row-reverse' : ''}`}>
                  <div className={`flex-1 ${i % 2 === 1 ? 'md:text-right' : ''}`}>
                    <span className="text-xs font-bold mb-3 text-cyan-400 inline-block">
                      {step.year}
                    </span>
                    <h3 className="text-xl font-bold text-white mb-2" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{step.title}</h3>
                    <p className="text-sm text-white/40 leading-relaxed">{step.desc}</p>
                  </div>

                  <div className="relative z-10">
                    <motion.div
                      whileHover={{ scale: 1.1, boxShadow: `0 0 30px rgba(0,229,255,0.4)` }}
                      className="w-16 h-16 rounded-full flex items-center justify-center"
                      style={{ background: `linear-gradient(135deg, ${TEAL}, ${CYAN})`, boxShadow: `0 0 20px rgba(0,229,255,0.2)` }}
                    >
                      <step.icon className="w-7 h-7 text-white" />
                    </motion.div>
                  </div>

                  <div className="flex-1" />
                </div>
              </AnimatedSection>
            ))}
          </div>

          <AnimatedSection delay={0.5}>
            <div className="mt-12 flex flex-col items-center gap-2">
              <motion.button
                onClick={toggleHistoryAudio}
                className="relative flex items-center gap-3 px-6 py-3 rounded-full cursor-pointer"
                style={{
                  background: historyAudioPlaying
                    ? "rgba(0,229,255,0.15)"
                    : "rgba(0,229,255,0.08)",
                }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                data-testid="button-history-audio"
              >
                {historyAudioPlaying && (
                  <motion.div
                    className="absolute inset-0 rounded-full"
                    style={{ border: "1px solid rgba(0,229,255,0.3)" }}
                    animate={{ scale: [1, 1.15, 1], opacity: [0.5, 0, 0.5] }}
                    transition={{ duration: 2, repeat: Infinity }}
                  />
                )}
                <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: `linear-gradient(135deg, ${TEAL}, ${CYAN})` }}>
                  {historyAudioPlaying ? (
                    <Pause className="w-5 h-5 text-white" />
                  ) : (
                    <Play className="w-5 h-5 text-white ml-0.5" />
                  )}
                </div>
                <div className="flex flex-col items-start">
                  <span className="text-[11px] font-bold text-cyan-400">
                    {historyAudioPlaying ? "Reproduzindo..." : "Ouvir nossa história"}
                  </span>
                  <span className="text-[9px] text-white/30">Do problema à revolução</span>
                </div>
                {historyAudioPlaying && (
                  <div className="flex items-center gap-[2px] ml-2">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <motion.div
                        key={i}
                        className="w-[3px] rounded-full bg-cyan-400"
                        animate={{ height: [4, 14, 4] }}
                        transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.1 }}
                      />
                    ))}
                  </div>
                )}
              </motion.button>
              {historyAudioPlaying && (
                <motion.div
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: 160 }}
                  className="h-[3px] rounded-full overflow-hidden"
                  style={{ backgroundColor: "rgba(0,229,255,0.15)" }}
                >
                  <motion.div
                    className="h-full rounded-full"
                    style={{
                      background: `linear-gradient(90deg, ${TEAL}, ${CYAN})`,
                      width: `${historyAudioProgress * 100}%`,
                    }}
                  />
                </motion.div>
              )}
            </div>
          </AnimatedSection>
        </div>
      </section>

      <GlowingLine />

      {/* WHATSAPP */}
      <section id="whatsapp" className="relative py-20 md:py-32">
        <FloatingParticles />
        <div className="max-w-6xl mx-auto px-6 md:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <AnimatedSection>
              <p className="text-xs font-bold uppercase tracking-[0.3em] mb-4 text-green-400">WhatsApp</p>
              <h2 className="text-3xl md:text-4xl font-black text-white mb-6" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Automação 100% sem intervenção humana
              </h2>
              <p className="text-sm text-white/40 mb-10 leading-relaxed">
                Lembretes, confirmações e cancelamentos acontecem automaticamente. Sua equipe não precisa fazer absolutamente nada.
              </p>

              <div className="space-y-4">
                {[
                  { icon: Calendar, title: "Agendamento criado", desc: "Consulta registrada no sistema" },
                  { icon: Bell, title: "Lembretes automáticos", desc: "48h, 24h e 2h antes da consulta" },
                  { icon: CheckCircle, title: "Confirmação pelo paciente", desc: "Link direto no WhatsApp" },
                  { icon: AlertCircle, title: "Fila de espera inteligente", desc: "Notificação automática de vagas" },
                ].map((step, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: i * 0.1 }}
                    className="flex items-center gap-4 p-4 rounded-xl transition-all duration-300"
                    data-testid={`whatsapp-step-${i}`}
                  >
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0">
                      <step.icon className="w-5 h-5 text-green-400" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white">{step.title}</h4>
                      <p className="text-xs text-white/40">{step.desc}</p>
                    </div>
                    <div className="ml-auto text-[10px] font-bold text-green-400/50 tracking-widest">{String(i + 1).padStart(2, "0")}</div>
                  </motion.div>
                ))}
              </div>
            </AnimatedSection>

            <AnimatedSection delay={0.2}>
              <div className="flex flex-col items-center gap-8">
                <div className="relative">
                  <div className="absolute -inset-12 rounded-full blur-[60px]" style={{ background: "radial-gradient(circle, rgba(34,197,94,0.12) 0%, transparent 70%)" }} />
                  <motion.img
                    src={whatsappAutomationImg}
                    alt="WhatsApp Automation"
                    className="relative w-[420px] md:w-[500px]"
                    animate={{ y: [0, -10, 0] }}
                    transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
                  />
                </div>

                <motion.button
                  onClick={toggleWhatsappAudio}
                  className="relative flex items-center gap-3 px-6 py-3 rounded-full cursor-pointer"
                  style={{
                    background: whatsappAudioPlaying
                      ? "rgba(34,197,94,0.15)"
                      : "rgba(34,197,94,0.08)",
                  }}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  data-testid="button-whatsapp-audio"
                >
                  {whatsappAudioPlaying && (
                    <motion.div
                      className="absolute inset-0 rounded-full"
                      style={{ border: "1px solid rgba(34,197,94,0.3)" }}
                      animate={{ scale: [1, 1.15, 1], opacity: [0.5, 0, 0.5] }}
                      transition={{ duration: 2, repeat: Infinity }}
                    />
                  )}
                  <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: "linear-gradient(135deg, #22c55e, #16a34a)" }}>
                    {whatsappAudioPlaying ? (
                      <Pause className="w-5 h-5 text-white" />
                    ) : (
                      <Play className="w-5 h-5 text-white ml-0.5" />
                    )}
                  </div>
                  <div className="flex flex-col items-start">
                    <span className="text-[11px] font-bold text-green-400">
                      {whatsappAudioPlaying ? "Reproduzindo..." : "Ouvir explicação"}
                    </span>
                    <span className="text-[9px] text-white/30">Como funciona a automação</span>
                  </div>
                  {whatsappAudioPlaying && (
                    <div className="flex items-center gap-[2px] ml-2">
                      {[0, 1, 2, 3, 4].map((i) => (
                        <motion.div
                          key={i}
                          className="w-[3px] rounded-full bg-green-400"
                          animate={{ height: [4, 14, 4] }}
                          transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.1 }}
                        />
                      ))}
                    </div>
                  )}
                </motion.button>
                {whatsappAudioPlaying && (
                  <motion.div
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: 160 }}
                    className="h-[3px] rounded-full overflow-hidden -mt-5"
                    style={{ backgroundColor: "rgba(34,197,94,0.15)" }}
                  >
                    <motion.div
                      className="h-full rounded-full"
                      style={{
                        background: "linear-gradient(90deg, #22c55e, #16a34a)",
                        width: `${whatsappAudioProgress * 100}%`,
                      }}
                    />
                  </motion.div>
                )}
              </div>
            </AnimatedSection>
          </div>
        </div>
      </section>

      <GlowingLine />

      {/* AI SECTION */}
      <section id="ia" className="relative py-20 md:py-32">
        <div className="max-w-6xl mx-auto px-6 md:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <AnimatedSection>
              <div className="flex justify-center">
                <div className="relative">
                  <div className="absolute -inset-8 rounded-full blur-3xl" style={{ background: `radial-gradient(circle, ${ACCENT_GLOW} 0%, transparent 70%)` }} />
                  <motion.img
                    src={aiBrainImg}
                    alt="AI Brain"
                    className="relative w-[420px] md:w-[550px]"
                    animate={{ y: [0, -10, 0] }}
                    transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                    style={{ maskImage: "linear-gradient(to bottom, black 60%, transparent 100%)", WebkitMaskImage: "linear-gradient(to bottom, black 60%, transparent 100%)" }}
                  />
                </div>
              </div>
            </AnimatedSection>

            <AnimatedSection delay={0.2}>
              <p className="text-xs font-bold uppercase tracking-[0.3em] mb-4 text-cyan-400">Inteligência Artificial</p>
              <h2 className="text-3xl md:text-4xl font-black text-white mb-6" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                IA que entende medicina
              </h2>
              <p className="text-sm text-white/40 mb-10 leading-relaxed">
                Grave consultas e deixe a inteligência artificial fazer o resto. Transcrição, análise, diagnóstico e plano de tratamento — tudo automático.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { icon: Mic, title: "Transcrição", desc: "Gravação instantânea" },
                  { icon: Search, title: "Análise", desc: "Extração inteligente" },
                  { icon: TrendingUp, title: "Evolução", desc: "Gráficos de progresso" },
                ].map((card, i) => (
                  <motion.div
                    key={i}
                    whileHover={{ y: -3, borderColor: "rgba(0,229,255,0.3)" }}
                    className="rounded-xl p-5 text-center transition-all duration-300"
                    style={{ backgroundColor: DARK_CARD, border: `1px solid ${DARK_CARD_BORDER}` }}
                    data-testid={`card-ai-${i}`}
                  >
                    <div className="w-12 h-12 rounded-xl mx-auto mb-3 flex items-center justify-center" style={{ background: `linear-gradient(135deg, rgba(0,229,255,0.1), rgba(74,159,145,0.1))`, border: `1px solid rgba(0,229,255,0.2)` }}>
                      <card.icon className="w-5 h-5 text-cyan-400" />
                    </div>
                    <h4 className="text-sm font-bold text-white mb-1">{card.title}</h4>
                    <p className="text-[11px] text-white/40">{card.desc}</p>
                  </motion.div>
                ))}
              </div>

              <div className="mt-8 flex flex-col items-start gap-2">
                <motion.button
                  onClick={toggleAiAudio}
                  className="relative flex items-center gap-3 px-6 py-3 rounded-full cursor-pointer"
                  style={{
                    background: aiAudioPlaying
                      ? "rgba(0,229,255,0.15)"
                      : "rgba(0,229,255,0.08)",
                  }}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  data-testid="button-ai-audio"
                >
                  {aiAudioPlaying && (
                    <motion.div
                      className="absolute inset-0 rounded-full"
                      style={{ border: "1px solid rgba(0,229,255,0.3)" }}
                      animate={{ scale: [1, 1.15, 1], opacity: [0.5, 0, 0.5] }}
                      transition={{ duration: 2, repeat: Infinity }}
                    />
                  )}
                  <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: `linear-gradient(135deg, ${TEAL}, ${CYAN})` }}>
                    {aiAudioPlaying ? (
                      <Pause className="w-5 h-5 text-white" />
                    ) : (
                      <Play className="w-5 h-5 text-white ml-0.5" />
                    )}
                  </div>
                  <div className="flex flex-col items-start">
                    <span className="text-[11px] font-bold text-cyan-400">
                      {aiAudioPlaying ? "Reproduzindo..." : "Ouvir explicação"}
                    </span>
                    <span className="text-[9px] text-white/30">Como funciona a IA médica</span>
                  </div>
                  {aiAudioPlaying && (
                    <div className="flex items-center gap-[2px] ml-2">
                      {[0, 1, 2, 3, 4].map((i) => (
                        <motion.div
                          key={i}
                          className="w-[3px] rounded-full bg-cyan-400"
                          animate={{ height: [4, 14, 4] }}
                          transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.1 }}
                        />
                      ))}
                    </div>
                  )}
                </motion.button>
                {aiAudioPlaying && (
                  <motion.div
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: 160 }}
                    className="h-[3px] rounded-full overflow-hidden ml-3"
                    style={{ backgroundColor: "rgba(0,229,255,0.15)" }}
                  >
                    <motion.div
                      className="h-full rounded-full"
                      style={{
                        background: `linear-gradient(90deg, ${TEAL}, ${CYAN})`,
                        width: `${aiAudioProgress * 100}%`,
                      }}
                    />
                  </motion.div>
                )}
              </div>
            </AnimatedSection>
          </div>
        </div>
      </section>

      <GlowingLine />

      {/* MOBILE */}
      <section id="mobile" className="relative py-20 md:py-32">
        <div className="max-w-6xl mx-auto px-6 md:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-14 items-center">
            <AnimatedSection>
              <p className="text-xs font-bold uppercase tracking-[0.3em] mb-4 text-cyan-400">Mobile</p>
              <h2 className="text-3xl md:text-4xl font-black text-white mb-6" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Gestão Completa no Seu Bolso
              </h2>
              <p className="text-sm text-white/40 mb-10 leading-relaxed">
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
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -15 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.3, delay: i * 0.06 }}
                    className="flex items-center gap-3 py-3 px-4 rounded-xl transition-all"
                    style={{ backgroundColor: DARK_CARD, border: `1px solid ${DARK_CARD_BORDER}` }}
                    data-testid={`mobile-feature-${i}`}
                  >
                    <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "linear-gradient(135deg, rgba(0,229,255,0.1), rgba(74,159,145,0.1))", border: "1px solid rgba(0,229,255,0.2)" }}>
                      <item.icon className="w-4 h-4 text-cyan-400" />
                    </div>
                    <span className="text-sm font-medium text-white/80">{item.text}</span>
                  </motion.div>
                ))}
              </div>

              <div className="mt-8 flex flex-col items-start gap-2">
                <motion.button
                  onClick={toggleMobileAudio}
                  className="relative flex items-center gap-3 px-6 py-3 rounded-full cursor-pointer"
                  style={{
                    background: mobileAudioPlaying
                      ? "rgba(0,229,255,0.15)"
                      : "rgba(0,229,255,0.08)",
                  }}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  data-testid="button-mobile-audio"
                >
                  {mobileAudioPlaying && (
                    <motion.div
                      className="absolute inset-0 rounded-full"
                      style={{ border: "1px solid rgba(0,229,255,0.3)" }}
                      animate={{ scale: [1, 1.15, 1], opacity: [0.5, 0, 0.5] }}
                      transition={{ duration: 2, repeat: Infinity }}
                    />
                  )}
                  <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: `linear-gradient(135deg, ${TEAL}, ${CYAN})` }}>
                    {mobileAudioPlaying ? (
                      <Pause className="w-5 h-5 text-white" />
                    ) : (
                      <Play className="w-5 h-5 text-white ml-0.5" />
                    )}
                  </div>
                  <div className="flex flex-col items-start">
                    <span className="text-[11px] font-bold text-cyan-400">
                      {mobileAudioPlaying ? "Reproduzindo..." : "Ouvir explicação"}
                    </span>
                    <span className="text-[9px] text-white/30">Gestão mobile completa</span>
                  </div>
                  {mobileAudioPlaying && (
                    <div className="flex items-center gap-[2px] ml-2">
                      {[0, 1, 2, 3, 4].map((i) => (
                        <motion.div
                          key={i}
                          className="w-[3px] rounded-full bg-cyan-400"
                          animate={{ height: [4, 14, 4] }}
                          transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.1 }}
                        />
                      ))}
                    </div>
                  )}
                </motion.button>
                {mobileAudioPlaying && (
                  <motion.div
                    initial={{ opacity: 0, width: 0 }}
                    animate={{ opacity: 1, width: 160 }}
                    className="h-[3px] rounded-full overflow-hidden ml-3"
                    style={{ backgroundColor: "rgba(0,229,255,0.15)" }}
                  >
                    <motion.div
                      className="h-full rounded-full"
                      style={{
                        background: `linear-gradient(90deg, ${TEAL}, ${CYAN})`,
                        width: `${mobileAudioProgress * 100}%`,
                      }}
                    />
                  </motion.div>
                )}
              </div>
            </AnimatedSection>

            <AnimatedSection className="flex justify-center" delay={0.2}>
              <div className="relative">
                <div className="absolute -inset-10 rounded-full blur-3xl" style={{ background: `radial-gradient(circle, ${ACCENT_GLOW} 0%, transparent 70%)` }} />
                <div className="relative w-[260px] h-[520px] rounded-[2.5rem] border-[6px] overflow-hidden" style={{ borderColor: "rgba(0,229,255,0.3)", backgroundColor: "#000", boxShadow: `0 0 40px rgba(0,229,255,0.15)` }}>
                  <div className="shrink-0 h-7 flex items-center justify-between px-5 pt-1" style={{ backgroundColor: "#0d0d0d" }}>
                    <span className="text-[8px] text-white/60 font-medium">9:41</span>
                    <div className="flex items-center gap-1">
                      <div className="w-3 h-1.5 rounded-sm border border-white/40 relative">
                        <div className="absolute inset-0.5 rounded-sm bg-cyan-400" />
                      </div>
                    </div>
                  </div>
                  <div className="flex-1 relative overflow-hidden" style={{ height: "calc(100% - 60px)" }}>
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
                  <div className="shrink-0 h-8 flex items-center justify-center" style={{ backgroundColor: "#0d0d0d" }}>
                    <div className="flex items-center gap-1.5">
                      {phoneScreens.map((_, i) => (
                        <div key={i} className="w-2 h-2 rounded-full transition-colors duration-300" style={{ backgroundColor: phoneScreenIndex === i ? CYAN : "rgba(255,255,255,0.2)" }} />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </AnimatedSection>
          </div>
        </div>
      </section>

      <GlowingLine />

      {/* TELEMEDICINE DEDICATED SECTION */}
      <section id="telemedicina" className="relative py-20 md:py-32 overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-1/4 right-0 w-[500px] h-[500px] rounded-full blur-[120px] opacity-15" style={{ background: `radial-gradient(circle, ${CYAN}, transparent 70%)` }} />
          <div className="absolute bottom-0 left-1/4 w-[400px] h-[400px] rounded-full blur-[100px] opacity-10" style={{ background: `radial-gradient(circle, ${TEAL}, transparent 70%)` }} />
        </div>
        <FloatingParticles />
        <div className="max-w-6xl mx-auto px-6 md:px-8 relative z-10">
          <AnimatedSection className="text-center mb-16">
            <p className="text-xs font-bold uppercase tracking-[0.3em] mb-4 text-cyan-400">Telemedicina</p>
            <h2 className="text-3xl md:text-5xl font-black text-white mb-6" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              Consultas a distância,{" "}
              <span className="bg-clip-text text-transparent" style={{ backgroundImage: `linear-gradient(135deg, ${CYAN}, ${TEAL_LIGHT})` }}>
                sem limites
              </span>
            </h2>
            <p className="text-sm text-white/40 max-w-2xl mx-auto leading-relaxed">
              Videochamada integrada com pagamento online, prontuário em tempo real e lembretes automáticos. Do agendamento à prescrição, tudo em uma única plataforma.
            </p>
          </AnimatedSection>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center mb-16">
            <AnimatedSection>
              <div className="flex justify-center">
                <div className="relative">
                  <div className="absolute -inset-10 rounded-full blur-[60px]" style={{ background: `radial-gradient(circle, ${ACCENT_GLOW} 0%, transparent 70%)` }} />
                  <motion.img
                    src={telemedicineSectionImg}
                    alt="Telemedicina Vissmed"
                    className="relative w-[420px] md:w-[550px]"
                    animate={{ y: [0, -12, 0] }}
                    transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
                    style={{ maskImage: "linear-gradient(to bottom, black 70%, transparent 100%)", WebkitMaskImage: "linear-gradient(to bottom, black 70%, transparent 100%)" }}
                  />
                </div>
              </div>
            </AnimatedSection>

            <AnimatedSection delay={0.2}>
              <div className="space-y-6">
                {[
                  { icon: Globe, title: "Agendamento Online", desc: "O paciente escolhe médico, especialidade e horário pelo link público. Sem ligações, sem espera.", color: CYAN },
                  { icon: CreditCard, title: "Pagamento Integrado", desc: "PIX ou cartão de crédito via Stripe. Pagamento confirmado automaticamente antes da consulta.", color: TEAL },
                  { icon: Video, title: "Videochamada no Sistema", desc: "Médico e paciente se conectam direto na plataforma. Prontuário aberto ao lado para registro em tempo real.", color: CYAN },
                  { icon: FileText, title: "Prontuário Automático", desc: "Evolução, prescrições, exames e diagnósticos registrados durante a chamada. Tudo salvo automaticamente.", color: TEAL_LIGHT },
                  { icon: Brain, title: "IA na Teleconsulta", desc: "Transcrição automática da consulta com análise inteligente. Sugestões de diagnóstico e tratamento em segundos.", color: CYAN },
                  { icon: Bell, title: "Lembretes Automáticos", desc: "WhatsApp envia lembretes 48h, 24h e 2h antes. O paciente nunca esquece da consulta.", color: TEAL },
                ].map((item, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: 30 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: i * 0.08 }}
                    className="flex items-start gap-4 group"
                    data-testid={`tele-feature-${i}`}
                  >
                    <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 transition-all duration-300 group-hover:shadow-lg">
                      <item.icon className="w-5 h-5" style={{ color: item.color }} />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white mb-1">{item.title}</h4>
                      <p className="text-xs text-white/40 leading-relaxed">{item.desc}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </AnimatedSection>
          </div>

          <AnimatedSection delay={0.3}>
            <div className="rounded-2xl p-8 md:p-10 relative overflow-hidden" style={{ backgroundColor: DARK_CARD, border: `1px solid ${DARK_CARD_BORDER}` }}>
              <div className="absolute top-0 right-0 w-[300px] h-[300px] rounded-full blur-[80px] opacity-10" style={{ background: `radial-gradient(circle, ${CYAN}, transparent)` }} />
              <div className="relative z-10">
                <h3 className="text-xl md:text-2xl font-bold text-white mb-4 text-center" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  Fluxo Completo da Teleconsulta
                </h3>
                <p className="text-sm text-white/30 text-center mb-10 max-w-xl mx-auto">
                  Do primeiro clique ao prontuário finalizado — veja como cada etapa funciona de forma integrada.
                </p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                  {[
                    { step: "01", label: "Agendamento", desc: "Paciente escolhe horário online", icon: Calendar, color: CYAN },
                    { step: "02", label: "Pagamento", desc: "PIX ou cartão via Stripe", icon: CreditCard, color: TEAL },
                    { step: "03", label: "Videochamada", desc: "Consulta com prontuário ao vivo", icon: Video, color: CYAN },
                    { step: "04", label: "Prontuário", desc: "Registro completo e automático", icon: FileText, color: TEAL_LIGHT },
                  ].map((item, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 20 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.4, delay: i * 0.1 }}
                      className="text-center"
                      data-testid={`tele-step-${i}`}
                    >
                      <div className="w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center transition-all duration-300">
                        <item.icon className="w-7 h-7" style={{ color: item.color }} />
                      </div>
                      <span className="text-[10px] font-bold tracking-widest block mb-1" style={{ color: item.color }}>{item.step}</span>
                      <h4 className="text-sm font-bold text-white mb-1">{item.label}</h4>
                      <p className="text-[11px] text-white/30">{item.desc}</p>
                      {i < 3 && (
                        <div className="hidden md:block absolute top-1/2 -translate-y-1/2" style={{ right: "-12px" }}>
                          <ChevronRight className="w-4 h-4 text-white/10" />
                        </div>
                      )}
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          </AnimatedSection>

          <AnimatedSection delay={0.4}>
            <div className="mt-10 flex flex-col items-center gap-2">
              <motion.button
                onClick={toggleTeleAudio}
                className="relative flex items-center gap-3 px-6 py-3 rounded-full cursor-pointer"
                style={{
                  background: teleAudioPlaying
                    ? "rgba(0,229,255,0.15)"
                    : "rgba(0,229,255,0.08)",
                }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                data-testid="button-tele-audio"
              >
                {teleAudioPlaying && (
                  <motion.div
                    className="absolute inset-0 rounded-full"
                    style={{ border: "1px solid rgba(0,229,255,0.3)" }}
                    animate={{ scale: [1, 1.15, 1], opacity: [0.5, 0, 0.5] }}
                    transition={{ duration: 2, repeat: Infinity }}
                  />
                )}
                <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: `linear-gradient(135deg, ${TEAL}, ${CYAN})` }}>
                  {teleAudioPlaying ? (
                    <Pause className="w-5 h-5 text-white" />
                  ) : (
                    <Play className="w-5 h-5 text-white ml-0.5" />
                  )}
                </div>
                <div className="flex flex-col items-start">
                  <span className="text-[11px] font-bold text-cyan-400">
                    {teleAudioPlaying ? "Reproduzindo..." : "Ouvir explicação"}
                  </span>
                  <span className="text-[9px] text-white/30">Como funciona a telemedicina</span>
                </div>
                {teleAudioPlaying && (
                  <div className="flex items-center gap-[2px] ml-2">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <motion.div
                        key={i}
                        className="w-[3px] rounded-full bg-cyan-400"
                        animate={{ height: [4, 14, 4] }}
                        transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.1 }}
                      />
                    ))}
                  </div>
                )}
              </motion.button>
              {teleAudioPlaying && (
                <motion.div
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: 160 }}
                  className="h-[3px] rounded-full overflow-hidden"
                  style={{ backgroundColor: "rgba(0,229,255,0.15)" }}
                >
                  <motion.div
                    className="h-full rounded-full"
                    style={{
                      background: `linear-gradient(90deg, ${TEAL}, ${CYAN})`,
                      width: `${teleAudioProgress * 100}%`,
                    }}
                  />
                </motion.div>
              )}
            </div>
          </AnimatedSection>
        </div>
      </section>

      <GlowingLine />

      {/* DIGITAL SIGNATURE */}
      <section id="assinatura" className="relative py-20 md:py-32">
        <FloatingParticles />
        <div className="max-w-6xl mx-auto px-6 md:px-8 relative z-10">
          <AnimatedSection className="text-center mb-16">
            <p className="text-xs font-bold uppercase tracking-[0.3em] mb-4 text-cyan-400">Documentação Clínica</p>
            <h2 className="text-3xl md:text-4xl font-black text-white mb-4" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              Assinatura Digital{" "}
              <span className="bg-clip-text text-transparent" style={{ backgroundImage: `linear-gradient(135deg, ${CYAN}, ${TEAL_LIGHT})` }}>
                Integrada
              </span>
            </h2>
            <p className="text-sm text-white/40 max-w-2xl mx-auto">
              Emita e assine documentos médicos com validade jurídica diretamente pelo sistema. Sem impressão, sem carimbo, sem complicação.
            </p>
          </AnimatedSection>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-start">
            <AnimatedSection>
              <div className="space-y-4">
                <p className="text-xs font-bold uppercase tracking-[0.2em] mb-6" style={{ color: CYAN }}>Documentos Suportados</p>
                {[
                  { icon: ClipboardList, title: "Receitas e Prescrições", desc: "Receita simples, controle especial e uso contínuo. Geradas a partir do prontuário com assinatura digital válida.", color: CYAN },
                  { icon: FileText, title: "Atestados Médicos", desc: "Atestado de comparecimento, afastamento e declarações diversas. Prontos para download pelo paciente.", color: TEAL },
                  { icon: Search, title: "Pedidos de Exames", desc: "Exames laboratoriais, de imagem e complementares. Vinculados ao prontuário com rastreabilidade completa.", color: CYAN },
                  { icon: FileBadge, title: "Laudos e Relatórios", desc: "Relatórios para convênios, seguradoras e encaminhamentos. Formatados automaticamente com dados clínicos.", color: TEAL_LIGHT },
                  { icon: Stethoscope, title: "Encaminhamentos", desc: "Encaminhamento para especialistas com histórico clínico, exames e diagnóstico do paciente incluídos.", color: CYAN },
                ].map((item, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -30 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: i * 0.08 }}
                    className="flex items-start gap-4 group"
                    data-testid={`sig-doc-${i}`}
                  >
                    <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 transition-all duration-300 group-hover:shadow-lg">
                      <item.icon className="w-5 h-5" style={{ color: item.color }} />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white mb-1">{item.title}</h4>
                      <p className="text-xs text-white/40 leading-relaxed">{item.desc}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </AnimatedSection>

            <AnimatedSection delay={0.2}>
              <div className="space-y-6">
                <div className="rounded-2xl p-8 relative overflow-hidden" style={{ backgroundColor: DARK_CARD, border: `1px solid ${DARK_CARD_BORDER}` }}>
                  <div className="absolute top-0 right-0 w-[200px] h-[200px] rounded-full blur-[60px] opacity-10" style={{ background: `radial-gradient(circle, ${CYAN}, transparent)` }} />
                  <div className="relative z-10">
                    <div className="flex items-center gap-3 mb-6">
                      <Fingerprint className="w-7 h-7 text-cyan-400" />
                      <h3 className="text-lg font-bold text-white" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Como Funciona</h3>
                    </div>
                    <div className="space-y-5">
                      {[
                        { step: "01", text: "O médico preenche o prontuário normalmente durante a consulta" },
                        { step: "02", text: "O sistema gera o documento automaticamente com os dados clínicos" },
                        { step: "03", text: "O médico revisa e assina digitalmente com um clique" },
                        { step: "04", text: "O paciente acessa e baixa o documento pelo sistema" },
                      ].map((item, i) => (
                        <motion.div
                          key={i}
                          initial={{ opacity: 0, y: 10 }}
                          whileInView={{ opacity: 1, y: 0 }}
                          viewport={{ once: true }}
                          transition={{ duration: 0.3, delay: i * 0.1 }}
                          className="flex items-start gap-4"
                          data-testid={`sig-step-${i}`}
                        >
                          <span className="text-[10px] font-black tracking-widest mt-1 flex-shrink-0" style={{ color: CYAN }}>{item.step}</span>
                          <p className="text-sm text-white/50 leading-relaxed">{item.text}</p>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl p-6" style={{ backgroundColor: DARK_CARD, border: `1px solid ${DARK_CARD_BORDER}` }}>
                  <div className="flex items-center gap-3 mb-3">
                    <Shield className="w-5 h-5 text-cyan-400" />
                    <h4 className="text-sm font-bold text-white">Certificado ICP-Brasil</h4>
                  </div>
                  <p className="text-xs text-white/40 leading-relaxed">
                    Assinatura com certificado digital padrão ICP-Brasil, garantindo autenticidade, integridade e validade jurídica em todo o território nacional.
                  </p>
                </div>
              </div>
            </AnimatedSection>
          </div>

          <AnimatedSection delay={0.4}>
            <div className="mt-10 flex flex-col items-center gap-2">
              <motion.button
                onClick={toggleSigAudio}
                className="relative flex items-center gap-3 px-6 py-3 rounded-full cursor-pointer"
                style={{
                  background: sigAudioPlaying
                    ? "rgba(0,229,255,0.15)"
                    : "rgba(0,229,255,0.08)",
                }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                data-testid="button-sig-audio"
              >
                {sigAudioPlaying && (
                  <motion.div
                    className="absolute inset-0 rounded-full"
                    style={{ border: "1px solid rgba(0,229,255,0.3)" }}
                    animate={{ scale: [1, 1.15, 1], opacity: [0.5, 0, 0.5] }}
                    transition={{ duration: 2, repeat: Infinity }}
                  />
                )}
                <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: `linear-gradient(135deg, ${TEAL}, ${CYAN})` }}>
                  {sigAudioPlaying ? (
                    <Pause className="w-5 h-5 text-white" />
                  ) : (
                    <Play className="w-5 h-5 text-white ml-0.5" />
                  )}
                </div>
                <div className="flex flex-col items-start">
                  <span className="text-[11px] font-bold text-cyan-400">
                    {sigAudioPlaying ? "Reproduzindo..." : "Ouvir explicação"}
                  </span>
                  <span className="text-[9px] text-white/30">Assinatura digital e documentos</span>
                </div>
                {sigAudioPlaying && (
                  <div className="flex items-center gap-[2px] ml-2">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <motion.div
                        key={i}
                        className="w-[3px] rounded-full bg-cyan-400"
                        animate={{ height: [4, 14, 4] }}
                        transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.1 }}
                      />
                    ))}
                  </div>
                )}
              </motion.button>
              {sigAudioPlaying && (
                <motion.div
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: 160 }}
                  className="h-[3px] rounded-full overflow-hidden"
                  style={{ backgroundColor: "rgba(0,229,255,0.15)" }}
                >
                  <motion.div
                    className="h-full rounded-full"
                    style={{
                      background: `linear-gradient(90deg, ${TEAL}, ${CYAN})`,
                      width: `${sigAudioProgress * 100}%`,
                    }}
                  />
                </motion.div>
              )}
            </div>
          </AnimatedSection>
        </div>
      </section>

      <GlowingLine />

      {/* PLANOS / PRICING */}
      <section id="planos" className="relative py-20 md:py-32 overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-1/3 left-0 w-[500px] h-[500px] rounded-full blur-[120px] opacity-15" style={{ background: `radial-gradient(circle, ${TEAL}, transparent 70%)` }} />
          <div className="absolute bottom-0 right-1/4 w-[400px] h-[400px] rounded-full blur-[100px] opacity-10" style={{ background: `radial-gradient(circle, ${CYAN}, transparent 70%)` }} />
        </div>
        <FloatingParticles />
        <div className="max-w-6xl mx-auto px-6 md:px-8 relative z-10">
          <AnimatedSection className="text-center mb-12">
            <p className="text-xs font-bold uppercase tracking-[0.3em] mb-4 text-cyan-400">Planos</p>
            <h2 className="text-3xl md:text-4xl font-black text-white mb-4" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              Escolha o plano{" "}
              <span className="bg-clip-text text-transparent" style={{ backgroundImage: `linear-gradient(135deg, ${CYAN}, ${TEAL_LIGHT})` }}>
                ideal
              </span>
            </h2>
            <p className="text-sm text-white/40 max-w-lg mx-auto">
              Todos os planos incluem agenda, prontuário, gestão de pacientes e painel TV. Escale conforme sua clínica cresce.
            </p>
          </AnimatedSection>

          <AnimatedSection delay={0.1}>
            <div className="flex items-center justify-center gap-3 mb-12">
              <span className={`text-sm font-medium transition-colors ${!billingAnnual ? 'text-white' : 'text-white/40'}`}>Mensal</span>
              <button
                onClick={() => setBillingAnnual(!billingAnnual)}
                className="relative w-14 h-7 rounded-full transition-all duration-300"
                style={{ background: billingAnnual ? `linear-gradient(135deg, ${TEAL}, ${CYAN})` : 'rgba(255,255,255,0.15)' }}
                data-testid="toggle-billing"
              >
                <motion.div
                  className="absolute top-1 w-5 h-5 rounded-full bg-white shadow-md"
                  animate={{ left: billingAnnual ? 32 : 4 }}
                  transition={{ duration: 0.2 }}
                />
              </button>
              <span className={`text-sm font-medium transition-colors ${billingAnnual ? 'text-white' : 'text-white/40'}`}>Anual</span>
              {billingAnnual && (
                <motion.span
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-[10px] font-bold px-3 py-1 rounded-full"
                  style={{ background: `linear-gradient(135deg, ${TEAL}, ${CYAN})`, color: '#fff' }}
                >
                  Economize até 22%
                </motion.span>
              )}
            </div>
          </AnimatedSection>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                name: "Básico",
                desc: "Consultórios e clínicas pequenas",
                priceMonthly: 197,
                priceAnnual: 167,
                discount: 15,
                popular: false,
                icon: Zap,
                features: [
                  { text: "Até 3 profissionais", included: true },
                  { text: "2 usuários admin", included: true },
                  { text: "Pacientes ilimitados", included: true },
                  { text: "Agendamentos ilimitados", included: true },
                  { text: "Prontuário geral", included: true },
                  { text: "50 créditos IA/mês", included: true },
                  { text: "100 créditos WhatsApp/mês", included: true },
                  { text: "Fila de espera", included: true },
                  { text: "Agendamento online público", included: true },
                  { text: "Painel TV", included: true },
                  { text: "Até 5 convênios", included: true },
                  { text: "Telemedicina", included: false },
                  { text: "Pagamento online (Stripe)", included: false },
                  { text: "API REST v1", included: false },
                  { text: "IA Psicologia", included: false },
                ],
              },
              {
                name: "Premium",
                desc: "Clínicas médias com automação completa",
                priceMonthly: 397,
                priceAnnual: 327,
                discount: 18,
                popular: true,
                icon: Star,
                features: [
                  { text: "Até 10 profissionais", included: true },
                  { text: "5 usuários admin", included: true },
                  { text: "Pacientes ilimitados", included: true },
                  { text: "Agendamentos ilimitados", included: true },
                  { text: "Prontuário geral + Psicologia", included: true },
                  { text: "500 créditos IA/mês", included: true },
                  { text: "500 créditos WhatsApp/mês", included: true },
                  { text: "Fila de espera", included: true },
                  { text: "Agendamento online público", included: true },
                  { text: "Painel TV", included: true },
                  { text: "Até 20 convênios", included: true },
                  { text: "Telemedicina integrada", included: true },
                  { text: "Pagamento online (PIX, Cartão, Apple/Google Pay)", included: true },
                  { text: "API REST v1 (2 API Keys)", included: true },
                  { text: "IA Psicologia + Chat por voz", included: true },
                  { text: "Assinatura digital", included: true },
                  { text: "Lembretes automáticos", included: true },
                  { text: "Suporte WhatsApp 24h", included: true },
                ],
              },
              {
                name: "Enterprise",
                desc: "Clínicas grandes e redes multi-unidade",
                priceMonthly: 697,
                priceAnnual: 547,
                discount: 22,
                popular: false,
                icon: Rocket,
                features: [
                  { text: "Profissionais ilimitados", included: true },
                  { text: "Usuários admin ilimitados", included: true },
                  { text: "Pacientes ilimitados", included: true },
                  { text: "Agendamentos ilimitados", included: true },
                  { text: "Prontuário completo + Templates", included: true },
                  { text: "2.000 créditos IA/mês", included: true },
                  { text: "2.000 créditos WhatsApp/mês", included: true },
                  { text: "Tudo do Premium +", included: true },
                  { text: "Convênios ilimitados", included: true },
                  { text: "API Keys ilimitadas", included: true },
                  { text: "Dashboard multi-unidade", included: true },
                  { text: "Repasses automatizados", included: true },
                  { text: "Text-to-Speech (narração IA)", included: true },
                  { text: "Suporte prioritário (SLA 4h)", included: true },
                  { text: "Onboarding + treinamento incluso", included: true },
                  { text: "Customizações sob consulta", included: true },
                ],
              },
            ].map((plan, i) => (
              <AnimatedSection key={i} delay={i * 0.1}>
                <motion.div
                  whileHover={{ y: -6 }}
                  className={`rounded-2xl p-[1px] h-full transition-all duration-300 ${plan.popular ? 'shadow-[0_0_40px_rgba(0,229,255,0.15)]' : ''}`}
                  style={{
                    background: plan.popular
                      ? `linear-gradient(135deg, ${TEAL}, ${CYAN})`
                      : DARK_CARD_BORDER,
                  }}
                  data-testid={`card-plan-${plan.name.toLowerCase()}`}
                >
                  <div className="rounded-2xl h-full flex flex-col" style={{ backgroundColor: DARK_CARD }}>
                    {plan.popular && (
                      <div className="text-center py-2 text-[10px] font-bold uppercase tracking-[0.2em] text-white rounded-t-2xl" style={{ background: `linear-gradient(135deg, ${TEAL}, ${CYAN})` }}>
                        Mais Popular
                      </div>
                    )}
                    <div className="p-6 flex-1 flex flex-col">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `linear-gradient(135deg, rgba(0,229,255,0.1), rgba(74,159,145,0.1))`, border: `1px solid rgba(0,229,255,0.2)` }}>
                          <plan.icon className="w-5 h-5 text-cyan-400" />
                        </div>
                        <div>
                          <h3 className="text-lg font-bold text-white" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{plan.name}</h3>
                          <p className="text-[11px] text-white/40">{plan.desc}</p>
                        </div>
                      </div>

                      <div className="my-6">
                        <div className="flex items-end gap-1">
                          <span className="text-sm text-white/40">R$</span>
                          <motion.span
                            key={billingAnnual ? 'annual' : 'monthly'}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="text-4xl font-black text-white"
                            style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                          >
                            {billingAnnual ? plan.priceAnnual : plan.priceMonthly}
                          </motion.span>
                          <span className="text-sm text-white/40 mb-1">/mês</span>
                        </div>
                        {billingAnnual && (
                          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-1 flex items-center gap-2">
                            <span className="text-xs text-white/30 line-through">R$ {plan.priceMonthly}/mês</span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: 'rgba(0,229,255,0.1)', color: CYAN }}>
                              -{plan.discount}%
                            </span>
                          </motion.div>
                        )}
                        {billingAnnual && (
                          <p className="text-[11px] text-white/30 mt-1">
                            R$ {(plan.priceAnnual * 12).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}/ano
                          </p>
                        )}
                      </div>

                      <div className="flex-1 space-y-2.5 mb-6">
                        {plan.features.map((f, fi) => (
                          <div key={fi} className="flex items-start gap-2.5">
                            {f.included ? (
                              <Check className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" />
                            ) : (
                              <X className="w-4 h-4 text-white/15 flex-shrink-0 mt-0.5" />
                            )}
                            <span className={`text-xs leading-relaxed ${f.included ? 'text-white/60' : 'text-white/20'}`}>{f.text}</span>
                          </div>
                        ))}
                      </div>

                      <button
                        onClick={() => scrollTo("cta")}
                        className={`w-full py-3.5 text-sm font-bold rounded-full transition-all duration-300 ${
                          plan.popular
                            ? 'text-white hover:shadow-[0_0_25px_rgba(0,229,255,0.4)] hover:scale-105'
                            : 'text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/10'
                        }`}
                        style={plan.popular ? { background: `linear-gradient(135deg, ${TEAL}, ${CYAN})` } : undefined}
                        data-testid={`button-plan-${plan.name.toLowerCase()}`}
                      >
                        Começar Agora
                      </button>
                    </div>
                  </div>
                </motion.div>
              </AnimatedSection>
            ))}
          </div>

          <AnimatedSection delay={0.4}>
            <div className="mt-12 text-center">
              <p className="text-xs text-white/30 mb-4">Precisa de mais créditos? Compre pacotes avulsos a qualquer momento.</p>
              <div className="flex flex-wrap justify-center gap-4">
                {[
                  { label: "+100 créditos IA", price: "R$ 49,90" },
                  { label: "+200 créditos WhatsApp", price: "R$ 39,90" },
                  { label: "Profissional adicional", price: "a partir de R$ 29,90/mês" },
                ].map((addon, i) => (
                  <div key={i} className="flex items-center gap-2 px-4 py-2 rounded-full text-xs" style={{ border: `1px solid ${DARK_CARD_BORDER}`, backgroundColor: 'rgba(255,255,255,0.03)' }} data-testid={`addon-${i}`}>
                    <span className="text-white/50">{addon.label}</span>
                    <span className="font-bold text-cyan-400">{addon.price}</span>
                  </div>
                ))}
              </div>
            </div>
          </AnimatedSection>
        </div>
      </section>

      <GlowingLine />

      {/* SECURITY, MULTI-CLINIC & EXTRAS */}
      <section className="relative py-20 md:py-32">
        <FloatingParticles />
        <div className="max-w-6xl mx-auto px-6 md:px-8 relative z-10">
          <AnimatedSection className="text-center mb-16">
            <p className="text-xs font-bold uppercase tracking-[0.3em] mb-4 text-cyan-400">Infraestrutura</p>
            <h2 className="text-3xl md:text-4xl font-black text-white mb-4" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              Segurança, controle e{" "}
              <span className="bg-clip-text text-transparent" style={{ backgroundImage: `linear-gradient(135deg, ${CYAN}, ${TEAL_LIGHT})` }}>
                escalabilidade
              </span>
            </h2>
            <p className="text-sm text-white/40 max-w-2xl mx-auto">
              Por trás de cada funcionalidade, uma infraestrutura robusta que garante a proteção dos dados, o controle total e o crescimento da sua operação.
            </p>
          </AnimatedSection>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
            {[
              { icon: Building2, title: "Multi-Clínica", desc: "Gerencie múltiplas unidades com um único painel master. Cada clínica tem seus dados isolados, mas você acompanha tudo de um lugar só." },
              { icon: Shield, title: "Segurança Total", desc: "Dados criptografados, sessões protegidas e controle de acesso por função. Médicos só veem o que precisam. Administradores controlam tudo." },
              { icon: Monitor, title: "Painel TV", desc: "Tela de chamada para a recepção. Exibe a fila de atendimento em tempo real com nomes protegidos por privacidade. Configurável por clínica." },
              { icon: Users, title: "Fila de Espera", desc: "Quando um paciente cancela, o sistema notifica automaticamente via WhatsApp quem está na fila. O paciente confirma e a vaga é preenchida." },
              { icon: CreditCard, title: "Créditos de Paciente", desc: "Consultas canceladas com pagamento geram crédito automático. O paciente usa o saldo em futuros agendamentos sem burocracia." },
              { icon: UserCog, title: "Controle de Acesso", desc: "4 níveis de permissão: master, admin, usuário e médico. Cada perfil vê apenas os módulos autorizados. Médicos acessam só agenda e prontuário." },
            ].map((item, i) => (
              <AnimatedSection key={i} delay={i * 0.08}>
                <motion.div
                  whileHover={{ y: -4 }}
                  className="rounded-xl p-6 h-full transition-all duration-300"
                  style={{ backgroundColor: DARK_CARD, border: `1px solid ${DARK_CARD_BORDER}` }}
                  data-testid={`infra-card-${i}`}
                >
                  <item.icon className="w-6 h-6 text-cyan-400 mb-4" />
                  <h3 className="text-sm font-bold text-white mb-2" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{item.title}</h3>
                  <p className="text-xs text-white/40 leading-relaxed">{item.desc}</p>
                </motion.div>
              </AnimatedSection>
            ))}
          </div>

          <AnimatedSection delay={0.5}>
            <div className="rounded-2xl p-8 md:p-10 relative overflow-hidden" style={{ backgroundColor: DARK_CARD, border: `1px solid ${DARK_CARD_BORDER}` }}>
              <div className="absolute top-0 left-0 w-[300px] h-[300px] rounded-full blur-[80px] opacity-10" style={{ background: `radial-gradient(circle, ${CYAN}, transparent)` }} />
              <div className="relative z-10 grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
                {[
                  { value: "256", suffix: "-bit", label: "Criptografia AES" },
                  { value: "99.9", suffix: "%", label: "Uptime garantido" },
                  { value: "4", suffix: "", label: "Níveis de acesso" },
                  { value: "24", suffix: "/7", label: "Monitoramento" },
                ].map((stat, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 15 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.4, delay: i * 0.1 }}
                    data-testid={`infra-stat-${i}`}
                  >
                    <div className="text-2xl md:text-3xl font-black mb-1" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", color: CYAN }}>
                      {stat.value}<span className="text-lg">{stat.suffix}</span>
                    </div>
                    <p className="text-[11px] text-white/30 font-medium">{stat.label}</p>
                  </motion.div>
                ))}
              </div>
            </div>
          </AnimatedSection>
        </div>
      </section>

      <GlowingLine />

      {/* CTA */}
      <section id="cta" className="relative py-20 md:py-32 overflow-hidden">
        <video autoPlay loop muted playsInline className="absolute inset-0 w-full h-full object-cover opacity-30" src={ctaVideo} />
        <div className="absolute inset-0" style={{ background: `linear-gradient(135deg, rgba(10,15,26,0.95) 0%, rgba(0,40,60,0.9) 50%, rgba(10,15,26,0.95) 100%)` }} />
        <FloatingParticles />

        <div className="relative z-10 max-w-5xl mx-auto px-6 md:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-14 items-center">
            <AnimatedSection>
              <h2 className="text-3xl md:text-4xl font-black text-white mb-6" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Pronto para o{" "}
                <span className="bg-clip-text text-transparent" style={{ backgroundImage: `linear-gradient(135deg, ${CYAN}, ${TEAL_LIGHT})` }}>
                  futuro
                </span>
                ?
              </h2>
              <p className="text-white/40 text-sm mb-8 leading-relaxed">
                Comece a usar o Vissmed hoje e automatize completamente a gestão do seu consultório com inteligência artificial.
              </p>
              <Link href="/auth">
                <span
                  className="inline-flex items-center gap-2 px-8 py-4 text-sm font-bold text-white rounded-full transition-all duration-300 cursor-pointer hover:shadow-[0_0_30px_rgba(0,229,255,0.4)] hover:scale-105"
                  style={{ background: `linear-gradient(135deg, ${TEAL}, ${CYAN})` }}
                  data-testid="button-cta-access"
                >
                  Acessar o Sistema
                  <ArrowRight className="w-4 h-4" />
                </span>
              </Link>
            </AnimatedSection>

            <AnimatedSection delay={0.15}>
              <div className="rounded-2xl p-6 backdrop-blur-xl" style={{ backgroundColor: "rgba(13,21,38,0.8)", border: `1px solid ${DARK_CARD_BORDER}` }}>
                <h3 className="text-lg font-bold text-white mb-5" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  <span className="bg-clip-text text-transparent" style={{ backgroundImage: `linear-gradient(135deg, ${CYAN}, ${TEAL_LIGHT})` }}>
                    Fale Conosco
                  </span>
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
                  <input name="ctaName" type="text" required placeholder="Seu nome" className="w-full px-4 py-3 rounded-xl text-sm bg-white/5 border border-white/10 text-white placeholder-white/30 outline-none focus:border-cyan-500/50 transition-colors" data-testid="input-cta-name" />
                  <input name="ctaEmail" type="email" required placeholder="Seu e-mail" className="w-full px-4 py-3 rounded-xl text-sm bg-white/5 border border-white/10 text-white placeholder-white/30 outline-none focus:border-cyan-500/50 transition-colors" data-testid="input-cta-email" />
                  <input name="ctaClinic" type="text" placeholder="Nome da clínica" className="w-full px-4 py-3 rounded-xl text-sm bg-white/5 border border-white/10 text-white placeholder-white/30 outline-none focus:border-cyan-500/50 transition-colors" data-testid="input-cta-clinic" />
                  <textarea name="ctaMessage" required placeholder="Sua mensagem" rows={3} className="w-full px-4 py-3 rounded-xl text-sm bg-white/5 border border-white/10 text-white placeholder-white/30 outline-none focus:border-cyan-500/50 transition-colors resize-none" data-testid="input-cta-message" />
                  <button
                    type="submit"
                    className="w-full flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-bold text-white rounded-full transition-all duration-300 hover:shadow-[0_0_20px_rgba(0,229,255,0.3)]"
                    style={{ background: `linear-gradient(135deg, ${TEAL}, ${CYAN})` }}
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
      <footer className="py-10 border-t" style={{ backgroundColor: DARK_CARD, borderColor: DARK_CARD_BORDER }}>
        <div className="max-w-7xl mx-auto px-6 md:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img src={logoPocket} alt="Vissmed" className="h-7 w-auto" style={{ filter: "brightness(0) invert(1)" }} />
              <span className="text-xs text-white/30">Sistema de Gestão de Clínicas e Consultórios Médicos</span>
            </div>
            <p className="text-[11px] text-white/20">&copy; 2026 Vissmed. Todos os direitos reservados.</p>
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
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[60] flex items-center justify-center p-4"
              onClick={() => setSelectedFeature(null)}
            >
              <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                transition={{ duration: 0.3 }}
                className="relative w-full max-w-lg max-h-[85vh] flex flex-col rounded-2xl overflow-hidden"
                style={{ backgroundColor: DARK_CARD, border: `1px solid ${DARK_CARD_BORDER}` }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="shrink-0 px-6 py-5 flex items-center justify-between" style={{ borderBottom: `1px solid ${DARK_CARD_BORDER}` }}>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `linear-gradient(135deg, rgba(0,229,255,0.1), rgba(74,159,145,0.1))`, border: `1px solid rgba(0,229,255,0.2)` }}>
                      <Icon className="w-5 h-5 text-cyan-400" />
                    </div>
                    <h3 className="text-lg font-bold text-white" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{f.title}</h3>
                  </div>
                  <button onClick={() => setSelectedFeature(null)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10 transition-colors cursor-pointer" data-testid="button-close-modal">
                    <X className="w-4 h-4 text-white/50" />
                  </button>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5">
                  {f.image && (
                    <div className="flex justify-center mb-6">
                      <img src={f.image} alt={f.title} className="w-32 h-32 object-contain" />
                    </div>
                  )}
                  <p className="text-sm leading-relaxed text-white/50 mb-6">{f.desc}</p>
                  <div className="space-y-3">
                    {f.details.map((detail, di) => (
                      <div key={di} className="flex items-start gap-3">
                        <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5" style={{ backgroundColor: "rgba(0,229,255,0.1)" }}>
                          <Check className="w-3 h-3 text-cyan-400" />
                        </div>
                        <span className="text-sm text-white/60 leading-relaxed">{detail}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="shrink-0 px-6 py-4" style={{ borderTop: `1px solid ${DARK_CARD_BORDER}` }}>
                  <button
                    onClick={() => setSelectedFeature(null)}
                    className="w-full py-3 text-sm font-bold text-white rounded-full transition-all hover:shadow-[0_0_20px_rgba(0,229,255,0.3)]"
                    style={{ background: `linear-gradient(135deg, ${TEAL}, ${CYAN})` }}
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

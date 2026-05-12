import { useRef, useState, useEffect, useLayoutEffect } from "react";
import { Link } from "wouter";
import { motion, useInView, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import logoPocket from "@/assets/vissmed-pocket-logo.png";
import aiBrainImg from "@/assets/images/ai-brain.png";
import medicalTechImg from "@/assets/images/medical-tech.png";
import whatsappHologramImg from "@/assets/images/whatsapp-hologram.png";
import whatsappAutomationImg from "@/assets/images/whatsapp-automation.png";
import telemedicineHologramImg from "@/assets/images/telemedicine-hologram.png";
import dashboardHologramImg from "@/assets/images/dashboard-hologram.png";
import agendaHologramImg from "@/assets/images/agenda-hologram.png";
import telemedicineSectionImg from "@/assets/images/telemedicine-section.png";
import heroBgImg from "@assets/159480811_18219ceb-2e5d-4f76-a431-9eb8fdfd05be_1778504553884.jpg";
import whatsappBgImg from "@assets/2149408824_1778266364000.jpg";
import whatsappIconImg from "@assets/image_1778266775355.png";
import ctaBgImg from "@assets/2150165411_1778269126391.jpg";
import wescctechLogo from "@assets/image_1778591750985.png";
import partnerDoctorSul from "@assets/003_1749572992404-CdBXsni9_1778516902212.png";
import partnerCedeclin from "@assets/002_1749572992405-CBOxRhzd_1778516902213.png";
import partnerAmme from "@assets/001_1749572992405-wKjxtQoD_1778516902214.png";
import partnerAsbeviclin from "@assets/004_1749572923558-ByYGNgOP_1778516902215.png";
import {
  Calendar, Bell, CheckCircle, AlertCircle, Clock, FileText, Brain, Video,
  MessageSquare, Users, Monitor, Globe, BarChart3, UserCog, Code, Building2,
  Zap, CircleDot, LayoutGrid, SlidersHorizontal, CalendarDays,
  ClipboardList, Mic, Search, TrendingUp, ArrowRight, ChevronRight,
  X, Check, Menu, Shield, Sparkles, CreditCard, ChevronDown,
  Fingerprint, FileBadge, Stethoscope, Star, Rocket, Smartphone,
  Mail, Phone, MapPin, Instagram, Facebook, Linkedin, Youtube, Send,
  Lock as LockIcon,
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

function OverflowNav({ items, onItemClick }: { items: { id: string; label: string }[]; onItemClick: (id: string) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(items.length);
  const [moreOpen, setMoreOpen] = useState(false);

  useLayoutEffect(() => {
    const compute = () => {
      const container = containerRef.current;
      const measure = measureRef.current;
      if (!container || !measure) return;
      const containerWidth = container.offsetWidth;
      const itemEls = Array.from(measure.querySelectorAll<HTMLElement>("[data-nav-item]"));
      const sepEls = Array.from(measure.querySelectorAll<HTMLElement>("[data-nav-sep]"));
      const moreEl = measure.querySelector<HTMLElement>("[data-nav-more]");
      const moreWidth = (moreEl?.offsetWidth ?? 56) + 8;
      let used = 0;
      let count = 0;
      for (let i = 0; i < itemEls.length; i++) {
        const sepW = i > 0 ? (sepEls[i - 1]?.offsetWidth ?? 0) : 0;
        const w = itemEls[i].offsetWidth + sepW;
        const remaining = itemEls.length - (i + 1);
        const reserve = remaining > 0 ? moreWidth : 0;
        if (used + w + reserve <= containerWidth) {
          used += w;
          count = i + 1;
        } else break;
      }
      setVisibleCount(count);
    };
    compute();
    const ro = new ResizeObserver(compute);
    if (containerRef.current) ro.observe(containerRef.current);
    window.addEventListener("resize", compute);
    return () => { ro.disconnect(); window.removeEventListener("resize", compute); };
  }, [items.length]);

  useEffect(() => {
    if (!moreOpen) return;
    const onClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setMoreOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [moreOpen]);

  const visible = items.slice(0, visibleCount);
  const overflow = items.slice(visibleCount);

  return (
    <div ref={containerRef} className="hidden md:flex items-center min-w-0 flex-1 relative">
      <div className="flex items-center flex-nowrap">
        {visible.map((item, idx) => (
          <div key={item.id} className="flex items-center">
            {idx > 0 && <span className="text-gray-300 text-[11px] select-none" aria-hidden="true">|</span>}
            <button
              onClick={() => onItemClick(item.id)}
              className="px-2 py-2 text-[11px] font-medium text-gray-600 hover:text-gray-900 transition-colors rounded-full whitespace-nowrap"
              data-testid={`button-nav-${item.id}`}
            >
              {item.label}
            </button>
          </div>
        ))}
        {overflow.length > 0 && (
          <div ref={dropdownRef} className="flex items-center relative">
            {visible.length > 0 && <span className="text-gray-300 text-[11px] select-none" aria-hidden="true">|</span>}
            <button
              onClick={() => setMoreOpen((o) => !o)}
              className="px-2 py-2 text-[11px] font-medium text-gray-600 hover:text-gray-900 transition-colors rounded-full whitespace-nowrap inline-flex items-center gap-1"
              data-testid="button-nav-more"
              aria-expanded={moreOpen}
            >
              Mais <ChevronDown className={`w-3 h-3 transition-transform ${moreOpen ? "rotate-180" : ""}`} />
            </button>
            {moreOpen && (
              <div className="absolute top-full left-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg py-1 min-w-[170px] z-50">
                {overflow.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => { onItemClick(item.id); setMoreOpen(false); }}
                    className="w-full text-left px-4 py-2 text-[12px] text-gray-700 hover:bg-gray-50 whitespace-nowrap"
                    data-testid={`button-nav-more-${item.id}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      <div ref={measureRef} aria-hidden="true" className="invisible absolute top-0 left-0 flex items-center pointer-events-none whitespace-nowrap">
        {items.map((item, idx) => (
          <span key={item.id} className="flex items-center">
            {idx > 0 && <span data-nav-sep className="text-gray-300 text-[11px] select-none">|</span>}
            <span data-nav-item className="px-2 py-2 text-[11px] font-medium whitespace-nowrap">{item.label}</span>
          </span>
        ))}
        <span data-nav-more className="px-2 py-2 text-[11px] font-medium whitespace-nowrap inline-flex items-center gap-1">
          Mais <ChevronDown className="w-3 h-3" />
        </span>
      </div>
    </div>
  );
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


export default function LandingPage() {
  const featuresRef = useRef<HTMLDivElement>(null);
  const [selectedFeature, setSelectedFeature] = useState<number | null>(null);
  const [billingAnnual, setBillingAnnual] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const DEFAULT_PLANS_FALLBACK = [
    { slug: "basico", name: "Básico", tagline: "Comece com o essencial", description: "Para consultórios pequenos", priceMonthly: 197, priceAnnual: 167, discount: 15, popular: false, iconName: "Zap", highlights: "Até 3 profissionais · Prontuário + Agenda", features: [
      { text: "Até 3 profissionais", included: true },
      { text: "Pacientes e agendamentos ilimitados", included: true },
      { text: "Prontuário geral + Painel TV", included: true },
      { text: "50 créditos IA + 100 WhatsApp/mês", included: true },
      { text: "Telemedicina", included: false },
      { text: "Pagamento online", included: false },
      { text: "IA Psicologia", included: false },
    ] },
    { slug: "premium", name: "Premium", tagline: "O mais escolhido", description: "Para clínicas em crescimento", priceMonthly: 397, priceAnnual: 327, discount: 18, popular: true, iconName: "Star", highlights: "Até 10 profissionais · Telemedicina + IA", features: [
      { text: "Até 10 profissionais", included: true },
      { text: "Tudo do Básico, ilimitado", included: true },
      { text: "Telemedicina + pagamento online", included: true },
      { text: "Assinatura digital", included: true },
      { text: "IA Psicologia + chat por voz", included: true },
      { text: "500 créditos IA + 500 WhatsApp/mês", included: true },
      { text: "Suporte WhatsApp 24h", included: true },
    ] },
    { slug: "enterprise", name: "Enterprise", tagline: "Para escalar sem limites", description: "Para redes multi-unidade", priceMonthly: 697, priceAnnual: 547, discount: 22, popular: false, iconName: "Rocket", highlights: "Profissionais ilimitados · Multi-clínica", features: [
      { text: "Profissionais ilimitados", included: true },
      { text: "Tudo do Premium +", included: true },
      { text: "Dashboard multi-clínica + repasses", included: true },
      { text: "API REST com keys ilimitadas", included: true },
      { text: "2.000 créditos IA + 2.000 WhatsApp/mês", included: true },
      { text: "Onboarding e treinamento incluso", included: true },
      { text: "Suporte prioritário (SLA 4h)", included: true },
    ] },
  ];
  const DEFAULT_ADDONS_FALLBACK = [
    { label: "+100 créditos IA", price: "R$ 49,90" },
    { label: "+200 créditos WhatsApp", price: "R$ 39,90" },
    { label: "Profissional adicional", price: "a partir de R$ 29,90/mês" },
  ];

  const PLAN_ICONS: Record<string, any> = { Zap, Star, Rocket };

  const { data: sitePlansData } = useQuery<{ plans: any[]; addons: any[] }>({
    queryKey: ["/api/site-plans"],
  });
  const dynamicPlans = (sitePlansData?.plans?.length ? sitePlansData.plans : DEFAULT_PLANS_FALLBACK)
    .map((p: any) => ({ ...p, icon: PLAN_ICONS[p.iconName] || Zap }));
  const dynamicAddons = sitePlansData?.addons?.length ? sitePlansData.addons : DEFAULT_ADDONS_FALLBACK;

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
    { label: "Portal", id: "portal-paciente" },
    { label: "Planos", id: "planos" },
  ];

  return (
    <div className="min-h-screen bg-white text-gray-900" style={{ fontFamily: "'Inter', sans-serif" }}>
      {/* NAV */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/85 backdrop-blur-md border-b border-gray-200">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 px-4 md:px-6 h-16">
          <div className="flex items-center gap-3 md:gap-5 min-w-0 flex-1">
            <img src={logoPocket} alt="Vissmed" className="h-9 w-auto shrink-0 object-contain" style={{ filter: "invert(1)" }} data-testid="img-logo" />
            <OverflowNav items={navItems} onItemClick={scrollTo} />
          </div>
          <div className="hidden md:flex items-center gap-2 shrink-0">
            <button
              onClick={() => scrollTo("cta")}
              className="px-3.5 py-2 text-[11px] font-semibold rounded-full border transition-all hover:bg-gray-50 whitespace-nowrap"
              style={{ color: TEAL, borderColor: `${TEAL}40` }}
              data-testid="button-contact"
            >
              Fale Conosco
            </button>
            <Link href="/auth">
              <span
                className="inline-block w-[108px] text-center px-3.5 py-2 text-[11px] font-semibold text-white rounded-full transition-all cursor-pointer hover:opacity-90 whitespace-nowrap"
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
      <section className="relative overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: `url(${heroBgImg})` }}
        />
        <div className="relative z-10 max-w-7xl mx-auto px-6 md:px-8 py-20 md:py-32">
          <div className="max-w-3xl mx-auto text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.25em] mb-6"
              style={{ color: TEAL }}
            >
              Plataforma completa para clínicas
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.1 }}
              className="text-4xl md:text-6xl font-bold leading-tight text-gray-900 mb-6"
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
            >
              O futuro da{" "}
              <span style={{ color: TEAL }}>gestão clínica</span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.2 }}
              className="text-base md:text-lg text-gray-600 mb-10 max-w-xl mx-auto leading-relaxed"
            >
              Plataforma completa com inteligência artificial, automação total via WhatsApp, telemedicina integrada e prontuário eletrônico inteligente. Tudo em um só sistema.
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.3 }}
              className="flex flex-col md:flex-row gap-3 justify-center"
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-x-12 gap-y-10 mt-4">
            {features.map((f, i) => (
              <AnimatedSection key={i} delay={(i % 3) * 0.05}>
                <button
                  type="button"
                  onClick={() => setSelectedFeature(i)}
                  className="group text-left w-full h-full flex flex-col"
                  data-testid={`card-feature-${i}`}
                >
                  <div className="flex items-center gap-3 mb-3">
                    <f.icon className="w-5 h-5 shrink-0" style={{ color: TEAL }} strokeWidth={1.75} />
                    <h3 className="text-[15px] font-semibold text-gray-900 tracking-tight" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                      {f.title}
                    </h3>
                  </div>
                  <p className="text-sm leading-relaxed text-gray-500 mb-4">{f.desc}</p>
                  <span className="mt-auto inline-flex items-center gap-1 text-xs font-semibold transition-colors group-hover:gap-1.5" style={{ color: TEAL }}>
                    Saiba mais <ChevronRight className="w-3 h-3 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </button>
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
      <section
        id="whatsapp"
        className="relative py-20 md:py-28 overflow-hidden bg-gray-50"
        style={{ backgroundImage: `url(${whatsappBgImg})`, backgroundSize: "cover", backgroundPosition: "center" }}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-white/85 via-white/80 to-white/90 pointer-events-none" />
        <div className="absolute -top-32 -left-32 w-[420px] h-[420px] rounded-full opacity-[0.07] pointer-events-none" style={{ backgroundColor: TEAL }} />
        <div className="relative max-w-6xl mx-auto px-6 md:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-16 md:gap-20 items-center">
            {/* LEFT: copy + stats */}
            <AnimatedSection>
              <div className="inline-flex items-center gap-2.5 mb-5">
                <span
                  aria-label="WhatsApp"
                  role="img"
                  className="inline-block w-14 h-14"
                  style={{
                    backgroundColor: TEAL,
                    WebkitMaskImage: `url(${whatsappIconImg})`,
                    maskImage: `url(${whatsappIconImg})`,
                    WebkitMaskRepeat: "no-repeat",
                    maskRepeat: "no-repeat",
                    WebkitMaskPosition: "center",
                    maskPosition: "center",
                    WebkitMaskSize: "contain",
                    maskSize: "contain",
                  }}
                />
                <span className="text-sm font-semibold uppercase tracking-[0.2em]" style={{ color: TEAL }}>WhatsApp</span>
              </div>
              <h2 className="text-3xl md:text-5xl font-bold text-gray-900 mb-5 leading-[1.1]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Automação <span style={{ color: TEAL }}>100%</span> sem intervenção humana
              </h2>
              <p className="text-base md:text-lg text-gray-600 mb-10 leading-relaxed max-w-md">
                Lembretes, confirmações e cancelamentos acontecem sozinhos. Sua equipe não precisa fazer absolutamente nada.
              </p>

              <div className="grid grid-cols-3 gap-6 mb-10 max-w-md">
                {[
                  { value: "73%", label: "menos faltas" },
                  { value: "24/7", label: "ativo sem parar" },
                  { value: "0", label: "ligações manuais" },
                ].map((s, i) => (
                  <div key={i} data-testid={`wa-stat-${i}`}>
                    <div className="text-2xl md:text-3xl font-bold mb-1" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", color: TEAL }}>{s.value}</div>
                    <p className="text-[11px] text-gray-500 leading-tight">{s.label}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5 max-w-md">
                {[
                  { icon: Calendar, text: "Agendamento criado dispara o fluxo" },
                  { icon: Bell, text: "Lembretes 48h, 24h e 2h antes" },
                  { icon: CheckCircle, text: "Confirmação direto pelo paciente" },
                  { icon: AlertCircle, text: "Fila de espera notificada na hora" },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3" data-testid={`whatsapp-step-${i}`}>
                    <item.icon className="w-4 h-4 flex-shrink-0" strokeWidth={2.25} style={{ color: TEAL }} />
                    <span className="text-sm text-gray-700">{item.text}</span>
                  </div>
                ))}
              </div>
            </AnimatedSection>

            {/* RIGHT: chat mockup */}
            <AnimatedSection delay={0.15}>
              <div className="relative mx-auto w-full max-w-[360px]">
                <div className="absolute -inset-6 rounded-[2rem] blur-2xl pointer-events-none" style={{ background: `linear-gradient(135deg, ${TEAL}1A, transparent)` }} />
                <div className="relative rounded-[2rem] bg-white shadow-xl border border-gray-200 overflow-hidden">
                  {/* header */}
                  <div className="flex items-center gap-3 px-5 py-4 text-white" style={{ backgroundColor: TEAL }}>
                    <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center text-sm font-semibold">V</div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold leading-tight">Clínica Vissmed</div>
                      <div className="text-[10px] text-white/80">
                        online agora
                      </div>
                    </div>
                    <Bell className="w-4 h-4 text-white/80" />
                  </div>

                  {/* chat body */}
                  <div className="px-4 py-5 space-y-3 bg-gray-50 min-h-[380px]">
                    <div className="flex justify-center">
                      <span className="text-[10px] text-gray-500 bg-white/80 px-2.5 py-1 rounded-full">Hoje</span>
                    </div>

                    {/* msg 1 - clinic */}
                    <motion.div
                      initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.1 }}
                      className="flex"
                    >
                      <div className="max-w-[85%] bg-white rounded-2xl rounded-tl-sm px-3.5 py-2.5 shadow-sm">
                        <p className="text-[13px] text-gray-800 leading-snug">
                          Olá Maria! Lembrete da sua consulta com <strong>Dra. Ana</strong> amanhã às <strong>14:30</strong>.
                        </p>
                        <p className="text-[13px] text-gray-800 leading-snug mt-1.5">Posso confirmar?</p>
                        <div className="flex gap-2 mt-2.5">
                          <button className="flex-1 text-[11px] font-semibold border rounded-full py-1.5" style={{ color: TEAL, borderColor: `${TEAL}40` }}>Confirmar</button>
                          <button className="flex-1 text-[11px] font-semibold text-gray-500 border border-gray-200 rounded-full py-1.5">Reagendar</button>
                        </div>
                        <span className="block text-[9px] text-gray-400 text-right mt-1">14:32</span>
                      </div>
                    </motion.div>

                    {/* msg 2 - patient */}
                    <motion.div
                      initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.5 }}
                      className="flex justify-end"
                    >
                      <div className="max-w-[75%] rounded-2xl rounded-tr-sm px-3.5 py-2 shadow-sm" style={{ backgroundColor: `${TEAL}20` }}>
                        <p className="text-[13px] text-gray-800">Confirmado</p>
                        <span className="block text-[9px] text-gray-500 text-right mt-0.5">14:33 ✓✓</span>
                      </div>
                    </motion.div>

                    {/* msg 3 - clinic auto */}
                    <motion.div
                      initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.9 }}
                      className="flex"
                    >
                      <div className="max-w-[85%] bg-white rounded-2xl rounded-tl-sm px-3.5 py-2.5 shadow-sm">
                        <p className="text-[13px] text-gray-800 leading-snug">
                          Perfeito! Sua consulta está confirmada. Aqui está o endereço:
                        </p>
                        <div className="mt-2 p-2 rounded-lg" style={{ backgroundColor: `${TEAL}10`, border: `1px solid ${TEAL}25` }}>
                          <p className="text-[11px] font-semibold" style={{ color: TEAL }}>Av. Paulista, 1500 — sala 302</p>
                          <p className="text-[10px]" style={{ color: TEAL }}>Chegue 10 min antes </p>
                        </div>
                        <span className="block text-[9px] text-gray-400 text-right mt-1">14:33</span>
                      </div>
                    </motion.div>

                    {/* typing indicator */}
                    <motion.div
                      initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ delay: 1.4 }}
                      className="flex"
                    >
                      <div className="bg-white rounded-2xl rounded-tl-sm px-4 py-2.5 shadow-sm flex items-center gap-1">
                        {[0, 0.15, 0.3].map((d, i) => (
                          <motion.span
                            key={i}
                            className="w-1.5 h-1.5 rounded-full bg-gray-400"
                            animate={{ opacity: [0.3, 1, 0.3] }}
                            transition={{ duration: 1.2, repeat: Infinity, delay: d }}
                          />
                        ))}
                      </div>
                    </motion.div>
                  </div>

                  {/* footer hint */}
                  <div className="px-4 py-2.5 bg-white border-t border-gray-100 flex items-center justify-center">
                    <span className="text-[11px] text-gray-500">Enviado automaticamente pelo Vissmed</span>
                  </div>
                </div>
              </div>
            </AnimatedSection>
          </div>
        </div>
      </section>
      {/* AI SECTION */}
      <section id="ia" className="relative py-20 md:py-28 bg-white">
        <div className="relative max-w-6xl mx-auto px-6 md:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-16 md:gap-20 items-center">
            {/* LEFT: copy + stats + bullets */}
            <AnimatedSection className="md:order-2">
              <div className="inline-flex items-center gap-2.5 mb-5">
                <Brain className="w-5 h-5" style={{ color: TEAL }} />
                <span className="text-sm font-semibold uppercase tracking-[0.2em]" style={{ color: TEAL }}>Inteligência Artificial</span>
              </div>
              <h2 className="text-3xl md:text-5xl font-bold text-gray-900 mb-5 leading-[1.1]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                IA que <span style={{ color: TEAL }}>entende</span> medicina
              </h2>
              <p className="text-base md:text-lg text-gray-600 mb-10 leading-relaxed max-w-md">
                Grave a consulta e a IA cuida do resto: transcrição, análise, diagnóstico e plano de tratamento prontos em segundos.
              </p>

              <div className="grid grid-cols-3 gap-6 mb-10 max-w-md">
                {[
                  { value: "10×", label: "mais rápido" },
                  { value: "95%", label: "de precisão" },
                  { value: "0", label: "digitação manual" },
                ].map((s, i) => (
                  <div key={i} data-testid={`ai-stat-${i}`}>
                    <div className="text-2xl md:text-3xl font-bold mb-1" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", color: TEAL }}>{s.value}</div>
                    <p className="text-[11px] text-gray-500 leading-tight">{s.label}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5 max-w-md">
                {[
                  { icon: Mic, text: "Transcrição em tempo real durante a consulta" },
                  { icon: Search, text: "Extração de sintomas, diagnóstico e prescrições" },
                  { icon: TrendingUp, text: "Evolução clínica com gráficos automáticos" },
                  { icon: FileText, text: "Resumo pronto para o prontuário" },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3" data-testid={`ai-bullet-${i}`}>
                    <item.icon className="w-4 h-4 flex-shrink-0" strokeWidth={2.25} style={{ color: TEAL }} />
                    <span className="text-sm text-gray-700">{item.text}</span>
                  </div>
                ))}
              </div>
            </AnimatedSection>

            {/* RIGHT: AI mockup card */}
            <AnimatedSection delay={0.15}>
              <div className="relative mx-auto w-full max-w-[380px]">
                <div className="absolute -inset-6 rounded-[2rem] blur-2xl pointer-events-none" style={{ background: `linear-gradient(135deg, ${TEAL}1A, transparent)` }} />
                <div className="relative rounded-[2rem] bg-white shadow-xl border border-gray-200 overflow-hidden">
                  {/* header */}
                  <div className="flex items-center gap-3 px-5 py-4 text-white" style={{ backgroundColor: TEAL }}>
                    <div className="w-9 h-9 rounded-full bg-white/20 flex items-center justify-center">
                      <Brain className="w-4 h-4 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold leading-tight">Análise Vissmed IA</div>
                      <div className="text-[10px] text-white/80">processando consulta</div>
                    </div>
                    <div className="flex items-center gap-1">
                      {[0, 0.2, 0.4].map((d, i) => (
                        <motion.span
                          key={i}
                          className="w-1.5 h-1.5 rounded-full bg-white/80"
                          animate={{ opacity: [0.3, 1, 0.3] }}
                          transition={{ duration: 1.2, repeat: Infinity, delay: d }}
                        />
                      ))}
                    </div>
                  </div>

                  {/* body */}
                  <div className="px-5 py-5 space-y-3.5 bg-gradient-to-b from-gray-50 to-white min-h-[400px]">
                    {/* waveform */}
                    <motion.div
                      initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.1 }}
                      className="bg-white rounded-2xl p-3.5 shadow-sm border border-gray-100"
                    >
                      <div className="flex items-center justify-between mb-2.5">
                        <div className="flex items-center gap-2">
                          <span className="relative flex w-2 h-2">
                            <span className="absolute inline-flex h-full w-full rounded-full opacity-60 animate-ping" style={{ backgroundColor: TEAL }} />
                            <span className="relative inline-flex w-2 h-2 rounded-full" style={{ backgroundColor: TEAL }} />
                          </span>
                          <span className="text-[11px] font-semibold text-gray-800">Gravando consulta</span>
                        </div>
                        <span className="text-[10px] font-bold tabular-nums text-gray-500">04:32</span>
                      </div>
                      <div className="flex items-center gap-[3px] h-9">
                        {Array.from({ length: 38 }).map((_, i) => {
                          const base = 25 + Math.abs(Math.sin(i * 0.7)) * 60;
                          const peak = 50 + Math.abs(Math.cos(i * 0.5)) * 45;
                          return (
                            <motion.span
                              key={i}
                              className="flex-1 rounded-full"
                              style={{ background: `linear-gradient(to top, ${TEAL}, #5cc4b3)` }}
                              animate={{ height: [`${base}%`, `${peak}%`, `${base}%`] }}
                              transition={{ duration: 1.2 + (i % 5) * 0.1, repeat: Infinity, delay: (i % 10) * 0.05 }}
                            />
                          );
                        })}
                      </div>
                    </motion.div>

                    {/* transcript line */}
                    <motion.div
                      initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.4 }}
                      className="bg-white rounded-2xl p-3.5 shadow-sm border border-gray-100"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-1.5">
                          <FileText className="w-3 h-3 text-gray-400" />
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">Transcrição em tempo real</span>
                        </div>
                        <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-500">PT-BR</span>
                      </div>
                      <p className="text-[12px] text-gray-700 leading-relaxed">
                        <span className="font-semibold text-gray-900">Paciente:</span> "Estou com <span className="font-semibold px-1 rounded" style={{ backgroundColor: `${TEAL}20`, color: TEAL }}>cefaleia</span> há 3 dias, com <span className="font-semibold px-1 rounded" style={{ backgroundColor: `${TEAL}20`, color: TEAL }}>náusea</span> matinal..."
                      </p>
                    </motion.div>

                    {/* extracted insights */}
                    <motion.div
                      initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.7 }}
                      className="relative rounded-2xl p-3.5 overflow-hidden"
                      style={{ background: `linear-gradient(135deg, ${TEAL}12, ${TEAL}05)`, border: `1px solid ${TEAL}25` }}
                    >
                      <div className="relative flex items-center gap-1.5 mb-2.5">
                        <div className="w-5 h-5 rounded-md flex items-center justify-center" style={{ backgroundColor: TEAL }}>
                          <Sparkles className="w-3 h-3 text-white" />
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: TEAL }}>Análise da IA</span>
                      </div>
                      <div className="relative space-y-2">
                        {[
                          { icon: Stethoscope, label: "Sintoma", value: "Cefaleia + náusea" },
                          { icon: Brain, label: "Hipótese", value: "Enxaqueca sem aura" },
                          { icon: ClipboardList, label: "Conduta", value: "Sumatriptano 50mg" },
                        ].map((row, i) => (
                          <motion.div
                            key={i}
                            initial={{ opacity: 0, x: -8 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: 0.8 + i * 0.12 }}
                            className="flex items-center gap-2.5 bg-white/70 backdrop-blur-sm rounded-lg px-2.5 py-1.5"
                          >
                            <row.icon className="w-3 h-3 flex-shrink-0" style={{ color: TEAL }} strokeWidth={2.25} />
                            <span className="text-[10px] text-gray-500 font-medium w-14">{row.label}</span>
                            <span className="text-[11px] font-semibold text-gray-900 flex-1 truncate">{row.value}</span>
                          </motion.div>
                        ))}
                      </div>
                    </motion.div>

                    {/* progress bar */}
                    <motion.div
                      initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 1.0 }}
                      className="bg-white rounded-2xl p-3.5 shadow-sm border border-gray-100"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-1.5">
                          <CheckCircle className="w-3 h-3" style={{ color: TEAL }} />
                          <span className="text-[11px] font-semibold text-gray-700">Confiança da análise</span>
                        </div>
                        <span className="text-[12px] font-bold tabular-nums" style={{ color: TEAL, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>96%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                        <motion.div
                          className="h-full rounded-full relative"
                          style={{ background: `linear-gradient(to right, ${TEAL}, #5cc4b3)` }}
                          initial={{ width: 0 }}
                          whileInView={{ width: "96%" }}
                          viewport={{ once: true }}
                          transition={{ duration: 1.4, delay: 1.1, ease: "easeOut" }}
                        >
                          <motion.span
                            className="absolute inset-y-0 right-0 w-6 bg-white/40 blur-sm"
                            animate={{ x: [-100, 0] }}
                            transition={{ duration: 1.4, delay: 1.1, ease: "easeOut" }}
                          />
                        </motion.div>
                      </div>
                    </motion.div>
                  </div>

                  {/* footer */}
                  <div className="px-4 py-2.5 bg-white border-t border-gray-100 flex items-center justify-center">
                    <span className="text-[11px] text-gray-500">Pronto em segundos · Vissmed IA</span>
                  </div>
                </div>
              </div>
            </AnimatedSection>
          </div>
        </div>
      </section>
      {/* MOBILE */}
      <section id="mobile" className="relative py-20 md:py-28 bg-gray-50 overflow-hidden">
        <div className="relative max-w-6xl mx-auto px-6 md:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-16 md:gap-20 items-center">
            {/* LEFT: copy + features */}
            <AnimatedSection>
              <div className="inline-flex items-center gap-2.5 mb-5">
                <Smartphone className="w-5 h-5" style={{ color: TEAL }} />
                <span className="text-sm font-semibold uppercase tracking-[0.2em]" style={{ color: TEAL }}>Mobile</span>
              </div>
              <h2 className="text-3xl md:text-5xl font-bold text-gray-900 mb-5 leading-[1.1]" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Sua clínica <span style={{ color: TEAL }}>na palma</span> da mão
              </h2>
              <p className="text-base md:text-lg text-gray-600 mb-10 leading-relaxed max-w-md">
                Interface otimizada para celular com todas as funcionalidades do desktop. Atenda, agende e acompanhe de qualquer lugar.
              </p>

              <div className="grid grid-cols-2 gap-x-8 gap-y-5 mb-8 max-w-md">
                {[
                  { value: "100%", label: "Funcionalidades web" },
                  { value: "iOS · Android", label: "Compatível com todos" },
                ].map((stat, i) => (
                  <div key={i} data-testid={`mobile-stat-${i}`}>
                    <div className="text-2xl md:text-3xl font-bold mb-1" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", color: TEAL }}>
                      {stat.value}
                    </div>
                    <p className="text-xs text-gray-500 font-medium">{stat.label}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-3 max-w-md">
                {[
                  { icon: CircleDot, text: "Menu circular intuitivo" },
                  { icon: LayoutGrid, text: "Cards de status com ações rápidas" },
                  { icon: SlidersHorizontal, text: "Estatísticas e filtros adaptados" },
                  { icon: CalendarDays, text: "Agenda completa na palma da mão" },
                  { icon: ClipboardList, text: "Prontuário eletrônico mobile" },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3" data-testid={`mobile-feature-${i}`}>
                    <item.icon className="w-4 h-4 flex-shrink-0" strokeWidth={2.25} style={{ color: TEAL }} />
                    <span className="text-sm text-gray-700">{item.text}</span>
                  </div>
                ))}
              </div>
            </AnimatedSection>

            {/* RIGHT: pure-CSS phone mockup with coded UI */}
            <AnimatedSection className="flex justify-center" delay={0.15}>
              <div className="relative mx-auto w-full max-w-[300px]">
                <div className="absolute -inset-10 rounded-[3rem] blur-3xl pointer-events-none" style={{ background: `radial-gradient(circle at 50% 30%, ${TEAL}22, transparent 70%)` }} />

                {/* phone frame — light, clean */}
                <div className="relative w-[280px] h-[570px] rounded-[2.75rem] bg-white p-2 shadow-[0_30px_60px_-15px_rgba(0,0,0,0.18),0_0_0_1px_rgba(0,0,0,0.04)] mx-auto border border-gray-100">
                  {/* dynamic island */}
                  <div className="absolute left-1/2 -translate-x-1/2 top-3.5 w-20 h-5 rounded-full bg-gray-900 z-20" />

                  <div className="relative w-full h-full rounded-[2.25rem] bg-gradient-to-b from-gray-50 to-white overflow-hidden flex flex-col border border-gray-100">
                    {/* status bar */}
                    <div className="flex items-center justify-between px-6 pt-3 pb-1 text-[10px] font-semibold text-gray-700 tabular-nums">
                      <span>9:41</span>
                      <div className="flex items-center gap-1.5">
                        <div className="flex gap-[2px]">
                          {[3,4,5,6].map((h, i) => (
                            <span key={i} className="w-[2px] rounded-[1px] bg-gray-700" style={{ height: `${h}px` }} />
                          ))}
                        </div>
                        <span className="text-[8px] font-bold">5G</span>
                        <div className="relative w-4 h-2 rounded-[3px] border border-gray-700">
                          <span className="absolute inset-0.5 rounded-[1px] bg-gray-700" />
                        </div>
                      </div>
                    </div>

                    {/* header */}
                    <div className="px-5 pt-4 pb-3">
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <p className="text-[10px] text-gray-400 font-medium">Bom dia,</p>
                          <p className="text-sm font-bold text-gray-900" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Dra. Ana Souza</p>
                        </div>
                        <div className="relative w-9 h-9 rounded-full flex items-center justify-center border border-gray-100" style={{ backgroundColor: `${TEAL}10` }}>
                          <Bell className="w-4 h-4" style={{ color: TEAL }} />
                          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full ring-2 ring-white" style={{ backgroundColor: TEAL }} />
                        </div>
                      </div>

                      {/* today stats */}
                      <div className="grid grid-cols-3 gap-2 mb-4">
                        {[
                          { v: "12", l: "Hoje" },
                          { v: "08", l: "Pendentes" },
                          { v: "04", l: "Concluídas" },
                        ].map((s, i) => (
                          <div key={i} className="bg-white rounded-xl p-2.5 text-center border border-gray-100">
                            <div className="text-base font-bold" style={{ color: TEAL, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{s.v}</div>
                            <p className="text-[8px] text-gray-500 font-medium">{s.l}</p>
                          </div>
                        ))}
                      </div>

                      {/* next appointment card */}
                      <div className="relative rounded-xl p-3 mb-3 text-white overflow-hidden shadow-[0_8px_20px_-8px_rgba(74,159,145,0.55)]" style={{ background: `linear-gradient(135deg, ${TEAL}, #5cc4b3)` }}>
                        <div className="relative flex items-center gap-1.5 mb-2">
                          <Clock className="w-3 h-3" />
                          <span className="text-[9px] font-semibold uppercase tracking-wider opacity-90">Próxima consulta</span>
                        </div>
                        <p className="relative text-sm font-bold mb-0.5" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Carlos Mendes</p>
                        <p className="relative text-[10px] opacity-80 mb-2">Cardiologia · 09:30</p>
                        <div className="relative flex items-center justify-between pt-2 border-t border-white/20">
                          <div className="flex items-center gap-1">
                            <Video className="w-3 h-3" />
                            <span className="text-[9px] font-medium">Telemedicina</span>
                          </div>
                          <span className="text-[9px] font-bold bg-white/25 rounded-full px-2 py-0.5">em 15 min</span>
                        </div>
                      </div>

                      {/* mini agenda list */}
                      <div className="space-y-1.5">
                        {[
                          { h: "10:30", n: "Mariana Lima", t: "Retorno" },
                          { h: "11:15", n: "Pedro Santos", t: "Consulta" },
                          { h: "14:00", n: "Júlia Costa", t: "Exame" },
                        ].map((a, i) => (
                          <div key={i} className="flex items-center gap-2.5 bg-white rounded-lg p-2 border border-gray-100">
                            <div className="flex flex-col items-center justify-center w-9 py-0.5 rounded-md" style={{ backgroundColor: `${TEAL}10` }}>
                              <span className="text-[9px] font-bold tabular-nums leading-none" style={{ color: TEAL }}>{a.h}</span>
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-[10px] font-semibold text-gray-900 truncate">{a.n}</p>
                              <p className="text-[8px] text-gray-500">{a.t}</p>
                            </div>
                            <ChevronRight className="w-3 h-3 text-gray-300 flex-shrink-0" />
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* bottom nav */}
                    <div className="mt-auto bg-white border-t border-gray-100 px-4 py-2.5 flex items-center justify-around">
                      {[
                        { icon: LayoutGrid, active: true },
                        { icon: Calendar, active: false },
                        { icon: Users, active: false },
                        { icon: ClipboardList, active: false },
                      ].map((n, i) => (
                        <div key={i} className="flex flex-col items-center gap-1">
                          <n.icon className="w-4 h-4" style={{ color: n.active ? TEAL : "#cbd5e1" }} strokeWidth={n.active ? 2.25 : 2} />
                          {n.active && <div className="w-1 h-1 rounded-full" style={{ backgroundColor: TEAL }} />}
                        </div>
                      ))}
                    </div>
                    {/* home indicator */}
                    <div className="flex items-center justify-center pb-1.5 bg-white">
                      <div className="w-20 h-1 rounded-full bg-gray-300" />
                    </div>
                  </div>
                </div>
              </div>
            </AnimatedSection>
          </div>
        </div>
      </section>
      {/* TELEMEDICINE */}
      <section id="telemedicina" className="relative py-20 md:py-28 bg-white overflow-hidden">
        <div className="relative max-w-6xl mx-auto px-6 md:px-8">
          <AnimatedSection>
            <SectionHeader
              eyebrow="Telemedicina"
              title="Consultas a distância,"
              highlight="sem limites"
              subtitle="Videochamada integrada com pagamento online, prontuário em tempo real e lembretes automáticos. Do agendamento à prescrição, tudo em uma única plataforma."
            />
          </AnimatedSection>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-16 md:gap-20 items-center mb-16">
            {/* LEFT: coded videocall mockup */}
            <AnimatedSection className="flex justify-center">
              <div className="relative w-full max-w-[460px]">
                <div className="absolute -inset-6 rounded-[2rem] blur-2xl pointer-events-none" style={{ background: `linear-gradient(135deg, ${TEAL}14, transparent)` }} />
                <div className="relative rounded-2xl bg-white shadow-xl overflow-hidden border border-gray-200">
                  {/* top bar */}
                  <div className="flex items-center justify-between px-4 py-2.5 bg-gray-50 border-b border-gray-200">
                    <div className="flex items-center gap-2">
                      <div className="flex gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full bg-gray-300" />
                        <div className="w-2.5 h-2.5 rounded-full bg-gray-300" />
                        <div className="w-2.5 h-2.5 rounded-full bg-gray-300" />
                      </div>
                      <span className="text-[10px] text-gray-500 font-medium ml-2">vissmed.app/consulta/8421</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: TEAL }} />
                      <span className="text-[10px] font-bold tracking-wider" style={{ color: TEAL }}>AO VIVO</span>
                    </div>
                  </div>

                  {/* main call area */}
                  <div className="relative aspect-[4/3]" style={{ background: `linear-gradient(135deg, ${TEAL}10, #f8fafc)` }}>
                    {/* doctor large tile */}
                    <div className="absolute inset-3 rounded-xl overflow-hidden flex items-center justify-center bg-white border border-gray-200">
                      <div className="flex flex-col items-center gap-2">
                        <div className="w-16 h-16 rounded-full flex items-center justify-center text-white text-xl font-bold" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", backgroundColor: TEAL }}>AS</div>
                        <span className="text-[11px] font-semibold text-gray-900">Dra. Ana Souza</span>
                        <span className="text-[9px] text-gray-500">Cardiologia</span>
                      </div>

                      {/* live caption (IA transcription) */}
                      <div className="absolute bottom-3 left-3 right-3 px-3 py-1.5 rounded-lg bg-gray-50 border border-gray-200">
                        <div className="flex items-center gap-2 mb-0.5">
                          <Brain className="w-3 h-3" style={{ color: TEAL }} />
                          <span className="text-[8px] font-bold uppercase tracking-wider" style={{ color: TEAL }}>IA Transcrevendo</span>
                        </div>
                        <p className="text-[10px] text-gray-700 leading-snug">"Carlos, sua pressão está estável. Vou ajustar a dose..."</p>
                      </div>
                    </div>

                    {/* patient PiP */}
                    <div className="absolute top-5 right-5 w-20 h-24 rounded-lg overflow-hidden border border-gray-200 shadow-md flex items-center justify-center bg-white">
                      <div className="flex flex-col items-center gap-1">
                        <div className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] text-white font-bold" style={{ backgroundColor: `${TEAL}cc` }}>CM</div>
                        <span className="text-[8px] text-gray-500">Você</span>
                      </div>
                    </div>

                    {/* time badge */}
                    <div className="absolute top-5 left-5 px-2 py-0.5 rounded-full bg-white border border-gray-200 text-[9px] text-gray-700 font-semibold shadow-sm">
                      <span className="tabular-nums">12:43</span>
                    </div>
                  </div>

                  {/* call controls */}
                  <div className="flex items-center justify-center gap-3 py-3 bg-gray-50 border-t border-gray-200">
                    <button className="w-9 h-9 rounded-full bg-white border border-gray-200 flex items-center justify-center hover:border-gray-300 transition">
                      <Mic className="w-4 h-4 text-gray-600" />
                    </button>
                    <button className="w-9 h-9 rounded-full flex items-center justify-center" style={{ backgroundColor: `${TEAL}1A` }}>
                      <Video className="w-4 h-4" style={{ color: TEAL }} />
                    </button>
                    <button className="w-11 h-11 rounded-full hover:opacity-90 transition flex items-center justify-center shadow-md" style={{ backgroundColor: TEAL }}>
                      <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="currentColor"><path d="M21 15.46l-5.27-.61-2.52 2.52a15.045 15.045 0 01-6.59-6.58l2.53-2.53L8.54 3H3.03C2.45 13.18 10.82 21.55 21 20.97v-5.51z"/></svg>
                    </button>
                    <button className="w-9 h-9 rounded-full bg-white border border-gray-200 flex items-center justify-center hover:border-gray-300 transition">
                      <FileText className="w-4 h-4 text-gray-600" />
                    </button>
                    <button className="w-9 h-9 rounded-full bg-white border border-gray-200 flex items-center justify-center hover:border-gray-300 transition">
                      <Users className="w-4 h-4 text-gray-600" />
                    </button>
                  </div>
                </div>

                {/* floating prontuario card */}
                <div className="absolute -bottom-4 -right-4 md:-right-6 w-44 rounded-xl bg-white shadow-xl border border-gray-200 p-3 hidden md:block">
                  <div className="flex items-center gap-2 mb-2">
                    <FileText className="w-4 h-4" style={{ color: TEAL }} />
                    <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: TEAL }}>Prontuário ao vivo</span>
                  </div>
                  <p className="text-[10px] text-gray-700 leading-snug mb-1">PA: 130/85 mmHg</p>
                  <p className="text-[10px] text-gray-700 leading-snug mb-1">FC: 78 bpm</p>
                  <p className="text-[10px] text-gray-500 leading-snug">+ Losartana 50mg</p>
                </div>
              </div>
            </AnimatedSection>

            {/* RIGHT: features */}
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
                    <item.icon className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: TEAL }} />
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
                    <div className="mx-auto mb-3 flex items-center justify-center">
                      <item.icon className="w-7 h-7" style={{ color: TEAL }} />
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
      <section id="assinatura" className="relative py-20 md:py-28 bg-white overflow-hidden">
        <div className="relative max-w-6xl mx-auto px-6 md:px-8">
          <AnimatedSection>
            <SectionHeader
              eyebrow="Documentação clínica"
              title="Assinatura digital"
              highlight="integrada"
              subtitle="Emita e assine documentos médicos com validade jurídica diretamente pelo sistema. Sem impressão, sem carimbo, sem complicação."
            />
          </AnimatedSection>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-16 md:gap-20 items-center mb-16">
            {/* LEFT: documents list (minimalist, no boxes) */}
            <AnimatedSection>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] mb-6" style={{ color: TEAL }}>Documentos suportados</p>
              <div className="space-y-4">
                {[
                  { icon: ClipboardList, title: "Receitas e prescrições", desc: "Receita simples, controle especial e uso contínuo, geradas a partir do prontuário com assinatura válida." },
                  { icon: FileText, title: "Atestados médicos", desc: "Comparecimento, afastamento e declarações diversas, prontos para download pelo paciente." },
                  { icon: Search, title: "Pedidos de exames", desc: "Laboratoriais, de imagem e complementares, vinculados ao prontuário com rastreabilidade." },
                  { icon: FileBadge, title: "Laudos e relatórios", desc: "Relatórios para convênios, seguradoras e encaminhamentos, formatados automaticamente." },
                  { icon: Stethoscope, title: "Encaminhamentos", desc: "Para especialistas com histórico clínico, exames e diagnóstico do paciente." },
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-4" data-testid={`sig-doc-${i}`}>
                    <item.icon className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: TEAL }} />
                    <div>
                      <h4 className="text-sm font-semibold text-gray-900 mb-1">{item.title}</h4>
                      <p className="text-sm text-gray-500 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </AnimatedSection>

            {/* RIGHT: coded prescription mockup */}
            <AnimatedSection delay={0.15} className="flex justify-center">
              <div className="relative w-full max-w-[420px]">
                <div className="absolute -inset-6 rounded-[2rem] blur-2xl pointer-events-none" style={{ background: `linear-gradient(135deg, ${TEAL}14, transparent)` }} />

                {/* document card */}
                <div className="relative rounded-2xl bg-white shadow-xl overflow-hidden border border-gray-200">
                  {/* doc header */}
                  <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <ClipboardList className="w-4 h-4" style={{ color: TEAL }} />
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-700">Receita Médica</span>
                    </div>
                    <span className="text-[10px] text-gray-400 tabular-nums">#RM-2026-08421</span>
                  </div>

                  {/* doc body */}
                  <div className="px-6 py-5 space-y-4">
                    {/* patient info */}
                    <div className="space-y-1">
                      <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">Paciente</p>
                      <p className="text-sm font-semibold text-gray-900">Carlos Mendes</p>
                      <p className="text-[11px] text-gray-500">CPF 123.456.789-00 · 48 anos</p>
                    </div>

                    {/* prescription items */}
                    <div className="space-y-2.5 pt-2">
                      <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-400">Prescrição</p>
                      {[
                        { name: "Losartana 50mg", dose: "1 comp · 1x ao dia · 30 dias" },
                        { name: "Atorvastatina 20mg", dose: "1 comp à noite · 30 dias" },
                        { name: "AAS 100mg", dose: "1 comp ao dia · uso contínuo" },
                      ].map((m, i) => (
                        <div key={i} className="flex items-start gap-2.5">
                          <div className="w-1 h-1 rounded-full mt-2 flex-shrink-0" style={{ backgroundColor: TEAL }} />
                          <div>
                            <p className="text-sm font-medium text-gray-900 leading-tight">{m.name}</p>
                            <p className="text-[11px] text-gray-500">{m.dose}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* signature block */}
                  <div className="px-6 py-4 border-t border-gray-100 bg-gray-50/50">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <CheckCircle className="w-3.5 h-3.5 flex-shrink-0" style={{ color: TEAL }} />
                          <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: TEAL }}>Assinado digitalmente</span>
                        </div>
                        <p className="text-[11px] font-semibold text-gray-900 truncate">Dra. Ana Souza · CRM-SP 123.456</p>
                        <p className="text-[10px] text-gray-500 tabular-nums">ICP-Brasil · 08/05/2026 12:43</p>
                      </div>
                      <div className="w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${TEAL}14` }}>
                        <Fingerprint className="w-6 h-6" style={{ color: TEAL }} />
                      </div>
                    </div>
                  </div>
                </div>

              </div>
            </AnimatedSection>
          </div>

          {/* "Como funciona" steps — full-width, minimalist */}
          <AnimatedSection delay={0.2}>
            <div className="rounded-2xl p-8 md:p-10 bg-gray-50 border border-gray-200">
              <h3 className="text-xl md:text-2xl font-bold text-gray-900 mb-3 text-center" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Como funciona
              </h3>
              <p className="text-sm text-gray-500 text-center mb-10 max-w-xl mx-auto">
                Da consulta à entrega ao paciente — em quatro passos integrados, sem sair do sistema.
              </p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                {[
                  { step: "01", label: "Prontuário", desc: "O médico preenche durante a consulta", icon: FileText },
                  { step: "02", label: "Geração", desc: "Documento gerado automaticamente", icon: ClipboardList },
                  { step: "03", label: "Assinatura", desc: "Validação digital com um clique", icon: Fingerprint },
                  { step: "04", label: "Entrega", desc: "Paciente acessa e baixa pelo portal", icon: CheckCircle },
                ].map((item, i) => (
                  <div key={i} className="text-center" data-testid={`sig-step-${i}`}>
                    <div className="mx-auto mb-3 flex items-center justify-center">
                      <item.icon className="w-7 h-7" style={{ color: TEAL }} />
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
      {/* PORTAL DO PACIENTE */}
      <section id="portal-paciente" className="relative py-20 md:py-28 bg-gray-50 overflow-hidden">
        <div className="relative max-w-6xl mx-auto px-6 md:px-8">
          <AnimatedSection>
            <SectionHeader
              eyebrow="Portal do paciente"
              title="Seus pacientes no"
              highlight="controle"
              subtitle="Um espaço seguro e exclusivo para cada paciente acompanhar consultas, baixar documentos, pagar e gerenciar a privacidade — disponível 24 horas, sem aplicativo."
            />
          </AnimatedSection>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-16 md:gap-20 items-center mb-16">
            {/* LEFT: capability list */}
            <AnimatedSection>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] mb-6" style={{ color: TEAL }}>O que o paciente faz sozinho</p>
              <div className="space-y-4">
                {[
                  { icon: Shield, title: "Login com código por e-mail", desc: "Sem senha decorada. Acesso por código de 6 dígitos enviado ao e-mail, com cadastro guiado e verificação por CPF." },
                  { icon: Calendar, title: "Consultas e telemedicina", desc: "Visualizar agendamentos, confirmar presença, cancelar (com reembolso em crédito) e entrar direto na sala de vídeo." },
                  { icon: FileText, title: "Documentos médicos", desc: "Receituários, atestados, laudos e exames disponíveis para download imediato, com auditoria de cada visualização." },
                  { icon: CreditCard, title: "Financeiro e NFS-e", desc: "Histórico completo de pagamentos e emissão da própria nota fiscal de serviço, sem precisar pedir à recepção." },
                  { icon: Sparkles, title: "Créditos pré-pagos", desc: "Recarga via Stripe (PIX ou cartão) para usar em consultas e telemedicina, com extrato detalhado e reembolso automático." },
                  { icon: CalendarDays, title: "Agendamento próprio", desc: "Marcar nova consulta com dados pré-preenchidos, escolhendo profissional, data e horário disponíveis." },
                  { icon: Bell, title: "Notificações centralizadas", desc: "Lembretes da clínica, mensagens do WhatsApp e alertas importantes em uma caixa de entrada única." },
                  { icon: LockIcon, title: "Privacidade LGPD", desc: "Solicitar exportação ou exclusão de dados, ver o log completo de acessos e revogar consentimentos a qualquer momento." },
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-4" data-testid={`portal-cap-${i}`}>
                    <item.icon className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: TEAL }} />
                    <div>
                      <h4 className="text-sm font-semibold text-gray-900 mb-1">{item.title}</h4>
                      <p className="text-sm text-gray-500 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <Link href="/portal-paciente">
                <span
                  className="inline-flex items-center gap-2 mt-8 px-6 py-3 text-sm font-semibold text-white rounded-full transition-all cursor-pointer hover:opacity-90 shadow-sm"
                  style={{ backgroundColor: TEAL }}
                  data-testid="link-portal-learn-more"
                >
                  Conhecer o Portal
                  <ArrowRight className="w-4 h-4" />
                </span>
              </Link>
            </AnimatedSection>

            {/* RIGHT: coded portal mockup (phone) */}
            <AnimatedSection delay={0.15} className="flex justify-center">
              <div className="relative w-full max-w-[320px]">
                <div className="absolute -inset-10 rounded-[3rem] blur-3xl pointer-events-none" style={{ background: `radial-gradient(circle at 50% 30%, ${TEAL}22, transparent 70%)` }} />

                {/* phone frame — light, clean */}
                <div className="relative rounded-[2.75rem] bg-white p-2 shadow-[0_30px_60px_-15px_rgba(0,0,0,0.18),0_0_0_1px_rgba(0,0,0,0.04)] mx-auto border border-gray-100">
                  {/* dynamic island */}
                  <div className="absolute left-1/2 -translate-x-1/2 top-3.5 w-20 h-5 rounded-full bg-gray-900 z-20" />

                  <div className="relative rounded-[2.25rem] bg-gradient-to-b from-gray-50 to-white overflow-hidden border border-gray-100">
                    {/* status bar */}
                    <div className="flex items-center justify-between px-6 pt-3 pb-1 text-[10px] font-semibold text-gray-700 tabular-nums">
                      <span>9:41</span>
                      <div className="flex items-center gap-1.5">
                        <div className="flex gap-[2px]">
                          {[3,4,5,6].map((h, i) => (
                            <span key={i} className="w-[2px] rounded-[1px] bg-gray-700" style={{ height: `${h}px` }} />
                          ))}
                        </div>
                        <span className="text-[8px] font-bold">5G</span>
                        <div className="relative w-4 h-2 rounded-[3px] border border-gray-700">
                          <span className="absolute inset-0.5 rounded-[1px] bg-gray-700" />
                        </div>
                      </div>
                    </div>

                    {/* portal header */}
                    <div className="px-5 pt-4 pb-4 flex items-center justify-between">
                      <div>
                        <p className="text-[10px] text-gray-400 uppercase tracking-wider font-medium">Portal · Clínica Vissmed</p>
                        <h3 className="text-base font-bold text-gray-900 mt-0.5" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>Olá, Maria</h3>
                      </div>
                      <div className="w-9 h-9 rounded-full flex items-center justify-center text-[11px] font-bold text-white border border-gray-100" style={{ backgroundColor: TEAL, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>MS</div>
                    </div>

                    {/* next appointment card */}
                    <div className="px-5 pb-4">
                      <p className="text-[10px] font-semibold uppercase tracking-wider mb-2" style={{ color: TEAL }}>Próxima consulta</p>
                      <div className="rounded-xl p-3 bg-white border border-gray-100">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-bold text-gray-900">Dr. Felipe Costa</span>
                          <div className="w-6 h-6 rounded-full flex items-center justify-center" style={{ backgroundColor: `${TEAL}10` }}>
                            <Video className="w-3 h-3" style={{ color: TEAL }} />
                          </div>
                        </div>
                        <p className="text-[11px] text-gray-500 mb-3">Cardiologia · Telemedicina</p>
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] text-gray-700 tabular-nums font-medium">12/05/2026 · 14h30</span>
                          <span className="text-[10px] font-semibold tabular-nums" style={{ color: TEAL }}>Confirmada</span>
                        </div>
                      </div>
                    </div>

                    {/* shortcuts grid */}
                    <div className="px-5 pb-4">
                      <p className="text-[10px] font-semibold uppercase tracking-wider mb-2 text-gray-400">Atalhos</p>
                      <div className="grid grid-cols-4 gap-2">
                        {[
                          { icon: Calendar, label: "Agendar" },
                          { icon: FileText, label: "Docs" },
                          { icon: CreditCard, label: "Pagar" },
                          { icon: Sparkles, label: "Créditos" },
                        ].map((s, i) => (
                          <div key={i} className="flex flex-col items-center gap-1.5 py-2.5 rounded-xl bg-white border border-gray-100">
                            <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${TEAL}12` }}>
                              <s.icon className="w-3.5 h-3.5" style={{ color: TEAL }} />
                            </div>
                            <span className="text-[9px] text-gray-600 font-medium">{s.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* notifications strip */}
                    <div className="px-5 pb-4">
                      <p className="text-[10px] font-semibold uppercase tracking-wider mb-2 text-gray-400">Notificações</p>
                      <div className="space-y-1.5">
                        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-white border border-gray-100">
                          <div className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${TEAL}12` }}>
                            <Bell className="w-3 h-3" style={{ color: TEAL }} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-semibold text-gray-900 truncate">Receita disponível</p>
                            <p className="text-[9px] text-gray-500 truncate">Liberada para download</p>
                          </div>
                        </div>
                        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-white border border-gray-100">
                          <div className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${TEAL}12` }}>
                            <CheckCircle className="w-3 h-3" style={{ color: TEAL }} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-semibold text-gray-900 truncate">Pagamento confirmado</p>
                            <p className="text-[9px] text-gray-500 truncate tabular-nums">R$ 250,00 · Telemedicina</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* home indicator */}
                    <div className="flex items-center justify-center pb-2 pt-1">
                      <div className="w-20 h-1 rounded-full bg-gray-300" />
                    </div>
                  </div>
                </div>
              </div>
            </AnimatedSection>
          </div>

          {/* benefit strip */}
          <AnimatedSection delay={0.2}>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-10 pt-10 border-t border-gray-200">
              {[
                { value: "24/7", label: "Disponível" },
                { value: "0", label: "Apps para instalar" },
                { value: "100%", label: "LGPD compliant" },
                { value: "1 link", label: "Por clínica" },
              ].map((s, i) => (
                <div key={i} className="text-center md:text-left">
                  <p className="text-3xl md:text-4xl font-bold mb-1 tabular-nums" style={{ color: TEAL, fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{s.value}</p>
                  <p className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold">{s.label}</p>
                </div>
              ))}
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* APRESENTAÇÃO */}
      <section id="apresentacao" className="relative py-20 md:py-28 bg-gray-50">
        <div className="max-w-5xl mx-auto px-6 md:px-8">
          <AnimatedSection>
            <SectionHeader
              eyebrow="Apresentação"
              title="Conheça o"
              highlight="Vissmed"
              subtitle="Assista ao vídeo e descubra como a plataforma transforma a gestão da sua clínica."
            />
          </AnimatedSection>
          <AnimatedSection delay={0.1}>
            <div className="relative rounded-3xl overflow-hidden shadow-xl border border-gray-200 bg-black aspect-video">
              <iframe
                src="https://drive.google.com/file/d/1gNlAxVMMKuamheJI2J6fPxHpW84KRywo/preview"
                title="Apresentação Vissmed"
                allow="autoplay; encrypted-media"
                allowFullScreen
                className="absolute inset-0 w-full h-full"
                data-testid="iframe-presentation-video"
              />
              <div
                aria-hidden="true"
                className="absolute top-0 right-0 w-16 h-14 z-10 bg-transparent cursor-default"
                onClick={(e) => e.preventDefault()}
              />
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* PARCEIROS */}
      <section id="parceiros" className="relative py-20 md:py-28 bg-white">
        <div className="max-w-6xl mx-auto px-6 md:px-8">
          <AnimatedSection>
            <SectionHeader
              eyebrow="Parceiros"
              title="Nossos"
              highlight="Parceiros"
              subtitle="Trabalhamos com os melhores para oferecer soluções completas."
            />
          </AnimatedSection>
          <AnimatedSection delay={0.1}>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 mt-4 max-w-4xl mx-auto">
              {[
                { src: partnerDoctorSul, alt: "Doctor Sul" },
                { src: partnerCedeclin, alt: "Cedeclin" },
                { src: partnerAmme, alt: "AMME" },
                { src: partnerAsbeviclin, alt: "Rede AsbeviClin" },
              ].map((p) => (
                <div
                  key={p.alt}
                  data-testid={`partner-${p.alt.toLowerCase().replace(/\s+/g, "-")}`}
                  className="aspect-[3/2] rounded-2xl overflow-hidden flex items-center justify-center transition-transform hover:-translate-y-1 shadow-sm"
                  style={{ backgroundColor: TEAL }}
                >
                  <img
                    src={p.src}
                    alt={p.alt}
                    className="w-full h-full object-cover mix-blend-luminosity"
                    style={{ filter: "brightness(1.05)" }}
                    loading="lazy"
                  />
                </div>
              ))}
            </div>
          </AnimatedSection>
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

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-7 items-stretch">
            {dynamicPlans.map((plan: any, i: number) => (
              <AnimatedSection key={i} delay={i * 0.1} className="h-full">
                <div
                  className="relative rounded-3xl h-full flex flex-col bg-white overflow-hidden border border-gray-200 hover:border-gray-300 hover:shadow-md transition-all duration-300"
                  data-testid={`card-plan-${plan.name.toLowerCase()}`}
                >
                  <div className="p-8 flex-1 flex flex-col">
                    {/* header */}
                    <div className="mb-6">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] mb-2" style={{ color: TEAL }}>
                        {plan.tagline}
                      </p>
                      <h3 className="text-2xl font-bold text-gray-900 mb-1.5" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                        {plan.name}
                      </h3>
                      <p className="text-sm text-gray-500 leading-relaxed">{plan.description || plan.desc}</p>
                    </div>

                    {/* price */}
                    <div className="mb-6 pb-6 border-b border-gray-100">
                      <div className="flex items-end gap-1.5">
                        <span className="text-base text-gray-500 mb-1.5">R$</span>
                        <motion.span
                          key={billingAnnual ? "annual" : "monthly"}
                          initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.3 }}
                          className="text-5xl font-bold text-gray-900 leading-none tabular-nums"
                          style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
                        >
                          {billingAnnual ? plan.priceAnnual : plan.priceMonthly}
                        </motion.span>
                        <span className="text-sm text-gray-500 mb-2">/mês</span>
                      </div>
                      <div className="mt-2 h-5 flex items-center gap-2">
                        {billingAnnual ? (
                          <>
                            <span className="text-xs text-gray-400 line-through tabular-nums">R$ {plan.priceMonthly}</span>
                            <span className="text-[10px] font-semibold" style={{ color: TEAL }}>
                              -{plan.discount}%
                            </span>
                          </>
                        ) : (
                          <span className="text-xs text-gray-400">Cobrado mensalmente</span>
                        )}
                      </div>
                    </div>

                    {/* features */}
                    <div className="flex-1 space-y-3 mb-8">
                      {(plan.features || []).map((f: any, fi: number) => (
                        <div key={fi} className="flex items-start gap-2.5">
                          {f.included ? (
                            <Check className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: TEAL }} strokeWidth={2.5} />
                          ) : (
                            <X className="w-4 h-4 flex-shrink-0 mt-0.5 text-gray-300" strokeWidth={2.5} />
                          )}
                          <span className={`text-sm leading-relaxed ${f.included ? "text-gray-700" : "text-gray-400"}`}>{f.text}</span>
                        </div>
                      ))}
                    </div>

                    {/* CTA */}
                    <button
                      onClick={() => scrollTo("cta")}
                      className="w-full py-3.5 text-sm font-semibold rounded-full transition-all border-2 hover:bg-gray-50"
                      style={{ color: TEAL, borderColor: `${TEAL}40` }}
                      data-testid={`button-plan-${plan.name.toLowerCase()}`}
                    >
                      Começar agora
                    </button>
                    {billingAnnual && (
                      <p className="text-[11px] text-gray-400 text-center mt-3 tabular-nums">
                        Total anual: R$ {(plan.priceAnnual * 12).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                      </p>
                    )}
                  </div>
                </div>
              </AnimatedSection>
            ))}
          </div>

          <AnimatedSection delay={0.3}>
            <div className="mt-12 text-center">
              <p className="text-sm text-gray-500 mb-4">Precisa de mais créditos? Compre pacotes avulsos a qualquer momento.</p>
              <div className="flex flex-wrap justify-center gap-3">
                {dynamicAddons.map((addon: any, i: number) => (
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
      <section className="relative py-20 md:py-28 bg-white">
        <div className="max-w-6xl mx-auto px-6 md:px-8">
          <AnimatedSection>
            <SectionHeader
              eyebrow="Infraestrutura"
              title="Segurança, controle e"
              highlight="escalabilidade"
              subtitle="Uma infraestrutura robusta por trás de cada funcionalidade, garantindo proteção, controle e crescimento."
            />
          </AnimatedSection>

          {/* features grid — minimalist, no boxes */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8 mb-16">
            {[
              { icon: Building2, title: "Multi-clínica", desc: "Gerencie várias unidades em um único painel, com dados isolados por clínica." },
              { icon: Shield, title: "Segurança total", desc: "Dados criptografados, sessões protegidas e controle de acesso por função." },
              { icon: Monitor, title: "Painel TV", desc: "Fila de atendimento em tempo real, com nomes protegidos por privacidade." },
              { icon: Users, title: "Fila de espera", desc: "Cancelou? O sistema notifica via WhatsApp quem está na fila, automaticamente." },
              { icon: CreditCard, title: "Créditos de paciente", desc: "Cancelamentos pagos viram crédito automático, usado em futuros agendamentos." },
              { icon: UserCog, title: "Controle de acesso", desc: "4 níveis de permissão: master, admin, usuário e médico." },
            ].map((item, i) => (
              <AnimatedSection key={i} delay={(i % 2) * 0.08}>
                <div className="flex items-start gap-4" data-testid={`infra-card-${i}`}>
                  <item.icon className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: TEAL }} />
                  <div>
                    <h3 className="text-base font-semibold text-gray-900 mb-1.5" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>{item.title}</h3>
                    <p className="text-sm text-gray-500 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              </AnimatedSection>
            ))}
          </div>

          {/* stats — clean strip, no card */}
          <AnimatedSection delay={0.2}>
            <div className="border-t border-gray-200 pt-10">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
                {[
                  { value: "256", suffix: "-bit", label: "Criptografia AES" },
                  { value: "99.9", suffix: "%", label: "Uptime garantido" },
                  { value: "4", suffix: "", label: "Níveis de acesso" },
                  { value: "24", suffix: "/7", label: "Monitoramento" },
                ].map((stat, i) => (
                  <div key={i} data-testid={`infra-stat-${i}`}>
                    <div className="text-3xl md:text-4xl font-bold mb-1.5 tabular-nums" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", color: TEAL }}>
                      {stat.value}<span className="text-xl">{stat.suffix}</span>
                    </div>
                    <p className="text-xs text-gray-500 font-medium uppercase tracking-wider">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </AnimatedSection>
        </div>
      </section>
      {/* CTA */}
      <section
        id="cta"
        className="relative py-20 md:py-28 border-t border-gray-200 overflow-hidden"
        style={{
          backgroundImage: `url(${ctaBgImg})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        <div className="absolute inset-0 bg-white/85 backdrop-blur-[2px]" />
        <div className="relative max-w-5xl mx-auto px-6 md:px-8">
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
      <footer className="bg-gray-900 text-gray-300 pt-16 pb-8">
        <div className="max-w-7xl mx-auto px-6 md:px-8">
          {/* main grid */}
          <div className="grid grid-cols-2 md:grid-cols-12 gap-10 md:gap-8 pb-12 border-b border-gray-800">
            {/* brand column */}
            <div className="col-span-2 md:col-span-4">
              <div className="flex items-center gap-3 mb-5">
                <img src={logoPocket} alt="Vissmed" className="h-8 w-auto" />
              </div>
              <p className="text-sm text-gray-400 leading-relaxed mb-6 max-w-sm">
                Plataforma completa de gestão para clínicas e consultórios médicos no Brasil. Simplifique sua operação e foque no que importa: cuidar do paciente.
              </p>

              {/* contact */}
              <ul className="space-y-2.5 text-sm">
                <li className="flex items-center gap-3">
                  <Mail className="w-4 h-4 flex-shrink-0" style={{ color: TEAL }} />
                  <a href="mailto:contato@vissmed.com.br" className="text-gray-400 hover:text-white transition-colors" data-testid="footer-email">
                    contato@vissmed.com.br
                  </a>
                </li>
                <li className="flex items-center gap-3">
                  <Phone className="w-4 h-4 flex-shrink-0" style={{ color: TEAL }} />
                  <a href="https://wa.me/5551983237805" target="_blank" rel="noreferrer" className="text-gray-400 hover:text-white transition-colors tabular-nums" data-testid="footer-phone">
                    +55 (51) 98323-7805
                  </a>
                </li>
                <li className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: TEAL }} />
                  <span className="text-gray-400">Porto Alegre, RS · Brasil</span>
                </li>
              </ul>
            </div>

            {/* product nav */}
            <div className="col-span-1 md:col-span-2">
              <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-white mb-4" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Produto
              </h4>
              <ul className="space-y-2.5 text-sm">
                {[
                  { label: "Funcionalidades", id: "funcionalidades" },
                  { label: "Telemedicina", id: "telemedicina" },
                  { label: "WhatsApp", id: "whatsapp" },
                  { label: "IA Médica", id: "ia" },
                  { label: "Assinatura digital", id: "assinatura" },
                  { label: "Mobile", id: "mobile" },
                ].map((item) => (
                  <li key={item.id}>
                    <button onClick={() => scrollTo(item.id)} className="text-gray-400 hover:text-white transition-colors text-left" data-testid={`footer-link-${item.id}`}>
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* company */}
            <div className="col-span-1 md:col-span-2">
              <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-white mb-4" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Empresa
              </h4>
              <ul className="space-y-2.5 text-sm">
                <li><button onClick={() => scrollTo("historia")} className="text-gray-400 hover:text-white transition-colors text-left">Nossa história</button></li>
                <li><button onClick={() => scrollTo("planos")} className="text-gray-400 hover:text-white transition-colors text-left">Planos e preços</button></li>
                <li><button onClick={() => scrollTo("cta")} className="text-gray-400 hover:text-white transition-colors text-left">Contato</button></li>
              </ul>
            </div>

            {/* access */}
            <div className="col-span-1 md:col-span-2">
              <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-white mb-4" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Acesso
              </h4>
              <ul className="space-y-2.5 text-sm">
                <li><Link href="/auth"><span className="text-gray-400 hover:text-white transition-colors cursor-pointer">Entrar no sistema</span></Link></li>
                <li><Link href="/portal-paciente"><span className="text-gray-400 hover:text-white transition-colors cursor-pointer">Portal do paciente</span></Link></li>
                <li><Link href="/status"><span className="text-gray-400 hover:text-white transition-colors cursor-pointer">Status do sistema</span></Link></li>
                <li><a href="https://wa.me/5551983237805" target="_blank" rel="noreferrer" className="text-gray-400 hover:text-white transition-colors">Suporte WhatsApp</a></li>
                <li><Link href="/ajuda"><span className="text-gray-400 hover:text-white transition-colors cursor-pointer">Central de ajuda</span></Link></li>
              </ul>
            </div>

            {/* newsletter */}
            <div className="col-span-2 md:col-span-2">
              <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-white mb-4" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                Newsletter
              </h4>
              <p className="text-sm text-gray-400 leading-relaxed mb-4">
                Novidades, dicas de gestão e atualizações do Vissmed.
              </p>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = e.target as HTMLFormElement;
                  const input = form.elements.namedItem("nlEmail") as HTMLInputElement;
                  const email = input?.value?.trim();
                  if (!email) return;
                  try {
                    const res = await fetch("/api/newsletter/subscribe", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ email }),
                    });
                    const data = await res.json().catch(() => ({}));
                    if (res.ok) {
                      input.value = "";
                      toast.success(data.already ? "Você já estava inscrito!" : "Inscrição confirmada!");
                    } else {
                      toast.error(data.error || "Não foi possível inscrever. Tente novamente.");
                    }
                  } catch {
                    toast.error("Erro de conexão. Tente novamente.");
                  }
                }}
                className="flex items-center gap-2"
                data-testid="footer-newsletter-form"
              >
                <input
                  name="nlEmail"
                  type="email"
                  required
                  placeholder="Seu e-mail"
                  className="flex-1 min-w-0 px-3 py-2.5 rounded-full text-xs bg-gray-800 border border-gray-700 text-white placeholder-gray-500 outline-none focus:border-[#4a9f91] transition-colors"
                  data-testid="footer-newsletter-input"
                />
                <button
                  type="submit"
                  className="w-9 h-9 rounded-full flex items-center justify-center text-white transition-all hover:opacity-90 flex-shrink-0"
                  style={{ backgroundColor: TEAL }}
                  data-testid="footer-newsletter-submit"
                  aria-label="Inscrever"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>

          {/* bottom bar */}
          <div className="pt-8 flex flex-col md:flex-row items-center justify-between gap-5">
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-gray-500">
              <span className="inline-flex items-center gap-1.5">
                &copy; 2026 Vissmed. Todos os direitos reservados.
                <span className="text-gray-700">|</span>
                Desenvolvido por
                <a href="https://www.wescctech.com.br/" target="_blank" rel="noreferrer" aria-label="Wescctech" data-testid="link-wescctech" className="inline-flex items-center hover:opacity-80 transition-opacity">
                  <img src={wescctechLogo} alt="Wescctech" className="h-8 md:h-9 w-auto inline-block" data-testid="img-wescctech" />
                </a>
              </span>
              <Link href="/privacidade"><span className="hover:text-white transition-colors cursor-pointer">Política de privacidade</span></Link>
              <Link href="/termos"><span className="hover:text-white transition-colors cursor-pointer">Termos de uso</span></Link>
              <Link href="/lgpd"><span className="hover:text-white transition-colors cursor-pointer">LGPD</span></Link>
              <Link href="/cookies"><span className="hover:text-white transition-colors cursor-pointer">Cookies</span></Link>
            </div>

            {/* social */}
            <div className="flex items-center gap-2">
              {[
                { icon: Instagram, label: "Instagram", href: "https://www.instagram.com/vissmed.br" },
                { icon: Facebook, label: "Facebook", href: "https://www.facebook.com/people/VissMed/61578199171529/" },
              ].map((s, i) => (
                <a
                  key={i}
                  href={s.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={s.label}
                  className="w-9 h-9 rounded-full flex items-center justify-center bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-white transition-all"
                  data-testid={`footer-social-${s.label.toLowerCase()}`}
                >
                  <s.icon className="w-4 h-4" />
                </a>
              ))}
            </div>
          </div>

          {/* compliance line */}
          <div className="mt-8 pt-6 border-t border-gray-800 flex flex-col md:flex-row items-start md:items-center justify-start md:justify-center gap-3 md:gap-6 text-[11px] text-gray-500">
            <div className="flex items-center gap-2">
              <Shield className="w-3.5 h-3.5" style={{ color: TEAL }} />
              <span>Conformidade LGPD · Lei 13.709/2018</span>
            </div>
            <span className="hidden md:inline text-gray-700">·</span>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-3.5 h-3.5" style={{ color: TEAL }} />
              <span>Padrões CFM e Lei 14.063/2020</span>
            </div>
            <span className="hidden md:inline text-gray-700">·</span>
            <div className="flex items-center gap-2">
              <Fingerprint className="w-3.5 h-3.5" style={{ color: TEAL }} />
              <span>ICP-Brasil · Criptografia AES-256</span>
            </div>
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
                    <Icon className="w-5 h-5 flex-shrink-0" style={{ color: TEAL }} />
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
                        <Check className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: TEAL }} />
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

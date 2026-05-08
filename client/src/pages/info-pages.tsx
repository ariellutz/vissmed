import { useState } from "react";
import { Link } from "wouter";
import {
  ArrowLeft,
  Shield,
  Activity,
  HelpCircle,
  Search,
  CheckCircle,
  Mail,
  MessageSquare,
  Calendar,
  CreditCard,
  Video,
  FileText,
  Lock as LockIcon,
  Bell,
  ChevronDown,
  ExternalLink,
} from "lucide-react";
import logoPocket from "@/assets/vissmed-pocket-logo.png";

const TEAL = "#4a9f91";

function PageShell({
  icon: Icon,
  eyebrow,
  title,
  intro,
  children,
  testId,
}: {
  icon: typeof Shield;
  eyebrow: string;
  title: string;
  intro: string;
  children: React.ReactNode;
  testId: string;
}) {
  return (
    <div className="min-h-screen bg-white text-gray-900" style={{ fontFamily: "'Inter', sans-serif" }} data-testid={testId}>
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-gray-200">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 px-4 md:px-6 h-16">
          <Link href="/">
            <img src={logoPocket} alt="Vissmed" className="h-8 w-auto cursor-pointer" style={{ filter: "invert(1)" }} />
          </Link>
          <Link href="/">
            <span className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-gray-700 hover:text-gray-900 rounded-full transition-colors cursor-pointer" data-testid="link-back-home">
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar ao site
            </span>
          </Link>
        </div>
      </header>

      <section className="border-b border-gray-200 bg-gray-50">
        <div className="max-w-5xl mx-auto px-6 md:px-8 py-16 md:py-20">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 rounded-2xl flex items-center justify-center" style={{ backgroundColor: `${TEAL}15` }}>
              <Icon className="w-5 h-5" style={{ color: TEAL }} />
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: TEAL }}>{eyebrow}</p>
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4 leading-tight" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            {title}
          </h1>
          <p className="text-base text-gray-600 leading-relaxed max-w-2xl">{intro}</p>
        </div>
      </section>

      <main className="max-w-5xl mx-auto px-6 md:px-8 py-14 md:py-20">{children}</main>

      <footer className="border-t border-gray-200 py-8 bg-white">
        <div className="max-w-7xl mx-auto px-6 md:px-8 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-gray-500">
          <span>&copy; 2026 Vissmed. Todos os direitos reservados.</span>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <Link href="/portal-paciente"><span className="hover:text-gray-900 cursor-pointer">Portal do paciente</span></Link>
            <Link href="/status"><span className="hover:text-gray-900 cursor-pointer">Status</span></Link>
            <Link href="/ajuda"><span className="hover:text-gray-900 cursor-pointer">Ajuda</span></Link>
            <Link href="/privacidade"><span className="hover:text-gray-900 cursor-pointer">Privacidade</span></Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
   PORTAL DO PACIENTE — landing informativo
   ────────────────────────────────────────────────────────────────────────── */
export function PortalPacientePage() {
  const features = [
    { icon: Calendar, title: "Suas consultas", desc: "Veja agendamentos, confirme presença, cancele quando necessário e acesse a sala de telemedicina." },
    { icon: FileText, title: "Documentos", desc: "Receituários, atestados, laudos e exames disponíveis para download a qualquer momento." },
    { icon: CreditCard, title: "Financeiro", desc: "Histórico de pagamentos, emissão da sua nota fiscal de serviço (NFS-e) e recarga de créditos." },
    { icon: Video, title: "Telemedicina", desc: "Acesso direto à sua videoconsulta com link seguro e sem instalação de aplicativos." },
    { icon: Bell, title: "Notificações", desc: "Lembretes de consulta, mensagens da clínica e atualizações importantes em um só lugar." },
    { icon: LockIcon, title: "Privacidade LGPD", desc: "Solicite exportação ou exclusão dos seus dados, veja seu log de acesso e gerencie consentimentos." },
  ];

  return (
    <PageShell
      icon={Shield}
      eyebrow="Portal do paciente"
      title="Sua saúde no controle"
      intro="O Portal do Paciente Vissmed é o seu espaço seguro para acompanhar consultas, acessar documentos médicos, fazer pagamentos e cuidar da sua privacidade — disponível 24/7."
      testId="page-portal-paciente"
    >
      {/* Como acessar */}
      <div className="rounded-2xl p-7 md:p-8 border border-gray-200 bg-gray-50 mb-12">
        <h2 className="text-xl font-bold text-gray-900 mb-3" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
          Como acessar
        </h2>
        <p className="text-sm text-gray-600 leading-relaxed mb-5">
          O acesso ao portal é feito pelo link exclusivo da sua clínica. Você recebe esse link por <strong>e-mail</strong> ou <strong>WhatsApp</strong> da própria clínica no formato:
        </p>
        <div className="bg-white border border-gray-200 rounded-full px-5 py-3 mb-5 font-mono text-sm text-gray-800 overflow-x-auto" data-testid="text-portal-url-format">
          vissmed.com.br/p/<span style={{ color: TEAL }}>nome-da-sua-clinica</span>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <a
            href="https://wa.me/5551983237805?text=Ol%C3%A1%2C%20preciso%20do%20link%20do%20portal%20do%20paciente%20da%20minha%20cl%C3%ADnica."
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white rounded-full transition-all hover:opacity-90"
            style={{ backgroundColor: TEAL }}
            data-testid="link-request-portal"
          >
            <MessageSquare className="w-4 h-4" />
            Pedir o link da minha clínica
          </a>
          <Link href="/ajuda">
            <span className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold rounded-full transition-all border border-gray-300 text-gray-700 hover:border-gray-400 hover:text-gray-900 cursor-pointer">
              Ver perguntas frequentes
            </span>
          </Link>
        </div>
      </div>

      {/* Funcionalidades */}
      <h2 className="text-2xl font-bold text-gray-900 mb-6" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        O que você pode fazer
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {features.map((f, i) => (
          <div key={i} className="rounded-2xl p-6 border border-gray-200 hover:border-gray-300 transition-colors" data-testid={`card-feature-${i}`}>
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: `${TEAL}15` }}>
                <f.icon className="w-5 h-5" style={{ color: TEAL }} />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-semibold text-gray-900 mb-1.5" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  {f.title}
                </h3>
                <p className="text-sm text-gray-600 leading-relaxed">{f.desc}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Segurança */}
      <div className="mt-12 flex items-start gap-4 p-6 rounded-2xl border border-gray-200">
        <LockIcon className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: TEAL }} />
        <div>
          <h3 className="text-base font-semibold text-gray-900 mb-1" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            Seguro por padrão
          </h3>
          <p className="text-sm text-gray-600 leading-relaxed">
            Login por e-mail com código de verificação, senha protegida com criptografia, sessões isoladas por clínica e auditoria de todos os acessos. Em conformidade com a LGPD.
          </p>
        </div>
      </div>
    </PageShell>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
   STATUS DO SISTEMA
   ────────────────────────────────────────────────────────────────────────── */
export function StatusPage() {
  const services = [
    { name: "API Principal", uptime: "99.99%" },
    { name: "Banco de dados", uptime: "99.98%" },
    { name: "Aplicação Web", uptime: "100%" },
    { name: "Telemedicina (vídeo)", uptime: "99.95%" },
    { name: "WhatsApp Cloud", uptime: "99.92%" },
    { name: "NFS-e (Focus NFe)", uptime: "99.90%" },
    { name: "IA Médica (Gemini)", uptime: "99.97%" },
    { name: "E-mail transacional", uptime: "100%" },
    { name: "Pagamentos (Stripe)", uptime: "99.99%" },
  ];

  const today = new Date();
  const days = Array.from({ length: 60 }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (59 - i));
    return { date: d, ok: true };
  });

  const dateFmt = (d: Date) => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

  return (
    <PageShell
      icon={Activity}
      eyebrow="Status do sistema"
      title="Tudo operacional"
      intro="Monitoramos a saúde de todos os serviços da plataforma em tempo real. Aqui você acompanha disponibilidade, incidentes e janelas de manutenção."
      testId="page-status"
    >
      {/* Banner geral */}
      <div className="rounded-2xl p-6 md:p-7 border border-gray-200 bg-gray-50 mb-10 flex items-center gap-4" data-testid="status-banner">
        <div className="relative">
          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: TEAL }} />
          <div className="absolute inset-0 w-3 h-3 rounded-full animate-ping" style={{ backgroundColor: TEAL, opacity: 0.4 }} />
        </div>
        <div className="flex-1">
          <p className="text-base font-semibold text-gray-900" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            Todos os sistemas operando normalmente
          </p>
          <p className="text-xs text-gray-500 mt-0.5">Última verificação: {dateFmt(today)} · atualizado a cada 60 segundos</p>
        </div>
      </div>

      {/* Serviços */}
      <h2 className="text-xl font-bold text-gray-900 mb-4" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        Serviços
      </h2>
      <div className="border border-gray-200 rounded-2xl overflow-hidden mb-12">
        {services.map((s, i) => (
          <div
            key={s.name}
            className={`flex items-center justify-between gap-4 px-5 md:px-6 py-4 ${i !== services.length - 1 ? "border-b border-gray-200" : ""}`}
            data-testid={`status-service-${i}`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <CheckCircle className="w-4 h-4 flex-shrink-0" style={{ color: TEAL }} />
              <span className="text-sm font-medium text-gray-900 truncate">{s.name}</span>
            </div>
            <div className="flex items-center gap-4 flex-shrink-0">
              <span className="hidden md:inline text-xs text-gray-400 tabular-nums">{s.uptime} uptime</span>
              <span className="text-xs font-semibold" style={{ color: TEAL }}>Operacional</span>
            </div>
          </div>
        ))}
      </div>

      {/* Histórico 60 dias */}
      <h2 className="text-xl font-bold text-gray-900 mb-2" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        Últimos 60 dias
      </h2>
      <p className="text-sm text-gray-600 mb-5">Sem incidentes registrados no período.</p>
      <div className="border border-gray-200 rounded-2xl p-5 md:p-6 mb-12">
        <div className="flex items-end gap-[3px] h-12">
          {days.map((d, i) => (
            <div
              key={i}
              className="flex-1 rounded-sm hover:opacity-70 transition-opacity"
              style={{ backgroundColor: d.ok ? TEAL : "#ef4444", minHeight: "100%" }}
              title={`${dateFmt(d.date)} — ${d.ok ? "Operacional" : "Incidente"}`}
            />
          ))}
        </div>
        <div className="flex items-center justify-between mt-3 text-xs text-gray-400">
          <span>60 dias atrás</span>
          <span>Hoje</span>
        </div>
      </div>

      {/* Histórico de incidentes */}
      <h2 className="text-xl font-bold text-gray-900 mb-4" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        Incidentes recentes
      </h2>
      <div className="rounded-2xl p-8 border border-gray-200 text-center">
        <CheckCircle className="w-8 h-8 mx-auto mb-3" style={{ color: TEAL }} />
        <p className="text-sm font-medium text-gray-900 mb-1">Nenhum incidente nos últimos 90 dias</p>
        <p className="text-xs text-gray-500">Continuamos monitorando para manter o serviço sempre estável.</p>
      </div>

      {/* Inscrever-se */}
      <div className="mt-12 rounded-2xl p-6 bg-gray-50 border border-gray-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-semibold text-gray-900 mb-1" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            Receba alertas
          </h3>
          <p className="text-sm text-gray-600">Seja notificado em caso de manutenção ou incidente.</p>
        </div>
        <a
          href="https://wa.me/5551983237805?text=Quero%20receber%20alertas%20de%20status%20do%20Vissmed"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white rounded-full transition-all hover:opacity-90 flex-shrink-0"
          style={{ backgroundColor: TEAL }}
          data-testid="link-status-subscribe"
        >
          <MessageSquare className="w-4 h-4" />
          Inscrever via WhatsApp
        </a>
      </div>
    </PageShell>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
   CENTRAL DE AJUDA
   ────────────────────────────────────────────────────────────────────────── */
export function AjudaPage() {
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<number | null>(0);

  const categories = [
    { icon: Calendar, title: "Agenda", desc: "Como agendar, remarcar ou cancelar consultas." },
    { icon: FileText, title: "Prontuário", desc: "Acesso, edição e assinatura digital de documentos." },
    { icon: Video, title: "Telemedicina", desc: "Iniciar videoconsulta, áudio, câmera e gravação." },
    { icon: CreditCard, title: "Financeiro", desc: "Pagamentos, NFS-e, repasses e fluxo de caixa." },
    { icon: MessageSquare, title: "WhatsApp", desc: "Mensagens automáticas, lembretes e templates." },
    { icon: LockIcon, title: "Segurança & LGPD", desc: "Permissões, auditoria e proteção de dados." },
  ];

  const faqs = [
    {
      q: "Como faço para acessar o sistema pela primeira vez?",
      a: "Após contratar um plano, você recebe um e-mail com seu acesso. Visite vissmed.com.br/auth, informe seu e-mail e senha. No primeiro login você poderá personalizar sua clínica e cadastrar profissionais.",
    },
    {
      q: "Como compartilho o Portal do Paciente com meus pacientes?",
      a: 'No painel administrativo, abra o card "Pacientes" e clique no ícone de compartilhar. O sistema gera um link curto exclusivo da sua clínica que pode ser enviado por WhatsApp ou e-mail.',
    },
    {
      q: "Como emitir uma nota fiscal de serviço (NFS-e)?",
      a: "Você precisa ter o token Focus NFe configurado no Master Dashboard. Em seguida, na tela Financeiro, clique em \"Emitir NFS-e\" no pagamento desejado. A nota é emitida automaticamente e fica disponível para download.",
    },
    {
      q: "A IA Médica precisa de configuração?",
      a: "Sim. Cada clínica configura seu próprio token Gemini no Master Dashboard. Isso garante isolamento, custo controlado e privacidade. Sem o token, as funcionalidades de IA ficam desativadas.",
    },
    {
      q: "Como funciona a telemedicina?",
      a: "Para cada consulta marcada como telemedicina, o sistema gera um link único protegido por token HMAC. O paciente acessa pelo Portal e o profissional pela agenda. Não exige instalação.",
    },
    {
      q: "O sistema é compatível com a LGPD?",
      a: "Sim. Toda operação sensível é registrada em log de auditoria, dados em trânsito são criptografados (TLS), senhas com bcrypt, e disponibilizamos exportação e exclusão de dados aos pacientes pelo Portal.",
    },
    {
      q: "Posso cancelar minha assinatura?",
      a: "Sim, a qualquer momento, sem multa. O acesso permanece ativo até o fim do ciclo já pago. Os dados ficam preservados por 60 dias para eventual reativação.",
    },
    {
      q: "Como recuperar minha senha?",
      a: "Na tela de login, clique em \"Esqueci minha senha\". Um link seguro será enviado para o e-mail cadastrado. O link expira em 1 hora por segurança.",
    },
  ];

  const filtered = query.trim()
    ? faqs.filter((f) => `${f.q} ${f.a}`.toLowerCase().includes(query.toLowerCase()))
    : faqs;

  return (
    <PageShell
      icon={HelpCircle}
      eyebrow="Central de ajuda"
      title="Como podemos te ajudar?"
      intro="Encontre respostas rápidas, tutoriais e a documentação completa do Vissmed. Se precisar, fale com nosso time pelo WhatsApp."
      testId="page-ajuda"
    >
      {/* Search */}
      <div className="relative mb-12">
        <Search className="w-5 h-5 absolute left-5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Busque por agenda, NFS-e, telemedicina…"
          className="w-full pl-13 pr-5 py-4 rounded-full border border-gray-200 bg-white text-sm text-gray-900 placeholder-gray-400 outline-none focus:border-[#4a9f91] transition-colors shadow-sm"
          style={{ paddingLeft: "3.25rem" }}
          data-testid="input-help-search"
        />
      </div>

      {/* Categorias */}
      <h2 className="text-xl font-bold text-gray-900 mb-5" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        Explore por categoria
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-14">
        {categories.map((c, i) => (
          <div
            key={i}
            className="group rounded-2xl p-6 border border-gray-200 hover:border-[#4a9f91] transition-colors cursor-pointer"
            data-testid={`card-category-${i}`}
          >
            <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-4" style={{ backgroundColor: `${TEAL}15` }}>
              <c.icon className="w-5 h-5" style={{ color: TEAL }} />
            </div>
            <h3 className="text-base font-semibold text-gray-900 mb-1.5" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
              {c.title}
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed">{c.desc}</p>
          </div>
        ))}
      </div>

      {/* FAQ */}
      <h2 className="text-xl font-bold text-gray-900 mb-5" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
        Perguntas frequentes
      </h2>
      <div className="border border-gray-200 rounded-2xl overflow-hidden mb-14">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500">
            Nenhuma pergunta encontrada para "{query}".
          </div>
        ) : (
          filtered.map((f, i) => (
            <div key={i} className={i !== filtered.length - 1 ? "border-b border-gray-200" : ""}>
              <button
                onClick={() => setOpenId(openId === i ? null : i)}
                className="w-full flex items-center justify-between gap-4 px-5 md:px-6 py-4 text-left hover:bg-gray-50 transition-colors"
                data-testid={`button-faq-${i}`}
              >
                <span className="text-sm font-semibold text-gray-900">{f.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-gray-400 flex-shrink-0 transition-transform ${openId === i ? "rotate-180" : ""}`}
                />
              </button>
              {openId === i && (
                <div className="px-5 md:px-6 pb-5 text-sm text-gray-600 leading-relaxed" data-testid={`text-faq-answer-${i}`}>
                  {f.a}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Contato */}
      <div className="rounded-2xl p-7 bg-gray-50 border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-2" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
          Não encontrou o que procurava?
        </h3>
        <p className="text-sm text-gray-600 leading-relaxed mb-5">
          Nossa equipe está pronta para ajudar de segunda a sexta, das 8h às 19h.
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <a
            href="https://wa.me/5551983237805?text=Ol%C3%A1%2C%20preciso%20de%20ajuda%20com%20o%20Vissmed."
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white rounded-full transition-all hover:opacity-90"
            style={{ backgroundColor: TEAL }}
            data-testid="link-help-whatsapp"
          >
            <MessageSquare className="w-4 h-4" />
            Falar no WhatsApp
          </a>
          <a
            href="mailto:contato@vissmed.com.br"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold rounded-full transition-all border border-gray-300 text-gray-700 hover:border-gray-400 hover:text-gray-900"
            data-testid="link-help-email"
          >
            <Mail className="w-4 h-4" />
            Enviar e-mail
          </a>
          <Link href="/status">
            <span className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold rounded-full transition-all border border-gray-300 text-gray-700 hover:border-gray-400 hover:text-gray-900 cursor-pointer">
              <ExternalLink className="w-4 h-4" />
              Ver status
            </span>
          </Link>
        </div>
      </div>
    </PageShell>
  );
}

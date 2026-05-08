import { Link } from "wouter";
import { ArrowLeft, Shield, FileText, Lock as LockIcon, Cookie } from "lucide-react";
import logoPocket from "@/assets/vissmed-pocket-logo.png";

const TEAL = "#4a9f91";
const UPDATED_AT = "08/05/2026";

type Section = { title: string; body: string | string[] };

function LegalLayout({
  icon: Icon,
  eyebrow,
  title,
  intro,
  sections,
  testId,
}: {
  icon: typeof Shield;
  eyebrow: string;
  title: string;
  intro: string;
  sections: Section[];
  testId: string;
}) {
  return (
    <div className="min-h-screen bg-white text-gray-900" style={{ fontFamily: "'Inter', sans-serif" }} data-testid={testId}>
      {/* Header */}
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

      {/* Hero */}
      <section className="border-b border-gray-200 bg-gray-50">
        <div className="max-w-3xl mx-auto px-6 md:px-8 py-16 md:py-20">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 rounded-2xl flex items-center justify-center" style={{ backgroundColor: `${TEAL}15` }}>
              <Icon className="w-5 h-5" style={{ color: TEAL }} />
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em]" style={{ color: TEAL }}>{eyebrow}</p>
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4 leading-tight" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            {title}
          </h1>
          <p className="text-base text-gray-600 leading-relaxed mb-4">{intro}</p>
          <p className="text-xs text-gray-400">Última atualização: {UPDATED_AT}</p>
        </div>
      </section>

      {/* Content */}
      <main className="max-w-3xl mx-auto px-6 md:px-8 py-14 md:py-20">
        <div className="space-y-10">
          {sections.map((s, i) => (
            <section key={i} data-testid={`legal-section-${i}`}>
              <div className="flex items-baseline gap-3 mb-3">
                <span className="text-xs font-bold tabular-nums" style={{ color: TEAL }}>{String(i + 1).padStart(2, "0")}</span>
                <h2 className="text-xl font-bold text-gray-900" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
                  {s.title}
                </h2>
              </div>
              {Array.isArray(s.body) ? (
                <ul className="space-y-2 ml-7">
                  {s.body.map((b, bi) => (
                    <li key={bi} className="text-sm text-gray-600 leading-relaxed flex items-start gap-2">
                      <span className="w-1 h-1 rounded-full flex-shrink-0 mt-2.5" style={{ backgroundColor: TEAL }} />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-gray-600 leading-relaxed ml-7 whitespace-pre-line">{s.body}</p>
              )}
            </section>
          ))}
        </div>

        {/* Contact box */}
        <div className="mt-14 rounded-2xl p-6 bg-gray-50 border border-gray-200">
          <h3 className="text-base font-semibold text-gray-900 mb-2" style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}>
            Dúvidas ou solicitações?
          </h3>
          <p className="text-sm text-gray-600 leading-relaxed mb-3">
            Nossa equipe e o Encarregado pelo Tratamento de Dados (DPO) estão à disposição para esclarecer qualquer ponto.
          </p>
          <a
            href="mailto:contato@vissmed.com.br"
            className="inline-flex items-center gap-2 text-sm font-semibold transition-colors hover:opacity-80"
            style={{ color: TEAL }}
            data-testid="link-contact-dpo"
          >
            contato@vissmed.com.br
          </a>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-200 py-8 bg-white">
        <div className="max-w-7xl mx-auto px-6 md:px-8 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-gray-500">
          <span>&copy; 2026 Vissmed. Todos os direitos reservados.</span>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <Link href="/privacidade"><span className="hover:text-gray-900 cursor-pointer">Privacidade</span></Link>
            <Link href="/termos"><span className="hover:text-gray-900 cursor-pointer">Termos</span></Link>
            <Link href="/lgpd"><span className="hover:text-gray-900 cursor-pointer">LGPD</span></Link>
            <Link href="/cookies"><span className="hover:text-gray-900 cursor-pointer">Cookies</span></Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export function PrivacidadePage() {
  return (
    <LegalLayout
      icon={Shield}
      eyebrow="Política de privacidade"
      title="Como tratamos seus dados"
      intro="Esta política descreve como a Vissmed coleta, utiliza, armazena e protege as informações de clínicas, profissionais de saúde e pacientes que utilizam nossa plataforma."
      testId="page-privacidade"
      sections={[
        {
          title: "Quem somos",
          body: "A Vissmed é uma plataforma SaaS de gestão para clínicas e consultórios médicos no Brasil. Atuamos como operadora de dados em nome das clínicas (controladoras), conforme definido pela LGPD (Lei 13.709/2018).",
        },
        {
          title: "Dados que coletamos",
          body: [
            "Dados cadastrais de profissionais e usuários administrativos: nome, e-mail, CPF, CRM/CRP, telefone.",
            "Dados de pacientes inseridos pela clínica: nome, CPF, contato, histórico clínico, prescrições e exames.",
            "Dados técnicos: endereço IP, navegador, logs de acesso e auditoria de operações.",
            "Dados de pagamento processados via Stripe (não armazenamos números de cartão).",
          ],
        },
        {
          title: "Finalidades do tratamento",
          body: [
            "Prestação dos serviços contratados (agenda, prontuário, telemedicina, financeiro).",
            "Cumprimento de obrigações legais e regulatórias (CFM, ANVISA, Receita Federal, LGPD).",
            "Comunicação com pacientes via WhatsApp e e-mail (lembretes, confirmações, NFS-e).",
            "Segurança, prevenção a fraudes e melhoria contínua da plataforma.",
          ],
        },
        {
          title: "Compartilhamento",
          body: "Não vendemos seus dados. Compartilhamos apenas com operadores estritamente necessários: provedores de e-mail (Resend), pagamento (Stripe), nota fiscal eletrônica (Focus NFe), inteligência artificial (Google Gemini, com chaves por clínica) e infraestrutura em nuvem (Replit). Todos atuam sob contrato de tratamento de dados.",
        },
        {
          title: "Retenção e exclusão",
          body: "Os dados são retidos pelo tempo necessário para cumprir as finalidades e obrigações legais (mínimo 20 anos para prontuário médico, conforme CFM). A clínica e o paciente podem solicitar exclusão de dados pelo portal ou e-mail, respeitando obrigações legais.",
        },
        {
          title: "Seus direitos",
          body: [
            "Confirmar a existência de tratamento e acessar seus dados.",
            "Corrigir dados incompletos, inexatos ou desatualizados.",
            "Solicitar anonimização, bloqueio ou eliminação.",
            "Solicitar portabilidade dos dados.",
            "Revogar consentimento a qualquer momento.",
          ],
        },
        {
          title: "Segurança",
          body: "Adotamos criptografia AES-256, sessões protegidas, controle de acesso por função, monitoramento 24/7 e auditoria completa de todas as operações sensíveis. Dados em trânsito são protegidos por TLS.",
        },
      ]}
    />
  );
}

export function TermosPage() {
  return (
    <LegalLayout
      icon={FileText}
      eyebrow="Termos de uso"
      title="Termos e condições gerais"
      intro="Ao utilizar a plataforma Vissmed, você concorda com estes termos. Recomendamos a leitura integral antes de iniciar o uso."
      testId="page-termos"
      sections={[
        {
          title: "Aceitação",
          body: "O uso da plataforma implica concordância com estes Termos e com a Política de Privacidade. Caso não concorde, não utilize o serviço.",
        },
        {
          title: "Cadastro e responsabilidades",
          body: [
            "O cliente (clínica ou profissional) é responsável pela veracidade dos dados informados.",
            "As credenciais de acesso são pessoais e intransferíveis.",
            "O cliente é responsável por todas as atividades realizadas em sua conta.",
            "É vedado utilizar a plataforma para fins ilícitos ou que violem direitos de terceiros.",
          ],
        },
        {
          title: "Planos e pagamentos",
          body: "Os planos (Básico, Premium, Enterprise) são cobrados mensal ou anualmente, conforme contratado. O não pagamento pode resultar em suspensão do acesso após aviso prévio. Cancelamentos não geram reembolso retroativo do período já utilizado.",
        },
        {
          title: "Limites de uso",
          body: "Cada plano possui limites de profissionais, créditos de IA, mensagens WhatsApp e funcionalidades. Excedentes podem ser contratados como complementos. O uso indevido (automatização não autorizada, abuso de API) pode resultar em suspensão.",
        },
        {
          title: "Propriedade intelectual",
          body: "Todo o software, marca, design e conteúdo da plataforma são de propriedade exclusiva da Vissmed. Os dados inseridos pela clínica e por pacientes permanecem de propriedade dos seus titulares.",
        },
        {
          title: "Disponibilidade e SLA",
          body: "Mantemos uptime de 99,9% medido mensalmente. Manutenções programadas serão comunicadas com antecedência. Não nos responsabilizamos por indisponibilidades causadas por terceiros (provedores de internet, integrações externas).",
        },
        {
          title: "Limitação de responsabilidade",
          body: "A Vissmed não se responsabiliza por decisões clínicas, diagnósticos ou prescrições feitas pelos profissionais usuários da plataforma. A ferramenta é um meio de gestão e apoio, não substitui o julgamento médico.",
        },
        {
          title: "Foro e legislação",
          body: "Estes Termos são regidos pelas leis brasileiras. Fica eleito o foro da Comarca de Porto Alegre/RS para dirimir quaisquer controvérsias.",
        },
      ]}
    />
  );
}

export function LgpdPage() {
  return (
    <LegalLayout
      icon={LockIcon}
      eyebrow="LGPD"
      title="Conformidade com a LGPD"
      intro="A Vissmed está em conformidade com a Lei Geral de Proteção de Dados (Lei 13.709/2018). Aqui detalhamos como exercer seus direitos como titular de dados."
      testId="page-lgpd"
      sections={[
        {
          title: "Papéis e responsabilidades",
          body: "A clínica usuária da plataforma atua como controladora dos dados de seus pacientes. A Vissmed atua como operadora, tratando os dados estritamente conforme as instruções da clínica e em obediência à LGPD.",
        },
        {
          title: "Encarregado (DPO)",
          body: "Nosso Encarregado pelo Tratamento de Dados pode ser contatado pelo e-mail contato@vissmed.com.br para qualquer questão relacionada à proteção de dados pessoais.",
        },
        {
          title: "Bases legais",
          body: [
            "Execução de contrato (prestação dos serviços contratados pela clínica).",
            "Cumprimento de obrigação legal (registros médicos, fiscais e regulatórios).",
            "Consentimento (comunicações de marketing e funcionalidades opcionais).",
            "Legítimo interesse (segurança, prevenção a fraudes, melhoria do serviço).",
            "Tutela da saúde (dados sensíveis de saúde, conforme art. 11 da LGPD).",
          ],
        },
        {
          title: "Direitos do titular",
          body: [
            "Confirmação e acesso aos dados pessoais tratados.",
            "Correção de dados incompletos, inexatos ou desatualizados.",
            "Anonimização, bloqueio ou eliminação de dados desnecessários ou tratados em desconformidade.",
            "Portabilidade dos dados a outro fornecedor.",
            "Eliminação dos dados tratados com base no consentimento.",
            "Informação sobre entidades com as quais a Vissmed compartilha dados.",
            "Revogação do consentimento, a qualquer momento.",
          ],
        },
        {
          title: "Como exercer seus direitos",
          body: "Pacientes podem exercer seus direitos diretamente pelo Portal do Paciente (seção Privacidade) ou enviando solicitação por e-mail. Profissionais e clínicas podem solicitar via painel administrativo ou contato direto. As solicitações são respondidas em até 15 dias úteis.",
        },
        {
          title: "Auditoria e logs",
          body: "Todas as operações sensíveis (criação, edição, exclusão e visualização de dados pessoais) são registradas em logs de auditoria com diff redigido, garantindo rastreabilidade conforme exigido pela LGPD.",
        },
        {
          title: "Incidentes de segurança",
          body: "Em caso de incidente de segurança que possa acarretar risco aos titulares, comunicaremos a ANPD e os afetados em prazo razoável, conforme art. 48 da LGPD.",
        },
      ]}
    />
  );
}

export function CookiesPage() {
  return (
    <LegalLayout
      icon={Cookie}
      eyebrow="Política de cookies"
      title="Como utilizamos cookies"
      intro="Cookies são pequenos arquivos armazenados no seu dispositivo para melhorar sua experiência. Esta política explica quais cookies usamos e como gerenciá-los."
      testId="page-cookies"
      sections={[
        {
          title: "O que são cookies",
          body: "Cookies são arquivos de texto que sites armazenam em seu navegador para lembrar preferências, manter sua sessão ativa e analisar o uso. Eles são essenciais para o funcionamento de aplicações web modernas.",
        },
        {
          title: "Cookies essenciais",
          body: [
            "Sessão de usuário: mantém você autenticado durante a navegação.",
            "CSRF token: protege contra ataques de falsificação de requisição.",
            "Preferências de tema e idioma.",
            "Estes cookies não podem ser desativados sem comprometer o funcionamento da plataforma.",
          ],
        },
        {
          title: "Cookies de desempenho",
          body: "Utilizamos cookies para coletar dados anônimos sobre o uso da plataforma (páginas visitadas, tempo de carregamento, erros) com o objetivo exclusivo de melhorar a experiência. Não usamos cookies de publicidade ou rastreamento de terceiros.",
        },
        {
          title: "Cookies de terceiros",
          body: [
            "Stripe: necessário para processamento de pagamentos seguros.",
            "Não utilizamos Google Analytics, Facebook Pixel ou redes de anúncios.",
          ],
        },
        {
          title: "Como gerenciar",
          body: "Você pode bloquear ou excluir cookies a qualquer momento nas configurações do seu navegador (Chrome, Firefox, Safari, Edge). Atenção: desativar cookies essenciais impedirá o login na plataforma.",
        },
        {
          title: "Atualizações",
          body: "Podemos atualizar esta política periodicamente. Mudanças significativas serão comunicadas por e-mail ou aviso na plataforma.",
        },
      ]}
    />
  );
}

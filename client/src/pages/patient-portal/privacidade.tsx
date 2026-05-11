import { useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  Download,
  ShieldAlert,
  Eye,
  FileText,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Calendar,
  User,
  Inbox,
  Clock,
  ShieldX,
} from "lucide-react";
import { format, isToday, isYesterday } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { patientApi } from "@/hooks/use-patient";
import PatientLayout from "./layout";
import HeaderLine from "./header-line";

type LgpdRequest = {
  id: string;
  type: "export" | "deletion" | string;
  status: string;
  requestedAt: string;
};
type AccessLog = {
  id: string;
  action: string;
  entity: string;
  userName?: string;
  userRole?: string;
  createdAt: string;
};

const REQUEST_STATUS: Record<string, { label: string; color: string; Icon: any }> = {
  pending: { label: "Em análise", color: "text-amber-600", Icon: Clock },
  completed: { label: "Concluída", color: "text-emerald-600", Icon: CheckCircle2 },
  rejected: { label: "Rejeitada", color: "text-red-600", Icon: XCircle },
};

const ACTION_LABEL: Record<string, string> = {
  VIEW: "Visualização",
  CREATE: "Criação",
  UPDATE: "Atualização",
  DELETE: "Exclusão",
  LOGIN: "Login",
  LOGOUT: "Logout",
};

const ENTITY_LABEL: Record<string, string> = {
  appointments: "Consulta",
  documents: "Documento",
  clients: "Cadastro",
  cash_register_transactions: "Pagamento",
  patient_credits: "Créditos",
  whatsapp_messages: "Notificação",
  prontuario: "Prontuário",
  consultations: "Atendimento",
};

const ROLE_LABEL: Record<string, string> = {
  doctor: "Médico(a)",
  admin: "Administrador",
  master: "Master",
  user: "Atendente",
  patient: "Paciente",
};

function dayBucket(d: Date) {
  if (isToday(d)) return "Hoje";
  if (isYesterday(d)) return "Ontem";
  return format(d, "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
}

export default function PatientPrivacidadePage() {
  const { toast } = useToast();
  const { data: consents } = useQuery<any>({ queryKey: ["/api/patient-portal/lgpd/consents"] });
  const { data: requests = [] } = useQuery<LgpdRequest[]>({ queryKey: ["/api/patient-portal/lgpd/requests"] });
  const { data: log = [] } = useQuery<AccessLog[]>({ queryKey: ["/api/patient-portal/lgpd/access-log"] });

  const exportMut = useMutation({
    mutationFn: () => patientApi("POST", "/api/patient-portal/lgpd/export-request"),
    onSuccess: () => { toast({ title: "Solicitação registrada" }); queryClient.invalidateQueries({ queryKey: ["/api/patient-portal/lgpd/requests"] }); },
    onError: (e: any) => toast({ variant: "destructive", title: "Erro", description: e.message }),
  });
  const delMut = useMutation({
    mutationFn: () => patientApi("POST", "/api/patient-portal/lgpd/deletion-request"),
    onSuccess: () => { toast({ title: "Solicitação registrada", description: "A clínica analisará seu pedido." }); queryClient.invalidateQueries({ queryKey: ["/api/patient-portal/lgpd/requests"] }); },
    onError: (e: any) => toast({ variant: "destructive", title: "Erro", description: e.message }),
  });

  const downloadExport = () => {
    window.open("/api/patient-portal/lgpd/export-download", "_blank");
  };

  const groupedLog = useMemo(() => {
    const map = new Map<string, AccessLog[]>();
    const sorted = [...log].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    for (const e of sorted.slice(0, 30)) {
      const key = dayBucket(new Date(e.createdAt));
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(e);
    }
    return Array.from(map.entries());
  }, [log]);

  return (
    <PatientLayout>
      <div className="space-y-12 py-2">
        {/* Header */}
        <header className="sticky top-14 md:top-0 z-10 -mx-4 md:-mx-8 px-4 md:px-8 pt-4 pb-6 bg-gray-50 relative">
          <HeaderLine />
          <p className="text-sm text-gray-500">Portal do paciente</p>
          <h1 className="text-3xl md:text-4xl font-medium text-gray-700 mt-1 flex items-center gap-3">
            <ShieldCheck className="h-7 w-7 md:h-8 md:w-8 text-[#4a9f91]" />
            <span>Privacidade e LGPD</span>
          </h1>
          <p className="text-gray-500 mt-2 text-sm max-w-2xl">
            Você é titular dos seus dados pessoais. Aqui você pode exportá-los, solicitar exclusão e ver quem acessou seu prontuário.
          </p>
        </header>

        {/* Consentimentos */}
        <section className="pb-8 border-b border-gray-200/70">
          <h2 className="text-xs uppercase tracking-wider text-gray-500 font-medium mb-4">
            Consentimentos
          </h2>
          <dl className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <ConsentItem
              label="Termos aceitos em"
              value={
                consents?.lgpdAcceptedAt
                  ? format(new Date(consents.lgpdAcceptedAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })
                  : "—"
              }
              testid="text-lgpd-accepted-at"
            />
            <ConsentItem
              label="Versão dos termos"
              value={consents?.lgpdVersion || "—"}
              testid="text-lgpd-version"
            />
            <ConsentItem
              label="E-mail verificado"
              value={
                consents?.portalEmailVerified ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-600 font-medium">
                    <CheckCircle2 className="h-4 w-4" /> Sim
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-red-600 font-medium">
                    <XCircle className="h-4 w-4" /> Não
                  </span>
                )
              }
              testid="text-email-verified"
            />
          </dl>
        </section>

        {/* Seus direitos */}
        <section className="pb-8 border-b border-gray-200/70">
          <h2 className="text-xs uppercase tracking-wider text-gray-500 font-medium mb-4">
            Seus direitos
          </h2>
          <div className="space-y-3">
            <RightAction
              testid="button-download-export"
              onClick={downloadExport}
              Icon={Download}
              title="Baixar meus dados (JSON)"
              description="Faça o download imediato de uma cópia de todos os seus dados."
              variant="primary"
            />
            <RightAction
              testid="button-export-request"
              onClick={() => exportMut.mutate()}
              disabled={exportMut.isPending}
              Icon={FileText}
              title="Solicitar exportação formal"
              description="Registre um pedido de exportação para análise pela clínica."
            />
            <RightAction
              testid="button-deletion-request"
              onClick={() => delMut.mutate()}
              disabled={delMut.isPending}
              Icon={ShieldAlert}
              title="Solicitar exclusão da conta"
              description="Solicitações de exclusão são analisadas pela clínica e podem ter prazo legal de retenção (ex.: 20 anos para prontuário, conforme regulamentação CFM)."
              variant="danger"
            />
          </div>
        </section>

        {/* Minhas solicitações */}
        {requests.length > 0 && (
          <section className="pb-8 border-b border-gray-200/70">
            <h2 className="text-xs uppercase tracking-wider text-gray-500 font-medium mb-4">
              Minhas solicitações
            </h2>
            <ul className="divide-y divide-gray-200 border-t border-gray-200">
              {requests.map((r) => {
                const meta = REQUEST_STATUS[r.status] || REQUEST_STATUS.pending;
                const StatusIcon = meta.Icon;
                return (
                  <li
                    key={r.id}
                    data-testid={`row-request-${r.id}`}
                    className="flex items-center gap-3 py-4"
                  >
                    <div className="h-9 w-9 rounded-full bg-[#4a9f91]/10 text-[#4a9f91] flex items-center justify-center shrink-0">
                      {r.type === "deletion" ? (
                        <ShieldX className="h-4 w-4" />
                      ) : (
                        <FileText className="h-4 w-4" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-gray-900">
                        {r.type === "export" ? "Exportação de dados" : "Exclusão da conta"}
                      </div>
                      <div className="text-xs text-gray-500 mt-0.5 inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {format(new Date(r.requestedAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-medium ${meta.color}`}
                      data-testid={`status-request-${r.id}`}
                    >
                      <StatusIcon className="h-3.5 w-3.5" />
                      {meta.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* Quem acessou seus dados */}
        <section className="pb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs uppercase tracking-wider text-gray-500 font-medium flex items-center gap-2">
              <Eye className="h-3.5 w-3.5 text-[#4a9f91]" />
              Quem acessou seus dados
            </h2>
            {log.length > 0 && (
              <span className="text-xs text-gray-400">
                Últimos {Math.min(log.length, 30)} acessos
              </span>
            )}
          </div>

          {log.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="space-y-10" data-testid="list-access-log">
              {groupedLog.map(([day, items]) => (
                <div key={day}>
                  <div className="flex items-center gap-2 mb-3">
                    <Calendar className="h-3.5 w-3.5 text-gray-400" />
                    <h3 className="text-xs uppercase tracking-wider text-gray-500 font-medium">
                      {day}
                    </h3>
                  </div>
                  <ul className="divide-y divide-gray-200 border-t border-gray-200">
                    {items.map((e) => (
                      <li
                        key={e.id}
                        data-testid={`row-access-${e.id}`}
                        className="flex items-start gap-3 py-3"
                      >
                        <div className="h-8 w-8 rounded-full bg-gray-50 text-gray-500 flex items-center justify-center shrink-0">
                          <Eye className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm text-gray-900">
                            <span className="font-medium">
                              {ACTION_LABEL[e.action] || e.action}
                            </span>
                            <span className="text-gray-400 mx-1.5">·</span>
                            <span className="text-gray-700">
                              {ENTITY_LABEL[e.entity] || e.entity}
                            </span>
                          </div>
                          <div className="text-xs text-gray-500 mt-1 flex items-center flex-wrap gap-x-3 gap-y-1">
                            {e.userName && (
                              <span className="inline-flex items-center gap-1">
                                <User className="h-3 w-3" />
                                {e.userName}
                                {e.userRole ? ` · ${ROLE_LABEL[e.userRole] || e.userRole}` : ""}
                              </span>
                            )}
                            <span className="tabular-nums">
                              {format(new Date(e.createdAt), "HH:mm", { locale: ptBR })}
                            </span>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </PatientLayout>
  );
}

function ConsentItem({
  label,
  value,
  testid,
}: {
  label: string;
  value: React.ReactNode;
  testid: string;
}) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wider text-gray-400 font-medium">
        {label}
      </dt>
      <dd
        className="text-sm text-gray-900 mt-1 font-medium"
        data-testid={testid}
      >
        {value}
      </dd>
    </div>
  );
}

function RightAction({
  testid,
  onClick,
  disabled,
  Icon,
  title,
  description,
  variant = "default",
}: {
  testid: string;
  onClick: () => void;
  disabled?: boolean;
  Icon: any;
  title: string;
  description: string;
  variant?: "default" | "primary" | "danger";
}) {
  const isDanger = variant === "danger";
  const isPrimary = variant === "primary";
  return (
    <div
      className={`flex flex-col md:flex-row md:items-center gap-3 md:gap-4 py-4 border-t border-gray-200 first:border-t-0 ${
        isDanger ? "" : ""
      }`}
    >
      <div
        className={`h-10 w-10 rounded-full flex items-center justify-center shrink-0 ${
          isDanger
            ? "bg-red-50 text-red-600"
            : "bg-[#4a9f91]/10 text-[#4a9f91]"
        }`}
      >
        <Icon className="h-5 w-5" />
      </div>
      <div className="flex-1 min-w-0">
        <h3 className="text-sm font-medium text-gray-900">{title}</h3>
        <p className="text-xs text-gray-500 mt-1 max-w-xl">{description}</p>
      </div>
      <Button
        data-testid={testid}
        onClick={onClick}
        disabled={disabled}
        variant={isPrimary ? "default" : "outline"}
        size="sm"
        className={`rounded-full md:shrink-0 w-full md:w-40 h-10 ${
          isPrimary
            ? "bg-[#4a9f91] hover:bg-[#5cc4b3]"
            : isDanger
            ? "border-red-300 text-red-600 hover:bg-red-50 hover:text-red-700"
            : "border-[#4a9f91] text-[#4a9f91] hover:bg-[#4a9f91] hover:text-white"
        }`}
      >
        {disabled ? "Aguarde..." : isPrimary ? "Baixar dados" : "Solicitar"}
      </Button>
    </div>
  );
}

function EmptyState() {
  return (
    <div
      className="flex flex-col items-center justify-center text-center py-16 px-4"
      data-testid="empty-access-log"
    >
      <div className="h-14 w-14 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center mb-4">
        <Inbox className="h-7 w-7" />
      </div>
      <h3 className="text-base font-medium text-gray-900">Nenhum acesso registrado</h3>
      <p className="text-sm text-gray-500 mt-1 max-w-xs">
        Quando alguém da clínica acessar seus dados, ficará registrado aqui.
      </p>
    </div>
  );
}

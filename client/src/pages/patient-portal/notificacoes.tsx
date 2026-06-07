import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  Calendar,
  Inbox,
  MessageCircle,
} from "lucide-react";
import { format, isToday, isYesterday } from "date-fns";
import { ptBR } from "date-fns/locale";
import PatientLayout from "./layout";
import HeaderLine from "./header-line";

type Notif = {
  id: string;
  message: string;
  status?: string | null;
  sentAt?: string | null;
  createdAt?: string | null;
};

const STATUS_LABEL: Record<string, string> = {
  sent: "Enviada",
  delivered: "Entregue",
  read: "Lida",
  pending: "Pendente",
  queued: "Na fila",
  failed: "Falha no envio",
  error: "Erro",
};

function statusMeta(status?: string | null) {
  const s = (status || "").toLowerCase();
  if (s === "failed" || s === "error") {
    return { color: "text-red-600", Icon: XCircle };
  }
  if (s === "pending" || s === "queued") {
    return { color: "text-amber-600", Icon: Clock };
  }
  if (s === "read" || s === "delivered" || s === "sent") {
    return { color: "text-emerald-600", Icon: CheckCircle2 };
  }
  return { color: "text-gray-500", Icon: AlertCircle };
}

function statusLabel(status?: string | null) {
  const s = (status || "").toLowerCase();
  return STATUS_LABEL[s] || (status ? status : "—");
}

function parseTitle(message: string) {
  // Pull a first-line title before the first ":" if present, else first 60 chars.
  const firstLine = (message || "").split("\n")[0] || "";
  const idx = firstLine.indexOf(":");
  if (idx > 0 && idx <= 80) {
    return {
      title: firstLine.slice(0, idx).trim(),
      body: (firstLine.slice(idx + 1).trim() + (message.includes("\n") ? "\n" + message.split("\n").slice(1).join("\n") : "")).trim(),
    };
  }
  return { title: "Notificação", body: message };
}

function dayBucket(d: Date) {
  if (isToday(d)) return "Hoje";
  if (isYesterday(d)) return "Ontem";
  return format(d, "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
}

export default function PatientNotificacoesPage() {
  const { data: notifs = [], isLoading } = useQuery<Notif[]>({
    queryKey: ["/api/patient-portal/notifications"],
  });

  const grouped = useMemo(() => {
    const map = new Map<string, Notif[]>();
    const safeTime = (n: Notif) => {
      const t = Date.parse(n.sentAt || n.createdAt || "");
      return Number.isNaN(t) ? 0 : t;
    };
    const sorted = [...notifs].sort((a, b) => safeTime(b) - safeTime(a));
    for (const n of sorted) {
      const d = new Date(n.sentAt || n.createdAt || Date.now());
      const key = dayBucket(d);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(n);
    }
    return Array.from(map.entries());
  }, [notifs]);

  return (
    <PatientLayout>
      <div className="space-y-10 py-2">
        {/* Header */}
        <header className="sticky top-14 md:top-0 z-10 -mx-4 md:-mx-8 px-4 md:px-8 pt-4 pb-6 bg-gray-50 relative">
          <HeaderLine />
          <p className="text-sm text-gray-500">Portal do paciente</p>
          <h1 className="text-3xl md:text-4xl font-medium text-gray-700 mt-1 flex items-center gap-3">
            <Bell className="h-7 w-7 md:h-8 md:w-8 text-[#4a9f91]" />
            <span>Notificações</span>
          </h1>
          <p className="text-gray-500 mt-2 text-sm">
            Mensagens enviadas pela clínica — confirmações, lembretes e avisos.
          </p>
        </header>

        {/* Content */}
        {isLoading ? (
          <div className="space-y-3" data-testid="loading-notifications">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-start gap-4 py-4 animate-pulse">
                <div className="h-10 w-10 rounded-full bg-gray-200" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-1/3 bg-gray-200 rounded" />
                  <div className="h-3 w-2/3 bg-gray-100 rounded" />
                  <div className="h-3 w-1/4 bg-gray-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : notifs.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="space-y-12" data-testid="list-notifications">
            {grouped.map(([day, items]) => (
              <section key={day}>
                <div className="flex items-center gap-2 mb-4">
                  <Calendar className="h-3.5 w-3.5 text-gray-400" />
                  <h2 className="text-xs uppercase tracking-wider text-gray-500 font-medium">
                    {day}
                  </h2>
                  <span className="text-xs text-gray-400">·</span>
                  <span className="text-xs text-gray-400">
                    {items.length} {items.length === 1 ? "mensagem" : "mensagens"}
                  </span>
                </div>
                <ul className="divide-y divide-gray-200 border-t border-gray-200">
                  {items.map((n) => {
                    const meta = statusMeta(n.status);
                    const StatusIcon = meta.Icon;
                    const { title, body } = parseTitle(n.message || "");
                    const when = format(
                      new Date(n.sentAt || n.createdAt || Date.now()),
                      "HH:mm",
                      { locale: ptBR },
                    );
                    return (
                      <li
                        key={n.id}
                        data-testid={`row-notif-${n.id}`}
                        className="flex items-start gap-3 py-4"
                      >
                        <div className="h-10 w-10 rounded-full bg-[#4a9f91]/10 text-[#4a9f91] flex items-center justify-center shrink-0">
                          <MessageCircle className="h-5 w-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-baseline justify-between gap-3">
                            <h3
                              className="text-sm font-medium text-gray-900 truncate"
                              data-testid={`text-notif-title-${n.id}`}
                            >
                              {title}
                            </h3>
                            <span className="text-xs text-gray-400 tabular-nums shrink-0">
                              {when}
                            </span>
                          </div>
                          {body && (
                            <p className="text-sm text-gray-600 mt-1 whitespace-pre-wrap break-words">
                              {body}
                            </p>
                          )}
                          <div className="mt-2">
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-medium ${meta.color}`}
                              data-testid={`status-notif-${n.id}`}
                            >
                              <StatusIcon className="h-3.5 w-3.5" />
                              {statusLabel(n.status)}
                            </span>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </PatientLayout>
  );
}

function EmptyState() {
  return (
    <div
      className="flex flex-col items-center justify-center text-center py-16 px-4"
      data-testid="empty-notifications"
    >
      <div className="h-14 w-14 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center mb-4">
        <Inbox className="h-7 w-7" />
      </div>
      <h3 className="text-base font-medium text-gray-900">Sem notificações</h3>
      <p className="text-sm text-gray-500 mt-1 max-w-xs">
        Quando a clínica enviar mensagens para você, elas aparecerão aqui.
      </p>
    </div>
  );
}

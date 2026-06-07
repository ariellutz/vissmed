import { useMemo, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Receipt,
  FileCheck,
  Search,
  Calendar,
  Stethoscope,
  CreditCard,
  Inbox,
  Download,
  Clock,
  XCircle,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { patientApi } from "@/hooks/use-patient";
import PatientLayout from "./layout";
import HeaderLine from "./header-line";

type Payment = {
  id: string;
  amount: string | number;
  type: string;
  category: string;
  description?: string;
  paymentMethod?: string | null;
  appointmentId?: string;
  appointmentDate?: string;
  appointmentTime?: string;
  doctor?: string;
  specialty?: string;
  createdAt?: string;
  nfseRef?: string | null;
  nfseEmitted?: boolean;
  nfseStatus?: string | null;
  nfsePdfUrl?: string | null;
};

const METHOD_LABEL: Record<string, string> = {
  dinheiro: "Dinheiro",
  debito: "Débito",
  credito: "Crédito",
  pix: "PIX",
  boleto: "Boleto",
  convenio: "Convênio",
  online: "Online",
};

function methodLabel(m?: string | null) {
  if (!m) return "—";
  return METHOD_LABEL[m] || m;
}

function fmtBRL(v: any) {
  const n = Number(v);
  if (!Number.isFinite(n)) return "R$ 0,00";
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function fmtDate(d?: string, withTime = false) {
  if (!d) return "";
  try {
    return format(new Date(d), withTime ? "dd/MM/yyyy 'às' HH:mm" : "dd/MM/yyyy", { locale: ptBR });
  } catch {
    return d;
  }
}

export default function PatientFinanceiroPage() {
  const { toast } = useToast();
  const { data: payments = [], isLoading } = useQuery<Payment[]>({
    queryKey: ["/api/patient-portal/payments"],
  });
  const [emitting, setEmitting] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const emitMut = useMutation({
    mutationFn: (id: string) => patientApi("POST", `/api/patient-portal/payments/${id}/nfse`),
    onSuccess: (data: any) => {
      if (data.tagged === false) {
        toast({
          title: "NFS-e emitida",
          description: `Referência: ${data.ref}. O registro local não pôde ser atualizado — atualize a página em instantes.`,
        });
      } else {
        toast({ title: "NFS-e emitida", description: `Referência: ${data.ref}` });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/patient-portal/payments"] });
      setEmitting(null);
    },
    onError: (e: any) => {
      toast({ variant: "destructive", title: "Erro ao emitir NFS-e", description: e.message });
      setEmitting(null);
    },
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return payments;
    return payments.filter((p) =>
      [p.doctor, p.specialty, p.description, p.paymentMethod, p.appointmentDate]
        .filter(Boolean)
        .some((s) => String(s).toLowerCase().includes(q)),
    );
  }, [payments, query]);

  const total = useMemo(
    () => payments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0),
    [payments],
  );

  return (
    <PatientLayout>
      <div className="space-y-10 py-2">
        {/* Header */}
        <header className="sticky top-14 md:top-0 z-10 -mx-4 md:-mx-8 px-4 md:px-8 pt-4 pb-6 bg-gray-50 relative">
          <HeaderLine />
          <p className="text-sm text-gray-500">Portal do paciente</p>
          <h1 className="text-3xl md:text-4xl font-medium text-gray-700 mt-1 flex items-center gap-3">
            <Receipt className="h-7 w-7 md:h-8 md:w-8 text-[#4a9f91]" />
            <span>Financeiro</span>
          </h1>
          <p className="text-gray-500 mt-2 text-sm">
            Pagamentos realizados e emissão de Nota Fiscal de Serviço (NFS-e).
          </p>
        </header>

        {/* Summary */}
        {!isLoading && payments.length > 0 && (
          <section className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-gray-500 font-medium">
                Total pago
              </p>
              <p
                className="text-3xl md:text-4xl font-semibold text-gray-900 mt-1 tabular-nums"
                data-testid="text-total-paid"
              >
                {fmtBRL(total)}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {payments.length} {payments.length === 1 ? "pagamento" : "pagamentos"}
              </p>
            </div>
            <div className="relative w-full md:max-w-xs">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por médico, data..."
                className="rounded-full pl-10 border-gray-300"
                data-testid="input-search-payments"
              />
            </div>
          </section>
        )}

        {/* Content */}
        {isLoading ? (
          <div className="space-y-3" data-testid="loading-payments">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-4 py-4 animate-pulse">
                <div className="h-10 w-10 rounded-full bg-gray-200" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-1/3 bg-gray-200 rounded" />
                  <div className="h-3 w-1/2 bg-gray-100 rounded" />
                </div>
                <div className="h-8 w-28 bg-gray-100 rounded-full" />
              </div>
            ))}
          </div>
        ) : payments.length === 0 ? (
          <EmptyState
            title="Sem pagamentos registrados"
            text="Quando você realizar pagamentos por consultas ou serviços, eles aparecerão aqui."
          />
        ) : filtered.length === 0 ? (
          <EmptyState title="Nada encontrado" text="Tente ajustar sua busca." />
        ) : (
          <ul
            className="divide-y divide-gray-200 border-t border-gray-200"
            data-testid="list-payments"
          >
            {filtered.map((p) => {
              const hasNfse = (p as any).nfseEmitted || (p.description || "").includes("[NFSe ref=");
              const isEmitting = emitting === p.id;
              const dateLabel = p.appointmentDate
                ? fmtDate(p.appointmentDate) + (p.appointmentTime ? ` ${p.appointmentTime}` : "")
                : fmtDate(p.createdAt, true);
              return (
                <li key={p.id} data-testid={`row-payment-${p.id}`} className="py-4">
                  <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-4">
                    <div className="flex items-start md:items-center gap-3 flex-1 min-w-0">
                      <div className="h-10 w-10 rounded-full bg-[#4a9f91]/10 text-[#4a9f91] flex items-center justify-center shrink-0">
                        <Receipt className="h-5 w-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-3">
                          <span
                            className="font-medium text-gray-900 tabular-nums"
                            data-testid={`text-amount-${p.id}`}
                          >
                            {fmtBRL(p.amount)}
                          </span>
                        </div>
                        <div className="flex items-center flex-wrap gap-x-3 gap-y-1 mt-1 text-xs text-gray-500">
                          {p.doctor && (
                            <span className="inline-flex items-center gap-1">
                              <Stethoscope className="h-3 w-3" />
                              {p.doctor}
                              {p.specialty ? ` · ${p.specialty}` : ""}
                            </span>
                          )}
                          {dateLabel && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {dateLabel}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <CreditCard className="h-3 w-3" />
                            {methodLabel(p.paymentMethod)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 md:shrink-0">
                      {hasNfse ? (
                        <>
                          {p.nfseStatus === 'cancelado' ? (
                            <span
                              data-testid={`status-nfse-emitted-${p.id}`}
                              className="inline-flex items-center text-xs text-red-500 font-medium gap-1"
                            >
                              <XCircle className="h-4 w-4" /> NFS-e cancelada
                            </span>
                          ) : p.nfseStatus === 'erro_autorizacao' ? (
                            <span
                              data-testid={`status-nfse-emitted-${p.id}`}
                              className="inline-flex items-center text-xs text-red-500 font-medium gap-1"
                            >
                              <XCircle className="h-4 w-4" /> NFS-e com erro
                            </span>
                          ) : p.nfseStatus === 'autorizado' ? (
                            <span
                              data-testid={`status-nfse-emitted-${p.id}`}
                              className="inline-flex items-center text-xs text-[#4a9f91] font-medium gap-1"
                            >
                              <FileCheck className="h-4 w-4" /> NFS-e autorizada
                            </span>
                          ) : (
                            <span
                              data-testid={`status-nfse-emitted-${p.id}`}
                              className="inline-flex items-center text-xs text-gray-500 font-medium gap-1"
                            >
                              <Clock className="h-4 w-4" /> NFS-e processando
                            </span>
                          )}
                          {p.nfseStatus === 'autorizado' && p.nfsePdfUrl && (
                            <Button
                              data-testid={`button-nfse-pdf-${p.id}`}
                              size="sm"
                              variant="outline"
                              onClick={() => window.open(p.nfsePdfUrl as string, '_blank')}
                              className="rounded-full border-[#4a9f91] text-[#4a9f91] hover:bg-[#4a9f91] hover:text-white gap-1"
                            >
                              <Download className="h-4 w-4" /> PDF
                            </Button>
                          )}
                        </>
                      ) : (
                        <Button
                          data-testid={`button-emit-nfse-${p.id}`}
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEmitting(p.id);
                            emitMut.mutate(p.id);
                          }}
                          disabled={isEmitting}
                          className="rounded-full border-[#4a9f91] text-[#4a9f91] hover:bg-[#4a9f91] hover:text-white"
                        >
                          {isEmitting ? "Emitindo..." : "Gerar NFS-e"}
                        </Button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </PatientLayout>
  );
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div
      className="flex flex-col items-center justify-center text-center py-16 px-4"
      data-testid="empty-payments"
    >
      <div className="h-14 w-14 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center mb-4">
        <Inbox className="h-7 w-7" />
      </div>
      <h3 className="text-base font-medium text-gray-900">{title}</h3>
      <p className="text-sm text-gray-500 mt-1 max-w-xs">{text}</p>
    </div>
  );
}

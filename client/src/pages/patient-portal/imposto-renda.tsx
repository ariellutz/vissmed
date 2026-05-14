import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  FileText,
  Download,
  Calendar,
  Receipt,
  Inbox,
  Stethoscope,
  CreditCard,
  FileCheck,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import PatientLayout from "./layout";
import HeaderLine from "./header-line";
import { Lion } from "@/components/icons/lion";

type IRRow = {
  id: string;
  date: string;
  time: string | null;
  doctor: string | null;
  specialty: string | null;
  type: string | null;
  amount: number;
  method: string | null;
  nfseRef: string | null;
};

type Summary = {
  year: number;
  count: number;
  total: number;
  rows: IRRow[];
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

function fmtBRL(n: number): string {
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function fmtDateBr(iso?: string): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

async function downloadFile(url: string, fallbackName: string) {
  const r = await fetch(url, { credentials: "include" });
  if (!r.ok) {
    let msg = `Erro ${r.status}`;
    try {
      const j = await r.json();
      msg = j.error || msg;
    } catch {}
    throw new Error(msg);
  }
  const blob = await r.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function PatientImpostoRendaPage() {
  const { toast } = useToast();
  const [year, setYear] = useState<number | null>(null);
  const [downloading, setDownloading] = useState<"pdf" | "csv" | null>(null);

  const { data: yearsData } = useQuery<{ years: string[] }>({
    queryKey: ["/api/patient-portal/imposto-renda/years"],
  });

  useEffect(() => {
    if (yearsData?.years && yearsData.years.length > 0 && year === null) {
      setYear(parseInt(yearsData.years[0], 10));
    }
  }, [yearsData, year]);

  const { data: summary, isLoading } = useQuery<Summary>({
    queryKey: ["/api/patient-portal/imposto-renda", year, "summary"],
    queryFn: async () => {
      const r = await fetch(`/api/patient-portal/imposto-renda/${year}/summary`, {
        credentials: "include",
      });
      if (!r.ok) throw new Error("Erro ao buscar resumo");
      return r.json();
    },
    enabled: year !== null,
  });

  const years = useMemo(() => yearsData?.years || [], [yearsData]);

  async function handleDownload(kind: "pdf" | "csv") {
    if (!year) return;
    setDownloading(kind);
    try {
      const url =
        kind === "pdf"
          ? `/api/patient-portal/imposto-renda/${year}/informe.pdf`
          : `/api/patient-portal/imposto-renda/${year}/carne-leao.csv`;
      const fname =
        kind === "pdf"
          ? `informe-rendimentos-${year}.pdf`
          : `carne-leao-${year}.csv`;
      await downloadFile(url, fname);
      toast({ title: "Download concluído", description: fname });
    } catch (e: any) {
      toast({ variant: "destructive", title: "Erro ao baixar", description: e.message });
    } finally {
      setDownloading(null);
    }
  }

  return (
    <PatientLayout>
      <div className="space-y-10 py-2">
        {/* Header */}
        <header className="sticky top-14 md:top-0 z-10 -mx-4 md:-mx-8 px-4 md:px-8 pt-4 pb-6 bg-gray-50 relative">
          <HeaderLine />
          <p className="text-sm text-gray-500">Portal do paciente</p>
          <h1 className="text-3xl md:text-4xl font-medium text-gray-700 mt-1 flex items-center gap-3">
            <Lion className="h-7 w-7 md:h-8 md:w-8 text-[#4a9f91]" />
            <span>Imposto de Renda</span>
          </h1>
          <p className="text-gray-500 mt-2 text-sm">
            Baixe o informe anual dos seus pagamentos pra usar na declaração do IRPF.
          </p>
        </header>

        {years.length === 0 ? (
          <EmptyState
            title="Sem pagamentos registrados"
            text="Quando você realizar pagamentos por consultas ou serviços, o informe anual aparecerá aqui."
          />
        ) : (
          <>
            {/* Seletor de ano + resumo financeiro */}
            <section className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-gray-500 font-medium">
                  Total pago em {year}
                </p>
                <p
                  className="text-3xl md:text-4xl font-semibold text-gray-900 mt-1 tabular-nums"
                  data-testid="text-ir-total"
                >
                  {summary ? fmtBRL(summary.total) : "—"}
                </p>
                <p className="text-xs text-gray-500 mt-1" data-testid="text-ir-count">
                  {summary
                    ? `${summary.count} ${summary.count === 1 ? "pagamento" : "pagamentos"}`
                    : "Carregando..."}
                </p>
              </div>

              <div className="flex flex-wrap gap-2 items-center">
                <Calendar className="h-4 w-4 text-gray-500" />
                {years.map((y) => {
                  const yNum = parseInt(y, 10);
                  const active = yNum === year;
                  return (
                    <button
                      key={y}
                      data-testid={`button-year-${y}`}
                      onClick={() => setYear(yNum)}
                      className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                        active
                          ? "bg-[#4a9f91] text-white"
                          : "bg-white border border-gray-200 text-gray-700 hover:border-[#4a9f91] hover:text-[#4a9f91]"
                      }`}
                    >
                      {y}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Documentos */}
            <section>
              <p className="text-xs uppercase tracking-wider text-gray-500 font-medium mb-3">
                Documentos disponíveis
              </p>
              <div className="flex flex-col md:flex-row gap-3">
                <Button
                  data-testid="button-download-pdf"
                  onClick={() => handleDownload("pdf")}
                  disabled={downloading !== null || !summary || summary.count === 0}
                  className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full flex-1"
                >
                  <FileText className="h-4 w-4 mr-2" />
                  {downloading === "pdf"
                    ? "Gerando..."
                    : "Baixar Informe de Rendimentos (PDF)"}
                </Button>
                <Button
                  data-testid="button-download-csv"
                  onClick={() => handleDownload("csv")}
                  disabled={downloading !== null || !summary || summary.count === 0}
                  variant="outline"
                  className="rounded-full flex-1 border-[#4a9f91] text-[#4a9f91] hover:bg-[#4a9f91] hover:text-white"
                >
                  <Download className="h-4 w-4 mr-2" />
                  {downloading === "csv"
                    ? "Gerando..."
                    : "Baixar Planilha Carnê-Leão (CSV)"}
                </Button>
              </div>
              <p className="text-xs text-gray-500 mt-3 max-w-2xl">
                O PDF traz os dados do prestador (clínica) e do tomador (você) prontos
                pra anexar à declaração do IRPF. O CSV pode ser aberto no Excel e usado
                pra preencher a aba "Pagamentos Efetuados" do programa da Receita.
              </p>
            </section>

            {/* Lista detalhada */}
            <section>
              <p className="text-xs uppercase tracking-wider text-gray-500 font-medium mb-3">
                Detalhamento dos pagamentos
              </p>

              {isLoading ? (
                <div className="space-y-3" data-testid="loading-ir">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center gap-4 py-4 animate-pulse">
                      <div className="h-10 w-10 rounded-full bg-gray-200" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 w-1/3 bg-gray-200 rounded" />
                        <div className="h-3 w-1/2 bg-gray-100 rounded" />
                      </div>
                      <div className="h-4 w-20 bg-gray-100 rounded" />
                    </div>
                  ))}
                </div>
              ) : !summary || summary.rows.length === 0 ? (
                <EmptyState
                  title={`Sem pagamentos em ${year}`}
                  text="Selecione outro ano-calendário pra ver os pagamentos registrados."
                />
              ) : (
                <ul
                  className="divide-y divide-gray-200 border-t border-gray-200"
                  data-testid="list-ir-rows"
                >
                  {summary.rows.map((r) => (
                    <li key={r.id} data-testid={`row-ir-${r.id}`} className="py-4">
                      <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-4">
                        <div className="flex items-start md:items-center gap-3 flex-1 min-w-0">
                          <div className="h-10 w-10 rounded-full bg-[#4a9f91]/10 text-[#4a9f91] flex items-center justify-center shrink-0">
                            <Receipt className="h-5 w-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-3">
                              <span className="font-medium text-gray-900 tabular-nums">
                                {fmtBRL(r.amount)}
                              </span>
                            </div>
                            <div className="flex items-center flex-wrap gap-x-3 gap-y-1 mt-1 text-xs text-gray-500">
                              {(r.specialty || r.doctor) && (
                                <span className="inline-flex items-center gap-1">
                                  <Stethoscope className="h-3 w-3" />
                                  {r.specialty || r.type || "Consulta"}
                                  {r.doctor ? ` · ${r.doctor}` : ""}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                {fmtDateBr(r.date)}
                                {r.time ? ` ${r.time}` : ""}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <CreditCard className="h-3 w-3" />
                                {methodLabel(r.method)}
                              </span>
                              {r.nfseRef && (
                                <span className="inline-flex items-center gap-1 text-[#4a9f91]">
                                  <FileCheck className="h-3 w-3" />
                                  NFS-e
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </PatientLayout>
  );
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div
      className="flex flex-col items-center justify-center text-center py-16 px-4"
      data-testid="empty-ir"
    >
      <div className="h-14 w-14 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center mb-4">
        <Inbox className="h-7 w-7" />
      </div>
      <h3 className="text-base font-medium text-gray-900">{title}</h3>
      <p className="text-sm text-gray-500 mt-1 max-w-xs">{text}</p>
    </div>
  );
}

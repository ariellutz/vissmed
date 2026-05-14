import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { FileText, Download, Calendar, Receipt, Inbox } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import PatientLayout from "./layout";
import HeaderLine from "./header-line";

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
      const r = await fetch(`/api/patient-portal/imposto-renda/${year}/summary`, { credentials: "include" });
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
      const fname = kind === "pdf" ? `informe-rendimentos-${year}.pdf` : `carne-leao-${year}.csv`;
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
      <header className="sticky top-14 md:top-0 z-10 -mx-4 md:-mx-8 px-4 md:px-8 pt-4 pb-8 bg-gray-50 relative">
        <HeaderLine />
        <p className="text-sm text-gray-500">Imposto de Renda</p>
        <h1 className="text-3xl md:text-4xl font-medium text-gray-700 mt-1" data-testid="text-page-title">
          Informe de Rendimentos
        </h1>
        <p className="text-sm text-gray-500 mt-2 max-w-2xl">
          Baixe o informe anual dos seus pagamentos pra usar na declaração do IRPF.
        </p>
      </header>

      {years.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center text-gray-500" data-testid="empty-ir">
          <Inbox className="h-10 w-10 mx-auto mb-3 text-gray-300" />
          Você ainda não tem pagamentos registrados nesta clínica.
        </div>
      ) : (
        <div className="space-y-4">
          {/* Seletor de ano */}
          <div className="bg-white border border-gray-200 rounded-2xl p-4 md:p-6">
            <div className="flex items-center gap-2 mb-3 text-sm text-gray-700">
              <Calendar className="h-4 w-4" />
              <span>Ano-calendário</span>
            </div>
            <div className="flex flex-wrap gap-2">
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
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    }`}
                  >
                    {y}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Resumo + downloads */}
          {isLoading ? (
            <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center text-gray-400">
              Carregando...
            </div>
          ) : summary ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="bg-white border border-gray-200 rounded-2xl p-5">
                  <div className="text-xs text-gray-500 uppercase tracking-wide">Pagamentos em {summary.year}</div>
                  <div className="text-2xl font-semibold text-gray-900 mt-1" data-testid="text-ir-count">
                    {summary.count}
                  </div>
                </div>
                <div className="bg-white border border-gray-200 rounded-2xl p-5">
                  <div className="text-xs text-gray-500 uppercase tracking-wide">Total pago no ano</div>
                  <div className="text-2xl font-semibold text-[#4a9f91] mt-1" data-testid="text-ir-total">
                    {fmtBRL(summary.total)}
                  </div>
                </div>
              </div>

              <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3">
                <h3 className="font-semibold text-gray-900">Documentos disponíveis</h3>
                <div className="flex flex-col md:flex-row gap-3">
                  <Button
                    data-testid="button-download-pdf"
                    onClick={() => handleDownload("pdf")}
                    disabled={downloading !== null || summary.count === 0}
                    className="bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full flex-1"
                  >
                    <FileText className="h-4 w-4 mr-2" />
                    {downloading === "pdf" ? "Gerando..." : "Baixar Informe de Rendimentos (PDF)"}
                  </Button>
                  <Button
                    data-testid="button-download-csv"
                    onClick={() => handleDownload("csv")}
                    disabled={downloading !== null || summary.count === 0}
                    variant="outline"
                    className="rounded-full flex-1"
                  >
                    <Download className="h-4 w-4 mr-2" />
                    {downloading === "csv" ? "Gerando..." : "Baixar Planilha Carnê-Leão (CSV)"}
                  </Button>
                </div>
                <p className="text-xs text-gray-500">
                  O PDF traz os dados do prestador (clínica) e do tomador (você) prontos pra anexar à
                  declaração do IRPF. O CSV pode ser aberto no Excel e usado pra preencher a aba
                  "Pagamentos Efetuados" do programa da Receita.
                </p>
              </div>

              {/* Lista detalhada */}
              <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
                <div className="px-5 py-3 border-b border-gray-100 flex items-center gap-2">
                  <Receipt className="h-4 w-4 text-gray-600" />
                  <span className="font-medium text-gray-900">Detalhamento dos pagamentos</span>
                </div>
                {summary.rows.length === 0 ? (
                  <div className="p-8 text-center text-gray-400" data-testid="empty-ir-year">
                    Sem pagamentos em {summary.year}.
                  </div>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {summary.rows.map((r) => (
                      <div
                        key={r.id}
                        data-testid={`row-ir-${r.id}`}
                        className="px-5 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-gray-900">
                            {r.specialty || r.type || "Consulta"}
                            {r.doctor ? ` — ${r.doctor}` : ""}
                          </div>
                          <div className="text-xs text-gray-500">
                            {fmtDateBr(r.date)}
                            {r.time ? ` às ${r.time}` : ""}
                            {" • "}
                            {r.method ? (METHOD_LABEL[r.method] || r.method) : "—"}
                            {r.nfseRef ? ` • NFS-e: ${r.nfseRef.slice(-12)}` : ""}
                          </div>
                        </div>
                        <div className="text-sm font-semibold text-gray-900">{fmtBRL(r.amount)}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      )}
    </PatientLayout>
  );
}

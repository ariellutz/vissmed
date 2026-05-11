import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  FileText,
  Download,
  Search,
  Stethoscope,
  ClipboardList,
  FileCheck2,
  FlaskConical,
  Pill,
  Calendar,
  User,
  Inbox,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import PatientLayout from "./layout";
import HeaderLine from "./header-line";

type Doc = {
  id: string;
  name: string;
  fileName: string;
  type: string;
  doctorName?: string;
  documentDate?: string;
  createdAt?: string;
};

const TYPE_LABEL: Record<string, string> = {
  receituario: "Receituários",
  receita: "Receituários",
  atestado: "Atestados",
  certificate: "Atestados",
  laudo: "Laudos",
  exame: "Exames",
  exames: "Exames",
};

const TYPE_ICON: Record<string, any> = {
  receituario: Pill,
  receita: Pill,
  atestado: FileCheck2,
  certificate: FileCheck2,
  laudo: ClipboardList,
  exame: FlaskConical,
  exames: FlaskConical,
};

function getTypeKey(t?: string) {
  const k = (t || "").toLowerCase();
  return TYPE_LABEL[k] ? k : "outros";
}

function getTypeLabel(k: string) {
  return TYPE_LABEL[k] || "Outros";
}

function getTypeIcon(k: string) {
  return TYPE_ICON[k] || FileText;
}

function formatDate(d?: string) {
  if (!d) return "";
  try {
    return format(new Date(d), "dd/MM/yyyy", { locale: ptBR });
  } catch {
    return d;
  }
}

export default function PatientDocumentosPage() {
  const { data: docs = [], isLoading } = useQuery<Doc[]>({
    queryKey: ["/api/patient-portal/documents"],
  });
  const [query, setQuery] = useState("");
  const [activeType, setActiveType] = useState<string>("all");

  const download = async (id: string, filename: string) => {
    const r = await fetch(`/api/patient-portal/documents/${id}/download`, { credentials: "include" });
    if (!r.ok) return;
    const blob = await r.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return docs.filter((d) => {
      const tk = getTypeKey(d.type);
      if (activeType !== "all" && tk !== activeType) return false;
      if (!q) return true;
      return (
        d.name?.toLowerCase().includes(q) ||
        d.doctorName?.toLowerCase().includes(q) ||
        getTypeLabel(tk).toLowerCase().includes(q)
      );
    });
  }, [docs, query, activeType]);

  const grouped = useMemo(() => {
    const map = new Map<string, Doc[]>();
    for (const d of filtered) {
      const k = getTypeKey(d.type);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(d);
    }
    const order = ["receituario", "atestado", "certificate", "laudo", "exame", "outros"];
    return Array.from(map.entries()).sort(
      ([a], [b]) => order.indexOf(a) - order.indexOf(b)
    );
  }, [filtered]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: docs.length };
    for (const d of docs) {
      const k = getTypeKey(d.type);
      c[k] = (c[k] || 0) + 1;
    }
    return c;
  }, [docs]);

  const types = useMemo(() => {
    const seen = new Set<string>();
    const list: { key: string; label: string }[] = [];
    for (const d of docs) {
      const k = getTypeKey(d.type);
      if (!seen.has(k)) {
        seen.add(k);
        list.push({ key: k, label: getTypeLabel(k) });
      }
    }
    return list;
  }, [docs]);

  return (
    <PatientLayout>
      <div className="space-y-10 py-2">
        {/* Header */}
        <header className="sticky top-14 md:top-0 z-10 -mx-4 md:-mx-8 px-4 md:px-8 pt-4 pb-6 bg-gray-50 relative">
          <HeaderLine />
          <p className="text-sm text-gray-500">Portal do paciente</p>
          <h1 className="text-3xl md:text-4xl font-medium text-gray-700 mt-1 flex items-center gap-3">
            <FileText className="h-7 w-7 md:h-8 md:w-8 text-[#4a9f91]" />
            <span>Meus documentos</span>
          </h1>
          <p className="text-gray-500 mt-2 text-sm">
            Receituários, atestados, laudos e exames emitidos para você.
          </p>
        </header>

        {/* Search + filters */}
        {!isLoading && docs.length > 0 && (
          <section className="space-y-4">
            <div className="relative max-w-md">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por nome, médico ou tipo..."
                className="rounded-full pl-10 border-gray-300"
                data-testid="input-search-documents"
              />
            </div>
            {types.length > 1 && (
              <div className="flex flex-wrap gap-2" data-testid="filter-types">
                <FilterChip
                  label="Todos"
                  count={counts.all || 0}
                  active={activeType === "all"}
                  onClick={() => setActiveType("all")}
                  testid="chip-all"
                />
                {types.map((t) => (
                  <FilterChip
                    key={t.key}
                    label={t.label}
                    count={counts[t.key] || 0}
                    active={activeType === t.key}
                    onClick={() => setActiveType(t.key)}
                    testid={`chip-${t.key}`}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* Content */}
        {isLoading ? (
          <div className="space-y-3" data-testid="loading-documents">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-4 py-4 animate-pulse">
                <div className="h-10 w-10 rounded-full bg-gray-200" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-1/3 bg-gray-200 rounded" />
                  <div className="h-3 w-1/2 bg-gray-100 rounded" />
                </div>
                <div className="h-8 w-24 bg-gray-100 rounded-full" />
              </div>
            ))}
          </div>
        ) : docs.length === 0 ? (
          <EmptyState
            title="Nenhum documento ainda"
            text="Quando seu médico emitir receitas, atestados ou laudos, eles aparecerão aqui para download."
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="Nada encontrado"
            text="Ajuste a busca ou os filtros para ver outros documentos."
          />
        ) : (
          <div className="space-y-12" data-testid="list-documents">
            {grouped.map(([typeKey, items]) => {
              const Icon = getTypeIcon(typeKey);
              return (
                <section
                  key={typeKey}
                  data-testid={`group-${typeKey}`}
                  className="pb-6 border-b border-gray-200/70 last:border-b-0"
                >
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xs uppercase tracking-wider text-gray-500 font-medium flex items-center gap-2">
                      <Icon className="h-3.5 w-3.5 text-[#4a9f91]" />
                      {getTypeLabel(typeKey)}
                    </h2>
                    <span className="text-xs text-gray-400">
                      {items.length} {items.length === 1 ? "documento" : "documentos"}
                    </span>
                  </div>
                  <ul className="divide-y divide-gray-200">
                    {items.map((d) => (
                      <li key={d.id}>
                        <DocRow doc={d} onDownload={() => download(d.id, d.fileName)} />
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </PatientLayout>
  );
}

function DocRow({ doc, onDownload }: { doc: Doc; onDownload: () => void }) {
  const Icon = getTypeIcon(getTypeKey(doc.type));
  const date = formatDate(doc.documentDate || doc.createdAt);

  return (
    <div
      data-testid={`row-document-${doc.id}`}
      className="flex flex-col md:flex-row md:items-center gap-3 md:gap-4 py-4"
    >
      <div className="flex items-start md:items-center gap-3 flex-1 min-w-0">
        <div className="h-10 w-10 rounded-full bg-[#4a9f91]/10 text-[#4a9f91] flex items-center justify-center shrink-0">
          <Icon className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div
            className="font-medium text-gray-900 truncate"
            data-testid={`text-doc-name-${doc.id}`}
          >
            {doc.name}
          </div>
          <div className="flex items-center flex-wrap gap-x-3 gap-y-1 mt-1 text-xs text-gray-500">
            {doc.doctorName && (
              <span className="inline-flex items-center gap-1">
                <User className="h-3 w-3" />
                {doc.doctorName}
              </span>
            )}
            {date && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {date}
              </span>
            )}
          </div>
        </div>
      </div>
      <Button
        data-testid={`button-download-${doc.id}`}
        size="sm"
        variant="outline"
        onClick={onDownload}
        className="rounded-full md:shrink-0 border-[#4a9f91] text-[#4a9f91] hover:bg-[#4a9f91] hover:text-white"
      >
        <Download className="h-4 w-4 mr-1" /> Baixar
      </Button>
    </div>
  );
}

function FilterChip({
  label,
  count,
  active,
  onClick,
  testid,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
  testid: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testid}
      className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-medium transition-colors border ${
        active
          ? "bg-[#4a9f91] text-white border-[#4a9f91]"
          : "bg-white text-gray-700 border-gray-300 hover:border-[#4a9f91] hover:text-[#4a9f91]"
      }`}
    >
      {label}
      <span
        className={`text-[10px] tabular-nums ${
          active ? "text-white/80" : "text-gray-400"
        }`}
      >
        {count}
      </span>
    </button>
  );
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div
      className="flex flex-col items-center justify-center text-center py-16 px-4"
      data-testid="empty-documents"
    >
      <div className="h-14 w-14 rounded-full bg-gray-100 text-gray-400 flex items-center justify-center mb-4">
        <Inbox className="h-7 w-7" />
      </div>
      <h3 className="text-base font-medium text-gray-900">{title}</h3>
      <p className="text-sm text-gray-500 mt-1 max-w-xs">{text}</p>
    </div>
  );
}

import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, Download } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import PatientLayout from "./layout";

export default function PatientDocumentosPage() {
  const { data: docs = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/patient-portal/documents"],
  });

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

  return (
    <PatientLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-gray-900">Meus documentos</h1>
        {isLoading ? (
          <div className="text-gray-500">Carregando...</div>
        ) : docs.length === 0 ? (
          <Card><CardContent className="p-6 text-sm text-gray-500">Nenhum documento disponível.</CardContent></Card>
        ) : (
          <div className="space-y-2">
            {docs.map((d) => (
              <Card key={d.id} data-testid={`card-document-${d.id}`}>
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-teal-50 text-[#4a9f91] flex items-center justify-center">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-gray-900 truncate">{d.name}</div>
                    <div className="text-xs text-gray-500 truncate">
                      {d.type}{d.doctorName ? ` · ${d.doctorName}` : ""}{d.documentDate ? ` · ${d.documentDate}` : ""}
                      {d.createdAt ? ` · ${format(new Date(d.createdAt), "dd/MM/yyyy", { locale: ptBR })}` : ""}
                    </div>
                  </div>
                  <Button data-testid={`button-download-${d.id}`} size="sm" variant="outline" onClick={() => download(d.id, d.fileName)} className="rounded-full">
                    <Download className="h-4 w-4 mr-1" /> Baixar
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </PatientLayout>
  );
}

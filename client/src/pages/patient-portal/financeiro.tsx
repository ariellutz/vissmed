import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Receipt, FileCheck } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { patientApi } from "@/hooks/use-patient";
import PatientLayout from "./layout";

export default function PatientFinanceiroPage() {
  const { toast } = useToast();
  const { data: payments = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/patient-portal/payments"],
  });
  const [emitting, setEmitting] = useState<string | null>(null);

  const emitMut = useMutation({
    mutationFn: (id: string) => patientApi("POST", `/api/patient-portal/payments/${id}/nfse`),
    onSuccess: (data: any) => {
      toast({ title: "NFS-e emitida", description: `Referência: ${data.ref}` });
      queryClient.invalidateQueries({ queryKey: ["/api/patient-portal/payments"] });
      setEmitting(null);
    },
    onError: (e: any) => {
      toast({ variant: "destructive", title: "Erro ao emitir NFS-e", description: e.message });
      setEmitting(null);
    },
  });

  return (
    <PatientLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Financeiro</h1>
          <p className="text-sm text-gray-500 mt-1">Pagamentos realizados e emissão de Nota Fiscal de Serviço (NFS-e).</p>
        </div>
        {isLoading ? (
          <div className="text-gray-500">Carregando...</div>
        ) : payments.length === 0 ? (
          <Card><CardContent className="p-6 text-sm text-gray-500">Sem pagamentos registrados.</CardContent></Card>
        ) : (
          <div className="space-y-2">
            {payments.map((p) => {
              const hasNfse = (p.description || "").includes("[NFSe ref=");
              return (
                <Card key={p.id} data-testid={`card-payment-${p.id}`}>
                  <CardContent className="p-4">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-10 w-10 rounded-full bg-teal-50 text-[#4a9f91] flex items-center justify-center">
                          <Receipt className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium text-gray-900">R$ {Number(p.amount).toFixed(2)}</div>
                          <div className="text-xs text-gray-500 truncate">
                            {p.paymentMethod || p.category}
                            {p.createdAt ? ` · ${format(new Date(p.createdAt), "dd/MM/yyyy HH:mm", { locale: ptBR })}` : ""}
                          </div>
                          {p.description && <div className="text-xs text-gray-400 truncate">{p.description}</div>}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {hasNfse ? (
                          <Button size="sm" variant="outline" disabled className="rounded-full">
                            <FileCheck className="h-4 w-4 mr-1" /> NFS-e emitida
                          </Button>
                        ) : (
                          <Button
                            data-testid={`button-emit-nfse-${p.id}`}
                            size="sm"
                            onClick={() => { setEmitting(p.id); emitMut.mutate(p.id); }}
                            disabled={emitting === p.id}
                            className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]"
                          >
                            {emitting === p.id ? "Emitindo..." : "Gerar NFS-e"}
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </PatientLayout>
  );
}

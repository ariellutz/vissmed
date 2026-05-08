import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Download, ShieldAlert, Eye, FileText } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { patientApi } from "@/hooks/use-patient";
import PatientLayout from "./layout";

export default function PatientPrivacidadePage() {
  const { toast } = useToast();
  const { data: consents } = useQuery<any>({ queryKey: ["/api/patient-portal/lgpd/consents"] });
  const { data: requests = [] } = useQuery<any[]>({ queryKey: ["/api/patient-portal/lgpd/requests"] });
  const { data: log = [] } = useQuery<any[]>({ queryKey: ["/api/patient-portal/lgpd/access-log"] });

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

  return (
    <PatientLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Privacidade e LGPD</h1>
          <p className="text-sm text-gray-500 mt-1">
            Você é titular dos seus dados pessoais. Aqui você pode exportá-los, solicitar exclusão e ver quem acessou seu prontuário.
          </p>
        </div>

        <Card>
          <CardContent className="p-5 space-y-3">
            <h2 className="font-medium text-gray-800">Consentimentos</h2>
            <div className="text-sm text-gray-600 space-y-1">
              <div>Termos aceitos em: <strong>{consents?.lgpdAcceptedAt ? format(new Date(consents.lgpdAcceptedAt), "dd/MM/yyyy HH:mm", { locale: ptBR }) : "—"}</strong></div>
              <div>Versão: <strong>{consents?.lgpdVersion || "—"}</strong></div>
              <div>E-mail verificado: <strong>{consents?.portalEmailVerified ? "Sim" : "Não"}</strong></div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 space-y-4">
            <h2 className="font-medium text-gray-800">Seus direitos</h2>
            <div className="grid md:grid-cols-2 gap-3">
              <Button data-testid="button-download-export" onClick={downloadExport} className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] justify-start">
                <Download className="h-4 w-4 mr-2" /> Baixar meus dados (JSON)
              </Button>
              <Button data-testid="button-export-request" variant="outline" onClick={() => exportMut.mutate()} disabled={exportMut.isPending} className="rounded-full justify-start">
                <FileText className="h-4 w-4 mr-2" /> Solicitar exportação formal
              </Button>
              <Button data-testid="button-deletion-request" variant="outline" onClick={() => delMut.mutate()} disabled={delMut.isPending} className="rounded-full justify-start text-red-600 border-red-200 hover:bg-red-50">
                <ShieldAlert className="h-4 w-4 mr-2" /> Solicitar exclusão da conta
              </Button>
            </div>
            <p className="text-xs text-gray-500">
              Solicitações de exclusão são analisadas pela clínica e podem ter prazo legal de retenção (ex.: 20 anos para prontuário, conforme regulamentação CFM).
            </p>
          </CardContent>
        </Card>

        {requests.length > 0 && (
          <Card>
            <CardContent className="p-5 space-y-2">
              <h2 className="font-medium text-gray-800">Minhas solicitações</h2>
              {requests.map((r) => (
                <div key={r.id} className="flex justify-between text-sm border-b last:border-0 py-2">
                  <span>{r.type === "export" ? "Exportação" : "Exclusão"}</span>
                  <span className="text-gray-500">
                    {format(new Date(r.requestedAt), "dd/MM/yyyy HH:mm", { locale: ptBR })} · {r.status}
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent className="p-5 space-y-3">
            <h2 className="font-medium text-gray-800 flex items-center gap-2"><Eye className="h-4 w-4" /> Quem acessou seus dados</h2>
            {log.length === 0 ? (
              <div className="text-sm text-gray-500">Nenhum acesso registrado.</div>
            ) : (
              <div className="text-sm divide-y">
                {log.slice(0, 30).map((e) => (
                  <div key={e.id} className="flex justify-between py-2">
                    <span>{e.action} · {e.entity}</span>
                    <span className="text-gray-500">
                      {e.userName} ({e.userRole}) · {format(new Date(e.createdAt), "dd/MM/yyyy HH:mm", { locale: ptBR })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </PatientLayout>
  );
}

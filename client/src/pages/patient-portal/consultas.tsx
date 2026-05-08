import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Video, Check, X } from "lucide-react";
import { patientApi } from "@/hooks/use-patient";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import PatientLayout from "./layout";

const STATUS_LABEL: Record<string, string> = {
  scheduled: "Agendada",
  confirmed: "Confirmada",
  checkin: "Check-in feito",
  calling: "Sendo chamado",
  "in-progress": "Em atendimento",
  completed: "Concluída",
  cancelled: "Cancelada",
  "no-show": "Não compareceu",
};

export default function PatientConsultasPage() {
  const params = useParams<{ clinicSlug: string }>();
  const { toast } = useToast();
  const [confirmCancel, setConfirmCancel] = useState<string | null>(null);

  const { data: appointments = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/patient-portal/appointments"],
  });

  const confirmMut = useMutation({
    mutationFn: (id: string) => patientApi("POST", `/api/patient-portal/appointments/${id}/confirm`),
    onSuccess: () => {
      toast({ title: "Consulta confirmada" });
      queryClient.invalidateQueries({ queryKey: ["/api/patient-portal/appointments"] });
    },
    onError: (e: any) => toast({ variant: "destructive", title: "Erro", description: e.message }),
  });

  const cancelMut = useMutation({
    mutationFn: (id: string) => patientApi("POST", `/api/patient-portal/appointments/${id}/cancel`),
    onSuccess: () => {
      toast({ title: "Consulta cancelada", description: "Se houve pagamento, foi convertido em crédito." });
      queryClient.invalidateQueries({ queryKey: ["/api/patient-portal/appointments"] });
      setConfirmCancel(null);
    },
    onError: (e: any) => {
      toast({ variant: "destructive", title: "Não foi possível cancelar", description: e.message });
      setConfirmCancel(null);
    },
  });

  const upcoming = appointments.filter((a) => !["cancelled", "completed", "no-show"].includes(a.status));
  const past = appointments.filter((a) => ["completed", "cancelled", "no-show"].includes(a.status));

  return (
    <PatientLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Minhas consultas</h1>
        </div>

        {isLoading ? (
          <div className="text-gray-500">Carregando...</div>
        ) : (
          <>
            <Section title="Próximas">
              {upcoming.length === 0 ? (
                <Empty>Nenhuma consulta futura.</Empty>
              ) : (
                upcoming.map((a) => (
                  <ApptCard
                    key={a.id}
                    appt={a}
                    onConfirm={() => confirmMut.mutate(a.id)}
                    onCancel={() => setConfirmCancel(a.id)}
                  />
                ))
              )}
            </Section>

            <Section title="Histórico">
              {past.length === 0 ? <Empty>Sem consultas anteriores.</Empty> : past.map((a) => <ApptCard key={a.id} appt={a} readonly />)}
            </Section>
          </>
        )}
      </div>

      <AlertDialog open={!!confirmCancel} onOpenChange={(o) => !o && setConfirmCancel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar consulta?</AlertDialogTitle>
            <AlertDialogDescription>
              Cancelamentos só podem ser feitos com mais de 4 horas de antecedência. Se a consulta já foi paga, o valor será convertido em créditos para uso futuro nesta clínica.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex gap-3 sm:flex-row">
            <AlertDialogCancel className="flex-1 rounded-full">Manter</AlertDialogCancel>
            <AlertDialogAction
              data-testid="button-confirm-cancel"
              className="flex-1 rounded-full bg-red-600 hover:bg-red-700"
              onClick={() => confirmCancel && cancelMut.mutate(confirmCancel)}
            >
              Cancelar consulta
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PatientLayout>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <h2 className="text-sm font-medium text-gray-700">{title}</h2>
      <div className="space-y-2">{children}</div>
    </div>
  );
}
function Empty({ children }: { children: React.ReactNode }) {
  return <Card><CardContent className="p-4 text-sm text-gray-500">{children}</CardContent></Card>;
}

function ApptCard({ appt, onConfirm, onCancel, readonly }: any) {
  const dt = appt.date && appt.time ? new Date(`${appt.date}T${appt.time.length === 5 ? appt.time + ":00" : appt.time}`) : null;
  const dtLabel = dt && !isNaN(dt.getTime()) ? format(dt, "dd/MM/yyyy 'às' HH:mm", { locale: ptBR }) : "Data indisponível";
  return (
    <Card data-testid={`card-appointment-${appt.id}`}>
      <CardContent className="p-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <div className="font-medium text-gray-900">{dtLabel}</div>
            <div className="text-sm text-gray-600">{appt.doctor}{appt.specialty ? ` · ${appt.specialty}` : ""}</div>
            <div className="flex items-center gap-2 mt-1">
              <Badge variant="outline" className="font-normal">{appt.attendanceType === "telemedicina" ? "Telemedicina" : "Presencial"}</Badge>
              <span className="text-xs text-gray-500">{STATUS_LABEL[appt.status] || appt.status}</span>
              {appt.paymentStatus === "paid" && <span className="text-xs text-emerald-600">• Pago</span>}
            </div>
          </div>
          {!readonly && (
            <div className="flex flex-wrap gap-2">
              {appt.status !== "confirmed" && (
                <Button data-testid={`button-confirm-${appt.id}`} size="sm" onClick={onConfirm} className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]">
                  <Check className="h-4 w-4 mr-1" /> Confirmar
                </Button>
              )}
              {appt.attendanceType === "telemedicina" && appt.telemedicineRoomId && (
                <a href={`/videochamada/${appt.telemedicineRoomId}`} target="_blank" rel="noreferrer">
                  <Button data-testid={`button-join-tele-${appt.id}`} size="sm" variant="outline" className="rounded-full">
                    <Video className="h-4 w-4 mr-1" /> Entrar na sala
                  </Button>
                </a>
              )}
              <Button data-testid={`button-cancel-${appt.id}`} size="sm" variant="outline" onClick={onCancel} className="rounded-full text-red-600 border-red-200 hover:bg-red-50">
                <X className="h-4 w-4 mr-1" /> Cancelar
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

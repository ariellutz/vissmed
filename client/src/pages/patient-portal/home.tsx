import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import { Calendar, FileText, Wallet, CreditCard, CalendarPlus, ArrowRight, Video, MapPin, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePatient, patientApi } from "@/hooks/use-patient";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import PatientLayout from "./layout";

const STATUS_LABEL: Record<string, string> = {
  scheduled: "Agendada",
  confirmed: "Confirmada",
  "in-progress": "Em andamento",
  completed: "Concluída",
  cancelled: "Cancelada",
  "no-show": "Falta",
};

export default function PatientHomePage() {
  const params = useParams<{ clinicSlug: string }>();
  const { patient, clinic } = usePatient();
  const { toast } = useToast();
  const [confirmCancel, setConfirmCancel] = useState<string | null>(null);
  const base = `/p/${params.clinicSlug}/portal`;

  const { data: appointments = [] } = useQuery<any[]>({
    queryKey: ["/api/patient-portal/appointments"],
  });
  const { data: credits } = useQuery<{ balance: number }>({
    queryKey: ["/api/patient-portal/credits"],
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

  const upcoming = appointments
    .filter((a) => a.status !== "cancelled" && a.status !== "completed" && a.status !== "no-show")
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];

  const canConfirm = upcoming && ["scheduled"].includes(upcoming.status);
  const canCancel = upcoming && ["scheduled", "confirmed"].includes(upcoming.status);
  const canJoinTele = upcoming && upcoming.attendanceType === "telemedicina" && upcoming.telemedicineRoomId;

  const upcomingDt = upcoming?.date && upcoming?.time
    ? new Date(`${upcoming.date}T${upcoming.time.length === 5 ? upcoming.time + ":00" : upcoming.time}`)
    : null;
  const upcomingValid = upcomingDt && !isNaN(upcomingDt.getTime());

  return (
    <PatientLayout>
      <div className="space-y-12 py-2">
        {/* Greeting */}
        <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 pb-6 border-b border-gray-400">
          <div>
            <p className="text-sm text-gray-500">{clinic?.name}</p>
            <h1 className="text-3xl md:text-4xl font-semibold text-gray-900 mt-1">
              Olá, {patient?.name?.split(" ")[0]}
            </h1>
            <p className="text-gray-500 mt-2 text-sm">Bem-vindo ao seu portal de paciente.</p>
          </div>
          <Link href={`${base}/agendar`} data-testid="button-agendar-consulta">
            <Button className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white px-5 w-full md:w-auto">
              <CalendarPlus className="h-4 w-4 mr-2" /> Agendar consulta
            </Button>
          </Link>
        </header>

        {/* Próxima consulta */}
        <section data-testid="section-next-appointment" className="pb-6 border-b border-gray-400">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs uppercase tracking-wider text-gray-500 font-medium">Próxima consulta</h2>
            {upcoming && (
              <Link
                data-testid="link-view-appointment"
                href={`${base}/consultas`}
                className="text-xs text-[#4a9f91] hover:underline flex items-center gap-1"
              >
                Ver todas <ArrowRight className="h-3 w-3" />
              </Link>
            )}
          </div>

          {upcoming && upcomingValid ? (
            <div className="flex items-start gap-5 border-l-2 border-[#4a9f91] pl-5">
              <div className="hidden md:flex flex-col items-center justify-center text-center min-w-[68px]">
                <div className="text-3xl font-light text-gray-900 leading-none">
                  {format(upcomingDt!, "dd")}
                </div>
                <div className="text-xs uppercase text-gray-500 mt-1">
                  {format(upcomingDt!, "MMM", { locale: ptBR })}
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-lg md:text-xl font-medium text-gray-900">
                  {format(upcomingDt!, "EEEE, dd 'de' MMMM", { locale: ptBR })}
                </div>
                <div className="text-sm text-gray-600 mt-0.5">
                  {format(upcomingDt!, "HH:mm")} · {upcoming.doctor}
                  {upcoming.specialty ? ` · ${upcoming.specialty}` : ""}
                </div>
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mt-3">
                  <div className="flex items-center gap-3 text-xs text-gray-500">
                    <span className="flex items-center gap-1">
                      {upcoming.attendanceType === "telemedicina" ? (
                        <><Video className="h-3.5 w-3.5" /> Telemedicina</>
                      ) : (
                        <><MapPin className="h-3.5 w-3.5" /> Presencial</>
                      )}
                    </span>
                    <span>·</span>
                    <span>{STATUS_LABEL[upcoming.status] || upcoming.status}</span>
                  </div>

                  {(canConfirm || canCancel || canJoinTele) && (
                    <div className="flex flex-wrap gap-2">
                      {canConfirm && (
                        <Button
                          size="sm"
                          data-testid="button-home-confirm"
                          onClick={() => confirmMut.mutate(upcoming.id)}
                          disabled={confirmMut.isPending}
                          className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
                        >
                          <Check className="h-4 w-4 mr-1" /> Confirmar
                        </Button>
                      )}
                      {canJoinTele && (
                        <a href={`/videochamada/${upcoming.telemedicineRoomId}`} target="_blank" rel="noreferrer">
                          <Button
                            size="sm"
                            variant="outline"
                            data-testid="button-home-join-tele"
                            className="rounded-full"
                          >
                            <Video className="h-4 w-4 mr-1" /> Entrar na sala
                          </Button>
                        </a>
                      )}
                      {canCancel && (
                        <Button
                          size="sm"
                          variant="outline"
                          data-testid="button-home-cancel"
                          onClick={() => setConfirmCancel(upcoming.id)}
                          className="rounded-full text-red-600 border-red-200 hover:bg-red-50"
                        >
                          <X className="h-4 w-4 mr-1" /> Cancelar
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="border-l-2 border-gray-200 pl-5 text-sm text-gray-500">
              Você não tem consultas agendadas.{" "}
              <Link href={`${base}/agendar`} className="text-[#4a9f91] hover:underline">
                Agendar agora
              </Link>
              .
            </div>
          )}
        </section>

        {/* Atalhos */}
        <section>
          <h2 className="text-xs uppercase tracking-wider text-gray-500 font-medium mb-4">Atalhos</h2>
          <div className="grid grid-cols-2 md:grid-cols-4">
            <Shortcut index={0} href={`${base}/consultas`} icon={Calendar} label="Consultas" testid="shortcut-consultas" />
            <Shortcut index={1} href={`${base}/documentos`} icon={FileText} label="Documentos" testid="shortcut-documentos" />
            <Shortcut index={2} href={`${base}/financeiro`} icon={CreditCard} label="Financeiro" testid="shortcut-financeiro" />
            <Shortcut
              index={3}
              href={`${base}/creditos`}
              icon={Wallet}
              label="Créditos"
              hint={credits ? `R$ ${credits.balance.toFixed(2)}` : undefined}
              testid="shortcut-creditos"
            />
          </div>
        </section>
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
              data-testid="button-home-confirm-cancel"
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

function Shortcut({ href, icon: Icon, label, hint, testid, index = 0 }: any) {
  const sepMobile = index % 2 === 1 ? "border-l border-gray-400" : "";
  const sepDesktop = index > 0 ? "md:border-l md:border-gray-400" : "md:border-l-0";
  return (
    <Link
      href={href}
      data-testid={testid}
      className={`group flex items-center gap-3 py-4 px-4 hover:bg-gray-50 transition-colors ${sepMobile} ${sepDesktop}`}
    >
      <div className="h-10 w-10 rounded-full flex items-center justify-center text-[#4a9f91] group-hover:bg-white transition-colors">
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <div className="text-sm font-medium text-gray-900">{label}</div>
        {hint && <div className="text-xs text-gray-500 mt-0.5">{hint}</div>}
      </div>
    </Link>
  );
}

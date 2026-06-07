import { useMemo, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Video, Check, X, Calendar, MapPin, CheckCircle2, Clock, Stethoscope, Star } from "lucide-react";
import { patientApi } from "@/hooks/use-patient";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import PatientLayout from "./layout";
import HeaderLine from "./header-line";
import consultasIcon from "@assets/image_1778512850301.png";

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

const STATUS_TONE: Record<string, string> = {
  scheduled: "text-gray-600",
  confirmed: "text-[#4a9f91]",
  checkin: "text-[#4a9f91]",
  calling: "text-[#4a9f91]",
  "in-progress": "text-[#4a9f91]",
  completed: "text-gray-500",
  cancelled: "text-red-600",
  "no-show": "text-amber-600",
};

export default function PatientConsultasPage() {
  useParams<{ clinicSlug: string }>();
  const { toast } = useToast();
  const [confirmCancel, setConfirmCancel] = useState<string | null>(null);
  const [ratingFor, setRatingFor] = useState<any | null>(null);
  const [ratingStars, setRatingStars] = useState(0);
  const [ratingHover, setRatingHover] = useState(0);
  const [ratingComment, setRatingComment] = useState("");

  const openRating = (appt: any) => {
    setRatingFor(appt);
    setRatingStars(appt.rating?.stars ?? 0);
    setRatingHover(0);
    setRatingComment(appt.rating?.comment ?? "");
  };
  const closeRating = () => {
    setRatingFor(null);
    setRatingStars(0);
    setRatingHover(0);
    setRatingComment("");
  };

  const ratingMut = useMutation({
    mutationFn: (vars: { id: string; stars: number; comment: string }) =>
      patientApi("POST", `/api/patient-portal/appointments/${vars.id}/rating`, {
        stars: vars.stars,
        comment: vars.comment || null,
      }),
    onSuccess: () => {
      toast({ title: "Avaliação enviada", description: "Obrigado pelo seu feedback!" });
      queryClient.invalidateQueries({ queryKey: ["/api/patient-portal/appointments"] });
      closeRating();
    },
    onError: (e: any) => toast({ variant: "destructive", title: "Erro", description: e.message }),
  });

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

  const upcoming = useMemo(
    () =>
      appointments
        .filter((a) => !["cancelled", "completed", "no-show"].includes(a.status))
        .sort((a, b) => `${a.date ?? ""}${a.time ?? ""}`.localeCompare(`${b.date ?? ""}${b.time ?? ""}`)),
    [appointments],
  );
  const past = useMemo(
    () => appointments.filter((a) => ["completed", "cancelled", "no-show"].includes(a.status)),
    [appointments],
  );

  const completedCount = past.filter((a) => a.status === "completed").length;

  return (
    <PatientLayout>
      <div className="space-y-10">
        {/* Header */}
        <header className="sticky top-14 md:top-0 z-10 -mx-4 md:-mx-8 px-4 md:px-8 pt-4 pb-6 bg-gray-50 relative">
          <HeaderLine />
          <p className="text-sm text-gray-500">Portal do paciente</p>
          <h1 className="text-3xl md:text-4xl font-medium text-gray-700 mt-1 flex items-center gap-3" data-testid="text-page-title">
            <span
              aria-hidden="true"
              className="h-7 w-7 md:h-8 md:w-8 bg-[#4a9f91] inline-block shrink-0"
              style={{
                WebkitMaskImage: `url(${consultasIcon})`,
                maskImage: `url(${consultasIcon})`,
                WebkitMaskRepeat: "no-repeat",
                maskRepeat: "no-repeat",
                WebkitMaskPosition: "center",
                maskPosition: "center",
                WebkitMaskSize: "contain",
                maskSize: "contain",
              }}
            />
            <span>Minhas consultas</span>
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {isLoading
              ? "Carregando..."
              : `${upcoming.length} próxima${upcoming.length === 1 ? "" : "s"} · ${completedCount} concluída${completedCount === 1 ? "" : "s"}`}
          </p>
        </header>

        {!isLoading && (
          <>
            {/* Próximas */}
            <section data-testid="section-upcoming" className="pb-6 border-b border-gray-200/70">
              <div className="flex items-baseline justify-between mb-4">
                <h2 className="text-xs uppercase tracking-wider text-gray-500 font-medium">Próximas</h2>
                <span className="text-xs text-gray-400">{upcoming.length}</span>
              </div>
              {upcoming.length === 0 ? (
                <Empty>Você não tem consultas futuras.</Empty>
              ) : (
                <ul className="divide-y divide-gray-200">
                  {upcoming.map((a) => (
                    <li key={a.id}>
                      <ApptRow
                        appt={a}
                        onConfirm={() => confirmMut.mutate(a.id)}
                        onCancel={() => setConfirmCancel(a.id)}
                        confirmLoading={confirmMut.isPending && confirmMut.variables === a.id}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Histórico */}
            <section data-testid="section-history">
              <div className="flex items-baseline justify-between mb-4">
                <h2 className="text-xs uppercase tracking-wider text-gray-500 font-medium">Histórico</h2>
                <span className="text-xs text-gray-400">{past.length}</span>
              </div>
              {past.length === 0 ? (
                <Empty>Sem consultas anteriores.</Empty>
              ) : (
                <ul className="divide-y divide-gray-200">
                  {past.map((a) => (
                    <li key={a.id}>
                      <ApptRow appt={a} readonly onRate={() => openRating(a)} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>

      <Dialog open={!!ratingFor} onOpenChange={(o) => !o && closeRating()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Avaliar atendimento</DialogTitle>
            <DialogDescription>
              {ratingFor?.doctor ? `Como foi sua consulta com ${ratingFor.doctor}?` : "Como foi sua consulta?"}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="flex items-center justify-center gap-2" data-testid="rating-stars">
              {[1, 2, 3, 4, 5].map((n) => {
                const active = (ratingHover || ratingStars) >= n;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRatingStars(n)}
                    onMouseEnter={() => setRatingHover(n)}
                    onMouseLeave={() => setRatingHover(0)}
                    className="p-1 transition-transform hover:scale-110"
                    data-testid={`rating-star-${n}`}
                    aria-label={`${n} estrela${n > 1 ? "s" : ""}`}
                  >
                    <Star
                      className={`h-9 w-9 ${active ? "fill-amber-400 text-amber-400" : "text-gray-300"}`}
                    />
                  </button>
                );
              })}
            </div>
            <Textarea
              placeholder="Comentário (opcional)"
              value={ratingComment}
              onChange={(e) => setRatingComment(e.target.value.slice(0, 500))}
              className="rounded-2xl resize-none"
              rows={3}
              data-testid="input-rating-comment"
            />
            <div className="text-xs text-gray-400 text-right">{ratingComment.length}/500</div>
          </div>
          <DialogFooter className="flex gap-3 sm:flex-row">
            <Button
              variant="outline"
              className="flex-1 rounded-full"
              onClick={closeRating}
              data-testid="button-rating-cancel"
            >
              Cancelar
            </Button>
            <Button
              className="flex-1 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
              disabled={ratingStars < 1 || ratingMut.isPending}
              onClick={() =>
                ratingFor &&
                ratingMut.mutate({ id: ratingFor.id, stars: ratingStars, comment: ratingComment })
              }
              data-testid="button-rating-submit"
            >
              {ratingFor?.rating ? "Atualizar avaliação" : "Enviar avaliação"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirmCancel} onOpenChange={(o) => !o && setConfirmCancel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar consulta?</AlertDialogTitle>
            <AlertDialogDescription>
              Cancelamentos só podem ser feitos com mais de 4 horas de antecedência. Se a consulta já foi paga,
              o valor será convertido em créditos para uso futuro nesta clínica.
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

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="text-sm text-gray-400 py-4">{children}</div>;
}

function ApptRow({
  appt,
  onConfirm,
  onCancel,
  onRate,
  confirmLoading,
  readonly,
}: {
  appt: any;
  onConfirm?: () => void;
  onCancel?: () => void;
  onRate?: () => void;
  confirmLoading?: boolean;
  readonly?: boolean;
}) {
  const dt =
    appt.date && appt.time
      ? new Date(`${appt.date}T${appt.time.length === 5 ? appt.time + ":00" : appt.time}`)
      : null;
  const valid = dt && !isNaN(dt.getTime());
  const day = valid ? format(dt!, "dd", { locale: ptBR }) : "--";
  const month = valid ? format(dt!, "MMM", { locale: ptBR }) : "";
  const time = valid ? format(dt!, "HH:mm", { locale: ptBR }) : "";
  const weekday = valid ? format(dt!, "EEEE", { locale: ptBR }) : "";
  const fullDate = valid ? format(dt!, "dd/MM/yyyy", { locale: ptBR }) : "Data indisponível";

  const isTele = appt.attendanceType === "telemedicina";
  const canConfirm = appt.status === "scheduled";
  const canCancel = ["scheduled", "confirmed"].includes(appt.status);
  const canJoinTele = isTele && appt.telemedicineRoomId;
  const isCancelled = appt.status === "cancelled";

  return (
    <div
      data-testid={`row-appointment-${appt.id}`}
      className={`flex flex-col md:flex-row md:items-center gap-4 py-5 ${isCancelled ? "opacity-60" : ""}`}
    >
      {/* Data destacada */}
      <div className="flex items-center gap-3 md:gap-4 md:pr-6 md:border-r md:border-gray-200 md:min-w-[140px]">
        <div className="flex flex-col items-center justify-center text-[#4a9f91] leading-none min-w-[48px]">
          <span className="text-2xl font-bold" data-testid={`text-day-${appt.id}`}>
            {day}
          </span>
          <span className="text-xs uppercase tracking-wide mt-0.5">{month}</span>
        </div>
        <div className="hidden md:block text-xs text-gray-500 capitalize">
          <div>{valid ? weekday : fullDate}</div>
          <div className="text-gray-700 font-medium">{valid ? `${fullDate} · ${time}` : ""}</div>
        </div>
      </div>

      {/* Info principal */}
      <div className="flex-1 min-w-0">
        <div className="md:hidden text-xs text-gray-500 capitalize mb-1">
          {valid ? `${weekday} · ${fullDate} · ${time}` : fullDate}
        </div>
        <div className="font-medium text-gray-900 truncate">{appt.doctor || "—"}</div>
        <div className="text-sm text-gray-600 truncate flex items-center gap-1.5">
          {appt.specialty && (
            <>
              <Stethoscope className="h-3.5 w-3.5 text-gray-400 shrink-0" />
              <span className="truncate">{appt.specialty}</span>
            </>
          )}
        </div>
        <div className="flex items-center flex-wrap gap-x-3 gap-y-1 mt-1.5 text-xs">
          <span className="inline-flex items-center gap-1 text-gray-600">
            {isTele ? <Video className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}
            {isTele ? "Telemedicina" : "Presencial"}
          </span>
          <span className={`inline-flex items-center gap-1 ${STATUS_TONE[appt.status] || "text-gray-600"}`}>
            {appt.status === "completed" && <CheckCircle2 className="h-3.5 w-3.5" />}
            {appt.status === "scheduled" && <Clock className="h-3.5 w-3.5" />}
            {STATUS_LABEL[appt.status] || appt.status}
          </span>
          {appt.paymentStatus === "paid" && <span className="text-emerald-600">Pago</span>}
          {appt.paymentStatus === "refunded" && <span className="text-gray-500">Estornado</span>}
        </div>
        {appt.status === "completed" && (
          <div className="mt-2 flex items-center gap-2">
            {appt.rating ? (
              <>
                <div className="flex items-center gap-0.5" data-testid={`stars-display-${appt.id}`}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`h-4 w-4 ${
                        n <= appt.rating.stars ? "fill-amber-400 text-amber-400" : "text-gray-300"
                      }`}
                    />
                  ))}
                </div>
                {onRate && (
                  <button
                    type="button"
                    onClick={onRate}
                    className="text-xs text-[#4a9f91] hover:underline"
                    data-testid={`button-edit-rating-${appt.id}`}
                  >
                    Editar
                  </button>
                )}
              </>
            ) : (
              onRate && (
                <button
                  type="button"
                  onClick={onRate}
                  className="inline-flex items-center gap-1 text-xs text-[#4a9f91] hover:underline"
                  data-testid={`button-rate-${appt.id}`}
                >
                  <Star className="h-3.5 w-3.5" /> Avaliar atendimento
                </button>
              )
            )}
          </div>
        )}
      </div>

      {/* Ações */}
      {!readonly && (canConfirm || canCancel || canJoinTele) && (
        <div className="flex flex-wrap gap-2 md:justify-end md:shrink-0">
          {canJoinTele && (
            <Button
              asChild
              size="sm"
              className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
            >
              <a
                href={`/videochamada/${appt.telemedicineRoomId}`}
                target="_blank"
                rel="noreferrer"
                data-testid={`button-join-tele-${appt.id}`}
              >
                <Video className="h-4 w-4 mr-1" /> Entrar na sala
              </a>
            </Button>
          )}
          {canConfirm && (
            <Button
              data-testid={`button-confirm-${appt.id}`}
              size="sm"
              variant="outline"
              onClick={onConfirm}
              disabled={confirmLoading}
              className="rounded-full border-[#4a9f91] text-[#4a9f91] hover:bg-[#4a9f91] hover:text-white"
            >
              <Check className="h-4 w-4 mr-1" /> Confirmar
            </Button>
          )}
          {canCancel && (
            <Button
              data-testid={`button-cancel-${appt.id}`}
              size="sm"
              variant="ghost"
              onClick={onCancel}
              className="rounded-full text-red-600 hover:bg-red-50 hover:text-red-700"
            >
              <X className="h-4 w-4 mr-1" /> Cancelar
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

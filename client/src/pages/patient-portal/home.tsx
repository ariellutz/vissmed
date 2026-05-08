import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import { Calendar, FileText, Wallet, CreditCard, CalendarPlus, ArrowRight, Video, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePatient } from "@/hooks/use-patient";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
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
  const base = `/p/${params.clinicSlug}/portal`;

  const { data: appointments = [] } = useQuery<any[]>({
    queryKey: ["/api/patient-portal/appointments"],
  });
  const { data: credits } = useQuery<{ balance: number }>({
    queryKey: ["/api/patient-portal/credits"],
  });

  const upcoming = appointments
    .filter((a) => a.status !== "cancelled" && a.status !== "completed" && a.status !== "no-show")
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];

  const upcomingDt = upcoming?.date && upcoming?.time
    ? new Date(`${upcoming.date}T${upcoming.time.length === 5 ? upcoming.time + ":00" : upcoming.time}`)
    : null;
  const upcomingValid = upcomingDt && !isNaN(upcomingDt.getTime());

  return (
    <PatientLayout>
      <div className="space-y-12 py-2">
        {/* Greeting */}
        <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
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
        <section data-testid="section-next-appointment">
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
                <div className="flex items-center gap-3 mt-3 text-xs text-gray-500">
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

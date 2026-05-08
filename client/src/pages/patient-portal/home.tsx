import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Calendar, FileText, Wallet, CreditCard, Video, CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePatient } from "@/hooks/use-patient";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import PatientLayout from "./layout";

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

  return (
    <PatientLayout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Olá, {patient?.name?.split(" ")[0]}</h1>
            <p className="text-gray-500 text-sm mt-1">Bem-vindo ao seu portal de paciente em {clinic?.name}.</p>
          </div>
          <Link href={`${base}/agendar`} data-testid="button-agendar-consulta">
            <Button className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white w-full md:w-auto">
              <CalendarPlus className="h-4 w-4 mr-2" /> Agendar consulta
            </Button>
          </Link>
        </div>

        <Card data-testid="card-next-appointment">
          <CardContent className="p-5">
            <div className="text-xs uppercase text-gray-500 font-medium mb-2">Próxima consulta</div>
            {upcoming ? (
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div>
                  <div className="text-lg font-semibold text-gray-900">
                    {format(new Date(upcoming.date + "T" + upcoming.time + ":00"), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                  </div>
                  <div className="text-sm text-gray-600">{upcoming.doctor} {upcoming.specialty ? `· ${upcoming.specialty}` : ""}</div>
                  <div className="text-xs text-gray-500 mt-1">{upcoming.attendanceType === "telemedicina" ? "Telemedicina" : "Presencial"} · {upcoming.status}</div>
                </div>
                <Link data-testid="link-view-appointment" href={`${base}/consultas`} className="text-sm text-[#4a9f91] hover:underline">Ver detalhes →</Link>
              </div>
            ) : (
              <div className="text-gray-500 text-sm">Sem consultas agendadas. <Link href={`${base}/agendar`} className="text-[#4a9f91] hover:underline">Agendar agora</Link>.</div>
            )}
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <ShortcutCard href={`${base}/consultas`} icon={Calendar} label="Consultas" testid="shortcut-consultas" />
          <ShortcutCard href={`${base}/documentos`} icon={FileText} label="Documentos" testid="shortcut-documentos" />
          <ShortcutCard href={`${base}/financeiro`} icon={CreditCard} label="Financeiro" testid="shortcut-financeiro" />
          <ShortcutCard
            href={`${base}/creditos`}
            icon={Wallet}
            label="Créditos"
            badge={credits ? `R$ ${credits.balance.toFixed(2)}` : undefined}
            testid="shortcut-creditos"
          />
        </div>
      </div>
    </PatientLayout>
  );
}

function ShortcutCard({ href, icon: Icon, label, badge, testid }: any) {
  return (
    <Link href={href} data-testid={testid} className="block">
      <Card className="hover:shadow-md transition-shadow h-full">
        <CardContent className="p-4 flex flex-col items-start gap-2">
          <div className="h-10 w-10 rounded-full bg-teal-50 text-[#4a9f91] flex items-center justify-center">
            <Icon className="h-5 w-5" />
          </div>
          <div className="text-sm font-medium text-gray-900">{label}</div>
          {badge && <div className="text-xs text-gray-500">{badge}</div>}
        </CardContent>
      </Card>
    </Link>
  );
}

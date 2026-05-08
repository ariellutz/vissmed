import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Bell } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import PatientLayout from "./layout";

export default function PatientNotificacoesPage() {
  const { data: notifs = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/patient-portal/notifications"],
  });
  return (
    <PatientLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-gray-900">Notificações</h1>
        {isLoading ? (
          <div className="text-gray-500">Carregando...</div>
        ) : notifs.length === 0 ? (
          <Card><CardContent className="p-6 text-sm text-gray-500">Sem notificações.</CardContent></Card>
        ) : (
          <div className="space-y-2">
            {notifs.map((n) => (
              <Card key={n.id} data-testid={`row-notif-${n.id}`}>
                <CardContent className="p-4 flex gap-3">
                  <div className="h-9 w-9 rounded-full bg-teal-50 text-[#4a9f91] flex items-center justify-center shrink-0">
                    <Bell className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm text-gray-900 whitespace-pre-wrap">{n.message}</div>
                    <div className="text-xs text-gray-500 mt-1">
                      {format(new Date(n.sentAt || n.createdAt), "dd/MM/yyyy HH:mm", { locale: ptBR })} · {n.status}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </PatientLayout>
  );
}

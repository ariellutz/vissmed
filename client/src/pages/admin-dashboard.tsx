import AdminLayout from "@/components/layout/admin-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar as CalendarIcon, Clock, User } from "lucide-react";

export default function AdminDashboard() {
  return (
    <AdminLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-heading font-bold text-foreground">Agenda</h1>
          <p className="text-muted-foreground mt-1">Gerencie seus compromissos e horários.</p>
        </div>

        {/* Placeholder Content for "Agenda" as requested */}
        <div className="grid gap-6">
            <Card className="border-dashed border-2 shadow-none bg-muted/20">
                <CardContent className="flex flex-col items-center justify-center py-24 text-center">
                    <div className="bg-primary/10 p-4 rounded-full mb-4">
                        <CalendarIcon className="h-10 w-10 text-primary" />
                    </div>
                    <h3 className="text-xl font-heading font-semibold text-foreground">Sua agenda está pronta</h3>
                    <p className="text-muted-foreground max-w-md mt-2 mb-6">
                        O módulo de agenda será configurado na próxima etapa. 
                        Aqui você poderá visualizar e gerenciar todos os agendamentos da clínica.
                    </p>
                </CardContent>
            </Card>
        </div>
      </div>
    </AdminLayout>
  );
}

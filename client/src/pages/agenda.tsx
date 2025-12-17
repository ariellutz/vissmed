import React, { useState } from "react";
import AdminLayout from "@/components/layout/admin-layout";
import { format, addDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import { 
  Calendar as CalendarIcon, 
  ChevronLeft, 
  ChevronRight, 
  Plus, 
  Search, 
  Filter, 
  MoreHorizontal,
  Clock,
  MapPin,
  CheckCircle2,
  XCircle,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger,
  DialogFooter 
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import type { Appointment } from "@shared/schema";

type AppointmentStatus = 'scheduled' | 'confirmed' | 'arrived' | 'in-progress' | 'completed' | 'cancelled' | 'no-show';
type AppointmentType = 'consultation' | 'exam' | 'follow-up' | 'emergency';

const STATUS_CONFIG: Record<AppointmentStatus, { label: string, color: string, bg: string, icon: any }> = {
  'scheduled': { label: 'Agendado', color: 'text-blue-500', bg: 'bg-blue-50', icon: CalendarIcon },
  'confirmed': { label: 'Confirmado', color: 'text-green-600', bg: 'bg-green-50', icon: CheckCircle2 },
  'arrived': { label: 'Na Recepção', color: 'text-amber-600', bg: 'bg-amber-50', icon: MapPin },
  'in-progress': { label: 'Em Atendimento', color: 'text-purple-600', bg: 'bg-purple-50', icon: Clock },
  'completed': { label: 'Finalizado', color: 'text-slate-600', bg: 'bg-slate-100', icon: CheckCircle2 },
  'cancelled': { label: 'Cancelado', color: 'text-red-500', bg: 'bg-red-50', icon: XCircle },
  'no-show': { label: 'Não Compareceu', color: 'text-orange-500', bg: 'bg-orange-50', icon: AlertCircle },
};

interface AppointmentFormData {
  patientName: string;
  date: string;
  time: string;
  duration: number;
  type: AppointmentType;
  status: AppointmentStatus;
  doctor: string;
  notes?: string;
}

function AppointmentCard({ appointment, onUpdate }: { appointment: Appointment, onUpdate: (id: string, data: Partial<Appointment>) => void }) {
  const status = STATUS_CONFIG[appointment.status as AppointmentStatus];
  
  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "group relative flex flex-col p-3 rounded-xl border border-l-4 transition-all hover:shadow-md bg-white mb-2 cursor-pointer",
        status.bg,
        `border-l-${status.color.split('-')[1]}-500`
      )}
      style={{ borderLeftColor: `var(--${status.color.split('-')[1]}-500)` }}
    >
      <div className="flex justify-between items-start mb-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm font-bold text-slate-700">{appointment.time}</span>
          <Badge variant="secondary" className={cn("text-[10px] h-5 px-1.5 font-normal", status.bg, status.color)}>
            {status.label}
          </Badge>
        </div>
        <Button variant="ghost" size="icon" className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity">
          <MoreHorizontal className="h-4 w-4 text-slate-400" />
        </Button>
      </div>
      
      <div className="flex items-center gap-3">
        <Avatar className="h-8 w-8">
          <AvatarFallback className="bg-cyan-100 text-cyan-700 text-xs font-bold">
            {appointment.patientName.charAt(0)}
          </AvatarFallback>
        </Avatar>
        <div>
          <h4 className="text-sm font-semibold text-slate-900 leading-tight">{appointment.patientName}</h4>
          <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
            {appointment.type === 'consultation' && "Consulta"}
            {appointment.type === 'follow-up' && "Retorno"}
            {appointment.type === 'exam' && "Exame"}
            {appointment.type === 'emergency' && "Emergência"}
            <span className="w-1 h-1 rounded-full bg-slate-300 mx-1" />
            {appointment.doctor}
          </p>
        </div>
      </div>
    </motion.div>
  );
}

function TimeSlot({ time, appointments, onUpdate }: { time: string, appointments: Appointment[], onUpdate: (id: string, data: Partial<Appointment>) => void }) {
  return (
    <div className="flex group min-h-[100px]">
      <div className="w-16 flex-shrink-0 py-2 pr-4 text-right">
        <span className="text-xs font-medium text-slate-400 group-hover:text-cyan-600 transition-colors">
          {time}
        </span>
      </div>
      
      <div className="flex-1 border-t border-slate-100 py-1 pl-2 relative">
        <div className="absolute top-0 left-0 right-0 h-px bg-cyan-100 opacity-0 group-hover:opacity-100 transition-opacity" />
        
        {appointments.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {appointments.map(apt => (
              <AppointmentCard key={apt.id} appointment={apt} onUpdate={onUpdate} />
            ))}
          </div>
        ) : (
           <div className="h-full w-full rounded-lg hover:bg-slate-50/50 transition-colors flex items-center justify-center opacity-0 hover:opacity-100 cursor-pointer border-2 border-dashed border-transparent hover:border-slate-100">
              <Button variant="ghost" size="sm" className="text-slate-400 hover:text-cyan-600">
                <Plus className="h-4 w-4 mr-1" /> Agendar
              </Button>
           </div>
        )}
      </div>
    </div>
  );
}

function NewAppointmentDialog({ date, onSuccess }: { date: Date, onSuccess: () => void }) {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState<AppointmentFormData>({
    patientName: '',
    date: format(date, 'yyyy-MM-dd'),
    time: '09:00',
    duration: 30,
    type: 'consultation',
    status: 'scheduled',
    doctor: 'Dr. Admin',
    notes: '',
  });

  const createMutation = useMutation({
    mutationFn: async (data: AppointmentFormData) => {
      const response = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error('Failed to create appointment');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      toast({ title: "Sucesso", description: "Agendamento criado com sucesso!" });
      setOpen(false);
      setFormData({
        patientName: '',
        date: format(date, 'yyyy-MM-dd'),
        time: '09:00',
        duration: 30,
        type: 'consultation',
        status: 'scheduled',
        doctor: 'Dr. Admin',
        notes: '',
      });
      onSuccess();
    },
    onError: () => {
      toast({ title: "Erro", description: "Falha ao criar agendamento", variant: "destructive" });
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate(formData);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="w-full bg-cyan-500 hover:bg-cyan-600 text-white shadow-lg shadow-cyan-500/20 rounded-full h-12 text-base font-semibold">
          <Plus className="mr-2 h-5 w-5" /> Novo Agendamento
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Novo Agendamento</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="patientName">Nome do Paciente</Label>
            <Input
              id="patientName"
              value={formData.patientName}
              onChange={(e) => setFormData({ ...formData, patientName: e.target.value })}
              required
              data-testid="input-patient-name"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="date">Data</Label>
              <Input
                id="date"
                type="date"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                required
                data-testid="input-date"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="time">Horário</Label>
              <Input
                id="time"
                type="time"
                value={formData.time}
                onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                required
                data-testid="input-time"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="type">Tipo</Label>
              <Select value={formData.type} onValueChange={(value: AppointmentType) => setFormData({ ...formData, type: value })}>
                <SelectTrigger data-testid="select-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="consultation">Consulta</SelectItem>
                  <SelectItem value="exam">Exame</SelectItem>
                  <SelectItem value="follow-up">Retorno</SelectItem>
                  <SelectItem value="emergency">Emergência</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="duration">Duração (min)</Label>
              <Input
                id="duration"
                type="number"
                value={formData.duration}
                onChange={(e) => setFormData({ ...formData, duration: parseInt(e.target.value) })}
                required
                data-testid="input-duration"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Observações</Label>
            <Input
              id="notes"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              data-testid="input-notes"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="rounded-full">
              Cancelar
            </Button>
            <Button type="submit" className="bg-cyan-500 hover:bg-cyan-600 rounded-full" disabled={createMutation.isPending} data-testid="button-save-appointment">
              {createMutation.isPending ? 'Salvando...' : 'Salvar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function AgendaPage() {
  const [date, setDate] = useState<Date>(new Date());
  const [view, setView] = useState<'day' | 'week' | 'month'>('day');
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const formattedDate = format(date, 'yyyy-MM-dd');

  const { data: appointments = [], isLoading } = useQuery<Appointment[]>({
    queryKey: ['appointments', formattedDate],
    queryFn: async () => {
      const response = await fetch(`/api/appointments?date=${formattedDate}`);
      if (!response.ok) throw new Error('Failed to fetch appointments');
      return response.json();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string, data: Partial<Appointment> }) => {
      const response = await fetch(`/api/appointments/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error('Failed to update appointment');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      toast({ title: "Sucesso", description: "Agendamento atualizado!" });
    },
  });

  const hours = Array.from({ length: 13 }, (_, i) => {
    const hour = i + 7;
    return `${hour.toString().padStart(2, '0')}:00`;
  });

  const getAppointmentsForHour = (hour: string) => {
    return appointments.filter(apt => apt.time.startsWith(hour.substring(0, 2)));
  };

  const handleUpdateAppointment = (id: string, data: Partial<Appointment>) => {
    updateMutation.mutate({ id, data });
  };

  return (
    <AdminLayout>
      <div className="flex h-[calc(100vh-5rem)] flex-col md:flex-row bg-slate-50/50">
        
        <div className="w-full md:w-80 bg-white border-r border-border flex flex-col h-full overflow-hidden">
           <div className="p-6">
              <NewAppointmentDialog date={date} onSuccess={() => {}} />
              
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 mb-6 mt-6">
                <div className="flex items-center justify-between mb-4">
                    <span className="font-bold text-slate-700 capitalize">
                        {format(date, 'MMMM yyyy', { locale: ptBR })}
                    </span>
                    <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-6 w-6 rounded-full"><ChevronLeft className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" className="h-6 w-6 rounded-full"><ChevronRight className="h-4 w-4" /></Button>
                    </div>
                </div>
                <div className="grid grid-cols-7 gap-1 text-center text-xs mb-2 text-slate-400 font-medium">
                    <div>D</div><div>S</div><div>T</div><div>Q</div><div>Q</div><div>S</div><div>S</div>
                </div>
                <div className="grid grid-cols-7 gap-1 text-center text-sm">
                    {Array.from({ length: 30 }, (_, i) => i + 1).map(d => (
                        <div 
                            key={d} 
                            className={cn(
                                "h-8 w-8 flex items-center justify-center rounded-full cursor-pointer hover:bg-slate-100 transition-colors text-slate-600",
                                d === date.getDate() && "bg-cyan-500 text-white hover:bg-cyan-600 shadow-md"
                            )}
                        >
                            {d}
                        </div>
                    ))}
                </div>
              </div>

              <div className="space-y-4">
                 <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900">Médicos</h3>
                    <Filter className="h-4 w-4 text-slate-400" />
                 </div>
                 <div className="space-y-2">
                    {['Dr. Administrador', 'Dra. Ana (Pediatra)', 'Dr. Carlos (Cardio)'].map((doc, i) => (
                        <div key={i} className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors">
                            <div className={cn("w-3 h-3 rounded-full", i === 0 ? "bg-cyan-500" : "bg-slate-300")} />
                            <span className={cn("text-sm", i === 0 ? "font-medium text-slate-900" : "text-slate-500")}>{doc}</span>
                        </div>
                    ))}
                 </div>
              </div>
           </div>
        </div>

        <div className="flex-1 flex flex-col min-w-0 bg-white">
           <div className="h-16 border-b border-border flex items-center justify-between px-6 bg-white sticky top-0 z-20">
               <div className="flex items-center gap-4">
                   <div className="flex items-center bg-slate-100 rounded-full p-1">
                        <Button 
                            variant="ghost" 
                            size="sm" 
                            className={cn("rounded-full px-4 text-xs font-medium h-7", view === 'day' ? "bg-white shadow-sm text-slate-900" : "text-slate-500 hover:text-slate-900")}
                            onClick={() => setView('day')}
                        >
                            Dia
                        </Button>
                        <Button 
                            variant="ghost" 
                            size="sm" 
                            className={cn("rounded-full px-4 text-xs font-medium h-7", view === 'week' ? "bg-white shadow-sm text-slate-900" : "text-slate-500 hover:text-slate-900")}
                            onClick={() => setView('week')}
                        >
                            Semana
                        </Button>
                   </div>
                   
                   <div className="flex items-center gap-2">
                       <Button variant="outline" size="icon" className="h-8 w-8 rounded-full border-slate-200" onClick={() => setDate(addDays(date, -1))}>
                           <ChevronLeft className="h-4 w-4 text-slate-600" />
                       </Button>
                       <h2 className="text-lg font-bold text-slate-800 w-48 text-center capitalize">
                           {format(date, "EEEE, d 'de' MMMM", { locale: ptBR })}
                       </h2>
                       <Button variant="outline" size="icon" className="h-8 w-8 rounded-full border-slate-200" onClick={() => setDate(addDays(date, 1))}>
                           <ChevronRight className="h-4 w-4 text-slate-600" />
                       </Button>
                   </div>
               </div>

               <div className="flex items-center gap-3">
                   <div className="relative hidden md:block">
                       <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                       <Input 
                            placeholder="Buscar paciente..." 
                            className="pl-9 w-64 h-9 bg-slate-50 border-slate-200 rounded-full focus-visible:ring-cyan-500" 
                       />
                   </div>
                   <Button variant="outline" className="hidden md:flex gap-2 h-9 rounded-full border-slate-200 text-slate-600">
                       <Clock className="h-4 w-4" /> Lista de Espera
                   </Button>
               </div>
           </div>

           <ScrollArea className="flex-1 bg-white">
               <div className="p-6 pb-20 max-w-5xl mx-auto">
                   {isLoading ? (
                     <div className="flex items-center justify-center h-64">
                       <div className="text-slate-400">Carregando...</div>
                     </div>
                   ) : (
                     <div className="space-y-0">
                         {hours.map((hour) => (
                             <TimeSlot 
                                  key={hour} 
                                  time={hour} 
                                  appointments={getAppointmentsForHour(hour)} 
                                  onUpdate={handleUpdateAppointment}
                             />
                         ))}
                     </div>
                   )}
               </div>
           </ScrollArea>
        </div>

      </div>
    </AdminLayout>
  );
}

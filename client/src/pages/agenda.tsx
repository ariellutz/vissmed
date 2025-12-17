import React, { useState } from "react";
import AdminLayout from "@/components/layout/admin-layout";
import { format, addDays, startOfWeek, endOfWeek, eachDayOfInterval, isSameDay, isToday } from "date-fns";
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
  User,
  MapPin,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Phone,
  Video
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger,
  DialogFooter 
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

// --- Types & Mock Data ---

type AppointmentStatus = 'scheduled' | 'confirmed' | 'arrived' | 'in-progress' | 'completed' | 'cancelled' | 'no-show';

interface Appointment {
  id: string;
  patientName: string;
  patientAvatar?: string;
  time: string; // HH:mm
  duration: number; // minutes
  type: 'consultation' | 'exam' | 'follow-up' | 'emergency';
  status: AppointmentStatus;
  notes?: string;
  doctor: string;
}

const MOCK_APPOINTMENTS: Appointment[] = [
  {
    id: '1',
    patientName: "Ana Silva",
    time: "09:00",
    duration: 30,
    type: 'consultation',
    status: 'arrived',
    doctor: "Dr. Admin",
    notes: "Primeira consulta, queixa de dor de cabeça."
  },
  {
    id: '2',
    patientName: "Carlos Oliveira",
    time: "09:30",
    duration: 30,
    type: 'follow-up',
    status: 'confirmed',
    doctor: "Dr. Admin"
  },
  {
    id: '3',
    patientName: "Mariana Costa",
    time: "10:00",
    duration: 60,
    type: 'exam',
    status: 'in-progress',
    doctor: "Dr. Admin"
  },
  {
    id: '4',
    patientName: "Roberto Santos",
    time: "11:00",
    duration: 30,
    type: 'consultation',
    status: 'scheduled',
    doctor: "Dr. Admin"
  },
  {
    id: '5',
    patientName: "Luciana Ferreira",
    time: "14:00",
    duration: 30,
    type: 'consultation',
    status: 'cancelled',
    doctor: "Dr. Admin"
  }
];

const STATUS_CONFIG: Record<AppointmentStatus, { label: string, color: string, bg: string, icon: any }> = {
  'scheduled': { label: 'Agendado', color: 'text-blue-500', bg: 'bg-blue-50', icon: CalendarIcon },
  'confirmed': { label: 'Confirmado', color: 'text-green-600', bg: 'bg-green-50', icon: CheckCircle2 },
  'arrived': { label: 'Na Recepção', color: 'text-amber-600', bg: 'bg-amber-50', icon: MapPin },
  'in-progress': { label: 'Em Atendimento', color: 'text-purple-600', bg: 'bg-purple-50', icon: Clock },
  'completed': { label: 'Finalizado', color: 'text-slate-600', bg: 'bg-slate-100', icon: CheckCircle2 },
  'cancelled': { label: 'Cancelado', color: 'text-red-500', bg: 'bg-red-50', icon: XCircle },
  'no-show': { label: 'Não Compareceu', color: 'text-orange-500', bg: 'bg-orange-50', icon: AlertCircle },
};

// --- Components ---

function AppointmentCard({ appointment }: { appointment: Appointment }) {
  const status = STATUS_CONFIG[appointment.status];
  
  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "group relative flex flex-col p-3 rounded-xl border border-l-4 transition-all hover:shadow-md bg-white mb-2 cursor-pointer",
        status.bg,
        `border-l-${status.color.split('-')[1]}-500` // Dynamic border color matching status
      )}
      style={{ borderLeftColor: `var(--${status.color.split('-')[1]}-500)` }} // Fallback/Helper if needed, but Tailwind classes usually safer if configured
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
            <span className="w-1 h-1 rounded-full bg-slate-300 mx-1" />
            {appointment.doctor}
          </p>
        </div>
      </div>
    </motion.div>
  );
}

function TimeSlot({ time, appointments }: { time: string, appointments: Appointment[] }) {
  return (
    <div className="flex group min-h-[100px]">
      {/* Time Column */}
      <div className="w-16 flex-shrink-0 py-2 pr-4 text-right">
        <span className="text-xs font-medium text-slate-400 group-hover:text-cyan-600 transition-colors">
          {time}
        </span>
      </div>
      
      {/* Appointments Column */}
      <div className="flex-1 border-t border-slate-100 py-1 pl-2 relative">
        {/* Hover Line guide */}
        <div className="absolute top-0 left-0 right-0 h-px bg-cyan-100 opacity-0 group-hover:opacity-100 transition-opacity" />
        
        {appointments.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {appointments.map(apt => (
              <AppointmentCard key={apt.id} appointment={apt} />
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

export default function AgendaPage() {
  const [date, setDate] = useState<Date>(new Date());
  const [view, setView] = useState<'day' | 'week' | 'month'>('day');

  // Generate hours for the day view (07:00 to 19:00)
  const hours = Array.from({ length: 13 }, (_, i) => {
    const hour = i + 7;
    return `${hour.toString().padStart(2, '0')}:00`;
  });

  const getAppointmentsForHour = (hour: string) => {
    return MOCK_APPOINTMENTS.filter(apt => apt.time.startsWith(hour.substring(0, 2)));
  };

  return (
    <AdminLayout>
      <div className="flex h-[calc(100vh-5rem)] flex-col md:flex-row bg-slate-50/50">
        
        {/* Sidebar - Mini Calendar & Filters */}
        <div className="w-full md:w-80 bg-white border-r border-border flex flex-col h-full overflow-hidden">
           <div className="p-6">
              <Button className="w-full bg-cyan-500 hover:bg-cyan-600 text-white shadow-lg shadow-cyan-500/20 rounded-full h-12 text-base font-semibold mb-6">
                 <Plus className="mr-2 h-5 w-5" /> Novo Agendamento
              </Button>
              
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 mb-6">
                {/* Simplified Mini Calendar Placeholder */}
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
                    {/* Just visual numbers for mockup */}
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

        {/* Main Calendar Area */}
        <div className="flex-1 flex flex-col min-w-0 bg-white">
           {/* Header */}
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

           {/* Calendar Grid - Scrollable */}
           <ScrollArea className="flex-1 bg-white">
               <div className="p-6 pb-20 max-w-5xl mx-auto">
                   {/* Current Time Indicator Line (Visual only for mock) */}
                   {isToday(date) && (
                       <div className="absolute left-16 right-0 border-t-2 border-red-400 z-10 flex items-center pointer-events-none" style={{ top: '320px' }}>
                           <div className="absolute -left-2 w-4 h-4 rounded-full bg-red-400 border-2 border-white shadow-sm" />
                       </div>
                   )}

                   <div className="space-y-0">
                       {hours.map((hour) => (
                           <TimeSlot 
                                key={hour} 
                                time={hour} 
                                appointments={getAppointmentsForHour(hour)} 
                           />
                       ))}
                   </div>
               </div>
           </ScrollArea>
        </div>

      </div>
    </AdminLayout>
  );
}

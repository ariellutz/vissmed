import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Calendar, 
  Users, 
  Stethoscope, 
  Wallet, 
  BarChart3, 
  Settings,
  ShieldCheck,
  Building2,
  Activity,
  FileText,
  Microscope,
  Pill,
  ClipboardList,
  ChevronLeft,
  ChevronRight,
  Bell,
  Phone,
  X,
  Check,
  Clock,
  LayoutDashboard,
  Gauge
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocation } from "wouter";
import { useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { WaitlistNotification } from "@shared/schema";
import radialHubBg from "@assets/417214515_fb463481-61a6-4dde-9787-66a180fa208c_1766767495595.jpg";
import { useAuth } from "@/hooks/use-auth";

// Hexagonal Grid Concept based on image
const hexModules = [
  {
    id: "agenda",
    label: "Agenda",
    icon: Calendar,
    path: "/dashboard/agenda",
    row: 1,
    col: 2,
    color: "cyan"
  },
  {
    id: "pacientes",
    label: "Pacientes",
    icon: Users,
    path: "/dashboard/pacientes",
    row: 2,
    col: 1,
    color: "blue"
  },
  {
    id: "prontuario",
    label: "Prontuário",
    icon: ClipboardList,
    path: "/dashboard/prontuario",
    row: 2,
    col: 2,
    color: "cyan"
  },
  {
    id: "dashboard",
    label: "Dashboard",
    icon: Gauge,
    path: "/dashboard/estatisticas",
    row: 2,
    col: 3,
    color: "cyan"
  },
  {
    id: "equipe",
    label: "Equipe",
    icon: Stethoscope,
    path: "/dashboard/equipe",
    row: 3,
    col: 1,
    color: "cyan"
  },
  {
    id: "financeiro",
    label: "Financeiro",
    icon: Wallet,
    path: "/dashboard/financeiro",
    row: 3,
    col: 2,
    color: "blue"
  },
  {
    id: "convenios",
    label: "Convênios",
    icon: ShieldCheck,
    path: "/dashboard/convenios",
    row: 3,
    col: 3,
    color: "cyan"
  }
];

const disperseDirections = [
  { x: -200, y: -150, rotate: -45 },
  { x: 200, y: -150, rotate: 45 },
  { x: -250, y: 0, rotate: -30 },
  { x: 0, y: 0, rotate: 0 },
  { x: 250, y: 0, rotate: 30 },
  { x: -200, y: 150, rotate: -45 },
  { x: 200, y: 150, rotate: 45 },
];

export function RadialHub() {
  const [activeModule, setActiveModule] = useState<string | null>(null);
  const [, setLocation] = useLocation();
  const [showNotifications, setShowNotifications] = useState(false);
  const [isDispersing, setIsDispersing] = useState(false);
  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { user } = useAuth();

  // Role-based module access
  // doctor (medico): Agenda, Prontuário, Pacientes (own data only)
  // recepcao: Agenda (all doctors), Pacientes, Convênios
  // gerente: Full access to all modules
  // admin/master: Full access
  const getAllowedModules = () => {
    const role = user?.role;
    if (role === 'doctor') {
      return ["agenda", "prontuario", "pacientes"];
    }
    if (role === 'recepcao') {
      return ["agenda", "pacientes", "convenios"];
    }
    // gerente, admin, master have full access
    return hexModules.map(m => m.id);
  };

  const allowedModuleIds = getAllowedModules();
  const filteredModules = hexModules.filter(m => allowedModuleIds.includes(m.id));

  const { data: notifications = [] } = useQuery<WaitlistNotification[]>({
    queryKey: ['waitlist-notifications'],
    queryFn: async () => {
      const response = await fetch('/api/waitlist/notifications');
      if (!response.ok) throw new Error('Failed to fetch notifications');
      return response.json();
    },
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  const confirmMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/waitlist/notifications/${id}/confirm`, {
        method: 'POST',
      });
      if (!response.ok) throw new Error('Failed to confirm');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['waitlist-notifications'] });
    }
  });

  const dismissMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/waitlist/notifications/${id}/dismiss`, {
        method: 'POST',
      });
      if (!response.ok) throw new Error('Failed to dismiss');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['waitlist-notifications'] });
    }
  });

  const handleNavigate = (path: string, triggerDispersion = false) => {
    if (isDispersing || pendingPath) return;
    
    if (triggerDispersion && path.includes('/estatisticas')) {
      setIsDispersing(true);
      setPendingPath(path);
      setTimeout(() => {
        setLocation(path);
      }, 700);
    } else {
      setLocation(path);
    }
  };

  const formatWhatsAppLink = (phone: string) => {
    const cleaned = phone.replace(/\D/g, '');
    const formatted = cleaned.startsWith('55') ? cleaned : `55${cleaned}`;
    return `https://wa.me/${formatted}`;
  };

  return (
    <div className="relative w-full h-full flex items-center justify-center overflow-hidden bg-[#0a192f]">
      {/* Background Image Layer - Medical Tech Theme */}
      <div className="absolute inset-0 z-0">
        <div className="absolute inset-0 bg-[#0a192f]/40 z-10" />
        <img 
            src={radialHubBg}
            alt="Medical Background" 
            className="w-full h-full object-cover opacity-60"
        />
        {/* Digital Grid Overlay */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(0,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(0,255,255,0.03)_1px,transparent_1px)] bg-[size:40px_40px] z-10 pointer-events-none" />
      </div>

      {/* Notification Bell - Fixed Position */}
      {notifications.length > 0 && (
        <div className="absolute top-4 right-4 z-50">
          <motion.button
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-3 bg-amber-500 hover:bg-amber-400 text-white rounded-full shadow-lg shadow-amber-500/30 transition-colors"
          >
            <Bell className="h-6 w-6" />
            <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center animate-pulse">
              {notifications.length}
            </span>
          </motion.button>
          
          <AnimatePresence>
            {showNotifications && (
              <motion.div
                initial={{ opacity: 0, y: -10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.95 }}
                className="absolute top-14 right-0 w-80 bg-white rounded-2xl shadow-2xl overflow-hidden"
              >
                <div className="p-4 bg-gradient-to-r from-amber-500 to-orange-500 text-white">
                  <h3 className="font-bold flex items-center gap-2">
                    <Clock className="h-5 w-5" />
                    Oportunidades de Encaixe
                  </h3>
                  <p className="text-xs text-amber-100 mt-1">
                    Pacientes aguardando por horários
                  </p>
                </div>
                <div className="max-h-80 overflow-y-auto">
                  {notifications.map((notification) => (
                    <div 
                      key={notification.id} 
                      className="p-4 border-b border-slate-100 hover:bg-slate-50 transition-colors"
                    >
                      <div className="flex items-start gap-3">
                        <div className="p-2 rounded-lg bg-cyan-100 text-[#17a2b8]">
                          <Stethoscope className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-slate-800 text-sm truncate">
                            {notification.patientName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {notification.doctorName}
                          </p>
                          <p className="text-xs text-[#17a2b8] font-medium mt-1">
                            {format(new Date(notification.availableDate + 'T12:00:00'), "dd/MM", { locale: ptBR })} às {notification.availableTime}
                          </p>
                          <a 
                            href={formatWhatsAppLink(notification.contactPhone)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-green-600 hover:text-green-700 mt-1"
                          >
                            <Phone className="h-3 w-3" />
                            {notification.contactPhone}
                          </a>
                        </div>
                      </div>
                      <div className="flex gap-2 mt-3">
                        <Button
                          size="sm"
                          onClick={() => confirmMutation.mutate(notification.id)}
                          disabled={confirmMutation.isPending}
                          className="flex-1 h-8 text-xs bg-green-500 hover:bg-green-600 text-white rounded-full"
                        >
                          <Check className="h-3 w-3 mr-1" />
                          Agendado
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => dismissMutation.mutate(notification.id)}
                          disabled={dismissMutation.isPending}
                          className="flex-1 h-8 text-xs rounded-full"
                        >
                          <X className="h-3 w-3 mr-1" />
                          Dispensar
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      <div className="relative z-20 flex flex-col items-center justify-center w-full h-full">
        
        {/* Desktop Hex Grid */}
        <div className="hidden md:flex relative flex-col items-center gap-2 scale-110 md:scale-125">
             
             {user?.role === "doctor" ? (
               <>
                 {/* Doctor View - Single Row with 3 modules */}
                 <div className="flex gap-4">
                    {filteredModules.map((module, index) => (
                      <HexagonButton 
                        key={module.id} 
                        module={module} 
                        active={activeModule} 
                        setActive={setActiveModule} 
                        onClick={handleNavigate} 
                        isDispersing={isDispersing} 
                        disperseIndex={index} 
                      />
                    ))}
                 </div>
               </>
             ) : (
               <>
                 {/* Row 1 */}
                 <div className="flex gap-4 mb-[-2rem]">
                    <HexagonButton module={hexModules[0]} active={activeModule} setActive={setActiveModule} onClick={handleNavigate} isDispersing={isDispersing} disperseIndex={0} />
                    <HexagonButton module={hexModules[1]} active={activeModule} setActive={setActiveModule} onClick={handleNavigate} isDispersing={isDispersing} disperseIndex={1} />
                 </div>

                 {/* Row 2 */}
                 <div className="flex gap-4 mb-[-2rem]">
                    <HexagonButton module={hexModules[2]} active={activeModule} setActive={setActiveModule} onClick={handleNavigate} isDispersing={isDispersing} disperseIndex={2} />
                    <HexagonButton module={hexModules[3]} active={activeModule} setActive={setActiveModule} onClick={handleNavigate} isCenter isDispersing={isDispersing} disperseIndex={3} />
                    <HexagonButton module={hexModules[4]} active={activeModule} setActive={setActiveModule} onClick={handleNavigate} isDispersing={isDispersing} disperseIndex={4} />
                 </div>

                 {/* Row 3 */}
                 <div className="flex gap-4">
                    <HexagonButton module={hexModules[5]} active={activeModule} setActive={setActiveModule} onClick={handleNavigate} isDispersing={isDispersing} disperseIndex={5} />
                    <HexagonButton module={hexModules[6]} active={activeModule} setActive={setActiveModule} onClick={handleNavigate} isDispersing={isDispersing} disperseIndex={6} />
                 </div>
               </>
             )}

        </div>

        {/* Mobile Custom Layout - Fixed Footer Menu with Carousel */}
        <div className="md:hidden absolute inset-0 flex flex-col z-30 pointer-events-none">
             {/* Center Content - Branding */}
             <div className="flex-1 flex flex-col items-center justify-center p-6 text-center pointer-events-auto">
                <motion.div 
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="w-32 h-32 rounded-full bg-cyan-900/20 flex items-center justify-center mb-6 relative"
                >
                    <div className="absolute inset-0 bg-cyan-400/10 blur-xl rounded-full animate-pulse" />
                    <Activity className="w-12 h-12 text-cyan-400" />
                </motion.div>
                <p className="text-cyan-400/60 text-sm uppercase tracking-widest">Sistema de Gestão</p>
             </div>

             {/* Fixed Bottom Menu Carousel */}
             <MobileMenuCarousel modules={filteredModules} onNavigate={handleNavigate} />
        </div>


      </div>

      </div>
  );
}

function MobileMenuCarousel({ modules, onNavigate }: { modules: typeof hexModules, onNavigate: (path: string) => void }) {
    const [page, setPage] = useState(0);
    const itemsPerPage = 3;
    const totalPages = Math.ceil(modules.length / itemsPerPage);

    const nextPage = () => {
        setPage((prev) => (prev + 1) % totalPages);
    };

    const prevPage = () => {
        setPage((prev) => (prev - 1 + totalPages) % totalPages);
    };

    const currentModules = modules.slice(page * itemsPerPage, (page + 1) * itemsPerPage);

    return (
        <div className="pointer-events-auto bg-cyan-950/90 backdrop-blur-xl border-t border-cyan-500/30 pb-6 pt-4 px-2 flex items-center gap-2">
            {totalPages > 1 && (
              <button 
                  onClick={prevPage}
                  className="p-2 text-white active:scale-95 transition-transform"
              >
                  <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            <div className="flex-1 flex justify-center gap-3 px-2 overflow-hidden">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={page}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ duration: 0.2 }}
                        className="flex gap-3"
                    >
                        {currentModules.map((module) => (
                            <MobileMenuButton key={module.id} module={module} onClick={onNavigate} />
                        ))}
                    </motion.div>
                </AnimatePresence>
            </div>

            {totalPages > 1 && (
              <button 
                  onClick={nextPage}
                  className="p-2 text-white active:scale-95 transition-transform"
              >
                  <ChevronRight className="w-6 h-6" />
              </button>
            )}
        </div>
    );
}

function MobileMenuButton({ module, onClick }: any) {
    return (
        <motion.button
            onClick={() => onClick(module.path)}
            className={cn(
                "w-[70px] flex flex-col items-center gap-1 group",
                "active:scale-95 transition-all duration-200"
            )}
            whileTap={{ scale: 0.9 }}
        >
            <div className="flex items-center justify-center transition-all duration-300 py-1">
                <module.icon className="w-5 h-5 text-white group-active:text-cyan-400" />
            </div>
            <span className="text-[9px] font-bold text-white uppercase tracking-wider truncate w-full text-center group-active:text-cyan-400">
                {module.label}
            </span>
        </motion.button>
    )
}

function HexagonButton({ module, active, setActive, onClick, isCenter = false, isDispersing = false, disperseIndex = 0 }: any) {
    const isActive = active === module.id;
    const isDashboard = module.id === 'dashboard';
    const dispersion = disperseDirections[disperseIndex % disperseDirections.length];
    
    return (
        <motion.button
            className={cn(
                "relative w-32 h-36 flex items-center justify-center transition-all duration-300 group",
                "hover:z-50 hover:scale-110",
                isActive ? "z-50 scale-110" : ""
            )}
            onClick={() => onClick(module.path, isDashboard)}
            onMouseEnter={() => setActive(module.id)}
            onMouseLeave={() => setActive(null)}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={isDispersing ? {
                opacity: isDashboard ? 1 : 0,
                scale: isDashboard ? 1.2 : 0.3,
                x: isDashboard ? 0 : dispersion.x,
                y: isDashboard ? 0 : dispersion.y,
                rotate: isDashboard ? 0 : dispersion.rotate,
            } : { 
                opacity: 1, 
                scale: 1,
                x: 0,
                y: 0,
                rotate: 0
            }}
            transition={{ 
                duration: isDispersing ? 0.6 : 0.5,
                ease: isDispersing ? "easeOut" : "easeInOut"
            }}
        >
            {/* The Hexagon Shape Background (Clipped) */}
            <div 
                className={cn(
                    "absolute inset-0 backdrop-blur-md transition-colors duration-300",
                    "bg-cyan-950/40",
                    isActive ? "bg-cyan-800/60" : "group-hover:bg-cyan-900/60"
                )}
                style={{ 
                    clipPath: "polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)"
                }}
            />

            {/* Click Handler Overlay */}
            <div className="absolute inset-0 z-50 cursor-pointer" onClick={(e) => {
                e.stopPropagation();
                onClick(module.path);
            }} />

            {/* SVG Border Overlay (Not Clipped) */}
            <svg 
                className="absolute inset-0 w-full h-full pointer-events-none overflow-visible" 
                viewBox="0 0 100 115" 
                preserveAspectRatio="none"
            >
                {/* Base Border */}
                <path 
                    d="M50 1 L99 26 L99 89 L50 114 L1 89 L1 26 Z" 
                    vectorEffect="non-scaling-stroke" 
                    fill="none" 
                    stroke="currentColor" 
                    strokeWidth="1.5"
                    className={cn(
                        "transition-all duration-300",
                        isActive ? "text-cyan-300" : "text-cyan-500/30 group-hover:text-cyan-400"
                    )}
                />
                
                {/* Animated Futuristic Border on Active/Hover */}
                <AnimatePresence>
                    {(isActive || active === null) && (
                         <motion.path 
                            d="M50 1 L99 26 L99 89 L50 114 L1 89 L1 26 Z" 
                            vectorEffect="non-scaling-stroke" 
                            fill="none" 
                            stroke="#22d3ee" 
                            strokeWidth="2"
                            initial={{ pathLength: 0, opacity: 0 }}
                            animate={{ 
                                pathLength: isActive ? 1 : 0, 
                                opacity: isActive ? 1 : 0,
                                strokeDasharray: isActive ? "none" : "4 4"
                            }}
                            transition={{ duration: 0.4, ease: "easeInOut" }}
                            className={cn(isActive ? "drop-shadow-[0_0_10px_rgba(34,211,238,0.8)]" : "")}
                         />
                    )}
                </AnimatePresence>
            </svg>

            <div className="flex flex-col items-center z-10 p-4 relative">
                <module.icon className={cn(
                    "w-8 h-8 mb-2 transition-all duration-300",
                    isActive || isCenter ? "text-cyan-200 drop-shadow-[0_0_8px_rgba(6,182,212,0.8)]" : "text-cyan-400/70 group-hover:text-cyan-200"
                )} />
                <span className={cn(
                    "text-xs font-heading font-medium tracking-wider uppercase text-center transition-colors",
                    isActive ? "text-white text-shadow-glow" : "text-cyan-300/60 group-hover:text-white"
                )}>
                    {module.label}
                </span>
            </div>
            
            {/* Scanning Line Effect (Inside clipped area) */}
            <div 
                className="absolute inset-0 pointer-events-none"
                style={{ clipPath: "polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)" }}
            >
                <div className="absolute top-0 left-0 w-full h-2 bg-cyan-400/30 blur-md translate-y-[-100%] group-hover:animate-scan" />
            </div>
        </motion.button>
    )
}

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Calendar, 
  Users, 
  Stethoscope, 
  Wallet, 
  BarChart3, 
  Settings,
  ChevronRight 
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocation } from "wouter";

// Module definitions based on the image concept
const modules = [
  {
    id: "agenda",
    label: "Agenda",
    subLabel: "Gestão de Horários",
    icon: Calendar,
    color: "from-teal-400 to-teal-600",
    shadow: "shadow-teal-500/20",
    path: "/dashboard/agenda",
    position: "top", // 12 o'clock
  },
  {
    id: "pacientes",
    label: "Pacientes",
    subLabel: "Prontuário Eletrônico",
    icon: Users,
    color: "from-blue-400 to-blue-600",
    shadow: "shadow-blue-500/20",
    path: "/dashboard/pacientes",
    position: "top-right",
  },
  {
    id: "equipe",
    label: "Equipe",
    subLabel: "Gestão de Profissionais",
    icon: Stethoscope,
    color: "from-amber-400 to-amber-600",
    shadow: "shadow-amber-500/20",
    path: "/dashboard/equipe",
    position: "bottom-right",
  },
  {
    id: "financeiro",
    label: "Financeiro",
    subLabel: "Faturamento e Caixa",
    icon: Wallet,
    color: "from-purple-400 to-purple-600",
    shadow: "shadow-purple-500/20",
    path: "/dashboard/financeiro",
    position: "bottom-left",
  },
  {
    id: "relatorios",
    label: "Relatórios",
    subLabel: "Indicadores de Performance",
    icon: BarChart3,
    color: "from-rose-400 to-rose-600",
    shadow: "shadow-rose-500/20",
    path: "/dashboard/relatorios",
    position: "top-left",
  },
];

export function RadialHub() {
  const [activeModule, setActiveModule] = useState<string | null>(null);
  const [, setLocation] = useLocation();

  const handleNavigate = (path: string) => {
    // In a real app we'd navigate, but for now we might just want to show the effect
    // setLocation(path);
    console.log("Navigating to", path);
  };

  return (
    <div className="relative w-full h-full min-h-[600px] flex items-center justify-center overflow-hidden bg-slate-50/50 p-8">
      {/* Background Ambient Effects */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-teal-100/40 blur-[100px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-blue-100/40 blur-[100px]" />
      </div>

      <div className="relative w-[600px] h-[600px] flex items-center justify-center">
        
        {/* Central Core (Nucleus) */}
        <motion.div 
          className="absolute z-20 flex flex-col items-center justify-center w-40 h-40 bg-white rounded-full shadow-[0_0_40px_-10px_rgba(0,0,0,0.1)] border-4 border-white/50 backdrop-blur-xl"
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        >
          <div className="w-full h-full rounded-full bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center relative overflow-hidden">
             {/* Pulse Effect */}
             <div className="absolute inset-0 bg-primary/5 animate-pulse rounded-full" />
             
             <div className="flex flex-col items-center text-center z-10">
                <span className="font-heading font-bold text-xl text-primary tracking-tight">Vissmed</span>
                <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider mt-1">Nucleus Vital</span>
             </div>
          </div>
        </motion.div>

        {/* Connecting Lines (Decorative) */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none z-10 opacity-30" viewBox="0 0 600 600">
          <circle cx="300" cy="300" r="100" fill="none" stroke="currentColor" strokeWidth="1" className="text-slate-300" strokeDasharray="4 4" />
          <circle cx="300" cy="300" r="220" fill="none" stroke="currentColor" strokeWidth="1" className="text-slate-200" />
        </svg>

        {/* Modules Orbit */}
        {modules.map((module, index) => {
          // Calculate angle for positioning
          const angle = (index * (360 / modules.length)) - 90; // Start from top
          const radius = 180; // Distance from center
          const x = Math.cos((angle * Math.PI) / 180) * radius;
          const y = Math.sin((angle * Math.PI) / 180) * radius;

          return (
            <motion.div
              key={module.id}
              className="absolute z-20"
              style={{ x, y }}
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.1, duration: 0.5, type: "spring" }}
            >
              <motion.button
                className={cn(
                  "group relative w-32 h-32 rounded-2xl flex flex-col items-center justify-center p-4 transition-all duration-300",
                  "bg-white border border-white/40 shadow-xl backdrop-blur-md",
                  "hover:scale-110 hover:z-30",
                  activeModule === module.id && "scale-110 z-30 ring-4 ring-white/50"
                )}
                onClick={() => handleNavigate(module.path)}
                onMouseEnter={() => setActiveModule(module.id)}
                onMouseLeave={() => setActiveModule(null)}
                whileHover={{ y: -5 }}
              >
                {/* Colored Gradient Background on Hover */}
                <div 
                  className={cn(
                    "absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-10 transition-opacity duration-300 bg-gradient-to-br",
                    module.color
                  )} 
                />
                
                {/* Top Colored Bar/Accent */}
                <div className={cn(
                    "absolute top-0 w-12 h-1 rounded-full bg-gradient-to-r mb-2",
                    module.color
                )} />

                <div className={cn(
                    "w-12 h-12 rounded-xl flex items-center justify-center mb-2 text-white bg-gradient-to-br shadow-lg",
                    module.color,
                    module.shadow
                )}>
                  <module.icon className="w-6 h-6" />
                </div>
                
                <span className="font-heading font-semibold text-xs text-slate-700 text-center leading-tight">
                  {module.label}
                </span>

                {/* Tooltip/Detail Popover (Visible on Hover) */}
                <AnimatePresence>
                  {activeModule === module.id && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.9 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 5, scale: 0.9 }}
                      className="absolute top-full mt-4 w-48 p-3 bg-white/90 backdrop-blur-md rounded-xl shadow-2xl border border-white/50 text-center pointer-events-none z-50"
                    >
                      <h4 className="font-bold text-slate-800 text-sm">{module.label}</h4>
                      <p className="text-xs text-slate-500 mt-1">{module.subLabel}</p>
                      <div className={cn("mt-2 h-0.5 w-full bg-gradient-to-r opacity-50", module.color)} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.button>
            </motion.div>
          );
        })}
      </div>
      
      {/* Bottom info text */}
      <div className="absolute bottom-8 text-center">
         <p className="text-sm text-muted-foreground/60 font-medium tracking-widest uppercase">Selecione um módulo para iniciar</p>
      </div>
    </div>
  );
}

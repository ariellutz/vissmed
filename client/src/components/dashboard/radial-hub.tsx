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
  Building2
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocation } from "wouter";

// Enhanced module definitions with mirror/glass effects in mind
const modules = [
  {
    id: "agenda",
    label: "Agenda",
    subLabel: "Gestão de Horários",
    icon: Calendar,
    color: "from-teal-500/80 to-teal-600/80",
    glow: "shadow-[0_0_50px_-10px_rgba(20,184,166,0.5)]",
    border: "border-teal-200/50",
    path: "/dashboard/agenda",
  },
  {
    id: "pacientes",
    label: "Pacientes",
    subLabel: "Prontuário",
    icon: Users,
    color: "from-blue-500/80 to-blue-600/80",
    glow: "shadow-[0_0_50px_-10px_rgba(59,130,246,0.5)]",
    border: "border-blue-200/50",
    path: "/dashboard/pacientes",
  },
  {
    id: "equipe",
    label: "Equipe",
    subLabel: "Profissionais",
    icon: Stethoscope,
    color: "from-amber-500/80 to-amber-600/80",
    glow: "shadow-[0_0_50px_-10px_rgba(245,158,11,0.5)]",
    border: "border-amber-200/50",
    path: "/dashboard/equipe",
  },
  {
    id: "financeiro",
    label: "Financeiro",
    subLabel: "Faturamento",
    icon: Wallet,
    color: "from-purple-500/80 to-purple-600/80",
    glow: "shadow-[0_0_50px_-10px_rgba(168,85,247,0.5)]",
    border: "border-purple-200/50",
    path: "/dashboard/financeiro",
  },
  {
    id: "relatorios",
    label: "Relatórios",
    subLabel: "Analytics",
    icon: BarChart3,
    color: "from-rose-500/80 to-rose-600/80",
    glow: "shadow-[0_0_50px_-10px_rgba(244,63,94,0.5)]",
    border: "border-rose-200/50",
    path: "/dashboard/relatorios",
  },
  {
    id: "configuracoes",
    label: "Admin",
    subLabel: "Configurações",
    icon: Settings,
    color: "from-slate-500/80 to-slate-600/80",
    glow: "shadow-[0_0_50px_-10px_rgba(100,116,139,0.5)]",
    border: "border-slate-200/50",
    path: "/dashboard/settings",
  }
];

export function RadialHub() {
  const [activeModule, setActiveModule] = useState<string | null>(null);
  const [, setLocation] = useLocation();

  const handleNavigate = (path: string) => {
    // In a real app we'd navigate
    console.log("Navigating to", path);
  };

  return (
    <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
      {/* Dynamic Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
         {/* Glass Reflection Plane */}
         <div className="absolute bottom-0 w-full h-[40%] bg-gradient-to-t from-white/40 to-transparent backdrop-blur-[2px] z-0" />
      </div>

      <div className="relative w-[800px] h-[800px] flex items-center justify-center perspective-[1000px]">
        
        {/* Central Core - The "Vital Nucleus" - Floating Glass Sphere */}
        <motion.div 
          className="absolute z-30 w-56 h-56 rounded-full flex items-center justify-center"
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 1, ease: "easeOut" }}
        >
          {/* Glass Sphere Effect */}
          <div className="absolute inset-0 rounded-full bg-gradient-to-br from-white/80 to-white/10 backdrop-blur-xl border border-white/60 shadow-[0_0_60px_-15px_rgba(0,0,0,0.1),inset_0_0_40px_rgba(255,255,255,0.8)] z-10" />
          
          {/* Inner Glow Core */}
          <div className="absolute w-32 h-32 bg-primary/20 blur-2xl rounded-full animate-pulse z-0" />
          
          <div className="relative z-20 text-center flex flex-col items-center">
             <div className="w-16 h-1 bg-gradient-to-r from-transparent via-primary/50 to-transparent mb-4" />
             <h2 className="font-heading font-bold text-2xl text-primary tracking-tight drop-shadow-sm">Vissmed</h2>
             <span className="text-[10px] text-muted-foreground uppercase tracking-[0.2em] font-medium mt-1">System Core</span>
             <div className="w-16 h-1 bg-gradient-to-r from-transparent via-primary/50 to-transparent mt-4" />
          </div>
        </motion.div>

        {/* Orbital Rings - Mirrored/Metallic feel */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none z-10 opacity-40" viewBox="0 0 800 800">
           <circle cx="400" cy="400" r="160" fill="none" stroke="url(#metallicGradient)" strokeWidth="1" className="opacity-50" />
           <circle cx="400" cy="400" r="280" fill="none" stroke="url(#metallicGradient)" strokeWidth="1" strokeDasharray="10 10" className="animate-[spin_60s_linear_infinite]" />
           <defs>
              <linearGradient id="metallicGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                 <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.2" />
                 <stop offset="50%" stopColor="#94a3b8" stopOpacity="0.8" />
                 <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.2" />
              </linearGradient>
           </defs>
        </svg>

        {/* Modules in Orbit */}
        {modules.map((module, index) => {
          // Calculate angle (evenly distributed)
          const angle = (index * (360 / modules.length)) - 90;
          const radius = 280; // Distance
          const x = Math.cos((angle * Math.PI) / 180) * radius;
          const y = Math.sin((angle * Math.PI) / 180) * radius;

          return (
            <motion.div
              key={module.id}
              className="absolute z-40"
              style={{ x, y }}
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.1 + 0.5, duration: 0.6, type: "spring", stiffness: 100 }}
            >
              <motion.button
                className={cn(
                  "group relative w-36 h-36 rounded-[2rem] flex flex-col items-center justify-center p-4 transition-all duration-500",
                  "bg-white/40 backdrop-blur-md border border-white/60 shadow-lg",
                  "hover:scale-110 hover:bg-white/60 hover:shadow-2xl hover:-translate-y-2",
                  activeModule === module.id && "scale-110 bg-white/80 ring-2 ring-white"
                )}
                onClick={() => handleNavigate(module.path)}
                onMouseEnter={() => setActiveModule(module.id)}
                onMouseLeave={() => setActiveModule(null)}
              >
                {/* Glass Reflection Highlight on Top */}
                <div className="absolute top-0 inset-x-4 h-1/2 bg-gradient-to-b from-white/80 to-transparent opacity-50 rounded-t-[1.5rem]" />

                {/* Content */}
                <div className={cn(
                    "w-14 h-14 rounded-2xl flex items-center justify-center mb-3 text-white bg-gradient-to-br shadow-inner transition-transform duration-500 group-hover:rotate-3",
                    module.color,
                    module.glow
                )}>
                  <module.icon className="w-7 h-7 drop-shadow-md" />
                </div>
                
                <span className="font-heading font-semibold text-sm text-slate-700 text-center leading-tight drop-shadow-sm">
                  {module.label}
                </span>

                {/* Mirror Reflection Effect Below the card */}
                <div 
                   className={cn(
                     "absolute -bottom-12 left-0 right-0 h-10 bg-gradient-to-b from-inherit to-transparent opacity-30 transform scale-y-[-1] blur-sm rounded-[2rem] pointer-events-none transition-all duration-300",
                     activeModule === module.id ? "opacity-60 translate-y-2" : "opacity-0"
                   )}
                >
                   {/* This div mimics the reflection of the card */}
                   <div className={cn("w-full h-full bg-gradient-to-br opacity-50", module.color)} />
                </div>
              </motion.button>

              {/* Detail Popover */}
              <AnimatePresence>
                  {activeModule === module.id && (
                    <motion.div
                      initial={{ opacity: 0, y: 20, filter: "blur(10px)" }}
                      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                      exit={{ opacity: 0, y: 10, filter: "blur(5px)" }}
                      className="absolute top-full mt-6 left-1/2 -translate-x-1/2 w-56 p-4 bg-white/80 backdrop-blur-xl rounded-2xl shadow-[0_20px_40px_-10px_rgba(0,0,0,0.1)] border border-white/60 text-center pointer-events-none z-50"
                    >
                      <h4 className="font-bold text-slate-800 text-base">{module.label}</h4>
                      <p className="text-xs text-slate-500 mt-1 font-medium">{module.subLabel}</p>
                    </motion.div>
                  )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

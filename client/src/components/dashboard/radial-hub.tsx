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
  ClipboardList
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocation } from "wouter";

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
    id: "equipe",
    label: "Equipe",
    icon: Stethoscope,
    path: "/dashboard/equipe",
    row: 2,
    col: 3,
    color: "cyan"
  },
  {
    id: "exames",
    label: "Exames",
    icon: Microscope,
    path: "/dashboard/exames",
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
    id: "estoque",
    label: "Estoque",
    icon: Pill,
    path: "/dashboard/estoque",
    row: 3,
    col: 3,
    color: "cyan"
  }
];

export function RadialHub() {
  const [activeModule, setActiveModule] = useState<string | null>(null);
  const [, setLocation] = useLocation();

  const handleNavigate = (path: string) => {
    console.log("Navigating to", path);
  };

  return (
    <div className="relative w-full h-full flex items-center justify-center overflow-hidden bg-[#0a192f]">
      {/* Background Image Layer - Medical Tech Theme */}
      <div className="absolute inset-0 z-0">
        <div className="absolute inset-0 bg-[#0a192f]/90 z-10" />
        <img 
            src="https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?q=80&w=2070&auto=format&fit=crop" 
            alt="Medical Background" 
            className="w-full h-full object-cover opacity-30 mix-blend-overlay"
        />
        {/* Digital Grid Overlay */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(0,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(0,255,255,0.03)_1px,transparent_1px)] bg-[size:40px_40px] z-10 pointer-events-none" />
      </div>

      <div className="relative z-20 flex flex-col items-center">
        
        {/* Hexagonal Grid Container */}
        <div className="relative flex flex-col items-center gap-2 scale-110 md:scale-125">
             
             {/* Row 1 */}
             <div className="flex gap-4 mb-[-2rem]">
                <HexagonButton module={hexModules[0]} active={activeModule} setActive={setActiveModule} onClick={handleNavigate} />
             </div>

             {/* Row 2 */}
             <div className="flex gap-4 mb-[-2rem]">
                <HexagonButton module={hexModules[1]} active={activeModule} setActive={setActiveModule} onClick={handleNavigate} />
                <HexagonButton module={hexModules[2]} active={activeModule} setActive={setActiveModule} onClick={handleNavigate} isCenter />
                <HexagonButton module={hexModules[3]} active={activeModule} setActive={setActiveModule} onClick={handleNavigate} />
             </div>

             {/* Row 3 */}
             <div className="flex gap-4">
                <HexagonButton module={hexModules[4]} active={activeModule} setActive={setActiveModule} onClick={handleNavigate} />
                <HexagonButton module={hexModules[5]} active={activeModule} setActive={setActiveModule} onClick={handleNavigate} />
                <HexagonButton module={hexModules[6]} active={activeModule} setActive={setActiveModule} onClick={handleNavigate} />
             </div>

        </div>

        {/* Floating Connection Lines */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none z-0 opacity-40" style={{ transform: 'scale(1.5)' }}>
             <path d="M400,200 L500,300" stroke="#00d9f9" strokeWidth="1" fill="none" className="animate-pulse" />
             <path d="M500,300 L600,200" stroke="#00d9f9" strokeWidth="1" fill="none" className="animate-pulse delay-75" />
             <circle cx="500" cy="300" r="150" stroke="#00d9f9" strokeWidth="0.5" fill="none" strokeDasharray="5,5" className="animate-[spin_20s_linear_infinite]" />
        </svg>

      </div>

      {/* Side Decorative Elements based on image */}
      <div className="absolute right-10 top-1/2 -translate-y-1/2 flex flex-col gap-6 z-20">
         {[1,2,3,4].map((i) => (
             <div key={i} className="w-16 h-16 border border-cyan-500/30 backdrop-blur-sm bg-cyan-900/10 hexagon-shape flex items-center justify-center">
                 <div className="w-2 h-2 bg-cyan-400 rounded-full animate-pulse" style={{ animationDelay: `${i * 0.2}s`}} />
             </div>
         ))}
      </div>

    </div>
  );
}

function HexagonButton({ module, active, setActive, onClick, isCenter = false }: any) {
    const isActive = active === module.id;
    
    return (
        <motion.button
            className={cn(
                "relative w-32 h-36 flex items-center justify-center transition-all duration-300 group",
                "hover:z-50 hover:scale-110",
                isActive ? "z-50 scale-110" : ""
            )}
            onClick={() => onClick(module.path)}
            onMouseEnter={() => setActive(module.id)}
            onMouseLeave={() => setActive(null)}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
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

            {/* Cosmic Dust / Particle Effect */}
            {isActive && (
                <div className="absolute inset-[-40%] pointer-events-none z-0">
                   {/* Nebular Glow */}
                   <motion.div 
                       initial={{ opacity: 0 }}
                       animate={{ opacity: 0.6 }}
                       className="absolute inset-0 bg-cyan-400/20 blur-2xl rounded-full"
                   />
                   
                   {/* Floating Particles */}
                   {[...Array(20)].map((_, i) => (
                       <motion.div
                           key={i}
                           className="absolute bg-cyan-200 rounded-full shadow-[0_0_5px_cyan]"
                           initial={{ 
                               opacity: 0, 
                               x: "50%", 
                               y: "50%", 
                               scale: 0 
                           }}
                           animate={{ 
                               opacity: [0, 0.8, 0], 
                               scale: [0, Math.random() * 2 + 0.5, 0],
                               x: `${50 + (Math.random() * 100 - 50)}%`,
                               y: `${50 + (Math.random() * 100 - 50)}%`,
                           }}
                           transition={{ 
                               duration: Math.random() * 2 + 1.5, 
                               repeat: Infinity, 
                               ease: "easeInOut",
                               delay: Math.random() * 2
                           }}
                           style={{
                               width: Math.random() * 3 + 1 + "px",
                               height: Math.random() * 3 + 1 + "px",
                               left: 0, top: 0, right: 0, bottom: 0, margin: "auto"
                           }}
                       />
                   ))}
                </div>
            )}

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

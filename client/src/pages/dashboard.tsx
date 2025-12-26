import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useState, useEffect } from "react";
import AdminLayout from "@/components/layout/admin-layout";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Users, 
  UserCheck, 
  UserX, 
  Cpu, 
  Stethoscope,
  Calendar,
  ClipboardList,
  RefreshCw,
  Activity
} from "lucide-react";
import dashboardBg from "@assets/45337653_9129518_1766765767034.jpg";

interface DashboardStats {
  appointments: {
    total: number;
    completed: number;
    cancelled: number;
    noShow: number;
    completionRate: number;
    cancellationRate: number;
    noShowRate: number;
  };
  patients: {
    total: number;
    active: number;
    inactive: number;
    activeRate: number;
  };
  breaks: {
    total: number;
    activeBreaks: number;
  };
  aiUsage: {
    credits: number;
    maxCredits: number;
    usageRate: number;
    totalRecordings: number;
  };
  scheduleOccupancy: {
    totalSlots: number;
    scheduled: number;
    occupancyRate: number;
  };
  topSpecialties: Array<{ specialty: string; count: number }>;
  appointmentsByType: {
    consultation: number;
    followUp: number;
    exam: number;
  };
}

interface DottedCircleProgressProps {
  value: number;
  label: string;
  color: string;
  size?: number;
  delay?: number;
  animate?: boolean;
}

function DottedCircleProgress({ 
  value, 
  label, 
  color,
  size = 140, 
  delay = 0,
  animate = true
}: DottedCircleProgressProps) {
  const numDots = 40;
  const radius = (size - 20) / 2;
  const center = size / 2;
  const filledDots = Math.round((value / 100) * numDots);
  
  const dots = Array.from({ length: numDots }, (_, i) => {
    const angle = (i / numDots) * 2 * Math.PI - Math.PI / 2;
    const x = center + radius * Math.cos(angle);
    const y = center + radius * Math.sin(angle);
    const isFilled = i < filledDots;
    
    return { x, y, isFilled, index: i };
  });

  return (
    <div className="flex flex-col items-center gap-3" data-testid={`progress-${label.toLowerCase().replace(/\s/g, '-')}`}>
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size}>
          {dots.map((dot, i) => (
            <motion.circle
              key={i}
              cx={dot.x}
              cy={dot.y}
              r={4}
              fill={animate && dot.isFilled ? color : "rgba(255,255,255,0.15)"}
              initial={{ opacity: 0, scale: 0 }}
              animate={animate ? { 
                opacity: 1, 
                scale: 1,
                fill: dot.isFilled ? color : "rgba(255,255,255,0.15)"
              } : { opacity: 1, scale: 1 }}
              transition={{ 
                duration: 0.5, 
                delay: animate && dot.isFilled ? delay + dot.index * 0.08 : 0,
                ease: "easeOut" 
              }}
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-3xl font-bold text-white">
            <AnimatedNumber value={value} duration={3} delay={animate ? delay + 2 : 0} animate={animate} />
          </span>
        </div>
      </div>
      <span className="text-sm text-slate-300 font-medium text-center uppercase tracking-wide">{label}</span>
    </div>
  );
}


function DNAHelix() {
  const numPairs = 12;
  const height = 200;
  const width = 280;
  
  return (
    <div className="relative w-full h-[200px] overflow-hidden">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="mx-auto">
        <defs>
          <linearGradient id="dna-gradient-1" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ec4899" />
            <stop offset="100%" stopColor="#8b5cf6" />
          </linearGradient>
          <linearGradient id="dna-gradient-2" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#06b6d4" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
          <filter id="glow">
            <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
            <feMerge>
              <feMergeNode in="coloredBlur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>
        
        {Array.from({ length: numPairs }, (_, i) => {
          const y = (i / (numPairs - 1)) * (height - 40) + 20;
          const phase = i * 0.5;
          
          return (
            <g key={i}>
              <motion.circle
                cx={width / 2 - 60}
                cy={y}
                r={6}
                fill="url(#dna-gradient-1)"
                filter="url(#glow)"
                initial={{ x: 0 }}
                animate={{ 
                  x: [0, 40, 0, -40, 0],
                }}
                transition={{
                  duration: 3,
                  repeat: Infinity,
                  delay: phase * 0.2,
                  ease: "easeInOut"
                }}
              />
              
              <motion.circle
                cx={width / 2 + 60}
                cy={y}
                r={6}
                fill="url(#dna-gradient-2)"
                filter="url(#glow)"
                initial={{ x: 0 }}
                animate={{ 
                  x: [0, -40, 0, 40, 0],
                }}
                transition={{
                  duration: 3,
                  repeat: Infinity,
                  delay: phase * 0.2,
                  ease: "easeInOut"
                }}
              />
              
              <motion.line
                x1={width / 2 - 54}
                y1={y}
                x2={width / 2 + 54}
                y2={y}
                stroke="rgba(255,255,255,0.3)"
                strokeWidth={2}
                strokeDasharray="4 4"
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ 
                  pathLength: 1, 
                  opacity: [0.2, 0.5, 0.2],
                  x1: [width / 2 - 54, width / 2 - 14, width / 2 - 54, width / 2 - 94, width / 2 - 54],
                  x2: [width / 2 + 54, width / 2 + 94, width / 2 + 54, width / 2 + 14, width / 2 + 54],
                }}
                transition={{
                  duration: 3,
                  repeat: Infinity,
                  delay: phase * 0.2,
                  ease: "easeInOut"
                }}
              />
            </g>
          );
        })}
        
        <motion.path
          d={`M ${width/2 - 60} 20 Q ${width/2 - 20} ${height/2} ${width/2 - 60} ${height - 20}`}
          stroke="url(#dna-gradient-1)"
          strokeWidth={3}
          fill="none"
          filter="url(#glow)"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ 
            pathLength: 1, 
            opacity: 0.6,
            d: [
              `M ${width/2 - 60} 20 Q ${width/2 - 20} ${height/2} ${width/2 - 60} ${height - 20}`,
              `M ${width/2 - 20} 20 Q ${width/2 + 20} ${height/2} ${width/2 - 20} ${height - 20}`,
              `M ${width/2 + 20} 20 Q ${width/2 - 20} ${height/2} ${width/2 + 20} ${height - 20}`,
              `M ${width/2 - 20} 20 Q ${width/2 + 20} ${height/2} ${width/2 - 20} ${height - 20}`,
              `M ${width/2 - 60} 20 Q ${width/2 - 20} ${height/2} ${width/2 - 60} ${height - 20}`,
            ]
          }}
          transition={{
            pathLength: { duration: 1, delay: 0.5 },
            opacity: { duration: 0.5, delay: 0.5 },
            d: { duration: 3, repeat: Infinity, ease: "easeInOut" }
          }}
        />
        
        <motion.path
          d={`M ${width/2 + 60} 20 Q ${width/2 + 20} ${height/2} ${width/2 + 60} ${height - 20}`}
          stroke="url(#dna-gradient-2)"
          strokeWidth={3}
          fill="none"
          filter="url(#glow)"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ 
            pathLength: 1, 
            opacity: 0.6,
            d: [
              `M ${width/2 + 60} 20 Q ${width/2 + 20} ${height/2} ${width/2 + 60} ${height - 20}`,
              `M ${width/2 + 20} 20 Q ${width/2 - 20} ${height/2} ${width/2 + 20} ${height - 20}`,
              `M ${width/2 - 20} 20 Q ${width/2 + 20} ${height/2} ${width/2 - 20} ${height - 20}`,
              `M ${width/2 + 20} 20 Q ${width/2 - 20} ${height/2} ${width/2 + 20} ${height - 20}`,
              `M ${width/2 + 60} 20 Q ${width/2 + 20} ${height/2} ${width/2 + 60} ${height - 20}`,
            ]
          }}
          transition={{
            pathLength: { duration: 1, delay: 0.5 },
            opacity: { duration: 0.5, delay: 0.5 },
            d: { duration: 3, repeat: Infinity, ease: "easeInOut" }
          }}
        />
      </svg>
    </div>
  );
}

interface PieChartProps {
  data: Array<{ name: string; value: number }>;
  colors: string[];
  animate?: boolean;
}

function SpectralDonutChart({ data, colors, animate = true }: PieChartProps) {
  const size = 200;
  const strokeWidth = 28;
  const radius = (size - strokeWidth) / 2 - 10;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  
  const total = data.reduce((sum, item) => sum + item.value, 0);
  
  let cumulativePercentage = 0;
  const segments = data.map((item, index) => {
    const percentage = total > 0 ? (item.value / total) * 100 : 0;
    const startPercentage = cumulativePercentage;
    cumulativePercentage += percentage;
    
    return {
      ...item,
      percentage,
      startPercentage,
      color: colors[index % colors.length],
      dashOffset: circumference - (percentage / 100) * circumference,
      rotation: (startPercentage / 100) * 360 - 90,
    };
  });

  const numParticles = 8;
  const particles = Array.from({ length: numParticles }, (_, i) => ({
    angle: (i / numParticles) * 360,
    delay: i * 0.3,
    color: colors[i % colors.length],
  }));

  return (
    <div className="flex items-center gap-4">
      <div className="relative" style={{ width: size, height: size }}>
        <motion.div
          className="absolute inset-0"
          animate={{ rotate: 360 }}
          transition={{ duration: 60, repeat: Infinity, ease: "linear" }}
        >
          <svg width={size} height={size}>
            <defs>
              <filter id="spectral-glow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="4" result="blur"/>
                <feComposite in="SourceGraphic" in2="blur" operator="over"/>
              </filter>
              <filter id="core-pulse">
                <feGaussianBlur stdDeviation="8" result="blur"/>
                <feMerge>
                  <feMergeNode in="blur"/>
                  <feMergeNode in="blur"/>
                  <feMergeNode in="SourceGraphic"/>
                </feMerge>
              </filter>
              {colors.map((color, i) => (
                <linearGradient key={i} id={`spectral-${i}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={color} stopOpacity={1}/>
                  <stop offset="50%" stopColor={color} stopOpacity={0.8}/>
                  <stop offset="100%" stopColor={`${color}88`} stopOpacity={0.6}/>
                </linearGradient>
              ))}
              <radialGradient id="core-gradient" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.3}/>
                <stop offset="50%" stopColor="#8b5cf6" stopOpacity={0.1}/>
                <stop offset="100%" stopColor="transparent" stopOpacity={0}/>
              </radialGradient>
            </defs>
            
            {particles.map((particle, i) => {
              const orbitRadius = radius + 20;
              return (
                <motion.circle
                  key={i}
                  cx={center + orbitRadius * Math.cos((particle.angle * Math.PI) / 180)}
                  cy={center + orbitRadius * Math.sin((particle.angle * Math.PI) / 180)}
                  r={2}
                  fill={particle.color}
                  filter="url(#spectral-glow)"
                  initial={{ opacity: 0 }}
                  animate={{ 
                    opacity: [0.2, 0.8, 0.2],
                    scale: [1, 1.5, 1],
                  }}
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    delay: particle.delay,
                    ease: "easeInOut"
                  }}
                />
              );
            })}
          </svg>
        </motion.div>

        <svg width={size} height={size} className="absolute inset-0">
          <circle
            cx={center}
            cy={center}
            r={radius - 15}
            fill="url(#core-gradient)"
          />
          
          <motion.circle
            cx={center}
            cy={center}
            r={radius - 25}
            fill="none"
            stroke="rgba(6, 182, 212, 0.15)"
            strokeWidth={2}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ 
              scale: [0.9, 1.1, 0.9],
              opacity: [0.3, 0.6, 0.3]
            }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: `${center}px ${center}px` }}
          />

          <circle
            cx={center}
            cy={center}
            r={radius}
            stroke="rgba(255,255,255,0.08)"
            strokeWidth={strokeWidth}
            fill="none"
          />
          
          {segments.map((segment, index) => (
            <motion.circle
              key={segment.name}
              cx={center}
              cy={center}
              r={radius}
              stroke={`url(#spectral-${index})`}
              strokeWidth={strokeWidth}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={circumference}
              filter="url(#spectral-glow)"
              style={{
                transformOrigin: `${center}px ${center}px`,
                transform: `rotate(${segment.rotation}deg)`,
              }}
              initial={{ strokeDashoffset: circumference }}
              animate={animate ? { strokeDashoffset: segment.dashOffset } : { strokeDashoffset: circumference }}
              transition={{ 
                duration: 3, 
                delay: animate ? 0.5 + index * 0.4 : 0,
                ease: [0.25, 0.1, 0.25, 1]
              }}
            />
          ))}

          <motion.circle
            cx={center}
            cy={center}
            r={radius + strokeWidth / 2 + 5}
            stroke="rgba(139, 92, 246, 0.1)"
            strokeWidth={1}
            fill="none"
            strokeDasharray="4 8"
            initial={{ rotate: 0 }}
            animate={{ rotate: 360 }}
            transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
            style={{ transformOrigin: `${center}px ${center}px` }}
          />
        </svg>
        
        <motion.div 
          className="absolute inset-0 flex flex-col items-center justify-center"
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 1, type: "spring", bounce: 0.4 }}
        >
          <motion.span 
            className="text-3xl font-bold bg-gradient-to-r from-cyan-400 via-purple-400 to-pink-400 bg-clip-text text-transparent"
            animate={{ 
              backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"]
            }}
            transition={{ duration: 5, repeat: Infinity, ease: "linear" }}
            style={{ backgroundSize: "200% 200%" }}
          >
            <AnimatedNumber value={total} duration={3} delay={animate ? 1 : 0} animate={animate} />
          </motion.span>
          <span className="text-[10px] text-slate-500 uppercase tracking-widest">atendimentos</span>
        </motion.div>
      </div>
      
      <div className="flex-1 space-y-3">
        {segments.map((segment, index) => (
          <motion.div
            key={segment.name}
            className="group relative"
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.8 + index * 0.12 }}
            whileHover={{ x: 5 }}
          >
            <div className="flex items-center gap-3 p-2 rounded-lg transition-all hover:bg-white/5">
              <motion.div 
                className="w-4 h-4 rounded-full relative"
                style={{ backgroundColor: segment.color }}
                whileHover={{ scale: 1.3 }}
              >
                <motion.div
                  className="absolute inset-0 rounded-full"
                  style={{ backgroundColor: segment.color }}
                  animate={{ 
                    boxShadow: [
                      `0 0 0px ${segment.color}`,
                      `0 0 15px ${segment.color}`,
                      `0 0 0px ${segment.color}`
                    ]
                  }}
                  transition={{ duration: 2, repeat: Infinity, delay: index * 0.3 }}
                />
              </motion.div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-white font-medium">{segment.name}</span>
                  <span className="text-sm font-bold text-white">{segment.value}</span>
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <div className="flex-1 h-1 bg-white/10 rounded-full overflow-hidden">
                    <motion.div
                      className="h-full rounded-full"
                      style={{ backgroundColor: segment.color }}
                      initial={{ width: 0 }}
                      animate={animate ? { width: `${segment.percentage}%` } : { width: 0 }}
                      transition={{ duration: 2.5, delay: animate ? 1.5 + index * 0.3 : 0, ease: "easeOut" }}
                    />
                  </div>
                  <span className="text-xs text-slate-400 w-10 text-right">{segment.percentage.toFixed(0)}%</span>
                </div>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

interface StatCardProps {
  title: string;
  value: number;
  icon: React.ReactNode;
  subtitle?: string;
  delay?: number;
  animate?: boolean;
}

function StatCard({ title, value, icon, subtitle, delay = 0, animate = true }: StatCardProps) {
  return (
    <motion.div
      className="relative overflow-hidden rounded-2xl p-5 backdrop-blur-xl bg-white/5 border border-white/10 shadow-xl"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: animate ? delay : 0 }}
      data-testid={`card-${title.toLowerCase().replace(/\s/g, '-')}`}
    >
      <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent pointer-events-none" />
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-3">
          <span className="text-cyan-200 text-sm font-medium">{title}</span>
          <div className="p-2 rounded-full bg-cyan-500/20 text-cyan-400">
            {icon}
          </div>
        </div>
        <div className="text-3xl font-bold text-white mb-1">
          <AnimatedNumber value={value} duration={2.5} delay={animate ? delay + 0.5 : 0} animate={animate} />
        </div>
        {subtitle && <div className="text-xs text-slate-400">{subtitle}</div>}
      </div>
    </motion.div>
  );
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("pt-BR").format(value);
}

function AnimatedNumber({ value, duration = 2, delay = 0, animate = true, decimals = 0 }: { 
  value: number; 
  duration?: number; 
  delay?: number; 
  animate?: boolean;
  decimals?: number;
}) {
  const [displayValue, setDisplayValue] = useState(0);
  const [hasStarted, setHasStarted] = useState(false);

  useEffect(() => {
    if (!animate) {
      setDisplayValue(0);
      setHasStarted(false);
      return;
    }

    const timer = setTimeout(() => {
      setHasStarted(true);
    }, delay * 1000);

    return () => clearTimeout(timer);
  }, [animate, delay]);

  useEffect(() => {
    if (!hasStarted || !animate) return;

    const startTime = Date.now();
    const startValue = 0;
    const endValue = value;

    const updateValue = () => {
      const elapsed = (Date.now() - startTime) / 1000;
      const progress = Math.min(elapsed / duration, 1);
      const easeOut = 1 - Math.pow(1 - progress, 3);
      const current = startValue + (endValue - startValue) * easeOut;
      
      setDisplayValue(current);

      if (progress < 1) {
        requestAnimationFrame(updateValue);
      } else {
        setDisplayValue(endValue);
      }
    };

    requestAnimationFrame(updateValue);
  }, [hasStarted, value, duration, animate]);

  const formatted = decimals > 0 
    ? displayValue.toFixed(decimals) 
    : new Intl.NumberFormat("pt-BR").format(Math.round(displayValue));

  return <>{formatted}</>;
}

function DashboardLoader({ onComplete }: { onComplete: () => void }) {
  const [progress, setProgress] = useState(0);
  
  useEffect(() => {
    const interval = setInterval(() => {
      setProgress(p => {
        if (p >= 100) {
          clearInterval(interval);
          setTimeout(onComplete, 500);
          return 100;
        }
        return p + 2;
      });
    }, 30);
    return () => clearInterval(interval);
  }, [onComplete]);

  const numParticles = 30;
  const particles = Array.from({ length: numParticles }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: Math.random() * 100,
    size: Math.random() * 4 + 2,
    duration: Math.random() * 3 + 2,
    delay: Math.random() * 2,
  }));

  return (
    <motion.div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden"
      style={{ background: "linear-gradient(135deg, #0a192f 0%, #0d2847 50%, #0a192f 100%)" }}
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.1 }}
      transition={{ duration: 0.8, ease: "easeInOut" }}
    >
      {particles.map((p) => (
        <motion.div
          key={p.id}
          className="absolute rounded-full bg-cyan-400"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: p.size,
            height: p.size,
            boxShadow: `0 0 ${p.size * 3}px rgba(6, 182, 212, 0.6)`,
          }}
          animate={{
            y: [0, -30, 0],
            opacity: [0.2, 0.8, 0.2],
            scale: [1, 1.5, 1],
          }}
          transition={{
            duration: p.duration,
            repeat: Infinity,
            delay: p.delay,
            ease: "easeInOut",
          }}
        />
      ))}

      <div className="relative flex flex-col items-center">
        <div className="relative w-48 h-48 mb-8">
          <svg className="w-full h-full" viewBox="0 0 200 200">
            <defs>
              <linearGradient id="loader-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ec4899" />
                <stop offset="50%" stopColor="#8b5cf6" />
                <stop offset="100%" stopColor="#06b6d4" />
              </linearGradient>
              <filter id="loader-glow">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <circle
              cx="100"
              cy="100"
              r="85"
              fill="none"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="8"
            />

            <motion.circle
              cx="100"
              cy="100"
              r="85"
              fill="none"
              stroke="url(#loader-gradient)"
              strokeWidth="8"
              strokeLinecap="round"
              filter="url(#loader-glow)"
              strokeDasharray={534}
              strokeDashoffset={534 - (534 * progress) / 100}
              style={{ transformOrigin: "center", transform: "rotate(-90deg)" }}
            />

            <motion.circle
              cx="100"
              cy="100"
              r="70"
              fill="none"
              stroke="rgba(6, 182, 212, 0.2)"
              strokeWidth="2"
              strokeDasharray="8 4"
              animate={{ rotate: 360 }}
              transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
              style={{ transformOrigin: "center" }}
            />

            <motion.circle
              cx="100"
              cy="100"
              r="95"
              fill="none"
              stroke="rgba(139, 92, 246, 0.15)"
              strokeWidth="1"
              strokeDasharray="4 8"
              animate={{ rotate: -360 }}
              transition={{ duration: 15, repeat: Infinity, ease: "linear" }}
              style={{ transformOrigin: "center" }}
            />

            {[0, 60, 120, 180, 240, 300].map((angle, i) => (
              <motion.circle
                key={i}
                cx={100 + 85 * Math.cos((angle * Math.PI) / 180)}
                cy={100 + 85 * Math.sin((angle * Math.PI) / 180)}
                r="4"
                fill="#06b6d4"
                filter="url(#loader-glow)"
                animate={{
                  scale: [1, 1.5, 1],
                  opacity: [0.5, 1, 0.5],
                }}
                transition={{
                  duration: 1.5,
                  repeat: Infinity,
                  delay: i * 0.2,
                }}
              />
            ))}
          </svg>

          <motion.div
            className="absolute inset-0 flex flex-col items-center justify-center"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.5, type: "spring" }}
          >
            <motion.span
              className="text-4xl font-bold bg-gradient-to-r from-pink-400 via-purple-400 to-cyan-400 bg-clip-text text-transparent"
              animate={{ backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"] }}
              transition={{ duration: 3, repeat: Infinity }}
              style={{ backgroundSize: "200% 200%" }}
            >
              {progress}%
            </motion.span>
          </motion.div>
        </div>

        <motion.div
          className="text-center"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <h2 className="text-2xl font-bold text-white mb-2">
            Carregando Dashboard
          </h2>
          <p className="text-cyan-300/60 text-sm">Preparando seus dados...</p>
        </motion.div>

        <motion.div
          className="mt-8 flex gap-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <motion.div
              key={i}
              className="w-2 h-2 rounded-full bg-cyan-400"
              animate={{
                y: [0, -10, 0],
                opacity: [0.3, 1, 0.3],
              }}
              transition={{
                duration: 0.8,
                repeat: Infinity,
                delay: i * 0.15,
              }}
            />
          ))}
        </motion.div>
      </div>
    </motion.div>
  );
}

export default function DashboardPage() {
  const [showLoader, setShowLoader] = useState(true);
  const { data: stats, isLoading, error } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/stats"],
    queryFn: async () => {
      const res = await fetch("/api/dashboard/stats");
      if (!res.ok) throw new Error("Falha ao carregar estatísticas");
      return res.json();
    },
  });

  if (error) {
    return (
      <AdminLayout>
        <div className="min-h-screen bg-[#0a192f] flex items-center justify-center">
          <div className="text-center text-white">
            <Activity className="h-12 w-12 mx-auto mb-4 text-red-400" />
            <h2 className="text-xl font-semibold mb-2">Erro ao carregar dados</h2>
            <p className="text-slate-400">Tente novamente mais tarde</p>
          </div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <>
      <AnimatePresence>
        {showLoader && <DashboardLoader onComplete={() => setShowLoader(false)} />}
      </AnimatePresence>
      
      <AdminLayout>
        <div className="min-h-screen relative overflow-hidden">
          <div 
            className="absolute inset-0 z-0"
            style={{ 
              backgroundImage: `url(${dashboardBg})`, 
              backgroundSize: "cover", 
              backgroundPosition: "center",
              backgroundRepeat: "no-repeat"
            }}
          />
          <div className="absolute inset-0 bg-[#0a192f]/30 z-0" />

          <div className="relative z-10 p-6 md:p-8 max-w-7xl mx-auto pt-24 pb-12">
          <motion.div 
            className="rounded-3xl backdrop-blur-xl bg-white/5 border border-white/10 p-6 md:p-8 mb-8 shadow-2xl"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.1 }}
          >
            <h2 className="text-lg font-semibold text-white mb-8 flex items-center gap-2">
              <Activity className="h-5 w-5 text-cyan-400" />
              Indicadores de Desempenho
            </h2>
            
            {isLoading ? (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-8 justify-items-center">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="flex flex-col items-center gap-3">
                    <Skeleton className="w-[140px] h-[140px] rounded-full bg-white/10" />
                    <Skeleton className="h-4 w-24 bg-white/10" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-8 justify-items-center">
                <DottedCircleProgress
                  value={stats?.appointments.completionRate || 0}
                  label="Conclusão"
                  color="#ec4899"
                  delay={0}
                  animate={!showLoader}
                />
                <DottedCircleProgress
                  value={stats?.scheduleOccupancy.occupancyRate || 0}
                  label="Ocupação"
                  color="#06b6d4"
                  delay={0.5}
                  animate={!showLoader}
                />
                <DottedCircleProgress
                  value={stats?.appointments.cancellationRate || 0}
                  label="Cancelamento"
                  color="#f59e0b"
                  delay={1}
                  animate={!showLoader}
                />
                <DottedCircleProgress
                  value={stats?.appointments.noShowRate || 0}
                  label="No-Show"
                  color="#10b981"
                  delay={1.5}
                  animate={!showLoader}
                />
              </div>
            )}
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            <motion.div
              className="rounded-2xl backdrop-blur-xl bg-white/5 border border-white/10 p-6 shadow-xl flex flex-col justify-center"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.4 }}
              data-testid="card-dna-animation"
            >
              <DNAHelix />
            </motion.div>

            <motion.div
              className="rounded-2xl backdrop-blur-xl bg-white/5 border border-white/10 p-6 shadow-xl"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.5 }}
              data-testid="card-top-specialties"
            >
              <h3 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
                <Stethoscope className="h-5 w-5 text-cyan-400" />
                Top Especialidades
              </h3>
              
              {isLoading ? (
                <div className="flex items-center gap-6">
                  <Skeleton className="w-[180px] h-[180px] rounded-full bg-white/10" />
                  <div className="flex-1 space-y-3">
                    {[...Array(5)].map((_, i) => (
                      <Skeleton key={i} className="h-6 w-full rounded bg-white/10" />
                    ))}
                  </div>
                </div>
              ) : stats?.topSpecialties && stats.topSpecialties.length > 0 ? (
                <SpectralDonutChart
                  data={stats.topSpecialties.slice(0, 5).map(s => ({ name: s.specialty, value: s.count }))}
                  colors={["#ec4899", "#06b6d4", "#f59e0b", "#10b981", "#8b5cf6"]}
                  animate={!showLoader}
                />
              ) : (
                <p className="text-slate-400 text-sm text-center py-8">Nenhuma especialidade registrada</p>
              )}
            </motion.div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            {isLoading ? (
              [...Array(3)].map((_, i) => (
                <Skeleton key={i} className="h-32 rounded-2xl bg-white/10" />
              ))
            ) : (
              <>
                <StatCard
                  title="Total de Pacientes"
                  value={stats?.patients.total || 0}
                  icon={<Users className="h-5 w-5" />}
                  delay={0.7}
                  animate={!showLoader}
                />
                <StatCard
                  title="Pacientes Ativos"
                  value={stats?.patients.active || 0}
                  icon={<UserCheck className="h-5 w-5" />}
                  subtitle={`${(stats?.patients.activeRate || 0).toFixed(1)}% do total`}
                  delay={0.8}
                  animate={!showLoader}
                />
                <StatCard
                  title="Pacientes Inativos"
                  value={stats?.patients.inactive || 0}
                  icon={<UserX className="h-5 w-5" />}
                  delay={0.9}
                  animate={!showLoader}
                />
              </>
            )}
          </div>

          <motion.div
            className="rounded-2xl backdrop-blur-xl bg-white/5 border border-white/10 p-6 shadow-xl mb-8"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.9 }}
            data-testid="card-appointments-by-type"
          >
            <h3 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
              <Calendar className="h-5 w-5 text-cyan-400" />
              Agendamentos por Tipo
            </h3>
            
            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-24 rounded-xl bg-white/10" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                  { label: "Consulta", value: stats?.appointmentsByType.consultation || 0, icon: <ClipboardList className="h-6 w-6" />, color: "#ec4899" },
                  { label: "Retorno", value: stats?.appointmentsByType.followUp || 0, icon: <RefreshCw className="h-6 w-6" />, color: "#06b6d4" },
                  { label: "Exame", value: stats?.appointmentsByType.exam || 0, icon: <Activity className="h-6 w-6" />, color: "#f59e0b" },
                ].map((item, index) => {
                  const total = (stats?.appointmentsByType.consultation || 0) + 
                               (stats?.appointmentsByType.followUp || 0) + 
                               (stats?.appointmentsByType.exam || 0);
                  const percentage = total > 0 ? (item.value / total) * 100 : 0;
                  
                  return (
                    <motion.div
                      key={item.label}
                      className="relative overflow-hidden rounded-xl p-5 bg-white/5 border border-white/10"
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.4, delay: 1 + index * 0.1 }}
                      data-testid={`type-${item.label.toLowerCase()}`}
                    >
                      <div className="flex items-center gap-3 mb-3">
                        <div 
                          className="p-2 rounded-full text-white"
                          style={{ backgroundColor: item.color }}
                        >
                          {item.icon}
                        </div>
                        <span className="text-slate-300 font-medium">{item.label}</span>
                      </div>
                      <div className="text-2xl font-bold text-white mb-2">
                        <AnimatedNumber value={item.value} duration={2.5} delay={!showLoader ? 1.5 + index * 0.3 : 0} animate={!showLoader} />
                      </div>
                      <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                        <motion.div
                          className="h-full rounded-full"
                          style={{ backgroundColor: item.color }}
                          initial={{ width: 0 }}
                          animate={{ width: `${percentage}%` }}
                          transition={{ duration: 2.5, delay: 1.5 + index * 0.4, ease: "easeOut" }}
                        />
                      </div>
                      <p className="text-xs text-slate-400 mt-2">{percentage.toFixed(1)}% do total</p>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </motion.div>

          <motion.div
            className="rounded-2xl backdrop-blur-xl bg-white/5 border border-white/10 p-6 shadow-xl"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 1.1 }}
            data-testid="card-ai-usage"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                <Cpu className="h-5 w-5 text-cyan-400" />
                Uso de IA
              </h3>
              <span className="text-sm text-cyan-200">
                <AnimatedNumber value={stats?.aiUsage.totalRecordings || 0} duration={2} delay={!showLoader ? 1.5 : 0} animate={!showLoader} /> gravações
              </span>
            </div>
            
            {isLoading ? (
              <Skeleton className="h-6 w-full rounded-full bg-white/10" />
            ) : (
              <>
                <div className="mb-2 flex justify-between text-sm">
                  <span className="text-slate-400">Créditos utilizados</span>
                  <span className="text-white font-medium">
                    <AnimatedNumber value={stats?.aiUsage.credits || 0} duration={2.5} delay={!showLoader ? 1.8 : 0} animate={!showLoader} /> / {formatNumber(stats?.aiUsage.maxCredits || 0)}
                  </span>
                </div>
                <div className="h-4 bg-white/10 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: "linear-gradient(to right, #ec4899, #8b5cf6, #06b6d4)" }}
                    initial={{ width: 0 }}
                    animate={{ width: `${stats?.aiUsage.usageRate || 0}%` }}
                    transition={{ duration: 3, delay: 1.5, ease: "easeOut" }}
                  />
                </div>
                <p className="text-xs text-slate-400 mt-2">
                  {(stats?.aiUsage.usageRate || 0).toFixed(1)}% do limite mensal
                </p>
              </>
            )}
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-8">
            {isLoading ? (
              [...Array(2)].map((_, i) => (
                <Skeleton key={i} className="h-24 rounded-2xl bg-white/10" />
              ))
            ) : (
              <>
                <motion.div
                  className="relative overflow-hidden rounded-2xl p-5 backdrop-blur-xl bg-white/5 border border-white/10 shadow-xl"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 1.3 }}
                  data-testid="card-total-appointments"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-pink-500/10 to-transparent pointer-events-none" />
                  <div className="relative z-10 flex items-center justify-between">
                    <div>
                      <span className="text-cyan-200 text-sm font-medium">Total de Agendamentos</span>
                      <div className="text-3xl font-bold text-white mt-1">
                        <AnimatedNumber value={stats?.appointments.total || 0} duration={2.5} delay={!showLoader ? 2 : 0} animate={!showLoader} />
                      </div>
                      <div className="text-xs text-slate-400 mt-1">
                        <AnimatedNumber value={stats?.appointments.completed || 0} duration={2} delay={!showLoader ? 2.3 : 0} animate={!showLoader} /> concluídos
                      </div>
                    </div>
                    <div className="p-3 rounded-full bg-pink-500/20 text-pink-400">
                      <Calendar className="h-6 w-6" />
                    </div>
                  </div>
                </motion.div>

                <motion.div
                  className="relative overflow-hidden rounded-2xl p-5 backdrop-blur-xl bg-white/5 border border-white/10 shadow-xl"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 1.4 }}
                  data-testid="card-schedule-info"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/10 to-transparent pointer-events-none" />
                  <div className="relative z-10 flex items-center justify-between">
                    <div>
                      <span className="text-cyan-200 text-sm font-medium">Slots Agendados</span>
                      <div className="text-3xl font-bold text-white mt-1">
                        <AnimatedNumber value={stats?.scheduleOccupancy.scheduled || 0} duration={2.5} delay={!showLoader ? 2.2 : 0} animate={!showLoader} />
                      </div>
                      <div className="text-xs text-slate-400 mt-1">
                        de <AnimatedNumber value={stats?.scheduleOccupancy.totalSlots || 0} duration={2} delay={!showLoader ? 2.5 : 0} animate={!showLoader} /> disponíveis
                      </div>
                    </div>
                    <div className="p-3 rounded-full bg-cyan-500/20 text-cyan-400">
                      <ClipboardList className="h-6 w-6" />
                    </div>
                  </div>
                </motion.div>
              </>
            )}
            </div>
          </div>
        </div>
      </AdminLayout>
    </>
  );
}

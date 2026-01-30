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
  Activity,
  TrendingUp,
  Zap
} from "lucide-react";
import dashboardBg from "@assets/3416207_59271_1766767239870.jpg";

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
  size = 120, 
  delay = 0,
  animate = true
}: DottedCircleProgressProps) {
  const numDots = 36;
  const radius = (size - 16) / 2;
  const center = size / 2;
  const filledDots = Math.round((value / 100) * numDots);
  const animationDuration = 2;
  
  const dots = Array.from({ length: numDots }, (_, i) => {
    const angle = (i / numDots) * 2 * Math.PI - Math.PI / 2;
    const x = center + radius * Math.cos(angle);
    const y = center + radius * Math.sin(angle);
    const isFilled = i < filledDots;
    const dotDelay = filledDots > 0 ? (animationDuration / filledDots) * i : 0;
    
    return { x, y, isFilled, index: i, dotDelay };
  });

  return (
    <div className="flex flex-col items-center gap-2" data-testid={`progress-${label.toLowerCase().replace(/\s/g, '-')}`}>
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size}>
          {dots.map((dot, i) => (
            <motion.circle
              key={i}
              cx={dot.x}
              cy={dot.y}
              r={3}
              initial={{ opacity: 0.3, fill: "rgba(255,255,255,0.15)" }}
              animate={animate ? { 
                opacity: 1, 
                fill: dot.isFilled ? color : "rgba(255,255,255,0.15)"
              } : { opacity: 0.3, fill: "rgba(255,255,255,0.15)" }}
              transition={{ 
                duration: 0.2, 
                delay: animate && dot.isFilled ? delay + dot.dotDelay : 0,
                ease: "easeOut" 
              }}
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-2xl font-bold text-white">
            <AnimatedNumber value={value} duration={animationDuration} delay={animate ? delay : 0} animate={animate} />
          </span>
        </div>
      </div>
      <span className="text-xs text-slate-300 font-medium text-center uppercase tracking-wide">{label}</span>
    </div>
  );
}

interface AreaChartProps {
  data: number[];
  labels: string[];
  height?: number;
  color?: string;
  animate?: boolean;
}

function AreaChart({ data, labels, height = 180, color = "#4a9f91", animate = true }: AreaChartProps) {
  const width = 800;
  const padding = { top: 20, right: 20, bottom: 30, left: 40 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  
  const maxValue = Math.max(...data, 1);
  const points = data.map((value, index) => ({
    x: padding.left + (index / (data.length - 1)) * chartWidth,
    y: padding.top + chartHeight - (value / maxValue) * chartHeight,
    value,
    label: labels[index]
  }));

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${padding.top + chartHeight} L ${points[0].x} ${padding.top + chartHeight} Z`;

  return (
    <div className="w-full overflow-hidden">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="areaGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={color} stopOpacity={0.4} />
            <stop offset="100%" stopColor={color} stopOpacity={0.05} />
          </linearGradient>
          <filter id="areaGlow">
            <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
            <feMerge>
              <feMergeNode in="coloredBlur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>
        
        {[0, 0.25, 0.5, 0.75, 1].map((ratio, i) => (
          <g key={i}>
            <line
              x1={padding.left}
              y1={padding.top + chartHeight * ratio}
              x2={width - padding.right}
              y2={padding.top + chartHeight * ratio}
              stroke="rgba(255,255,255,0.08)"
              strokeDasharray="4 4"
            />
            <text
              x={padding.left - 8}
              y={padding.top + chartHeight * ratio + 4}
              fill="rgba(255,255,255,0.4)"
              fontSize="10"
              textAnchor="end"
            >
              {Math.round(maxValue * (1 - ratio))}
            </text>
          </g>
        ))}

        <motion.path
          d={areaPath}
          fill="url(#areaGradient)"
          initial={{ opacity: 0 }}
          animate={animate ? { opacity: 1 } : { opacity: 0 }}
          transition={{ duration: 1, delay: 0.5 }}
        />
        
        <motion.path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth={3}
          filter="url(#areaGlow)"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={animate ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
          transition={{ duration: 1.5, delay: 0.3, ease: "easeOut" }}
        />

        {points.map((point, index) => (
          <g key={index}>
            <motion.circle
              cx={point.x}
              cy={point.y}
              r={5}
              fill="#0a192f"
              stroke={color}
              strokeWidth={2}
              initial={{ scale: 0, opacity: 0 }}
              animate={animate ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
              transition={{ duration: 0.3, delay: animate ? 0.8 + index * 0.1 : 0 }}
            />
            <text
              x={point.x}
              y={height - 8}
              fill="rgba(255,255,255,0.5)"
              fontSize="9"
              textAnchor="middle"
            >
              {point.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

interface HorizontalBarChartProps {
  data: Array<{ label: string; value: number; color: string; icon: React.ReactNode }>;
  animate?: boolean;
}

function HorizontalBarChart({ data, animate = true }: HorizontalBarChartProps) {
  const maxValue = Math.max(...data.map(d => d.value), 1);

  return (
    <div className="space-y-4">
      {data.map((item, index) => (
        <motion.div
          key={item.label}
          className="space-y-2"
          initial={{ opacity: 0, x: -20 }}
          animate={animate ? { opacity: 1, x: 0 } : { opacity: 0, x: -20 }}
          transition={{ duration: 0.4, delay: animate ? 0.3 + index * 0.15 : 0 }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div 
                className="p-1.5 rounded-lg"
                style={{ backgroundColor: `${item.color}20` }}
              >
                <div style={{ color: item.color }}>{item.icon}</div>
              </div>
              <span className="text-sm text-slate-300 font-medium">{item.label}</span>
            </div>
            <span className="text-lg font-bold text-white">
              <AnimatedNumber value={item.value} duration={1.5} delay={animate ? 0.5 + index * 0.2 : 0} animate={animate} />
            </span>
          </div>
          <div className="h-3 bg-white/10 rounded-full overflow-hidden">
            <motion.div
              className="h-full rounded-full"
              style={{ 
                background: `linear-gradient(90deg, ${item.color}, ${item.color}88)`,
                boxShadow: `0 0 10px ${item.color}40`
              }}
              initial={{ width: 0 }}
              animate={animate ? { width: `${(item.value / maxValue) * 100}%` } : { width: 0 }}
              transition={{ duration: 1.2, delay: animate ? 0.6 + index * 0.2 : 0, ease: "easeOut" }}
            />
          </div>
        </motion.div>
      ))}
    </div>
  );
}

interface GaugeChartProps {
  value: number;
  maxValue: number;
  label: string;
  color: string;
  size?: number;
  animate?: boolean;
}

function GaugeChart({ value, maxValue, label, color, size = 140, animate = true }: GaugeChartProps) {
  const radius = (size - 20) / 2;
  const center = size / 2;
  const strokeWidth = 12;
  const circumference = Math.PI * radius;
  const percentage = Math.min((value / maxValue) * 100, 100);
  const dashOffset = circumference - (percentage / 100) * circumference;
  const safeId = label.toLowerCase().replace(/\s/g, '-').replace(/[^a-z0-9-]/g, '');

  return (
    <div className="flex flex-col items-center" data-testid={`gauge-${safeId}`}>
      <div className="relative" style={{ width: size, height: size / 2 + 20 }}>
        <svg width={size} height={size / 2 + 20} viewBox={`0 0 ${size} ${size / 2 + 20}`}>
          <defs>
            <linearGradient id={`gaugeGradient-${safeId}`} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={color} stopOpacity={0.6} />
              <stop offset="100%" stopColor={color} stopOpacity={1} />
            </linearGradient>
            <filter id={`gaugeGlow-${safeId}`}>
              <feGaussianBlur stdDeviation="2" result="blur"/>
              <feMerge>
                <feMergeNode in="blur"/>
                <feMergeNode in="SourceGraphic"/>
              </feMerge>
            </filter>
          </defs>

          <path
            d={`M ${center - radius} ${center} A ${radius} ${radius} 0 0 1 ${center + radius} ${center}`}
            fill="none"
            stroke="rgba(255,255,255,0.1)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />

          <motion.path
            d={`M ${center - radius} ${center} A ${radius} ${radius} 0 0 1 ${center + radius} ${center}`}
            fill="none"
            stroke={`url(#gaugeGradient-${safeId})`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            filter={`url(#gaugeGlow-${safeId})`}
            initial={{ strokeDashoffset: circumference }}
            animate={animate ? { strokeDashoffset: dashOffset } : { strokeDashoffset: circumference }}
            transition={{ duration: 1.5, delay: 0.5, ease: "easeOut" }}
          />

          <text
            x={center}
            y={center - 5}
            fill="white"
            fontSize="22"
            fontWeight="bold"
            textAnchor="middle"
          >
            <AnimatedNumber value={percentage} duration={1.5} delay={animate ? 0.5 : 0} animate={animate} decimals={0} />%
          </text>
        </svg>
      </div>
      <span className="text-xs text-slate-400 font-medium uppercase tracking-wide mt-1">{label}</span>
    </div>
  );
}

interface PatientDonutChartProps {
  active: number;
  inactive: number;
  animate?: boolean;
}

function PatientDonutChart({ active, inactive, animate = true }: PatientDonutChartProps) {
  const size = 160;
  const strokeWidth = 20;
  const radius = (size - strokeWidth) / 2 - 5;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  const total = active + inactive;
  const activePercentage = total > 0 ? (active / total) * 100 : 0;
  const inactivePercentage = total > 0 ? (inactive / total) * 100 : 0;
  const activeDash = (activePercentage / 100) * circumference;
  const inactiveDash = (inactivePercentage / 100) * circumference;

  return (
    <div className="flex items-center gap-6">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size}>
          <defs>
            <linearGradient id="activeGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#4a9f91" />
              <stop offset="100%" stopColor="#5cc4b3" />
            </linearGradient>
            <linearGradient id="inactiveGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#fbbf24" />
            </linearGradient>
          </defs>

          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth={strokeWidth}
          />

          <motion.circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="url(#activeGradient)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${activeDash} ${circumference}`}
            style={{ transform: "rotate(-90deg)", transformOrigin: "center" }}
            initial={{ strokeDasharray: `0 ${circumference}` }}
            animate={animate ? { strokeDasharray: `${activeDash} ${circumference}` } : { strokeDasharray: `0 ${circumference}` }}
            transition={{ duration: 1.5, delay: 0.3, ease: "easeOut" }}
          />

          <motion.circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="url(#inactiveGradient)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${inactiveDash} ${circumference}`}
            style={{ transform: `rotate(${(activePercentage / 100) * 360 - 90}deg)`, transformOrigin: "center" }}
            initial={{ strokeDasharray: `0 ${circumference}` }}
            animate={animate ? { strokeDasharray: `${inactiveDash} ${circumference}` } : { strokeDasharray: `0 ${circumference}` }}
            transition={{ duration: 1.5, delay: 0.6, ease: "easeOut" }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold text-white">
            <AnimatedNumber value={total} duration={1.5} delay={animate ? 0.5 : 0} animate={animate} />
          </span>
          <span className="text-[10px] text-slate-400 uppercase tracking-wide">pacientes</span>
        </div>
      </div>

      <div className="space-y-3">
        <motion.div
          className="flex items-center gap-3"
          initial={{ opacity: 0, x: 20 }}
          animate={animate ? { opacity: 1, x: 0 } : { opacity: 0, x: 20 }}
          transition={{ duration: 0.4, delay: 0.8 }}
        >
          <div className="w-3 h-3 rounded-full bg-gradient-to-r from-[#4a9f91] to-[#5cc4b3]" />
          <div>
            <span className="text-sm text-slate-300">Ativos</span>
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-bold text-white">
                <AnimatedNumber value={active} duration={1.5} delay={animate ? 0.9 : 0} animate={animate} />
              </span>
              <span className="text-xs text-[#5cc4b3]">{activePercentage.toFixed(0)}%</span>
            </div>
          </div>
        </motion.div>

        <motion.div
          className="flex items-center gap-3"
          initial={{ opacity: 0, x: 20 }}
          animate={animate ? { opacity: 1, x: 0 } : { opacity: 0, x: 20 }}
          transition={{ duration: 0.4, delay: 1 }}
        >
          <div className="w-3 h-3 rounded-full bg-gradient-to-r from-[#f59e0b] to-[#fbbf24]" />
          <div>
            <span className="text-sm text-slate-300">Inativos</span>
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-bold text-white">
                <AnimatedNumber value={inactive} duration={1.5} delay={animate ? 1.1 : 0} animate={animate} />
              </span>
              <span className="text-xs text-[#f59e0b]">{inactivePercentage.toFixed(0)}%</span>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

interface PieChartProps {
  data: Array<{ name: string; value: number }>;
  colors: string[];
  animate?: boolean;
}

function SpectralDonutChart({ data, colors, animate = true }: PieChartProps) {
  const size = 160;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2 - 8;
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

  return (
    <div className="flex items-center gap-4">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size}>
          <defs>
            {colors.map((color, i) => (
              <linearGradient key={i} id={`spectral-${i}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={color} stopOpacity={1}/>
                <stop offset="100%" stopColor={`${color}88`} stopOpacity={0.7}/>
              </linearGradient>
            ))}
          </defs>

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
              style={{
                transformOrigin: `${center}px ${center}px`,
                transform: `rotate(${segment.rotation}deg)`,
              }}
              initial={{ strokeDashoffset: circumference }}
              animate={animate ? { strokeDashoffset: segment.dashOffset } : { strokeDashoffset: circumference }}
              transition={{ 
                duration: 1.5, 
                delay: animate ? 0.3 + index * 0.2 : 0,
                ease: "easeOut"
              }}
            />
          ))}
        </svg>
        
        <motion.div 
          className="absolute inset-0 flex flex-col items-center justify-center"
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.8 }}
        >
          <span className="text-2xl font-bold text-white">
            <AnimatedNumber value={total} duration={1.5} delay={animate ? 0.8 : 0} animate={animate} />
          </span>
          <span className="text-[10px] text-slate-500 uppercase tracking-widest">atendimentos</span>
        </motion.div>
      </div>
      
      <div className="flex-1 space-y-2">
        {segments.map((segment, index) => (
          <motion.div
            key={segment.name}
            className="flex items-center gap-2"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4, delay: 0.5 + index * 0.1 }}
          >
            <div 
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: segment.color }}
            />
            <div className="flex-1 flex items-center justify-between">
              <span className="text-xs text-slate-300">{segment.name}</span>
              <span className="text-xs font-bold text-white">{segment.value}</span>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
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
          setTimeout(onComplete, 400);
          return 100;
        }
        return p + 3;
      });
    }, 25);
    return () => clearInterval(interval);
  }, [onComplete]);

  return (
    <motion.div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden"
      style={{ background: "linear-gradient(135deg, #0a192f 0%, #0d2847 50%, #0a192f 100%)" }}
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.05 }}
      transition={{ duration: 0.4 }}
    >
      <div className="flex flex-col items-center">
        <div className="relative w-32 h-32">
          <svg width="128" height="128" viewBox="0 0 128 128">
            <defs>
              <linearGradient id="loaderGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#4a9f91" />
                <stop offset="50%" stopColor="#06b6d4" />
                <stop offset="100%" stopColor="#ec4899" />
              </linearGradient>
            </defs>
            <circle
              cx="64"
              cy="64"
              r="56"
              fill="none"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="6"
            />
            <motion.circle
              cx="64"
              cy="64"
              r="56"
              fill="none"
              stroke="url(#loaderGrad)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={351.86}
              strokeDashoffset={351.86 - (progress / 100) * 351.86}
              style={{ transform: "rotate(-90deg)", transformOrigin: "center" }}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-2xl font-bold text-white">{progress}%</span>
          </div>
        </div>
        <motion.p
          className="mt-6 text-lg font-medium text-slate-300"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
        >
          Carregando Dashboard
        </motion.p>
        <motion.div
          className="mt-4 flex gap-1"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
        >
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className="w-2 h-2 rounded-full bg-[#4a9f91]"
              animate={{ y: [0, -8, 0], opacity: [0.4, 1, 0.4] }}
              transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }}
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

  const trendData = [
    stats?.appointmentsByType.consultation || 0,
    stats?.appointmentsByType.followUp || 0,
    stats?.appointmentsByType.exam || 0,
    Math.round((stats?.appointments.completed || 0) * 0.3),
    Math.round((stats?.appointments.completed || 0) * 0.5),
    Math.round((stats?.appointments.completed || 0) * 0.7),
    stats?.appointments.completed || 0,
  ];
  const trendLabels = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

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

  const shouldAnimate = !showLoader;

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
          <div className="absolute inset-0 bg-[#0a192f]/40 z-0" />

          <div className="relative z-10 p-4 md:p-6 max-w-7xl mx-auto pt-20 pb-12">
            {isLoading ? (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6 justify-items-center mb-6">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="flex flex-col items-center gap-2">
                    <Skeleton className="w-[120px] h-[120px] rounded-full bg-white/10" />
                    <Skeleton className="h-4 w-20 bg-white/10" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6 justify-items-center mb-6">
                <DottedCircleProgress
                  value={stats?.appointments.completionRate || 0}
                  label="Conclusão"
                  color="#ec4899"
                  delay={0}
                  animate={shouldAnimate}
                />
                <DottedCircleProgress
                  value={stats?.scheduleOccupancy.occupancyRate || 0}
                  label="Ocupação"
                  color="#06b6d4"
                  delay={0.3}
                  animate={shouldAnimate}
                />
                <DottedCircleProgress
                  value={stats?.appointments.cancellationRate || 0}
                  label="Cancelamento"
                  color="#f59e0b"
                  delay={0.6}
                  animate={shouldAnimate}
                />
                <DottedCircleProgress
                  value={stats?.appointments.noShowRate || 0}
                  label="No-Show"
                  color="#10b981"
                  delay={0.9}
                  animate={shouldAnimate}
                />
              </div>
            )}

            <motion.div
              className="rounded-2xl backdrop-blur-xl bg-white/5 border border-white/10 p-5 shadow-xl mb-6"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              data-testid="card-appointments-trend"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-[#4a9f91]" />
                  Tendência de Atendimentos
                </h3>
                <span className="text-xs text-slate-400">Última semana</span>
              </div>
              {isLoading ? (
                <Skeleton className="h-[180px] w-full rounded-xl bg-white/10" />
              ) : (
                <AreaChart
                  data={trendData}
                  labels={trendLabels}
                  color="#4a9f91"
                  animate={shouldAnimate}
                />
              )}
            </motion.div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
              <motion.div
                className="rounded-2xl backdrop-blur-xl bg-white/5 border border-white/10 p-5 shadow-xl"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, delay: 0.3 }}
                data-testid="card-patient-distribution"
              >
                <h3 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#4a9f91]" />
                  Distribuição de Pacientes
                </h3>
                {isLoading ? (
                  <Skeleton className="h-[160px] w-full rounded-xl bg-white/10" />
                ) : (
                  <PatientDonutChart
                    active={stats?.patients.active || 0}
                    inactive={stats?.patients.inactive || 0}
                    animate={shouldAnimate}
                  />
                )}
              </motion.div>

              <motion.div
                className="rounded-2xl backdrop-blur-xl bg-white/5 border border-white/10 p-5 shadow-xl"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.4 }}
                data-testid="card-appointments-by-type"
              >
                <h3 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[#4a9f91]" />
                  Agendamentos por Tipo
                </h3>
                {isLoading ? (
                  <div className="space-y-4">
                    {[...Array(3)].map((_, i) => (
                      <Skeleton key={i} className="h-12 w-full rounded-lg bg-white/10" />
                    ))}
                  </div>
                ) : (
                  <HorizontalBarChart
                    data={[
                      { 
                        label: "Consultas", 
                        value: stats?.appointmentsByType.consultation || 0, 
                        color: "#ec4899",
                        icon: <ClipboardList className="h-4 w-4" />
                      },
                      { 
                        label: "Retornos", 
                        value: stats?.appointmentsByType.followUp || 0, 
                        color: "#06b6d4",
                        icon: <RefreshCw className="h-4 w-4" />
                      },
                      { 
                        label: "Exames", 
                        value: stats?.appointmentsByType.exam || 0, 
                        color: "#f59e0b",
                        icon: <Activity className="h-4 w-4" />
                      },
                    ]}
                    animate={shouldAnimate}
                  />
                )}
              </motion.div>

              <motion.div
                className="rounded-2xl backdrop-blur-xl bg-white/5 border border-white/10 p-5 shadow-xl"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, delay: 0.5 }}
                data-testid="card-ai-usage"
              >
                <h3 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
                  <Cpu className="h-4 w-4 text-[#4a9f91]" />
                  Uso de IA
                </h3>
                {isLoading ? (
                  <Skeleton className="h-[140px] w-full rounded-xl bg-white/10" />
                ) : (
                  <div className="flex flex-col items-center">
                    <GaugeChart
                      value={stats?.aiUsage.credits || 0}
                      maxValue={stats?.aiUsage.maxCredits || 100}
                      label="Créditos Usados"
                      color="#8b5cf6"
                      animate={shouldAnimate}
                    />
                    <div className="mt-4 w-full space-y-2">
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-400">Gravações</span>
                        <span className="text-white font-medium">
                          <AnimatedNumber value={stats?.aiUsage.totalRecordings || 0} duration={1.5} delay={shouldAnimate ? 0.8 : 0} animate={shouldAnimate} />
                        </span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-slate-400">Restante</span>
                        <span className="text-[#5cc4b3] font-medium">
                          <AnimatedNumber value={(stats?.aiUsage.maxCredits || 0) - (stats?.aiUsage.credits || 0)} duration={1.5} delay={shouldAnimate ? 1 : 0} animate={shouldAnimate} />
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
              <motion.div
                className="rounded-2xl backdrop-blur-xl bg-white/5 border border-white/10 p-5 shadow-xl"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, delay: 0.6 }}
                data-testid="card-top-specialties"
              >
                <h3 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
                  <Stethoscope className="h-4 w-4 text-[#4a9f91]" />
                  Top Especialidades
                </h3>
                {isLoading ? (
                  <Skeleton className="h-[160px] w-full rounded-xl bg-white/10" />
                ) : stats?.topSpecialties && stats.topSpecialties.length > 0 ? (
                  <SpectralDonutChart
                    data={stats.topSpecialties.slice(0, 5).map(s => ({ name: s.specialty, value: s.count }))}
                    colors={["#ec4899", "#06b6d4", "#f59e0b", "#10b981", "#8b5cf6"]}
                    animate={shouldAnimate}
                  />
                ) : (
                  <p className="text-slate-400 text-sm text-center py-8">Nenhuma especialidade registrada</p>
                )}
              </motion.div>

              <motion.div
                className="rounded-2xl backdrop-blur-xl bg-white/5 border border-white/10 p-5 shadow-xl"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, delay: 0.7 }}
                data-testid="card-schedule-occupancy"
              >
                <h3 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
                  <ClipboardList className="h-4 w-4 text-[#4a9f91]" />
                  Ocupação da Agenda
                </h3>
                {isLoading ? (
                  <div className="space-y-4">
                    <Skeleton className="h-20 w-full rounded-xl bg-white/10" />
                    <Skeleton className="h-4 w-full rounded bg-white/10" />
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/10">
                      <div className="flex items-center gap-3">
                        <div className="p-3 rounded-full bg-[#4a9f91]/20">
                          <Calendar className="h-5 w-5 text-[#4a9f91]" />
                        </div>
                        <div>
                          <span className="text-slate-400 text-sm">Slots Agendados</span>
                          <div className="text-xl font-bold text-white">
                            <AnimatedNumber value={stats?.scheduleOccupancy.scheduled || 0} duration={1.5} delay={shouldAnimate ? 0.8 : 0} animate={shouldAnimate} />
                            <span className="text-slate-400 text-sm font-normal"> / {stats?.scheduleOccupancy.totalSlots || 0}</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-2xl font-bold text-[#5cc4b3]">
                          <AnimatedNumber value={stats?.scheduleOccupancy.occupancyRate || 0} duration={1.5} delay={shouldAnimate ? 1 : 0} animate={shouldAnimate} decimals={0} />%
                        </span>
                      </div>
                    </div>

                    <div className="h-3 bg-white/10 rounded-full overflow-hidden">
                      <motion.div
                        className="h-full rounded-full"
                        style={{ 
                          background: "linear-gradient(90deg, #4a9f91, #5cc4b3)",
                          boxShadow: "0 0 12px rgba(92, 196, 179, 0.4)"
                        }}
                        initial={{ width: 0 }}
                        animate={shouldAnimate ? { width: `${stats?.scheduleOccupancy.occupancyRate || 0}%` } : { width: 0 }}
                        transition={{ duration: 1.5, delay: 0.8, ease: "easeOut" }}
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-3 mt-4">
                      <div className="text-center p-3 rounded-lg bg-white/5">
                        <span className="text-lg font-bold text-white">
                          <AnimatedNumber value={stats?.appointments.completed || 0} duration={1.5} delay={shouldAnimate ? 1.2 : 0} animate={shouldAnimate} />
                        </span>
                        <p className="text-[10px] text-slate-400 uppercase">Concluídos</p>
                      </div>
                      <div className="text-center p-3 rounded-lg bg-white/5">
                        <span className="text-lg font-bold text-white">
                          <AnimatedNumber value={stats?.appointments.cancelled || 0} duration={1.5} delay={shouldAnimate ? 1.3 : 0} animate={shouldAnimate} />
                        </span>
                        <p className="text-[10px] text-slate-400 uppercase">Cancelados</p>
                      </div>
                      <div className="text-center p-3 rounded-lg bg-white/5">
                        <span className="text-lg font-bold text-white">
                          <AnimatedNumber value={stats?.appointments.noShow || 0} duration={1.5} delay={shouldAnimate ? 1.4 : 0} animate={shouldAnimate} />
                        </span>
                        <p className="text-[10px] text-slate-400 uppercase">No-Show</p>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              {isLoading ? (
                [...Array(4)].map((_, i) => (
                  <Skeleton key={i} className="h-24 rounded-xl bg-white/10" />
                ))
              ) : (
                <>
                  <motion.div
                    className="rounded-xl backdrop-blur-xl bg-white/5 border border-white/10 p-4 shadow-lg"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.8 }}
                    data-testid="stat-total-appointments"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs text-slate-400">Total Agendamentos</span>
                        <div className="text-2xl font-bold text-white mt-1">
                          <AnimatedNumber value={stats?.appointments.total || 0} duration={1.5} delay={shouldAnimate ? 1 : 0} animate={shouldAnimate} />
                        </div>
                      </div>
                      <div className="p-2 rounded-lg bg-pink-500/20">
                        <Calendar className="h-5 w-5 text-pink-400" />
                      </div>
                    </div>
                  </motion.div>

                  <motion.div
                    className="rounded-xl backdrop-blur-xl bg-white/5 border border-white/10 p-4 shadow-lg"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.9 }}
                    data-testid="stat-total-patients"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs text-slate-400">Total Pacientes</span>
                        <div className="text-2xl font-bold text-white mt-1">
                          <AnimatedNumber value={stats?.patients.total || 0} duration={1.5} delay={shouldAnimate ? 1.1 : 0} animate={shouldAnimate} />
                        </div>
                      </div>
                      <div className="p-2 rounded-lg bg-[#4a9f91]/20">
                        <Users className="h-5 w-5 text-[#4a9f91]" />
                      </div>
                    </div>
                  </motion.div>

                  <motion.div
                    className="rounded-xl backdrop-blur-xl bg-white/5 border border-white/10 p-4 shadow-lg"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 1.0 }}
                    data-testid="stat-active-patients"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs text-slate-400">Pacientes Ativos</span>
                        <div className="text-2xl font-bold text-white mt-1">
                          <AnimatedNumber value={stats?.patients.active || 0} duration={1.5} delay={shouldAnimate ? 1.2 : 0} animate={shouldAnimate} />
                        </div>
                        <span className="text-[10px] text-[#5cc4b3]">{(stats?.patients.activeRate || 0).toFixed(0)}% do total</span>
                      </div>
                      <div className="p-2 rounded-lg bg-cyan-500/20">
                        <UserCheck className="h-5 w-5 text-cyan-400" />
                      </div>
                    </div>
                  </motion.div>

                  <motion.div
                    className="rounded-xl backdrop-blur-xl bg-white/5 border border-white/10 p-4 shadow-lg"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 1.1 }}
                    data-testid="stat-ai-credits"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs text-slate-400">Créditos IA</span>
                        <div className="text-2xl font-bold text-white mt-1">
                          <AnimatedNumber value={(stats?.aiUsage.maxCredits || 0) - (stats?.aiUsage.credits || 0)} duration={1.5} delay={shouldAnimate ? 1.3 : 0} animate={shouldAnimate} />
                        </div>
                        <span className="text-[10px] text-purple-400">{formatNumber(stats?.aiUsage.maxCredits || 0)} total</span>
                      </div>
                      <div className="p-2 rounded-lg bg-purple-500/20">
                        <Zap className="h-5 w-5 text-purple-400" />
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

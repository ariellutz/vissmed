import React, { useState, useRef, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Play, Pause, Square, Volume2, VolumeX, 
  TrendingUp, TrendingDown, Minus, AlertTriangle,
  CheckCircle2, Brain, Activity, Heart, Shield,
  Target, Loader2, ChartColumn, Sparkles, Stethoscope
} from "lucide-react";
import {
  LineChart, Line, BarChart, Bar, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Cell, Area, AreaChart
} from "recharts";

interface ProgressData {
  overallProgress: number;
  sessionCount: number;
  summary: string;
  narration: string;
  emotionalEvolution: Array<{ session: number; score: number; label: string }>;
  areas: Array<{ name: string; score: number; status: string }>;
  strengths: string[];
  improvements: string[];
  riskLevel: string;
  therapeuticAdherence: number;
  recommendations: string[];
}

interface PsychologyProgressModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clientId: string | null;
  clientName: string;
}

export function PsychologyProgressModal({ open, onOpenChange, clientId, clientName }: PsychologyProgressModalProps) {
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ProgressData | null>(null);
  const [cachedClientId, setCachedClientId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);
  const [speechProgress, setSpeechProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (open && clientId && !loading) {
      if (!data || cachedClientId !== clientId) {
        fetchAnalysis();
      }
    }
  }, [open, clientId]);

  useEffect(() => {
    if (!open) {
      stopNarration();
      setError(null);
    }
  }, [open]);

  useEffect(() => {
    return () => {
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
    };
  }, []);

  const fetchAnalysis = async () => {
    if (!clientId) return;
    setLoading(true);
    setError(null);
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 90000);
      let response: Response;
      try {
        response = await fetch(`/api/psychology-progress/${clientId}`, {
          method: 'POST',
          credentials: 'include',
          signal: controller.signal,
        });
      } catch (fetchErr: any) {
        clearTimeout(timeoutId);
        if (fetchErr.name === 'AbortError') {
          throw new Error('A análise demorou muito. Tente novamente.');
        }
        throw fetchErr;
      }
      clearTimeout(timeoutId);
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Erro ao analisar progresso');
      }
      const result = await response.json();
      const validated: ProgressData = {
        overallProgress: typeof result.overallProgress === 'number' ? result.overallProgress : 0,
        sessionCount: typeof result.sessionCount === 'number' ? result.sessionCount : 0,
        summary: result.summary || 'Análise não disponível',
        narration: result.narration || '',
        emotionalEvolution: Array.isArray(result.emotionalEvolution) ? result.emotionalEvolution : [],
        areas: Array.isArray(result.areas) ? result.areas : [],
        strengths: Array.isArray(result.strengths) ? result.strengths : [],
        improvements: Array.isArray(result.improvements) ? result.improvements : [],
        riskLevel: result.riskLevel || 'baixo',
        therapeuticAdherence: typeof result.therapeuticAdherence === 'number' ? result.therapeuticAdherence : 0,
        recommendations: Array.isArray(result.recommendations) ? result.recommendations : [],
      };
      setData(validated);
      setCachedClientId(clientId);
      queryClient.invalidateQueries({ queryKey: ['recording-credits'] });
    } catch (err: any) {
      setError(err.message || 'Erro ao carregar análise');
    } finally {
      setLoading(false);
    }
  };

  const startNarration = async () => {
    if (!data?.narration) return;
    setAudioLoading(true);
    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ text: data.narration }),
      });
      if (!response.ok) throw new Error('Erro ao gerar áudio');
      const blob = await response.blob();
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
      }
      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.ontimeupdate = () => {
        if (audio.duration > 0) {
          setSpeechProgress((audio.currentTime / audio.duration) * 100);
        }
      };
      audio.onended = () => {
        setIsPlaying(false);
        setIsPaused(false);
        setSpeechProgress(0);
      };
      audio.onerror = () => {
        setIsPlaying(false);
        setIsPaused(false);
        setAudioLoading(false);
      };
      await audio.play();
      setIsPlaying(true);
      setIsPaused(false);
    } catch (err) {
      console.error('TTS error:', err);
    } finally {
      setAudioLoading(false);
    }
  };

  const pauseNarration = () => {
    audioRef.current?.pause();
    setIsPaused(true);
  };

  const resumeNarration = () => {
    audioRef.current?.play();
    setIsPaused(false);
  };

  const stopNarration = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setIsPlaying(false);
    setIsPaused(false);
    setSpeechProgress(0);
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'melhorando': return <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />;
      case 'piorando': return <TrendingDown className="h-3.5 w-3.5 text-red-500" />;
      case 'estável': return <Minus className="h-3.5 w-3.5 text-amber-500" />;
      case 'crítico': return <AlertTriangle className="h-3.5 w-3.5 text-red-500" />;
      case 'atenção': return <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />;
      case 'adequado': return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />;
      default: return <Minus className="h-3.5 w-3.5 text-slate-400" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'melhorando': return 'text-emerald-600';
      case 'adequado': return 'text-emerald-600';
      case 'piorando': return 'text-red-600';
      case 'crítico': return 'text-red-600';
      case 'atenção': return 'text-amber-600';
      case 'estável': return 'text-amber-600';
      default: return 'text-slate-500';
    }
  };

  const getRiskColor = (level: string) => {
    switch (level) {
      case 'baixo': return 'text-emerald-600';
      case 'moderado': return 'text-amber-600';
      case 'alto': return 'text-red-600';
      default: return 'text-slate-600';
    }
  };

  const getSeverityFromProgress = (progress: number): { label: string; color: string } => {
    if (progress <= 20) return { label: 'Grave', color: 'text-red-600' };
    if (progress <= 40) return { label: 'Severo', color: 'text-orange-600' };
    if (progress <= 55) return { label: 'Moderado', color: 'text-amber-600' };
    if (progress <= 70) return { label: 'Em Melhora', color: 'text-blue-600' };
    if (progress <= 85) return { label: 'Bom', color: 'text-emerald-600' };
    return { label: 'Ótimo', color: 'text-emerald-700' };
  };

  const getProgressColor = (value: number, status?: string) => {
    if (status === 'piorando' || status === 'crítico') return '#ef4444';
    if (status === 'melhorando' || status === 'adequado') return '#10b981';
    if (status === 'atenção') return '#f59e0b';
    return '#4a9f91';
  };

  const CHART_COLORS = ['#4a9f91', '#6366f1', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899'];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[900px] p-0 flex flex-col max-h-[90vh] [&>button]:hidden">
        <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <ChartColumn className="h-5 w-5 text-[#4a9f91]" />
            Status de Acompanhamento
          </DialogTitle>
          <p className="text-sm text-slate-500 mt-1">{clientName}</p>
        </DialogHeader>

        <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4">
          {loading && (
            <div className="flex flex-col items-center justify-center py-16">
              <div className="relative w-48 h-48 flex items-center justify-center">
                {[1, 2, 3, 4, 5].map((ring) => (
                  <motion.div
                    key={ring}
                    className="absolute rounded-full"
                    style={{
                      width: ring * 36 + 20,
                      height: ring * 36 + 20,
                      border: '2px dashed',
                      borderColor: `rgba(74, 159, 145, ${0.5 - ring * 0.08})`,
                    }}
                    animate={{ rotate: ring % 2 === 0 ? 360 : -360 }}
                    transition={{
                      duration: 6 + ring * 2,
                      repeat: Infinity,
                      ease: "linear",
                    }}
                  />
                ))}
                <motion.div
                  className="relative z-10"
                  animate={{ scale: [1, 1.1, 1] }}
                  transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                >
                  <Stethoscope className="h-6 w-6 text-[#4a9f91]" />
                </motion.div>
              </div>
              <p className="text-sm text-slate-500 mt-6">Analisando histórico psicológico com IA...</p>
              <p className="text-xs text-slate-400 mt-1">Isso pode levar alguns segundos</p>
            </div>
          )}

          {error && (
            <div className="flex flex-col items-center justify-center py-20">
              <AlertTriangle className="h-12 w-12 text-amber-500" />
              <p className="text-sm text-slate-600 mt-4">{error}</p>
              <Button onClick={fetchAnalysis} className="mt-4 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white" data-testid="btn-retry-analysis">
                Tentar Novamente
              </Button>
            </div>
          )}

          {data && !loading && (
            <div className="space-y-6">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="bg-slate-50 rounded-2xl border border-slate-100 p-4"
              >
                <div className="flex items-stretch justify-around gap-2">
                  <div className="text-center px-3 flex-1">
                    <div className="text-2xl font-bold text-[#4a9f91]">{data.overallProgress}%</div>
                    <div className="text-xs text-slate-400 mt-0.5">Funcionamento</div>
                  </div>
                  <div className="w-px bg-slate-200 self-stretch" />
                  <div className="text-center px-3 flex-1">
                    <div className={cn("text-xl font-bold capitalize", getSeverityFromProgress(data.overallProgress).color)}>
                      {getSeverityFromProgress(data.overallProgress).label}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">Gravidade</div>
                  </div>
                  <div className="w-px bg-slate-200 self-stretch" />
                  <div className="text-center px-3 flex-1">
                    <div className="text-2xl font-bold text-slate-700">{data.sessionCount}</div>
                    <div className="text-xs text-slate-400 mt-0.5">Sessões</div>
                  </div>
                  <div className="w-px bg-slate-200 self-stretch" />
                  <div className="text-center px-3 flex-1">
                    <div className="text-2xl font-bold text-slate-700">{data.therapeuticAdherence}%</div>
                    <div className="text-xs text-slate-400 mt-0.5">Adesão</div>
                  </div>
                  <div className="w-px bg-slate-200 self-stretch" />
                  <div className="text-center px-3 flex-1">
                    <div className={cn("text-xl font-bold capitalize flex items-center justify-center gap-1", getRiskColor(data.riskLevel))}>
                      <Shield className="h-4 w-4 shrink-0" />
                      {data.riskLevel}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">Risco Clínico</div>
                  </div>
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="py-2"
              >
                <div>
                  <h4 className="text-sm font-semibold text-slate-700 mb-1">Resumo da IA</h4>
                  <p className="text-sm text-slate-600 leading-relaxed">{data.summary}</p>
                </div>
              </motion.div>

              {data.emotionalEvolution.length > 1 && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6 }}
                >
                  <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                    <Activity className="h-4 w-4 text-[#4a9f91]" />
                    Evolução Emocional
                  </h4>
                  <div className="py-2" style={{ height: 220 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={data.emotionalEvolution}>
                        <defs>
                          <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#4a9f91" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#4a9f91" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="#94a3b8" />
                        <YAxis domain={[0, 10]} tick={{ fontSize: 11 }} stroke="#94a3b8" />
                        <Tooltip
                          contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '12px' }}
                          formatter={(value: number) => [`${value}/10`, 'Score Emocional']}
                        />
                        <Area
                          type="monotone"
                          dataKey="score"
                          stroke="#4a9f91"
                          strokeWidth={2.5}
                          fill="url(#colorScore)"
                          dot={{ fill: '#4a9f91', strokeWidth: 2, r: 4 }}
                          activeDot={{ r: 6, fill: '#4a9f91' }}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </motion.div>
              )}

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7 }}
              >
                <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                  <Target className="h-4 w-4 text-[#4a9f91]" />
                  Áreas Avaliadas
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  {data.areas.map((area, i) => (
                    <div key={i} className="bg-white border border-slate-200 rounded-xl p-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-medium text-slate-700">{area.name}</span>
                        <div className="flex items-center gap-1">
                          {getStatusIcon(area.status)}
                          <span className={cn("text-xs font-medium capitalize", getStatusColor(area.status))}>
                            {area.status}
                          </span>
                        </div>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-2">
                        <motion.div
                          className="h-2 rounded-full"
                          style={{ backgroundColor: getProgressColor(area.score, area.status) }}
                          initial={{ width: 0 }}
                          animate={{ width: `${area.score}%` }}
                          transition={{ duration: 1, delay: 0.8 + i * 0.1 }}
                        />
                      </div>
                      <div className="text-right mt-1">
                        <span className="text-xs text-slate-500">{area.score}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>

              <div className="grid grid-cols-2 gap-4">
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.9 }}
                >
                  <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    Pontos Fortes
                  </h4>
                  <div className="space-y-2">
                    {data.strengths.map((item, i) => (
                      <div key={i} className="flex items-start gap-2 py-1">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                        <span className="text-xs text-slate-600">{item}</span>
                      </div>
                    ))}
                  </div>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.9 }}
                >
                  <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                    Pontos a Melhorar
                  </h4>
                  <div className="space-y-2">
                    {data.improvements.map((item, i) => (
                      <div key={i} className="flex items-start gap-2 py-1">
                        <div className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                        <span className="text-xs text-slate-600">{item}</span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              </div>

              {data.recommendations.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 1 }}
                >
                  <h4 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                    <Brain className="h-4 w-4 text-indigo-500" />
                    Recomendações
                  </h4>
                  <div className="space-y-1">
                    {data.recommendations.map((rec, i) => (
                      <div key={i} className="flex items-start gap-2 py-1">
                        <span className="text-xs font-bold text-slate-400 mt-0.5 shrink-0">{i + 1}.</span>
                        <span className="text-xs text-slate-600">{rec}</span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </div>
          )}
        </div>

        <div className="shrink-0 border-t bg-white">
          {data && (isPlaying || audioLoading) ? (
            <div className="px-6 py-3 space-y-2">
              <div className="flex items-center gap-3 w-full">
                <div className="flex items-center gap-1.5 shrink-0">
                  {audioLoading ? (
                    <div className="h-9 w-9 rounded-full bg-[#4a9f91] flex items-center justify-center">
                      <Loader2 className="h-4 w-4 text-white animate-spin" />
                    </div>
                  ) : (
                    <Button
                      onClick={isPaused ? resumeNarration : pauseNarration}
                      size="icon"
                      className="h-9 w-9 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
                      data-testid="btn-pause-narration"
                    >
                      {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                    </Button>
                  )}
                  <Button
                    onClick={stopNarration}
                    size="icon"
                    variant="ghost"
                    className="h-9 w-9 rounded-full text-slate-400 hover:text-slate-600"
                    data-testid="btn-stop-narration"
                    disabled={audioLoading}
                  >
                    <Square className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="w-full bg-slate-100 rounded-full h-2 cursor-pointer">
                    <motion.div
                      className="bg-[#4a9f91] h-2 rounded-full"
                      style={{ width: `${speechProgress}%` }}
                      transition={{ duration: 0.1 }}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Volume2 className="h-4 w-4 text-[#4a9f91] animate-pulse" />
                  <span className="text-xs text-slate-400 font-medium tabular-nums w-8 text-right">
                    {Math.round(speechProgress)}%
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">
                  {audioLoading ? 'Gerando narração com IA...' : isPaused ? 'Pausado' : 'Reproduzindo narração'}
                </span>
                <Button
                  onClick={() => onOpenChange(false)}
                  variant="ghost"
                  size="sm"
                  className="rounded-full text-xs text-slate-400 hover:text-slate-600 h-7 px-3"
                  data-testid="btn-close-progress"
                >
                  Fechar
                </Button>
              </div>
            </div>
          ) : (
            <div className="px-6 py-3 flex gap-3">
              {data && (
                <Button
                  onClick={startNarration}
                  className="flex-1 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white gap-2"
                  data-testid="btn-play-narration"
                >
                  <Volume2 className="h-4 w-4" />
                  Ouvir Avaliação
                </Button>
              )}
              <Button
                onClick={() => onOpenChange(false)}
                variant="outline"
                className={cn("rounded-full border-slate-200 text-slate-600", data ? "flex-1" : "w-full")}
                data-testid="btn-close-progress"
              >
                Fechar
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

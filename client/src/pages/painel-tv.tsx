import { useState, useEffect, useRef, useCallback } from "react";
import { useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { motion, AnimatePresence } from "framer-motion";
import notificationSound from "@assets/soundreality-notification-tone-443095_1771616032068.mp3";

interface QueueItem {
  order: number;
  patientName: string;
  doctor: string;
  specialty: string;
  time: string;
  status: string;
  callingRoom?: string | null;
}

interface PanelConfig {
  primaryColor: string;
  backgroundColor: string;
  textColor: string;
  showDoctorName: boolean;
  showSpecialty: boolean;
  showTime: boolean;
  maxItems: number;
  refreshInterval: number;
  headerMessage: string | null;
  footerMessage: string | null;
  tickerMessage: string | null;
  showLogo: boolean;
  logoUrl: string | null;
}

interface PanelData {
  config: PanelConfig | null;
  clinic: { name: string; logo: string | null } | null;
  queue: QueueItem[];
}

const DEFAULT_CONFIG: PanelConfig = {
  primaryColor: "#4a9f91",
  backgroundColor: "#0f172a",
  textColor: "#ffffff",
  showDoctorName: true,
  showSpecialty: true,
  showTime: true,
  maxItems: 8,
  refreshInterval: 15,
  headerMessage: "Bem-vindo",
  footerMessage: null,
  tickerMessage: null,
  showLogo: true,
  logoUrl: null,
};


function hexToRgb(hex: string): string {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return "74, 159, 145";
  return `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}`;
}

export default function PainelTvPage() {
  const { clinicId } = useParams<{ clinicId: string }>();
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const { data } = useQuery<PanelData>({
    queryKey: ["/api/public/painel", clinicId],
    queryFn: async () => {
      const res = await fetch(`/api/public/painel/${clinicId}`);
      if (!res.ok) throw new Error("Failed to fetch panel data");
      return res.json();
    },
    refetchInterval: (query) => {
      const interval = query.state.data?.config?.refreshInterval ?? DEFAULT_CONFIG.refreshInterval;
      return interval * 1000;
    },
    enabled: !!clinicId,
  });

  const config: PanelConfig = data?.config ? { ...DEFAULT_CONFIG, ...data.config } : DEFAULT_CONFIG;
  const clinic = data?.clinic;
  const queue = (data?.queue ?? []).slice(0, config.maxItems);
  const primaryRgb = hexToRgb(config.primaryColor);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioUnlocked, setAudioUnlocked] = useState(() => {
    try { return localStorage.getItem('painel_audio_unlocked') === 'true'; } catch { return false; }
  });
  const dataFetchCountRef = useRef(0);

  const unlockAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.play().then(() => {
        audioRef.current!.pause();
        audioRef.current!.currentTime = 0;
        setAudioUnlocked(true);
        try { localStorage.setItem('painel_audio_unlocked', 'true'); } catch {}
      }).catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (audioUnlocked && audioRef.current) {
      const tryUnlock = () => {
        audioRef.current!.play().then(() => {
          audioRef.current!.pause();
          audioRef.current!.currentTime = 0;
        }).catch(() => {});
      };
      tryUnlock();
      const handleInteraction = () => {
        tryUnlock();
        document.removeEventListener('click', handleInteraction);
      };
      document.addEventListener('click', handleInteraction);
      return () => document.removeEventListener('click', handleInteraction);
    }
  }, [audioUnlocked]);

  const playNotification = useCallback(() => {
    if (audioRef.current && audioUnlocked) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
    }
  }, [audioUnlocked]);

  useEffect(() => {
    dataFetchCountRef.current += 1;
    if (dataFetchCountRef.current <= 1) return;
    const hasCalling = queue.some(item => item.status === "calling");
    if (hasCalling) {
      playNotification();
    }
  }, [data, playNotification]);

  const formattedDate = format(currentTime, "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR });
  const capitalizedDate = formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1);
  const formattedTime = format(currentTime, "HH:mm:ss");

  return (
    <div
      data-testid="painel-tv-container"
      style={{
        backgroundColor: config.backgroundColor,
        color: config.textColor,
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        fontFamily: "'Inter', 'Segoe UI', sans-serif",
        overflow: "hidden",
      }}
    >
      <audio ref={audioRef} src={notificationSound} preload="auto" style={{ display: 'none' }} />

      {!audioUnlocked && (
        <div
          data-testid="painel-tv-audio-overlay"
          onClick={unlockAudio}
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            zIndex: 9999,
            background: config.primaryColor,
            color: '#fff',
            padding: '16px 28px',
            borderRadius: '50px',
            cursor: 'pointer',
            fontSize: '1.1rem',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            boxShadow: `0 4px 20px rgba(${primaryRgb}, 0.5)`,
            animation: 'pulseGlow 2s ease-in-out infinite',
          }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
          </svg>
          Ativar Som
        </div>
      )}

      <style>{`
        @keyframes pulseGlow {
          0%, 100% { box-shadow: 0 0 8px rgba(${primaryRgb}, 0.3); }
          50% { box-shadow: 0 0 24px rgba(${primaryRgb}, 0.7); }
        }
        @keyframes callingPulse {
          0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(${primaryRgb}, 0.7); }
          50% { transform: scale(1.05); box-shadow: 0 0 20px 5px rgba(${primaryRgb}, 0.4); }
        }
        @keyframes bellSwing {
          0%, 100% { transform: rotate(0deg); }
          25% { transform: rotate(15deg); }
          75% { transform: rotate(-15deg); }
        }
        @keyframes tickerScroll {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `}</style>

      <header
        data-testid="painel-tv-header"
        style={{
          background: `linear-gradient(135deg, ${config.primaryColor}, ${config.primaryColor}dd)`,
          padding: "24px 48px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          boxShadow: `0 4px 20px rgba(${primaryRgb}, 0.3)`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
          {config.showLogo && (clinic?.logo || config.logoUrl) && (
            <img
              data-testid="painel-tv-logo"
              src={clinic?.logo || config.logoUrl || ""}
              alt="Logo"
              style={{ height: "56px", width: "56px", objectFit: "cover", borderRadius: "50%" }}
            />
          )}
          <span
            data-testid="painel-tv-clinic-name"
            style={{ fontSize: "2rem", fontWeight: 700, letterSpacing: "-0.02em" }}
          >
            {clinic?.name || "Clínica"}
          </span>
        </div>
        <div
          data-testid="painel-tv-clock"
          style={{ display: "flex", alignItems: "center", gap: "12px", justifyContent: "flex-end", fontSize: "1.3rem", fontVariantNumeric: "tabular-nums", opacity: 0.95 }}
        >
          <span>{capitalizedDate}</span>
          <svg width="48" height="48" viewBox="0 0 100 100" style={{ flexShrink: 0 }}>
            <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="3" opacity="0.3" />
            <circle cx="50" cy="50" r="42" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.15" />
            {[...Array(12)].map((_, i) => {
              const angle = (i * 30 - 90) * (Math.PI / 180);
              const x1 = 50 + 36 * Math.cos(angle);
              const y1 = 50 + 36 * Math.sin(angle);
              const x2 = 50 + 42 * Math.cos(angle);
              const y2 = 50 + 42 * Math.sin(angle);
              return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="currentColor" strokeWidth={i % 3 === 0 ? "3" : "1.5"} strokeLinecap="round" opacity={i % 3 === 0 ? "0.8" : "0.4"} />;
            })}
            <line
              x1="50" y1="50"
              x2={50 + 24 * Math.cos(((currentTime.getHours() % 12 + currentTime.getMinutes() / 60) * 30 - 90) * (Math.PI / 180))}
              y2={50 + 24 * Math.sin(((currentTime.getHours() % 12 + currentTime.getMinutes() / 60) * 30 - 90) * (Math.PI / 180))}
              stroke="currentColor" strokeWidth="4" strokeLinecap="round"
            />
            <line
              x1="50" y1="50"
              x2={50 + 32 * Math.cos((currentTime.getMinutes() * 6 - 90) * (Math.PI / 180))}
              y2={50 + 32 * Math.sin((currentTime.getMinutes() * 6 - 90) * (Math.PI / 180))}
              stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
            />
            <line
              x1="50" y1="50"
              x2={50 + 36 * Math.cos((currentTime.getSeconds() * 6 - 90) * (Math.PI / 180))}
              y2={50 + 36 * Math.sin((currentTime.getSeconds() * 6 - 90) * (Math.PI / 180))}
              stroke={config.primaryColor} strokeWidth="1.5" strokeLinecap="round"
            />
            <circle cx="50" cy="50" r="3" fill="currentColor" />
          </svg>
          <span>{formattedTime}</span>
        </div>
      </header>

      {config.headerMessage && (
        <div
          data-testid="painel-tv-header-message"
          style={{
            textAlign: "center",
            padding: "20px 48px",
            fontSize: "1.8rem",
            fontWeight: 600,
            color: config.primaryColor,
            borderBottom: `1px solid ${config.primaryColor}22`,
          }}
        >
          {config.headerMessage}
        </div>
      )}

      <div style={{ flex: 1, padding: "24px 48px", display: "flex", flexDirection: "column" }}>
        {queue.length === 0 ? (
          <div
            data-testid="painel-tv-empty"
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "16px",
              opacity: 0.6,
            }}
          >
            <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke={config.primaryColor} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <span style={{ fontSize: "2rem", fontWeight: 500 }}>Nenhum paciente na fila</span>
          </div>
        ) : (
          <div style={{ flex: 1 }}>
            <div
              data-testid="painel-tv-table-header"
              style={{
                display: "grid",
                gridTemplateColumns: `80px 1fr ${config.showDoctorName ? "1fr" : ""} ${config.showSpecialty ? "1fr" : ""} ${config.showTime ? "120px" : ""} 200px`,
                gap: "8px",
                padding: "16px 24px",
                fontSize: "1rem",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.08em",
                color: config.primaryColor,
                borderBottom: `2px solid ${config.primaryColor}44`,
                marginBottom: "8px",
              }}
            >
              <span>#</span>
              <span>Paciente</span>
              {config.showDoctorName && <span>Médico</span>}
              {config.showSpecialty && <span>Especialidade</span>}
              {config.showTime && <span>Horário</span>}
              <span>Status</span>
            </div>

            <AnimatePresence mode="popLayout">
              {queue.map((item: QueueItem, index: number) => {
                const isInProgress = item.status === "in-progress";
                const isCalling = item.status === "calling";
                return (
                  <motion.div
                    key={item.order}
                    data-testid={`painel-tv-queue-item-${item.order}`}
                    initial={{ opacity: 0, x: -30 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 30 }}
                    transition={{ duration: 0.4, delay: index * 0.05 }}
                    style={{
                      display: "grid",
                      gridTemplateColumns: `80px 1fr ${config.showDoctorName ? "1fr" : ""} ${config.showSpecialty ? "1fr" : ""} ${config.showTime ? "120px" : ""} 200px`,
                      gap: "8px",
                      padding: "20px 24px",
                      fontSize: "1.3rem",
                      fontWeight: (isInProgress || isCalling) ? 700 : 400,
                      borderRadius: "12px",
                      marginBottom: "6px",
                      backgroundColor: isCalling
                        ? `rgba(${primaryRgb}, 0.2)`
                        : isInProgress
                        ? `rgba(${primaryRgb}, 0.15)`
                        : index % 2 === 0
                        ? `rgba(255, 255, 255, 0.03)`
                        : `rgba(255, 255, 255, 0.07)`,
                      border: (isCalling || isInProgress) ? `2px solid ${config.primaryColor}88` : "2px solid transparent",
                      animation: isCalling ? "callingPulse 1.5s ease-in-out infinite" : isInProgress ? "pulseGlow 2s ease-in-out infinite" : "none",
                      alignItems: "center",
                    }}
                  >
                    <span style={{ fontWeight: 700, color: config.primaryColor, fontSize: "1.5rem" }}>
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span data-testid={`painel-tv-patient-name-${item.order}`}>
                      {item.patientName}
                    </span>
                    {config.showDoctorName && (
                      <span data-testid={`painel-tv-doctor-${item.order}`} style={{ opacity: 0.85 }}>
                        {item.doctor}
                      </span>
                    )}
                    {config.showSpecialty && (
                      <span data-testid={`painel-tv-specialty-${item.order}`} style={{ opacity: 0.75 }}>
                        {item.specialty}
                      </span>
                    )}
                    {config.showTime && (
                      <span data-testid={`painel-tv-time-${item.order}`} style={{ fontVariantNumeric: "tabular-nums" }}>
                        {item.time}
                      </span>
                    )}
                    <span data-testid={`painel-tv-status-${item.order}`}>
                      {isCalling ? (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "8px",
                            background: config.primaryColor,
                            color: "#fff",
                            padding: "6px 16px",
                            borderRadius: "20px",
                            fontWeight: 700,
                            fontSize: "1.1rem",
                            animation: "callingPulse 1s ease-in-out infinite",
                          }}
                        >
                          {item.callingRoom ? `SALA ${item.callingRoom}` : "CHAMANDO"}
                        </span>
                      ) : isInProgress ? (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "8px",
                            background: config.primaryColor,
                            color: "#fff",
                            padding: "6px 16px",
                            borderRadius: "20px",
                            fontWeight: 700,
                            fontSize: "1rem",
                          }}
                        >
                          <span style={{
                            width: "10px",
                            height: "10px",
                            borderRadius: "50%",
                            backgroundColor: "#fff",
                            animation: "pulseGlow 1.5s ease-in-out infinite",
                          }} />
                          Em Atendimento
                        </span>
                      ) : (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "8px",
                            background: "rgba(255,255,255,0.1)",
                            color: config.textColor,
                            padding: "6px 16px",
                            borderRadius: "20px",
                            fontSize: "1rem",
                            opacity: 0.8,
                          }}
                        >
                          Aguardando
                        </span>
                      )}
                    </span>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>

      {config.tickerMessage && (
        <div
          data-testid="painel-tv-ticker"
          style={{
            overflow: 'hidden',
            whiteSpace: 'nowrap' as const,
            background: `rgba(${primaryRgb}, 0.1)`,
            borderTop: `1px solid ${config.primaryColor}`,
            borderBottom: `1px solid ${config.primaryColor}`,
            padding: '12px 0',
            fontSize: '1.1rem',
            color: config.primaryColor,
            width: '100%',
          }}
        >
          <span style={{ display: 'inline-flex', animation: 'tickerScroll 20s linear infinite', whiteSpace: 'nowrap' }}>
            <span style={{ paddingRight: '80px' }}>{config.tickerMessage}</span>
            <span style={{ paddingRight: '80px' }}>{config.tickerMessage}</span>
          </span>
        </div>
      )}

      {config.footerMessage && (
        <footer
          data-testid="painel-tv-footer"
          style={{
            textAlign: "center",
            padding: "16px 48px",
            fontSize: "0.95rem",
            opacity: 0.6,
            borderTop: `1px solid ${config.primaryColor}22`,
          }}
        >
          {config.footerMessage}
        </footer>
      )}
    </div>
  );
}

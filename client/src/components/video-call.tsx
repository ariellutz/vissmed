import React, { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { io, Socket } from "socket.io-client";
import { cn } from "@/lib/utils";
import { 
  Mic, 
  MicOff, 
  Video, 
  VideoOff, 
  PhoneOff, 
  Maximize2, 
  Minimize2,
  User,
  GripHorizontal
} from "lucide-react";

interface VideoCallProps {
  roomId: string;
  patientName: string;
  onClose: () => void;
}

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
    { urls: "stun:stun3.l.google.com:19302" },
    { urls: "stun:stun4.l.google.com:19302" },
    { 
      urls: "turn:a.relay.metered.ca:80",
      username: "e8a4c0d6e0f7a2b1c3d4",
      credential: "1bDc3E4f5G6h7I8j"
    },
    { 
      urls: "turn:a.relay.metered.ca:80?transport=tcp",
      username: "e8a4c0d6e0f7a2b1c3d4",
      credential: "1bDc3E4f5G6h7I8j"
    },
    { 
      urls: "turn:a.relay.metered.ca:443",
      username: "e8a4c0d6e0f7a2b1c3d4",
      credential: "1bDc3E4f5G6h7I8j"
    },
    { 
      urls: "turns:a.relay.metered.ca:443",
      username: "e8a4c0d6e0f7a2b1c3d4",
      credential: "1bDc3E4f5G6h7I8j"
    },
  ],
  iceCandidatePoolSize: 10,
};

export default function VideoCall({ roomId, patientName, onClose }: VideoCallProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [remoteConnected, setRemoteConnected] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState("Iniciando mídia...");
  const [pos, setPos] = useState({ x: 100, y: 100 });
  const [hasCamera, setHasCamera] = useState(true);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const userIdRef = useRef<string>(`user_${Math.random().toString(36).substr(2, 9)}`);
  const iceCandidateBufferRef = useRef<RTCIceCandidateInit[]>([]);
  const isReadyRef = useRef<boolean>(false);
  const pendingUserConnectedRef = useRef<string | null>(null);
  
  const draggingRef = useRef(false);
  const offsetRef = useRef({ x: 0, y: 0 });

  const onMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isExpanded) return;
    e.preventDefault();
    e.stopPropagation();
    draggingRef.current = true;
    offsetRef.current = {
      x: e.clientX - pos.x,
      y: e.clientY - pos.y
    };
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  const onMouseMove = useCallback((e: MouseEvent) => {
    if (!draggingRef.current) return;
    const newX = Math.max(0, Math.min(window.innerWidth - 400, e.clientX - offsetRef.current.x));
    const newY = Math.max(0, Math.min(window.innerHeight - 300, e.clientY - offsetRef.current.y));
    setPos({ x: newX, y: newY });
  }, []);

  const onMouseUp = useCallback(() => {
    draggingRef.current = false;
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('mouseup', onMouseUp);
  }, [onMouseMove]);

  useEffect(() => {
    return () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };
  }, [onMouseMove, onMouseUp]);

  useEffect(() => {
    document.body.classList.add('video-call-active');
    return () => {
      document.body.classList.remove('video-call-active');
    };
  }, []);

  const flushIceCandidates = useCallback(async () => {
    if (!peerConnectionRef.current || !peerConnectionRef.current.remoteDescription) return;
    
    const candidates = iceCandidateBufferRef.current;
    iceCandidateBufferRef.current = [];
    
    for (const candidate of candidates) {
      try {
        await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (error) {
        console.warn("Failed to add buffered ICE candidate:", error);
      }
    }
  }, []);

  const createPeerConnection = useCallback(() => {
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
    }

    const pc = new RTCPeerConnection(ICE_SERVERS);

    pc.onicecandidate = (event) => {
      if (event.candidate && socketRef.current) {
        console.log("[WebRTC] ICE candidate generated:", event.candidate.type, event.candidate.protocol, event.candidate.address);
        socketRef.current.emit("ice-candidate", roomId, event.candidate, userIdRef.current);
      } else if (!event.candidate) {
        console.log("[WebRTC] ICE candidate gathering complete");
      }
    };

    pc.ontrack = (event) => {
      console.log("[WebRTC] Track received:", event.track.kind, event.streams.length, "streams");
      if (remoteVideoRef.current && event.streams[0]) {
        console.log("[WebRTC] Setting remote stream with", event.streams[0].getTracks().length, "tracks");
        remoteVideoRef.current.srcObject = event.streams[0];
        setRemoteConnected(true);
        setConnectionStatus("Conectado");
      }
    };

    pc.oniceconnectionstatechange = () => {
      const state = pc.iceConnectionState;
      console.log("[WebRTC] ICE connection state:", state);
      
      if (state === "connected" || state === "completed") {
        setIsConnected(true);
        setConnectionStatus("Conectado");
      } else if (state === "checking") {
        setConnectionStatus("Verificando conexão...");
      } else if (state === "disconnected") {
        setConnectionStatus("Reconectando...");
        // Try ICE restart after 2 seconds if still disconnected
        setTimeout(() => {
          if (peerConnectionRef.current?.iceConnectionState === "disconnected") {
            console.log("[WebRTC] Attempting ICE restart");
            peerConnectionRef.current.restartIce();
          }
        }, 2000);
      } else if (state === "failed") {
        setConnectionStatus("Falha na conexão, tentando novamente...");
        setRemoteConnected(false);
        // Attempt ICE restart on failure
        console.log("[WebRTC] ICE failed, attempting restart");
        pc.restartIce();
      }
    };
    
    pc.onconnectionstatechange = () => {
      console.log("[WebRTC] Connection state:", pc.connectionState);
    };

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current!);
      });
    }

    peerConnectionRef.current = pc;
    return pc;
  }, [roomId]);

  const handleUserConnected = useCallback(async (userId: string) => {
    // Only connect with patients (patient_*), ignore other doctors
    if (!userId.startsWith("patient_")) {
      console.log("[WebRTC] Ignoring connection from non-patient:", userId);
      return;
    }

    if (!isReadyRef.current) {
      pendingUserConnectedRef.current = userId;
      return;
    }

    console.log("[WebRTC] Patient connected, creating offer");

    // Always recreate peer connection for new user to ensure clean state
    iceCandidateBufferRef.current = [];
    createPeerConnection();

    setConnectionStatus("Paciente conectado, estabelecendo chamada...");
    setRemoteConnected(false);
    
    try {
      const offer = await peerConnectionRef.current!.createOffer();
      await peerConnectionRef.current!.setLocalDescription(offer);
      socketRef.current?.emit("offer", roomId, offer, userIdRef.current);
    } catch (error) {
      console.error("Error creating offer:", error);
      setConnectionStatus("Erro ao criar oferta");
    }
  }, [roomId, createPeerConnection]);

  useEffect(() => {
    let mounted = true;

    const initializeMedia = async () => {
      try {
        let stream: MediaStream;
        let cameraAvailable = true;
        
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: { echoCancellation: true, noiseSuppression: true },
          });
        } catch (videoError) {
          console.log("Camera not available, trying audio only:", videoError);
          cameraAvailable = false;
          stream = await navigator.mediaDevices.getUserMedia({
            video: false,
            audio: { echoCancellation: true, noiseSuppression: true },
          });
        }

        if (!mounted) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }

        setHasCamera(cameraAvailable);
        if (!cameraAvailable) {
          setIsVideoOff(true);
        }

        localStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }

        setConnectionStatus(cameraAvailable ? "Conectando..." : "Conectando (somente áudio)...");
        
        createPeerConnection();

        const socket = io({ transports: ["websocket"] });
        socketRef.current = socket;

        socket.on("connect", () => {
          isReadyRef.current = true;
          socket.emit("join-room", roomId, userIdRef.current);
          setConnectionStatus("Aguardando paciente...");
          
          if (pendingUserConnectedRef.current) {
            handleUserConnected(pendingUserConnectedRef.current);
            pendingUserConnectedRef.current = null;
          }
        });

        socket.on("user-connected", handleUserConnected);

        socket.on("offer", async (offer: RTCSessionDescriptionInit, fromUserId: string) => {
          // Only accept offers from patients (patient_*)
          if (!fromUserId.startsWith("patient_")) {
            console.log("[WebRTC] Ignoring offer from non-patient:", fromUserId);
            return;
          }

          console.log("[WebRTC] Received offer from patient:", fromUserId);

          // Always recreate peer connection when receiving a new offer to ensure clean state
          iceCandidateBufferRef.current = [];
          createPeerConnection();
          setRemoteConnected(false);
          
          if (peerConnectionRef.current) {
            try {
              setConnectionStatus("Recebendo chamada do paciente...");
              await peerConnectionRef.current.setRemoteDescription(new RTCSessionDescription(offer));
              await flushIceCandidates();
              
              const answer = await peerConnectionRef.current.createAnswer();
              await peerConnectionRef.current.setLocalDescription(answer);
              socket.emit("answer", roomId, answer, userIdRef.current);
            } catch (error) {
              console.error("Error handling offer:", error);
              setConnectionStatus("Erro ao receber chamada");
            }
          }
        });

        socket.on("answer", async (answer: RTCSessionDescriptionInit, fromUserId: string) => {
          // Only accept answers from patients (patient_*)
          if (!fromUserId.startsWith("patient_")) {
            console.log("[WebRTC] Ignoring answer from non-patient:", fromUserId);
            return;
          }

          console.log("[WebRTC] Received answer from patient:", fromUserId);
          if (peerConnectionRef.current) {
            try {
              await peerConnectionRef.current.setRemoteDescription(new RTCSessionDescription(answer));
              await flushIceCandidates();
            } catch (error) {
              console.error("Error handling answer:", error);
            }
          }
        });

        socket.on("ice-candidate", async (candidate: RTCIceCandidateInit, fromUserId: string) => {
          console.log("[WebRTC] ICE candidate received from:", fromUserId, candidate.candidate?.substring(0, 50));
          if (peerConnectionRef.current?.remoteDescription) {
            try {
              await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate(candidate));
              console.log("[WebRTC] ICE candidate added successfully");
            } catch (error) {
              console.warn("Error adding ICE candidate:", error);
            }
          } else {
            console.log("[WebRTC] Buffering ICE candidate (no remote description yet)");
            iceCandidateBufferRef.current.push(candidate);
          }
        });

        socket.on("user-disconnected", (userId: string) => {
          setRemoteConnected(false);
          setConnectionStatus("Paciente desconectado");
        });

        setIsConnected(true);
      } catch (error) {
        console.error("Error accessing media devices:", error);
        setConnectionStatus("Erro ao acessar câmera/microfone. Verifique as permissões do navegador.");
      }
    };

    initializeMedia();

    return () => {
      mounted = false;
      isReadyRef.current = false;
      
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (peerConnectionRef.current) {
        peerConnectionRef.current.close();
      }
      if (socketRef.current) {
        socketRef.current.disconnect();
      }
    };
  }, [roomId, createPeerConnection, handleUserConnected, flushIceCandidates]);

  const toggleMute = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
      }
    }
  };

  const toggleVideo = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoOff(!videoTrack.enabled);
      }
    }
  };

  const endCall = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
    }
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
    }
    if (socketRef.current) {
      socketRef.current.disconnect();
    }
    onClose();
  };

  const toggleExpand = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsExpanded(!isExpanded);
  };

  const containerStyle: React.CSSProperties = isExpanded 
    ? {
        position: 'fixed',
        top: 16,
        left: 16,
        right: 16,
        bottom: 16,
        width: 'auto',
        height: 'auto',
        zIndex: 2147483647,
        pointerEvents: 'auto',
        isolation: 'isolate',
      }
    : {
        position: 'fixed',
        top: pos.y,
        left: pos.x,
        width: 400,
        height: 300,
        zIndex: 2147483647,
        pointerEvents: 'auto',
        isolation: 'isolate',
      };

  const portalTarget = document.getElementById('video-call-root') || document.body;

  const stopPropagation = (e: React.MouseEvent | React.PointerEvent) => {
    e.stopPropagation();
  };

  return createPortal(
    <div
      className="video-call-window bg-slate-900 rounded-2xl shadow-2xl overflow-hidden border-2 border-[#4a9f91]/30"
      style={containerStyle}
      onClick={stopPropagation}
      onMouseDown={stopPropagation}
      onPointerDown={stopPropagation}
    >
      <div className="relative w-full h-full">
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className={cn(
            "w-full h-full object-contain bg-slate-800",
            !remoteConnected && "hidden"
          )}
        />
        
        {!remoteConnected && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-800">
            <div className="w-20 h-20 rounded-full bg-slate-700 flex items-center justify-center mb-4">
              <User className="w-10 h-10 text-slate-500" />
            </div>
            <p className="text-white text-sm text-center px-4">{connectionStatus}</p>
          </div>
        )}

        <div className={cn(
          "absolute bg-slate-700 rounded-lg overflow-hidden border border-slate-600 shadow-lg",
          isExpanded ? "bottom-20 right-4 w-48 h-36" : "bottom-14 right-2 w-24 h-20"
        )}>
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className={cn(
              "w-full h-full object-contain bg-slate-700",
              isVideoOff && "hidden"
            )}
          />
          {isVideoOff && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-700 gap-2">
              <VideoOff className="w-6 h-6 text-slate-500" />
              {!hasCamera && (
                <span className="text-xs text-slate-400">Sem câmera</span>
              )}
            </div>
          )}
        </div>

        <div 
          className={cn(
            "absolute top-0 left-0 right-0 z-10 bg-gradient-to-b from-slate-900/90 to-transparent px-4 py-3 select-none",
            !isExpanded && "cursor-grab active:cursor-grabbing"
          )}
          onMouseDown={onMouseDown}
        >
          <div className="flex items-center justify-between pointer-events-none">
            <div className="flex items-center gap-2">
              {!isExpanded && <GripHorizontal className="w-4 h-4 text-slate-400" />}
              <div className={cn(
                "w-2 h-2 rounded-full animate-pulse",
                isConnected ? "bg-green-500" : "bg-yellow-500"
              )} />
              <span className="text-white text-sm font-medium truncate max-w-[200px]">
                {patientName}
              </span>
            </div>
            <button
              type="button"
              onClick={toggleExpand}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors pointer-events-auto"
              title={isExpanded ? "Minimizar" : "Expandir"}
            >
              {isExpanded ? (
                <Minimize2 className="h-4 w-4 text-white" />
              ) : (
                <Maximize2 className="h-4 w-4 text-white" />
              )}
            </button>
          </div>
        </div>

        <div className="absolute bottom-0 left-0 right-0 z-10 bg-gradient-to-t from-slate-900/90 to-transparent px-4 py-3">
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={toggleMute}
              className={cn(
                "p-3 rounded-full transition-colors",
                isMuted ? "bg-red-500 hover:bg-red-600" : "bg-white/10 hover:bg-white/20"
              )}
              title={isMuted ? "Ativar microfone" : "Desativar microfone"}
            >
              {isMuted ? (
                <MicOff className="h-5 w-5 text-white" />
              ) : (
                <Mic className="h-5 w-5 text-white" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleVideo}
              disabled={!hasCamera}
              className={cn(
                "p-3 rounded-full transition-colors",
                !hasCamera ? "bg-slate-600 cursor-not-allowed opacity-50" :
                isVideoOff ? "bg-red-500 hover:bg-red-600" : "bg-white/10 hover:bg-white/20"
              )}
              title={!hasCamera ? "Câmera não disponível" : isVideoOff ? "Ativar câmera" : "Desativar câmera"}
            >
              {isVideoOff ? (
                <VideoOff className="h-5 w-5 text-white" />
              ) : (
                <Video className="h-5 w-5 text-white" />
              )}
            </button>

            <button
              type="button"
              onClick={endCall}
              className="p-3 rounded-full bg-red-500 hover:bg-red-600 transition-colors"
              title="Encerrar chamada"
            >
              <PhoneOff className="h-5 w-5 text-white" />
            </button>
          </div>
        </div>
      </div>
    </div>,
    portalTarget
  );
}

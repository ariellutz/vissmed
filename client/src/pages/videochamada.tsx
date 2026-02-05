import { useParams } from "wouter";
import { useEffect, useRef, useState, useCallback } from "react";
import { io, Socket } from "socket.io-client";
import { cn } from "@/lib/utils";
import { 
  Mic, 
  MicOff, 
  Video, 
  VideoOff, 
  PhoneOff,
  User,
  Loader2
} from "lucide-react";
import vissmedLogoWhite from "@/assets/vissmed-pocket-logo-white.png";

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

export default function VideochamadaPage() {
  const { roomId } = useParams<{ roomId: string }>();
  
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [remoteConnected, setRemoteConnected] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState("Iniciando mídia...");
  const [hasCamera, setHasCamera] = useState(true);
  const [callEnded, setCallEnded] = useState(false);
  const [doctorInfo, setDoctorInfo] = useState<{ doctorName: string; specialty: string } | null>(null);

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const userIdRef = useRef<string>(`patient_${Math.random().toString(36).substr(2, 9)}`);
  const iceCandidateBufferRef = useRef<RTCIceCandidateInit[]>([]);
  const isReadyRef = useRef<boolean>(false);
  const pendingUserConnectedRef = useRef<string | null>(null);

  const flushIceCandidates = useCallback(async () => {
    if (peerConnectionRef.current && peerConnectionRef.current.remoteDescription) {
      for (const candidate of iceCandidateBufferRef.current) {
        try {
          await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (error) {
          console.error("Error adding buffered ICE candidate:", error);
        }
      }
      iceCandidateBufferRef.current = [];
    }
  }, []);

  const createPeerConnection = useCallback(() => {
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
    }

    const pc = new RTCPeerConnection(ICE_SERVERS);
    peerConnectionRef.current = pc;

    pc.onicecandidate = (event) => {
      if (event.candidate && socketRef.current) {
        console.log("[WebRTC] ICE candidate generated:", event.candidate.type, event.candidate.protocol, event.candidate.address);
        socketRef.current.emit("ice-candidate", roomId, event.candidate, userIdRef.current);
      } else if (!event.candidate) {
        console.log("[WebRTC] ICE candidate gathering complete");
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
        // Attempt ICE restart on failure
        console.log("[WebRTC] ICE failed, attempting restart");
        pc.restartIce();
      }
    };
    
    pc.onconnectionstatechange = () => {
      console.log("[WebRTC] Connection state:", pc.connectionState);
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

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current!);
      });
    }

    return pc;
  }, [roomId]);

  const handleUserConnected = useCallback(async (userId: string) => {
    // Only acknowledge doctors (user_*), ignore other patients
    if (!userId.startsWith("user_")) {
      console.log("[WebRTC] Ignoring connection from non-doctor:", userId);
      return;
    }

    console.log("[WebRTC] Doctor connected:", userId);
    setConnectionStatus("Médico conectado, aguardando chamada...");
    
    // Patient does NOT create offers - they wait for the doctor to send an offer
    // This prevents "glare" situations where both sides try to create offers simultaneously
  }, []);

  // Set theme color for mobile browsers
  useEffect(() => {
    const themeColor = '#1d293d';
    let metaTheme = document.querySelector('meta[name="theme-color"]');
    const originalColor = metaTheme?.getAttribute('content') || '#4a9f91';
    
    if (!metaTheme) {
      metaTheme = document.createElement('meta');
      metaTheme.setAttribute('name', 'theme-color');
      document.head.appendChild(metaTheme);
    }
    metaTheme.setAttribute('content', themeColor);
    
    return () => {
      if (metaTheme) {
        metaTheme.setAttribute('content', originalColor);
      }
    };
  }, []);

  // Check-in the patient and fetch doctor info when they access the video call link
  useEffect(() => {
    if (!roomId) return;
    
    const initialize = async () => {
      // Perform check-in
      try {
        await fetch(`/api/videochamada/${roomId}/checkin`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
        console.log('[Videochamada] Check-in realizado');
      } catch (error) {
        console.error('[Videochamada] Erro no check-in:', error);
      }
      
      // Fetch doctor info
      try {
        const response = await fetch(`/api/videochamada/${roomId}/info`);
        if (response.ok) {
          const data = await response.json();
          setDoctorInfo({
            doctorName: data.doctorName,
            specialty: data.specialty
          });
        }
      } catch (error) {
        console.error('[Videochamada] Erro ao buscar info do médico:', error);
      }
    };
    
    initialize();
  }, [roomId]);

  useEffect(() => {
    if (!roomId) return;
    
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

        setConnectionStatus("Conectando...");
        
        createPeerConnection();

        const socket = io({ transports: ["websocket"] });
        socketRef.current = socket;

        socket.on("connect", () => {
          console.log("[Socket] Patient connected:", userIdRef.current);
          isReadyRef.current = true;
          socket.emit("join-room", roomId, userIdRef.current);
          setConnectionStatus("Aguardando médico...");
        });

        socket.on("user-connected", handleUserConnected);

        socket.on("offer", async (offer: RTCSessionDescriptionInit, fromUserId: string) => {
          // Only accept offers from doctors (user_*)
          if (!fromUserId.startsWith("user_")) {
            console.log("[WebRTC] Ignoring offer from non-doctor:", fromUserId);
            return;
          }

          console.log("[WebRTC] Received offer from doctor:", fromUserId);

          // Always recreate peer connection when receiving a new offer to ensure clean state
          iceCandidateBufferRef.current = [];
          createPeerConnection();
          setRemoteConnected(false);
          
          if (peerConnectionRef.current) {
            try {
              setConnectionStatus("Recebendo chamada do médico...");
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
          // Only accept answers from doctors (user_*)
          if (!fromUserId.startsWith("user_")) {
            console.log("[WebRTC] Ignoring answer from non-doctor:", fromUserId);
            return;
          }

          console.log("[WebRTC] Received answer from doctor:", fromUserId);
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
              console.error("Error adding ICE candidate:", error);
            }
          } else {
            console.log("[WebRTC] Buffering ICE candidate (no remote description yet)");
            iceCandidateBufferRef.current.push(candidate);
          }
        });

        socket.on("user-disconnected", () => {
          setRemoteConnected(false);
          setConnectionStatus("Médico desconectou");
        });

      } catch (error) {
        console.error("Error initializing media:", error);
        setConnectionStatus("Erro ao acessar câmera/microfone. Verifique as permissões.");
      }
    };

    initializeMedia();

    return () => {
      mounted = false;
      localStreamRef.current?.getTracks().forEach(track => track.stop());
      peerConnectionRef.current?.close();
      socketRef.current?.disconnect();
    };
  }, [roomId, createPeerConnection, handleUserConnected, flushIceCandidates]);

  const toggleMute = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        setIsMuted(!audioTrack.enabled);
      }
    }
  };

  const toggleVideo = () => {
    if (localStreamRef.current && hasCamera) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoOff(!videoTrack.enabled);
      }
    }
  };

  const endCall = () => {
    localStreamRef.current?.getTracks().forEach(track => track.stop());
    peerConnectionRef.current?.close();
    socketRef.current?.disconnect();
    setCallEnded(true);
  };

  if (callEnded) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-center text-white">
          <PhoneOff className="w-16 h-16 mx-auto mb-4 text-red-500" />
          <h1 className="text-2xl font-bold mb-2">Chamada encerrada</h1>
          <p className="text-slate-400">Você pode fechar esta janela.</p>
        </div>
      </div>
    );
  }

  if (!roomId) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="text-center text-white">
          <h1 className="text-2xl font-bold mb-2">Link inválido</h1>
          <p className="text-slate-400">O link da videochamada está incorreto.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden" style={{ backgroundColor: '#1d293d' }}>
      {/* Status bar - Fixed */}
      <div className="shrink-0 px-4 py-2 flex items-center justify-between" style={{ backgroundColor: '#1d293d' }}>
        <div className="flex items-center gap-2">
          <div className={cn(
            "w-2 h-2 rounded-full animate-pulse",
            isConnected ? "bg-green-500" : "bg-yellow-500"
          )} />
          <span className="text-white text-sm">{connectionStatus}</span>
        </div>
        <img src={vissmedLogoWhite} alt="Vissmed Pocket" className="h-6" />
      </div>

      {/* Videos side by side - Flexible area */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-1 p-1 overflow-hidden">
        {/* Remote video (doctor/other participant) */}
        <div className="flex-1 min-h-0 relative rounded-lg overflow-hidden bg-slate-800">
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="absolute inset-0 w-full h-full object-contain"
          />
          {!remoteConnected && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-800">
              <Loader2 className="w-12 h-12 text-[#4a9f91] animate-spin mb-4" />
              <p className="text-white text-lg">Aguardando médico...</p>
            </div>
          )}
          <div className="absolute bottom-2 left-2 bg-slate-900/70 rounded px-2 py-1">
            <div className="flex flex-col">
              <span className="text-white text-xs font-medium">
                {doctorInfo?.doctorName || "Médico"}
              </span>
              {doctorInfo?.specialty && (
                <span className="text-slate-300 text-[10px]">{doctorInfo.specialty}</span>
              )}
            </div>
          </div>
        </div>

        {/* Local video (patient/self) */}
        <div className="flex-1 min-h-0 relative rounded-lg overflow-hidden bg-slate-700">
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className={cn(
              "absolute inset-0 w-full h-full object-contain",
              isVideoOff && "hidden"
            )}
          />
          {isVideoOff && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-700 gap-2">
              <User className="w-16 h-16 text-slate-500" />
              {!hasCamera && (
                <span className="text-sm text-slate-400">Câmera não disponível</span>
              )}
            </div>
          )}
          <div className="absolute bottom-2 left-2 bg-slate-900/70 rounded px-2 py-1">
            <span className="text-white text-xs">Você</span>
          </div>
        </div>
      </div>

      <div className="shrink-0 px-6 py-4 flex items-center justify-center gap-4" style={{ backgroundColor: '#1d293d' }}>
        <button
          type="button"
          onClick={toggleMute}
          className={cn(
            "p-4 rounded-full transition-colors",
            isMuted ? "bg-red-500 hover:bg-red-600" : "bg-slate-600 hover:bg-slate-500"
          )}
          title={isMuted ? "Ativar microfone" : "Desativar microfone"}
        >
          {isMuted ? (
            <MicOff className="h-6 w-6 text-white" />
          ) : (
            <Mic className="h-6 w-6 text-white" />
          )}
        </button>

        <button
          type="button"
          onClick={toggleVideo}
          disabled={!hasCamera}
          className={cn(
            "p-4 rounded-full transition-colors",
            !hasCamera ? "bg-slate-700 cursor-not-allowed opacity-50" :
            isVideoOff ? "bg-red-500 hover:bg-red-600" : "bg-slate-600 hover:bg-slate-500"
          )}
          title={!hasCamera ? "Câmera não disponível" : isVideoOff ? "Ativar câmera" : "Desativar câmera"}
        >
          {isVideoOff ? (
            <VideoOff className="h-6 w-6 text-white" />
          ) : (
            <Video className="h-6 w-6 text-white" />
          )}
        </button>

        <button
          type="button"
          onClick={endCall}
          className="p-4 rounded-full bg-red-500 hover:bg-red-600 transition-colors"
          title="Encerrar chamada"
        >
          <PhoneOff className="h-6 w-6 text-white" />
        </button>
      </div>
    </div>
  );
}

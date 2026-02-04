import React, { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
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
  User
} from "lucide-react";

interface VideoCallProps {
  roomId: string;
  patientName: string;
  onClose: () => void;
}

const ICE_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
  ],
};

export default function VideoCall({ roomId, patientName, onClose }: VideoCallProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [remoteConnected, setRemoteConnected] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState("Conectando...");

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const userIdRef = useRef<string>(`user_${Math.random().toString(36).substr(2, 9)}`);

  const createPeerConnection = useCallback(() => {
    const pc = new RTCPeerConnection(ICE_SERVERS);

    pc.onicecandidate = (event) => {
      if (event.candidate && socketRef.current) {
        socketRef.current.emit("ice-candidate", roomId, event.candidate, userIdRef.current);
      }
    };

    pc.ontrack = (event) => {
      if (remoteVideoRef.current && event.streams[0]) {
        remoteVideoRef.current.srcObject = event.streams[0];
        setRemoteConnected(true);
        setConnectionStatus("Conectado");
      }
    };

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === "connected") {
        setIsConnected(true);
        setConnectionStatus("Conectado");
      } else if (pc.iceConnectionState === "disconnected" || pc.iceConnectionState === "failed") {
        setConnectionStatus("Conexão perdida");
        setRemoteConnected(false);
      }
    };

    return pc;
  }, [roomId]);

  const startCall = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });

      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }

      const pc = createPeerConnection();
      peerConnectionRef.current = pc;

      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      setIsConnected(true);
      setConnectionStatus("Aguardando paciente...");
    } catch (error) {
      console.error("Error accessing media devices:", error);
      setConnectionStatus("Erro ao acessar câmera/microfone");
    }
  }, [createPeerConnection]);

  useEffect(() => {
    const socket = io({
      transports: ["websocket"],
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("join-room", roomId, userIdRef.current);
      startCall();
    });

    socket.on("user-connected", async (userId: string) => {
      setConnectionStatus("Paciente conectado, estabelecendo chamada...");
      
      if (peerConnectionRef.current) {
        const offer = await peerConnectionRef.current.createOffer();
        await peerConnectionRef.current.setLocalDescription(offer);
        socket.emit("offer", roomId, offer, userIdRef.current);
      }
    });

    socket.on("offer", async (offer: RTCSessionDescriptionInit, fromUserId: string) => {
      if (!peerConnectionRef.current) {
        await startCall();
      }
      
      if (peerConnectionRef.current) {
        await peerConnectionRef.current.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await peerConnectionRef.current.createAnswer();
        await peerConnectionRef.current.setLocalDescription(answer);
        socket.emit("answer", roomId, answer, userIdRef.current);
      }
    });

    socket.on("answer", async (answer: RTCSessionDescriptionInit, fromUserId: string) => {
      if (peerConnectionRef.current) {
        await peerConnectionRef.current.setRemoteDescription(new RTCSessionDescription(answer));
      }
    });

    socket.on("ice-candidate", async (candidate: RTCIceCandidateInit, fromUserId: string) => {
      if (peerConnectionRef.current) {
        try {
          await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (error) {
          console.error("Error adding ICE candidate:", error);
        }
      }
    });

    socket.on("user-disconnected", (userId: string) => {
      setRemoteConnected(false);
      setConnectionStatus("Paciente desconectado");
    });

    return () => {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (peerConnectionRef.current) {
        peerConnectionRef.current.close();
      }
      socket.disconnect();
    };
  }, [roomId, startCall]);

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
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoOff(!videoTrack.enabled);
      }
    }
  };

  const endCall = () => {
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

  return createPortal(
    <motion.div
      drag={!isExpanded}
      dragMomentum={false}
      dragElastic={0}
      initial={{ opacity: 0, scale: 0.8, x: 0, y: 0 }}
      animate={{ 
        opacity: 1, 
        scale: 1,
        x: 0,
        y: 0,
      }}
      className={cn(
        "fixed bg-slate-900 rounded-2xl shadow-2xl overflow-hidden border-2 border-[#4a9f91]/30",
        isExpanded ? "cursor-default" : "cursor-move"
      )}
      style={{ 
        zIndex: 99999,
        top: isExpanded ? 16 : undefined,
        left: isExpanded ? 16 : undefined,
        right: isExpanded ? 16 : 24,
        bottom: isExpanded ? 16 : 24,
        width: isExpanded ? 'calc(100% - 32px)' : 400,
        height: isExpanded ? 'calc(100% - 32px)' : 300,
      }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
    >
      <div className="relative w-full h-full">
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className={cn(
            "w-full h-full object-cover bg-slate-800",
            !remoteConnected && "hidden"
          )}
        />
        
        {!remoteConnected && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-800">
            <div className="w-20 h-20 rounded-full bg-slate-700 flex items-center justify-center mb-4">
              <User className="w-10 h-10 text-slate-500" />
            </div>
            <p className="text-white text-sm">{connectionStatus}</p>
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
              "w-full h-full object-cover",
              isVideoOff && "hidden"
            )}
          />
          {isVideoOff && (
            <div className="absolute inset-0 flex items-center justify-center bg-slate-700">
              <VideoOff className="w-6 h-6 text-slate-500" />
            </div>
          )}
        </div>

        <div className="absolute top-0 left-0 right-0 z-10 bg-gradient-to-b from-slate-900/90 to-transparent px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className={cn(
                "w-2 h-2 rounded-full animate-pulse",
                isConnected ? "bg-green-500" : "bg-yellow-500"
              )} />
              <span className="text-white text-sm font-medium truncate max-w-[200px]">
                {patientName}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsExpanded(!isExpanded);
                }}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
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
        </div>

        <div className="absolute bottom-0 left-0 right-0 z-10 bg-gradient-to-t from-slate-900/90 to-transparent px-4 py-3">
          <div className="flex items-center justify-center gap-3">
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleMute();
              }}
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
              onClick={(e) => {
                e.stopPropagation();
                toggleVideo();
              }}
              className={cn(
                "p-3 rounded-full transition-colors",
                isVideoOff ? "bg-red-500 hover:bg-red-600" : "bg-white/10 hover:bg-white/20"
              )}
              title={isVideoOff ? "Ativar câmera" : "Desativar câmera"}
            >
              {isVideoOff ? (
                <VideoOff className="h-5 w-5 text-white" />
              ) : (
                <Video className="h-5 w-5 text-white" />
              )}
            </button>

            <button
              onClick={(e) => {
                e.stopPropagation();
                endCall();
              }}
              className="p-3 rounded-full bg-red-500 hover:bg-red-600 transition-colors"
              title="Encerrar chamada"
            >
              <PhoneOff className="h-5 w-5 text-white" />
            </button>
          </div>
        </div>
      </div>
    </motion.div>,
    document.body
  );
}

import React, { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { io, Socket } from "socket.io-client";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import jsPDF from "jspdf";
import { 
  Mic, 
  MicOff, 
  Video, 
  VideoOff, 
  PhoneOff, 
  Maximize2, 
  Minimize2,
  User,
  GripHorizontal,
  FileText,
  Stethoscope,
  Pill,
  FileCheck,
  ChevronLeft,
  ChevronRight,
  Save,
  Loader2,
  Circle,
  Square,
  Download,
  Sparkles,
  Check,
  Brain,
  X
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ConsultationRecording {
  id: string;
  transcription?: string;
  aiSummary?: string;
  aiMainComplaint?: string;
  aiSymptoms?: string[];
  aiDiagnosis?: string;
  aiTreatmentPlan?: string;
  mainComplaint?: string;
  symptoms?: string;
  suggestedDiagnosis?: string;
  suggestedTreatment?: string;
  suggestedPrescriptions?: string;
  suggestedExams?: string;
}

interface VideoCallFormData {
  mainComplaint: string;
  historyPresentIllness: string;
  physicalExamination: string;
  diagnosis: string;
  treatmentPlan: string;
  prescriptions: string;
  examRequests: string;
  returnDate: string;
  observations: string;
  certificateDays: string;
}

interface VideoCallProps {
  roomId: string;
  patientName: string;
  appointmentId?: string;
  onOpenPrescriptionModal?: () => void;
  onOpenRecordingModal?: () => void;
  moduleAiTranscription?: boolean;
  recordingCreditsCount?: number;
  clientId?: string;
  onClose: () => void;
  externalPrescriptions?: string;
  onExpandChange?: (expanded: boolean) => void;
  onFormDataChange?: (data: VideoCallFormData) => void;
  initialFormData?: VideoCallFormData;
  onRemoteStreamReady?: (stream: MediaStream | null) => void;
  children?: React.ReactNode;
  recordingBridgeState?: {
    isRecording: boolean;
    recordingDuration: number;
    audioUrl: string | null;
    isProcessingAI: boolean;
    transcriptionText: string;
    aiResults: any | null;
  };
  onBridgeStartRecording?: () => void;
  onBridgeStopRecording?: () => void;
  doctorTeamMemberId?: string;
  doctorName?: string;
  doctorCrm?: string;
  doctorCrmUf?: string;
}

type MedicalTab = 'anamnese' | 'diagnostico' | 'prescricoes' | 'retorno' | 'atestado';

interface MedicalFormData {
  mainComplaint: string;
  historyPresentIllness: string;
  physicalExamination: string;
  diagnosis: string;
  treatmentPlan: string;
  prescriptions: string;
  examRequests: string;
  returnDate: string;
  observations: string;
  certificateText: string;
  certificateDays: string;
  certificateReason: string;
}

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
    { urls: "stun:stun3.l.google.com:19302" },
    { urls: "stun:stun4.l.google.com:19302" },
  ],
  iceCandidatePoolSize: 10,
};

const TABS: { id: MedicalTab; label: string; icon: React.ReactNode }[] = [
  { id: 'anamnese', label: 'Anamnese', icon: <FileText className="w-4 h-4" /> },
  { id: 'diagnostico', label: 'Diagnóstico', icon: <Stethoscope className="w-4 h-4" /> },
  { id: 'prescricoes', label: 'Prescrições', icon: <Pill className="w-4 h-4" /> },
  { id: 'atestado', label: 'Atestado', icon: <FileCheck className="w-4 h-4" /> },
];

export default function VideoCall({ roomId, patientName, appointmentId, clientId, onClose, onOpenPrescriptionModal, onOpenRecordingModal, moduleAiTranscription, recordingCreditsCount, externalPrescriptions, onExpandChange, onFormDataChange, initialFormData, onRemoteStreamReady, children, recordingBridgeState, onBridgeStartRecording, onBridgeStopRecording, doctorTeamMemberId, doctorName, doctorCrm, doctorCrmUf }: VideoCallProps) {
  const { toast } = useToast();
  const [isExpanded, setIsExpanded] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [remoteConnected, setRemoteConnected] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState("Iniciando mídia...");
  const [pos, setPos] = useState({ x: 100, y: 100 });
  const [hasCamera, setHasCamera] = useState(true);
  
  const [showMedicalPanel, setShowMedicalPanel] = useState(true);
  const [activeTab, setActiveTab] = useState<MedicalTab>('anamnese');
  const [attendanceRecordId, setAttendanceRecordId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  
  const [isRecording, setIsRecording] = useState(false);
  const isRecordingRef = useRef(false);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [isProcessingAI, setIsProcessingAI] = useState(false);
  const [transcriptionText, setTranscriptionText] = useState('');
  const [aiResults, setAiResults] = useState<ConsultationRecording | null>(null);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [atestadoTipo, setAtestadoTipo] = useState<'afastamento' | 'comparecimento'>('afastamento');
  const [showRecordingModal, setShowRecordingModal] = useState(false);
  const [selectedAiFields, setSelectedAiFields] = useState<{
    mainComplaint: boolean;
    symptoms: boolean;
    suggestedDiagnosis: boolean;
    suggestedTreatment: boolean;
    suggestedPrescriptions: boolean;
    suggestedExams: boolean;
  }>({
    mainComplaint: true,
    symptoms: true,
    suggestedDiagnosis: true,
    suggestedTreatment: true,
    suggestedPrescriptions: true,
    suggestedExams: true,
  });
  const [consultaHoraInicio] = useState(() => format(new Date(), 'HH:mm'));
  
  // Only certificateText and certificateReason are local-only (not synced with parent)
  // certificateDays is synced via formData
  const [certificateData, setCertificateData] = useState({
    certificateText: '',
    certificateReason: '',
  });
  
  // Use parent's form data directly (controlled component pattern)
  const formData: MedicalFormData = {
    mainComplaint: initialFormData?.mainComplaint || '',
    historyPresentIllness: initialFormData?.historyPresentIllness || '',
    physicalExamination: initialFormData?.physicalExamination || '',
    diagnosis: initialFormData?.diagnosis || '',
    treatmentPlan: initialFormData?.treatmentPlan || '',
    prescriptions: initialFormData?.prescriptions || '',
    examRequests: initialFormData?.examRequests || '',
    returnDate: initialFormData?.returnDate || '',
    observations: initialFormData?.observations || '',
    certificateDays: initialFormData?.certificateDays || '',
    certificateText: certificateData.certificateText,
    certificateReason: certificateData.certificateReason,
  };

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const userIdRef = useRef<string>(`user_${Math.random().toString(36).substr(2, 9)}`);
  const iceCandidateBufferRef = useRef<RTCIceCandidateInit[]>([]);
  const isReadyRef = useRef<boolean>(false);
  const pendingUserConnectedRef = useRef<string | null>(null);
  const autoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null);
  
  const draggingRef = useRef(false);
  const offsetRef = useRef({ x: 0, y: 0 });
  const formDataRef = useRef(formData);
  const handleUserConnectedRef = useRef<(userId: string) => void>(() => {});
  const handleOfferRef = useRef<(offer: RTCSessionDescriptionInit, fromUserId: string) => void>(() => {});
  const handleAnswerRef = useRef<(answer: RTCSessionDescriptionInit, fromUserId: string) => void>(() => {});
  const handleIceCandidateRef = useRef<(candidate: RTCIceCandidateInit, fromUserId: string) => void>(() => {});
  const saveFormDataRef = useRef<() => void>(() => {});

  // Keep formDataRef updated with latest formData
  useEffect(() => {
    formDataRef.current = formData;
  }, [formData]);

  // Notify parent when video call starts (expanded by default)
  useEffect(() => {
    onExpandChange?.(true);
  }, []);

  useEffect(() => {
    if (!appointmentId) return;

    const fetchOrCreateAttendance = async () => {
      try {
        const response = await fetch(`/api/attendance-records/${appointmentId}`);
        if (response.ok) {
          const record = await response.json();
          setAttendanceRecordId(record.id);
          // Only update form data if we don't have initialFormData with actual values
          const hasInitialData = initialFormData && Object.values(initialFormData).some(v => v && v.trim() !== '');
          if (!hasInitialData) {
            // Notify parent to update form data
            onFormDataChange?.({
              mainComplaint: record.mainComplaint || '',
              historyPresentIllness: record.historyPresentIllness || '',
              physicalExamination: record.physicalExamination || '',
              diagnosis: record.diagnosis || '',
              treatmentPlan: record.treatmentPlan || '',
              prescriptions: record.prescriptions || '',
              examRequests: record.examRequests || '',
              returnDate: record.returnDate || '',
              observations: record.observations || '',
              certificateDays: formData.certificateDays || '',
            });
          }
        } else if (response.status === 404) {
          const createResponse = await fetch('/api/attendance-records', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              appointmentId,
              clientId,
              startedAt: new Date().toISOString(),
            }),
          });
          if (createResponse.ok) {
            const newRecord = await createResponse.json();
            setAttendanceRecordId(newRecord.id);
          }
        }
      } catch (error) {
        console.error('Error fetching/creating attendance record:', error);
      }
    };

    fetchOrCreateAttendance();
  }, [appointmentId, clientId]);

  const { data: recordingCredits, refetch: refetchCredits } = useQuery<{ credits: number }>({
    queryKey: ['recording-credits'],
    queryFn: async () => {
      const res = await fetch('/api/recording-credits');
      if (!res.ok) return { credits: 0 };
      return res.json();
    },
  });

  const { data: clientData } = useQuery({
    queryKey: ['client', clientId],
    queryFn: async () => {
      if (!clientId) return null;
      const res = await fetch(`/api/clients/${clientId}`);
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!clientId,
  });

  const { data: clinicSettings } = useQuery({
    queryKey: ['clinic-settings'],
    queryFn: async () => {
      const res = await fetch('/api/clinic-settings');
      if (!res.ok) return null;
      return res.json();
    },
  });

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const localRecordingStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const durationRecordingRef = useRef(0);
  
  const startRecording = async () => {
    if (!recordingCredits || recordingCredits.credits <= 0) {
      toast({ 
        variant: "destructive", 
        title: "Sem créditos", 
        description: "Você não possui créditos de gravação disponíveis este mês." 
      });
      return;
    }
    
    try {
      // Get local microphone
      const localStream = await navigator.mediaDevices.getUserMedia({ 
        audio: { echoCancellation: true, noiseSuppression: true } 
      });
      localRecordingStreamRef.current = localStream;
      
      // Create AudioContext to mix streams
      const audioContext = new AudioContext({ sampleRate: 48000 });
      audioContextRef.current = audioContext;
      const destination = audioContext.createMediaStreamDestination();
      
      const localSource = audioContext.createMediaStreamSource(localStream);
      const localGain = audioContext.createGain();
      localGain.gain.value = 1.5;
      localSource.connect(localGain);
      localGain.connect(destination);
      
      let hasRemoteAudio = false;
      if (remoteStreamRef.current) {
        const audioTracks = remoteStreamRef.current.getAudioTracks();
        if (audioTracks.length > 0 && audioTracks[0].readyState === 'live') {
          const remoteAudioStream = new MediaStream(audioTracks);
          const remoteSource = audioContext.createMediaStreamSource(remoteAudioStream);
          const remoteGain = audioContext.createGain();
          remoteGain.gain.value = 2.0;
          remoteSource.connect(remoteGain);
          remoteGain.connect(destination);
          hasRemoteAudio = true;
        }
      }
      
      if (!hasRemoteAudio && remoteConnected) {
        toast({ variant: "destructive", title: "Aviso", description: "Áudio do paciente não detectado." });
      }
      
      // Setup MediaRecorder
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') 
        ? 'audio/webm;codecs=opus' : 'audio/webm';
      const mediaRecorder = new MediaRecorder(destination.stream, { mimeType });
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      
      mediaRecorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        localStream.getTracks().forEach(t => t.stop());
        audioContext.close();
        
        if (blob.size < 1000) {
          toast({ variant: "destructive", title: "Erro", description: "Áudio muito curto." });
          return;
        }
        processAudioWithAI(blob, durationRecordingRef.current);
      };
      
      mediaRecorder.start(500);
      setIsRecording(true);
      isRecordingRef.current = true;
      setRecordingDuration(0);
      durationRecordingRef.current = 0;
      
      timerIntervalRef.current = setInterval(() => {
        durationRecordingRef.current += 1;
        setRecordingDuration(durationRecordingRef.current);
      }, 1000);
      
    } catch (error) {
      console.error("[Recording] Error:", error);
      toast({ variant: "destructive", title: "Erro", description: "Não foi possível acessar o microfone." });
    }
  };
  
  const stopRecording = async () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    setIsRecording(false);
    isRecordingRef.current = false;
  };
  
  // Cleanup on unmount
  useEffect(() => {
    return () => {
      // Stop recording if active
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
      // Close audio context
      if (audioContextRef.current) {
        audioContextRef.current.close();
        audioContextRef.current = null;
      }
      // Stop local recording stream
      if (localRecordingStreamRef.current) {
        localRecordingStreamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);
  
  const processAudioWithAI = async (blob: Blob, duration: number) => {
    setIsProcessingAI(true);
    try {
      const formDataUpload = new FormData();
      formDataUpload.append('audio', blob, 'recording.webm');
      if (clientId) {
        formDataUpload.append('clientId', clientId);
      }
      if (appointmentId) {
        formDataUpload.append('appointmentId', appointmentId);
      }
      formDataUpload.append('duration', duration.toString());
      
      const response = await fetch('/api/consultation-recordings/transcribe-audio', {
        method: 'POST',
        body: formDataUpload,
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Falha ao processar áudio');
      }
      
      const result: ConsultationRecording = await response.json();
      
      const creditResponse = await fetch('/api/recording-credits/use', { method: 'POST' });
      if (creditResponse.ok) {
        refetchCredits();
      }
      
      setTranscriptionText(result.transcription || '');
      setAiResults(result);
      
      toast({ title: "Sucesso", description: "Áudio processado pela IA com sucesso!" });
    } catch (error: any) {
      console.error('Error processing audio:', error);
      toast({ variant: "destructive", title: "Erro", description: error.message || "Falha ao processar o áudio." });
    } finally {
      setIsProcessingAI(false);
    }
  };
  
  const applyAiSuggestions = () => {
    const results = recordingBridgeState?.aiResults || aiResults;
    if (!results) return;
    
    const newData: Partial<VideoCallFormData> = {};
    
    if (selectedAiFields.mainComplaint && results.mainComplaint) {
      newData.mainComplaint = results.mainComplaint;
    }
    if (selectedAiFields.symptoms && results.symptoms) {
      newData.historyPresentIllness = results.symptoms;
    }
    if (selectedAiFields.suggestedDiagnosis && results.suggestedDiagnosis) {
      newData.diagnosis = results.suggestedDiagnosis;
    }
    if (selectedAiFields.suggestedTreatment && results.suggestedTreatment) {
      newData.treatmentPlan = results.suggestedTreatment;
    }
    if (selectedAiFields.suggestedPrescriptions && results.suggestedPrescriptions) {
      const current = formData.prescriptions || '';
      newData.prescriptions = current ? `${current}\n${results.suggestedPrescriptions}` : results.suggestedPrescriptions;
    }
    if (selectedAiFields.suggestedExams && results.suggestedExams) {
      const current = formData.examRequests || '';
      newData.examRequests = current ? `${current}\n${results.suggestedExams}` : results.suggestedExams;
    }
    
    if (Object.keys(newData).length > 0) {
      onFormDataChange?.({
        ...formData,
        ...newData,
      });
      saveFormData();
    }
    
    toast({ title: "Aplicado", description: "Sugestões da IA aplicadas ao prontuário." });
    setSelectedAiFields({
      mainComplaint: true,
      symptoms: true,
      suggestedDiagnosis: true,
      suggestedTreatment: true,
      suggestedPrescriptions: true,
      suggestedExams: true,
    });
  };
  
  const resetRecording = () => {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
    setAudioBlob(null);
    setAudioUrl(null);
    setRecordingDuration(0);
    setTranscriptionText('');
    setAiResults(null);
  };

  const persistDocumentAndNotify = async (doc: jsPDF, fileName: string, docType: string, docName: string): Promise<string | undefined> => {
    const pdfBase64 = doc.output('datauristring').split(',')[1];
    
    doc.save(fileName);
    
    let savedDocId: string | undefined;
    if (clientId && appointmentId) {
      try {
        const response = await fetch('/api/medical-documents', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clientId,
            appointmentId,
            name: docName,
            type: docType,
            fileName,
            fileSize: Math.round(pdfBase64.length * 0.75),
            mimeType: 'application/pdf',
            fileData: pdfBase64,
          }),
        });
        if (response.ok) {
          const savedDoc = await response.json();
          savedDocId = savedDoc.id;
        }
      } catch (error) {
        console.error('Error persisting document:', error);
      }
    }
    
    if (socketRef.current) {
      socketRef.current.emit("document-generated", roomId, {
        type: docName,
        name: fileName,
        id: savedDocId,
      });
    }
    
    return savedDocId;
  };

  const generateVerificationCode = () => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  const generateSha256Hash = async (data: string): Promise<string> => {
    const encoder = new TextEncoder();
    const dataBuffer = encoder.encode(data);
    const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  };

  const fetchDoctorSignature = async (teamMemberId: string): Promise<string | null> => {
    try {
      const response = await fetch(`/api/doctor-signatures/${teamMemberId}/active`);
      if (response.ok) {
        const sig = await response.json();
        return sig.signatureData || null;
      }
    } catch (error) {
      console.error('Error fetching doctor signature:', error);
    }
    return null;
  };

  const addSignatureAndSeal = async (
    doc: jsPDF,
    y: number,
    doctorDisplayName: string,
    crm?: string,
    crmUf?: string,
    signatureData?: string | null,
    verificationCode?: string
  ): Promise<number> => {
    const pageWidth = doc.internal.pageSize.getWidth();

    if (signatureData) {
      try {
        const sigWidth = 60;
        const sigHeight = 30;
        doc.addImage(signatureData, 'PNG', pageWidth / 2 - sigWidth / 2, y - sigHeight, sigWidth, sigHeight);
      } catch (e) {
        console.error('Error adding signature image:', e);
      }
    }

    doc.setDrawColor(0);
    doc.line(pageWidth / 2 - 40, y, pageWidth / 2 + 40, y);
    y += 5;
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text("Assinatura Eletrônica", pageWidth / 2, y, { align: "center" });
    y += 6;
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text(doctorDisplayName || '-', pageWidth / 2, y, { align: "center" });
    y += 5;

    if (crm) {
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      const ufText = crmUf ? `/${crmUf}` : '';
      doc.text(`CRM: ${crm}${ufText}`, pageWidth / 2, y, { align: "center" });
      y += 5;
    }

    if (verificationCode) {
      y += 10;
      doc.setDrawColor(100);
      doc.setLineWidth(0.3);
      const sealWidth = 170;
      const sealX = pageWidth / 2 - sealWidth / 2;
      doc.roundedRect(sealX, y, sealWidth, 22, 2, 2);

      y += 6;
      doc.setFontSize(7);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(80);
      doc.text("DOCUMENTO ASSINADO ELETRONICAMENTE", pageWidth / 2, y, { align: "center" });
      y += 4;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.5);
      doc.text(`Código de Verificação: ${verificationCode}`, pageWidth / 2, y, { align: "center" });
      y += 3.5;
      doc.text(`Assinado em: ${format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}`, pageWidth / 2, y, { align: "center" });
      y += 3.5;
      doc.text(`Verifique a autenticidade em: ${window.location.origin}/verificar-assinatura`, pageWidth / 2, y, { align: "center" });
      doc.setTextColor(0);
    }

    return y + 10;
  };

  const registerSignedDocument = async (params: {
    medicalDocumentId?: string;
    teamMemberId: string;
    doctorName: string;
    crm?: string;
    crmUf?: string;
    patientName?: string;
    documentType: string;
    pdfBase64: string;
    verificationCode: string;
  }) => {
    try {
      const hash = await generateSha256Hash(params.pdfBase64);
      await fetch("/api/signed-documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          medicalDocumentId: params.medicalDocumentId || null,
          teamMemberId: params.teamMemberId,
          doctorName: params.doctorName,
          crm: params.crm || null,
          crmUf: params.crmUf || null,
          patientName: params.patientName || null,
          documentType: params.documentType,
          hashSha256: hash,
          verificationCode: params.verificationCode,
          signatureProvider: 'internal',
          signatureLevel: 'simple',
        }),
      });
    } catch (error) {
      console.error('Error registering signed document:', error);
    }
  };

  const generateAtestadoPDF = async () => {
    if (!clientData) {
      toast({ variant: "destructive", title: "Erro", description: "Dados do paciente não disponíveis." });
      return;
    }
    
    setIsGeneratingPDF(true);
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 20;
      let y = 40;
      
      const isComparecimento = atestadoTipo === 'comparecimento';
      const titulo = isComparecimento ? "ATESTADO DE COMPARECIMENTO" : "ATESTADO MÉDICO";
      
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text(titulo, pageWidth / 2, y, { align: 'center' });
      y += 20;
      
      doc.setDrawColor(0);
      doc.line(margin, y, pageWidth - margin, y);
      y += 15;
      
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      
      doc.text(`Paciente: ${clientData.fullName || patientName}`, margin, y);
      y += 7;
      doc.text(`CPF: ${clientData.cpf || '-'}`, margin, y);
      y += 15;
      
      doc.setDrawColor(200);
      doc.line(margin, y, pageWidth - margin, y);
      y += 15;
      
      const days = parseInt(formData.certificateDays) || 1;
      const currentDate = format(new Date(), "dd/MM/yyyy");
      
      let mainText: string;
      if (isComparecimento) {
        const horaFim = format(new Date(), 'HH:mm');
        const horaTexto = `das ${consultaHoraInicio} às ${horaFim}`;
        mainText = `Atesto para os devidos fins que o(a) Sr(a). ${(clientData.fullName || patientName).toUpperCase()} compareceu a esta unidade de saúde no dia ${currentDate} ${horaTexto}, para consulta médica.`;
      } else {
        mainText = `Atesto para os devidos fins que o(a) Sr(a). ${(clientData.fullName || patientName).toUpperCase()} necessita de afastamento de suas atividades por ${days} dia${days > 1 ? 's' : ''}, a partir de ${currentDate}, por motivos de saúde.`;
      }
      
      const splitText = doc.splitTextToSize(mainText, pageWidth - margin * 2);
      doc.text(splitText, margin, y);
      y += splitText.length * 7 + 10;
      
      if (!isComparecimento && formData.certificateReason?.trim()) {
        doc.text(`CID: ${formData.certificateReason}`, margin, y);
        y += 10;
      }
      
      y += 20;
      
      doc.text(`Data: ${format(new Date(), "dd/MM/yyyy")}`, margin, y);
      y += 30;
      
      const signatureData = doctorTeamMemberId ? await fetchDoctorSignature(doctorTeamMemberId) : null;
      const verificationCode = generateVerificationCode();

      y += 30;
      y = await addSignatureAndSeal(doc, y, doctorName || patientName, doctorCrm, doctorCrmUf, signatureData, verificationCode);
      
      const pdfBase64ForSign = doc.output('datauristring').split(',')[1];
      
      const tipoLabel = isComparecimento ? 'comparecimento' : 'afastamento';
      const fileName = `atestado_${tipoLabel}_${patientName.replace(/\s+/g, '_')}_${format(new Date(), 'ddMMyyyy')}.pdf`;
      const docName = isComparecimento ? 'Atestado de Comparecimento' : 'Atestado Médico';
      const savedDocId = await persistDocumentAndNotify(doc, fileName, 'certificate', docName);
      
      if (doctorTeamMemberId) {
        await registerSignedDocument({
          medicalDocumentId: savedDocId,
          teamMemberId: doctorTeamMemberId,
          doctorName: doctorName || patientName,
          crm: doctorCrm,
          crmUf: doctorCrmUf,
          patientName: clientData.fullName || patientName,
          documentType: 'certificate',
          pdfBase64: pdfBase64ForSign,
          verificationCode,
        });
      }
      
      toast({ title: "Sucesso", description: `Atestado de ${isComparecimento ? 'comparecimento' : 'afastamento'} gerado!` });
    } catch (error) {
      console.error('Erro ao gerar atestado PDF:', error);
      toast({ variant: "destructive", title: "Erro", description: "Falha ao gerar o atestado PDF." });
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const generateExamRequestPDF = async () => {
    if (!clientData) {
      toast({ variant: "destructive", title: "Erro", description: "Dados do paciente não disponíveis." });
      return;
    }
    if (!formData.examRequests?.trim()) {
      toast({ variant: "destructive", title: "Erro", description: "Nenhum exame solicitado para gerar." });
      return;
    }
    
    setIsGeneratingPDF(true);
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 20;
      let y = 40;
      
      doc.setFontSize(14);
      doc.setFont("helvetica", "bold");
      doc.text("SOLICITAÇÃO DE EXAMES", pageWidth / 2, y, { align: "center" });
      y += 20;
      
      doc.setDrawColor(0);
      doc.line(margin, y, pageWidth - margin, y);
      y += 15;
      
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      
      doc.text(`Paciente: ${clientData.fullName || patientName}`, margin, y);
      y += 7;
      doc.text(`CPF: ${clientData.cpf || '-'}`, margin, y);
      y += 15;
      
      doc.setDrawColor(200);
      doc.line(margin, y, pageWidth - margin, y);
      y += 15;
      
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text("Solicito a realização dos seguintes exames:", margin, y);
      y += 10;
      
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      
      const examLines = formData.examRequests.split('\n');
      let examNumber = 1;
      examLines.forEach((line) => {
        if (line.trim()) {
          const cleanLine = line.trim().replace(/^\d+[\.\)]\s*/, '');
          const splitLine = doc.splitTextToSize(`${examNumber}. ${cleanLine}`, pageWidth - margin * 2);
          doc.text(splitLine, margin, y);
          y += splitLine.length * 7 + 5;
          examNumber++;
        }
      });
      
      y += 10;
      
      doc.setFontSize(9);
      doc.setFont("helvetica", "italic");
      doc.text("Indicação clínica: Avaliação diagnóstica conforme anamnese.", margin, y);
      y += 20;
      
      const currentDate = format(new Date(), "dd/MM/yyyy");
      doc.setFont("helvetica", "normal");
      doc.text(`Data: ${currentDate}`, margin, y);
      y += 30;
      
      const signatureData = doctorTeamMemberId ? await fetchDoctorSignature(doctorTeamMemberId) : null;
      const verificationCode = generateVerificationCode();

      y += 30;
      y = await addSignatureAndSeal(doc, y, doctorName || patientName, doctorCrm, doctorCrmUf, signatureData, verificationCode);
      
      const pdfBase64ForSign = doc.output('datauristring').split(',')[1];
      
      const fileName = `solicitacao_exames_${patientName.replace(/\s+/g, '_')}_${format(new Date(), 'ddMMyyyy')}.pdf`;
      const savedDocId = await persistDocumentAndNotify(doc, fileName, 'exam', 'Solicitação de Exames');
      
      if (doctorTeamMemberId) {
        await registerSignedDocument({
          medicalDocumentId: savedDocId,
          teamMemberId: doctorTeamMemberId,
          doctorName: doctorName || patientName,
          crm: doctorCrm,
          crmUf: doctorCrmUf,
          patientName: clientData.fullName || patientName,
          documentType: 'exam',
          pdfBase64: pdfBase64ForSign,
          verificationCode,
        });
      }
      
      toast({ title: "Sucesso", description: "Solicitação de exames PDF gerada com sucesso!" });
    } catch (error) {
      console.error('Erro ao gerar solicitação de exames PDF:', error);
      toast({ variant: "destructive", title: "Erro", description: "Falha ao gerar a solicitação de exames PDF." });
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const saveFormData = useCallback(async () => {
    if (!attendanceRecordId) return;

    const currentFormData = formDataRef.current;
    setIsSaving(true);
    try {
      await fetch(`/api/attendance-records/${attendanceRecordId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mainComplaint: currentFormData.mainComplaint,
          historyPresentIllness: currentFormData.historyPresentIllness,
          physicalExamination: currentFormData.physicalExamination,
          diagnosis: currentFormData.diagnosis,
          treatmentPlan: currentFormData.treatmentPlan,
          prescriptions: currentFormData.prescriptions,
          examRequests: currentFormData.examRequests,
          returnDate: currentFormData.returnDate,
          observations: currentFormData.observations,
        }),
      });
      setLastSaved(new Date());
    } catch (error) {
      console.error('Error saving attendance record:', error);
      toast({ title: "Erro ao salvar", description: "Não foi possível salvar os dados", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  }, [attendanceRecordId, toast]);

  const handleFieldChange = useCallback((field: keyof MedicalFormData, value: string) => {
    // Handle certificate text and reason locally (not synced with parent)
    if (field === 'certificateText' || field === 'certificateReason') {
      setCertificateData(prev => ({ ...prev, [field]: value }));
      return;
    }
    
    // For medical form fields (including certificateDays), notify parent immediately
    const newData = { ...formData, [field]: value };
    onFormDataChange?.({
      mainComplaint: newData.mainComplaint,
      historyPresentIllness: newData.historyPresentIllness,
      physicalExamination: newData.physicalExamination,
      diagnosis: newData.diagnosis,
      treatmentPlan: newData.treatmentPlan,
      prescriptions: newData.prescriptions,
      examRequests: newData.examRequests,
      returnDate: newData.returnDate,
      observations: newData.observations,
      certificateDays: newData.certificateDays,
    });
    
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }
    autoSaveTimeoutRef.current = setTimeout(() => {
      saveFormData();
    }, 2000);
  }, [saveFormData, onFormDataChange, formData]);

  useEffect(() => {
    return () => {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
      }
    };
  }, []);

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
        remoteStreamRef.current = event.streams[0];
        setRemoteConnected(true);
        setConnectionStatus("Conectado");
        onRemoteStreamReady?.(event.streams[0]);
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
        setTimeout(() => {
          if (peerConnectionRef.current?.iceConnectionState === "disconnected") {
            console.log("[WebRTC] Attempting ICE restart");
            peerConnectionRef.current.restartIce();
          }
        }, 2000);
      } else if (state === "failed") {
        setConnectionStatus("Falha na conexão, tentando novamente...");
        setRemoteConnected(false);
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
    if (!userId.startsWith('patient_')) {
      console.log("[WebRTC] Ignoring non-patient connection:", userId);
      return;
    }

    if (!isReadyRef.current) {
      console.log("[WebRTC] Not ready yet, queuing user connection:", userId);
      pendingUserConnectedRef.current = userId;
      return;
    }

    console.log("[WebRTC] Patient connected, creating offer for:", userId);
    
    const pc = createPeerConnection();
    
    try {
      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      });
      await pc.setLocalDescription(offer);
      socketRef.current?.emit("offer", roomId, offer, userIdRef.current);
      setConnectionStatus("Conectando com paciente...");
    } catch (error) {
      console.error("[WebRTC] Error creating offer:", error);
    }
  }, [roomId, createPeerConnection]);

  const handleOffer = useCallback(async (offer: RTCSessionDescriptionInit, fromUserId: string) => {
    if (!fromUserId.startsWith('patient_')) {
      console.log("[WebRTC] Ignoring offer from non-patient:", fromUserId);
      return;
    }

    console.log("[WebRTC] Received offer from patient:", fromUserId);
    
    const pc = createPeerConnection();
    
    try {
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      await flushIceCandidates();
      
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socketRef.current?.emit("answer", roomId, answer, userIdRef.current);
      setConnectionStatus("Conectando...");
    } catch (error) {
      console.error("[WebRTC] Error handling offer:", error);
    }
  }, [roomId, createPeerConnection, flushIceCandidates]);

  const handleAnswer = useCallback(async (answer: RTCSessionDescriptionInit, fromUserId: string) => {
    if (!fromUserId.startsWith('patient_')) {
      console.log("[WebRTC] Ignoring answer from non-patient:", fromUserId);
      return;
    }

    console.log("[WebRTC] Received answer from patient:", fromUserId);
    
    if (!peerConnectionRef.current) return;
    
    try {
      await peerConnectionRef.current.setRemoteDescription(new RTCSessionDescription(answer));
      await flushIceCandidates();
    } catch (error) {
      console.error("[WebRTC] Error handling answer:", error);
    }
  }, [flushIceCandidates]);

  useEffect(() => { handleUserConnectedRef.current = handleUserConnected; }, [handleUserConnected]);
  useEffect(() => { handleOfferRef.current = handleOffer; }, [handleOffer]);
  useEffect(() => { handleAnswerRef.current = handleAnswer; }, [handleAnswer]);

  const handleIceCandidate = useCallback(async (candidate: RTCIceCandidateInit, fromUserId: string) => {
    if (!fromUserId.startsWith('patient_')) {
      return;
    }

    console.log("[WebRTC] Received ICE candidate from patient:", fromUserId);

    if (!peerConnectionRef.current?.remoteDescription) {
      console.log("[WebRTC] Buffering ICE candidate (no remote description yet)");
      iceCandidateBufferRef.current.push(candidate);
      return;
    }

    try {
      await peerConnectionRef.current.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (error) {
      console.warn("[WebRTC] Error adding ICE candidate:", error);
    }
  }, []);

  useEffect(() => { handleIceCandidateRef.current = handleIceCandidate; }, [handleIceCandidate]);
  useEffect(() => { saveFormDataRef.current = saveFormData; }, [saveFormData]);

  useEffect(() => {
    const initMedia = async () => {
      try {
        let stream: MediaStream;
        
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: true,
          });
          setHasCamera(true);
        } catch (videoError) {
          console.warn("[WebRTC] Camera not available, trying audio only:", videoError);
          stream = await navigator.mediaDevices.getUserMedia({
            video: false,
            audio: true,
          });
          setHasCamera(false);
          setIsVideoOff(true);
        }

        localStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }
        setConnectionStatus("Aguardando paciente...");

        const socket = io({ transports: ["websocket", "polling"] });
        socketRef.current = socket;

        socket.on("connect", () => {
          console.log("[Socket] Connected as:", userIdRef.current);
          socket.emit("join-room", roomId, userIdRef.current);
          isReadyRef.current = true;
          
          if (pendingUserConnectedRef.current) {
            handleUserConnectedRef.current(pendingUserConnectedRef.current);
            pendingUserConnectedRef.current = null;
          }
        });

        socket.on("user-connected", (userId: string) => handleUserConnectedRef.current(userId));
        socket.on("offer", (offer: RTCSessionDescriptionInit, fromUserId: string) => handleOfferRef.current(offer, fromUserId));
        socket.on("answer", (answer: RTCSessionDescriptionInit, fromUserId: string) => handleAnswerRef.current(answer, fromUserId));
        socket.on("ice-candidate", (candidate: RTCIceCandidateInit, fromUserId: string) => handleIceCandidateRef.current(candidate, fromUserId));

        socket.on("user-disconnected", (userId: string) => {
          if (userId.startsWith('patient_')) {
            console.log("[WebRTC] Patient disconnected:", userId);
            setRemoteConnected(false);
            setConnectionStatus("Paciente desconectou");
          }
        });

      } catch (error) {
        console.error("[WebRTC] Error accessing media devices:", error);
        setConnectionStatus("Erro ao acessar câmera/microfone");
      }
    };

    initMedia();

    return () => {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
      }
      saveFormDataRef.current();
      
      localStreamRef.current?.getTracks().forEach(track => track.stop());
      peerConnectionRef.current?.close();
      socketRef.current?.disconnect();
    };
  }, [roomId]);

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
    if (!hasCamera) return;
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        setIsVideoOff(!videoTrack.enabled);
      }
    }
  };

  const toggleExpand = (e: React.MouseEvent) => {
    e.stopPropagation();
    const newExpanded = !isExpanded;
    setIsExpanded(newExpanded);
    onExpandChange?.(newExpanded);
  };

  const endCall = async () => {
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }
    await saveFormData();
    
    onRemoteStreamReady?.(null);
    localStreamRef.current?.getTracks().forEach(track => track.stop());
    peerConnectionRef.current?.close();
    socketRef.current?.disconnect();
    onClose();
  };

  const containerStyle: React.CSSProperties = isExpanded
    ? {
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 2147483647,
        pointerEvents: 'auto',
        isolation: 'isolate',
        borderRadius: 0,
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

  const renderTabContent = () => {
    switch (activeTab) {
      case 'anamnese':
        return (
          <div className="space-y-4">
            <div>
              <Label className="text-slate-300 text-sm">Queixa Principal</Label>
              <Textarea
                value={formData.mainComplaint}
                onChange={(e) => handleFieldChange('mainComplaint', e.target.value)}
                placeholder="Descreva a queixa principal do paciente..."
                className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[80px] resize-none"
              />
            </div>
            <div>
              <Label className="text-slate-300 text-sm">História da Doença Atual</Label>
              <Textarea
                value={formData.historyPresentIllness}
                onChange={(e) => handleFieldChange('historyPresentIllness', e.target.value)}
                placeholder="Descreva a história da doença atual..."
                className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[100px] resize-none"
              />
            </div>
          </div>
        );
      case 'diagnostico':
        return (
          <div className="space-y-4">
            <div>
              <Label className="text-slate-300 text-sm">Diagnóstico</Label>
              <Textarea
                value={formData.diagnosis}
                onChange={(e) => handleFieldChange('diagnosis', e.target.value)}
                placeholder="Diagnóstico ou hipótese diagnóstica..."
                className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[120px] resize-none"
              />
            </div>
            <div>
              <Label className="text-slate-300 text-sm">Plano de Tratamento</Label>
              <Textarea
                value={formData.treatmentPlan}
                onChange={(e) => handleFieldChange('treatmentPlan', e.target.value)}
                placeholder="Descreva o plano de tratamento..."
                className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[100px] resize-none"
              />
            </div>
          </div>
        );
      case 'prescricoes':
        return (
          <div className="space-y-6">
            <div>
              <Label className="text-slate-300 text-sm mb-3 block">Prescrições</Label>
              <Textarea
                value={formData.prescriptions}
                onChange={(e) => handleFieldChange('prescriptions', e.target.value)}
                placeholder="Liste as prescrições médicas..."
                className="bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[150px] resize-none"
              />
              {formData.prescriptions?.trim() && (
                <Button
                  size="sm"
                  onClick={async () => {
                    if (!clientData) {
                      toast({ variant: "destructive", title: "Erro", description: "Dados do paciente não disponíveis." });
                      return;
                    }
                    setIsGeneratingPDF(true);
                    try {
                      const doc = new jsPDF();
                      const pageWidth = doc.internal.pageSize.getWidth();
                      const margin = 20;
                      let y = 25;
                      
                      if (clinicSettings) {
                        doc.setFontSize(12);
                        doc.setFont("helvetica", "bold");
                        doc.text(clinicSettings.name || '', pageWidth / 2, y, { align: "center" });
                        y += 5;
                        doc.setFontSize(8);
                        doc.setFont("helvetica", "normal");
                        const addr = [clinicSettings.address, clinicSettings.addressNumber ? `Nº ${clinicSettings.addressNumber}` : null, clinicSettings.city, clinicSettings.state].filter(Boolean).join(', ');
                        if (addr) { doc.text(addr, pageWidth / 2, y, { align: "center" }); y += 4; }
                        if (clinicSettings.phone) { doc.text(`Tel: ${clinicSettings.phone}`, pageWidth / 2, y, { align: "center" }); y += 4; }
                        y += 6;
                      }
                      
                      doc.setFontSize(13);
                      doc.setFont("helvetica", "bold");
                      doc.text("RECEITA SIMPLES", pageWidth / 2, y, { align: "center" });
                      y += 12;
                      doc.setDrawColor(0);
                      doc.line(margin, y, pageWidth - margin, y);
                      y += 10;
                      
                      doc.setFontSize(10);
                      doc.setFont("helvetica", "normal");
                      doc.text(`Paciente: ${clientData.fullName || patientName}`, margin, y);
                      y += 7;
                      doc.text(`CPF: ${clientData.cpf || '-'}`, margin, y);
                      y += 12;
                      doc.setDrawColor(200);
                      doc.line(margin, y, pageWidth - margin, y);
                      y += 10;
                      
                      doc.setFont("helvetica", "bold");
                      doc.text("PRESCRIÇÃO:", margin, y);
                      y += 10;
                      doc.setFont("helvetica", "normal");
                      
                      const lines = formData.prescriptions.split('\n');
                      let num = 1;
                      lines.forEach((line) => {
                        if (line.trim()) {
                          const clean = line.trim().replace(/^\d+[\.\)]\s*/, '');
                          const split = doc.splitTextToSize(`${num}. ${clean}`, pageWidth - margin * 2);
                          doc.text(split, margin, y);
                          y += split.length * 6 + 4;
                          num++;
                          if (y > 240) { doc.addPage(); y = 30; }
                        }
                      });
                      
                      y += 15;
                      const currentDate = format(new Date(), "dd/MM/yyyy");
                      doc.text(`Data: ${currentDate}`, margin, y);
                      y += 30;
                      doc.setDrawColor(0);
                      doc.line(pageWidth / 2 - 40, y, pageWidth / 2 + 40, y);
                      y += 5;
                      doc.setFontSize(9);
                      doc.text("Assinatura e Carimbo do Médico(a)", pageWidth / 2, y, { align: "center" });
                      
                      const fileName = `receita_${patientName.replace(/\s+/g, '_')}_${format(new Date(), 'ddMMyyyy')}.pdf`;
                      const pdfBase64 = doc.output('datauristring').split(',')[1];
                      doc.save(fileName);
                      
                      let savedDocId: string | undefined;
                      if (clientId && appointmentId) {
                        try {
                          const resp = await fetch('/api/medical-documents', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              clientId,
                              appointmentId,
                              name: 'Receita Simples',
                              type: 'prescription',
                              fileName,
                              fileSize: Math.round(pdfBase64.length * 0.75),
                              mimeType: 'application/pdf',
                              fileData: pdfBase64,
                            }),
                          });
                          if (resp.ok) {
                            const savedDoc = await resp.json();
                            savedDocId = savedDoc.id;
                          }
                        } catch (error) {
                          console.error('Error persisting prescription:', error);
                        }
                      }
                      
                      if (socketRef.current) {
                        socketRef.current.emit("document-generated", roomId, {
                          type: 'Receita Simples',
                          name: fileName,
                          id: savedDocId,
                        });
                      }
                      
                      toast({ title: "Sucesso", description: "Receita simples PDF gerada!" });
                    } catch (error) {
                      console.error('Error generating prescription PDF:', error);
                      toast({ variant: "destructive", title: "Erro", description: "Falha ao gerar a receita PDF." });
                    } finally {
                      setIsGeneratingPDF(false);
                    }
                  }}
                  disabled={isGeneratingPDF}
                  className="w-full rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white text-xs h-8 mt-2"
                >
                  {isGeneratingPDF ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Download className="h-3 w-3 mr-1" />}
                  Gerar Receita PDF
                </Button>
              )}
            </div>
            <div>
              <Label className="text-slate-300 text-sm mb-3 block">Solicitação de Exames</Label>
              <Textarea
                value={formData.examRequests}
                onChange={(e) => handleFieldChange('examRequests', e.target.value)}
                placeholder="Liste os exames solicitados..."
                className="bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[100px] resize-none"
              />
              {formData.examRequests?.trim() && (
                <Button
                  size="sm"
                  onClick={generateExamRequestPDF}
                  disabled={isGeneratingPDF}
                  className="w-full rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white text-xs h-8 mt-2"
                >
                  {isGeneratingPDF ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Download className="h-3 w-3 mr-1" />}
                  Gerar Solicitação de Exames PDF
                </Button>
              )}
            </div>
          </div>
        );
      case 'atestado':
        return (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setAtestadoTipo('afastamento')}
                className={cn(
                  "h-7 text-xs rounded-full px-3",
                  atestadoTipo === 'afastamento' 
                    ? "bg-white text-slate-900 border-white hover:bg-white/90" 
                    : "bg-transparent border-white text-white hover:bg-white/10"
                )}
              >
                Afastamento
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setAtestadoTipo('comparecimento')}
                className={cn(
                  "h-7 text-xs rounded-full px-3",
                  atestadoTipo === 'comparecimento' 
                    ? "bg-white text-slate-900 border-white hover:bg-white/90" 
                    : "bg-transparent border-white text-white hover:bg-white/10"
                )}
              >
                Comparecimento
              </Button>
            </div>
            
            {atestadoTipo === 'afastamento' ? (
              <>
                <div className="flex gap-3">
                  <div className="flex-1">
                    <Label className="text-slate-300 text-sm">Dias de Afastamento</Label>
                    <Input
                      type="number"
                      value={formData.certificateDays}
                      onChange={(e) => handleFieldChange('certificateDays', e.target.value)}
                      placeholder="Número de dias"
                      className="mt-1 bg-slate-700/50 border-slate-600 text-white"
                    />
                  </div>
                  <div className="flex-1">
                    <Label className="text-slate-300 text-sm">CID (opcional)</Label>
                    <Input
                      value={formData.certificateReason}
                      onChange={(e) => handleFieldChange('certificateReason', e.target.value)}
                      placeholder="Ex: Z00.0"
                      className="mt-1 bg-slate-700/50 border-slate-600 text-white"
                    />
                  </div>
                </div>
              </>
            ) : (
              <div className="p-3 bg-slate-700/30 rounded-lg border border-slate-600">
                <p className="text-xs text-slate-400 mb-1">Horários (automáticos)</p>
                <p className="text-sm text-white">
                  Início: <span className="font-mono">{consultaHoraInicio}</span> • 
                  Fim: <span className="font-mono text-slate-400">(ao gerar)</span>
                </p>
              </div>
            )}
            <Button
              size="sm"
              onClick={generateAtestadoPDF}
              disabled={isGeneratingPDF || (!formData.certificateDays && atestadoTipo === 'afastamento')}
              className="w-full rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white text-xs h-8 mt-4"
            >
              {isGeneratingPDF ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Download className="h-3 w-3 mr-1" />}
              Gerar {atestadoTipo === 'comparecimento' ? 'Atestado de Comparecimento' : 'Atestado Médico'} PDF
            </Button>
          </div>
        );
    }
  };

  return createPortal(
    <div
      className={cn(
        "video-call-window bg-slate-900 shadow-2xl overflow-hidden border-2 border-[#4a9f91]/30",
        !isExpanded && "rounded-2xl"
      )}
      style={containerStyle}
      onClick={stopPropagation}
      onMouseDown={stopPropagation}
      onPointerDown={stopPropagation}
    >
      <div className="relative w-full h-full flex">
        <div className={cn(
          "relative flex-1 flex flex-col",
          isExpanded && showMedicalPanel && "w-1/2"
        )}>
          <div className="flex-1 relative" style={{ isolation: 'isolate' }}>
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={cn(
                "absolute inset-0 w-full h-full object-contain bg-slate-800",
                !remoteConnected && "hidden"
              )}
              style={{ zIndex: 1 }}
            />
            
            {!remoteConnected && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-800" style={{ zIndex: 2 }}>
                <div className="w-20 h-20 rounded-full bg-slate-700 flex items-center justify-center mb-4">
                  <User className="w-10 h-10 text-slate-500" />
                </div>
                <p className="text-white text-sm text-center px-4">{connectionStatus}</p>
              </div>
            )}

            {/* Doctor's thumbnail - positioned absolutely with high z-index in isolated stacking context */}
            <div 
              className={cn(
                "bg-slate-700 rounded-lg overflow-hidden border-2 border-[#4a9f91] shadow-2xl",
                isExpanded ? "w-48 h-36" : "w-28 h-24"
              )}
              style={{ 
                position: 'absolute',
                bottom: isExpanded ? '80px' : '60px',
                right: isExpanded ? '16px' : '12px',
                zIndex: 100
              }}
            >
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className={cn(
                  "w-full h-full object-cover bg-slate-700",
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
              <div className="flex items-center gap-2 pointer-events-auto">
                {isExpanded && appointmentId && (
                  <button
                    type="button"
                    onClick={() => setShowMedicalPanel(!showMedicalPanel)}
                    className={cn(
                      "p-2 rounded-full transition-colors",
                      showMedicalPanel ? "bg-[#4a9f91] hover:bg-[#5cc4b3]" : "bg-white/10 hover:bg-white/20"
                    )}
                    title={showMedicalPanel ? "Ocultar prontuário" : "Mostrar prontuário"}
                  >
                    <FileText className="h-4 w-4 text-white" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleExpand}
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

              {moduleAiTranscription !== false && (
                <button
                  type="button"
                  onClick={() => setShowRecordingModal(true)}
                  className={cn(
                    "p-3 rounded-full transition-colors relative",
                    recordingBridgeState?.isRecording 
                      ? "bg-red-500/80 hover:bg-red-500" 
                      : "bg-white/10 hover:bg-white/20"
                  )}
                  title="Gravar Consulta"
                  data-testid="button-open-recording-modal"
                >
                  <Circle className={cn(
                    "h-5 w-5",
                    recordingBridgeState?.isRecording 
                      ? "text-white fill-white animate-pulse" 
                      : "text-red-400 fill-red-400"
                  )} />
                  {typeof recordingCreditsCount === 'number' && !recordingBridgeState?.isRecording && (
                    <span className="absolute -top-1 -right-1 bg-[#4a9f91] text-white text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                      {recordingCreditsCount}
                    </span>
                  )}
                </button>
              )}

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

        {isExpanded && showMedicalPanel && appointmentId && (
          <div className="w-1/2 bg-slate-800 border-l border-slate-700 flex flex-col h-full">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700 bg-slate-800/80">
              <div className="flex items-center gap-2">
                <Stethoscope className="w-5 h-5 text-[#4a9f91]" />
                <span className="text-white font-medium">Prontuário</span>
              </div>
              <div className="flex items-center gap-2">
                {isSaving ? (
                  <div className="flex items-center gap-1 text-slate-400 text-xs">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>Salvando...</span>
                  </div>
                ) : lastSaved ? (
                  <span className="text-slate-500 text-xs">
                    Salvo às {lastSaved.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                ) : null}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={saveFormData}
                  disabled={isSaving}
                  className="h-7 px-2 text-slate-400 hover:text-white hover:bg-slate-700"
                >
                  <Save className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <div className="flex border-b border-slate-700 bg-slate-800/50 overflow-x-auto">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium whitespace-nowrap transition-colors",
                    activeTab === tab.id
                      ? "text-[#4a9f91] border-b-2 border-[#4a9f91] bg-slate-700/30"
                      : "text-slate-400 hover:text-white hover:bg-slate-700/20"
                  )}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {renderTabContent()}
            </div>
          </div>
        )}
      </div>
      {showRecordingModal && (
        <div 
          className="absolute inset-0 bg-black/60 recording-modal-overlay-animate-in"
          style={{ zIndex: 500 }}
          onClick={() => setShowRecordingModal(false)}
        >
          <div 
            className="absolute top-1/2 left-1/2 w-[90%] max-w-[440px] max-h-[80vh] bg-slate-800 rounded-2xl border border-slate-600 shadow-2xl overflow-hidden recording-modal-animate-in flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-slate-700">
              <div className="flex items-center gap-2">
                <Mic className="w-5 h-5 text-red-400" />
                <div>
                  <h3 className="text-white font-semibold text-sm">Gravação da Consulta</h3>
                  <p className="text-slate-400 text-xs">IA transcrição e análise</p>
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {!recordingBridgeState ? (
                <div className="flex flex-col items-center justify-center py-8 space-y-4">
                  <Loader2 className="h-8 w-8 text-[#4a9f91] animate-spin" />
                  <span className="text-sm text-slate-300">Conectando...</span>
                </div>
              ) : (
              <>
              {!recordingBridgeState.isRecording && !recordingBridgeState.audioUrl && !recordingBridgeState.isProcessingAI && !recordingBridgeState.transcriptionText && (
                <div className="flex flex-col items-center py-8">
                  <div className="w-20 h-20 rounded-full bg-red-500/10 flex items-center justify-center mb-4 border-2 border-red-500/30">
                    <Mic className="w-8 h-8 text-red-400" />
                  </div>
                  <p className="text-slate-300 text-sm text-center mb-2">
                    Grave a consulta para transcrição automática e análise por IA
                  </p>
                  <p className="text-slate-500 text-xs text-center mb-6">
                    O áudio será processado pela IA para extrair informações clínicas
                  </p>
                  <button
                    type="button"
                    onClick={() => onBridgeStartRecording?.()}
                    className="flex items-center gap-2 px-6 py-3 bg-red-500 hover:bg-red-600 text-white rounded-full font-medium text-sm transition-colors"
                    data-testid="button-start-bridge-recording"
                  >
                    <Circle className="w-4 h-4 fill-white" />
                    Iniciar Gravação
                  </button>
                </div>
              )}

              {recordingBridgeState?.isRecording && (
                <div className="flex flex-col items-center py-8">
                  <div className="relative w-20 h-20 mb-4">
                    <div className="absolute inset-0 rounded-full bg-red-500/20 animate-ping" />
                    <div className="relative w-full h-full rounded-full bg-red-500/30 flex items-center justify-center border-2 border-red-500">
                      <div className="w-4 h-4 rounded-full bg-red-500 animate-pulse" />
                    </div>
                  </div>
                  <p className="text-red-400 text-xs font-medium uppercase tracking-wider mb-1">Gravando</p>
                  <p className="text-white text-3xl font-mono font-bold mb-6">
                    {formatDuration(recordingBridgeState.recordingDuration)}
                  </p>
                  <button
                    type="button"
                    onClick={() => onBridgeStopRecording?.()}
                    className="flex items-center gap-2 px-6 py-3 bg-slate-600 hover:bg-slate-500 text-white rounded-full font-medium text-sm transition-colors"
                    data-testid="button-stop-bridge-recording"
                  >
                    <Square className="w-4 h-4 fill-white" />
                    Parar Gravação
                  </button>
                </div>
              )}

              {recordingBridgeState?.isProcessingAI && (
                <div className="flex flex-col items-center py-8">
                  <div className="w-16 h-16 rounded-full bg-[#4a9f91]/20 flex items-center justify-center mb-4">
                    <Loader2 className="w-8 h-8 text-[#4a9f91] animate-spin" />
                  </div>
                  <p className="text-white text-sm font-medium mb-1">Processando...</p>
                  <p className="text-slate-400 text-xs text-center">
                    Transcrevendo e analisando com IA...
                  </p>
                </div>
              )}

              {!recordingBridgeState?.isRecording && !recordingBridgeState?.isProcessingAI && recordingBridgeState?.transcriptionText && (
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <FileText className="w-4 h-4 text-[#4a9f91]" />
                      <span className="text-sm font-medium text-white">Transcrição</span>
                    </div>
                    <div className="bg-slate-700/50 rounded-lg p-3 border border-slate-600 max-h-[120px] overflow-y-auto">
                      <p className="text-slate-300 text-xs leading-relaxed whitespace-pre-wrap">
                        {recordingBridgeState.transcriptionText}
                      </p>
                    </div>
                  </div>

                  {recordingBridgeState.aiResults && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Brain className="w-4 h-4 text-purple-400" />
                          <span className="text-sm font-medium text-white">Análise da IA</span>
                        </div>
                        <span className="text-[10px] text-slate-400">Marque os campos que deseja aplicar</span>
                      </div>

                      {recordingBridgeState.aiResults.aiSummary && (
                        <div className="space-y-1">
                          <span className="text-xs font-semibold text-slate-400">Resumo</span>
                          <p className="text-xs text-slate-300 bg-slate-700/50 p-3 rounded-lg border border-slate-600">{recordingBridgeState.aiResults.aiSummary}</p>
                        </div>
                      )}

                      {recordingBridgeState.aiResults.mainComplaint && (
                        <div className="space-y-1">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectedAiFields.mainComplaint}
                              onChange={(e) => setSelectedAiFields(prev => ({ ...prev, mainComplaint: e.target.checked }))}
                              className="h-4 w-4 rounded border-slate-500 accent-[#4a9f91]"
                              data-testid="vc-checkbox-main-complaint"
                            />
                            <span className="text-xs font-semibold text-slate-400 cursor-pointer">Queixa Principal</span>
                          </label>
                          <p className={cn("text-xs text-slate-300 bg-slate-700/50 p-3 rounded-lg border border-slate-600 ml-6", !selectedAiFields.mainComplaint && "opacity-40")}>{recordingBridgeState.aiResults.mainComplaint}</p>
                        </div>
                      )}

                      {recordingBridgeState.aiResults.symptoms && (
                        <div className="space-y-1">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectedAiFields.symptoms}
                              onChange={(e) => setSelectedAiFields(prev => ({ ...prev, symptoms: e.target.checked }))}
                              className="h-4 w-4 rounded border-slate-500 accent-[#4a9f91]"
                              data-testid="vc-checkbox-symptoms"
                            />
                            <span className="text-xs font-semibold text-slate-400 cursor-pointer">Sintomas (História da Doença)</span>
                          </label>
                          <p className={cn("text-xs text-slate-300 bg-slate-700/50 p-3 rounded-lg border border-slate-600 ml-6", !selectedAiFields.symptoms && "opacity-40")}>{recordingBridgeState.aiResults.symptoms}</p>
                        </div>
                      )}

                      {recordingBridgeState.aiResults.suggestedDiagnosis && (
                        <div className="space-y-1">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectedAiFields.suggestedDiagnosis}
                              onChange={(e) => setSelectedAiFields(prev => ({ ...prev, suggestedDiagnosis: e.target.checked }))}
                              className="h-4 w-4 rounded border-slate-500 accent-[#4a9f91]"
                              data-testid="vc-checkbox-diagnosis"
                            />
                            <span className="text-xs font-semibold text-slate-400 cursor-pointer">Diagnóstico Sugerido</span>
                          </label>
                          <p className={cn("text-xs text-slate-300 bg-slate-700/50 p-3 rounded-lg border border-slate-600 ml-6", !selectedAiFields.suggestedDiagnosis && "opacity-40")}>{recordingBridgeState.aiResults.suggestedDiagnosis}</p>
                        </div>
                      )}

                      {recordingBridgeState.aiResults.suggestedTreatment && (
                        <div className="space-y-1">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectedAiFields.suggestedTreatment}
                              onChange={(e) => setSelectedAiFields(prev => ({ ...prev, suggestedTreatment: e.target.checked }))}
                              className="h-4 w-4 rounded border-slate-500 accent-[#4a9f91]"
                              data-testid="vc-checkbox-treatment"
                            />
                            <span className="text-xs font-semibold text-slate-400 cursor-pointer">Tratamento Sugerido</span>
                          </label>
                          <p className={cn("text-xs text-slate-300 bg-slate-700/50 p-3 rounded-lg border border-slate-600 ml-6", !selectedAiFields.suggestedTreatment && "opacity-40")}>{recordingBridgeState.aiResults.suggestedTreatment}</p>
                        </div>
                      )}

                      {recordingBridgeState.aiResults.suggestedPrescriptions && (
                        <div className="space-y-1">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectedAiFields.suggestedPrescriptions}
                              onChange={(e) => setSelectedAiFields(prev => ({ ...prev, suggestedPrescriptions: e.target.checked }))}
                              className="h-4 w-4 rounded border-slate-500 accent-[#4a9f91]"
                              data-testid="vc-checkbox-prescriptions"
                            />
                            <span className="text-xs font-semibold text-slate-400 flex items-center gap-1 cursor-pointer">
                              <Pill className="h-3 w-3" />
                              Prescrição Sugerida
                            </span>
                          </label>
                          <p className={cn("text-xs text-slate-300 bg-purple-500/10 p-3 rounded-lg border border-purple-500/20 whitespace-pre-wrap ml-6", !selectedAiFields.suggestedPrescriptions && "opacity-40")}>{recordingBridgeState.aiResults.suggestedPrescriptions}</p>
                        </div>
                      )}

                      {recordingBridgeState.aiResults.suggestedExams && (
                        <div className="space-y-1">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selectedAiFields.suggestedExams}
                              onChange={(e) => setSelectedAiFields(prev => ({ ...prev, suggestedExams: e.target.checked }))}
                              className="h-4 w-4 rounded border-slate-500 accent-[#4a9f91]"
                              data-testid="vc-checkbox-exams"
                            />
                            <span className="text-xs font-semibold text-slate-400 flex items-center gap-1 cursor-pointer">
                              <FileText className="h-3 w-3" />
                              Exames Sugeridos
                            </span>
                          </label>
                          <p className={cn("text-xs text-slate-300 bg-blue-500/10 p-3 rounded-lg border border-blue-500/20 whitespace-pre-wrap ml-6", !selectedAiFields.suggestedExams && "opacity-40")}>{recordingBridgeState.aiResults.suggestedExams}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
              </>
              )}
            </div>

            <div className="px-5 py-3 border-t border-slate-700">
              {recordingBridgeState?.aiResults && !recordingBridgeState?.isRecording && !recordingBridgeState?.isProcessingAI ? (
                <div className="flex gap-3 w-full">
                  <button
                    type="button"
                    onClick={() => setShowRecordingModal(false)}
                    className="flex-1 px-4 py-2 rounded-full text-sm font-medium transition-colors bg-slate-700 hover:bg-slate-600 text-white"
                    data-testid="button-close-recording-footer"
                  >
                    Fechar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      applyAiSuggestions();
                      setShowRecordingModal(false);
                    }}
                    className="flex-1 px-4 py-2 rounded-full text-sm font-medium transition-colors bg-[#4a9f91] hover:bg-[#5cc4b3] text-white"
                    data-testid="button-apply-ai-prontuario"
                  >
                    Aplicar ao Prontuário
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowRecordingModal(false)}
                  className="w-full px-4 py-2 rounded-full text-sm font-medium transition-colors bg-slate-700 hover:bg-slate-600 text-white"
                  data-testid="button-close-recording-footer"
                >
                  {recordingBridgeState?.isRecording ? "Minimizar" : "Fechar"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {children}
    </div>,
    portalTarget
  );
}

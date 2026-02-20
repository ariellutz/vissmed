import React, { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { io, Socket } from "socket.io-client";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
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
  X,
  CheckCircle2,
  XCircle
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
  sessionNumber: string;
  demandDescription: string;
  emotionalState: string;
  moodAppearance: string;
  cognitiveAssessment: string;
  behavioralObservations: string;
  familyDynamics: string;
  socialRelationships: string;
  riskAssessment: string;
  therapeuticTechniques: string;
  therapeuticObjectives: string;
  sessionEvolution: string;
  homeworkAssignments: string;
}

interface VideoCallProps {
  roomId: string;
  patientName: string;
  appointmentId?: string;
  onGeneratePrescription?: (tipo: 'simples' | 'controle_especial') => Promise<boolean>;
  onGenerateExamRequest?: () => Promise<boolean>;
  onGenerateAtestado?: (tipo: 'afastamento' | 'comparecimento', consultaHoraInicio?: string, certificateReason?: string) => Promise<boolean>;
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
  onBridgeStartRecording?: (remoteStream?: MediaStream | null) => void;
  onBridgeStopRecording?: () => void;
  doctorTeamMemberId?: string;
  doctorName?: string;
  doctorCrm?: string;
  doctorCrmUf?: string;
  specialty?: string;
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
  sessionNumber: string;
  demandDescription: string;
  emotionalState: string;
  moodAppearance: string;
  cognitiveAssessment: string;
  behavioralObservations: string;
  familyDynamics: string;
  socialRelationships: string;
  riskAssessment: string;
  therapeuticTechniques: string;
  therapeuticObjectives: string;
  sessionEvolution: string;
  homeworkAssignments: string;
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

type PsychologyTab = 'sessao' | 'estado' | 'relacoes' | 'conduta_psi' | 'evolucao' | 'declaracao';

const PSI_TABS: { id: PsychologyTab; label: string; icon: React.ReactNode }[] = [
  { id: 'sessao', label: 'Sessão', icon: <FileText className="w-4 h-4" /> },
  { id: 'estado', label: 'Avaliação', icon: <Brain className="w-4 h-4" /> },
  { id: 'relacoes', label: 'Relações', icon: <User className="w-4 h-4" /> },
  { id: 'conduta_psi', label: 'Conduta', icon: <Stethoscope className="w-4 h-4" /> },
  { id: 'evolucao', label: 'Evolução', icon: <FileCheck className="w-4 h-4" /> },
  { id: 'declaracao', label: 'Declaração', icon: <FileCheck className="w-4 h-4" /> },
];

export default function VideoCall({ roomId, patientName, appointmentId, clientId, onClose, onGeneratePrescription, onGenerateExamRequest, onGenerateAtestado, onOpenRecordingModal, moduleAiTranscription, recordingCreditsCount, externalPrescriptions, onExpandChange, onFormDataChange, initialFormData, onRemoteStreamReady, children, recordingBridgeState, onBridgeStartRecording, onBridgeStopRecording, doctorTeamMemberId, doctorName, doctorCrm, doctorCrmUf, specialty }: VideoCallProps) {
  const isPsychology = specialty?.toLowerCase() === 'psicologia';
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
  const [activePsiTab, setActivePsiTab] = useState<PsychologyTab>('sessao');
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
  const [buttonStates, setButtonStates] = useState<Record<string, 'idle' | 'loading' | 'success' | 'error'>>({});
  const [atestadoTipo, setAtestadoTipo] = useState<'afastamento' | 'comparecimento'>('afastamento');
  const [showRecordingModal, setShowRecordingModal] = useState(false);
  const [showPrescriptionModal, setShowPrescriptionModal] = useState(false);
  const [prescriptionTipo, setPrescriptionTipo] = useState<'simples' | 'controle_especial'>('simples');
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
  const [editedAiResults, setEditedAiResults] = useState<Record<string, string>>({});
  const handleGenerateWithFeedback = async (buttonId: string, generateFn: () => Promise<boolean>) => {
    setButtonStates(prev => ({ ...prev, [buttonId]: 'loading' }));
    try {
      const success = await generateFn();
      setButtonStates(prev => ({ ...prev, [buttonId]: success ? 'success' : 'error' }));
      setTimeout(() => {
        setButtonStates(prev => ({ ...prev, [buttonId]: 'idle' }));
      }, 2500);
    } catch {
      setButtonStates(prev => ({ ...prev, [buttonId]: 'error' }));
      setTimeout(() => {
        setButtonStates(prev => ({ ...prev, [buttonId]: 'idle' }));
      }, 2500);
    }
  };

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
    sessionNumber: initialFormData?.sessionNumber || '',
    demandDescription: initialFormData?.demandDescription || '',
    emotionalState: initialFormData?.emotionalState || '',
    moodAppearance: initialFormData?.moodAppearance || '',
    cognitiveAssessment: initialFormData?.cognitiveAssessment || '',
    behavioralObservations: initialFormData?.behavioralObservations || '',
    familyDynamics: initialFormData?.familyDynamics || '',
    socialRelationships: initialFormData?.socialRelationships || '',
    riskAssessment: initialFormData?.riskAssessment || '',
    therapeuticTechniques: initialFormData?.therapeuticTechniques || '',
    therapeuticObjectives: initialFormData?.therapeuticObjectives || '',
    sessionEvolution: initialFormData?.sessionEvolution || '',
    homeworkAssignments: initialFormData?.homeworkAssignments || '',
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
  const onRemoteStreamReadyRef = useRef(onRemoteStreamReady);
  onRemoteStreamReadyRef.current = onRemoteStreamReady;
  const handleUserConnectedRef = useRef<(userId: string) => void>(() => {});
  const handleOfferRef = useRef<(offer: RTCSessionDescriptionInit, fromUserId: string) => void>(() => {});
  const handleAnswerRef = useRef<(answer: RTCSessionDescriptionInit, fromUserId: string) => void>(() => {});
  const handleIceCandidateRef = useRef<(candidate: RTCIceCandidateInit, fromUserId: string) => void>(() => {});
  const saveFormDataRef = useRef<() => void>(() => {});

  // Keep formDataRef updated with latest formData
  useEffect(() => {
    formDataRef.current = formData;
  }, [formData]);

  useEffect(() => {
    if (recordingBridgeState?.aiResults) {
      const cleanAiText = (text: string | null | undefined): string => {
        if (!text) return '';
        if (Array.isArray(text)) return (text as any[]).filter(Boolean).join('\n');
        return String(text)
          .replace(/\{""\s*,?\s*"?"?\}/g, '')
          .replace(/^\s*[\[{]\s*"?|"?\s*[\]}]\s*$/g, '')
          .replace(/"\s*,\s*"/g, '\n')
          .trim();
      };
      setEditedAiResults({
        mainComplaint: cleanAiText(recordingBridgeState.aiResults.mainComplaint),
        symptoms: cleanAiText(recordingBridgeState.aiResults.symptoms),
        suggestedDiagnosis: cleanAiText(recordingBridgeState.aiResults.suggestedDiagnosis),
        suggestedTreatment: cleanAiText(recordingBridgeState.aiResults.suggestedTreatment),
        suggestedPrescriptions: cleanAiText(recordingBridgeState.aiResults.suggestedPrescriptions),
        suggestedExams: cleanAiText(recordingBridgeState.aiResults.suggestedExams),
      });
    }
  }, [recordingBridgeState?.aiResults]);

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
              sessionNumber: record.sessionNumber || '',
              demandDescription: record.demandDescription || '',
              emotionalState: record.emotionalState || '',
              moodAppearance: record.moodAppearance || '',
              cognitiveAssessment: record.cognitiveAssessment || '',
              behavioralObservations: record.behavioralObservations || '',
              familyDynamics: record.familyDynamics || '',
              socialRelationships: record.socialRelationships || '',
              riskAssessment: record.riskAssessment || '',
              therapeuticTechniques: record.therapeuticTechniques || '',
              therapeuticObjectives: record.therapeuticObjectives || '',
              sessionEvolution: record.sessionEvolution || '',
              homeworkAssignments: record.homeworkAssignments || '',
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
      console.log("[Recording-VC] remoteStreamRef.current:", !!remoteStreamRef.current, "remoteConnected:", remoteConnected);
      if (remoteStreamRef.current) {
        const audioTracks = remoteStreamRef.current.getAudioTracks();
        console.log("[Recording-VC] Remote audio tracks:", audioTracks.length,
          audioTracks.map(t => `${t.label} (${t.readyState}, enabled: ${t.enabled})`).join(", "));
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
    const cleanAiText = (text: string | null | undefined): string => {
      if (!text) return '';
      if (Array.isArray(text)) return (text as any[]).filter(Boolean).join('\n');
      return String(text)
        .replace(/\{""\s*,?\s*"?"?\}/g, '')
        .replace(/^\s*[\[{]\s*"?|"?\s*[\]}]\s*$/g, '')
        .replace(/"\s*,\s*"/g, '\n')
        .trim();
    };
    const bridgeResults = recordingBridgeState?.aiResults;
    const results = bridgeResults ? {
      ...bridgeResults,
      mainComplaint: editedAiResults.mainComplaint || bridgeResults.mainComplaint,
      symptoms: editedAiResults.symptoms || bridgeResults.symptoms,
      suggestedDiagnosis: editedAiResults.suggestedDiagnosis || bridgeResults.suggestedDiagnosis,
      suggestedTreatment: editedAiResults.suggestedTreatment || bridgeResults.suggestedTreatment,
      suggestedPrescriptions: editedAiResults.suggestedPrescriptions || bridgeResults.suggestedPrescriptions,
      suggestedExams: editedAiResults.suggestedExams || bridgeResults.suggestedExams,
    } : aiResults;
    if (!results) return;
    
    const newData: Partial<VideoCallFormData> = {};
    
    if (selectedAiFields.mainComplaint && results.mainComplaint) {
      newData.mainComplaint = cleanAiText(results.mainComplaint);
    }
    if (selectedAiFields.symptoms && results.symptoms) {
      newData.historyPresentIllness = cleanAiText(results.symptoms);
    }
    if (selectedAiFields.suggestedDiagnosis && results.suggestedDiagnosis) {
      newData.diagnosis = cleanAiText(results.suggestedDiagnosis);
    }
    if (selectedAiFields.suggestedTreatment && results.suggestedTreatment) {
      newData.treatmentPlan = cleanAiText(results.suggestedTreatment);
    }
    if (selectedAiFields.suggestedPrescriptions && results.suggestedPrescriptions) {
      const current = formData.prescriptions || '';
      const cleaned = cleanAiText(results.suggestedPrescriptions);
      newData.prescriptions = current ? `${current}\n${cleaned}` : cleaned;
    }
    if (selectedAiFields.suggestedExams && results.suggestedExams) {
      const current = formData.examRequests || '';
      const cleaned = cleanAiText(results.suggestedExams);
      newData.examRequests = current ? `${current}\n${cleaned}` : cleaned;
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
          sessionNumber: currentFormData.sessionNumber,
          demandDescription: currentFormData.demandDescription,
          emotionalState: currentFormData.emotionalState,
          moodAppearance: currentFormData.moodAppearance,
          cognitiveAssessment: currentFormData.cognitiveAssessment,
          behavioralObservations: currentFormData.behavioralObservations,
          familyDynamics: currentFormData.familyDynamics,
          socialRelationships: currentFormData.socialRelationships,
          riskAssessment: currentFormData.riskAssessment,
          therapeuticTechniques: currentFormData.therapeuticTechniques,
          therapeuticObjectives: currentFormData.therapeuticObjectives,
          sessionEvolution: currentFormData.sessionEvolution,
          homeworkAssignments: currentFormData.homeworkAssignments,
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
      sessionNumber: newData.sessionNumber,
      demandDescription: newData.demandDescription,
      emotionalState: newData.emotionalState,
      moodAppearance: newData.moodAppearance,
      cognitiveAssessment: newData.cognitiveAssessment,
      behavioralObservations: newData.behavioralObservations,
      familyDynamics: newData.familyDynamics,
      socialRelationships: newData.socialRelationships,
      riskAssessment: newData.riskAssessment,
      therapeuticTechniques: newData.therapeuticTechniques,
      therapeuticObjectives: newData.therapeuticObjectives,
      sessionEvolution: newData.sessionEvolution,
      homeworkAssignments: newData.homeworkAssignments,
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
        const stream = event.streams[0];
        const audioTracks = stream.getAudioTracks();
        const videoTracks = stream.getVideoTracks();
        console.log("[WebRTC] Setting remote stream with", stream.getTracks().length, "tracks:",
          audioTracks.length, "audio (" + audioTracks.map(t => t.readyState).join(",") + "),",
          videoTracks.length, "video (" + videoTracks.map(t => t.readyState).join(",") + ")");
        remoteVideoRef.current.srcObject = stream;
        remoteStreamRef.current = stream;
        setRemoteConnected(true);
        setConnectionStatus("Conectado");
        onRemoteStreamReadyRef.current?.(stream);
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
    
    onRemoteStreamReadyRef.current?.(null);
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
              {formData.prescriptions?.trim() && onGeneratePrescription && (
                <Button
                  size="sm"
                  onClick={() => setShowPrescriptionModal(true)}
                  disabled={buttonStates.prescription === 'loading' || buttonStates.prescription === 'success'}
                  className={cn(
                    "w-full rounded-full text-white text-xs h-8 mt-2 transition-all duration-300",
                    buttonStates.prescription === 'success' ? "bg-emerald-500 hover:bg-emerald-500" :
                    buttonStates.prescription === 'error' ? "bg-red-500 hover:bg-red-500" :
                    "bg-[#4a9f91] hover:bg-[#5cc4b3]"
                  )}
                  data-testid="button-open-prescription-modal"
                >
                  {buttonStates.prescription === 'loading' ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> :
                   buttonStates.prescription === 'success' ? <CheckCircle2 className="h-3 w-3 mr-1" /> :
                   buttonStates.prescription === 'error' ? <XCircle className="h-3 w-3 mr-1" /> :
                   <Download className="h-3 w-3 mr-1" />}
                  {buttonStates.prescription === 'success' ? 'Gerado com sucesso!' :
                   buttonStates.prescription === 'error' ? 'Falha ao gerar' :
                   'Gerar Receita PDF'}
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
              {formData.examRequests?.trim() && onGenerateExamRequest && (
                <Button
                  size="sm"
                  onClick={() => handleGenerateWithFeedback('exam', () => onGenerateExamRequest!())}
                  disabled={buttonStates.exam === 'loading' || buttonStates.exam === 'success'}
                  className={cn(
                    "w-full rounded-full text-white text-xs h-8 mt-2 transition-all duration-300",
                    buttonStates.exam === 'success' ? "bg-emerald-500 hover:bg-emerald-500" :
                    buttonStates.exam === 'error' ? "bg-red-500 hover:bg-red-500" :
                    "bg-[#4a9f91] hover:bg-[#5cc4b3]"
                  )}
                >
                  {buttonStates.exam === 'loading' ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> :
                   buttonStates.exam === 'success' ? <CheckCircle2 className="h-3 w-3 mr-1" /> :
                   buttonStates.exam === 'error' ? <XCircle className="h-3 w-3 mr-1" /> :
                   <Download className="h-3 w-3 mr-1" />}
                  {buttonStates.exam === 'success' ? 'Gerado com sucesso!' :
                   buttonStates.exam === 'error' ? 'Falha ao gerar' :
                   'Gerar Solicitação de Exames PDF'}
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
            {onGenerateAtestado && (
              <Button
                size="sm"
                onClick={() => handleGenerateWithFeedback('atestado', () => onGenerateAtestado!(atestadoTipo, consultaHoraInicio, formData.certificateReason))}
                disabled={buttonStates.atestado === 'loading' || buttonStates.atestado === 'success' || (!formData.certificateDays && atestadoTipo === 'afastamento')}
                className={cn(
                  "w-full rounded-full text-white text-xs h-8 mt-4 transition-all duration-300",
                  buttonStates.atestado === 'success' ? "bg-emerald-500 hover:bg-emerald-500" :
                  buttonStates.atestado === 'error' ? "bg-red-500 hover:bg-red-500" :
                  "bg-[#4a9f91] hover:bg-[#5cc4b3]"
                )}
              >
                {buttonStates.atestado === 'loading' ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> :
                 buttonStates.atestado === 'success' ? <CheckCircle2 className="h-3 w-3 mr-1" /> :
                 buttonStates.atestado === 'error' ? <XCircle className="h-3 w-3 mr-1" /> :
                 <Download className="h-3 w-3 mr-1" />}
                {buttonStates.atestado === 'success' ? 'Gerado com sucesso!' :
                 buttonStates.atestado === 'error' ? 'Falha ao gerar' :
                 `Gerar ${atestadoTipo === 'comparecimento' ? 'Atestado de Comparecimento' : 'Atestado Médico'} PDF`}
              </Button>
            )}
          </div>
        );
    }
  };

  const renderPsiTabContent = () => {
    switch (activePsiTab) {
      case 'sessao':
        return (
          <div className="space-y-4">
            <div>
              <Label className="text-slate-300 text-sm">Nº Sessão</Label>
              <Input
                type="number"
                value={formData.sessionNumber}
                readOnly
                disabled
                className="mt-1 bg-slate-700/50 border-slate-600 text-white w-20"
                data-testid="vc-input-sessionNumber"
              />
            </div>
            <div>
              <Label className="text-slate-300 text-sm">Descrição da Demanda</Label>
              <Textarea
                value={formData.demandDescription}
                onChange={(e) => handleFieldChange('demandDescription', e.target.value)}
                placeholder="Descreva a demanda do paciente..."
                className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[100px] resize-none"
                data-testid="vc-textarea-demandDescription"
              />
            </div>
            <div>
              <Label className="text-slate-300 text-sm">Queixa Principal</Label>
              <Textarea
                value={formData.mainComplaint}
                onChange={(e) => handleFieldChange('mainComplaint', e.target.value)}
                placeholder="Descreva a queixa principal..."
                className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[80px] resize-none"
                data-testid="vc-textarea-mainComplaint"
              />
            </div>
          </div>
        );
      case 'estado':
        return (
          <div className="space-y-4">
            <div>
              <Label className="text-slate-300 text-sm">Estado Emocional</Label>
              <Textarea
                value={formData.emotionalState}
                onChange={(e) => handleFieldChange('emotionalState', e.target.value)}
                placeholder="Descreva o estado emocional..."
                className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[80px] resize-none"
                data-testid="vc-textarea-emotionalState"
              />
            </div>
            <div>
              <Label className="text-slate-300 text-sm">Aparência / Humor</Label>
              <Textarea
                value={formData.moodAppearance}
                onChange={(e) => handleFieldChange('moodAppearance', e.target.value)}
                placeholder="Descreva a aparência e humor..."
                className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[80px] resize-none"
                data-testid="vc-textarea-moodAppearance"
              />
            </div>
            <div>
              <Label className="text-slate-300 text-sm">Avaliação Cognitiva</Label>
              <Textarea
                value={formData.cognitiveAssessment}
                onChange={(e) => handleFieldChange('cognitiveAssessment', e.target.value)}
                placeholder="Descreva a avaliação cognitiva..."
                className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[80px] resize-none"
                data-testid="vc-textarea-cognitiveAssessment"
              />
            </div>
            <div>
              <Label className="text-slate-300 text-sm">Observações Comportamentais</Label>
              <Textarea
                value={formData.behavioralObservations}
                onChange={(e) => handleFieldChange('behavioralObservations', e.target.value)}
                placeholder="Descreva as observações comportamentais..."
                className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[80px] resize-none"
                data-testid="vc-textarea-behavioralObservations"
              />
            </div>
          </div>
        );
      case 'relacoes':
        return (
          <div className="space-y-4">
            <div>
              <Label className="text-slate-300 text-sm">Dinâmica Familiar</Label>
              <Textarea
                value={formData.familyDynamics}
                onChange={(e) => handleFieldChange('familyDynamics', e.target.value)}
                placeholder="Descreva a dinâmica familiar..."
                className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[100px] resize-none"
                data-testid="vc-textarea-familyDynamics"
              />
            </div>
            <div>
              <Label className="text-slate-300 text-sm">Relações Sociais</Label>
              <Textarea
                value={formData.socialRelationships}
                onChange={(e) => handleFieldChange('socialRelationships', e.target.value)}
                placeholder="Descreva as relações sociais..."
                className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[100px] resize-none"
                data-testid="vc-textarea-socialRelationships"
              />
            </div>
            <div>
              <Label className="text-slate-300 text-sm">Avaliação de Risco</Label>
              <Textarea
                value={formData.riskAssessment}
                onChange={(e) => handleFieldChange('riskAssessment', e.target.value)}
                placeholder="Descreva a avaliação de risco..."
                className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[80px] resize-none"
                data-testid="vc-textarea-riskAssessment"
              />
            </div>
          </div>
        );
      case 'conduta_psi':
        return (
          <div className="space-y-4">
            <div>
              <Label className="text-slate-300 text-sm">Técnicas Terapêuticas</Label>
              <Textarea
                value={formData.therapeuticTechniques}
                onChange={(e) => handleFieldChange('therapeuticTechniques', e.target.value)}
                placeholder="Descreva as técnicas terapêuticas utilizadas..."
                className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[80px] resize-none"
                data-testid="vc-textarea-therapeuticTechniques"
              />
            </div>
            <div>
              <Label className="text-slate-300 text-sm">Objetivos Terapêuticos</Label>
              <Textarea
                value={formData.therapeuticObjectives}
                onChange={(e) => handleFieldChange('therapeuticObjectives', e.target.value)}
                placeholder="Descreva os objetivos terapêuticos..."
                className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[80px] resize-none"
                data-testid="vc-textarea-therapeuticObjectives"
              />
            </div>
            <div>
              <Label className="text-slate-300 text-sm">Hipótese Diagnóstica</Label>
              <Textarea
                value={formData.diagnosis}
                onChange={(e) => handleFieldChange('diagnosis', e.target.value)}
                placeholder="Descreva a hipótese diagnóstica..."
                className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[60px] resize-none"
                data-testid="vc-textarea-diagnosis-psi"
              />
            </div>
            <div>
              <Label className="text-slate-300 text-sm">Plano Terapêutico</Label>
              <Textarea
                value={formData.treatmentPlan}
                onChange={(e) => handleFieldChange('treatmentPlan', e.target.value)}
                placeholder="Descreva o plano terapêutico..."
                className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[80px] resize-none"
                data-testid="vc-textarea-treatmentPlan-psi"
              />
            </div>
          </div>
        );
      case 'evolucao':
        return (
          <div className="space-y-4">
            <div>
              <Label className="text-slate-300 text-sm">Evolução da Sessão</Label>
              <Textarea
                value={formData.sessionEvolution}
                onChange={(e) => handleFieldChange('sessionEvolution', e.target.value)}
                placeholder="Descreva a evolução da sessão..."
                className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[120px] resize-none"
                data-testid="vc-textarea-sessionEvolution"
              />
            </div>
            <div>
              <Label className="text-slate-300 text-sm">Tarefas para Casa</Label>
              <Textarea
                value={formData.homeworkAssignments}
                onChange={(e) => handleFieldChange('homeworkAssignments', e.target.value)}
                placeholder="Descreva as tarefas para casa..."
                className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[80px] resize-none"
                data-testid="vc-textarea-homeworkAssignments"
              />
            </div>
            <div>
              <Label className="text-slate-300 text-sm">Observações</Label>
              <Textarea
                value={formData.observations}
                onChange={(e) => handleFieldChange('observations', e.target.value)}
                placeholder="Observações gerais..."
                className="mt-1 bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[80px] resize-none"
                data-testid="vc-textarea-observations-psi"
              />
            </div>
          </div>
        );
      case 'declaracao':
        return (
          <div className="space-y-4">
            <div className="p-3 bg-slate-700/30 rounded-lg border border-slate-600">
              <p className="text-xs text-slate-400 mb-1">Horários (automáticos)</p>
              <p className="text-sm text-white">
                Início: <span className="font-mono">{consultaHoraInicio}</span> • 
                Fim: <span className="font-mono text-slate-400">(ao gerar)</span>
              </p>
            </div>
            {onGenerateAtestado && (
              <Button
                size="sm"
                onClick={() => handleGenerateWithFeedback('atestado', () => onGenerateAtestado!('comparecimento', consultaHoraInicio, ''))}
                disabled={buttonStates.atestado === 'loading' || buttonStates.atestado === 'success'}
                className={cn(
                  "w-full rounded-full text-white text-xs h-8 mt-4 transition-all duration-300",
                  buttonStates.atestado === 'success' ? "bg-emerald-500 hover:bg-emerald-500" :
                  buttonStates.atestado === 'error' ? "bg-red-500 hover:bg-red-500" :
                  "bg-[#4a9f91] hover:bg-[#5cc4b3]"
                )}
                data-testid="vc-btn-gerar-declaracao"
              >
                {buttonStates.atestado === 'loading' ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> :
                 buttonStates.atestado === 'success' ? <CheckCircle2 className="h-3 w-3 mr-1" /> :
                 buttonStates.atestado === 'error' ? <XCircle className="h-3 w-3 mr-1" /> :
                 <Download className="h-3 w-3 mr-1" />}
                {buttonStates.atestado === 'success' ? 'Gerado com sucesso!' :
                 buttonStates.atestado === 'error' ? 'Falha ao gerar' :
                 'Gerar Declaração de Comparecimento PDF'}
              </Button>
            )}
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

              {moduleAiTranscription !== false && !isPsychology && (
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
              {(isPsychology ? PSI_TABS : TABS).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => isPsychology ? setActivePsiTab(tab.id as PsychologyTab) : setActiveTab(tab.id as MedicalTab)}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium whitespace-nowrap transition-colors",
                    (isPsychology ? activePsiTab : activeTab) === tab.id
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
              {isPsychology ? renderPsiTabContent() : renderTabContent()}
            </div>
          </div>
        )}
      </div>
      {showPrescriptionModal && (
        <div 
          className="absolute inset-0 bg-black/60 recording-modal-overlay-animate-in"
          style={{ zIndex: 500 }}
          onClick={() => setShowPrescriptionModal(false)}
        >
          <div 
            className="absolute top-1/2 left-1/2 w-[90%] max-w-[440px] bg-slate-800 rounded-2xl border border-slate-600 shadow-2xl overflow-hidden recording-modal-animate-in flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-slate-700">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#4a9f91]" />
                <div>
                  <h3 className="text-white font-semibold text-sm">Gerar Receituário</h3>
                  <p className="text-slate-400 text-xs">Selecione o tipo de receita</p>
                </div>
              </div>
            </div>

            <div className="px-5 py-4 space-y-3">
              <button
                type="button"
                onClick={() => setPrescriptionTipo('simples')}
                className={cn(
                  "w-full p-4 text-left rounded-xl border-2 transition-all",
                  prescriptionTipo === 'simples'
                    ? "border-[#4a9f91] bg-[#4a9f91]/10"
                    : "border-slate-600 hover:border-slate-500 bg-slate-700/50"
                )}
                data-testid="button-prescription-simples"
              >
                <div className="flex items-start gap-3">
                  <div className={cn(
                    "w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 shrink-0",
                    prescriptionTipo === 'simples' ? "border-[#4a9f91] bg-[#4a9f91]" : "border-slate-500"
                  )}>
                    {prescriptionTipo === 'simples' && <Check className="h-3 w-3 text-white" />}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white">Receita Simples</span>
                      <span className="text-xs text-slate-400">Branca Comum</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      Medicamentos não controlados e tarja vermelha sem retenção
                    </p>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPrescriptionTipo('controle_especial')}
                className={cn(
                  "w-full p-4 text-left rounded-xl border-2 transition-all",
                  prescriptionTipo === 'controle_especial'
                    ? "border-[#4a9f91] bg-[#4a9f91]/10"
                    : "border-slate-600 hover:border-slate-500 bg-slate-700/50"
                )}
                data-testid="button-prescription-controle-especial"
              >
                <div className="flex items-start gap-3">
                  <div className={cn(
                    "w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 shrink-0",
                    prescriptionTipo === 'controle_especial' ? "border-[#4a9f91] bg-[#4a9f91]" : "border-slate-500"
                  )}>
                    {prescriptionTipo === 'controle_especial' && <Check className="h-3 w-3 text-white" />}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white">Controle Especial</span>
                      <span className="text-xs text-slate-400">2 Vias</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      Medicamentos Lista C (antidepressivos, anticonvulsivantes)
                    </p>
                  </div>
                </div>
              </button>
            </div>

            <div className="flex gap-3 px-5 pb-5 pt-2 border-t border-slate-700">
              <button
                type="button"
                onClick={() => setShowPrescriptionModal(false)}
                className="flex-1 px-4 py-2.5 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-full text-sm font-medium transition-colors"
                data-testid="button-cancel-prescription"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={buttonStates.prescription === 'loading'}
                onClick={async () => {
                  setShowPrescriptionModal(false);
                  handleGenerateWithFeedback('prescription', () => onGeneratePrescription!(prescriptionTipo));
                }}
                className="flex-1 px-4 py-2.5 bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full text-sm font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                data-testid="button-confirm-prescription"
              >
                <Download className="w-4 h-4" />
                Gerar PDF
              </button>
            </div>
          </div>
        </div>
      )}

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
                    onClick={() => onBridgeStartRecording?.(remoteStreamRef.current)}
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
                          <textarea value={editedAiResults.mainComplaint || ''} onChange={(e) => setEditedAiResults(prev => ({ ...prev, mainComplaint: e.target.value }))} className={cn("text-xs text-slate-300 bg-slate-700/50 p-3 rounded-lg border border-slate-600 ml-6 w-full resize-none focus:outline-none focus:ring-1 focus:ring-[#4a9f91]", !selectedAiFields.mainComplaint && "opacity-40")} rows={2} data-testid="vc-textarea-main-complaint" />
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
                          <textarea value={editedAiResults.symptoms || ''} onChange={(e) => setEditedAiResults(prev => ({ ...prev, symptoms: e.target.value }))} className={cn("text-xs text-slate-300 bg-slate-700/50 p-3 rounded-lg border border-slate-600 ml-6 w-full resize-none focus:outline-none focus:ring-1 focus:ring-[#4a9f91]", !selectedAiFields.symptoms && "opacity-40")} rows={2} data-testid="vc-textarea-symptoms" />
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
                          <textarea value={editedAiResults.suggestedDiagnosis || ''} onChange={(e) => setEditedAiResults(prev => ({ ...prev, suggestedDiagnosis: e.target.value }))} className={cn("text-xs text-slate-300 bg-slate-700/50 p-3 rounded-lg border border-slate-600 ml-6 w-full resize-none focus:outline-none focus:ring-1 focus:ring-[#4a9f91]", !selectedAiFields.suggestedDiagnosis && "opacity-40")} rows={2} data-testid="vc-textarea-diagnosis" />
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
                          <textarea value={editedAiResults.suggestedTreatment || ''} onChange={(e) => setEditedAiResults(prev => ({ ...prev, suggestedTreatment: e.target.value }))} className={cn("text-xs text-slate-300 bg-slate-700/50 p-3 rounded-lg border border-slate-600 ml-6 w-full resize-none focus:outline-none focus:ring-1 focus:ring-[#4a9f91]", !selectedAiFields.suggestedTreatment && "opacity-40")} rows={3} data-testid="vc-textarea-treatment" />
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
                          <textarea value={editedAiResults.suggestedPrescriptions || ''} onChange={(e) => setEditedAiResults(prev => ({ ...prev, suggestedPrescriptions: e.target.value }))} className={cn("text-xs text-slate-300 bg-purple-500/10 p-3 rounded-lg border border-purple-500/20 whitespace-pre-wrap ml-6 w-full resize-none focus:outline-none focus:ring-1 focus:ring-[#4a9f91]", !selectedAiFields.suggestedPrescriptions && "opacity-40")} rows={4} data-testid="vc-textarea-prescriptions" />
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
                          <textarea value={editedAiResults.suggestedExams || ''} onChange={(e) => setEditedAiResults(prev => ({ ...prev, suggestedExams: e.target.value }))} className={cn("text-xs text-slate-300 bg-blue-500/10 p-3 rounded-lg border border-blue-500/20 whitespace-pre-wrap ml-6 w-full resize-none focus:outline-none focus:ring-1 focus:ring-[#4a9f91]", !selectedAiFields.suggestedExams && "opacity-40")} rows={4} data-testid="vc-textarea-exams" />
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

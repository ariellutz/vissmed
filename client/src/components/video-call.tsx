import React, { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { io, Socket } from "socket.io-client";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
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
  Check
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
}

interface VideoCallProps {
  roomId: string;
  patientName: string;
  appointmentId?: string;
  clientId?: string;
  onClose: () => void;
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

const TABS: { id: MedicalTab; label: string; icon: React.ReactNode }[] = [
  { id: 'anamnese', label: 'Anamnese', icon: <FileText className="w-4 h-4" /> },
  { id: 'diagnostico', label: 'Diagnóstico', icon: <Stethoscope className="w-4 h-4" /> },
  { id: 'prescricoes', label: 'Prescrições', icon: <Pill className="w-4 h-4" /> },
  { id: 'atestado', label: 'Atestado', icon: <FileCheck className="w-4 h-4" /> },
];

export default function VideoCall({ roomId, patientName, appointmentId, clientId, onClose }: VideoCallProps) {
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
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [isProcessingAI, setIsProcessingAI] = useState(false);
  const [transcriptionText, setTranscriptionText] = useState('');
  const [aiResults, setAiResults] = useState<ConsultationRecording | null>(null);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [atestadoTipo, setAtestadoTipo] = useState<'afastamento' | 'comparecimento'>('afastamento');
  const [consultaHoraInicio] = useState(() => format(new Date(), 'HH:mm'));
  const [prescricaoModalOpen, setPrescricaoModalOpen] = useState(false);
  const [prescricaoTipo, setPrescricaoTipo] = useState<'simples' | 'controle_especial' | 'receita_b' | 'receita_a'>('simples');
  
  const [formData, setFormData] = useState<MedicalFormData>({
    mainComplaint: '',
    historyPresentIllness: '',
    physicalExamination: '',
    diagnosis: '',
    treatmentPlan: '',
    prescriptions: '',
    examRequests: '',
    returnDate: '',
    observations: '',
    certificateText: '',
    certificateDays: '',
    certificateReason: '',
  });

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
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

  useEffect(() => {
    if (!appointmentId) return;

    const fetchOrCreateAttendance = async () => {
      try {
        const response = await fetch(`/api/attendance-records/${appointmentId}`);
        if (response.ok) {
          const record = await response.json();
          setAttendanceRecordId(record.id);
          setFormData({
            mainComplaint: record.mainComplaint || '',
            historyPresentIllness: record.historyPresentIllness || '',
            physicalExamination: record.physicalExamination || '',
            diagnosis: record.diagnosis || '',
            treatmentPlan: record.treatmentPlan || '',
            prescriptions: record.prescriptions || '',
            examRequests: record.examRequests || '',
            returnDate: record.returnDate || '',
            observations: record.observations || '',
            certificateText: '',
            certificateDays: '',
            certificateReason: '',
          });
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
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };
      
      mediaRecorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setAudioBlob(blob);
        setAudioUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach(track => track.stop());
        
        const currentDuration = recordingDuration;
        processAudioWithAI(blob, currentDuration);
      };
      
      mediaRecorder.start();
      setIsRecording(true);
      setRecordingDuration(0);
      
      timerIntervalRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
    } catch (error) {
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
  };
  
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
    if (!aiResults) return;
    
    setFormData(prev => ({
      ...prev,
      mainComplaint: aiResults.aiMainComplaint || prev.mainComplaint,
      historyPresentIllness: aiResults.aiSymptoms?.join(', ') || prev.historyPresentIllness,
      diagnosis: aiResults.aiDiagnosis || prev.diagnosis,
      treatmentPlan: aiResults.aiTreatmentPlan || prev.treatmentPlan,
    }));
    
    saveFormData();
    toast({ title: "Aplicado", description: "Sugestões da IA aplicadas ao prontuário." });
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
      
      doc.setDrawColor(0);
      doc.line(pageWidth / 2 - 40, y, pageWidth / 2 + 40, y);
      y += 5;
      doc.setFontSize(9);
      doc.text('Assinatura e Carimbo do Médico(a)', pageWidth / 2, y, { align: 'center' });
      
      const tipoLabel = isComparecimento ? 'comparecimento' : 'afastamento';
      const fileName = `atestado_${tipoLabel}_${patientName.replace(/\s+/g, '_')}_${format(new Date(), 'ddMMyyyy')}.pdf`;
      doc.save(fileName);
      
      toast({ title: "Sucesso", description: `Atestado de ${isComparecimento ? 'comparecimento' : 'afastamento'} gerado!` });
    } catch (error) {
      console.error('Erro ao gerar atestado PDF:', error);
      toast({ variant: "destructive", title: "Erro", description: "Falha ao gerar o atestado PDF." });
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const generatePrescriptionPDF = async () => {
    if (!clientData) {
      toast({ variant: "destructive", title: "Erro", description: "Dados do paciente não disponíveis." });
      return;
    }
    
    const PRESCRIPTION_TYPES = {
      simples: { titulo: 'RECEITUÁRIO SIMPLES', subtitulo: 'Branca Comum', cor: 0 },
      controle_especial: { titulo: 'RECEITA DE CONTROLE ESPECIAL', subtitulo: '2 Vias - Lista C', cor: 0 },
      receita_b: { titulo: 'RECEITA B - PSICOTRÓPICOS', subtitulo: 'Azul - Lista B1/B2', cor: 0x3B82F6 },
      receita_a: { titulo: 'RECEITA A - ENTORPECENTES', subtitulo: 'Amarela - Lista A1/A2/A3', cor: 0xF59E0B },
    };
    
    const config = PRESCRIPTION_TYPES[prescricaoTipo];
    
    setIsGeneratingPDF(true);
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 20;
      let y = 25;
      
      if (prescricaoTipo === 'receita_b' || prescricaoTipo === 'receita_a') {
        const r = (config.cor >> 16) & 255;
        const g = (config.cor >> 8) & 255;
        const b = config.cor & 255;
        doc.setDrawColor(r, g, b);
        doc.setLineWidth(3);
        doc.rect(10, 10, pageWidth - 20, doc.internal.pageSize.getHeight() - 20);
        doc.setLineWidth(0.5);
      }
      
      if (clinicSettings) {
        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        doc.text(clinicSettings.clinicName || '', pageWidth / 2, y, { align: 'center' });
        y += 10;
      }
      
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      if (prescricaoTipo === 'receita_b') {
        doc.setTextColor(59, 130, 246);
      } else if (prescricaoTipo === 'receita_a') {
        doc.setTextColor(245, 158, 11);
      }
      doc.text(config.titulo, pageWidth / 2, y, { align: 'center' });
      y += 6;
      
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text(config.subtitulo, pageWidth / 2, y, { align: 'center' });
      doc.setTextColor(0);
      y += 12;
      
      doc.setDrawColor(0);
      doc.line(margin, y, pageWidth - margin, y);
      y += 10;
      
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('IDENTIFICAÇÃO DO PACIENTE', margin, y);
      y += 8;
      
      doc.setFont('helvetica', 'normal');
      doc.text(`Nome: ${(clientData.fullName || patientName).toUpperCase()}`, margin, y);
      y += 6;
      doc.text(`CPF: ${clientData.cpf || '-'}`, margin, y);
      y += 10;
      
      doc.setDrawColor(200);
      doc.line(margin, y, pageWidth - margin, y);
      y += 10;
      
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('PRESCRIÇÃO:', margin, y);
      y += 10;
      
      doc.setFont('helvetica', 'normal');
      const prescriptionLines = (formData.prescriptions || '').split('\n');
      let prescNumber = 1;
      prescriptionLines.forEach((line) => {
        if (line.trim()) {
          const cleanLine = line.trim().replace(/^\d+[\.\)]\s*/, '');
          const splitLine = doc.splitTextToSize(`${prescNumber}. ${cleanLine}`, pageWidth - margin * 2);
          doc.text(splitLine, margin, y);
          y += splitLine.length * 6 + 4;
          prescNumber++;
        }
      });
      
      y += 15;
      doc.text(`Data: ${format(new Date(), 'dd/MM/yyyy')}`, margin, y);
      y += 25;
      
      doc.setDrawColor(0);
      doc.line(pageWidth / 2 - 45, y, pageWidth / 2 + 45, y);
      y += 5;
      doc.setFontSize(9);
      doc.text('Assinatura e Carimbo do Médico(a)', pageWidth / 2, y, { align: 'center' });
      
      const tipoLabel = {
        simples: 'simples',
        controle_especial: 'controle_especial',
        receita_b: 'receita_B_azul',
        receita_a: 'receita_A_amarela'
      };
      
      const fileName = `receita_${tipoLabel[prescricaoTipo]}_${patientName.replace(/\s+/g, '_')}_${format(new Date(), 'ddMMyyyy')}.pdf`;
      doc.save(fileName);
      
      toast({ title: "Sucesso", description: `${config.titulo} gerada com sucesso!` });
    } catch (error) {
      console.error('Erro ao gerar receita PDF:', error);
      toast({ variant: "destructive", title: "Erro", description: "Falha ao gerar a receita PDF." });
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
      
      doc.setDrawColor(0);
      doc.line(pageWidth / 2 - 40, y, pageWidth / 2 + 40, y);
      y += 5;
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.text("Assinatura e Carimbo do Médico(a)", pageWidth / 2, y, { align: "center" });
      
      const fileName = `solicitacao_exames_${patientName.replace(/\s+/g, '_')}_${format(new Date(), 'ddMMyyyy')}.pdf`;
      doc.save(fileName);
      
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

    setIsSaving(true);
    try {
      await fetch(`/api/attendance-records/${attendanceRecordId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mainComplaint: formData.mainComplaint,
          historyPresentIllness: formData.historyPresentIllness,
          physicalExamination: formData.physicalExamination,
          diagnosis: formData.diagnosis,
          treatmentPlan: formData.treatmentPlan,
          prescriptions: formData.prescriptions,
          examRequests: formData.examRequests,
          returnDate: formData.returnDate,
          observations: formData.observations,
        }),
      });
      setLastSaved(new Date());
    } catch (error) {
      console.error('Error saving attendance record:', error);
      toast({ title: "Erro ao salvar", description: "Não foi possível salvar os dados", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  }, [attendanceRecordId, formData, toast]);

  const handleFieldChange = useCallback((field: keyof MedicalFormData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }
    autoSaveTimeoutRef.current = setTimeout(() => {
      saveFormData();
    }, 2000);
  }, [saveFormData]);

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

        const socket = io({ transports: ["websocket"] });
        socketRef.current = socket;

        socket.on("connect", () => {
          console.log("[Socket] Connected as:", userIdRef.current);
          socket.emit("join-room", roomId, userIdRef.current);
          isReadyRef.current = true;
          
          if (pendingUserConnectedRef.current) {
            handleUserConnected(pendingUserConnectedRef.current);
            pendingUserConnectedRef.current = null;
          }
        });

        socket.on("user-connected", handleUserConnected);
        socket.on("offer", handleOffer);
        socket.on("answer", handleAnswer);
        socket.on("ice-candidate", handleIceCandidate);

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
      saveFormData();
      
      localStreamRef.current?.getTracks().forEach(track => track.stop());
      peerConnectionRef.current?.close();
      socketRef.current?.disconnect();
    };
  }, [roomId, handleUserConnected, handleOffer, handleAnswer, handleIceCandidate, saveFormData]);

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
    setIsExpanded(!isExpanded);
  };

  const endCall = async () => {
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }
    await saveFormData();
    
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
    const target = e.target as HTMLElement;
    const tagName = target.tagName.toLowerCase();
    const isInteractive = ['input', 'textarea', 'select', 'button', 'a'].includes(tagName) ||
      target.closest('input, textarea, select, button, a') !== null ||
      target.getAttribute('contenteditable') === 'true';
    
    if (!isInteractive) {
      e.stopPropagation();
    }
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'anamnese':
        return (
          <div className="space-y-4">
            <div className="flex items-center gap-2 flex-wrap pb-3 border-b border-slate-700">
              {!isRecording && !audioUrl && !isProcessingAI && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={startRecording}
                  className="h-7 bg-transparent border-white text-white hover:bg-white/10 text-xs gap-1.5 rounded-full"
                >
                  <Circle className="w-3 h-3 fill-red-500 text-red-500" />
                  Gravar Consulta
                  {recordingCredits && (
                    <span className="ml-1 opacity-70">({recordingCredits.credits})</span>
                  )}
                </Button>
              )}
              
              {isRecording && (
                <>
                  <div className="flex items-center gap-1.5 px-3 py-1.5 bg-red-600/20 border border-red-500/50 rounded-full">
                    <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                    <span className="text-red-400 text-xs font-mono">{formatDuration(recordingDuration)}</span>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={stopRecording}
                    className="h-7 bg-transparent border-white text-white hover:bg-white/10 text-xs gap-1.5 rounded-full"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    Parar
                  </Button>
                </>
              )}
              
              {isProcessingAI && (
                <div className="flex items-center gap-2 px-3 py-1.5 bg-[#4a9f91]/20 border border-[#4a9f91]/50 rounded-full">
                  <Loader2 className="w-3 h-3 animate-spin text-[#4a9f91]" />
                  <span className="text-[#4a9f91] text-xs">Processando IA...</span>
                </div>
              )}
              
              {audioUrl && !isProcessingAI && aiResults && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={applyAiSuggestions}
                    className="h-7 bg-transparent border-white text-white hover:bg-white/10 text-xs gap-1.5 rounded-full"
                  >
                    <Sparkles className="w-3 h-3" />
                    Aplicar Sugestões IA
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={resetRecording}
                    className="h-7 bg-transparent border-white text-white hover:bg-white/10 text-xs rounded-full"
                  >
                    Nova Gravação
                  </Button>
                </>
              )}
            </div>
            
            {transcriptionText && (
              <div className="p-2 bg-slate-700/50 rounded-lg border border-slate-600">
                <p className="text-xs text-slate-400 mb-1">Transcrição:</p>
                <p className="text-xs text-white leading-relaxed max-h-20 overflow-y-auto">{transcriptionText}</p>
              </div>
            )}
            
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
              <div className="flex items-center justify-between mb-3">
                <Label className="text-slate-300 text-sm">Prescrições</Label>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPrescricaoModalOpen(true)}
                  disabled={!formData.prescriptions?.trim()}
                  className="h-6 bg-transparent border-white text-white hover:bg-white/10 text-xs gap-1 rounded-full px-3"
                >
                  <Download className="w-3 h-3" />
                  Gerar Receituário
                </Button>
              </div>
              <Textarea
                value={formData.prescriptions}
                onChange={(e) => handleFieldChange('prescriptions', e.target.value)}
                placeholder="Liste as prescrições médicas..."
                className="bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[150px] resize-none"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-3">
                <Label className="text-slate-300 text-sm">Solicitação de Exames</Label>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={generateExamRequestPDF}
                  disabled={isGeneratingPDF || !formData.examRequests?.trim()}
                  className="h-6 bg-transparent border-white text-white hover:bg-white/10 text-xs gap-1 rounded-full px-3"
                >
                  {isGeneratingPDF ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                  Baixar Exames PDF
                </Button>
              </div>
              <Textarea
                value={formData.examRequests}
                onChange={(e) => handleFieldChange('examRequests', e.target.value)}
                placeholder="Liste os exames solicitados..."
                className="bg-slate-700/50 border-slate-600 text-white placeholder:text-slate-500 min-h-[100px] resize-none"
              />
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
            
            <div className="pt-2">
              <Button
                size="sm"
                variant="outline"
                onClick={generateAtestadoPDF}
                disabled={isGeneratingPDF}
                className="h-7 bg-transparent border-white text-white hover:bg-white/10 text-xs gap-1.5 rounded-full px-3"
              >
                {isGeneratingPDF ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                {atestadoTipo === 'comparecimento' ? 'Baixar Atestado de Comparecimento' : 'Baixar Atestado Médico'}
              </Button>
            </div>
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
          <div className="flex-1 relative">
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
      
      {/* Modal de Seleção de Tipo de Receita */}
      <Dialog open={prescricaoModalOpen} onOpenChange={setPrescricaoModalOpen}>
        <DialogContent className="sm:max-w-[550px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-[#4a9f91]" />
              Gerar Receituário
            </DialogTitle>
            <DialogDescription>
              Selecione o tipo de receita conforme Portaria SVS/MS nº 344/98 (ANVISA)
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-4">
            <button
              type="button"
              onClick={() => setPrescricaoTipo('simples')}
              className={cn(
                "w-full p-4 text-left rounded-xl border-2 transition-all",
                prescricaoTipo === 'simples'
                  ? "border-[#4a9f91] bg-[#4a9f91]/5"
                  : "border-slate-200 hover:border-slate-300 bg-white"
              )}
            >
              <div className="flex items-start gap-3">
                <div className={cn(
                  "w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 shrink-0",
                  prescricaoTipo === 'simples' ? "border-[#4a9f91] bg-[#4a9f91]" : "border-slate-300"
                )}>
                  {prescricaoTipo === 'simples' && <Check className="h-3 w-3 text-white" />}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-800">Receita Simples</span>
                    <span className="text-xs text-slate-600">Branca Comum</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Medicamentos não controlados e tarja vermelha sem retenção
                  </p>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setPrescricaoTipo('controle_especial')}
              className={cn(
                "w-full p-4 text-left rounded-xl border-2 transition-all",
                prescricaoTipo === 'controle_especial'
                  ? "border-[#4a9f91] bg-[#4a9f91]/5"
                  : "border-slate-200 hover:border-slate-300 bg-white"
              )}
            >
              <div className="flex items-start gap-3">
                <div className={cn(
                  "w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 shrink-0",
                  prescricaoTipo === 'controle_especial' ? "border-[#4a9f91] bg-[#4a9f91]" : "border-slate-300"
                )}>
                  {prescricaoTipo === 'controle_especial' && <Check className="h-3 w-3 text-white" />}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-800">Controle Especial</span>
                    <span className="text-xs text-slate-600">2 Vias</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Medicamentos Lista C (antidepressivos, anticonvulsivantes)
                  </p>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setPrescricaoTipo('receita_b')}
              className={cn(
                "w-full p-4 text-left rounded-xl border-2 transition-all",
                prescricaoTipo === 'receita_b'
                  ? "border-blue-600 bg-blue-50"
                  : "border-slate-200 hover:border-blue-200 bg-white"
              )}
            >
              <div className="flex items-start gap-3">
                <div className={cn(
                  "w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 shrink-0",
                  prescricaoTipo === 'receita_b' ? "border-blue-600 bg-blue-600" : "border-slate-300"
                )}>
                  {prescricaoTipo === 'receita_b' && <Check className="h-3 w-3 text-white" />}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-800">Receita B</span>
                    <span className="text-xs text-blue-700 font-medium">Azul - Psicotrópicos</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Medicamentos Lista B1/B2 (benzodiazepínicos, estimulantes)
                  </p>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setPrescricaoTipo('receita_a')}
              className={cn(
                "w-full p-4 text-left rounded-xl border-2 transition-all",
                prescricaoTipo === 'receita_a'
                  ? "border-amber-500 bg-amber-50"
                  : "border-slate-200 hover:border-amber-200 bg-white"
              )}
            >
              <div className="flex items-start gap-3">
                <div className={cn(
                  "w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 shrink-0",
                  prescricaoTipo === 'receita_a' ? "border-amber-500 bg-amber-500" : "border-slate-300"
                )}>
                  {prescricaoTipo === 'receita_a' && <Check className="h-3 w-3 text-white" />}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-800">Receita A</span>
                    <span className="text-xs text-amber-700 font-medium">Amarela - Entorpecentes</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Medicamentos Lista A1/A2/A3 (morfina, fentanil, metadona)
                  </p>
                </div>
              </div>
            </button>
          </div>
          
          <DialogFooter className="flex gap-3 sm:flex-row">
            <Button
              variant="outline"
              onClick={() => setPrescricaoModalOpen(false)}
              className="flex-1 rounded-full border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              Cancelar
            </Button>
            <Button
              onClick={() => {
                generatePrescriptionPDF();
                setPrescricaoModalOpen(false);
              }}
              disabled={isGeneratingPDF}
              className="flex-1 bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
            >
              {isGeneratingPDF ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
              Gerar Receita PDF
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>,
    portalTarget
  );
}

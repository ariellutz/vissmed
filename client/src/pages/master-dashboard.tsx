import { useState, useEffect } from "react";
import logoVissmed from "@/assets/vissmed-pocket-logo.png";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Building2, Users, AlertCircle, Plus, LogOut, Trash2, User, DoorOpen, Key, Search, Wallet, CheckCircle2, History, Calendar, Loader2, ChevronLeft, ChevronRight, ChevronDown, Eye, EyeOff, Check, X, Zap, Star, Rocket, CreditCard, MessageSquare, Monitor, Globe, Stethoscope, Brain, Mic, FileSignature, Bell, Volume2, LayoutDashboard, ArrowLeftRight, Info, ShieldCheck, ShieldX, Mail, Phone, MapPin, Hash, Pause, Ban, UserCog, Percent, DollarSign, RotateCcw, Lock, Plug, Sparkles, ShieldAlert, Smartphone, TrendingUp, Download } from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";

interface Clinic {
  id: number;
  name: string;
  cnpj: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  planTier: "basic" | "premium" | "enterprise";
  status: "active" | "suspended" | "cancelled";
  billingCycle?: "monthly" | "annual";
  moduleWaitlist?: boolean;
  moduleAiTranscription?: boolean;
  moduleTelemedicine?: boolean;
  moduleAutoConfirmation?: boolean;
  moduleOnlinePayments?: boolean;
  modulePublicBooking?: boolean;
  moduleTvPanel?: boolean;
  moduleApi?: boolean;
  modulePsychology?: boolean;
  moduleVoiceChat?: boolean;
  moduleSignature?: boolean;
  moduleReminders?: boolean;
  moduleTts?: boolean;
  moduleDashboardMulti?: boolean;
  moduleRepasses?: boolean;
  maxTeamMembers?: number;
  maxAdminUsers?: number;
  maxConvenios?: number;
  maxApiKeys?: number;
  onlineFeePixPercent?: string;
  onlineFeeCreditPercent?: string;
  onlineFeeDebitPercent?: string;
  onlineFeeApplePayPercent?: string;
  onlineFeeGooglePayPercent?: string;
  monthlyCredits?: number;
  currentCredits?: number;
  monthlyMessageCredits?: number;
  currentMessageCredits?: number;
  creditsResetDay?: number;
  monthlyPrice?: string;
}

interface ClinicStats {
  total: number;
  active: number;
  suspended: number;
}

interface ClinicRevenue {
  clinicId: string;
  totalRevenue: string;
}

export default function MasterDashboard() {
  const { user, logout } = useAuth();
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [clinicRevenues, setClinicRevenues] = useState<ClinicRevenue[]>([]);
  const [stats, setStats] = useState<ClinicStats>({ total: 0, active: 0, suspended: 0 });
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedClinic, setSelectedClinic] = useState<Clinic | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [adminPasswordData, setAdminPasswordData] = useState({
    newPassword: "",
    confirmPassword: "",
  });
  const [isResettingAdminPassword, setIsResettingAdminPassword] = useState(false);
  const [isEnteringClinic, setIsEnteringClinic] = useState(false);
  const [clinicAdminName, setClinicAdminName] = useState("");
  const [sitePlanPrices, setSitePlanPrices] = useState<Record<string, { priceMonthly: string; priceAnnual: string }>>({});
  const [aiDefaultsOpen, setAiDefaultsOpen] = useState(false);
  const [aiDefaults, setAiDefaults] = useState({
    defaultAiConsultationProvider: '',
    defaultAiConsultationToken: '',
    defaultAiConsultationModel: '',
    defaultAiConsultationBaseUrl: '',
    defaultAiPsychologyProvider: '',
    defaultAiPsychologyToken: '',
    defaultAiPsychologyModel: '',
    defaultAiPsychologyBaseUrl: '',
    defaultFocusNfeToken: '',
  });
  const [aiDefaultsSaving, setAiDefaultsSaving] = useState(false);
  const [showAiDefaultToken, setShowAiDefaultToken] = useState({ consultation: false, psychology: false, focusNfe: false });
  const [aiDefaultValidation, setAiDefaultValidation] = useState<{ consultation: { status: 'idle' | 'loading' | 'valid' | 'invalid'; message?: string }; psychology: { status: 'idle' | 'loading' | 'valid' | 'invalid'; message?: string } }>({ consultation: { status: 'idle' }, psychology: { status: 'idle' } });
  const [editFormData, setEditFormData] = useState({
    name: "",
    cnpj: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    plan: "basic" as "basic" | "premium" | "enterprise",
    billingCycle: "monthly" as "monthly" | "annual",
    status: "active" as "active" | "suspended" | "cancelled",
    moduleWaitlist: true,
    moduleAiTranscription: true,
    moduleTelemedicine: false,
    moduleAutoConfirmation: false,
    moduleOnlinePayments: false,
    modulePublicBooking: true,
    moduleTvPanel: true,
    moduleApi: false,
    modulePsychology: false,
    moduleVoiceChat: false,
    moduleSignature: false,
    moduleReminders: false,
    moduleTts: false,
    moduleDashboardMulti: false,
    moduleRepasses: false,
    maxTeamMembers: 3,
    maxAdminUsers: 2,
    maxConvenios: 5,
    maxApiKeys: 0,
    onlineFeePixPercent: '0',
    onlineFeeCreditPercent: '0',
    onlineFeeDebitPercent: '0',
    onlineFeeApplePayPercent: '0',
    onlineFeeGooglePayPercent: '0',
    monthlyCredits: 50,
    currentCredits: 50,
    monthlyMessageCredits: 100,
    currentMessageCredits: 100,
    creditsResetDay: 1,
    monthlyPrice: "197.00",
    focusNfeToken: "",
    nfseAmbiente: "homologacao",
    nfseAliquotaIss: "5.00",
    nfseItemListaServico: "0801",
    nfseCodigoTributarioMunicipio: "",
    aiConsultationProvider: "gemini",
    aiConsultationToken: "",
    aiConsultationModel: "",
    aiConsultationBaseUrl: "",
    aiPsychologyProvider: "gemini",
    aiPsychologyToken: "",
    aiPsychologyModel: "",
    aiPsychologyBaseUrl: "",
  });

  const [repasseMonth, setRepasseMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [repasseData, setRepasseData] = useState<any[]>([]);
  const [repasseLoading, setRepasseLoading] = useState(false);
  const [transferHistory, setTransferHistory] = useState<any[]>([]);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyClinicFilter, setHistoryClinicFilter] = useState<string>('');
  const [historyLoading, setHistoryLoading] = useState(false);
  const [creatingTransfer, setCreatingTransfer] = useState<string | null>(null);
  const [transactionsModalOpen, setTransactionsModalOpen] = useState(false);
  const [transactionsData, setTransactionsData] = useState<any[]>([]);
  const [transactionsLoading, setTransactionsLoading] = useState(false);
  const [transactionsClinicName, setTransactionsClinicName] = useState('');
  const [clinicsSectionOpen, setClinicsSectionOpen] = useState(true);

  const [aiTokenValidation, setAiTokenValidation] = useState<{
    consultation: { status: 'idle' | 'loading' | 'valid' | 'invalid'; message?: string };
    psychology:   { status: 'idle' | 'loading' | 'valid' | 'invalid'; message?: string };
  }>({ consultation: { status: 'idle' }, psychology: { status: 'idle' } });
  const [showAiToken, setShowAiToken] = useState({ consultation: false, psychology: false });

  function detectAiProvider(token: string): string {
    if (token.startsWith('AIza')) return 'gemini';
    if (token.startsWith('sk-ant-')) return 'anthropic';
    if (token.startsWith('sk-')) return 'openai';
    return '';
  }

  function handleAiTokenChange(field: 'consultation' | 'psychology', value: string) {
    const detected = detectAiProvider(value);
    const providerKey = field === 'consultation' ? 'aiConsultationProvider' : 'aiPsychologyProvider';
    const tokenKey = field === 'consultation' ? 'aiConsultationToken' : 'aiPsychologyToken';
    const modelKey = field === 'consultation' ? 'aiConsultationModel' : 'aiPsychologyModel';
    const baseUrlKey = field === 'consultation' ? 'aiConsultationBaseUrl' : 'aiPsychologyBaseUrl';
    setEditFormData(prev => ({
      ...prev,
      [tokenKey]: value,
      ...(detected ? { [providerKey]: detected, [modelKey]: '', [baseUrlKey]: '' } : {}),
    }));
    setAiTokenValidation(prev => ({ ...prev, [field]: { status: 'idle' } }));
  }

  async function validateAiToken(field: 'consultation' | 'psychology') {
    const token = field === 'consultation' ? editFormData.aiConsultationToken : editFormData.aiPsychologyToken;
    const provider = field === 'consultation' ? editFormData.aiConsultationProvider : editFormData.aiPsychologyProvider;
    const baseUrl = field === 'consultation' ? editFormData.aiConsultationBaseUrl : editFormData.aiPsychologyBaseUrl;
    if (!token) return;
    setAiTokenValidation(prev => ({ ...prev, [field]: { status: 'loading' } }));
    try {
      const res = await fetch('/api/master/validate-ai-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ token, provider, baseUrl }),
      });
      const data = await res.json();
      setAiTokenValidation(prev => ({
        ...prev,
        [field]: { status: data.valid ? 'valid' : 'invalid', message: data.error },
      }));
      if (data.valid && data.provider) {
        const providerKey = field === 'consultation' ? 'aiConsultationProvider' : 'aiPsychologyProvider';
        setEditFormData(prev => ({ ...prev, [providerKey]: data.provider }));
      }
    } catch {
      setAiTokenValidation(prev => ({ ...prev, [field]: { status: 'invalid', message: 'Erro de conexão' } }));
    }
  }

  const PLAN_SLUG_MAP: Record<string, string> = { basic: 'basico', premium: 'premium', enterprise: 'enterprise' };
  const basePlanDefaults = {
    basic: {
      credits: 50, messageCredits: 100,
      priceMonthly: "197.00", priceAnnual: "167.00",
      maxTeamMembers: 3, maxAdminUsers: 2, maxConvenios: 5, maxApiKeys: 0,
      moduleWaitlist: true, moduleAiTranscription: true, moduleTelemedicine: false,
      moduleAutoConfirmation: false, moduleOnlinePayments: false, modulePublicBooking: true,
      moduleTvPanel: true, moduleApi: false, modulePsychology: false, moduleVoiceChat: false,
      moduleSignature: false, moduleReminders: false, moduleTts: false,
      moduleDashboardMulti: false, moduleRepasses: false,
    },
    premium: {
      credits: 500, messageCredits: 500,
      priceMonthly: "397.00", priceAnnual: "327.00",
      maxTeamMembers: 10, maxAdminUsers: 5, maxConvenios: 20, maxApiKeys: 2,
      moduleWaitlist: true, moduleAiTranscription: true, moduleTelemedicine: true,
      moduleAutoConfirmation: true, moduleOnlinePayments: true, modulePublicBooking: true,
      moduleTvPanel: true, moduleApi: true, modulePsychology: true, moduleVoiceChat: true,
      moduleSignature: true, moduleReminders: true, moduleTts: false,
      moduleDashboardMulti: false, moduleRepasses: false,
    },
    enterprise: {
      credits: 2000, messageCredits: 2000,
      priceMonthly: "697.00", priceAnnual: "547.00",
      maxTeamMembers: 999, maxAdminUsers: 999, maxConvenios: 999, maxApiKeys: 999,
      moduleWaitlist: true, moduleAiTranscription: true, moduleTelemedicine: true,
      moduleAutoConfirmation: true, moduleOnlinePayments: true, modulePublicBooking: true,
      moduleTvPanel: true, moduleApi: true, modulePsychology: true, moduleVoiceChat: true,
      moduleSignature: true, moduleReminders: true, moduleTts: true,
      moduleDashboardMulti: true, moduleRepasses: true,
    },
  } as const;

  const planDefaults = (["basic", "premium", "enterprise"] as const).reduce((acc, tier) => {
    const base = basePlanDefaults[tier];
    const override = sitePlanPrices[PLAN_SLUG_MAP[tier]];
    acc[tier] = (override
      ? { ...base, priceMonthly: override.priceMonthly, priceAnnual: override.priceAnnual }
      : { ...base }) as any;
    return acc;
  }, {} as Record<string, typeof basePlanDefaults.basic>);

  const formatCNPJ = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 14);
    return digits
      .replace(/(\d{2})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1/$2')
      .replace(/(\d{4})(\d)/, '$1-$2');
  };

  const formatPhone = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 11);
    if (digits.length <= 10) {
      return digits
        .replace(/(\d{2})(\d)/, '($1) $2')
        .replace(/(\d{4})(\d)/, '$1-$2');
    }
    return digits
      .replace(/(\d{2})(\d)/, '($1) $2')
      .replace(/(\d{5})(\d)/, '$1-$2');
  };

  const formatWhatsAppLink = (phone: string) => {
    const cleaned = phone.replace(/\D/g, '');
    const formatted = cleaned.startsWith('55') ? cleaned : `55${cleaned}`;
    return `https://wa.me/${formatted}`;
  };

  const getClinicRevenue = (clinicId: number): string => {
    const revenue = clinicRevenues.find(r => r.clinicId === String(clinicId));
    const value = parseFloat(revenue?.totalRevenue || "0");
    return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  };

  const [formData, setFormData] = useState({
    name: "",
    cnpj: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    plan: "basic" as "basic" | "premium" | "enterprise",
    billingCycle: "monthly" as "monthly" | "annual",
    moduleWaitlist: true,
    moduleAiTranscription: true,
    moduleTelemedicine: false,
    moduleAutoConfirmation: false,
    moduleOnlinePayments: false,
    modulePublicBooking: true,
    moduleTvPanel: true,
    moduleApi: false,
    modulePsychology: false,
    moduleVoiceChat: false,
    moduleSignature: false,
    moduleReminders: false,
    moduleTts: false,
    moduleDashboardMulti: false,
    moduleRepasses: false,
    maxTeamMembers: 3,
    maxAdminUsers: 2,
    maxConvenios: 5,
    maxApiKeys: 0,
    onlineFeePixPercent: '0',
    onlineFeeCreditPercent: '0',
    onlineFeeDebitPercent: '0',
    onlineFeeApplePayPercent: '0',
    onlineFeeGooglePayPercent: '0',
    monthlyCredits: 50,
    monthlyMessageCredits: 100,
    creditsResetDay: 1,
    monthlyPrice: "197.00",
    adminName: "",
    adminUsername: "",
    adminPassword: "",
  });

  const handlePlanChange = (value: "basic" | "premium" | "enterprise") => {
    const defaults = planDefaults[value];
    setFormData({
      ...formData,
      plan: value,
      monthlyCredits: defaults.credits,
      monthlyMessageCredits: defaults.messageCredits,
      monthlyPrice: formData.billingCycle === 'annual' ? defaults.priceAnnual : defaults.priceMonthly,
      maxTeamMembers: defaults.maxTeamMembers,
      maxAdminUsers: defaults.maxAdminUsers,
      maxConvenios: defaults.maxConvenios,
      maxApiKeys: defaults.maxApiKeys,
      moduleWaitlist: defaults.moduleWaitlist,
      moduleAiTranscription: defaults.moduleAiTranscription,
      moduleTelemedicine: defaults.moduleTelemedicine,
      moduleAutoConfirmation: defaults.moduleAutoConfirmation,
      moduleOnlinePayments: defaults.moduleOnlinePayments,
      modulePublicBooking: defaults.modulePublicBooking,
      moduleTvPanel: defaults.moduleTvPanel,
      moduleApi: defaults.moduleApi,
      modulePsychology: defaults.modulePsychology,
      moduleVoiceChat: defaults.moduleVoiceChat,
      moduleSignature: defaults.moduleSignature,
      moduleReminders: defaults.moduleReminders,
      moduleTts: defaults.moduleTts,
      moduleDashboardMulti: defaults.moduleDashboardMulti,
      moduleRepasses: defaults.moduleRepasses,
    });
  };

  const fetchClinics = async () => {
    try {
      setIsLoading(true);
      const [clinicsResponse, revenuesResponse] = await Promise.all([
        fetch("/api/master/clinics", { credentials: "include" }),
        fetch("/api/master/clinics/revenues", { credentials: "include" }),
      ]);
      
      if (clinicsResponse.ok) {
        const data = await clinicsResponse.json();
        setClinics(data);
        const total = data.length;
        const active = data.filter((c: Clinic) => c.status === "active").length;
        const suspended = data.filter((c: Clinic) => c.status === "suspended").length;
        setStats({ total, active, suspended });
      }
      
      if (revenuesResponse.ok) {
        const revenuesData = await revenuesResponse.json();
        setClinicRevenues(revenuesData);
      }
    } catch (error) {
      console.error("Erro ao buscar clínicas:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchClinics();
    (async () => {
      try {
        const res = await fetch('/api/master/site-plans', { credentials: 'include' });
        if (!res.ok) return;
        const data = await res.json();
        const map: Record<string, { priceMonthly: string; priceAnnual: string }> = {};
        (data.plans || []).forEach((p: any) => {
          if (p?.slug) {
            map[p.slug] = {
              priceMonthly: Number(p.priceMonthly).toFixed(2),
              priceAnnual: Number(p.priceAnnual).toFixed(2),
            };
          }
        });
        setSitePlanPrices(map);
      } catch {}
    })();
    (async () => {
      try {
        const res = await fetch('/api/master/app-settings', { credentials: 'include' });
        if (!res.ok) return;
        const data = await res.json();
        setAiDefaults({
          defaultAiConsultationProvider: data.defaultAiConsultationProvider || '',
          defaultAiConsultationToken: data.defaultAiConsultationToken || '',
          defaultAiConsultationModel: data.defaultAiConsultationModel || '',
          defaultAiConsultationBaseUrl: data.defaultAiConsultationBaseUrl || '',
          defaultAiPsychologyProvider: data.defaultAiPsychologyProvider || '',
          defaultAiPsychologyToken: data.defaultAiPsychologyToken || '',
          defaultAiPsychologyModel: data.defaultAiPsychologyModel || '',
          defaultAiPsychologyBaseUrl: data.defaultAiPsychologyBaseUrl || '',
          defaultFocusNfeToken: data.defaultFocusNfeToken || '',
        });
      } catch {}
    })();
  }, []);

  const handleAiDefaultTokenChange = (field: 'consultation' | 'psychology', value: string) => {
    const detected = detectAiProvider(value);
    const tokenKey = field === 'consultation' ? 'defaultAiConsultationToken' : 'defaultAiPsychologyToken';
    const providerKey = field === 'consultation' ? 'defaultAiConsultationProvider' : 'defaultAiPsychologyProvider';
    setAiDefaults(prev => ({
      ...prev,
      [tokenKey]: value,
      ...(detected ? { [providerKey]: detected } : {}),
    }));
    setAiDefaultValidation(prev => ({ ...prev, [field]: { status: 'idle' } }));
  };

  const validateAiDefaultToken = async (field: 'consultation' | 'psychology') => {
    const token = field === 'consultation' ? aiDefaults.defaultAiConsultationToken : aiDefaults.defaultAiPsychologyToken;
    const provider = field === 'consultation' ? aiDefaults.defaultAiConsultationProvider : aiDefaults.defaultAiPsychologyProvider;
    const baseUrl = field === 'consultation' ? aiDefaults.defaultAiConsultationBaseUrl : aiDefaults.defaultAiPsychologyBaseUrl;
    if (!token) return;
    setAiDefaultValidation(prev => ({ ...prev, [field]: { status: 'loading' } }));
    try {
      const res = await fetch('/api/master/validate-ai-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ token, provider, baseUrl }),
      });
      const data = await res.json();
      setAiDefaultValidation(prev => ({ ...prev, [field]: { status: data.valid ? 'valid' : 'invalid', message: data.error } }));
    } catch {
      setAiDefaultValidation(prev => ({ ...prev, [field]: { status: 'invalid', message: 'Erro de conexão' } }));
    }
  };

  const saveAiDefaults = async () => {
    setAiDefaultsSaving(true);
    try {
      const res = await fetch('/api/master/app-settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(aiDefaults),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Erro ao salvar');
      }
      toast.success('Configurações de IA salvas. Serão aplicadas a novas clínicas.');
    } catch (e: any) {
      toast.error(e.message || 'Erro ao salvar configurações');
    } finally {
      setAiDefaultsSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const payload = {
        clinic: {
          name: formData.name,
          cnpj: formData.cnpj,
          email: formData.email,
          phone: formData.phone,
          address: formData.address,
          city: formData.city,
          state: formData.state,
          planTier: formData.plan,
          billingCycle: formData.billingCycle,
          moduleWaitlist: formData.moduleWaitlist,
          moduleAiTranscription: formData.moduleAiTranscription,
          moduleTelemedicine: formData.moduleTelemedicine,
          moduleAutoConfirmation: formData.moduleAutoConfirmation,
          moduleOnlinePayments: formData.moduleOnlinePayments,
          modulePublicBooking: formData.modulePublicBooking,
          moduleTvPanel: formData.moduleTvPanel,
          moduleApi: formData.moduleApi,
          modulePsychology: formData.modulePsychology,
          moduleVoiceChat: formData.moduleVoiceChat,
          moduleSignature: formData.moduleSignature,
          moduleReminders: formData.moduleReminders,
          moduleTts: formData.moduleTts,
          moduleDashboardMulti: formData.moduleDashboardMulti,
          moduleRepasses: formData.moduleRepasses,
          maxTeamMembers: formData.maxTeamMembers,
          maxAdminUsers: formData.maxAdminUsers,
          maxConvenios: formData.maxConvenios,
          maxApiKeys: formData.maxApiKeys,
          onlineFeePixPercent: formData.onlineFeePixPercent,
          onlineFeeCreditPercent: formData.onlineFeeCreditPercent,
          onlineFeeDebitPercent: formData.onlineFeeDebitPercent,
          onlineFeeApplePayPercent: formData.onlineFeeApplePayPercent,
          onlineFeeGooglePayPercent: formData.onlineFeeGooglePayPercent,
          monthlyCredits: formData.monthlyCredits,
          currentCredits: formData.monthlyCredits,
          monthlyMessageCredits: formData.monthlyMessageCredits,
          currentMessageCredits: formData.monthlyMessageCredits,
          creditsResetDay: formData.creditsResetDay,
          monthlyPrice: formData.monthlyPrice,
        },
        admin: {
          name: formData.adminName,
          username: formData.adminUsername,
          password: formData.adminPassword,
        },
      };
      const response = await fetch("/api/master/clinics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        setIsModalOpen(false);
        setFormData({
          name: "", cnpj: "", email: "", phone: "", address: "", city: "", state: "",
          plan: "basic", billingCycle: "monthly",
          moduleWaitlist: true, moduleAiTranscription: true, moduleTelemedicine: false,
          moduleAutoConfirmation: false, moduleOnlinePayments: false, modulePublicBooking: true,
          moduleTvPanel: true, moduleApi: false, modulePsychology: false, moduleVoiceChat: false,
          moduleSignature: false, moduleReminders: false, moduleTts: false,
          moduleDashboardMulti: false, moduleRepasses: false,
          maxTeamMembers: 3, maxAdminUsers: 2, maxConvenios: 5, maxApiKeys: 0,
          onlineFeePixPercent: '0', onlineFeeCreditPercent: '0', onlineFeeDebitPercent: '0',
          onlineFeeApplePayPercent: '0', onlineFeeGooglePayPercent: '0',
          monthlyCredits: 50, monthlyMessageCredits: 100, creditsResetDay: 1, monthlyPrice: "197.00",
          adminName: "", adminUsername: "", adminPassword: "",
        });
        fetchClinics();
      }
    } catch (error) {
      console.error("Erro ao criar clínica:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogout = () => {
    logout();
  };

  const handleOpenEditModal = async (clinic: Clinic) => {
    setSelectedClinic(clinic);
    setClinicAdminName("");
    const editDefaults = (d: any) => ({
      name: d.name || "", cnpj: d.cnpj || "", email: d.email || "",
      phone: d.phone || "", address: d.address || "", city: d.city || "", state: d.state || "",
      plan: (d.planTier || "basic") as "basic" | "premium" | "enterprise",
      billingCycle: (d.billingCycle || "monthly") as "monthly" | "annual",
      status: (d.status || "active") as "active" | "suspended" | "cancelled",
      moduleWaitlist: d.moduleWaitlist ?? true, moduleAiTranscription: d.moduleAiTranscription ?? true,
      moduleTelemedicine: d.moduleTelemedicine ?? false, moduleAutoConfirmation: d.moduleAutoConfirmation ?? false,
      moduleOnlinePayments: d.moduleOnlinePayments ?? false, modulePublicBooking: d.modulePublicBooking ?? true,
      moduleTvPanel: d.moduleTvPanel ?? true, moduleApi: d.moduleApi ?? false,
      modulePsychology: d.modulePsychology ?? false, moduleVoiceChat: d.moduleVoiceChat ?? false,
      moduleSignature: d.moduleSignature ?? false, moduleReminders: d.moduleReminders ?? false,
      moduleTts: d.moduleTts ?? false, moduleDashboardMulti: d.moduleDashboardMulti ?? false,
      moduleRepasses: d.moduleRepasses ?? false,
      maxTeamMembers: d.maxTeamMembers ?? 3, maxAdminUsers: d.maxAdminUsers ?? 2,
      maxConvenios: d.maxConvenios ?? 5, maxApiKeys: d.maxApiKeys ?? 0,
      onlineFeePixPercent: d.onlineFeePixPercent || '0', onlineFeeCreditPercent: d.onlineFeeCreditPercent || '0',
      onlineFeeDebitPercent: d.onlineFeeDebitPercent || '0', onlineFeeApplePayPercent: d.onlineFeeApplePayPercent || '0',
      onlineFeeGooglePayPercent: d.onlineFeeGooglePayPercent || '0',
      monthlyCredits: d.monthlyCredits ?? 50, currentCredits: d.currentCredits ?? d.monthlyCredits ?? 50,
      monthlyMessageCredits: d.monthlyMessageCredits ?? 100,
      currentMessageCredits: d.currentMessageCredits ?? d.monthlyMessageCredits ?? 100,
      creditsResetDay: d.creditsResetDay || 1, monthlyPrice: d.monthlyPrice || "197.00",
      focusNfeToken: d.focusNfeToken || "",
      nfseAmbiente: d.nfseAmbiente || "homologacao",
      nfseAliquotaIss: d.nfseAliquotaIss || "5.00",
      nfseItemListaServico: d.nfseItemListaServico || "0801",
      nfseCodigoTributarioMunicipio: d.nfseCodigoTributarioMunicipio || "",
      aiConsultationProvider: d.aiConsultationProvider || "gemini", aiConsultationToken: d.aiConsultationToken || "",
      aiConsultationModel: d.aiConsultationModel || "", aiConsultationBaseUrl: d.aiConsultationBaseUrl || "",
      aiPsychologyProvider: d.aiPsychologyProvider || "gemini", aiPsychologyToken: d.aiPsychologyToken || "",
      aiPsychologyModel: d.aiPsychologyModel || "", aiPsychologyBaseUrl: d.aiPsychologyBaseUrl || "",
    });
    setEditFormData(editDefaults(clinic));
    setAiTokenValidation({ consultation: { status: 'idle' }, psychology: { status: 'idle' } });
    setShowAiToken({ consultation: false, psychology: false });
    setIsEditModalOpen(true);
    try {
      const response = await fetch(`/api/master/clinics/${clinic.id}`, {
        credentials: "include",
      });
      if (response.ok) {
        const data = await response.json();
        setEditFormData(editDefaults(data));
        if (data.admins && data.admins.length > 0) {
          setClinicAdminName(data.admins[0].name || "");
        }
      }
    } catch (error) {
      console.error("Erro ao buscar dados da clínica:", error);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClinic) return;
    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/master/clinics/${selectedClinic.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: editFormData.name,
          cnpj: editFormData.cnpj,
          email: editFormData.email,
          phone: editFormData.phone,
          address: editFormData.address,
          city: editFormData.city,
          state: editFormData.state,
          planTier: editFormData.plan,
          billingCycle: editFormData.billingCycle,
          status: editFormData.status,
          moduleWaitlist: editFormData.moduleWaitlist,
          moduleAiTranscription: editFormData.moduleAiTranscription,
          moduleTelemedicine: editFormData.moduleTelemedicine,
          moduleAutoConfirmation: editFormData.moduleAutoConfirmation,
          moduleOnlinePayments: editFormData.moduleOnlinePayments,
          modulePublicBooking: editFormData.modulePublicBooking,
          moduleTvPanel: editFormData.moduleTvPanel,
          moduleApi: editFormData.moduleApi,
          modulePsychology: editFormData.modulePsychology,
          moduleVoiceChat: editFormData.moduleVoiceChat,
          moduleSignature: editFormData.moduleSignature,
          moduleReminders: editFormData.moduleReminders,
          moduleTts: editFormData.moduleTts,
          moduleDashboardMulti: editFormData.moduleDashboardMulti,
          moduleRepasses: editFormData.moduleRepasses,
          maxTeamMembers: editFormData.maxTeamMembers,
          maxAdminUsers: editFormData.maxAdminUsers,
          maxConvenios: editFormData.maxConvenios,
          maxApiKeys: editFormData.maxApiKeys,
          onlineFeePixPercent: editFormData.onlineFeePixPercent,
          onlineFeeCreditPercent: editFormData.onlineFeeCreditPercent,
          onlineFeeDebitPercent: editFormData.onlineFeeDebitPercent,
          onlineFeeApplePayPercent: editFormData.onlineFeeApplePayPercent,
          onlineFeeGooglePayPercent: editFormData.onlineFeeGooglePayPercent,
          monthlyCredits: editFormData.monthlyCredits,
          currentCredits: editFormData.currentCredits,
          monthlyMessageCredits: editFormData.monthlyMessageCredits,
          currentMessageCredits: editFormData.currentMessageCredits,
          creditsResetDay: editFormData.creditsResetDay,
          monthlyPrice: editFormData.monthlyPrice,
          focusNfeToken: editFormData.focusNfeToken,
          nfseAmbiente: editFormData.nfseAmbiente,
          nfseAliquotaIss: editFormData.nfseAliquotaIss,
          nfseItemListaServico: editFormData.nfseItemListaServico,
          nfseCodigoTributarioMunicipio: editFormData.nfseCodigoTributarioMunicipio,
          aiConsultationProvider: editFormData.aiConsultationProvider,
          aiConsultationToken: editFormData.aiConsultationToken,
          aiConsultationModel: editFormData.aiConsultationModel,
          aiConsultationBaseUrl: editFormData.aiConsultationBaseUrl,
          aiPsychologyProvider: editFormData.aiPsychologyProvider,
          aiPsychologyToken: editFormData.aiPsychologyToken,
          aiPsychologyModel: editFormData.aiPsychologyModel,
          aiPsychologyBaseUrl: editFormData.aiPsychologyBaseUrl,
        }),
      });

      if (response.ok) {
        toast.success("Clínica atualizada com sucesso!");
        setIsEditModalOpen(false);
        fetchClinics();
      } else {
        const error = await response.json();
        toast.error(error.error || "Erro ao atualizar clínica");
      }
    } catch (error) {
      console.error("Erro ao atualizar clínica:", error);
      toast.error("Erro ao atualizar clínica");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteClinic = async () => {
    if (!selectedClinic) return;
    setIsDeleting(true);

    try {
      const response = await fetch(`/api/master/clinics/${selectedClinic.id}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (response.ok) {
        toast.success("Clínica excluída com sucesso!");
        setIsDeleteDialogOpen(false);
        setIsEditModalOpen(false);
        fetchClinics();
      } else {
        const error = await response.json();
        toast.error(error.error || "Erro ao excluir clínica");
      }
    } catch (error) {
      console.error("Erro ao excluir clínica:", error);
      toast.error("Erro ao excluir clínica");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleEditPlanChange = (value: "basic" | "premium" | "enterprise") => {
    const defaults = planDefaults[value];
    setEditFormData({
      ...editFormData,
      plan: value,
      monthlyCredits: defaults.credits,
      monthlyMessageCredits: defaults.messageCredits,
      monthlyPrice: editFormData.billingCycle === 'annual' ? defaults.priceAnnual : defaults.priceMonthly,
      maxTeamMembers: defaults.maxTeamMembers,
      maxAdminUsers: defaults.maxAdminUsers,
      maxConvenios: defaults.maxConvenios,
      maxApiKeys: defaults.maxApiKeys,
      moduleWaitlist: defaults.moduleWaitlist,
      moduleAiTranscription: defaults.moduleAiTranscription,
      moduleTelemedicine: defaults.moduleTelemedicine,
      moduleAutoConfirmation: defaults.moduleAutoConfirmation,
      moduleOnlinePayments: defaults.moduleOnlinePayments,
      modulePublicBooking: defaults.modulePublicBooking,
      moduleTvPanel: defaults.moduleTvPanel,
      moduleApi: defaults.moduleApi,
      modulePsychology: defaults.modulePsychology,
      moduleVoiceChat: defaults.moduleVoiceChat,
      moduleSignature: defaults.moduleSignature,
      moduleReminders: defaults.moduleReminders,
      moduleTts: defaults.moduleTts,
      moduleDashboardMulti: defaults.moduleDashboardMulti,
      moduleRepasses: defaults.moduleRepasses,
    });
  };

  const handleEnterClinic = async () => {
    if (!selectedClinic) return;
    setIsEnteringClinic(true);
    
    try {
      const response = await fetch(`/api/master/clinics/${selectedClinic.id}/impersonate`, {
        method: "POST",
        credentials: "include",
      });
      
      if (response.ok) {
        toast.success(`Acessando ${selectedClinic.name}...`);
        window.location.href = "/dashboard";
      } else {
        const error = await response.json();
        toast.error(error.error || "Erro ao acessar clínica");
      }
    } catch (error) {
      console.error("Erro ao acessar clínica:", error);
      toast.error("Erro ao acessar clínica");
    } finally {
      setIsEnteringClinic(false);
    }
  };

  const handleResetAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClinic) return;
    
    if (adminPasswordData.newPassword !== adminPasswordData.confirmPassword) {
      toast.error("As senhas não coincidem");
      return;
    }
    
    if (adminPasswordData.newPassword.length < 6) {
      toast.error("A nova senha deve ter pelo menos 6 caracteres");
      return;
    }
    
    setIsResettingAdminPassword(true);
    
    try {
      const response = await fetch(`/api/master/clinics/${selectedClinic.id}/reset-admin-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ newPassword: adminPasswordData.newPassword }),
      });
      
      if (response.ok) {
        toast.success("Senha do administrador alterada com sucesso!");
        setAdminPasswordData({ newPassword: "", confirmPassword: "" });
      } else {
        const error = await response.json();
        toast.error(error.error || "Erro ao alterar senha");
      }
    } catch (error) {
      console.error("Erro ao alterar senha:", error);
      toast.error("Erro ao alterar senha");
    } finally {
      setIsResettingAdminPassword(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast.error("As senhas não coincidem");
      return;
    }
    
    if (passwordData.newPassword.length < 6) {
      toast.error("A nova senha deve ter pelo menos 6 caracteres");
      return;
    }
    
    setIsChangingPassword(true);
    
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          currentPassword: passwordData.currentPassword,
          newPassword: passwordData.newPassword,
        }),
      });
      
      if (response.ok) {
        toast.success("Senha alterada com sucesso!");
        setPasswordData({ currentPassword: "", newPassword: "", confirmPassword: "" });
        setIsProfileModalOpen(false);
      } else {
        const error = await response.json();
        toast.error(error.error || "Erro ao alterar senha");
      }
    } catch (error) {
      console.error("Erro ao alterar senha:", error);
      toast.error("Erro ao alterar senha");
    } finally {
      setIsChangingPassword(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return (
          <span className="text-green-600 font-medium" data-testid="badge-status-active">
            Ativa
          </span>
        );
      case "suspended":
        return (
          <span className="text-yellow-600 font-medium" data-testid="badge-status-suspended">
            Suspensa
          </span>
        );
      case "cancelled":
        return (
          <span className="text-red-600 font-medium" data-testid="badge-status-cancelled">
            Cancelada
          </span>
        );
      default:
        return <span data-testid="badge-status-unknown">{status}</span>;
    }
  };

  const fetchRepasseData = async () => {
    setRepasseLoading(true);
    try {
      const [year, month] = repasseMonth.split('-');
      const startDate = `${year}-${month}-01`;
      const lastDay = new Date(parseInt(year), parseInt(month), 0).getDate();
      const endDate = `${year}-${month}-${String(lastDay).padStart(2, '0')}`;
      const res = await fetch(`/api/master/online-payments/summary?start=${startDate}&end=${endDate}`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setRepasseData(data);
      }
    } catch (error) {
      console.error('Error fetching repasse data:', error);
    }
    setRepasseLoading(false);
  };

  const fetchTransferHistory = async (clinicId?: string) => {
    setHistoryLoading(true);
    try {
      const params = new URLSearchParams();
      if (clinicId) params.set('clinicId', clinicId);
      const res = await fetch(`/api/master/payment-transfers?${params}`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setTransferHistory(data);
      }
    } catch (error) {
      console.error('Error fetching transfer history:', error);
    }
    setHistoryLoading(false);
  };

  const handleCreateTransfer = async (clinicSummary: any) => {
    setCreatingTransfer(clinicSummary.clinicId);
    try {
      const [year, month] = repasseMonth.split('-');
      const startDate = `${year}-${month}-01`;
      const lastDay = new Date(parseInt(year), parseInt(month), 0).getDate();
      const endDate = `${year}-${month}-${String(lastDay).padStart(2, '0')}`;
      
      const res = await fetch('/api/master/payment-transfers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          clinicId: clinicSummary.clinicId,
          clinicName: clinicSummary.clinicName,
          periodStart: startDate,
          periodEnd: endDate,
          grossAmount: clinicSummary.grossAmount.toFixed(2),
          feeAmount: clinicSummary.feeAmount.toFixed(2),
          netAmount: clinicSummary.netAmount.toFixed(2),
          appointmentCount: clinicSummary.appointmentCount,
          methodBreakdown: JSON.stringify(clinicSummary.methodBreakdown),
          status: 'paid',
          paidAt: new Date().toISOString(),
        }),
      });
      if (res.ok) {
        toast.success(`Repasse de ${clinicSummary.clinicName} confirmado com sucesso!`);
        fetchTransferHistory();
      } else {
        toast.error('Erro ao confirmar repasse');
      }
    } catch (error) {
      toast.error('Erro ao confirmar repasse');
    }
    setCreatingTransfer(null);
  };

  const fetchTransactions = async (clinicId: string, clinicName: string) => {
    setTransactionsClinicName(clinicName);
    setTransactionsModalOpen(true);
    setTransactionsLoading(true);
    try {
      const [year, month] = repasseMonth.split('-');
      const startDate = `${year}-${month}-01`;
      const lastDay = new Date(parseInt(year), parseInt(month), 0).getDate();
      const endDate = `${year}-${month}-${String(lastDay).padStart(2, '0')}`;
      const res = await fetch(`/api/master/online-payments/transactions?clinicId=${clinicId}&start=${startDate}&end=${endDate}`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setTransactionsData(data);
      }
    } catch (error) {
      console.error('Error fetching transactions:', error);
    }
    setTransactionsLoading(false);
  };

  useEffect(() => {
    if (user?.role === 'master') {
      fetchRepasseData();
      fetchTransferHistory();
    }
  }, [repasseMonth]);

  const navigateMonth = (direction: number) => {
    const [year, month] = repasseMonth.split('-').map(Number);
    const date = new Date(year, month - 1 + direction, 1);
    setRepasseMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`);
  };

  const getMonthLabel = () => {
    const [year, month] = repasseMonth.split('-').map(Number);
    const date = new Date(year, month - 1, 1);
    return date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  };

  const isTransferDone = (clinicId: string) => {
    const [year, month] = repasseMonth.split('-');
    const startDate = `${year}-${month}-01`;
    const lastDay = new Date(parseInt(year), parseInt(month), 0).getDate();
    const endDate = `${year}-${month}-${String(lastDay).padStart(2, '0')}`;
    return transferHistory.some(t => t.clinicId === clinicId && t.periodStart === startDate && t.periodEnd === endDate);
  };

  const getMethodLabel = (method: string) => {
    const labels: Record<string, string> = {
      pix_online: 'PIX Online',
      credito_online: 'Crédito Online',
      debito_online: 'Débito Online',
      apple_pay: 'Apple Pay',
      google_pay: 'Google Pay',
    };
    return labels[method] || method;
  };

  const getPlanLabel = (plan: string) => {
    const labels: Record<string, string> = {
      basic: "Básico",
      premium: "Premium",
      enterprise: "Enterprise",
    };
    return labels[plan] || plan;
  };

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-[#4a9f91] text-white shadow-lg sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 md:px-6">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-3">
              <img
                src={logoVissmed}
                alt="Vissmed Logo"
                className="h-12 w-auto brightness-0 invert"
                data-testid="img-logo"
              />
            </div>
            <div className="flex items-center gap-2">
              <Link href="/master/site-plans">
                <Button
                  variant="ghost"
                  className="text-white hover:bg-[#5cc4b3] rounded-full"
                  data-testid="button-site-plans"
                >
                  <CreditCard className="w-4 h-4 mr-2" />
                  Planos do site
                </Button>
              </Link>
              <Link href="/master/newsletter">
                <Button
                  variant="ghost"
                  className="text-white hover:bg-[#5cc4b3] rounded-full"
                  data-testid="button-newsletter"
                >
                  <Mail className="w-4 h-4 mr-2" />
                  Newsletter
                </Button>
              </Link>
              <Button
                variant="ghost"
                className="text-white hover:bg-[#5cc4b3] rounded-full"
                onClick={() => setIsProfileModalOpen(true)}
                data-testid="button-profile"
              >
                <User className="w-4 h-4 mr-2" />
                Minha Conta
              </Button>
              <Button
                variant="ghost"
                className="text-white hover:bg-[#5cc4b3] rounded-full"
                onClick={handleLogout}
                data-testid="button-logout"
              >
                <LogOut className="w-4 h-4 mr-2" />
                Sair
              </Button>
            </div>
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 md:px-6 py-8">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-sm md:text-2xl font-bold text-[#5e6776]" data-testid="text-page-title">
            Painel Master
          </h1>
          <Button
            onClick={() => setIsModalOpen(true)}
            className="rounded-full"
            data-testid="button-new-clinic"
          >
            <Plus className="w-4 h-4 mr-2" />
            Nova Clínica
          </Button>
        </div>

        {(() => {
          const activePct = stats.total > 0 ? Math.round((stats.active / stats.total) * 100) : 0;
          const suspendedPct = stats.total > 0 ? Math.round((stats.suspended / stats.total) * 100) : 0;
          const planCount = (tier: string) => clinics.filter(c => c.planTier === tier).length;
          const basicCount = planCount('basic');
          const premiumCount = planCount('premium');
          const enterpriseCount = planCount('enterprise');
          const totalRevenue = clinics
            .filter(c => c.status === 'active')
            .reduce((s, c) => s + (parseFloat(c.monthlyPrice || '0') || 0), 0);
          return (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              {/* Total de Clínicas */}
              <div className="relative p-5" data-testid="card-stats-total">
                <div className="flex items-start justify-between mb-3">
                  <div className="h-10 w-10 flex items-center justify-center">
                    <Building2 className="h-5 w-5 text-[#4a9f91]" />
                  </div>
                  <span className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">Total</span>
                </div>
                <p className="text-xs text-slate-500 mb-0.5">Clínicas cadastradas</p>
                <p className="text-3xl font-bold text-slate-900 leading-none mb-3" data-testid="text-stats-total">
                  {stats.total}
                </p>
                <div className="flex items-center gap-3 text-[11px] text-slate-500 pt-3 border-t border-slate-100">
                  <span className="flex items-center gap-1"><Zap className="h-3 w-3 text-blue-400" />{basicCount}</span>
                  <span className="flex items-center gap-1"><Star className="h-3 w-3 text-[#4a9f91]" />{premiumCount}</span>
                  <span className="flex items-center gap-1"><Rocket className="h-3 w-3 text-purple-400" />{enterpriseCount}</span>
                </div>
              </div>

              {/* Clínicas Ativas */}
              <div className="relative p-5 md:border-l md:border-slate-200" data-testid="card-stats-active">
                <div className="flex items-start justify-between mb-3">
                  <div className="h-10 w-10 flex items-center justify-center">
                    <CheckCircle2 className="h-5 w-5 text-green-600" />
                  </div>
                  <span className="text-[10px] font-medium text-green-600 uppercase tracking-wider">{activePct}%</span>
                </div>
                <p className="text-xs text-slate-500 mb-0.5">Clínicas ativas</p>
                <p className="text-3xl font-bold text-slate-900 leading-none mb-3" data-testid="text-stats-active">
                  {stats.active}
                </p>
                <div className="pt-3 border-t border-slate-100">
                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-green-500 rounded-full transition-all" style={{ width: `${activePct}%` }} />
                  </div>
                </div>
              </div>

              {/* Clínicas Suspensas */}
              <div className="relative p-5 md:border-l md:border-slate-200" data-testid="card-stats-suspended">
                <div className="flex items-start justify-between mb-3">
                  <div className="h-10 w-10 flex items-center justify-center">
                    <AlertCircle className="h-5 w-5 text-amber-600" />
                  </div>
                  <span className="text-[10px] font-medium text-amber-600 uppercase tracking-wider">{suspendedPct}%</span>
                </div>
                <p className="text-xs text-slate-500 mb-0.5">Clínicas suspensas</p>
                <p className="text-3xl font-bold text-slate-900 leading-none mb-3" data-testid="text-stats-suspended">
                  {stats.suspended}
                </p>
                <div className="pt-3 border-t border-slate-100">
                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-amber-500 rounded-full transition-all" style={{ width: `${suspendedPct}%` }} />
                  </div>
                </div>
              </div>

              {/* Receita Total */}
              <div className="relative p-5 md:border-l md:border-slate-200" data-testid="card-stats-revenue">
                <div className="flex items-start justify-between mb-3">
                  <div className="h-10 w-10 flex items-center justify-center">
                    <DollarSign className="h-5 w-5 text-[#4a9f91]" />
                  </div>
                  <span className="text-[10px] font-medium text-[#4a9f91] uppercase tracking-wider">Mensal</span>
                </div>
                <p className="text-xs text-slate-500 mb-0.5">Mensalidades acumuladas</p>
                <p className="text-3xl font-bold text-slate-900 leading-none mb-3" data-testid="text-stats-revenue">
                  R$ {totalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500 pt-3 border-t border-slate-100">
                  <TrendingUp className="h-3 w-3" />
                  <span>Soma das clínicas ativas</span>
                </div>
              </div>
            </div>
          );
        })()}

        <div className="bg-white rounded-lg shadow" data-testid="table-clinics-container">
          <button
            className="w-full px-6 py-4 border-b flex items-center justify-between cursor-pointer hover:bg-slate-50 transition-colors"
            onClick={() => setClinicsSectionOpen(!clinicsSectionOpen)}
          >
            <h2 className="text-lg font-semibold text-gray-900">Clínicas Cadastradas</h2>
            <div className="flex items-center gap-3">
              <span className="text-sm text-slate-500">{stats.total} clínica(s)</span>
              <ChevronDown className={`h-5 w-5 text-slate-400 transition-transform ${clinicsSectionOpen ? 'rotate-180' : ''}`} />
            </div>
          </button>
          {clinicsSectionOpen && (
          <>
          <div className="px-6 py-3 border-b flex items-center justify-end">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Buscar por nome..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-64 rounded-full pl-10"
                data-testid="input-search-clinic"
              />
            </div>
          </div>
          {isLoading ? (
            <div className="p-8 text-center text-gray-500">Carregando...</div>
          ) : clinics.length === 0 ? (
            <div className="p-8 text-center text-gray-500" data-testid="text-empty-clinics">
              Nenhuma clínica cadastrada
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>WhatsApp</TableHead>
                  <TableHead>Plano</TableHead>
                  <TableHead>Receita Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-center">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {clinics
                  .filter((clinic) => 
                    clinic.name.toLowerCase().includes(searchQuery.toLowerCase())
                  )
                  .map((clinic) => (
                  <TableRow key={clinic.id} data-testid={`row-clinic-${clinic.id}`}>
                    <TableCell className="font-medium" data-testid={`text-clinic-name-${clinic.id}`}>
                      {clinic.name}
                    </TableCell>
                    <TableCell data-testid={`text-clinic-phone-${clinic.id}`}>
                      {clinic.phone ? (
                        <a
                          href={formatWhatsAppLink(clinic.phone)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center hover:opacity-80 transition-opacity"
                          title={clinic.phone}
                        >
                          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="#25D366">
                            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                          </svg>
                        </a>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </TableCell>
                    <TableCell data-testid={`text-clinic-plan-${clinic.id}`}>
                      {getPlanLabel(clinic.planTier)}
                    </TableCell>
                    <TableCell data-testid={`text-clinic-revenue-${clinic.id}`} className="font-medium text-green-600">
                      {getClinicRevenue(clinic.id)}
                    </TableCell>
                    <TableCell>{getStatusBadge(clinic.status)}</TableCell>
                    <TableCell className="text-center">
                      <Button
                        size="sm"
                        className="rounded-full px-8"
                        onClick={() => handleOpenEditModal(clinic)}
                        data-testid={`button-edit-clinic-${clinic.id}`}
                      >
                        Editar
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          </>
          )}
        </div>

        {/* Configurações Padrão de IA */}
        <div className="bg-white rounded-lg shadow mt-8" data-testid="section-ai-defaults">
          <button
            type="button"
            className="w-full px-6 py-4 border-b flex items-center justify-between cursor-pointer hover:bg-slate-50 transition-colors"
            onClick={() => setAiDefaultsOpen(!aiDefaultsOpen)}
            data-testid="button-toggle-ai-defaults"
          >
            <div className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-[#4a9f91]" />
              <div className="text-left">
                <h2 className="text-lg font-semibold text-gray-900">Configurações de Token Padrão</h2>
              </div>
            </div>
            <ChevronDown className={`h-5 w-5 text-slate-400 transition-transform ${aiDefaultsOpen ? 'rotate-180' : ''}`} />
          </button>

          {aiDefaultsOpen && (
            <div className="px-6 py-6 space-y-6">
              {/* Consultation AI */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Stethoscope className="h-4 w-4 text-[#4a9f91]" />
                  <h3 className="text-sm font-semibold text-gray-800">IA de Consulta (transcrição, prontuário, validação)</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1.5 md:col-span-2">
                    <Label className="text-xs text-slate-600">Token / API Key</Label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Input
                          type={showAiDefaultToken.consultation ? 'text' : 'password'}
                          value={aiDefaults.defaultAiConsultationToken}
                          onChange={(e) => handleAiDefaultTokenChange('consultation', e.target.value)}
                          placeholder="AIza... / sk-... / sk-ant-..."
                          className="h-9 text-sm pr-10 font-mono"
                          data-testid="input-default-ai-consultation-token"
                        />
                        <button
                          type="button"
                          onClick={() => setShowAiDefaultToken(prev => ({ ...prev, consultation: !prev.consultation }))}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          {showAiDefaultToken.consultation ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="rounded-full"
                        onClick={() => validateAiDefaultToken('consultation')}
                        disabled={!aiDefaults.defaultAiConsultationToken || aiDefaultValidation.consultation.status === 'loading'}
                        data-testid="button-validate-default-consultation"
                      >
                        {aiDefaultValidation.consultation.status === 'loading' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Validar'}
                      </Button>
                    </div>
                    {aiDefaultValidation.consultation.status === 'valid' && (
                      <p className="text-xs text-green-600 flex items-center gap-1"><Check className="h-3 w-3" /> Token válido</p>
                    )}
                    {aiDefaultValidation.consultation.status === 'invalid' && (
                      <p className="text-xs text-red-600 flex items-center gap-1"><X className="h-3 w-3" /> {aiDefaultValidation.consultation.message || 'Token inválido'}</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-slate-600">Provedor</Label>
                    <Select
                      value={aiDefaults.defaultAiConsultationProvider || ''}
                      onValueChange={(v) => setAiDefaults(prev => ({ ...prev, defaultAiConsultationProvider: v }))}
                    >
                      <SelectTrigger className="h-9 text-sm" data-testid="select-default-ai-consultation-provider">
                        <SelectValue placeholder="Auto-detectar" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="gemini">Google Gemini</SelectItem>
                        <SelectItem value="openai">OpenAI</SelectItem>
                        <SelectItem value="anthropic">Anthropic Claude</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-slate-600">Modelo (opcional)</Label>
                    <Input
                      value={aiDefaults.defaultAiConsultationModel}
                      onChange={(e) => setAiDefaults(prev => ({ ...prev, defaultAiConsultationModel: e.target.value }))}
                      placeholder="gemini-2.5-flash / gpt-4o-mini..."
                      className="h-9 text-sm"
                      data-testid="input-default-ai-consultation-model"
                    />
                  </div>
                  <div className="space-y-1.5 md:col-span-2">
                    <Label className="text-xs text-slate-600">Base URL (opcional)</Label>
                    <Input
                      value={aiDefaults.defaultAiConsultationBaseUrl}
                      onChange={(e) => setAiDefaults(prev => ({ ...prev, defaultAiConsultationBaseUrl: e.target.value }))}
                      placeholder="https://api.openai.com/v1"
                      className="h-9 text-sm"
                      data-testid="input-default-ai-consultation-baseurl"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-200" />

              {/* Psychology AI */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Brain className="h-4 w-4 text-[#4a9f91]" />
                  <h3 className="text-sm font-semibold text-gray-800">IA de Psicologia (análise terapêutica)</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1.5 md:col-span-2">
                    <Label className="text-xs text-slate-600">Token / API Key</Label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Input
                          type={showAiDefaultToken.psychology ? 'text' : 'password'}
                          value={aiDefaults.defaultAiPsychologyToken}
                          onChange={(e) => handleAiDefaultTokenChange('psychology', e.target.value)}
                          placeholder="AIza... / sk-... / sk-ant-..."
                          className="h-9 text-sm pr-10 font-mono"
                          data-testid="input-default-ai-psychology-token"
                        />
                        <button
                          type="button"
                          onClick={() => setShowAiDefaultToken(prev => ({ ...prev, psychology: !prev.psychology }))}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          {showAiDefaultToken.psychology ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="rounded-full"
                        onClick={() => validateAiDefaultToken('psychology')}
                        disabled={!aiDefaults.defaultAiPsychologyToken || aiDefaultValidation.psychology.status === 'loading'}
                        data-testid="button-validate-default-psychology"
                      >
                        {aiDefaultValidation.psychology.status === 'loading' ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Validar'}
                      </Button>
                    </div>
                    {aiDefaultValidation.psychology.status === 'valid' && (
                      <p className="text-xs text-green-600 flex items-center gap-1"><Check className="h-3 w-3" /> Token válido</p>
                    )}
                    {aiDefaultValidation.psychology.status === 'invalid' && (
                      <p className="text-xs text-red-600 flex items-center gap-1"><X className="h-3 w-3" /> {aiDefaultValidation.psychology.message || 'Token inválido'}</p>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-slate-600">Provedor</Label>
                    <Select
                      value={aiDefaults.defaultAiPsychologyProvider || ''}
                      onValueChange={(v) => setAiDefaults(prev => ({ ...prev, defaultAiPsychologyProvider: v }))}
                    >
                      <SelectTrigger className="h-9 text-sm" data-testid="select-default-ai-psychology-provider">
                        <SelectValue placeholder="Auto-detectar" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="gemini">Google Gemini</SelectItem>
                        <SelectItem value="openai">OpenAI</SelectItem>
                        <SelectItem value="anthropic">Anthropic Claude</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-slate-600">Modelo (opcional)</Label>
                    <Input
                      value={aiDefaults.defaultAiPsychologyModel}
                      onChange={(e) => setAiDefaults(prev => ({ ...prev, defaultAiPsychologyModel: e.target.value }))}
                      placeholder="gemini-2.5-flash / gpt-4o-mini..."
                      className="h-9 text-sm"
                      data-testid="input-default-ai-psychology-model"
                    />
                  </div>
                  <div className="space-y-1.5 md:col-span-2">
                    <Label className="text-xs text-slate-600">Base URL (opcional)</Label>
                    <Input
                      value={aiDefaults.defaultAiPsychologyBaseUrl}
                      onChange={(e) => setAiDefaults(prev => ({ ...prev, defaultAiPsychologyBaseUrl: e.target.value }))}
                      placeholder="https://api.openai.com/v1"
                      className="h-9 text-sm"
                      data-testid="input-default-ai-psychology-baseurl"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-200" />

              {/* Focus NFe Token */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <FileSignature className="h-4 w-4 text-[#4a9f91]" />
                  <h3 className="text-sm font-semibold text-gray-800">Token Focus NFe (emissão de NFS-e)</h3>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-600">Token Focus NFe</Label>
                  <div className="relative">
                    <Input
                      type={showAiDefaultToken.focusNfe ? 'text' : 'password'}
                      value={aiDefaults.defaultFocusNfeToken}
                      onChange={(e) => setAiDefaults(prev => ({ ...prev, defaultFocusNfeToken: e.target.value }))}
                      placeholder="Token de homologação ou produção"
                      className="h-9 text-sm pr-10 font-mono"
                      data-testid="input-default-focus-nfe-token"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAiDefaultToken(prev => ({ ...prev, focusNfe: !prev.focusNfe }))}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showAiDefaultToken.focusNfe ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 border-t border-slate-200 pt-4">
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Info className="h-3.5 w-3.5" />
                  Estes valores serão pré-preenchidos em toda nova clínica que ainda não tiver token próprio.
                </p>
                <Button
                  type="button"
                  className="rounded-full"
                  onClick={saveAiDefaults}
                  disabled={aiDefaultsSaving}
                  data-testid="button-save-ai-defaults"
                >
                  {aiDefaultsSaving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                  Salvar Configurações
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Repasses de Pagamento Online Section */}
        <div className="bg-white rounded-lg shadow mt-8" data-testid="section-repasses">
          <div className="px-6 py-4 border-b flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-[#4a9f91]" />
              <h2 className="text-lg font-semibold text-gray-900">Repasses de Pagamento Online</h2>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => {
                  fetchTransferHistory();
                  setHistoryModalOpen(true);
                }}
                data-testid="button-transfer-history"
              >
                <History className="w-4 h-4 mr-2" />
                Histórico
              </Button>
              <div className="flex items-center gap-1 bg-slate-50 rounded-full px-1">
                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" onClick={() => navigateMonth(-1)}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-sm font-medium text-slate-700 capitalize min-w-[140px] text-center">{getMonthLabel()}</span>
                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" onClick={() => navigateMonth(1)}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          {repasseLoading ? (
            <div className="p-8 text-center text-gray-500 flex items-center justify-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Carregando dados...
            </div>
          ) : repasseData.length === 0 ? (
            <div className="p-8 text-center text-gray-400">
              <Wallet className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>Nenhum pagamento online encontrado neste período</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-4 p-6 border-b bg-slate-50/50">
                <div className="text-center">
                  <p className="text-xs text-slate-500 uppercase tracking-wide">Total Bruto</p>
                  <p className="text-xl font-bold text-slate-800" data-testid="text-repasse-total-gross">
                    R$ {repasseData.reduce((s, c) => s + c.grossAmount, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-slate-500 uppercase tracking-wide">Total Taxas</p>
                  <p className="text-xl font-bold text-red-500" data-testid="text-repasse-total-fees">
                    - R$ {repasseData.reduce((s, c) => s + c.feeAmount, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-slate-500 uppercase tracking-wide">Total Líquido</p>
                  <p className="text-xl font-bold text-[#4a9f91]" data-testid="text-repasse-total-net">
                    R$ {repasseData.reduce((s, c) => s + c.netAmount, 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                </div>
              </div>

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Clínica</TableHead>
                    <TableHead className="text-center">Consultas</TableHead>
                    <TableHead className="text-right">Bruto</TableHead>
                    <TableHead className="text-right">Taxas</TableHead>
                    <TableHead className="text-right">Líquido</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                    <TableHead className="text-center">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {repasseData.map((clinic) => {
                    const done = isTransferDone(clinic.clinicId);
                    return (
                      <TableRow key={clinic.clinicId} className={done ? 'bg-green-50/50' : ''}>
                        <TableCell className="font-medium">
                          <button
                            className="text-[#4a9f91] hover:underline cursor-pointer font-medium text-left"
                            onClick={() => fetchTransactions(clinic.clinicId, clinic.clinicName)}
                            data-testid={`button-view-transactions-${clinic.clinicId}`}
                          >
                            {clinic.clinicName}
                          </button>
                        </TableCell>
                        <TableCell className="text-center">{clinic.appointmentCount}</TableCell>
                        <TableCell className="text-right">R$ {clinic.grossAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</TableCell>
                        <TableCell className="text-right text-red-500">- R$ {clinic.feeAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</TableCell>
                        <TableCell className="text-right font-semibold text-[#4a9f91]">R$ {clinic.netAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</TableCell>
                        <TableCell className="text-center">
                          {done ? (
                            <span className="inline-flex items-center gap-1 text-green-600 text-sm font-medium">
                              <CheckCircle2 className="h-4 w-4" />
                              Repassado
                            </span>
                          ) : (
                            <span className="text-amber-500 text-sm font-medium">Pendente</span>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          <div className="flex items-center justify-center gap-1">
                            {!done && (
                              <Button
                                size="sm"
                                className="rounded-full text-xs px-4"
                                onClick={() => handleCreateTransfer(clinic)}
                                disabled={creatingTransfer === clinic.clinicId}
                                data-testid={`button-confirm-transfer-${clinic.clinicId}`}
                              >
                                {creatingTransfer === clinic.clinicId ? (
                                  <Loader2 className="h-3 w-3 animate-spin mr-1" />
                                ) : (
                                  <CheckCircle2 className="h-3 w-3 mr-1" />
                                )}
                                Confirmar
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              className="rounded-full text-xs"
                              onClick={() => {
                                setHistoryClinicFilter(clinic.clinicId);
                                fetchTransferHistory(clinic.clinicId);
                                setHistoryModalOpen(true);
                              }}
                              data-testid={`button-view-history-${clinic.clinicId}`}
                            >
                              <Eye className="h-3 w-3 mr-1" />
                              Ver
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </>
          )}
        </div>
      </main>
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0" hideCloseButton data-testid="modal-new-clinic">
          <DialogHeader className="shrink-0 bg-[#4a9f91] text-white px-6 py-4 rounded-t-lg">
            <DialogTitle className="text-white">Nova Clínica</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
            <div className="flex-1 min-h-0 overflow-y-auto px-6 pr-4">
              <div className="grid gap-6 py-4">
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-3">Dados da Clínica</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">Nome da Clínica</Label>
                      <Input id="name" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required data-testid="input-clinic-name" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="cnpj">CNPJ</Label>
                      <Input id="cnpj" value={formData.cnpj} onChange={(e) => setFormData({ ...formData, cnpj: formatCNPJ(e.target.value) })} placeholder="00.000.000/0000-00" required data-testid="input-clinic-cnpj" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input id="email" type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} required data-testid="input-clinic-email" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Telefone</Label>
                      <Input id="phone" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: formatPhone(e.target.value) })} placeholder="(00) 00000-0000" required data-testid="input-clinic-phone" />
                    </div>
                    <div className="space-y-2 col-span-2">
                      <Label htmlFor="address">Endereço</Label>
                      <Input id="address" value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} required data-testid="input-clinic-address" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="city">Cidade</Label>
                      <Input id="city" value={formData.city} onChange={(e) => setFormData({ ...formData, city: e.target.value })} required data-testid="input-clinic-city" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="state">Estado</Label>
                      <Input id="state" value={formData.state} onChange={(e) => setFormData({ ...formData, state: e.target.value })} placeholder="RS" maxLength={2} required data-testid="input-clinic-state" />
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-4">
                  <h3 className="text-sm font-semibold text-gray-700 mb-3">Plano e Cobrança</h3>
                  <div className="grid grid-cols-3 gap-3 mb-4">
                    {(["basic", "premium", "enterprise"] as const).map((tier) => {
                      const planInfo = { basic: { name: "Básico", icon: Zap, color: "border-blue-300 bg-blue-50" }, premium: { name: "Premium", icon: Star, color: "border-[#4a9f91] bg-[#4a9f91]/5" }, enterprise: { name: "Enterprise", icon: Rocket, color: "border-purple-300 bg-purple-50" } }[tier];
                      const PlanIcon = planInfo.icon;
                      const defaults = planDefaults[tier];
                      const price = formData.billingCycle === 'annual' ? defaults.priceAnnual : defaults.priceMonthly;
                      return (
                        <button key={tier} type="button" onClick={() => handlePlanChange(tier)}
                          className={`p-3 rounded-xl border-2 text-left transition-all ${formData.plan === tier ? planInfo.color + ' ring-2 ring-[#4a9f91]/30' : 'border-slate-200 hover:border-slate-300'}`}
                          data-testid={`select-plan-${tier}`}
                        >
                          <PlanIcon className={`h-5 w-5 mb-1 ${formData.plan === tier ? 'text-[#4a9f91]' : 'text-slate-400'}`} />
                          <p className="text-sm font-semibold text-slate-800">{planInfo.name}</p>
                          <p className="text-xs text-slate-500">R$ {price}/mês</p>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-3 mb-4">
                    <Label className="text-sm">Ciclo de cobrança:</Label>
                    <div className="flex items-center gap-2 bg-slate-100 rounded-full p-1">
                      <button type="button" onClick={() => { const d = planDefaults[formData.plan]; setFormData({ ...formData, billingCycle: 'monthly', monthlyPrice: d.priceMonthly }); }}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${formData.billingCycle === 'monthly' ? 'bg-white shadow text-slate-800' : 'text-slate-500'}`}>
                        Mensal
                      </button>
                      <button type="button" onClick={() => { const d = planDefaults[formData.plan]; setFormData({ ...formData, billingCycle: 'annual', monthlyPrice: d.priceAnnual }); }}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${formData.billingCycle === 'annual' ? 'bg-white shadow text-slate-800' : 'text-slate-500'}`}>
                        Anual
                      </button>
                    </div>
                    {formData.billingCycle === 'annual' && (
                      <span className="text-xs text-[#4a9f91] font-medium">Economia aplicada</span>
                    )}
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-4">
                  <h3 className="text-sm font-semibold text-gray-700 mb-1">Resumo do Plano</h3>
                  <p className="text-xs text-slate-400 mb-3">Funcionalidades incluídas no plano selecionado. Você pode personalizar abaixo.</p>
                  <div className="bg-slate-50 rounded-xl p-4 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label className="text-xs text-slate-500">Profissionais</Label>
                        <Input type="number" min={1} value={formData.maxTeamMembers >= 999 ? '' : formData.maxTeamMembers}
                          placeholder="Ilimitado"
                          onChange={(e) => setFormData({ ...formData, maxTeamMembers: parseInt(e.target.value) || 999 })}
                          className="h-8 text-sm" data-testid="input-max-team" />
                        <p className="text-[10px] text-slate-400">{formData.maxTeamMembers >= 999 ? 'Ilimitado' : `Até ${formData.maxTeamMembers}`}</p>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs text-slate-500">Usuários Admin</Label>
                        <Input type="number" min={1} value={formData.maxAdminUsers >= 999 ? '' : formData.maxAdminUsers}
                          placeholder="Ilimitado"
                          onChange={(e) => setFormData({ ...formData, maxAdminUsers: parseInt(e.target.value) || 999 })}
                          className="h-8 text-sm" data-testid="input-max-admin" />
                        <p className="text-[10px] text-slate-400">{formData.maxAdminUsers >= 999 ? 'Ilimitado' : `Até ${formData.maxAdminUsers}`}</p>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs text-slate-500">Convênios</Label>
                        <Input type="number" min={0} value={formData.maxConvenios >= 999 ? '' : formData.maxConvenios}
                          placeholder="Ilimitado"
                          onChange={(e) => setFormData({ ...formData, maxConvenios: parseInt(e.target.value) || 999 })}
                          className="h-8 text-sm" data-testid="input-max-convenios" />
                        <p className="text-[10px] text-slate-400">{formData.maxConvenios >= 999 ? 'Ilimitado' : `Até ${formData.maxConvenios}`}</p>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs text-slate-500">API Keys</Label>
                        <Input type="number" min={0} value={formData.maxApiKeys >= 999 ? '' : formData.maxApiKeys}
                          placeholder="Ilimitado"
                          onChange={(e) => setFormData({ ...formData, maxApiKeys: parseInt(e.target.value) || 999 })}
                          className="h-8 text-sm" data-testid="input-max-api-keys" />
                        <p className="text-[10px] text-slate-400">{formData.maxApiKeys >= 999 ? 'Ilimitado' : formData.maxApiKeys === 0 ? 'Não incluso' : `Até ${formData.maxApiKeys}`}</p>
                      </div>
                    </div>
                    <div className="border-t border-slate-200 pt-3">
                      <p className="text-xs font-semibold text-slate-600 mb-2">Módulos</p>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { key: 'moduleWaitlist' as const, label: 'Fila de Espera', icon: Users },
                          { key: 'moduleAiTranscription' as const, label: 'Transcrição IA', icon: Brain },
                          { key: 'moduleTelemedicine' as const, label: 'Telemedicina', icon: Monitor },
                          { key: 'moduleAutoConfirmation' as const, label: 'Confirmação Automática', icon: CheckCircle2 },
                          { key: 'moduleOnlinePayments' as const, label: 'Pagamento Online', icon: CreditCard },
                          { key: 'modulePublicBooking' as const, label: 'Agendamento Público', icon: Globe },
                          { key: 'moduleTvPanel' as const, label: 'Painel TV', icon: Monitor },
                          { key: 'moduleApi' as const, label: 'API REST v1', icon: Globe },
                          { key: 'modulePsychology' as const, label: 'IA Psicologia', icon: Brain },
                          { key: 'moduleVoiceChat' as const, label: 'Chat por Voz', icon: Mic },
                          { key: 'moduleSignature' as const, label: 'Assinatura Digital', icon: FileSignature },
                          { key: 'moduleReminders' as const, label: 'Lembretes Automáticos', icon: Bell },
                          { key: 'moduleTts' as const, label: 'Text-to-Speech', icon: Volume2 },
                          { key: 'moduleDashboardMulti' as const, label: 'Dashboard Multi-unidade', icon: LayoutDashboard },
                          { key: 'moduleRepasses' as const, label: 'Repasses Automatizados', icon: ArrowLeftRight },
                        ].map(({ key, label, icon: Icon }) => (
                          <label key={key} className="flex items-center gap-2 py-1 cursor-pointer">
                            <Checkbox checked={formData[key]} onCheckedChange={(checked) => setFormData({ ...formData, [key]: !!checked })} />
                            <Icon className="h-3.5 w-3.5 text-slate-400" />
                            <span className="text-xs text-slate-600">{label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {formData.moduleOnlinePayments && (
                  <div className="border-t border-slate-200 pt-4">
                    <h3 className="text-sm font-semibold text-gray-700 mb-3">Taxas por Transação Online (%)</h3>
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { key: 'onlineFeePixPercent' as const, label: 'PIX' },
                        { key: 'onlineFeeCreditPercent' as const, label: 'Crédito' },
                        { key: 'onlineFeeDebitPercent' as const, label: 'Débito' },
                        { key: 'onlineFeeApplePayPercent' as const, label: 'Apple Pay' },
                        { key: 'onlineFeeGooglePayPercent' as const, label: 'Google Pay' },
                      ].map(({ key, label }) => (
                        <div key={key} className="space-y-1">
                          <Label className="text-xs">{label}</Label>
                          <Input type="number" step="0.01" min="0" max="100" value={formData[key]}
                            onChange={(e) => setFormData({ ...formData, [key]: e.target.value })} className="h-8 text-sm" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="border-t border-slate-200 pt-4">
                  <h3 className="text-sm font-semibold text-gray-700 mb-3">Créditos e Cobrança</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-xs text-slate-500">Créditos IA / mês</Label>
                      <Input type="number" value={formData.monthlyCredits} onChange={(e) => setFormData({ ...formData, monthlyCredits: parseInt(e.target.value) || 0 })} className="h-8 text-sm" data-testid="input-monthly-credits" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs text-slate-500">Créditos WhatsApp / mês</Label>
                      <Input type="number" value={formData.monthlyMessageCredits} onChange={(e) => setFormData({ ...formData, monthlyMessageCredits: parseInt(e.target.value) || 0 })} className="h-8 text-sm" data-testid="input-monthly-message-credits" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs text-slate-500">Dia de Renovação</Label>
                      <Select value={String(formData.creditsResetDay)} onValueChange={(value) => setFormData({ ...formData, creditsResetDay: parseInt(value) })}>
                        <SelectTrigger className="h-8 text-sm" data-testid="select-credits-reset-day">
                          <SelectValue placeholder="Selecionar dia" />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                            <SelectItem key={day} value={String(day)}>Dia {day}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs text-slate-500">Valor Mensal (R$)</Label>
                      <Input type="text" value={formData.monthlyPrice} onChange={(e) => setFormData({ ...formData, monthlyPrice: e.target.value })} className="h-8 text-sm" data-testid="input-monthly-price" />
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-4">
                  <h3 className="text-sm font-semibold text-gray-700 mb-3">Dados do Administrador</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="adminName">Nome do Admin</Label>
                      <Input id="adminName" value={formData.adminName} onChange={(e) => setFormData({ ...formData, adminName: e.target.value })} required data-testid="input-admin-name" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="adminUsername">Usuário</Label>
                      <Input id="adminUsername" value={formData.adminUsername} onChange={(e) => setFormData({ ...formData, adminUsername: e.target.value })} required data-testid="input-admin-username" />
                    </div>
                    <div className="space-y-2 col-span-2">
                      <Label htmlFor="adminPassword">Senha</Label>
                      <Input id="adminPassword" type="password" value={formData.adminPassword} onChange={(e) => setFormData({ ...formData, adminPassword: e.target.value })} required data-testid="input-admin-password" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter className="shrink-0 bg-white border-t px-6 py-4 flex gap-3 md:flex-row">
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)} className="flex-1 rounded-full" data-testid="button-cancel">
                Cancelar
              </Button>
              <Button type="submit" disabled={isSubmitting} className="flex-1 rounded-full" data-testid="button-submit-clinic">
                {isSubmitting ? "Criando..." : "Criar Clínica"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Clinic Modal */}
      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0" hideCloseButton data-testid="modal-edit-clinic">
          <DialogHeader className="shrink-0 bg-[#4a9f91] text-white px-6 py-4 rounded-t-lg">
            <DialogTitle className="text-white flex items-center gap-2">
              Editar Clínica
              {editFormData.plan && (
                <span className="text-xs text-white/80">
                  {editFormData.plan === 'basic' ? 'Básico' : editFormData.plan === 'premium' ? 'Premium' : 'Enterprise'}
                </span>
              )}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleEditSubmit} className="flex flex-col flex-1 min-h-0">
            <div className="flex-1 min-h-0 overflow-y-auto px-6 pr-4">
              <div className="grid gap-6 py-4">
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <div className="h-7 w-7 rounded-lg bg-[#4a9f91]/10 flex items-center justify-center">
                      <Building2 className="h-4 w-4 text-[#4a9f91]" />
                    </div>
                    <h3 className="text-sm font-semibold text-gray-800">Dados da Clínica</h3>
                  </div>

                  <div className="space-y-5">
                    {/* Identificação */}
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400 mb-2">Identificação</p>
                      <div className="grid grid-cols-3 gap-3">
                        <div className="col-span-2 space-y-1.5">
                          <Label htmlFor="edit-name" className="text-xs text-slate-600">Nome da Clínica</Label>
                          <div className="relative">
                            <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                            <Input id="edit-name" value={editFormData.name} onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })} required className="h-9 pl-9 text-sm" data-testid="input-edit-clinic-name" />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="edit-cnpj" className="text-xs text-slate-600">CNPJ</Label>
                          <div className="relative">
                            <Hash className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                            <Input id="edit-cnpj" value={editFormData.cnpj} onChange={(e) => setEditFormData({ ...editFormData, cnpj: formatCNPJ(e.target.value) })} placeholder="00.000.000/0000-00" required className="h-9 pl-9 text-sm font-mono" data-testid="input-edit-clinic-cnpj" />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Contato */}
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400 mb-2">Contato</p>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label htmlFor="edit-email" className="text-xs text-slate-600">Email</Label>
                          <div className="relative">
                            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                            <Input id="edit-email" type="email" value={editFormData.email} onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })} required className="h-9 pl-9 text-sm" data-testid="input-edit-clinic-email" />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="edit-phone" className="text-xs text-slate-600">Telefone</Label>
                          <div className="relative">
                            <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                            <Input id="edit-phone" value={editFormData.phone} onChange={(e) => setEditFormData({ ...editFormData, phone: formatPhone(e.target.value) })} placeholder="(00) 00000-0000" required className="h-9 pl-9 text-sm" data-testid="input-edit-clinic-phone" />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Endereço */}
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400 mb-2">Endereço</p>
                      <div className="grid grid-cols-6 gap-3">
                        <div className="col-span-6 space-y-1.5">
                          <Label htmlFor="edit-address" className="text-xs text-slate-600">Logradouro</Label>
                          <div className="relative">
                            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                            <Input id="edit-address" value={editFormData.address} onChange={(e) => setEditFormData({ ...editFormData, address: e.target.value })} required className="h-9 pl-9 text-sm" data-testid="input-edit-clinic-address" />
                          </div>
                        </div>
                        <div className="col-span-4 space-y-1.5">
                          <Label htmlFor="edit-city" className="text-xs text-slate-600">Cidade</Label>
                          <Input id="edit-city" value={editFormData.city} onChange={(e) => setEditFormData({ ...editFormData, city: e.target.value })} required className="h-9 text-sm" data-testid="input-edit-clinic-city" />
                        </div>
                        <div className="col-span-2 space-y-1.5">
                          <Label htmlFor="edit-state" className="text-xs text-slate-600">UF</Label>
                          <Input id="edit-state" value={editFormData.state} onChange={(e) => setEditFormData({ ...editFormData, state: e.target.value.toUpperCase() })} placeholder="RS" maxLength={2} required className="h-9 text-sm uppercase text-center font-medium" data-testid="input-edit-clinic-state" />
                        </div>
                      </div>
                    </div>

                    {/* Administrador + Status */}
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400 mb-2">Conta & Status</p>
                      <div className="grid grid-cols-5 gap-3">
                        <div className="col-span-3 flex items-center gap-3 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50">
                          <div className="h-8 w-8 rounded-full bg-[#4a9f91]/10 flex items-center justify-center shrink-0">
                            <UserCog className="h-4 w-4 text-[#4a9f91]" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] uppercase tracking-wide text-slate-400">Administrador</p>
                            <p className="text-sm font-medium text-slate-700 truncate" data-testid="input-edit-clinic-admin">
                              {clinicAdminName || "Não definido"}
                            </p>
                          </div>
                        </div>
                        <div className="col-span-2 space-y-1.5">
                          <Label className="text-xs text-slate-600">Status</Label>
                          <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-slate-100" data-testid="select-edit-clinic-status">
                            {([
                              { value: 'active' as const, label: 'Ativa', icon: CheckCircle2, activeCls: 'bg-white text-[#4a9f91] shadow-sm' },
                              { value: 'suspended' as const, label: 'Suspensa', icon: Pause, activeCls: 'bg-white text-amber-600 shadow-sm' },
                              { value: 'cancelled' as const, label: 'Cancelada', icon: Ban, activeCls: 'bg-white text-red-600 shadow-sm' },
                            ]).map((opt) => {
                              const Icon = opt.icon;
                              const active = editFormData.status === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() => setEditFormData({ ...editFormData, status: opt.value })}
                                  className={`h-7 rounded-full flex items-center justify-center gap-1 text-[11px] font-medium transition-all ${active ? opt.activeCls : 'text-slate-500 hover:text-slate-700'}`}
                                  data-testid={`status-${opt.value}`}
                                >
                                  <Icon className="h-3 w-3" />
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-4">
                  <h3 className="text-sm font-semibold text-gray-700 mb-3">Plano e Cobrança</h3>
                  <div className="grid grid-cols-3 gap-3 mb-4">
                    {(["basic", "premium", "enterprise"] as const).map((tier) => {
                      const planInfo = { basic: { name: "Básico", icon: Zap, color: "border-blue-300 bg-blue-50" }, premium: { name: "Premium", icon: Star, color: "border-[#4a9f91] bg-[#4a9f91]/5" }, enterprise: { name: "Enterprise", icon: Rocket, color: "border-purple-300 bg-purple-50" } }[tier];
                      const PlanIcon = planInfo.icon;
                      const defaults = planDefaults[tier];
                      const price = editFormData.billingCycle === 'annual' ? defaults.priceAnnual : defaults.priceMonthly;
                      return (
                        <button key={tier} type="button" onClick={() => handleEditPlanChange(tier)}
                          className={`p-3 rounded-xl border-2 text-left transition-all ${editFormData.plan === tier ? planInfo.color + ' ring-2 ring-[#4a9f91]/30' : 'border-slate-200 hover:border-slate-300'}`}
                          data-testid={`select-edit-plan-${tier}`}
                        >
                          <PlanIcon className={`h-5 w-5 mb-1 ${editFormData.plan === tier ? 'text-[#4a9f91]' : 'text-slate-400'}`} />
                          <p className="text-sm font-semibold text-slate-800">{planInfo.name}</p>
                          <p className="text-xs text-slate-500">R$ {price}/mês</p>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-3 mb-4">
                    <Label className="text-sm">Ciclo:</Label>
                    <div className="flex items-center gap-2 bg-slate-100 rounded-full p-1">
                      <button type="button" onClick={() => { const d = planDefaults[editFormData.plan]; setEditFormData({ ...editFormData, billingCycle: 'monthly', monthlyPrice: d.priceMonthly }); }}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${editFormData.billingCycle === 'monthly' ? 'bg-white shadow text-slate-800' : 'text-slate-500'}`}>
                        Mensal
                      </button>
                      <button type="button" onClick={() => { const d = planDefaults[editFormData.plan]; setEditFormData({ ...editFormData, billingCycle: 'annual', monthlyPrice: d.priceAnnual }); }}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${editFormData.billingCycle === 'annual' ? 'bg-white shadow text-slate-800' : 'text-slate-500'}`}>
                        Anual
                      </button>
                    </div>
                    {editFormData.billingCycle === 'annual' && <span className="text-xs text-[#4a9f91] font-medium">Economia aplicada</span>}
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-4">
                  <h3 className="text-sm font-semibold text-gray-700 mb-1">Limites e Módulos</h3>
                  <p className="text-xs text-slate-400 mb-3">Personalize os limites e módulos da clínica</p>
                  <div className="bg-slate-50 rounded-xl p-4 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label className="text-xs text-slate-500">Profissionais</Label>
                        <Input type="number" min={1} value={editFormData.maxTeamMembers >= 999 ? '' : editFormData.maxTeamMembers}
                          placeholder="Ilimitado" onChange={(e) => setEditFormData({ ...editFormData, maxTeamMembers: parseInt(e.target.value) || 999 })}
                          className="h-8 text-sm" data-testid="input-edit-max-team" />
                        <p className="text-[10px] text-slate-400">{editFormData.maxTeamMembers >= 999 ? 'Ilimitado' : `Até ${editFormData.maxTeamMembers}`}</p>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs text-slate-500">Usuários Admin</Label>
                        <Input type="number" min={1} value={editFormData.maxAdminUsers >= 999 ? '' : editFormData.maxAdminUsers}
                          placeholder="Ilimitado" onChange={(e) => setEditFormData({ ...editFormData, maxAdminUsers: parseInt(e.target.value) || 999 })}
                          className="h-8 text-sm" data-testid="input-edit-max-admin" />
                        <p className="text-[10px] text-slate-400">{editFormData.maxAdminUsers >= 999 ? 'Ilimitado' : `Até ${editFormData.maxAdminUsers}`}</p>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs text-slate-500">Convênios</Label>
                        <Input type="number" min={0} value={editFormData.maxConvenios >= 999 ? '' : editFormData.maxConvenios}
                          placeholder="Ilimitado" onChange={(e) => setEditFormData({ ...editFormData, maxConvenios: parseInt(e.target.value) || 999 })}
                          className="h-8 text-sm" data-testid="input-edit-max-convenios" />
                        <p className="text-[10px] text-slate-400">{editFormData.maxConvenios >= 999 ? 'Ilimitado' : `Até ${editFormData.maxConvenios}`}</p>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs text-slate-500">API Keys</Label>
                        <Input type="number" min={0} value={editFormData.maxApiKeys >= 999 ? '' : editFormData.maxApiKeys}
                          placeholder="Ilimitado" onChange={(e) => setEditFormData({ ...editFormData, maxApiKeys: parseInt(e.target.value) || 999 })}
                          className="h-8 text-sm" data-testid="input-edit-max-api-keys" />
                        <p className="text-[10px] text-slate-400">{editFormData.maxApiKeys >= 999 ? 'Ilimitado' : editFormData.maxApiKeys === 0 ? 'Não incluso' : `Até ${editFormData.maxApiKeys}`}</p>
                      </div>
                    </div>
                    <div className="border-t border-slate-200 pt-3">
                      <p className="text-xs font-semibold text-slate-600 mb-2">Módulos</p>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { key: 'moduleWaitlist' as const, label: 'Fila de Espera', icon: Users },
                          { key: 'moduleAiTranscription' as const, label: 'Transcrição IA', icon: Brain },
                          { key: 'moduleTelemedicine' as const, label: 'Telemedicina', icon: Monitor },
                          { key: 'moduleAutoConfirmation' as const, label: 'Confirmação Automática', icon: CheckCircle2 },
                          { key: 'moduleOnlinePayments' as const, label: 'Pagamento Online', icon: CreditCard },
                          { key: 'modulePublicBooking' as const, label: 'Agendamento Público', icon: Globe },
                          { key: 'moduleTvPanel' as const, label: 'Painel TV', icon: Monitor },
                          { key: 'moduleApi' as const, label: 'API REST v1', icon: Globe },
                          { key: 'modulePsychology' as const, label: 'IA Psicologia', icon: Brain },
                          { key: 'moduleVoiceChat' as const, label: 'Chat por Voz', icon: Mic },
                          { key: 'moduleSignature' as const, label: 'Assinatura Digital', icon: FileSignature },
                          { key: 'moduleReminders' as const, label: 'Lembretes Automáticos', icon: Bell },
                          { key: 'moduleTts' as const, label: 'Text-to-Speech', icon: Volume2 },
                          { key: 'moduleDashboardMulti' as const, label: 'Dashboard Multi-unidade', icon: LayoutDashboard },
                          { key: 'moduleRepasses' as const, label: 'Repasses Automatizados', icon: ArrowLeftRight },
                        ].map(({ key, label, icon: Icon }) => (
                          <label key={key} className="flex items-center gap-2 py-1 cursor-pointer">
                            <Checkbox checked={editFormData[key]} onCheckedChange={(checked) => setEditFormData({ ...editFormData, [key]: !!checked })} />
                            <Icon className="h-3.5 w-3.5 text-slate-400" />
                            <span className="text-xs text-slate-600">{label}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {editFormData.moduleOnlinePayments && (
                  <div className="border-t border-slate-200 pt-4">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="h-7 w-7 rounded-lg bg-[#4a9f91]/10 flex items-center justify-center">
                        <Percent className="h-4 w-4 text-[#4a9f91]" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-gray-800">Taxas por Transação Online</h3>
                        <p className="text-[11px] text-slate-400">Percentual descontado sobre cada transação recebida.</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {[
                        { key: 'onlineFeePixPercent' as const, label: 'PIX', icon: Zap },
                        { key: 'onlineFeeCreditPercent' as const, label: 'Crédito', icon: CreditCard },
                        { key: 'onlineFeeDebitPercent' as const, label: 'Débito', icon: CreditCard },
                        { key: 'onlineFeeApplePayPercent' as const, label: 'Apple Pay', icon: Smartphone },
                        { key: 'onlineFeeGooglePayPercent' as const, label: 'Google Pay', icon: Smartphone },
                      ].map(({ key, label, icon: Icon }) => (
                        <div key={key} className="space-y-1.5">
                          <Label className="text-[11px] text-slate-600 flex items-center gap-1">
                            <Icon className="h-3 w-3 text-slate-400" />
                            {label}
                          </Label>
                          <div className="relative">
                            <Input type="number" step="0.01" min="0" max="100" value={editFormData[key]}
                              onChange={(e) => setEditFormData({ ...editFormData, [key]: e.target.value })}
                              className="h-9 text-sm pr-7 text-right font-medium" />
                            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">%</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="border-t border-slate-200 pt-4">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="h-7 w-7 rounded-lg bg-[#4a9f91]/10 flex items-center justify-center">
                      <Wallet className="h-4 w-4 text-[#4a9f91]" />
                    </div>
                    <h3 className="text-sm font-semibold text-gray-800">Créditos e Cobrança</h3>
                  </div>

                  <div className="grid grid-cols-2 gap-3 mb-3">
                    {/* Card Créditos IA */}
                    <div className="rounded-xl border border-slate-200 p-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Brain className="h-4 w-4 text-[#4a9f91]" />
                          <p className="text-xs font-semibold text-slate-700">Créditos IA</p>
                        </div>
                        <button type="button"
                          onClick={() => setEditFormData({ ...editFormData, currentCredits: editFormData.monthlyCredits })}
                          className="text-[10px] text-slate-500 hover:text-[#4a9f91] flex items-center gap-1">
                          <RotateCcw className="h-3 w-3" /> Resetar
                        </button>
                      </div>
                      {(() => {
                        const limit = editFormData.monthlyCredits || 0;
                        const used = Math.max(0, limit - (editFormData.currentCredits || 0));
                        const pct = limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
                        return (
                          <div className="space-y-1">
                            <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div className="h-full bg-[#4a9f91] rounded-full transition-all" style={{ width: `${pct}%` }} />
                            </div>
                            <p className="text-[10px] text-slate-400">{used.toLocaleString('pt-BR')} usados de {limit.toLocaleString('pt-BR')}</p>
                          </div>
                        );
                      })()}
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <Label className="text-[10px] text-slate-500">Limite mensal</Label>
                          <Input type="number" value={editFormData.monthlyCredits}
                            onChange={(e) => setEditFormData({ ...editFormData, monthlyCredits: parseInt(e.target.value) || 0 })}
                            className="h-8 text-sm text-right" data-testid="input-edit-monthly-credits" />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] text-slate-500">Disponíveis</Label>
                          <Input type="number" value={editFormData.currentCredits}
                            onChange={(e) => setEditFormData({ ...editFormData, currentCredits: parseInt(e.target.value) || 0 })}
                            className="h-8 text-sm text-right" data-testid="input-edit-current-credits" />
                        </div>
                      </div>
                    </div>

                    {/* Card Créditos WhatsApp */}
                    <div className="rounded-xl border border-slate-200 p-3 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <MessageSquare className="h-4 w-4 text-[#4a9f91]" />
                          <p className="text-xs font-semibold text-slate-700">Créditos WhatsApp</p>
                        </div>
                        <button type="button"
                          onClick={() => setEditFormData({ ...editFormData, currentMessageCredits: editFormData.monthlyMessageCredits })}
                          className="text-[10px] text-slate-500 hover:text-[#4a9f91] flex items-center gap-1">
                          <RotateCcw className="h-3 w-3" /> Resetar
                        </button>
                      </div>
                      {(() => {
                        const limit = editFormData.monthlyMessageCredits || 0;
                        const used = Math.max(0, limit - (editFormData.currentMessageCredits || 0));
                        const pct = limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
                        return (
                          <div className="space-y-1">
                            <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div className="h-full bg-[#4a9f91] rounded-full transition-all" style={{ width: `${pct}%` }} />
                            </div>
                            <p className="text-[10px] text-slate-400">{used.toLocaleString('pt-BR')} usadas de {limit.toLocaleString('pt-BR')}</p>
                          </div>
                        );
                      })()}
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <Label className="text-[10px] text-slate-500">Limite mensal</Label>
                          <Input type="number" value={editFormData.monthlyMessageCredits}
                            onChange={(e) => setEditFormData({ ...editFormData, monthlyMessageCredits: parseInt(e.target.value) || 0 })}
                            className="h-8 text-sm text-right" data-testid="input-edit-monthly-message-credits" />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] text-slate-500">Disponíveis</Label>
                          <Input type="number" value={editFormData.currentMessageCredits}
                            onChange={(e) => setEditFormData({ ...editFormData, currentMessageCredits: parseInt(e.target.value) || 0 })}
                            className="h-8 text-sm text-right" data-testid="input-edit-current-message-credits" />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Cobrança */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label className="text-xs text-slate-600 flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        Dia de Renovação
                      </Label>
                      <Select value={String(editFormData.creditsResetDay)} onValueChange={(value) => setEditFormData({ ...editFormData, creditsResetDay: parseInt(value) })}>
                        <SelectTrigger className="h-9 text-sm" data-testid="select-edit-credits-reset-day"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                            <SelectItem key={day} value={String(day)}>Todo dia {day}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs text-slate-600 flex items-center gap-1.5">
                        <DollarSign className="h-3.5 w-3.5 text-slate-400" />
                        Valor Mensal
                      </Label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none font-medium">R$</span>
                        <Input type="text" value={editFormData.monthlyPrice}
                          onChange={(e) => setEditFormData({ ...editFormData, monthlyPrice: e.target.value })}
                          className="h-9 pl-9 text-sm font-medium" data-testid="input-edit-monthly-price" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Acesso & Segurança - card combinado */}
                <div className="border-t border-slate-200 pt-4">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="h-7 w-7 rounded-lg bg-[#4a9f91]/10 flex items-center justify-center">
                      <Lock className="h-4 w-4 text-[#4a9f91]" />
                    </div>
                    <h3 className="text-sm font-semibold text-gray-800">Acesso & Segurança</h3>
                  </div>

                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    {/* Linha: Entrar na clínica */}
                    <div className="flex items-center justify-between gap-3 p-3 bg-slate-50/60">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-9 w-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                          <DoorOpen className="h-4 w-4 text-[#4a9f91]" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-800">Entrar na clínica</p>
                          <p className="text-[11px] text-slate-500">Acessar o painel como administrador desta clínica.</p>
                        </div>
                      </div>
                      <Button type="button" size="sm" className="rounded-full shrink-0"
                        onClick={handleEnterClinic} disabled={isEnteringClinic} data-testid="button-enter-clinic">
                        {isEnteringClinic ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Acessar"}
                      </Button>
                    </div>

                    {/* Linha: Alterar senha admin */}
                    <div className="p-3 border-t border-slate-200">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="h-9 w-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0">
                          <Key className="h-4 w-4 text-amber-600" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-800">Redefinir senha do administrador</p>
                          <p className="text-[11px] text-slate-500">Mínimo de 6 caracteres. A senha atual será substituída.</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-[1fr_1fr_auto] gap-2 items-end">
                        <div className="space-y-1">
                          <Label className="text-[11px] text-slate-500">Nova senha</Label>
                          <Input type="password" value={adminPasswordData.newPassword}
                            onChange={(e) => setAdminPasswordData({ ...adminPasswordData, newPassword: e.target.value })}
                            placeholder="••••••" className="h-9 text-sm" data-testid="input-admin-new-password" />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[11px] text-slate-500">Confirmar</Label>
                          <Input type="password" value={adminPasswordData.confirmPassword}
                            onChange={(e) => setAdminPasswordData({ ...adminPasswordData, confirmPassword: e.target.value })}
                            placeholder="••••••" className="h-9 text-sm" data-testid="input-admin-confirm-password" />
                        </div>
                        <Button type="button" size="sm" variant="outline"
                          className="rounded-full h-9 border-amber-300 text-amber-700 hover:bg-amber-50 shrink-0"
                          onClick={handleResetAdminPassword}
                          disabled={isResettingAdminPassword || !adminPasswordData.newPassword || !adminPasswordData.confirmPassword}
                          data-testid="button-reset-admin-password">
                          {isResettingAdminPassword ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Alterar"}
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-4">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="h-7 w-7 rounded-lg bg-[#4a9f91]/10 flex items-center justify-center">
                      <Plug className="h-4 w-4 text-[#4a9f91]" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-gray-800">Tokens e Integrações</h3>
                      <p className="text-[11px] text-slate-400">Necessários para IA e emissão de NFS-e.</p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div className="rounded-xl border border-slate-200 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <FileSignature className="h-4 w-4 text-[#4a9f91]" />
                          <p className="text-xs font-semibold text-slate-700">Focus NFe</p>
                        </div>
                        <span className={`text-[10px] font-medium ${editFormData.focusNfeToken ? 'text-green-600' : 'text-slate-400'}`}>
                          {editFormData.focusNfeToken ? '● Configurado' : '○ Não configurado'}
                        </span>
                      </div>
                      <Input
                        type="password"
                        value={editFormData.focusNfeToken}
                        onChange={(e) => setEditFormData({ ...editFormData, focusNfeToken: e.target.value })}
                        placeholder="Token de acesso Focus NFe"
                        className="h-9 text-sm font-mono"
                        data-testid="input-edit-focus-nfe-token"
                      />
                      {!editFormData.focusNfeToken && (
                        <p className="text-[10px] text-slate-400">Sem o token, a emissão de NFS-e fica desabilitada.</p>
                      )}
                      <div className="border-t border-slate-100 pt-2 mt-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Lock className="h-3.5 w-3.5 text-[#4a9f91] shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-700">Certificado Digital A1</p>
                              {(selectedClinic as any)?.nfseCertFilename ? (
                                <p className={`text-[10px] truncate ${(selectedClinic as any)?.nfseCertStatus === 'expirado' ? 'text-red-500' : 'text-slate-400'}`} data-testid="text-master-cert-status">
                                  {(selectedClinic as any)?.nfseCertFilename}
                                  {(selectedClinic as any)?.nfseCertExpiresAt && (
                                    <> · {(selectedClinic as any)?.nfseCertStatus === 'expirado' ? 'Expirado em ' : 'Válido até '}{new Date((selectedClinic as any).nfseCertExpiresAt).toLocaleDateString('pt-BR')}</>
                                  )}
                                </p>
                              ) : (
                                <p className="text-[10px] text-slate-400" data-testid="text-master-cert-status">Não enviado pela clínica</p>
                              )}
                            </div>
                          </div>
                          {(selectedClinic as any)?.nfseCertFilename && (
                            <a
                              href={`/api/master/clinics/${selectedClinic?.id}/nfse-certificate/download`}
                              className="inline-flex items-center gap-1 text-[11px] text-[#4a9f91] hover:underline shrink-0"
                              data-testid="link-master-cert-download"
                            >
                              <Download className="h-3.5 w-3.5" /> Baixar
                            </a>
                          )}
                        </div>
                      </div>
                      <div className="border-t border-slate-100 pt-2 mt-1 space-y-2">
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <Label className="text-xs text-slate-500">Ambiente</Label>
                            <Select
                              value={editFormData.nfseAmbiente}
                              onValueChange={(v) => setEditFormData({ ...editFormData, nfseAmbiente: v })}
                            >
                              <SelectTrigger className="h-8 text-sm" data-testid="select-edit-nfse-ambiente"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="homologacao">Homologação (teste)</SelectItem>
                                <SelectItem value="producao">Produção</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs text-slate-500">Alíquota ISS (%)</Label>
                            <Input
                              type="number"
                              step="0.01"
                              min="0"
                              value={editFormData.nfseAliquotaIss}
                              onChange={(e) => setEditFormData({ ...editFormData, nfseAliquotaIss: e.target.value })}
                              placeholder="5.00"
                              className="h-8 text-sm"
                              data-testid="input-edit-nfse-aliquota"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <Label className="text-xs text-slate-500">Item lista serviço</Label>
                            <Input
                              value={editFormData.nfseItemListaServico}
                              onChange={(e) => setEditFormData({ ...editFormData, nfseItemListaServico: e.target.value })}
                              placeholder="0801"
                              className="h-8 text-sm"
                              data-testid="input-edit-nfse-item"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs text-slate-500">Cód. tributário município</Label>
                            <Input
                              value={editFormData.nfseCodigoTributarioMunicipio}
                              onChange={(e) => setEditFormData({ ...editFormData, nfseCodigoTributarioMunicipio: e.target.value })}
                              placeholder="Opcional"
                              className="h-8 text-sm"
                              data-testid="input-edit-nfse-codigo-tributario"
                            />
                          </div>
                        </div>
                        <p className="text-[10px] text-slate-400">
                          {editFormData.nfseAmbiente === 'producao'
                            ? 'Produção: emite notas fiscais válidas na prefeitura.'
                            : 'Homologação: ambiente de teste, sem valor fiscal.'}
                        </p>
                      </div>
                    </div>

                    {(['consultation', 'psychology'] as const).map((field) => {
                      const isConsultation = field === 'consultation';
                      const provider = isConsultation ? editFormData.aiConsultationProvider : editFormData.aiPsychologyProvider;
                      const token = isConsultation ? editFormData.aiConsultationToken : editFormData.aiPsychologyToken;
                      const model = isConsultation ? editFormData.aiConsultationModel : editFormData.aiPsychologyModel;
                      const baseUrl = isConsultation ? editFormData.aiConsultationBaseUrl : editFormData.aiPsychologyBaseUrl;
                      const setProvider = (v: string) => isConsultation
                        ? setEditFormData({ ...editFormData, aiConsultationProvider: v, aiConsultationModel: '', aiConsultationBaseUrl: '' })
                        : setEditFormData({ ...editFormData, aiPsychologyProvider: v, aiPsychologyModel: '', aiPsychologyBaseUrl: '' });
                      const setModel = (v: string) => isConsultation
                        ? setEditFormData({ ...editFormData, aiConsultationModel: v })
                        : setEditFormData({ ...editFormData, aiPsychologyModel: v });
                      const setBaseUrl = (v: string) => isConsultation
                        ? setEditFormData({ ...editFormData, aiConsultationBaseUrl: v })
                        : setEditFormData({ ...editFormData, aiPsychologyBaseUrl: v });
                      const validation = aiTokenValidation[field];
                      const showToken = showAiToken[field];
                      const modelPlaceholder = provider === 'gemini' ? 'gemini-2.5-flash' : provider === 'openai' ? 'gpt-4o' : provider === 'anthropic' ? 'claude-sonnet-4-20250514' : 'nome-do-modelo';
                      const modelLabel = provider === 'gemini' ? '(ex: gemini-2.5-flash)' : provider === 'openai' ? '(ex: gpt-4o)' : provider === 'anthropic' ? '(ex: claude-sonnet-4-20250514)' : '(nome do modelo)';
                      const configured = !!token;
                      return (
                        <div key={field} className="rounded-xl border border-slate-200 p-3 space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              {isConsultation ? <Stethoscope className="h-4 w-4 text-[#4a9f91]" /> : <Brain className="h-4 w-4 text-[#4a9f91]" />}
                              <p className="text-xs font-semibold text-slate-700">{isConsultation ? 'IA Gravação de Consulta' : 'IA Acompanhamento Psicológico'}</p>
                            </div>
                            <span className={`text-[10px] font-medium ${configured ? 'text-green-600' : 'text-slate-400'}`}>
                              {configured ? '● Configurado' : '○ Não configurado'}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <Label className="text-xs text-slate-500">Provedor</Label>
                              <Select value={provider} onValueChange={setProvider}>
                                <SelectTrigger className="h-8 text-sm" data-testid={`select-edit-ai-${field}-provider`}><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="gemini">Google Gemini</SelectItem>
                                  <SelectItem value="openai">OpenAI</SelectItem>
                                  <SelectItem value="anthropic">Anthropic (Claude)</SelectItem>
                                  <SelectItem value="openai-compatible">OpenAI-compatível (Customizado)</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs text-slate-500">API Key / Token</Label>
                              <div className="flex gap-1">
                                <div className="relative flex-1">
                                  <Input
                                    type={showToken ? 'text' : 'password'}
                                    value={token}
                                    onChange={(e) => handleAiTokenChange(field, e.target.value)}
                                    placeholder="Chave de API"
                                    className="h-8 text-sm font-mono pr-8"
                                    data-testid={`input-edit-ai-${field}-token`}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setShowAiToken(prev => ({ ...prev, [field]: !prev[field] }))}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                  >
                                    {showToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                  </button>
                                </div>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={!token || validation.status === 'loading'}
                                  onClick={() => validateAiToken(field)}
                                  className="h-8 px-2 text-xs shrink-0"
                                  data-testid={`button-validate-ai-${field}-token`}
                                >
                                  {validation.status === 'loading' ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : validation.status === 'valid' ? (
                                    <ShieldCheck className="w-3.5 h-3.5 text-green-600" />
                                  ) : validation.status === 'invalid' ? (
                                    <ShieldX className="w-3.5 h-3.5 text-red-500" />
                                  ) : (
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                  )}
                                </Button>
                              </div>
                              {validation.status === 'valid' && (
                                <p className="text-[10px] text-green-600 font-medium">Token válido</p>
                              )}
                              {validation.status === 'invalid' && (
                                <p className="text-[10px] text-red-500">{validation.message || 'Token inválido'}</p>
                              )}
                              {token && validation.status === 'idle' && detectAiProvider(token) && (
                                <p className="text-[10px] text-[#4a9f91]">Provedor detectado automaticamente</p>
                              )}
                            </div>
                            {provider === 'openai-compatible' && (
                              <>
                                <div className="space-y-1">
                                  <Label className="text-xs text-slate-500">Modelo</Label>
                                  <Input value={model}
                                    onChange={(e) => setModel(e.target.value)}
                                    placeholder={modelPlaceholder}
                                    className="h-8 text-sm" data-testid={`input-edit-ai-${field}-model`} />
                                </div>
                                <div className="space-y-1">
                                  <Label className="text-xs text-slate-500">URL Base da API</Label>
                                  <Input value={baseUrl}
                                    onChange={(e) => setBaseUrl(e.target.value)}
                                    placeholder="https://api.exemplo.com/v1"
                                    className="h-8 text-sm font-mono" data-testid={`input-edit-ai-${field}-base-url`} />
                                </div>
                              </>
                            )}
                          </div>
                          {!configured && (
                            <p className="text-[10px] text-slate-400">
                              {isConsultation ? 'Sem token, gravação e transcrição de consultas ficam desabilitadas.' : 'Sem token, a análise de progresso psicológico fica desabilitada.'}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-slate-200 pt-4">
                  <div className="p-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-lg flex items-center justify-center shrink-0">
                        <ShieldAlert className="h-4 w-4 text-red-600" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-red-700">Zona de Perigo</p>
                        <p className="text-[11px] text-red-500/90">Excluir é permanente. Todos os dados da clínica serão removidos.</p>
                      </div>
                    </div>
                    <Button type="button" size="sm" variant="destructive" className="rounded-full shrink-0"
                      onClick={() => setIsDeleteDialogOpen(true)} data-testid="button-delete-clinic">
                      <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                      Excluir
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter className="shrink-0 bg-white border-t px-6 py-4 flex gap-3 md:flex-row">
              <Button type="button" variant="outline" onClick={() => setIsEditModalOpen(false)} className="flex-1 rounded-full" data-testid="button-edit-cancel">
                Cancelar
              </Button>
              <Button type="submit" disabled={isSubmitting} className="flex-1 rounded-full" data-testid="button-edit-submit">
                {isSubmitting ? "Salvando..." : "Salvar Alterações"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent className="rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar Exclusão</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir a clínica <strong>{selectedClinic?.name}</strong>?
              <br /><br />
              Esta ação é irreversível e todos os dados serão perdidos permanentemente, incluindo:
              <ul className="list-disc list-inside mt-2 text-left">
                <li>Pacientes e prontuários</li>
                <li>Agendamentos</li>
                <li>Equipe médica</li>
                <li>Configurações</li>
              </ul>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex gap-3 md:flex-row">
            <AlertDialogCancel 
              className="flex-1 rounded-full"
              data-testid="button-delete-cancel"
            >
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteClinic}
              disabled={isDeleting}
              className="flex-1 rounded-full bg-red-600 hover:bg-red-700"
              data-testid="button-delete-confirm"
            >
              {isDeleting ? "Excluindo..." : "Sim, Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Profile Modal */}
      <Dialog open={isProfileModalOpen} onOpenChange={setIsProfileModalOpen}>
        <DialogContent className="max-w-md" data-testid="modal-profile">
          <DialogHeader>
            <DialogTitle>Minha Conta</DialogTitle>
          </DialogHeader>
          <div className="space-y-6">
            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">Informações do Usuário</h3>
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500">Nome:</span>
                  <span className="text-sm font-medium">{user?.name || "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500">Usuário:</span>
                  <span className="text-sm font-medium">{user?.username || "-"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-gray-500">Perfil:</span>
                  <span className="text-sm font-medium">Master Admin</span>
                </div>
              </div>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-4">
              <h3 className="text-sm font-semibold text-gray-700">Alterar Senha</h3>
              <div className="space-y-3">
                <div className="space-y-2">
                  <Label htmlFor="currentPassword">Senha Atual</Label>
                  <Input
                    id="currentPassword"
                    type="password"
                    value={passwordData.currentPassword}
                    onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                    required
                    data-testid="input-current-password"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="newPassword">Nova Senha</Label>
                  <Input
                    id="newPassword"
                    type="password"
                    value={passwordData.newPassword}
                    onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                    required
                    data-testid="input-new-password"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">Confirmar Nova Senha</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    value={passwordData.confirmPassword}
                    onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                    required
                    data-testid="input-confirm-password"
                  />
                </div>
              </div>
              <DialogFooter className="flex gap-3 md:flex-row pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setPasswordData({ currentPassword: "", newPassword: "", confirmPassword: "" });
                    setIsProfileModalOpen(false);
                  }}
                  className="flex-1 rounded-full"
                  data-testid="button-profile-cancel"
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={isChangingPassword}
                  className="flex-1 rounded-full"
                  data-testid="button-change-password"
                >
                  {isChangingPassword ? "Alterando..." : "Alterar Senha"}
                </Button>
              </DialogFooter>
            </form>
          </div>
        </DialogContent>
      </Dialog>
      {/* Transactions Detail Modal */}
      <Dialog open={transactionsModalOpen} onOpenChange={setTransactionsModalOpen}>
        <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col p-0" hideCloseButton>
          <DialogHeader className="shrink-0 bg-[#4a9f91] text-white px-6 py-4 rounded-t-lg">
            <DialogTitle className="text-white flex items-center gap-2">
              <Wallet className="h-5 w-5" />
              Transações Online — {transactionsClinicName}
            </DialogTitle>
          </DialogHeader>
          <div className="px-4 py-2 bg-slate-50 border-b">
            <p className="text-xs text-slate-500 capitalize">{getMonthLabel()} • {transactionsData.length} transação(ões)</p>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto">
            {transactionsLoading ? (
              <div className="p-8 text-center text-gray-500 flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Carregando transações...
              </div>
            ) : transactionsData.length === 0 ? (
              <div className="p-8 text-center text-gray-400">
                <Wallet className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>Nenhuma transação online neste período</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead>Horário</TableHead>
                    <TableHead>Paciente</TableHead>
                    <TableHead>Médico</TableHead>
                    <TableHead>Especialidade</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Pagamento</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactionsData.map((tx) => (
                    <TableRow key={tx.id}>
                      <TableCell className="text-sm">
                        {new Date(tx.date + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                      </TableCell>
                      <TableCell className="text-sm">{tx.time}</TableCell>
                      <TableCell className="font-medium text-sm">{tx.patientName}</TableCell>
                      <TableCell className="text-sm">{tx.doctor}</TableCell>
                      <TableCell className="text-sm text-slate-500">{tx.specialty || '-'}</TableCell>
                      <TableCell className="text-sm">
                        {tx.attendanceType === 'telemedicina' ? (
                          <span className="text-blue-600">Telemedicina</span>
                        ) : (
                          <span className="text-slate-600">Presencial</span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-xs font-medium">
                          {getMethodLabel(tx.paymentMethod || '')}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-semibold text-sm text-[#4a9f91]">
                        R$ {parseFloat(tx.paymentAmount || '0').toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
          <div className="shrink-0 px-6 py-3 border-t bg-slate-50 flex items-center justify-between">
            <div className="text-sm text-slate-600">
              <span className="font-medium">Total:</span>{' '}
              <span className="font-bold text-[#4a9f91]">
                R$ {transactionsData.reduce((s, tx) => s + (parseFloat(tx.paymentAmount || '0') || 0), 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <Button
              variant="outline"
              className="rounded-full"
              onClick={() => setTransactionsModalOpen(false)}
            >
              Fechar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={historyModalOpen} onOpenChange={setHistoryModalOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh] flex flex-col p-0" hideCloseButton>
          <DialogHeader className="shrink-0 bg-[#4a9f91] text-white px-6 py-4 rounded-t-lg">
            <DialogTitle className="text-white flex items-center gap-2">
              <History className="h-5 w-5" />
              Histórico de Repasses
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 min-h-0 overflow-y-auto">
            <div className="p-4">
              <div className="flex items-center gap-3 mb-4">
                <Select value={historyClinicFilter} onValueChange={(val) => {
                  setHistoryClinicFilter(val);
                  fetchTransferHistory(val === 'all' ? undefined : val);
                }}>
                  <SelectTrigger className="w-64 rounded-full">
                    <SelectValue placeholder="Filtrar por clínica" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas as clínicas</SelectItem>
                    {clinics.map(c => (
                      <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {historyLoading ? (
                <div className="p-8 text-center text-gray-500 flex items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Carregando...
                </div>
              ) : transferHistory.length === 0 ? (
                <div className="p-8 text-center text-gray-400">
                  <History className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>Nenhum repasse registrado</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Clínica</TableHead>
                      <TableHead>Período</TableHead>
                      <TableHead className="text-right">Bruto</TableHead>
                      <TableHead className="text-right">Taxas</TableHead>
                      <TableHead className="text-right">Líquido</TableHead>
                      <TableHead className="text-center">Status</TableHead>
                      <TableHead>Data</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transferHistory.map((transfer) => (
                      <TableRow key={transfer.id}>
                        <TableCell className="font-medium">{transfer.clinicName}</TableCell>
                        <TableCell className="text-sm text-slate-500">
                          {new Date(transfer.periodStart + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} - {new Date(transfer.periodEnd + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                        </TableCell>
                        <TableCell className="text-right">R$ {parseFloat(transfer.grossAmount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</TableCell>
                        <TableCell className="text-right text-red-500">- R$ {parseFloat(transfer.feeAmount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</TableCell>
                        <TableCell className="text-right font-semibold text-[#4a9f91]">R$ {parseFloat(transfer.netAmount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</TableCell>
                        <TableCell className="text-center">
                          {transfer.status === 'paid' ? (
                            <span className="inline-flex items-center gap-1 text-green-600 text-sm font-medium">
                              <CheckCircle2 className="h-4 w-4" />
                              Pago
                            </span>
                          ) : (
                            <span className="text-amber-500 text-sm font-medium">Pendente</span>
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-slate-500">
                          {transfer.paidAt ? new Date(transfer.paidAt).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </div>
          <DialogFooter className="flex gap-3 md:flex-row px-6 py-4 border-t">
            <Button
              variant="outline"
              className="flex-1 rounded-full"
              onClick={() => {
                setHistoryModalOpen(false);
                setHistoryClinicFilter('');
              }}
            >
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

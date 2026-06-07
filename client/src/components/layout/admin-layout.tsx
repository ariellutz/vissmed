import { useState, useMemo, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Link, useLocation } from "wouter";
import logoVissmed from "@/assets/vissmed-pocket-logo.png";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  LogOut,
  Settings,
  User as UserIcon,
  Bell,
  Search,
  ArrowLeft,
  Mail,
  Phone,
  Briefcase,
  Calendar,
  Clock,
  Lock,
  Eye,
  EyeOff,
  Upload,
  Building2,
  Crown,
  Check,
  Stethoscope,
  MapPin,
  Loader2,
  Landmark,
  CreditCard,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useIsMobile } from "@/hooks/use-mobile";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { TeamMember, WaitlistNotification } from "@shared/schema";
import { useClinicModules } from "@/hooks/use-clinic-modules";

interface AdminLayoutProps {
  children: React.ReactNode;
  transparentHeader?: boolean;
}

export default function AdminLayout({ children, transparentHeader = false }: AdminLayoutProps) {
  const { user, logout, refreshUser } = useAuth();
  const isMobile = useIsMobile();
  const queryClient = useQueryClient();
  const [location, setLocation] = useLocation();
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [adminProfileModalOpen, setAdminProfileModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [stripeConnectLoading, setStripeConnectLoading] = useState(false);

  const { data: stripeConnectStatus, isError: stripeStatusError, refetch: refetchStripeStatus } = useQuery<{
    connected: boolean;
    accountId?: string;
    status: 'none' | 'pending' | 'active' | 'restricted';
    chargesEnabled: boolean;
    payoutsEnabled: boolean;
    detailsSubmitted: boolean;
    platformFeePercent?: string;
  }>({
    queryKey: ['/api/stripe/connect/status'],
    enabled: adminProfileModalOpen && (user?.role === 'admin' || user?.role === 'master'),
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('stripe_connect') === 'return' || params.get('stripe_connect') === 'refresh') {
      refetchStripeStatus();
      params.delete('stripe_connect');
      const newSearch = params.toString();
      const newUrl = window.location.pathname + (newSearch ? `?${newSearch}` : '');
      window.history.replaceState({}, '', newUrl);
      if (params.get('stripe_connect') !== 'refresh') {
        toast.success('Conta Stripe atualizada. Verificando status...');
      }
    }
  }, [refetchStripeStatus]);

  const handleStripeConnectOnboard = async () => {
    setStripeConnectLoading(true);
    try {
      const res = await fetch('/api/stripe/connect/onboard', { method: 'POST' });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || 'Erro ao iniciar onboarding');
      window.location.href = data.url;
    } catch (e: any) {
      toast.error(e.message || 'Erro ao conectar Stripe');
      setStripeConnectLoading(false);
    }
  };

  const handleStripeDashboardLink = async () => {
    setStripeConnectLoading(true);
    try {
      const res = await fetch('/api/stripe/connect/dashboard-link', { method: 'POST' });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || 'Erro ao abrir painel');
      window.open(data.url, '_blank');
    } catch (e: any) {
      toast.error(e.message || 'Erro ao abrir painel Stripe');
    } finally {
      setStripeConnectLoading(false);
    }
  };

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [adminName, setAdminName] = useState(user?.name || '');
  const [adminUsername, setAdminUsername] = useState(user?.username || '');
  const [adminClinicName, setAdminClinicName] = useState('');
  const [adminCep, setAdminCep] = useState('');
  const [adminAddress, setAdminAddress] = useState('');
  const [adminAddressNumber, setAdminAddressNumber] = useState('');
  const [adminCity, setAdminCity] = useState('');
  const [adminState, setAdminState] = useState('');
  const [adminPhone, setAdminPhone] = useState('');
  const [adminCnpj, setAdminCnpj] = useState('');
  const [adminInscricaoMunicipal, setAdminInscricaoMunicipal] = useState('');
  const [adminCodigoMunicipio, setAdminCodigoMunicipio] = useState('');
  const [adminNfseAmbiente, setAdminNfseAmbiente] = useState('homologacao');
  const [adminNfseAliquotaIss, setAdminNfseAliquotaIss] = useState('5.00');
  const [adminNfseItemListaServico, setAdminNfseItemListaServico] = useState('0801');
  const [adminNfseCodigoTributarioMunicipio, setAdminNfseCodigoTributarioMunicipio] = useState('');
  const [certFile, setCertFile] = useState<File | null>(null);
  const [certPassword, setCertPassword] = useState('');
  const [isUploadingCert, setIsUploadingCert] = useState(false);
  const [adminBankName, setAdminBankName] = useState('');
  const [bankSearch, setBankSearch] = useState('');
  const BRAZILIAN_BANKS = [
    "001 - Banco do Brasil",
    "003 - Banco da Amazônia",
    "004 - Banco do Nordeste",
    "010 - Credicoamo",
    "012 - Banco Inbursa",
    "014 - Natixis Brasil",
    "015 - UBS Brasil",
    "018 - Banco Tricury",
    "021 - Banestes",
    "024 - Banco Bandepe",
    "025 - Banco Alfa",
    "029 - Banco Itaú Consignado",
    "033 - Santander",
    "036 - Banco Bradesco BBI",
    "037 - Banco do Estado do Pará",
    "040 - Banco Cargill",
    "041 - Banrisul",
    "047 - Banco do Estado de Sergipe",
    "060 - Confidence Câmbio",
    "062 - Hipercard",
    "063 - Banco Bradescard",
    "064 - Goldman Sachs Brasil",
    "065 - Banco Andbank",
    "066 - Banco Morgan Stanley",
    "069 - Banco Crefisa",
    "070 - BRB",
    "074 - Banco J. Safra",
    "075 - Banco ABN Amro",
    "076 - Banco KDB",
    "077 - Banco Inter",
    "078 - Haitong Brasil",
    "079 - Banco Original do Agronegócio",
    "080 - B&T Câmbio",
    "081 - BBN Banco Brasileiro",
    "082 - Banco Topázio",
    "083 - Banco da China Brasil",
    "084 - Uniprime Norte do Paraná",
    "085 - Ailos",
    "089 - Credisan",
    "091 - Unicred Central RS",
    "092 - BRK Financeira",
    "093 - PóloCred",
    "094 - Banco Finaxis",
    "095 - Travelex Banco de Câmbio",
    "096 - Banco BMFBovespa",
    "097 - Credisis Central de Cooperativas",
    "098 - CrediAlianças",
    "099 - Uniprime Central",
    "100 - Planner Corretora",
    "101 - Renascença DTVM",
    "102 - XP Investimentos",
    "104 - Caixa Econômica Federal",
    "105 - Lecca CFI",
    "107 - Banco Bocom BBM",
    "108 - PortoCred",
    "111 - Oliveira Trust DTVM",
    "113 - Magliano",
    "114 - Central das Cooperativas de Economia e Crédito",
    "117 - Advanced CC",
    "119 - Banco Western Union",
    "120 - Banco Rodobens",
    "121 - Banco Agibank",
    "122 - Banco Bradesco BERJ",
    "124 - Banco Woori Bank",
    "125 - Banco Genial",
    "126 - BR Partners",
    "127 - Codepe CVC",
    "128 - MS Bank Banco de Câmbio",
    "129 - UBS Brasil BI",
    "130 - Caruana SCFI",
    "131 - Tullett Prebon Brasil",
    "132 - ICBC do Brasil",
    "133 - Cresol Confederação",
    "134 - BGC Liquidez DTVM",
    "136 - Unicred do Brasil",
    "137 - Multimoney CC",
    "138 - Get Money CC",
    "139 - Intesa Sanpaolo Brasil",
    "140 - Easynvest",
    "142 - Broker Brasil CC",
    "143 - Treviso CC",
    "144 - Bexs Banco de Câmbio",
    "145 - Levycam CCV",
    "146 - Guitta CC",
    "149 - Facta Financeira",
    "157 - ICAP do Brasil",
    "159 - Casa do Crédito",
    "163 - Commerzbank Brasil",
    "169 - Banco Olé Bonsucesso",
    "173 - BRL Trust DTVM",
    "174 - Pernambucanas Financiadora",
    "177 - Guide Investimentos",
    "180 - CM Capital Markets",
    "182 - Dacasa Financeira",
    "183 - Socred",
    "184 - Banco Itaú BBA",
    "188 - Ativa Investimentos",
    "189 - HS Financeira",
    "190 - Cooperativa de Economia e Crédito Mútuo",
    "191 - Nova Futura CTVM",
    "194 - Parmetal DTVM",
    "196 - Fair Corretora de Câmbio",
    "197 - Stone Pagamentos",
    "208 - Banco BTG Pactual",
    "212 - Banco Original",
    "213 - Banco Arbi",
    "217 - Banco John Deere",
    "218 - Banco BS2",
    "222 - Banco Credit Agricole",
    "224 - Banco Fibra",
    "233 - Banco Cifra",
    "237 - Bradesco",
    "241 - Banco Clássico",
    "243 - Banco Máxima",
    "246 - Banco ABC Brasil",
    "249 - Banco Investcred Unibanco",
    "250 - BCV Banco de Crédito e Varejo",
    "253 - Bexs Corretora de Câmbio",
    "254 - Paraná Banco",
    "259 - Moneycorp Banco de Câmbio",
    "260 - Nubank",
    "265 - Banco Fator",
    "266 - Banco Cédula",
    "268 - Barigui CH",
    "269 - HSBC Brasil",
    "270 - Sagitur CC",
    "271 - IB Cctvm",
    "272 - AGK CC",
    "273 - CCR de São Miguel do Oeste",
    "274 - Money Plus SCMEPP",
    "276 - Banco Senff",
    "278 - Genial Investimentos",
    "279 - CCR de Primavera do Leste",
    "280 - Avista",
    "281 - CCR Coopavel",
    "283 - RB Investimentos DTVM",
    "285 - Frente CC",
    "286 - CCR de Ouro",
    "288 - Carol DTVM",
    "289 - Decyseo CC",
    "290 - PagSeguro",
    "292 - BS2 DTVM",
    "293 - Lastro RDV DTVM",
    "296 - Vision",
    "298 - Vips CC",
    "299 - Sorocred CFI",
    "300 - Banco de la Nación Argentina",
    "301 - BPP Instituição de Pagamento",
    "306 - Portopar DTVM",
    "307 - Terra Investimentos DTVM",
    "309 - Cambionet CC",
    "310 - VORTX DTVM",
    "311 - Dourada Corretora",
    "312 - Hscm SCMEPP",
    "313 - Amazônia CC",
    "315 - PI DTVM",
    "318 - Banco BMG",
    "319 - OM DTVM",
    "320 - China Construction Bank",
    "321 - Crefaz SCMEPP",
    "322 - CCR de Abelardo Luz",
    "323 - Mercado Pago",
    "324 - Cartos SCD",
    "325 - Órama DTVM",
    "326 - Parati CFI",
    "329 - QI SCD",
    "330 - Banco Bari",
    "331 - Fram Capital DTVM",
    "332 - Acesso Soluções de Pagamento",
    "335 - Banco Digio",
    "336 - C6 Bank",
    "340 - Super Pagamentos",
    "341 - Itaú Unibanco",
    "342 - Creditas SCD",
    "343 - FFA SCMEPP",
    "348 - Banco XP",
    "349 - AL5",
    "350 - Cooperativa de Crédito Rural de Ouro",
    "352 - Toro CTVM",
    "354 - Necton Investimentos",
    "355 - Ótimo SCD",
    "358 - Midway",
    "359 - Zema CFI",
    "360 - Trinus Capital DTVM",
    "362 - Cielo",
    "363 - Socopa SC Paulista",
    "364 - EFÍ - Gerencianet",
    "365 - Solidus CCVM",
    "366 - Banco Société Générale",
    "367 - Vitreo DTVM",
    "368 - Banco CSF",
    "370 - Banco Mizuho",
    "371 - Warren CVMC",
    "373 - UP.P SEP",
    "374 - Realize CFI",
    "376 - Banco J.P. Morgan",
    "377 - BMS SCD",
    "378 - BBC Leasing",
    "379 - Cecm Cooperforte",
    "380 - PicPay",
    "381 - Banco Mercedes-Benz",
    "382 - Fiducia SCMEPP",
    "383 - Juno",
    "384 - Global SCM",
    "386 - Nu Financeira",
    "387 - Banco Toyota",
    "389 - Banco Mercantil",
    "390 - Banco GM",
    "391 - CCR de Ibiam",
    "393 - Banco Volkswagen",
    "394 - Banco Bradesco Financiamentos",
    "395 - F.D'Gold DTVM",
    "396 - HUB Pagamentos",
    "397 - Listo SCD",
    "398 - Ideal CTVM",
    "399 - Kirton Bank",
    "400 - Cooperativa de Crédito, Poupança e Serviços",
    "401 - Iugu IP",
    "402 - Cobuccio SCD",
    "403 - Cora SCD",
    "404 - Sumup SCD",
    "406 - Accredito SCD",
    "407 - Índigo Investimentos DTVM",
    "408 - Bônuscred SCD",
    "410 - Planner Sociedade de Crédito",
    "411 - Via Certa Financiadora",
    "412 - Banco Capital",
    "413 - Banco BV",
    "414 - Work SCD",
    "416 - Lamara SCD",
    "418 - Zipdin SCD",
    "419 - Banco Pan",
    "421 - LAR Cooperativa de Crédito",
    "422 - Banco Safra",
    "423 - Coluna SCD",
    "425 - Toro SCD",
    "427 - Cred-Sis SCD",
    "428 - Cred-Sis Credi",
    "429 - Crediare CFI",
    "430 - CCR Seara",
    "433 - BR-Capital DTVM",
    "435 - Delcred SCD",
    "438 - Trustee DTVM",
    "439 - ID CTVM",
    "440 - Credihome SCD",
    "442 - Fitbank Pagamentos",
    "443 - Credibrf Cooperativa",
    "444 - Trinus SCD",
    "445 - Plantae CFI",
    "447 - Mirae Asset CCTVM",
    "448 - Hemera DTVM",
    "449 - DM",
    "450 - Fitbank IP",
    "451 - J17 SCD",
    "452 - Credifit SCD",
    "453 - Banco Mare",
    "454 - Mérito DTVM",
    "456 - Banco MUFG",
    "457 - UY3 SCD",
    "458 - Hedge Investments DTVM",
    "459 - CCM Serv. Públicos SP",
    "460 - Asaas IP",
    "461 - Asaas Gestão Financeira",
    "462 - Stark SCD",
    "463 - Azumi DTVM",
    "464 - Banco Sumitomo Mitsui",
    "465 - Capital Consig SCD",
    "467 - Master SCD",
    "468 - Portoseg",
    "469 - Picpay Bank",
    "470 - CDC SCD",
    "471 - Cecm FC Siderúrgicos",
    "473 - Banco Caixa Geral",
    "475 - Banco Yamaha Motor",
    "477 - Citibank",
    "478 - Gazincred SCD",
    "479 - Banco ItauBank",
    "481 - SuperDigital IP",
    "482 - SBCASH SCD",
    "484 - MAF DTVM",
    "487 - Deutsche Bank",
    "488 - JPMorgan Chase Bank",
    "492 - ING Bank",
    "495 - Banco de La Provincia",
    "505 - Banco Credit Suisse",
    "545 - Senso CCVM",
    "600 - Banco Luso Brasileiro",
    "604 - Banco Industrial",
    "610 - Banco VR",
    "611 - Banco Paulista",
    "612 - Banco Guanabara",
    "613 - Omni Banco",
    "623 - Banco Pan",
    "626 - Banco C6 Consignado",
    "630 - Banco Intercap",
    "633 - Banco Rendimento",
    "634 - Banco Triângulo",
    "637 - Banco Sofisa",
    "643 - Banco Pine",
    "652 - Itaú Unibanco Holding",
    "653 - Banco Indusval",
    "654 - Banco Digimais",
    "655 - Banco Votorantim",
    "707 - Banco Daycoval",
    "712 - Banco Ourinvest",
    "739 - Banco Cetelem",
    "741 - Banco Ribeirão Preto",
    "743 - Banco Semear",
    "745 - Banco Citibank",
    "746 - Banco Modal",
    "747 - Banco Rabobank",
    "748 - Sicredi",
    "751 - Scotiabank Brasil",
    "752 - Banco BNP Paribas",
    "753 - Novo Banco Continental",
    "754 - Banco Sistema",
    "755 - Bank of America",
    "756 - Sicoob",
    "757 - Banco Keb Hana",
  ];
  const [adminBankAgency, setAdminBankAgency] = useState('');
  const [adminBankAccount, setAdminBankAccount] = useState('');
  const [adminBankAccountType, setAdminBankAccountType] = useState('corrente');
  const [adminPixKeyType, setAdminPixKeyType] = useState('');
  const [adminPixKey, setAdminPixKey] = useState('');
  const [adminAccountHolder, setAdminAccountHolder] = useState('');
  const [adminAccountHolderCpfCnpj, setAdminAccountHolderCpfCnpj] = useState('');
  const [isLoadingCep, setIsLoadingCep] = useState(false);
  const [adminAvatar, setAdminAvatar] = useState<string | null>(null);
  const [clinicLogo, setClinicLogo] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const { moduleWaitlist, moduleAiTranscription, moduleTelemedicine, moduleAutoConfirmation, moduleOnlinePayments, modulePublicBooking, monthlyCredits } = useClinicModules();

  // Fetch waitlist notifications
  const { data: allNotifications = [] } = useQuery<WaitlistNotification[]>({
    queryKey: ['/api/waitlist/notifications'],
    queryFn: async () => {
      const response = await fetch('/api/waitlist/notifications');
      if (!response.ok) throw new Error('Failed to fetch notifications');
      return response.json();
    },
    refetchInterval: 30000,
    enabled: moduleWaitlist,
  });

  // Show only one notification per patient (waitingListId), the earliest available slot
  const notifications = useMemo(() => {
    const seen = new Set<string>();
    return allNotifications.filter(n => {
      if (seen.has(n.waitingListId)) return false;
      seen.add(n.waitingListId);
      return true;
    });
  }, [allNotifications]);

  // Count unique patients for badge
  const notificationCount = notifications.length;

  const confirmMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/waitlist/notifications/${id}/confirm`, {
        method: 'POST',
      });
      if (!response.ok) throw new Error('Failed to confirm');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/waitlist/notifications'] });
    }
  });

  const formatWhatsAppLink = (phone: string) => {
    const cleaned = phone.replace(/\D/g, '');
    const formatted = cleaned.startsWith('55') ? cleaned : `55${cleaned}`;
    return `https://wa.me/${formatted}`;
  };

  // Fetch global clinic settings (clinic name)
  const { data: clinicSettings } = useQuery({
    queryKey: ['/api/clinic-settings'],
    queryFn: async () => {
      const res = await fetch('/api/clinic-settings');
      if (!res.ok) return { clinicName: null };
      return res.json();
    },
    staleTime: 60000,
  });
  const globalClinicName = clinicSettings?.clinicName;
  const clinicPlanTier = clinicSettings?.planTier || 'basic';
  const planLabels: Record<string, string> = {
    basic: 'Básico',
    premium: 'Premium',
    enterprise: 'Enterprise',
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.error('Preencha todos os campos');
      return;
    }
    if (newPassword.length < 6) {
      toast.error('A nova senha deve ter pelo menos 6 caracteres');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('As senhas não coincidem');
      return;
    }

    setIsChangingPassword(true);
    try {
      const response = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Erro ao alterar senha');
      }

      toast.success('Senha alterada com sucesso!');
      setSettingsModalOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error: any) {
      toast.error(error.message || 'Erro ao alterar senha');
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleSaveAdminProfile = async () => {
    if (!adminName || adminName.trim().length < 2) {
      toast.error('Nome deve ter pelo menos 2 caracteres');
      return;
    }
    if (!adminUsername || adminUsername.trim().length < 3) {
      toast.error('Usuário deve ter pelo menos 3 caracteres');
      return;
    }

    setIsSavingProfile(true);
    try {
      const response = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          name: adminName.trim(),
          username: adminUsername.trim(),
          clinicName: adminClinicName.trim(),
          cep: adminCep.trim(),
          address: adminAddress.trim(),
          addressNumber: adminAddressNumber.trim(),
          city: adminCity.trim(),
          state: adminState.trim(),
          phone: adminPhone.trim(),
          cnpj: adminCnpj.trim(),
          inscricaoMunicipal: adminInscricaoMunicipal.trim(),
          codigoMunicipio: adminCodigoMunicipio.trim(),
          nfseAmbiente: adminNfseAmbiente,
          nfseAliquotaIss: adminNfseAliquotaIss.trim(),
          nfseItemListaServico: adminNfseItemListaServico.trim(),
          nfseCodigoTributarioMunicipio: adminNfseCodigoTributarioMunicipio.trim(),
          bankName: adminBankName.trim(),
          bankAgency: adminBankAgency.trim(),
          bankAccount: adminBankAccount.trim(),
          bankAccountType: adminBankAccountType,
          pixKeyType: adminPixKeyType,
          pixKey: adminPixKey.trim(),
          accountHolder: adminAccountHolder.trim(),
          accountHolderCpfCnpj: adminAccountHolderCpfCnpj.trim()
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Erro ao atualizar perfil');
      }

      toast.success('Perfil atualizado com sucesso!');
      setAdminProfileModalOpen(false);
      await refreshUser();
      queryClient.invalidateQueries({ queryKey: ['/api/clinic-settings'] });
    } catch (error: any) {
      toast.error(error.message || 'Erro ao atualizar perfil');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Por favor, selecione uma imagem');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('A imagem deve ter no máximo 5MB');
      return;
    }

    setIsUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append('avatar', file);

      const response = await fetch('/api/user/avatar', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Erro ao fazer upload do avatar');
      }

      setAdminAvatar(data.avatar);
      await refreshUser();
      toast.success('Foto de perfil atualizada!');
    } catch (error: any) {
      toast.error(error.message || 'Erro ao fazer upload');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleClinicLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Por favor, selecione uma imagem');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('A imagem deve ter no máximo 5MB');
      return;
    }

    setIsUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append('logo', file);

      const response = await fetch('/api/clinic/logo', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Erro ao fazer upload do logo');
      }

      setClinicLogo(data.logo);
      queryClient.invalidateQueries({ queryKey: ['/api/clinic-settings'] });
      toast.success('Logo da clínica atualizado!');
    } catch (error: any) {
      toast.error(error.message || 'Erro ao fazer upload');
    } finally {
      setIsUploadingLogo(false);
    }
  };

  const handleUploadCertificate = async () => {
    if (!certFile) {
      toast.error('Selecione o arquivo do certificado (.pfx)');
      return;
    }
    if (!certPassword) {
      toast.error('Informe a senha do certificado');
      return;
    }
    setIsUploadingCert(true);
    try {
      const formData = new FormData();
      formData.append('certificate', certFile);
      formData.append('password', certPassword);
      const response = await fetch('/api/clinic/nfse-certificate', {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Erro ao enviar certificado');
      }
      setCertFile(null);
      setCertPassword('');
      queryClient.invalidateQueries({ queryKey: ['/api/clinic-settings'] });
      toast.success('Certificado digital enviado com sucesso!');
    } catch (error: any) {
      toast.error(error.message || 'Erro ao enviar certificado');
    } finally {
      setIsUploadingCert(false);
    }
  };

  const handleOpenProfileModal = () => {
    if (['admin', 'master'].includes(user?.role || '')) {
      setAdminName(user?.name || '');
      setAdminUsername(user?.username || '');
      setAdminClinicName(user?.clinicName || '');
      setAdminCep(clinicSettings?.cep || '');
      setAdminAddress(clinicSettings?.address || '');
      setAdminAddressNumber(clinicSettings?.addressNumber || '');
      setAdminCity(clinicSettings?.city || '');
      setAdminState(clinicSettings?.state || '');
      setAdminPhone(clinicSettings?.phone || '');
      setAdminCnpj(clinicSettings?.cnpj || '');
      setAdminInscricaoMunicipal(clinicSettings?.inscricaoMunicipal || '');
      setAdminCodigoMunicipio(clinicSettings?.codigoMunicipio || '');
      setAdminNfseAmbiente(clinicSettings?.nfseAmbiente || 'homologacao');
      setAdminNfseAliquotaIss(clinicSettings?.nfseAliquotaIss || '5.00');
      setAdminNfseItemListaServico(clinicSettings?.nfseItemListaServico || '0801');
      setAdminNfseCodigoTributarioMunicipio(clinicSettings?.nfseCodigoTributarioMunicipio || '');
      setAdminBankName(clinicSettings?.bankName || '');
      setAdminBankAgency(clinicSettings?.bankAgency || '');
      setAdminBankAccount(clinicSettings?.bankAccount || '');
      setAdminBankAccountType(clinicSettings?.bankAccountType || 'corrente');
      setAdminPixKeyType(clinicSettings?.pixKeyType || '');
      setAdminPixKey(clinicSettings?.pixKey || '');
      setAdminAccountHolder(clinicSettings?.accountHolder || '');
      setAdminAccountHolderCpfCnpj(clinicSettings?.accountHolderCpfCnpj || '');
      setAdminAvatar(user?.avatar || null);
      setClinicLogo(clinicSettings?.logo || null);
      setAdminProfileModalOpen(true);
    } else {
      setProfileModalOpen(true);
    }
  };

  // Função para buscar endereço pelo CEP usando ViaCEP
  const fetchAddressFromCep = async (cep: string) => {
    const cleanCep = cep.replace(/\D/g, '');
    if (cleanCep.length !== 8) return;

    setIsLoadingCep(true);
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
      const data = await response.json();
      
      if (data.erro) {
        toast.error('CEP não encontrado');
        return;
      }

      // Formatar endereço (rua e bairro)
      const addressParts = [
        data.logradouro,
        data.bairro,
      ].filter(Boolean);
      
      setAdminAddress(addressParts.join(', '));
      setAdminCity(data.localidade || '');
      setAdminState(data.uf || '');
    } catch (error) {
      console.error('Erro ao buscar CEP:', error);
      toast.error('Erro ao buscar endereço pelo CEP');
    } finally {
      setIsLoadingCep(false);
    }
  };

  // Formatar CEP com máscara
  const handleCepChange = (value: string) => {
    let formatted = value.replace(/\D/g, '');
    if (formatted.length > 8) formatted = formatted.slice(0, 8);
    if (formatted.length > 5) {
      formatted = formatted.slice(0, 5) + '-' + formatted.slice(5);
    }
    setAdminCep(formatted);

    // Auto-buscar quando completar 8 dígitos
    if (formatted.replace(/\D/g, '').length === 8) {
      fetchAddressFromCep(formatted);
    }
  };

  // Formatar Telefone com máscara (00) 00000-0000
  const handlePhoneChange = (value: string) => {
    let formatted = value.replace(/\D/g, '');
    if (formatted.length > 11) formatted = formatted.slice(0, 11);
    if (formatted.length > 6) {
      formatted = `(${formatted.slice(0, 2)}) ${formatted.slice(2, 7)}-${formatted.slice(7)}`;
    } else if (formatted.length > 2) {
      formatted = `(${formatted.slice(0, 2)}) ${formatted.slice(2)}`;
    } else if (formatted.length > 0) {
      formatted = `(${formatted}`;
    }
    setAdminPhone(formatted);
  };

  // Formatar CNPJ com máscara 00.000.000/0000-00
  const handleCnpjChange = (value: string) => {
    let formatted = value.replace(/\D/g, '');
    if (formatted.length > 14) formatted = formatted.slice(0, 14);
    if (formatted.length > 12) {
      formatted = `${formatted.slice(0, 2)}.${formatted.slice(2, 5)}.${formatted.slice(5, 8)}/${formatted.slice(8, 12)}-${formatted.slice(12)}`;
    } else if (formatted.length > 8) {
      formatted = `${formatted.slice(0, 2)}.${formatted.slice(2, 5)}.${formatted.slice(5, 8)}/${formatted.slice(8)}`;
    } else if (formatted.length > 5) {
      formatted = `${formatted.slice(0, 2)}.${formatted.slice(2, 5)}.${formatted.slice(5)}`;
    } else if (formatted.length > 2) {
      formatted = `${formatted.slice(0, 2)}.${formatted.slice(2)}`;
    }
    setAdminCnpj(formatted);
  };

  // Fetch team members to get avatar for doctor, recepcao, and gerente roles
  const teamMemberRoles = ['doctor', 'recepcao', 'gerente'];
  const { data: teamMembers = [] } = useQuery<TeamMember[]>({
    queryKey: ['team'],
    queryFn: async () => {
      const response = await fetch('/api/team');
      if (!response.ok) return [];
      return response.json();
    },
    enabled: teamMemberRoles.includes(user?.role || '') && !!user?.teamMemberId,
  });

  // Get user's avatar and full data (from teamMember if doctor/recepcao/gerente)
  const teamMember = useMemo(() => {
    if (teamMemberRoles.includes(user?.role || '') && user?.teamMemberId && teamMembers.length > 0) {
      return teamMembers.find(m => m.id === user.teamMemberId) || null;
    }
    return null;
  }, [user, teamMembers]);

  const userAvatar = useMemo(() => {
    if (['admin', 'master'].includes(user?.role || '')) {
      return user?.avatar || '';
    }
    return teamMember?.avatar || '';
  }, [user, teamMember]);

  const WEEKDAY_LABELS: Record<string, string> = {
    'mon': 'Segunda',
    'tue': 'Terça',
    'wed': 'Quarta',
    'thu': 'Quinta',
    'fri': 'Sexta',
    'sat': 'Sábado',
    'sun': 'Domingo',
  };

  return (
      <div className={cn("min-h-screen relative overflow-x-hidden flex flex-col", transparentHeader ? "bg-transparent" : "bg-background")}>
          {/* Background Ambient Layer - only show if not transparent */}
          {!transparentHeader && (
            <div className="fixed inset-0 pointer-events-none z-0">
               <div className="absolute top-0 left-0 w-full h-96 bg-gradient-to-b from-primary/5 to-transparent" />
               <div className="absolute -top-[20%] -right-[10%] w-[50vw] h-[50vw] rounded-full bg-primary/5 blur-[120px]" />
               <div className="absolute top-[40%] -left-[10%] w-[40vw] h-[40vw] rounded-full bg-secondary/5 blur-[100px]" />
            </div>
          )}
          {/* Glass Header */}
          <header className="fixed top-0 left-0 right-0 z-50 h-20 px-4 md:px-[3%] flex items-center justify-between border-b border-white/30 bg-[#004c48]">
            {/* Logo Area */}
            <div className="flex items-center gap-3 md:gap-4">
                {location !== "/dashboard" && (
                    <>
                        <button 
                            onClick={() => setLocation("/dashboard")}
                            className="md:hidden flex items-center justify-center w-8 h-8 text-white/80 active:text-white"
                        >
                            <ArrowLeft className="h-5 w-5" />
                        </button>
                        <Button 
                            variant="ghost" 
                            size="icon" 
                            onClick={() => setLocation("/dashboard")}
                            className="hidden md:flex rounded-full mr-2 hover:bg-white/20 text-white border-0"
                        >
                            <ArrowLeft className="h-5 w-5" />
                        </Button>
                    </>
                )}
                <img src={logoVissmed} alt="Vissmed Pocket" className="h-12 w-auto brightness-0 invert" />
            </div>

            {/* Right Actions */}
            <div className="flex items-center gap-4">
                {/* Notification Bell with Popover */}
                <Popover open={notificationsOpen} onOpenChange={setNotificationsOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="ghost" className="rounded-full relative hover:bg-white/20 text-white h-10 w-10 p-0 [&_svg]:!h-6 [&_svg]:!w-6">
                        <Bell />
                        {notifications.length > 0 && (
                          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center animate-pulse px-1">
                            {notifications.length}
                          </span>
                        )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-80 p-0 rounded-2xl shadow-2xl overflow-hidden" align="end">
                    <div className="p-4 bg-gradient-to-r from-[#4a9f91] to-[#5cc4b3] text-white">
                      <h3 className="font-bold flex items-center gap-2">
                        <Clock className="h-5 w-5" />
                        Oportunidades de Encaixe
                      </h3>
                    </div>
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-slate-500">
                        <Bell className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                        <p className="text-sm">Nenhuma notificação</p>
                      </div>
                    ) : (
                      <div className="max-h-80 overflow-y-auto">
                        {notifications.map((notification) => (
                          <div 
                            key={notification.id} 
                            className="p-4 border-b border-slate-100 hover:bg-slate-50 transition-colors"
                          >
                            <div className="flex items-start gap-3">
                              <div className="p-2 rounded-lg bg-cyan-100 text-[#4a9f91]">
                                <Stethoscope className="h-4 w-4" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-semibold text-slate-800 text-sm truncate">
                                  {notification.patientName}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {notification.doctorName} {notification.specialty && `• ${notification.specialty}`}
                                </p>
                                <p className="text-xs text-[#4a9f91] font-medium mt-1">
                                  {format(new Date(notification.availableDate + 'T12:00:00'), "dd/MM", { locale: ptBR })} às {notification.availableTime}
                                </p>
                                <div className="mt-1">
                                  <a 
                                    href={formatWhatsAppLink(notification.contactPhone)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-xs text-green-600 hover:text-green-700"
                                  >
                                    <Phone className="h-3 w-3" />
                                    {notification.contactPhone}
                                  </a>
                                  <div className="mt-1">
                                    <span className={`inline-flex items-center gap-1 text-[10px] font-medium ${
                                      notification.status === 'contacted' 
                                        ? 'text-green-600' 
                                        : 'text-amber-600'
                                    }`}>
                                      {notification.status === 'contacted' 
                                        ? `WhatsApp enviado em ${format(new Date(notification.resolvedAt || notification.createdAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}` 
                                        : 'Aguardando envio'}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            </div>
                            <div className="flex gap-2 mt-3">
                              <Button
                                size="sm"
                                className="flex-1 h-8 text-xs bg-[#4a9f91] hover:bg-[#5cc4b3] text-white rounded-full"
                                onClick={() => {
                                  setNotificationsOpen(false);
                                  setLocation(`/dashboard/agenda?waitlistId=${notification.waitingListId}`);
                                }}
                              >
                                <Calendar className="h-3 w-3 mr-1" />
                                Ver Disponibilidade
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </PopoverContent>
                </Popover>

                <span className="hidden md:block font-medium text-white text-[12px]">
                    {globalClinicName || "Vissmed"}
                  </span>

                {/* Desktop User Menu - Modal */}
                {!isMobile && (
                    <Dialog>
                        <DialogTrigger asChild>
                            <Button variant="ghost" className="relative h-11 w-11 rounded-full p-0 overflow-hidden ring-2 ring-white/50 hover:ring-white transition-all">
                                <Avatar className="h-full w-full">
                                    <AvatarImage src={userAvatar} className="object-cover" />
                                    <AvatarFallback className="bg-gradient-to-br from-teal-400 to-teal-600 text-white font-bold">
                                        {user?.name?.charAt(0) || "A"}
                                    </AvatarFallback>
                                </Avatar>
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="w-[400px] p-0 gap-0 overflow-hidden bg-white border-0 shadow-2xl rounded-3xl">
                             <div className="flex flex-col h-full text-foreground">
                                 {/* Modal Header Profile Section */}
                                 <div className="p-8 pb-8 bg-slate-50 border-b border-border relative flex flex-col items-center justify-center">
                                    <div className="relative z-10 flex flex-col items-center text-center">
                                        <Avatar className="h-24 w-24 mb-4 shadow-md ring-4 ring-white">
                                            <AvatarImage src={userAvatar} className="object-cover" />
                                            <AvatarFallback className="bg-slate-200 text-slate-700 text-3xl font-bold">
                                                {user?.name?.charAt(0) || "A"}
                                            </AvatarFallback>
                                        </Avatar>
                                        <h2 className="text-xl font-bold text-slate-900 mb-1">{user?.name}</h2>
                                        <p className="text-slate-500 font-medium text-xs tracking-wide uppercase">
                                            {user?.role === 'admin' ? 'Administrador' : user?.role === 'master' ? 'Master' : user?.role === 'doctor' ? 'Médico' : user?.role === 'recepcao' ? 'Recepção' : user?.role === 'gerente' ? 'Gerente' : 'Usuário'}
                                        </p>
                                    </div>
                                 </div>

                                 {/* Menu Items */}
                                 <div className="flex-1 px-6 py-6 flex flex-col gap-2">
                                    <Button 
                                        variant="ghost" 
                                        className="w-full justify-start h-12 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-full transition-colors"
                                        onClick={handleOpenProfileModal}
                                    >
                                        <UserIcon className="h-4 w-4 mr-3 text-slate-400" />
                                        Perfil
                                    </Button>
                                    <div className="h-px bg-slate-200 mx-4" />
                                    <Button 
                                        variant="ghost" 
                                        className="w-full justify-start h-12 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-full transition-colors"
                                        onClick={() => setSettingsModalOpen(true)}
                                    >
                                        <Settings className="h-4 w-4 mr-3 text-slate-400" />
                                        Configurações
                                    </Button>
                                 </div>

                                 {/* Logout Footer */}
                                 <div className="p-6 border-t border-border bg-slate-50/50">
                                    <Button 
                                        variant="outline" 
                                        className="w-full h-11 text-sm font-semibold border-slate-200 text-red-600 hover:bg-red-50 hover:text-red-700 hover:border-red-200 rounded-full"
                                        onClick={logout}
                                    >
                                        <LogOut className="mr-2 h-4 w-4" />
                                        Sair do Sistema
                                    </Button>
                                 </div>
                             </div>
                        </DialogContent>
                    </Dialog>
                )}

                {/* Profile Details Modal */}
                <Dialog open={profileModalOpen} onOpenChange={setProfileModalOpen}>
                    <DialogContent className="sm:max-w-[500px] rounded-3xl p-0 [&>button]:hidden overflow-hidden gap-0 border-0">
                        <div className="flex flex-col">
                            {/* Header with photo */}
                            <div className="relative bg-gradient-to-br from-[#4a9f91] to-[#5cc4b3] p-6 pb-16">
                            </div>
                            
                            {/* Avatar overlapping header */}
                            <div className="relative -mt-12 flex justify-center">
                                <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-white shadow-lg bg-white">
                                    {teamMember?.avatar ? (
                                        <img src={teamMember.avatar} alt={teamMember.name} className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full bg-slate-200 flex items-center justify-center text-slate-600 text-2xl font-bold">
                                            {teamMember?.name?.split(' ').slice(0, 2).map(n => n[0]).join('') || user?.name?.charAt(0)}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Profile Info */}
                            <div className="p-6 pt-4 text-center">
                                <h2 className="text-xl font-bold text-slate-900 mb-1">{teamMember?.name || user?.name}</h2>
                                <p className="text-[#4a9f91] font-medium text-sm mb-4">
                                    {teamMember?.specialties?.length 
                                      ? teamMember.specialties.join(', ') 
                                      : teamMember?.role === 'recepcao' 
                                        ? 'Recepção' 
                                        : teamMember?.role === 'gerente' 
                                          ? 'Gerente' 
                                          : 'Médico'}
                                </p>

                                {/* Contact Info */}
                                <div className="space-y-3 text-left bg-slate-50 rounded-xl p-4 mb-4">
                                    {teamMember?.email && (
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-full bg-[#4a9f91]/10 flex items-center justify-center">
                                                <Mail className="h-4 w-4 text-[#4a9f91]" />
                                            </div>
                                            <div>
                                                <p className="text-xs text-slate-500">E-mail</p>
                                                <p className="text-sm text-slate-900">{teamMember.email}</p>
                                            </div>
                                        </div>
                                    )}
                                    {teamMember?.phone && (
                                        <div className="flex items-center gap-3">
                                            <div className="w-8 h-8 rounded-full bg-[#4a9f91]/10 flex items-center justify-center">
                                                <Phone className="h-4 w-4 text-[#4a9f91]" />
                                            </div>
                                            <div>
                                                <p className="text-xs text-slate-500">Telefone</p>
                                                <p className="text-sm text-slate-900">{teamMember.phone}</p>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Work Schedule */}
                                {teamMember?.workDays && teamMember.workDays.length > 0 && (
                                    <div className="text-left bg-slate-50 rounded-xl p-4 mb-4">
                                        <div className="flex items-center gap-2 mb-3">
                                            <Calendar className="h-4 w-4 text-[#4a9f91]" />
                                            <span className="text-sm font-medium text-slate-700">Dias de Atendimento</span>
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {teamMember.workDays.map(day => (
                                                <span key={day} className="px-3 py-1 bg-[#4a9f91]/10 text-[#4a9f91] rounded-full text-xs font-medium">
                                                    {WEEKDAY_LABELS[day] || day}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* Work Hours */}
                                {teamMember?.workHoursStart && teamMember?.workHoursEnd && (
                                    <div className="text-left bg-slate-50 rounded-xl p-4">
                                        <div className="flex items-center gap-2 mb-2">
                                            <Clock className="h-4 w-4 text-[#4a9f91]" />
                                            <span className="text-sm font-medium text-slate-700">Horário de Trabalho</span>
                                        </div>
                                        <p className="text-sm text-slate-600 ml-6">
                                            {teamMember.workHoursStart} às {teamMember.workHoursEnd}
                                        </p>
                                    </div>
                                )}
                            </div>

                            {/* Footer */}
                            <div className="p-6 pt-0">
                                <Button
                                    variant="outline"
                                    className="w-full rounded-full"
                                    onClick={() => setProfileModalOpen(false)}
                                >
                                    Fechar
                                </Button>
                            </div>
                        </div>
                    </DialogContent>
                </Dialog>

                {/* Admin Profile Edit Modal */}
                <Dialog open={adminProfileModalOpen} onOpenChange={(open) => {
                    setAdminProfileModalOpen(open);
                    if (!open) {
                        setAdminName(user?.name || '');
                        setAdminUsername(user?.username || '');
                        setAdminClinicName(user?.clinicName || '');
                    }
                }}>
                    <DialogContent className="sm:max-w-[500px] rounded-3xl p-0 [&>button]:hidden max-h-[90vh] overflow-hidden gap-0 border-0">
                        <div className="flex flex-col h-full max-h-[90vh]">
                            <div className="shrink-0 relative bg-gradient-to-br from-[#4a9f91] to-[#5cc4b3] p-6">
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
                                        <UserIcon className="h-6 w-6 text-white" />
                                    </div>
                                    <div>
                                        <h2 className="text-xl font-bold text-white">Editar Perfil</h2>
                                    </div>
                                </div>
                            </div>

                            <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5">
                                <div className="flex flex-col items-center gap-3">
                                    <div className="relative">
                                        <Avatar className="h-24 w-24 ring-4 ring-slate-100">
                                            <AvatarImage src={adminAvatar || userAvatar} className="object-cover" />
                                            <AvatarFallback className="bg-slate-200 text-slate-600 text-2xl font-bold">
                                                {adminName?.charAt(0)?.toUpperCase() || user?.name?.charAt(0) || 'A'}
                                            </AvatarFallback>
                                        </Avatar>
                                        <label htmlFor="avatar-upload" className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] flex items-center justify-center cursor-pointer shadow-lg transition-colors">
                                            <Upload className="h-4 w-4 text-white" />
                                            <input
                                                id="avatar-upload"
                                                type="file"
                                                accept="image/*"
                                                className="hidden"
                                                onChange={handleAvatarUpload}
                                                disabled={isUploadingAvatar}
                                            />
                                        </label>
                                    </div>
                                    <p className="text-xs text-slate-500">
                                        {isUploadingAvatar ? 'Enviando...' : 'Clique no ícone para alterar a foto'}
                                    </p>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="adminName" className="text-sm font-medium text-slate-700">
                                        Nome Completo
                                    </Label>
                                    <Input
                                        id="adminName"
                                        type="text"
                                        value={adminName}
                                        onChange={(e) => setAdminName(e.target.value)}
                                        placeholder="Digite seu nome"
                                        className="rounded-full"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="clinicName" className="text-sm font-medium text-slate-700 flex items-center gap-2">
                                        <Building2 className="h-4 w-4 text-slate-400" />
                                        Nome da Clínica
                                    </Label>
                                    <Input
                                        id="clinicName"
                                        type="text"
                                        value={adminClinicName}
                                        onChange={(e) => setAdminClinicName(e.target.value)}
                                        placeholder="Digite o nome da clínica"
                                        className="rounded-full"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label className="text-sm font-medium text-slate-700 flex items-center gap-2">
                                        <Building2 className="h-4 w-4 text-slate-400" />
                                        Logo da Clínica
                                    </Label>
                                    <div className="flex items-center gap-4">
                                        <div className="relative">
                                            <Avatar className="h-16 w-16 ring-2 ring-slate-100">
                                                <AvatarImage src={clinicLogo || undefined} className="object-cover" />
                                                <AvatarFallback className="bg-slate-200 text-slate-600 text-lg font-bold">
                                                    {adminClinicName?.charAt(0)?.toUpperCase() || 'C'}
                                                </AvatarFallback>
                                            </Avatar>
                                            <label htmlFor="logo-upload" className="absolute bottom-0 right-0 w-6 h-6 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] flex items-center justify-center cursor-pointer shadow-lg transition-colors">
                                                <Upload className="h-3 w-3 text-white" />
                                                <input
                                                    id="logo-upload"
                                                    type="file"
                                                    accept="image/*"
                                                    className="hidden"
                                                    onChange={handleClinicLogoUpload}
                                                    disabled={isUploadingLogo}
                                                />
                                            </label>
                                        </div>
                                        <p className="text-xs text-slate-500">
                                            {isUploadingLogo ? 'Enviando...' : 'Clique no ícone para alterar o logo'}
                                        </p>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="clinicCep" className="text-sm font-medium text-slate-700 flex items-center gap-2">
                                        <MapPin className="h-4 w-4 text-slate-400" />
                                        CEP
                                    </Label>
                                    <div className="relative">
                                        <Input
                                            id="clinicCep"
                                            type="text"
                                            value={adminCep}
                                            onChange={(e) => handleCepChange(e.target.value)}
                                            placeholder="00000-000"
                                            className="rounded-full"
                                            maxLength={9}
                                        />
                                        {isLoadingCep && (
                                            <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                                <Loader2 className="h-4 w-4 text-[#4a9f91] animate-spin" />
                                            </div>
                                        )}
                                    </div>
                                    <p className="text-xs text-slate-500">Digite o CEP para preencher o endereço automaticamente</p>
                                </div>

                                <div className="grid grid-cols-3 gap-3">
                                    <div className="col-span-2 space-y-2">
                                        <Label htmlFor="clinicAddress" className="text-sm font-medium text-slate-700">
                                            Endereço da Clínica
                                        </Label>
                                        <Input
                                            id="clinicAddress"
                                            type="text"
                                            value={adminAddress}
                                            onChange={(e) => setAdminAddress(e.target.value)}
                                            placeholder="Rua, Bairro, Cidade - UF"
                                            className="rounded-full"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="clinicAddressNumber" className="text-sm font-medium text-slate-700">
                                            Número
                                        </Label>
                                        <Input
                                            id="clinicAddressNumber"
                                            type="text"
                                            value={adminAddressNumber}
                                            onChange={(e) => setAdminAddressNumber(e.target.value)}
                                            placeholder="Nº"
                                            className="rounded-full"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-2">
                                        <Label htmlFor="clinicCity" className="text-sm font-medium text-slate-700">
                                            Cidade
                                        </Label>
                                        <Input
                                            id="clinicCity"
                                            type="text"
                                            value={adminCity}
                                            onChange={(e) => setAdminCity(e.target.value)}
                                            placeholder="Cidade"
                                            className="rounded-full"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="clinicState" className="text-sm font-medium text-slate-700">
                                            Estado
                                        </Label>
                                        <Input
                                            id="clinicState"
                                            type="text"
                                            value={adminState}
                                            onChange={(e) => setAdminState(e.target.value)}
                                            placeholder="UF"
                                            maxLength={2}
                                            className="rounded-full"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="clinicPhone" className="text-sm font-medium text-slate-700 flex items-center gap-2">
                                        <Phone className="h-4 w-4 text-slate-400" />
                                        Telefone
                                    </Label>
                                    <Input
                                        id="clinicPhone"
                                        type="text"
                                        value={adminPhone}
                                        onChange={(e) => handlePhoneChange(e.target.value)}
                                        placeholder="(00) 00000-0000"
                                        className="rounded-full"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="clinicCnpj" className="text-sm font-medium text-slate-700">
                                        CNPJ
                                    </Label>
                                    <Input
                                        id="clinicCnpj"
                                        type="text"
                                        value={adminCnpj}
                                        onChange={(e) => handleCnpjChange(e.target.value)}
                                        placeholder="00.000.000/0000-00"
                                        className="rounded-full"
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-2">
                                        <Label className="text-sm font-medium text-slate-700">
                                            Inscrição Municipal
                                        </Label>
                                        <Input
                                            value={adminInscricaoMunicipal}
                                            onChange={(e) => setAdminInscricaoMunicipal(e.target.value)}
                                            placeholder="Nº inscrição municipal"
                                            className="rounded-full"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-sm font-medium text-slate-700">
                                            Cód. Município (IBGE)
                                        </Label>
                                        <Input
                                            value={adminCodigoMunicipio}
                                            onChange={(e) => setAdminCodigoMunicipio(e.target.value.replace(/\D/g, '').slice(0, 7))}
                                            placeholder="Ex: 4314902"
                                            className="rounded-full"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-2">
                                        <Label className="text-sm font-medium text-slate-700">
                                            Ambiente NFS-e
                                        </Label>
                                        <Select value={adminNfseAmbiente} onValueChange={setAdminNfseAmbiente}>
                                            <SelectTrigger className="rounded-full" data-testid="select-admin-nfse-ambiente"><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="homologacao">Homologação (teste)</SelectItem>
                                                <SelectItem value="producao">Produção</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-sm font-medium text-slate-700">
                                            Alíquota ISS (%)
                                        </Label>
                                        <Input
                                            type="number"
                                            step="0.01"
                                            min="0"
                                            value={adminNfseAliquotaIss}
                                            onChange={(e) => setAdminNfseAliquotaIss(e.target.value)}
                                            placeholder="5.00"
                                            className="rounded-full"
                                            data-testid="input-admin-nfse-aliquota"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-2">
                                        <Label className="text-sm font-medium text-slate-700">
                                            Item lista serviço
                                        </Label>
                                        <Input
                                            value={adminNfseItemListaServico}
                                            onChange={(e) => setAdminNfseItemListaServico(e.target.value)}
                                            placeholder="0801"
                                            className="rounded-full"
                                            data-testid="input-admin-nfse-item"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-sm font-medium text-slate-700">
                                            Cód. tributário município
                                        </Label>
                                        <Input
                                            value={adminNfseCodigoTributarioMunicipio}
                                            onChange={(e) => setAdminNfseCodigoTributarioMunicipio(e.target.value)}
                                            placeholder="Opcional"
                                            className="rounded-full"
                                            data-testid="input-admin-nfse-codigo-tributario"
                                        />
                                    </div>
                                </div>

                                {adminNfseAmbiente === 'producao' && (
                                    <div className="space-y-3 rounded-2xl border border-[#4a9f91]/30 bg-[#4a9f91]/5 p-4">
                                        <div className="flex items-center gap-2">
                                            <Lock className="h-4 w-4 text-[#4a9f91]" />
                                            <span className="text-sm font-semibold text-slate-800">Certificado Digital A1 (obrigatório em produção)</span>
                                        </div>
                                        <p className="text-xs text-slate-500">
                                            Para emitir NFS-e em produção é obrigatório enviar o certificado digital A1 (arquivo .pfx) da empresa, junto com a senha.
                                        </p>

                                        {clinicSettings?.nfseCertHasCertificate ? (
                                            <div className="flex flex-col gap-1 rounded-xl bg-white p-3 border border-slate-100" data-testid="status-cert-current">
                                                <div className="flex items-center gap-2">
                                                    <CheckCircle2 className="h-4 w-4 text-[#4a9f91]" />
                                                    <span className="text-sm font-medium text-slate-700">{clinicSettings?.nfseCertFilename || 'Certificado enviado'}</span>
                                                </div>
                                                {clinicSettings?.nfseCertExpiresAt && (
                                                    <span className={`text-xs ${clinicSettings?.nfseCertStatus === 'expirado' ? 'text-red-500' : 'text-slate-500'}`} data-testid="text-cert-validity">
                                                        {clinicSettings?.nfseCertStatus === 'expirado' ? 'Certificado EXPIRADO em ' : 'Válido até '}
                                                        {format(new Date(clinicSettings.nfseCertExpiresAt), 'dd/MM/yyyy', { locale: ptBR })}
                                                    </span>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-2 text-xs text-amber-600" data-testid="status-cert-missing">
                                                <AlertCircle className="h-4 w-4" />
                                                Nenhum certificado enviado.
                                            </div>
                                        )}

                                        <div className="space-y-2">
                                            <Label className="text-xs text-slate-600">Arquivo do certificado (.pfx)</Label>
                                            <div className="flex items-center gap-2">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={() => document.getElementById('cert-upload')?.click()}
                                                    className="rounded-full"
                                                    data-testid="button-choose-cert"
                                                >
                                                    Escolher Arquivo
                                                </Button>
                                                <span className="text-xs text-slate-500 truncate" data-testid="text-cert-filename">
                                                    {certFile ? certFile.name : 'Nenhum arquivo selecionado'}
                                                </span>
                                                <input
                                                    id="cert-upload"
                                                    type="file"
                                                    accept=".pfx,.p12"
                                                    className="hidden"
                                                    onChange={(e) => setCertFile(e.target.files?.[0] || null)}
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <Label className="text-xs text-slate-600">Senha do certificado</Label>
                                            <Input
                                                type="password"
                                                value={certPassword}
                                                onChange={(e) => setCertPassword(e.target.value)}
                                                placeholder="Senha do arquivo .pfx"
                                                className="rounded-full"
                                                data-testid="input-cert-password"
                                            />
                                        </div>

                                        <Button
                                            type="button"
                                            onClick={handleUploadCertificate}
                                            disabled={isUploadingCert || !certFile || !certPassword}
                                            className="rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white w-full"
                                            data-testid="button-upload-cert"
                                        >
                                            {isUploadingCert ? (
                                                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Enviando...</>
                                            ) : (
                                                <><Upload className="h-4 w-4 mr-2" /> {clinicSettings?.nfseCertHasCertificate ? 'Substituir certificado' : 'Enviar certificado'}</>
                                            )}
                                        </Button>
                                    </div>
                                )}

                                <div className="space-y-2">
                                    <Label htmlFor="adminUsername" className="text-sm font-medium text-slate-700">
                                        Usuário
                                    </Label>
                                    <Input
                                        id="adminUsername"
                                        type="text"
                                        value={adminUsername}
                                        onChange={(e) => setAdminUsername(e.target.value)}
                                        placeholder="Digite o nome de usuário"
                                        className="rounded-full"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label className="text-sm font-medium text-slate-700">
                                        Tipo de Conta
                                    </Label>
                                    <Input
                                        type="text"
                                        value={user?.role === 'admin' ? 'Administrador' : user?.role === 'master' ? 'Master' : 'Usuário'}
                                        disabled
                                        className="rounded-full bg-slate-50 text-slate-500"
                                    />
                                </div>

                                {clinicSettings?.moduleOnlinePayments && (
                                <div className="bg-gradient-to-br from-[#4a9f91]/5 to-[#4a9f91]/10 rounded-2xl p-4 border border-[#4a9f91]/20" data-testid="card-stripe-connect">
                                    <div className="flex items-center gap-2 mb-3">
                                        <CreditCard className="h-5 w-5 text-[#4a9f91]" />
                                        <span className="font-semibold text-slate-800">Pagamentos Online (Stripe)</span>
                                    </div>
                                    {stripeStatusError && (
                                        <div className="flex items-center justify-between gap-2 mb-3 p-2 rounded-xl bg-red-50 border border-red-200">
                                            <div className="flex items-center gap-2 text-red-700 text-xs">
                                                <AlertCircle className="h-4 w-4" />
                                                Não foi possível consultar o status do Stripe.
                                            </div>
                                            <Button type="button" size="sm" variant="outline" className="rounded-full text-xs h-7" onClick={() => refetchStripeStatus()} data-testid="button-stripe-status-retry">
                                                Tentar novamente
                                            </Button>
                                        </div>
                                    )}
                                    {(() => {
                                        const status = stripeConnectStatus?.status || 'none';
                                        const fee = stripeConnectStatus?.platformFeePercent || '3.00';
                                        const statusMap: Record<string, { label: string; color: string; icon: any; desc: string }> = {
                                            none: { label: 'Não conectada', color: 'text-slate-500', icon: AlertCircle, desc: 'Conecte sua conta Stripe pra começar a receber pagamentos online direto na conta bancária da clínica.' },
                                            pending: { label: 'Cadastro em andamento', color: 'text-amber-600', icon: AlertCircle, desc: 'Você precisa concluir o cadastro no Stripe pra começar a receber pagamentos.' },
                                            restricted: { label: 'Restrita', color: 'text-red-600', icon: AlertCircle, desc: 'O Stripe pediu informações adicionais. Acesse o painel pra resolver.' },
                                            active: { label: 'Ativa', color: 'text-[#4a9f91]', icon: CheckCircle2, desc: `Conta ativa. Vissmed retém ${fee}% por transação a título de taxa de plataforma.` },
                                        };
                                        const s = statusMap[status];
                                        const Icon = s.icon;
                                        return (
                                            <>
                                                <div className="flex items-center gap-2 mb-2" data-testid="status-stripe-connect">
                                                    <Icon className={`h-4 w-4 ${s.color}`} />
                                                    <span className={`text-sm font-medium ${s.color}`}>{s.label}</span>
                                                </div>
                                                <p className="text-xs text-slate-600 mb-3">{s.desc}</p>
                                                <div className="flex flex-col md:flex-row gap-2">
                                                    {status !== 'active' && (
                                                        <Button
                                                            type="button"
                                                            onClick={handleStripeConnectOnboard}
                                                            disabled={stripeConnectLoading}
                                                            className="flex-1 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3] text-white text-sm"
                                                            data-testid="button-stripe-connect-onboard"
                                                        >
                                                            {stripeConnectLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <ExternalLink className="h-4 w-4 mr-2" />}
                                                            {status === 'none' ? 'Conectar conta Stripe' : 'Continuar cadastro'}
                                                        </Button>
                                                    )}
                                                    {stripeConnectStatus?.connected && (
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            onClick={handleStripeDashboardLink}
                                                            disabled={stripeConnectLoading}
                                                            className="flex-1 rounded-full text-sm"
                                                            data-testid="button-stripe-dashboard"
                                                        >
                                                            {stripeConnectLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <ExternalLink className="h-4 w-4 mr-2" />}
                                                            Acessar painel Stripe
                                                        </Button>
                                                    )}
                                                </div>
                                            </>
                                        );
                                    })()}
                                </div>
                                )}

                                {clinicSettings?.moduleOnlinePayments && (
                                <div className="bg-gradient-to-br from-blue-50 to-blue-100/30 rounded-2xl p-4 border border-blue-200/50">
                                    <div className="flex items-center gap-2 mb-4">
                                        <Landmark className="h-5 w-5 text-blue-600" />
                                        <span className="font-semibold text-slate-800">Dados Bancários para Repasse</span>
                                    </div>
                                    <div className="space-y-3">
                                        <div className="space-y-2">
                                            <Label className="text-xs font-medium text-slate-600">Titular da Conta</Label>
                                            <Input
                                                value={adminAccountHolder}
                                                onChange={(e) => setAdminAccountHolder(e.target.value)}
                                                placeholder="Nome completo ou Razão Social"
                                                className="rounded-full text-sm"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-xs font-medium text-slate-600">CPF/CNPJ do Titular</Label>
                                            <Input
                                                value={adminAccountHolderCpfCnpj}
                                                onChange={(e) => setAdminAccountHolderCpfCnpj(e.target.value)}
                                                placeholder="000.000.000-00 ou 00.000.000/0000-00"
                                                className="rounded-full text-sm"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-xs font-medium text-slate-600">Banco</Label>
                                            <Select value={adminBankName} onValueChange={(val) => { setAdminBankName(val); setBankSearch(''); }}>
                                                <SelectTrigger className="rounded-full text-sm">
                                                    <SelectValue placeholder="Selecione o banco" />
                                                </SelectTrigger>
                                                <SelectContent className="max-h-[300px]">
                                                    <div className="px-2 pb-2 sticky top-0 bg-white z-10">
                                                        <Input
                                                            placeholder="Buscar banco..."
                                                            value={bankSearch}
                                                            onChange={(e) => setBankSearch(e.target.value)}
                                                            className="h-8 text-sm rounded-full"
                                                            onClick={(e) => e.stopPropagation()}
                                                            onKeyDown={(e) => e.stopPropagation()}
                                                        />
                                                    </div>
                                                    {BRAZILIAN_BANKS
                                                        .filter(bank => !bankSearch || bank.toLowerCase().includes(bankSearch.toLowerCase()))
                                                        .map(bank => (
                                                            <SelectItem key={bank} value={bank}>{bank}</SelectItem>
                                                        ))
                                                    }
                                                    {BRAZILIAN_BANKS.filter(bank => !bankSearch || bank.toLowerCase().includes(bankSearch.toLowerCase())).length === 0 && (
                                                        <div className="px-2 py-4 text-center text-sm text-slate-400">Nenhum banco encontrado</div>
                                                    )}
                                                    <SelectItem value="outro">Outro</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="space-y-2">
                                                <Label className="text-xs font-medium text-slate-600">Agência</Label>
                                                <Input
                                                    value={adminBankAgency}
                                                    onChange={(e) => setAdminBankAgency(e.target.value)}
                                                    placeholder="0000"
                                                    className="rounded-full text-sm"
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <Label className="text-xs font-medium text-slate-600">Tipo de Conta</Label>
                                                <Select value={adminBankAccountType} onValueChange={setAdminBankAccountType}>
                                                    <SelectTrigger className="rounded-full text-sm">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectItem value="corrente">Conta Corrente</SelectItem>
                                                        <SelectItem value="poupanca">Conta Poupança</SelectItem>
                                                        <SelectItem value="pagamento">Conta Pagamento</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-xs font-medium text-slate-600">Número da Conta (com dígito)</Label>
                                            <Input
                                                value={adminBankAccount}
                                                onChange={(e) => setAdminBankAccount(e.target.value)}
                                                placeholder="00000-0"
                                                className="rounded-full text-sm"
                                            />
                                        </div>

                                        <div className="border-t border-blue-200/50 pt-3 mt-3">
                                            <div className="flex items-center gap-2 mb-3">
                                                <span className="text-xs font-semibold text-slate-700 uppercase tracking-wide">Chave PIX (opcional)</span>
                                            </div>
                                            <div className="grid grid-cols-2 gap-3">
                                                <div className="space-y-2">
                                                    <Label className="text-xs font-medium text-slate-600">Tipo da Chave</Label>
                                                    <Select value={adminPixKeyType} onValueChange={setAdminPixKeyType}>
                                                        <SelectTrigger className="rounded-full text-sm">
                                                            <SelectValue placeholder="Selecione" />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            <SelectItem value="cpf">CPF</SelectItem>
                                                            <SelectItem value="cnpj">CNPJ</SelectItem>
                                                            <SelectItem value="email">E-mail</SelectItem>
                                                            <SelectItem value="telefone">Telefone</SelectItem>
                                                            <SelectItem value="aleatoria">Chave Aleatória</SelectItem>
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                                <div className="space-y-2">
                                                    <Label className="text-xs font-medium text-slate-600">Chave PIX</Label>
                                                    <Input
                                                        value={adminPixKey}
                                                        onChange={(e) => setAdminPixKey(e.target.value)}
                                                        placeholder={adminPixKeyType === 'email' ? 'email@exemplo.com' : adminPixKeyType === 'telefone' ? '(00) 00000-0000' : adminPixKeyType === 'aleatoria' ? 'Chave aleatória' : 'Digite a chave'}
                                                        className="rounded-full text-sm"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                )}

                                <div className="rounded-2xl p-4">
                                    <div className="flex items-center gap-2 mb-3">
                                        <Crown className="h-5 w-5 text-amber-500" />
                                        <span className="font-semibold text-slate-800">Plano {planLabels[clinicPlanTier] || 'Básico'}</span>
                                    </div>
                                    <div className="space-y-2">
                                        {moduleWaitlist && (
                                            <div className="flex items-center gap-2">
                                                <Check className="h-4 w-4 text-[#4a9f91]" />
                                                <span className="text-sm text-slate-600">Lista de Espera Inteligente</span>
                                            </div>
                                        )}
                                        {moduleAiTranscription && (
                                            <div className="flex items-center gap-2">
                                                <Check className="h-4 w-4 text-[#4a9f91]" />
                                                <span className="text-sm text-slate-600">Consulta transcrita por IA</span>
                                            </div>
                                        )}
                                        {moduleTelemedicine && (
                                            <div className="flex items-center gap-2">
                                                <Check className="h-4 w-4 text-[#4a9f91]" />
                                                <span className="text-sm text-slate-600">Telemedicina</span>
                                            </div>
                                        )}
                                        {moduleAutoConfirmation && (
                                            <div className="flex items-center gap-2">
                                                <Check className="h-4 w-4 text-[#4a9f91]" />
                                                <span className="text-sm text-slate-600">Confirmação Automática</span>
                                            </div>
                                        )}
                                        {moduleOnlinePayments && (
                                            <div className="flex items-center gap-2">
                                                <Check className="h-4 w-4 text-[#4a9f91]" />
                                                <span className="text-sm text-slate-600">Pagamentos Online</span>
                                            </div>
                                        )}
                                        {modulePublicBooking && (
                                            <div className="flex items-center gap-2">
                                                <Check className="h-4 w-4 text-[#4a9f91]" />
                                                <span className="text-sm text-slate-600">Agendamento Online</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <DialogFooter className="shrink-0 flex gap-3 md:flex-row p-6 border-t bg-white">
                                <Button
                                    variant="outline"
                                    className="flex-1 rounded-full"
                                    onClick={() => setAdminProfileModalOpen(false)}
                                >
                                    Cancelar
                                </Button>
                                <Button
                                    className="flex-1 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]"
                                    onClick={handleSaveAdminProfile}
                                    disabled={isSavingProfile}
                                >
                                    {isSavingProfile ? 'Salvando...' : 'Salvar'}
                                </Button>
                            </DialogFooter>
                        </div>
                    </DialogContent>
                </Dialog>

                {/* Mobile User Menu - Full Side Sheet */}
                {isMobile && (
                    <Sheet>
                        <SheetTrigger asChild>
                            <Button variant="ghost" className="relative h-10 w-10 rounded-full p-0 overflow-hidden ring-2 ring-transparent hover:ring-primary/20 transition-all">
                                <Avatar className="h-full w-full">
                                    <AvatarImage src={userAvatar} className="object-cover" />
                                    <AvatarFallback className="bg-gradient-to-br from-primary to-primary/80 text-white font-bold">
                                        {user?.name?.charAt(0) || "A"}
                                    </AvatarFallback>
                                </Avatar>
                            </Button>
                        </SheetTrigger>
                        <SheetContent side="right" className="w-[75%] md:w-[400px] p-0 border-l border-border bg-white shadow-2xl">
                             <div className="flex flex-col h-full text-foreground">
                                 {/* Sheet Header Profile Section */}
                                 <div className="p-8 pb-8 bg-slate-50 border-b border-border relative">
                                    <div className="relative z-10 flex flex-col items-center text-center">
                                        <Avatar className="h-20 w-20 mb-3 shadow-md ring-2 ring-white">
                                            <AvatarImage src={userAvatar} className="object-cover" />
                                            <AvatarFallback className="bg-slate-200 text-slate-700 text-2xl font-bold">
                                                {user?.name?.charAt(0) || "A"}
                                            </AvatarFallback>
                                        </Avatar>
                                        <h2 className="text-lg font-bold text-slate-900 mb-0.5">{user?.name}</h2>
                                        <p className="text-slate-500 font-medium text-[10px] tracking-wide uppercase">
                                            {user?.role === 'admin' ? 'Administrador' : user?.role === 'master' ? 'Master' : user?.role === 'doctor' ? 'Médico' : user?.role === 'recepcao' ? 'Recepção' : user?.role === 'gerente' ? 'Gerente' : 'Usuário'}
                                        </p>
                                    </div>
                                 </div>

                                 {/* Menu Items */}
                                 <div className="flex-1 px-4 py-6 flex flex-col gap-2">
                                    <Button 
                                        variant="ghost" 
                                        className="w-full justify-start h-12 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-full transition-colors"
                                        onClick={handleOpenProfileModal}
                                    >
                                        <UserIcon className="h-4 w-4 mr-3 text-slate-400" />
                                        Perfil
                                    </Button>
                                    <div className="h-px bg-slate-200 mx-4" />
                                    <Button 
                                        variant="ghost" 
                                        className="w-full justify-start h-12 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-full transition-colors"
                                        onClick={() => setSettingsModalOpen(true)}
                                    >
                                        <Settings className="h-4 w-4 mr-3 text-slate-400" />
                                        Configurações
                                    </Button>
                                 </div>

                                 {/* Logout Footer */}
                                 <div className="p-6 border-t border-border bg-slate-50/50">
                                    <Button 
                                        variant="outline" 
                                        className="w-full h-10 text-sm font-semibold border-slate-200 text-red-600 hover:bg-red-50 hover:text-red-700 hover:border-red-200 rounded-full"
                                        onClick={logout}
                                    >
                                        <LogOut className="mr-2 h-4 w-4" />
                                        Sair do Sistema
                                    </Button>
                                 </div>
                             </div>
                        </SheetContent>
                    </Sheet>
                )}

                {/* Settings Modal - Change Password */}
                <Dialog open={settingsModalOpen} onOpenChange={(open) => {
                    setSettingsModalOpen(open);
                    if (!open) {
                        setCurrentPassword('');
                        setNewPassword('');
                        setConfirmPassword('');
                    }
                }}>
                    <DialogContent className="sm:max-w-[450px] rounded-3xl p-0 [&>button]:hidden overflow-hidden gap-0 border-0">
                        <div className="flex flex-col">
                            <div className="relative bg-gradient-to-br from-[#4a9f91] to-[#5cc4b3] p-6">
                                <div className="flex items-center gap-3">
                                    <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
                                        <Lock className="h-6 w-6 text-white" />
                                    </div>
                                    <div>
                                        <h2 className="text-xl font-bold text-white">Alterar Senha</h2>
                                        <p className="text-white/80 text-sm">Atualize sua senha de acesso</p>
                                    </div>
                                </div>
                            </div>

                            <div className="p-6 space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="currentPassword" className="text-sm font-medium text-slate-700">
                                        Senha Atual
                                    </Label>
                                    <div className="relative">
                                        <Input
                                            id="currentPassword"
                                            type={showCurrentPassword ? 'text' : 'password'}
                                            value={currentPassword}
                                            onChange={(e) => setCurrentPassword(e.target.value)}
                                            placeholder="Digite sua senha atual"
                                            className="pr-10 rounded-full"
                                        />
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full"
                                            onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                                        >
                                            {showCurrentPassword ? <EyeOff className="h-4 w-4 text-slate-400" /> : <Eye className="h-4 w-4 text-slate-400" />}
                                        </Button>
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="newPassword" className="text-sm font-medium text-slate-700">
                                        Nova Senha
                                    </Label>
                                    <div className="relative">
                                        <Input
                                            id="newPassword"
                                            type={showNewPassword ? 'text' : 'password'}
                                            value={newPassword}
                                            onChange={(e) => setNewPassword(e.target.value)}
                                            placeholder="Digite a nova senha"
                                            className="pr-10 rounded-full"
                                        />
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full"
                                            onClick={() => setShowNewPassword(!showNewPassword)}
                                        >
                                            {showNewPassword ? <EyeOff className="h-4 w-4 text-slate-400" /> : <Eye className="h-4 w-4 text-slate-400" />}
                                        </Button>
                                    </div>
                                    <p className="text-xs text-slate-500">Mínimo de 6 caracteres</p>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="confirmPassword" className="text-sm font-medium text-slate-700">
                                        Confirmar Nova Senha
                                    </Label>
                                    <div className="relative">
                                        <Input
                                            id="confirmPassword"
                                            type={showConfirmPassword ? 'text' : 'password'}
                                            value={confirmPassword}
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                            placeholder="Confirme a nova senha"
                                            className="pr-10 rounded-full"
                                        />
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full"
                                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                        >
                                            {showConfirmPassword ? <EyeOff className="h-4 w-4 text-slate-400" /> : <Eye className="h-4 w-4 text-slate-400" />}
                                        </Button>
                                    </div>
                                </div>
                            </div>

                            <DialogFooter className="flex gap-3 md:flex-row p-6 pt-0">
                                <Button
                                    variant="outline"
                                    className="flex-1 rounded-full"
                                    onClick={() => setSettingsModalOpen(false)}
                                >
                                    Cancelar
                                </Button>
                                <Button
                                    className="flex-1 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]"
                                    onClick={handleChangePassword}
                                    disabled={isChangingPassword}
                                >
                                    {isChangingPassword ? 'Alterando...' : 'Alterar Senha'}
                                </Button>
                            </DialogFooter>
                        </div>
                    </DialogContent>
                </Dialog>
            </div>
          </header>
          {/* Main Content Area */}
          <main className="flex-1 relative z-10 pt-20">
            <div className={`w-full min-h-full ${transparentHeader ? '' : 'animate-in fade-in duration-700'}`}>
                {children}
            </div>
          </main>
      </div>
  );
}

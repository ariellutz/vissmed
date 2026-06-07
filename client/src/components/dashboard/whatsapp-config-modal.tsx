import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Eye, EyeOff, Wifi, WifiOff, Send, Loader2, Check, CheckCheck, Clock, Trash2, Plus, Bell, CalendarPlus, CalendarCheck, ListTodo, Code, Copy, Key, RefreshCw, ChevronRight, XCircle, Ban, Video } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface WhatsappConfig {
  accessToken: string;
  clinicName: string;
  clinicAddress: string;
  apiUrl: string;
  templateId: string;
  templateComponents: string;
  isActive: boolean;
  autoSendOnAvailability: boolean;
  newAppointmentApiUrl: string;
  newAppointmentTemplateId: string;
  newAppointmentTemplateComponents: string;
  newAppointmentIsActive: boolean;
  confirmationApiUrl: string;
  confirmationTemplateId: string;
  confirmationTemplateComponents: string;
  confirmationIsActive: boolean;
  confirmationDaysBefore: number;
  reminderApiUrl: string;
  reminderTemplateId: string;
  reminderTemplateComponents: string;
  reminderIsActive: boolean;
  reminderHoursBefore: number;
  telemedConfirmationApiUrl: string;
  telemedConfirmationTemplateId: string;
  telemedConfirmationTemplateComponents: string;
  telemedConfirmationIsActive: boolean;
  telemedReminderApiUrl: string;
  telemedReminderTemplateId: string;
  telemedReminderTemplateComponents: string;
  telemedReminderIsActive: boolean;
  telemedPreCallApiUrl: string;
  telemedPreCallTemplateId: string;
  telemedPreCallTemplateComponents: string;
  telemedPreCallIsActive: boolean;
  telemedPreCallMinutesBefore: number;
}

interface WhatsappMessage {
  id: string;
  phone: string;
  message: string;
  status: string;
  createdAt: string;
}

interface WhatsappConfigModalProps {
  open: boolean;
  onClose: () => void;
}

const DEFAULT_API_URL = "https://api.vissmed.com/core/v2/api/chats/send-template";

const defaultConfig: WhatsappConfig = {
  accessToken: "",
  clinicName: "",
  clinicAddress: "",
  apiUrl: DEFAULT_API_URL,
  templateId: "",
  templateComponents: JSON.stringify([
    { type: "BODY", parameters: [
      { type: "text", text: "{nome}" },
      { type: "text", text: "{data}" },
      { type: "text", text: "{hora}" },
      { type: "text", text: "{medico}" },
      { type: "text", text: "{especialidade}" }
    ]}
  ], null, 2),
  isActive: true,
  autoSendOnAvailability: true,
  newAppointmentApiUrl: DEFAULT_API_URL,
  newAppointmentTemplateId: "",
  newAppointmentTemplateComponents: "[]",
  newAppointmentIsActive: false,
  confirmationApiUrl: DEFAULT_API_URL,
  confirmationTemplateId: "",
  confirmationTemplateComponents: "[]",
  confirmationIsActive: false,
  confirmationDaysBefore: 1,
  reminderApiUrl: DEFAULT_API_URL,
  reminderTemplateId: "",
  reminderTemplateComponents: "[]",
  reminderIsActive: false,
  reminderHoursBefore: 5,
  telemedConfirmationApiUrl: DEFAULT_API_URL,
  telemedConfirmationTemplateId: "",
  telemedConfirmationTemplateComponents: "[]",
  telemedConfirmationIsActive: false,
  telemedReminderApiUrl: DEFAULT_API_URL,
  telemedReminderTemplateId: "",
  telemedReminderTemplateComponents: "[]",
  telemedReminderIsActive: false,
  telemedPreCallApiUrl: DEFAULT_API_URL,
  telemedPreCallTemplateId: "",
  telemedPreCallTemplateComponents: "[]",
  telemedPreCallIsActive: false,
  telemedPreCallMinutesBefore: 10,
};

export function WhatsappConfigModal({ open, onClose }: WhatsappConfigModalProps) {
  const [config, setConfig] = useState<WhatsappConfig>({ ...defaultConfig });
  const [showApiKey, setShowApiKey] = useState(false);
  const [accessTokenChanged, setAccessTokenChanged] = useState(false);
  const [connected, setConnected] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [testPhone, setTestPhone] = useState("");
  const [sendingTest, setSendingTest] = useState(false);
  const [messages, setMessages] = useState<WhatsappMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [reminders, setReminders] = useState<Array<{ id: string; name: string; minutesBefore: number; isActive: boolean }>>([]);
  const [loadingReminders, setLoadingReminders] = useState(false);
  const [addingReminder, setAddingReminder] = useState(false);
  const [newReminderName, setNewReminderName] = useState("");
  const [newReminderMinutes, setNewReminderMinutes] = useState(1440);
  const [activeSubTab, setActiveSubTab] = useState("waitlist");
  const [apiKeys, setApiKeys] = useState<Array<{ id: string; name: string; key: string; isActive: boolean; lastUsedAt: string | null; createdAt: string }>>([]);
  const [loadingApiKeys, setLoadingApiKeys] = useState(false);
  const [newKeyName, setNewKeyName] = useState("");
  const [creatingKey, setCreatingKey] = useState(false);
  const [newlyCreatedKey, setNewlyCreatedKey] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setAccessTokenChanged(false);
      setSaveSuccess(false);
      loadConfig();
      loadMessages();
      loadReminders();
      loadApiKeys();
    }
  }, [open]);

  const loadApiKeys = async () => {
    setLoadingApiKeys(true);
    try {
      const res = await fetch("/api/v1/keys", { credentials: "include" });
      if (res.ok) setApiKeys(await res.json());
    } catch (e) {}
    setLoadingApiKeys(false);
  };

  const handleCreateApiKey = async () => {
    if (!newKeyName.trim()) return;
    setCreatingKey(true);
    try {
      const res = await fetch("/api/v1/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: newKeyName.trim() }),
      });
      if (res.ok) {
        const data = await res.json();
        setNewlyCreatedKey(data.key);
        setNewKeyName("");
        loadApiKeys();
        toast.success("Chave API criada com sucesso!");
      }
    } catch (e) {
      toast.error("Erro ao criar chave API");
    }
    setCreatingKey(false);
  };

  const handleDeleteApiKey = async (id: string) => {
    try {
      await fetch(`/api/v1/keys/${id}`, { method: "DELETE", credentials: "include" });
      setApiKeys(prev => prev.filter(k => k.id !== id));
      toast.success("Chave removida");
    } catch (e) {
      toast.error("Erro ao remover chave");
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copiado!");
  };

  const loadConfig = async () => {
    try {
      const res = await fetch("/api/whatsapp/config", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        if (data) {
          const loadedToken = data.accessToken || "";
          setConfig({
            accessToken: loadedToken,
            clinicName: data.clinicName || "",
            clinicAddress: data.clinicAddress || "",
            apiUrl: data.apiUrl || DEFAULT_API_URL,
            templateId: data.templateId || "",
            templateComponents: data.templateComponents || "[]",
            isActive: data.isActive !== undefined ? data.isActive : true,
            autoSendOnAvailability: data.autoSendOnAvailability !== undefined ? data.autoSendOnAvailability : true,
            newAppointmentApiUrl: data.newAppointmentApiUrl || DEFAULT_API_URL,
            newAppointmentTemplateId: data.newAppointmentTemplateId || "",
            newAppointmentTemplateComponents: data.newAppointmentTemplateComponents || "[]",
            newAppointmentIsActive: data.newAppointmentIsActive ?? false,
            confirmationApiUrl: data.confirmationApiUrl || DEFAULT_API_URL,
            confirmationTemplateId: data.confirmationTemplateId || "",
            confirmationTemplateComponents: data.confirmationTemplateComponents || "[]",
            confirmationIsActive: data.confirmationIsActive ?? false,
            confirmationDaysBefore: data.confirmationDaysBefore ?? 1,
            reminderApiUrl: data.reminderApiUrl || DEFAULT_API_URL,
            reminderTemplateId: data.reminderTemplateId || "",
            reminderTemplateComponents: data.reminderTemplateComponents || "[]",
            reminderIsActive: data.reminderIsActive ?? false,
            reminderHoursBefore: data.reminderHoursBefore ?? 5,
            telemedConfirmationApiUrl: data.telemedConfirmationApiUrl || DEFAULT_API_URL,
            telemedConfirmationTemplateId: data.telemedConfirmationTemplateId || "",
            telemedConfirmationTemplateComponents: data.telemedConfirmationTemplateComponents || "[]",
            telemedConfirmationIsActive: data.telemedConfirmationIsActive ?? false,
            telemedReminderApiUrl: data.telemedReminderApiUrl || DEFAULT_API_URL,
            telemedReminderTemplateId: data.telemedReminderTemplateId || "",
            telemedReminderTemplateComponents: data.telemedReminderTemplateComponents || "[]",
            telemedReminderIsActive: data.telemedReminderIsActive ?? false,
            telemedPreCallApiUrl: data.telemedPreCallApiUrl || DEFAULT_API_URL,
            telemedPreCallTemplateId: data.telemedPreCallTemplateId || "",
            telemedPreCallTemplateComponents: data.telemedPreCallTemplateComponents || "[]",
            telemedPreCallIsActive: data.telemedPreCallIsActive ?? false,
            telemedPreCallMinutesBefore: data.telemedPreCallMinutesBefore ?? 10,
          });
          if (loadedToken.startsWith("••••••")) {
            setAccessTokenChanged(false);
          }
          setConnected(!!(data.isActive && loadedToken && data.templateId));
        } else {
          setConnected(false);
        }
      } else {
        setConnected(false);
      }
    } catch {
      setConnected(false);
      toast.error("Erro ao carregar configurações do WhatsApp");
    }
  };

  const loadMessages = async () => {
    setLoadingMessages(true);
    try {
      const res = await fetch("/api/whatsapp/messages", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setMessages(Array.isArray(data) ? data : []);
      }
    } catch {
      toast.error("Erro ao carregar histórico de mensagens");
    } finally {
      setLoadingMessages(false);
    }
  };

  const loadReminders = async () => {
    setLoadingReminders(true);
    try {
      const res = await fetch("/api/appointment-reminders", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setReminders(Array.isArray(data) ? data : []);
      }
    } catch {
      toast.error("Erro ao carregar lembretes");
    } finally {
      setLoadingReminders(false);
    }
  };

  const handleSeedDefaults = async () => {
    try {
      const res = await fetch("/api/appointment-reminders/seed-defaults", {
        method: "POST",
        credentials: "include",
      });
      if (res.ok) {
        toast.success("Lembretes padrão criados");
        loadReminders();
      }
    } catch {
      toast.error("Erro ao criar lembretes padrão");
    }
  };

  const handleToggleReminder = async (id: string, isActive: boolean) => {
    try {
      const res = await fetch(`/api/appointment-reminders/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ isActive }),
      });
      if (res.ok) {
        setReminders(prev => prev.map(r => r.id === id ? { ...r, isActive } : r));
      }
    } catch {
      toast.error("Erro ao atualizar lembrete");
    }
  };

  const handleDeleteReminder = async (id: string) => {
    try {
      const res = await fetch(`/api/appointment-reminders/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.ok) {
        setReminders(prev => prev.filter(r => r.id !== id));
        toast.success("Lembrete removido");
      }
    } catch {
      toast.error("Erro ao remover lembrete");
    }
  };

  const handleAddReminder = async () => {
    if (!newReminderName.trim()) {
      toast.error("Informe o nome do lembrete");
      return;
    }
    setAddingReminder(true);
    try {
      const res = await fetch("/api/appointment-reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: newReminderName, minutesBefore: newReminderMinutes }),
      });
      if (res.ok) {
        setNewReminderName("");
        setNewReminderMinutes(1440);
        loadReminders();
        toast.success("Lembrete adicionado");
      }
    } catch {
      toast.error("Erro ao adicionar lembrete");
    } finally {
      setAddingReminder(false);
    }
  };

  const formatMinutes = (minutes: number) => {
    if (minutes >= 1440) {
      const days = Math.floor(minutes / 1440);
      const remainingHours = Math.floor((minutes % 1440) / 60);
      if (remainingHours > 0) return `${days}d ${remainingHours}h`;
      return `${days} dia${days > 1 ? 's' : ''}`;
    }
    if (minutes >= 60) {
      const hours = Math.floor(minutes / 60);
      const remainingMin = minutes % 60;
      if (remainingMin > 0) return `${hours}h ${remainingMin}min`;
      return `${hours} hora${hours > 1 ? 's' : ''}`;
    }
    return `${minutes} min`;
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveSuccess(false);
    try {
      const payload: Record<string, unknown> = {
        clinicName: config.clinicName,
        clinicAddress: config.clinicAddress,
        apiUrl: config.apiUrl,
        templateId: config.templateId,
        templateComponents: config.templateComponents,
        isActive: config.isActive,
        autoSendOnAvailability: config.autoSendOnAvailability,
        accessToken: config.accessToken,
        newAppointmentApiUrl: config.newAppointmentApiUrl,
        newAppointmentTemplateId: config.newAppointmentTemplateId,
        newAppointmentTemplateComponents: config.newAppointmentTemplateComponents,
        newAppointmentIsActive: config.newAppointmentIsActive,
        confirmationApiUrl: config.confirmationApiUrl,
        confirmationTemplateId: config.confirmationTemplateId,
        confirmationTemplateComponents: config.confirmationTemplateComponents,
        confirmationIsActive: config.confirmationIsActive,
        confirmationDaysBefore: config.confirmationDaysBefore,
        reminderApiUrl: config.reminderApiUrl,
        reminderTemplateId: config.reminderTemplateId,
        reminderTemplateComponents: config.reminderTemplateComponents,
        reminderIsActive: config.reminderIsActive,
        reminderHoursBefore: config.reminderHoursBefore,
        telemedConfirmationApiUrl: config.telemedConfirmationApiUrl,
        telemedConfirmationTemplateId: config.telemedConfirmationTemplateId,
        telemedConfirmationTemplateComponents: config.telemedConfirmationTemplateComponents,
        telemedConfirmationIsActive: config.telemedConfirmationIsActive,
        telemedReminderApiUrl: config.telemedReminderApiUrl,
        telemedReminderTemplateId: config.telemedReminderTemplateId,
        telemedReminderTemplateComponents: config.telemedReminderTemplateComponents,
        telemedReminderIsActive: config.telemedReminderIsActive,
        telemedPreCallApiUrl: config.telemedPreCallApiUrl,
        telemedPreCallTemplateId: config.telemedPreCallTemplateId,
        telemedPreCallTemplateComponents: config.telemedPreCallTemplateComponents,
        telemedPreCallIsActive: config.telemedPreCallIsActive,
        telemedPreCallMinutesBefore: config.telemedPreCallMinutesBefore,
      };
      const res = await fetch("/api/whatsapp/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const savedConfig = await res.json();
        setSaveSuccess(true);
        setConnected(!!(savedConfig.isActive && savedConfig.accessToken && savedConfig.templateId));
        toast.success("Configurações salvas com sucesso");
        setTimeout(() => {
          setSaveSuccess(false);
          onClose();
        }, 1200);
      } else {
        const err = await res.json();
        toast.error(err.error || err.message || "Erro ao salvar configurações");
      }
    } catch {
      toast.error("Erro ao salvar configurações");
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    try {
      const res = await fetch("/api/whatsapp/test-connection", {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json();
      const isConnected = res.ok && data.connected;
      setConnected(isConnected);
      if (isConnected) {
        setConfig(prev => ({ ...prev, isActive: true }));
        toast.success("Conexão estabelecida com sucesso");
      } else {
        toast.error(data.message || "Falha na conexão");
      }
    } catch {
      setConnected(false);
      toast.error("Erro ao testar conexão");
    } finally {
      setTesting(false);
    }
  };

  const getActiveSubTabLabel = () => {
    const labels: Record<string, string> = {
      waitlist: "Fila de Espera",
      "new-appointment": "Novo Agendamento",
      confirmation: "Confirmação",
      reminder: "Lembrete",
      telemedicine: "Telemedicina",
    };
    return labels[activeSubTab] || activeSubTab;
  };

  const handleSendTest = async () => {
    if (!testPhone.trim()) {
      toast.error("Informe o número de telefone");
      return;
    }
    setSendingTest(true);
    try {
      const res = await fetch("/api/whatsapp/send-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ phone: testPhone, messageType: activeSubTab }),
      });
      if (res.ok) {
        toast.success("Mensagem de teste enviada");
      } else {
        const err = await res.json();
        toast.error(err.message || "Erro ao enviar mensagem de teste");
      }
    } catch {
      toast.error("Erro ao enviar mensagem de teste");
    } finally {
      setSendingTest(false);
    }
  };

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleString("pt-BR");
    } catch {
      return dateStr;
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, string> = {
      sent: "bg-green-600",
      delivered: "bg-blue-600",
      read: "bg-purple-600",
      failed: "bg-red-600",
      pending: "bg-yellow-600",
    };
    return variants[status] || "bg-gray-600";
  };

  const updateField = (field: keyof WhatsappConfig, value: string | boolean | number) => {
    setConfig(prev => ({ ...prev, [field]: value }));
  };

  const renderSubTabFields = (
    apiUrlField: keyof WhatsappConfig,
    templateIdField: keyof WhatsappConfig,
    templateComponentsField: keyof WhatsappConfig,
    isActiveField: keyof WhatsappConfig,
    prefix: string,
    extra?: React.ReactNode
  ) => (
    <div className="space-y-3">
      <div>
        <Label htmlFor={`${prefix}-apiUrl`}>URL da API</Label>
        <Input
          id={`${prefix}-apiUrl`}
          data-testid={`input-${prefix}-api-url`}
          placeholder={DEFAULT_API_URL}
          value={config[apiUrlField] as string}
          onChange={(e) => updateField(apiUrlField, e.target.value)}
        />
      </div>

      <div>
        <Label htmlFor={`${prefix}-templateId`}>Template ID</Label>
        <Input
          id={`${prefix}-templateId`}
          data-testid={`input-${prefix}-template-id`}
          placeholder="ID do template"
          value={config[templateIdField] as string}
          onChange={(e) => updateField(templateIdField, e.target.value)}
        />
      </div>

      <div>
        <Label htmlFor={`${prefix}-templateComponents`}>Variáveis do Template</Label>
        <textarea
          id={`${prefix}-templateComponents`}
          data-testid={`input-${prefix}-template-components`}
          className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring min-h-[100px] resize-y font-mono text-xs"
          value={config[templateComponentsField] as string}
          onChange={(e) => updateField(templateComponentsField, e.target.value)}
        />
        <p className="text-xs text-muted-foreground mt-1">
          JSON das variáveis do template. Os valores são preenchidos automaticamente com os dados do paciente.
        </p>
      </div>

      <div className="flex items-center justify-between py-2">
        <Label htmlFor={`${prefix}-isActive`}>Integração Ativa</Label>
        <Switch
          id={`${prefix}-isActive`}
          data-testid={`switch-${prefix}-is-active`}
          checked={config[isActiveField] as boolean}
          onCheckedChange={(checked) => updateField(isActiveField, checked)}
        />
      </div>

      {extra}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col overflow-hidden p-0 [&>button[class*='absolute']]:hidden" data-testid="modal-whatsapp-config">
        <DialogHeader className="shrink-0 px-6 pt-6 pb-4 border-b bg-[#4a9f91] rounded-t-lg space-y-0">
          <DialogTitle className="flex items-center justify-between gap-3 text-sm text-white whitespace-nowrap" data-testid="text-modal-title">
            <span className="flex items-center gap-2 shrink-0">
              <Send className="w-4 h-4 shrink-0" />
              Configuração WhatsApp API
            </span>
            <Badge
              data-testid="status-connection"
              className={`bg-transparent border border-white text-white rounded-full ${connected ? "" : ""}`}
            >
              {connected ? (
                <><Wifi className="w-3 h-3 mr-1" /> Conectado</>
              ) : (
                <><WifiOff className="w-3 h-3 mr-1" /> Desconectado</>
              )}
            </Badge>
          </DialogTitle>
          <DialogDescription className="sr-only">Configuração da API do WhatsApp para automação da lista de espera</DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="config" className="flex flex-col flex-1 min-h-0">
          <TabsList className="shrink-0 mx-6 w-[calc(100%-3rem)] rounded-full" data-testid="tabs-whatsapp">
            <TabsTrigger value="config" data-testid="tab-config" className="flex-1 rounded-full">
              Configurações
            </TabsTrigger>
            <TabsTrigger value="messages" data-testid="tab-messages" className="flex-1 rounded-full">
              Histórico
            </TabsTrigger>
            <TabsTrigger value="api" data-testid="tab-api" className="flex-1 rounded-full">
              <Code className="w-3.5 h-3.5 mr-1" />
              API
            </TabsTrigger>
          </TabsList>

          <TabsContent value="config" className="flex-1 min-h-0 overflow-y-auto px-6 pb-6 space-y-4 mt-4">
            <div className="space-y-3">
              <div>
                <Label htmlFor="accessToken">Access Token</Label>
                <div className="relative">
                  <Input
                    id="accessToken"
                    data-testid="input-access-token"
                    type={showApiKey ? "text" : "password"}
                    placeholder="Seu access token"
                    value={config.accessToken}
                    onChange={(e) => { updateField("accessToken", e.target.value); setAccessTokenChanged(true); }}
                  />
                  <button
                    type="button"
                    data-testid="button-toggle-access-token"
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                  >
                    {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <Label htmlFor="clinicName">Unidade</Label>
                <Input
                  id="clinicName"
                  data-testid="input-clinic-name"
                  placeholder="Nome da unidade/clínica"
                  value={config.clinicName}
                  onChange={(e) => updateField("clinicName", e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="clinicAddress">Endereço</Label>
                <Input
                  id="clinicAddress"
                  data-testid="input-clinic-address"
                  placeholder="Endereço da clínica"
                  value={config.clinicAddress}
                  onChange={(e) => updateField("clinicAddress", e.target.value)}
                />
              </div>

              <div className="flex items-center gap-2">
                <Button
                  data-testid="button-test-connection"
                  variant="outline"
                  className="rounded-full"
                  onClick={handleTestConnection}
                  disabled={testing}
                >
                  {testing ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Wifi className="w-4 h-4 mr-1" />}
                  Testar Conexão
                </Button>
              </div>

              <div className="border-t pt-3 space-y-2">
                <Label>Enviar Mensagem de Teste — <span className="font-semibold text-[#019da9]">{getActiveSubTabLabel()}</span></Label>
                <div className="flex gap-2">
                  <Input
                    data-testid="input-test-phone"
                    placeholder="5511999999999"
                    value={testPhone}
                    onChange={(e) => setTestPhone(e.target.value)}
                  />
                  <Button
                    data-testid="button-send-test"
                    variant="outline"
                    className="rounded-full"
                    onClick={handleSendTest}
                    disabled={sendingTest}
                  >
                    {sendingTest ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Send className="w-4 h-4 mr-1" />}
                    Enviar
                  </Button>
                </div>
              </div>
            </div>

            <div className="border-t pt-4">
              <Tabs value={activeSubTab} onValueChange={setActiveSubTab} className="w-full">
                <TabsList className="w-full h-auto flex-wrap bg-slate-300 rounded-full" data-testid="subtabs-config">
                  <TabsTrigger value="waitlist" data-testid="subtab-waitlist" className="flex-1 text-xs gap-1 px-2 py-1.5 rounded-full">
                    <ListTodo className="w-3.5 h-3.5" />
                    Fila de Espera
                  </TabsTrigger>
                  <TabsTrigger value="new-appointment" data-testid="subtab-new-appointment" className="flex-1 text-xs gap-1 px-2 py-1.5 rounded-full">
                    <CalendarPlus className="w-3.5 h-3.5" />
                    Novo Agendamento
                  </TabsTrigger>
                  <TabsTrigger value="confirmation" data-testid="subtab-confirmation" className="flex-1 text-xs gap-1 px-2 py-1.5 rounded-full">
                    <CalendarCheck className="w-3.5 h-3.5" />
                    Confirmação
                  </TabsTrigger>
                  <TabsTrigger value="reminder" data-testid="subtab-reminder" className="flex-1 text-xs gap-1 px-2 py-1.5 rounded-full">
                    <Bell className="w-3.5 h-3.5" />
                    Lembrete
                  </TabsTrigger>
                  <TabsTrigger value="telemedicine" data-testid="subtab-telemedicine" className="flex-1 text-xs gap-1 px-2 py-1.5 rounded-full">
                    <Video className="w-3.5 h-3.5" />
                    Telemedicina
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="waitlist" className="mt-3" data-testid="subtab-content-waitlist">
                  {renderSubTabFields("apiUrl", "templateId", "templateComponents", "isActive", "waitlist",
                    <div className="flex items-center justify-between py-2">
                      <Label htmlFor="autoSendOnAvailability">Envio Automático ao Disponibilizar</Label>
                      <Switch
                        id="autoSendOnAvailability"
                        data-testid="switch-auto-send"
                        checked={config.autoSendOnAvailability}
                        onCheckedChange={(checked) => updateField("autoSendOnAvailability", checked)}
                      />
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="new-appointment" className="mt-3" data-testid="subtab-content-new-appointment">
                  {renderSubTabFields("newAppointmentApiUrl", "newAppointmentTemplateId", "newAppointmentTemplateComponents", "newAppointmentIsActive", "new-appointment")}
                </TabsContent>

                <TabsContent value="confirmation" className="mt-3" data-testid="subtab-content-confirmation">
                  {renderSubTabFields("confirmationApiUrl", "confirmationTemplateId", "confirmationTemplateComponents", "confirmationIsActive", "confirmation",
                    <div>
                      <Label htmlFor="confirmationDaysBefore">Dias antes da consulta</Label>
                      <Input
                        id="confirmationDaysBefore"
                        data-testid="input-confirmation-days-before"
                        type="number"
                        min={1}
                        value={config.confirmationDaysBefore}
                        onChange={(e) => updateField("confirmationDaysBefore", Number(e.target.value))}
                        className="w-32"
                      />
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="reminder" className="mt-3" data-testid="subtab-content-reminder">
                  {renderSubTabFields("reminderApiUrl", "reminderTemplateId", "reminderTemplateComponents", "reminderIsActive", "reminder",
                    <>
                      <div>
                        <Label htmlFor="reminderHoursBefore">Horas antes da consulta</Label>
                        <Input
                          id="reminderHoursBefore"
                          data-testid="input-reminder-hours-before"
                          type="number"
                          min={1}
                          value={config.reminderHoursBefore}
                          onChange={(e) => updateField("reminderHoursBefore", Number(e.target.value))}
                          className="w-32"
                        />
                      </div>

                      <div className="border-t pt-3 mt-3">
                        <div className="flex items-center justify-between mb-3">
                          <Label className="text-sm font-semibold">Cronograma de Lembretes</Label>
                          {reminders.length === 0 && (
                            <Button
                              data-testid="button-seed-defaults"
                              variant="outline"
                              size="sm"
                              onClick={handleSeedDefaults}
                              className="rounded-full"
                            >
                              <Plus className="w-3 h-3 mr-1" />
                              Criar Padrão
                            </Button>
                          )}
                        </div>

                        {loadingReminders ? (
                          <div className="flex items-center justify-center py-6">
                            <Loader2 className="w-5 h-5 animate-spin text-[#019da9]" />
                          </div>
                        ) : reminders.length === 0 ? (
                          <div className="text-center py-6 text-muted-foreground text-sm" data-testid="text-no-reminders">
                            Nenhum lembrete configurado. Clique em "Criar Padrão" para adicionar os lembretes recomendados.
                          </div>
                        ) : (
                          <div className="space-y-2" data-testid="list-reminders">
                            {reminders.map((r) => (
                              <div
                                key={r.id}
                                data-testid={`reminder-item-${r.id}`}
                                className="flex items-center justify-between border rounded-lg p-3"
                              >
                                <div className="flex items-center gap-3">
                                  <Clock className="w-4 h-4 text-muted-foreground" />
                                  <div>
                                    <span className="text-sm font-medium">{r.name}</span>
                                    <span className="text-xs text-muted-foreground ml-2">({formatMinutes(r.minutesBefore)} antes)</span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Switch
                                    data-testid={`switch-reminder-${r.id}`}
                                    checked={r.isActive}
                                    onCheckedChange={(checked) => handleToggleReminder(r.id, checked)}
                                  />
                                  <button
                                    data-testid={`button-delete-reminder-${r.id}`}
                                    onClick={() => handleDeleteReminder(r.id)}
                                    className="text-red-500 hover:text-red-700 p-1"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="border-t mt-4 pt-3">
                          <Label className="text-sm mb-2 block">Adicionar Lembrete</Label>
                          <div className="flex gap-2">
                            <Input
                              data-testid="input-new-reminder-name"
                              placeholder="Ex: 1 hora antes"
                              value={newReminderName}
                              onChange={(e) => setNewReminderName(e.target.value)}
                              className="flex-1"
                            />
                            <Input
                              data-testid="input-new-reminder-minutes"
                              type="number"
                              min={1}
                              placeholder="Minutos"
                              value={newReminderMinutes}
                              onChange={(e) => setNewReminderMinutes(Number(e.target.value))}
                              className="w-24"
                            />
                            <Button
                              data-testid="button-add-reminder"
                              variant="outline"
                              onClick={handleAddReminder}
                              disabled={addingReminder}
                              className="rounded-full"
                            >
                              {addingReminder ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                            </Button>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">
                            Informe o nome e quantos minutos antes da consulta o lembrete deve ser enviado
                          </p>
                        </div>
                      </div>
                    </>
                  )}
                </TabsContent>

                <TabsContent value="telemedicine" className="mt-3 space-y-4" data-testid="subtab-content-telemedicine">
                  <p className="text-xs text-muted-foreground">
                    Templates exclusivos para consultas de telemedicina. Use a variável <span className="font-mono">{"{link_consulta}"}</span> para inserir o link da sala de vídeo. Os disparos serão ativados após a aprovação dos templates pela Meta.
                  </p>

                  <div className="border rounded-lg p-3">
                    <Label className="text-sm font-semibold flex items-center gap-2 mb-3">
                      <CalendarCheck className="w-4 h-4 text-[#4a9f91]" />
                      Confirmação de teleconsulta
                    </Label>
                    <p className="text-xs text-muted-foreground mb-3">
                      Enviada no primeiro agendamento, já com o link da consulta.
                    </p>
                    {renderSubTabFields("telemedConfirmationApiUrl", "telemedConfirmationTemplateId", "telemedConfirmationTemplateComponents", "telemedConfirmationIsActive", "telemed-confirmation")}
                  </div>

                  <div className="border rounded-lg p-3">
                    <Label className="text-sm font-semibold flex items-center gap-2 mb-3">
                      <Bell className="w-4 h-4 text-[#4a9f91]" />
                      Lembretes de teleconsulta
                    </Label>
                    <p className="text-xs text-muted-foreground mb-3">
                      Usam o mesmo cronograma dos lembretes presenciais — apenas o template muda quando a consulta é de telemedicina.
                    </p>
                    {renderSubTabFields("telemedReminderApiUrl", "telemedReminderTemplateId", "telemedReminderTemplateComponents", "telemedReminderIsActive", "telemed-reminder")}
                  </div>

                  <div className="border rounded-lg p-3">
                    <Label className="text-sm font-semibold flex items-center gap-2 mb-3">
                      <Video className="w-4 h-4 text-[#4a9f91]" />
                      Pré-consulta
                    </Label>
                    <p className="text-xs text-muted-foreground mb-3">
                      Enviada poucos minutos antes da consulta, com dicas (conexão de internet, ambiente bem iluminado) e o botão para entrar na sala.
                    </p>
                    {renderSubTabFields("telemedPreCallApiUrl", "telemedPreCallTemplateId", "telemedPreCallTemplateComponents", "telemedPreCallIsActive", "telemed-precall",
                      <div>
                        <Label htmlFor="telemedPreCallMinutesBefore">Minutos antes da consulta</Label>
                        <Input
                          id="telemedPreCallMinutesBefore"
                          data-testid="input-telemed-precall-minutes-before"
                          type="number"
                          min={1}
                          value={config.telemedPreCallMinutesBefore}
                          onChange={(e) => updateField("telemedPreCallMinutesBefore", Number(e.target.value))}
                          className="w-32"
                        />
                      </div>
                    )}
                  </div>
                </TabsContent>
              </Tabs>
            </div>
          </TabsContent>

          <TabsContent value="messages" className="flex-1 min-h-0 overflow-y-auto px-6 pb-6 mt-4">
            {loadingMessages ? (
              <div className="flex items-center justify-center py-8" data-testid="status-loading-messages">
                <Loader2 className="w-6 h-6 animate-spin text-[#019da9]" />
              </div>
            ) : messages.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground" data-testid="text-no-messages">
                Nenhuma mensagem enviada ainda
              </div>
            ) : (
              <div className="space-y-2 max-h-[400px] overflow-y-auto" data-testid="list-messages">
                {messages.map((msg) => {
                  const TYPE_LABELS: Record<string, { label: string; className: string }> = {
                    waitlist_availability: { label: "Vaga disponível (lista de espera)", className: "bg-amber-100 text-amber-700 border-amber-200" },
                    new_appointment:       { label: "Novo agendamento",                   className: "bg-blue-100 text-blue-700 border-blue-200" },
                    confirmation:          { label: "Confirmação",                         className: "bg-purple-100 text-purple-700 border-purple-200" },
                    reminder:              { label: "Lembrete",                            className: "bg-cyan-100 text-cyan-700 border-cyan-200" },
                    calling_presencial:    { label: "Chamada (Presencial)",                className: "bg-emerald-100 text-emerald-700 border-emerald-200" },
                    calling_telemedicina:  { label: "Chamada (Telemedicina)",              className: "bg-teal-100 text-teal-700 border-teal-200" },
                    other:                 { label: "Outro",                               className: "bg-slate-100 text-slate-700 border-slate-200" },
                  };
                  const typeInfo = TYPE_LABELS[(msg as any).messageType as string] || { label: "Outro", className: "bg-slate-100 text-slate-700 border-slate-200" };
                  return (
                    <div
                      key={msg.id}
                      data-testid={`message-item-${msg.id}`}
                      className="border rounded-lg p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${typeInfo.className}`} data-testid={`badge-type-${msg.id}`}>
                            {typeInfo.label}
                          </span>
                          <span className="font-medium text-sm truncate" data-testid={`text-phone-${msg.id}`}>
                            {msg.phone}
                          </span>
                        </div>
                        {(() => {
                          const STATUS_ICONS: Record<string, { Icon: any; className: string; title: string }> = {
                            pending:   { Icon: Clock,      className: "text-slate-400",  title: "Pendente" },
                            sent:      { Icon: Send,       className: "text-[#4a9f91]", title: "Enviada" },
                            delivered: { Icon: CheckCheck, className: "text-[#4a9f91]", title: "Entregue" },
                            confirmed: { Icon: Check,      className: "text-green-600",  title: "Confirmada" },
                            failed:    { Icon: XCircle,    className: "text-red-500",    title: "Falhou" },
                            rejected:  { Icon: Ban,        className: "text-red-500",    title: "Rejeitada" },
                          };
                          const s = STATUS_ICONS[msg.status] || STATUS_ICONS.pending;
                          const StatusIcon = s.Icon;
                          return (
                            <StatusIcon
                              data-testid={`status-message-${msg.id}`}
                              className={`w-4 h-4 shrink-0 ${s.className}`}
                              aria-label={s.title}
                            >
                              <title>{s.title}</title>
                            </StatusIcon>
                          );
                        })()}
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-2">{msg.message}</p>
                      <span className="text-xs text-muted-foreground">{formatDate(msg.createdAt)}</span>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="flex justify-end pt-3">
              <Button
                data-testid="button-refresh-messages"
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={loadMessages}
                disabled={loadingMessages}
              >
                {loadingMessages && <Loader2 className="w-3 h-3 animate-spin mr-1" />}
                Atualizar
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="api" className="flex-1 min-h-0 overflow-y-auto px-6 pb-6 mt-4">
            <div className="space-y-4">
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Key className="w-4 h-4 text-[#019da9]" />
                  <Label className="text-sm font-semibold">Chaves de Acesso</Label>
                </div>

                {newlyCreatedKey && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-3 space-y-2" data-testid="new-key-alert">
                    <p className="text-xs font-medium text-green-800">Chave criada! Copie agora, ela não será exibida novamente:</p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 text-xs bg-white border rounded px-2 py-1.5 font-mono break-all text-green-900">{newlyCreatedKey}</code>
                      <Button size="sm" variant="outline" className="rounded-full shrink-0" onClick={() => copyToClipboard(newlyCreatedKey)} data-testid="btn-copy-new-key">
                        <Copy className="w-3 h-3" />
                      </Button>
                    </div>
                    <Button size="sm" variant="ghost" className="text-xs text-green-600" onClick={() => setNewlyCreatedKey(null)}>Fechar</Button>
                  </div>
                )}

                <div className="flex gap-2">
                  <Input
                    data-testid="input-api-key-name"
                    placeholder="Nome da chave (ex: Integração WhatsApp)"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleCreateApiKey()}
                    className="flex-1 rounded-full"
                  />
                  <Button
                    data-testid="btn-create-api-key"
                    variant="outline"
                    className="rounded-full"
                    onClick={handleCreateApiKey}
                    disabled={creatingKey || !newKeyName.trim()}
                  >
                    {creatingKey ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4 mr-1" />}
                    Criar
                  </Button>
                </div>

                {loadingApiKeys ? (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="w-5 h-5 animate-spin text-[#019da9]" />
                  </div>
                ) : apiKeys.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground text-sm" data-testid="text-no-api-keys">
                    Nenhuma chave API criada
                  </div>
                ) : (
                  <div className="space-y-2" data-testid="list-api-keys">
                    {apiKeys.map((k) => (
                      <div key={k.id} className="flex items-center justify-between border rounded-lg p-3" data-testid={`api-key-${k.id}`}>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium">{k.name}</span>
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <code className="text-xs text-muted-foreground font-mono">{k.key}</code>
                          </div>
                          <span className="text-[10px] text-muted-foreground">
                            Criada em {new Date(k.createdAt).toLocaleDateString("pt-BR")}
                            {k.lastUsedAt && ` • Último uso: ${new Date(k.lastUsedAt).toLocaleDateString("pt-BR")}`}
                          </span>
                        </div>
                        <button
                          onClick={() => handleDeleteApiKey(k.id)}
                          className="text-red-500 hover:text-red-700 p-1 shrink-0"
                          data-testid={`btn-delete-key-${k.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <details className="border-t pt-4 group/docs">
                <summary className="flex items-center gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                  <ChevronRight className="w-4 h-4 text-slate-400 transition-transform group-open/docs:rotate-90" />
                  <Code className="w-4 h-4 text-[#019da9]" />
                  <span className="text-sm font-semibold">Documentação da API</span>
                </summary>
                <div className="space-y-3 mt-3">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">
                      Autenticação via header <code className="bg-slate-200 px-1 rounded text-[10px]">X-API-Key: sua_chave_aqui</code>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Base URL: <code className="bg-slate-200 px-1 rounded text-[10px]">{window.location.origin}/api/v1</code>
                      <button onClick={() => copyToClipboard(`${window.location.origin}/api/v1`)} className="ml-1 text-[#019da9] hover:text-[#017d87]">
                        <Copy className="w-3 h-3 inline" />
                      </button>
                    </p>
                  </div>
                  <div className="space-y-0 max-h-[300px] overflow-y-auto">
                    {[
                      { method: "GET", path: "/appointments", desc: "Listar agendamentos", params: "?date=YYYY-MM-DD&doctor=nome&search=termo&cpf=12345678900&startDate=&endDate=" },
                      { method: "GET", path: "/appointments/:id", desc: "Buscar agendamento por ID" },
                      { method: "GET", path: "/appointments/by-cpf/:cpf", desc: "Buscar agendamentos por CPF do paciente", params: "?date=YYYY-MM-DD&status=scheduled&startDate=&endDate=" },
                      { method: "POST", path: "/appointments", desc: "Criar agendamento (sem cadastro prévio! cpf cria paciente automaticamente)", body: "patientName*, date*, time*, doctor*, cpf, patientPhone, patientEmail, birthDate, gender, specialty, duration, type, attendanceType, status, clientId, paymentType, paymentAmount, convenioId" },
                      { method: "PATCH", path: "/appointments/:id", desc: "Atualizar agendamento" },
                      { method: "PATCH", path: "/appointments/by-cpf/:cpf/:appointmentId", desc: "Atualizar agendamento via CPF" },
                      { method: "POST", path: "/appointments/by-cpf/:cpf/cancel/:appointmentId", desc: "Cancelar agendamento via CPF", body: "reason" },
                      { method: "DELETE", path: "/appointments/:id", desc: "Deletar agendamento" },
                      { method: "GET", path: "/patients", desc: "Listar pacientes", params: "?search=termo" },
                      { method: "GET", path: "/patients/:id", desc: "Buscar paciente por ID" },
                      { method: "GET", path: "/patients/by-cpf/:cpf", desc: "Buscar paciente por CPF" },
                      { method: "POST", path: "/patients", desc: "Criar paciente", body: "name, phone, email, cpf, birthDate, gender" },
                      { method: "PATCH", path: "/patients/:id", desc: "Atualizar paciente" },
                      { method: "GET", path: "/patients/:id/history", desc: "Histórico de consultas do paciente" },
                      { method: "GET", path: "/patients/:id/records", desc: "Prontuários do paciente" },
                      { method: "GET", path: "/patients/:id/notes", desc: "Anotações do paciente" },
                      { method: "POST", path: "/patients/:id/notes", desc: "Criar anotação", body: "note, type" },
                      { method: "GET", path: "/team", desc: "Listar equipe", params: "?activeOnly=true" },
                      { method: "GET", path: "/team/:id", desc: "Buscar membro por ID" },
                      { method: "POST", path: "/team", desc: "Adicionar membro", body: "name, role, specialty, phone, email, workDays, workHours" },
                      { method: "PATCH", path: "/team/:id", desc: "Atualizar membro" },
                      { method: "DELETE", path: "/team/:id", desc: "Remover membro" },
                      { method: "GET", path: "/specialties", desc: "Listar especialidades disponíveis" },
                      { method: "GET", path: "/doctors/by-specialty/:specialty", desc: "Buscar médicos por especialidade" },
                      { method: "GET", path: "/convenios", desc: "Listar convênios", params: "?activeOnly=true" },
                      { method: "GET", path: "/convenios/:id", desc: "Buscar convênio por ID" },
                      { method: "POST", path: "/convenios", desc: "Criar convênio", body: "name, code, isActive" },
                      { method: "PATCH", path: "/convenios/:id", desc: "Atualizar convênio" },
                      { method: "DELETE", path: "/convenios/:id", desc: "Deletar convênio" },
                      { method: "GET", path: "/availability", desc: "Verificar disponibilidade", params: "?doctorId=ID&date=YYYY-MM-DD&duration=30" },
                      { method: "GET", path: "/waitlist", desc: "Listar fila de espera", params: "?doctorId=ID" },
                      { method: "POST", path: "/waitlist", desc: "Adicionar à fila", body: "patientName, phone, doctorId, specialty, preferredDays, preferredTimes" },
                      { method: "PATCH", path: "/waitlist/:id", desc: "Atualizar entrada" },
                      { method: "DELETE", path: "/waitlist/:id", desc: "Remover da fila" },
                      { method: "GET", path: "/dashboard", desc: "Estatísticas do dashboard" },
                      { method: "GET", path: "/payment-fees", desc: "Consultar taxas de pagamento" },
                      { method: "PUT", path: "/payment-fees", desc: "Atualizar taxas de pagamento" },
                      { method: "GET", path: "/schedules", desc: "Listar escalas de trabalho" },
                      { method: "POST", path: "/schedules", desc: "Criar escala" },
                      { method: "PATCH", path: "/schedules/:id", desc: "Atualizar escala" },
                      { method: "DELETE", path: "/schedules/:id", desc: "Deletar escala" },
                      { method: "GET", path: "/medications", desc: "Listar medicamentos", params: "?search=termo" },
                      { method: "POST", path: "/medications", desc: "Adicionar medicamento" },
                      { method: "GET", path: "/breaks", desc: "Listar intervalos", params: "?doctorId=ID&date=YYYY-MM-DD" },
                      { method: "POST", path: "/breaks", desc: "Criar intervalo" },
                      { method: "DELETE", path: "/breaks/:id", desc: "Deletar intervalo" },
                      { method: "GET", path: "/records/:appointmentId", desc: "Buscar prontuário por agendamento" },
                      { method: "POST", path: "/records", desc: "Criar prontuário" },
                      { method: "PATCH", path: "/records/:id", desc: "Atualizar prontuário" },
                    ].map((endpoint, idx) => (
                      <div key={idx} className="flex items-center gap-2 py-1.5" data-testid={`endpoint-${idx}`}>
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                          endpoint.method === "GET" ? "text-blue-600" :
                          endpoint.method === "POST" ? "text-green-600" :
                          endpoint.method === "PATCH" || endpoint.method === "PUT" ? "text-amber-600" :
                          "text-red-600"
                        }`}>
                          {endpoint.method}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1">
                            <code className="text-xs font-mono text-slate-700">{endpoint.path}</code>
                            <button onClick={() => copyToClipboard(`${window.location.origin}/api/v1${endpoint.path}`)} className="text-slate-400 hover:text-[#019da9]">
                              <Copy className="w-2.5 h-2.5" />
                            </button>
                          </div>
                          <p className="text-[10px] text-muted-foreground">{endpoint.desc}</p>
                          {endpoint.params && <p className="text-[10px] text-slate-400 font-mono">{endpoint.params}</p>}
                          {endpoint.body && <p className="text-[10px] text-slate-400">Body: {endpoint.body}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                  <details className="group/curl">
                    <summary className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer py-2 select-none list-none [&::-webkit-details-marker]:hidden">
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 transition-transform group-open/curl:rotate-90" />
                      Exemplo de uso (cURL)
                    </summary>
                    <div className="mt-2">
                      <div className="relative">
                        <pre className="text-[10px] bg-slate-900 text-green-400 p-3 rounded-lg overflow-x-auto font-mono whitespace-pre-wrap">{`curl -X GET "${window.location.origin}/api/v1/appointments?date=2025-01-20" \\
  -H "X-API-Key: vk_sua_chave_aqui"`}</pre>
                        <button
                          onClick={() => copyToClipboard(`curl -X GET "${window.location.origin}/api/v1/appointments?date=2025-01-20" \\\n  -H "X-API-Key: vk_sua_chave_aqui"`)}
                          className="absolute top-2 right-2 text-slate-400 hover:text-white"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </details>
                </div>
              </details>
            </div>
          </TabsContent>
        </Tabs>

        <div className="shrink-0 bg-white py-3 px-6 border-t flex gap-3">
          <Button
            data-testid="button-close-modal"
            variant="outline"
            className="flex-1 rounded-full"
            onClick={onClose}
            disabled={saving || saveSuccess}
          >
            Fechar
          </Button>
          <Button
            data-testid="button-save-config"
            className={`flex-1 rounded-full text-white transition-colors duration-300 ${
              saveSuccess
                ? "bg-green-600 hover:bg-green-600"
                : "bg-[#4a9f91] hover:bg-[#5cc4b3]"
            }`}
            onClick={handleSave}
            disabled={saving || saveSuccess}
          >
            <AnimatePresence mode="wait">
              {saveSuccess ? (
                <motion.span
                  key="success"
                  initial={{ opacity: 0, scale: 0.5 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.5 }}
                  className="flex items-center gap-1"
                >
                  <Check className="w-4 h-4" />
                  Salvo!
                </motion.span>
              ) : saving ? (
                <motion.span
                  key="saving"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex items-center gap-1"
                >
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Salvando...
                </motion.span>
              ) : (
                <motion.span
                  key="idle"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  Salvar Configurações
                </motion.span>
              )}
            </AnimatePresence>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

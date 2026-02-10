import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Eye, EyeOff, Wifi, WifiOff, Send, Loader2, Check } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface WhatsappConfig {
  apiUrl: string;
  accessToken: string;
  templateId: string;
  templateComponents: string;
  isActive: boolean;
  autoSendOnAvailability: boolean;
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

export function WhatsappConfigModal({ open, onClose }: WhatsappConfigModalProps) {
  const [config, setConfig] = useState<WhatsappConfig>({
    apiUrl: "https://api.vissmed.com/core/v2/api/chats/send-template",
    accessToken: "",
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
  });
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

  useEffect(() => {
    if (open) {
      setAccessTokenChanged(false);
      setSaveSuccess(false);
      loadConfig();
      loadMessages();
    }
  }, [open]);

  const loadConfig = async () => {
    try {
      const res = await fetch("/api/whatsapp/config", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        if (data) {
          const loadedToken = data.accessToken || "";
          setConfig({
            apiUrl: data.apiUrl || "https://api.vissmed.com/core/v2/api/chats/send-template",
            accessToken: loadedToken,
            templateId: data.templateId || "",
            templateComponents: data.templateComponents || "[]",
            isActive: data.isActive !== undefined ? data.isActive : true,
            autoSendOnAvailability: data.autoSendOnAvailability !== undefined ? data.autoSendOnAvailability : true,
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

  const handleSave = async () => {
    setSaving(true);
    setSaveSuccess(false);
    try {
      const payload: Record<string, unknown> = {
        apiUrl: config.apiUrl,
        templateId: config.templateId,
        templateComponents: config.templateComponents,
        isActive: config.isActive,
        autoSendOnAvailability: config.autoSendOnAvailability,
      };
      if (accessTokenChanged) {
        payload.accessToken = config.accessToken;
      } else {
        payload.accessToken = config.accessToken;
      }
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
        body: JSON.stringify({ phone: testPhone }),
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

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col overflow-hidden p-0 [&>button[class*='absolute']]:hidden" data-testid="modal-whatsapp-config">
        <DialogHeader className="shrink-0 px-6 pt-6 pb-2">
          <DialogTitle className="flex items-center justify-between text-[#004c48]" data-testid="text-modal-title">
            Configuração WhatsApp API
            <Badge
              data-testid="status-connection"
              className={`text-white ${connected ? "bg-green-600" : "bg-red-600"}`}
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
          <TabsList className="w-full shrink-0 mx-6" data-testid="tabs-whatsapp">
            <TabsTrigger value="config" data-testid="tab-config" className="flex-1">
              Configurações
            </TabsTrigger>
            <TabsTrigger value="messages" data-testid="tab-messages" className="flex-1">
              Histórico
            </TabsTrigger>
          </TabsList>

          <TabsContent value="config" className="flex-1 min-h-0 overflow-y-auto px-6 pb-6 space-y-4 mt-4">
            <div className="space-y-3">
              <div>
                <Label htmlFor="apiUrl">URL da API</Label>
                <Input
                  id="apiUrl"
                  data-testid="input-api-url"
                  placeholder="https://api.vissmed.com/core/v2/api/chats/send-template"
                  value={config.apiUrl}
                  onChange={(e) => setConfig({ ...config, apiUrl: e.target.value })}
                />
              </div>

              <div>
                <Label htmlFor="accessToken">Access Token</Label>
                <div className="relative">
                  <Input
                    id="accessToken"
                    data-testid="input-access-token"
                    type={showApiKey ? "text" : "password"}
                    placeholder="Seu access token"
                    value={config.accessToken}
                    onChange={(e) => { setConfig({ ...config, accessToken: e.target.value }); setAccessTokenChanged(true); }}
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
                <Label htmlFor="templateId">Template ID</Label>
                <Input
                  id="templateId"
                  data-testid="input-template-id"
                  placeholder="ID do template"
                  value={config.templateId}
                  onChange={(e) => setConfig({ ...config, templateId: e.target.value })}
                />
              </div>

              <div>
                <Label htmlFor="templateComponents">Variáveis do Template</Label>
                <textarea
                  id="templateComponents"
                  data-testid="input-template-components"
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring min-h-[120px] resize-y font-mono text-xs"
                  value={config.templateComponents}
                  onChange={(e) => setConfig({ ...config, templateComponents: e.target.value })}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  JSON das variáveis do template. Os valores são preenchidos automaticamente com os dados do paciente.
                </p>
              </div>

              <div className="flex items-center justify-between py-2">
                <Label htmlFor="isActive">Integração Ativa</Label>
                <Switch
                  id="isActive"
                  data-testid="switch-is-active"
                  checked={config.isActive}
                  onCheckedChange={(checked) => setConfig({ ...config, isActive: checked })}
                />
              </div>

              <div className="flex items-center justify-between py-2">
                <Label htmlFor="autoSendOnAvailability">Envio Automático ao Disponibilizar</Label>
                <Switch
                  id="autoSendOnAvailability"
                  data-testid="switch-auto-send"
                  checked={config.autoSendOnAvailability}
                  onCheckedChange={(checked) => setConfig({ ...config, autoSendOnAvailability: checked })}
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <Button
                data-testid="button-test-connection"
                variant="outline"
                onClick={handleTestConnection}
                disabled={testing}
              >
                {testing ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Wifi className="w-4 h-4 mr-1" />}
                Testar Conexão
              </Button>
            </div>

            <div className="border-t pt-3 space-y-2">
              <Label>Enviar Mensagem de Teste</Label>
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
                  onClick={handleSendTest}
                  disabled={sendingTest}
                >
                  {sendingTest ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Send className="w-4 h-4 mr-1" />}
                  Enviar
                </Button>
              </div>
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
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    data-testid={`message-item-${msg.id}`}
                    className="border rounded-lg p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-sm" data-testid={`text-phone-${msg.id}`}>
                        {msg.phone}
                      </span>
                      <Badge
                        data-testid={`status-message-${msg.id}`}
                        className={`text-white text-xs ${getStatusBadge(msg.status)}`}
                      >
                        {msg.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-2">{msg.message}</p>
                    <span className="text-xs text-muted-foreground">{formatDate(msg.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end pt-3">
              <Button
                data-testid="button-refresh-messages"
                variant="outline"
                size="sm"
                onClick={loadMessages}
                disabled={loadingMessages}
              >
                {loadingMessages && <Loader2 className="w-3 h-3 animate-spin mr-1" />}
                Atualizar
              </Button>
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
                : "bg-[#019da9] hover:bg-[#017d87]"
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

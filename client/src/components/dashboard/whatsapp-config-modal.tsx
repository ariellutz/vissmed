import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Eye, EyeOff, Wifi, WifiOff, Send, Loader2 } from "lucide-react";

interface WhatsappConfig {
  apiUrl: string;
  apiKey: string;
  instanceName: string;
  isActive: boolean;
  autoSendOnAvailability: boolean;
  messageTemplate: string;
  confirmationKeyword: string;
  rejectionKeyword: string;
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
    apiUrl: "",
    apiKey: "",
    instanceName: "",
    isActive: true,
    autoSendOnAvailability: true,
    messageTemplate: "",
    confirmationKeyword: "SIM",
    rejectionKeyword: "NÃO",
  });
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiKeyChanged, setApiKeyChanged] = useState(false);
  const [connected, setConnected] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testPhone, setTestPhone] = useState("");
  const [sendingTest, setSendingTest] = useState(false);
  const [messages, setMessages] = useState<WhatsappMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  useEffect(() => {
    if (open) {
      setApiKeyChanged(false);
      loadConfig();
      loadMessages();
    }
  }, [open]);

  const loadConfig = async () => {
    try {
      const res = await fetch("/api/whatsapp/config", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        const loadedApiKey = data.apiKey || "";
        setConfig({
          apiUrl: data.apiUrl || "",
          apiKey: loadedApiKey,
          instanceName: data.instanceName || "",
          isActive: data.isActive !== undefined ? data.isActive : true,
          autoSendOnAvailability: data.autoSendOnAvailability !== undefined ? data.autoSendOnAvailability : true,
          messageTemplate: data.messageTemplate || "",
          confirmationKeyword: data.confirmationKeyword || "SIM",
          rejectionKeyword: data.rejectionKeyword || "NÃO",
        });
        if (loadedApiKey.startsWith("••••••")) {
          setApiKeyChanged(false);
        }
      }
    } catch {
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
    try {
      const res = await fetch("/api/whatsapp/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          apiUrl: config.apiUrl,
          apiKey: config.apiKey,
          instanceName: config.instanceName,
          isActive: config.isActive,
          autoSendOnAvailability: config.autoSendOnAvailability,
          messageTemplate: config.messageTemplate,
          confirmationKeyword: config.confirmationKeyword,
          rejectionKeyword: config.rejectionKeyword,
        }),
      });
      if (res.ok) {
        toast.success("Configurações salvas com sucesso");
      } else {
        const err = await res.json();
        toast.error(err.message || "Erro ao salvar configurações");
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
      if (res.ok && data.connected) {
        setConnected(true);
        toast.success("Conexão estabelecida com sucesso");
      } else {
        setConnected(false);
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
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="modal-whatsapp-config">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3 text-[#004c48]" data-testid="text-modal-title">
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

        <Tabs defaultValue="config" className="w-full">
          <TabsList className="w-full" data-testid="tabs-whatsapp">
            <TabsTrigger value="config" data-testid="tab-config" className="flex-1">
              Configurações
            </TabsTrigger>
            <TabsTrigger value="messages" data-testid="tab-messages" className="flex-1">
              Histórico
            </TabsTrigger>
          </TabsList>

          <TabsContent value="config" className="space-y-4 mt-4">
            <div className="space-y-3">
              <div>
                <Label htmlFor="apiUrl">URL da API</Label>
                <Input
                  id="apiUrl"
                  data-testid="input-api-url"
                  placeholder="https://api.example.com"
                  value={config.apiUrl}
                  onChange={(e) => setConfig({ ...config, apiUrl: e.target.value })}
                />
              </div>

              <div>
                <Label htmlFor="apiKey">Chave da API</Label>
                <div className="relative">
                  <Input
                    id="apiKey"
                    data-testid="input-api-key"
                    type={showApiKey ? "text" : "password"}
                    placeholder="Sua chave de API"
                    value={config.apiKey}
                    onChange={(e) => { setConfig({ ...config, apiKey: e.target.value }); setApiKeyChanged(true); }}
                  />
                  <button
                    type="button"
                    data-testid="button-toggle-api-key"
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                  >
                    {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <Label htmlFor="instanceName">Nome da Instância</Label>
                <Input
                  id="instanceName"
                  data-testid="input-instance-name"
                  placeholder="minha-instancia"
                  value={config.instanceName}
                  onChange={(e) => setConfig({ ...config, instanceName: e.target.value })}
                />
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

              <div>
                <Label htmlFor="messageTemplate">Template da Mensagem</Label>
                <textarea
                  id="messageTemplate"
                  data-testid="input-message-template"
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring min-h-[100px] resize-y"
                  placeholder="Olá {nome}, sua consulta está agendada para {data} às {hora}."
                  value={config.messageTemplate}
                  onChange={(e) => setConfig({ ...config, messageTemplate: e.target.value })}
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Variáveis disponíveis: {"{nome}"}, {"{data}"}, {"{hora}"}, {"{medico}"}, {"{especialidade}"}, {"{clinica}"}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="confirmationKeyword">Palavra de Confirmação</Label>
                  <Input
                    id="confirmationKeyword"
                    data-testid="input-confirmation-keyword"
                    value={config.confirmationKeyword}
                    onChange={(e) => setConfig({ ...config, confirmationKeyword: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="rejectionKeyword">Palavra de Rejeição</Label>
                  <Input
                    id="rejectionKeyword"
                    data-testid="input-rejection-keyword"
                    value={config.rejectionKeyword}
                    onChange={(e) => setConfig({ ...config, rejectionKeyword: e.target.value })}
                  />
                </div>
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

            <div className="flex justify-end pt-2">
              <Button
                data-testid="button-save-config"
                onClick={handleSave}
                disabled={saving}
                className="bg-[#019da9] hover:bg-[#017d87] text-white"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin mr-1" />}
                Salvar Configurações
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="messages" className="mt-4">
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
      </DialogContent>
    </Dialog>
  );
}

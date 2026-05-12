import { useState, useEffect } from "react";
import logoVissmed from "@/assets/vissmed-pocket-logo.png";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Shield, Eye, EyeOff, ArrowLeft, Smartphone, KeyRound, CheckCircle2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";

export default function AuthPage() {
  const { login, isLoading } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  
  // Master login modal states
  const [masterModalOpen, setMasterModalOpen] = useState(false);
  const [masterUsername, setMasterUsername] = useState("");
  const [masterPassword, setMasterPassword] = useState("");
  const [showMasterPassword, setShowMasterPassword] = useState(false);
  const [isMasterLoading, setIsMasterLoading] = useState(false);

  // Password reset states
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetStep, setResetStep] = useState<1 | 2 | 3>(1);
  const [resetUsername, setResetUsername] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [maskedPhone, setMaskedPhone] = useState("");
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const closeResetModal = () => {
    setResetModalOpen(false);
    setResetStep(1);
    setResetUsername("");
    setResetCode("");
    setResetNewPassword("");
    setResetConfirmPassword("");
    setShowResetPassword(false);
    setMaskedPhone("");
    setCountdown(0);
  };

  const handleRequestCode = async () => {
    if (!resetUsername.trim()) {
      toast.error("Informe o nome de usuario");
      return;
    }
    setResetLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: resetUsername.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Erro ao solicitar codigo");
        return;
      }
      setMaskedPhone(data.maskedPhone || "");
      setResetStep(2);
      setCountdown(60);
      toast.success("Codigo enviado via WhatsApp!");
    } catch {
      toast.error("Erro ao conectar com o servidor");
    } finally {
      setResetLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    if (!resetCode.trim() || resetCode.trim().length !== 6) {
      toast.error("Informe o codigo de 6 digitos");
      return;
    }
    setResetLoading(true);
    try {
      const res = await fetch("/api/auth/verify-reset-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: resetUsername.trim(), code: resetCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Codigo invalido");
        return;
      }
      setResetStep(3);
    } catch {
      toast.error("Erro ao conectar com o servidor");
    } finally {
      setResetLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!resetNewPassword || resetNewPassword.length < 4) {
      toast.error("A senha deve ter pelo menos 4 caracteres");
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      toast.error("As senhas nao coincidem");
      return;
    }
    setResetLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: resetUsername.trim(),
          code: resetCode.trim(),
          newPassword: resetNewPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Erro ao redefinir senha");
        return;
      }
      toast.success("Senha redefinida com sucesso!");
      closeResetModal();
    } catch {
      toast.error("Erro ao conectar com o servidor");
    } finally {
      setResetLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (countdown > 0) return;
    await handleRequestCode();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await login(username, password);
  };

  const handleMasterLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!masterUsername || !masterPassword) {
      toast.error("Preencha todos os campos");
      return;
    }
    
    setIsMasterLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username: masterUsername, password: masterPassword }),
      });

      if (response.ok) {
        const userData = await response.json();
        if (userData.role !== "master") {
          await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
          toast.error("Acesso negado. Este login é exclusivo para usuários master.");
          return;
        }
        window.location.href = "/master/dashboard";
      } else {
        let serverMessage = "Credenciais inválidas";
        try {
          const data = await response.json();
          if (data?.error) serverMessage = data.error;
        } catch {}
        toast.error(serverMessage);
      }
    } catch (error) {
      toast.error("Erro ao conectar com o servidor");
    } finally {
      setIsMasterLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex bg-background">
      <div className="hidden md:flex w-1/2 bg-[#4a9f91] relative overflow-hidden items-center justify-center">
        <div className="absolute inset-0 bg-[url('/login-bg.jpg')] bg-cover bg-center opacity-20 mix-blend-overlay"></div>
        <div className="absolute inset-0 bg-gradient-to-tr from-black/20 to-transparent"></div>
        
        <div className="relative z-10 text-white max-w-lg px-12">
            <h1 className="font-heading text-5xl font-bold mb-6 leading-tight">
                Gestao medica <br/>
                <span className="text-[#f8fafc]">reimaginada.</span>
            </h1>
            <p className="text-lg text-slate-200 leading-relaxed">
                Simplifique o dia a dia da sua clinica com a Vissmed. 
                Tecnologia, seguranca e eficiencia em um so lugar.
            </p>
        </div>
      </div>
      <div className="w-full md:w-1/2 flex items-center justify-center p-8 relative" style={{ backgroundImage: "url('/auth-bg-right.jpg')", backgroundSize: 'cover', backgroundPosition: 'center' }}>
        <div className="absolute inset-0 bg-white/70 backdrop-blur-[2px]" />
        <div className="w-full max-w-md space-y-8 animate-in fade-in slide-in-from-right-8 duration-700 relative z-10">
          <div className="text-center md:text-left">
            <img src={logoVissmed} alt="Vissmed" className="h-16 w-auto object-contain mb-4 mx-auto" style={{ filter: 'invert(55%) sepia(30%) saturate(600%) hue-rotate(130deg) brightness(95%) contrast(90%)' }} />
            <p className="text-muted-foreground text-center text-[12px]">
              Acesse sua conta para gerenciar sua clinica.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="username">Usuario</Label>
                <Input
                  id="username"
                  placeholder="admin"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="h-11 bg-white rounded-full"
                  required
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <Label htmlFor="password">Senha</Label>
                    <button type="button" onClick={() => setResetModalOpen(true)} className="text-xs text-[#4a9f91] font-medium hover:underline" data-testid="link-forgot-password">Esqueceu a senha?</button>
                </div>
                <Input
                  id="password"
                  type="password"
                  placeholder="********"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 bg-white rounded-full"
                  required
                />
              </div>
            </div>

            <Button 
                type="submit" 
                className="w-full h-11 text-base font-medium shadow-lg shadow-[#4a9f91]/20 transition-all hover:shadow-[#4a9f91]/30 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]" 
                disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Entrando...
                </>
              ) : (
                "Entrar na Plataforma"
              )}
            </Button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <button 
                  type="button"
                  onClick={() => setMasterModalOpen(true)}
                  className="bg-background px-2 text-muted-foreground hover:text-[#4a9f91] transition-colors cursor-pointer"
                >
                  Painel admin
                </button>
            </div>
          </div>
        </div>
      </div>
      {/* Master Login Modal */}
      <Dialog open={masterModalOpen} onOpenChange={(open) => {
        setMasterModalOpen(open);
        if (!open) {
          setMasterUsername("");
          setMasterPassword("");
          setShowMasterPassword(false);
        }
      }}>
        <DialogContent
          className="md:max-w-[400px] rounded-3xl p-0 [&>button]:hidden overflow-hidden gap-0 border-0"
          onInteractOutside={(e) => {
            const target = (e.detail?.originalEvent?.target ?? e.target) as HTMLElement | null;
            if (target?.closest('[data-sonner-toaster], [data-sonner-toast], [data-sonner-toast] *')) {
              e.preventDefault();
            }
          }}
          onPointerDownOutside={(e) => {
            const target = (e.detail?.originalEvent?.target ?? e.target) as HTMLElement | null;
            if (target?.closest('[data-sonner-toaster], [data-sonner-toast], [data-sonner-toast] *')) {
              e.preventDefault();
            }
          }}
          onFocusOutside={(e) => {
            const target = (e.detail?.originalEvent?.target ?? e.target) as HTMLElement | null;
            if (target?.closest('[data-sonner-toaster], [data-sonner-toast]')) {
              e.preventDefault();
            }
          }}
        >
          <div className="flex flex-col">
            <div className="relative bg-gradient-to-br from-[#4a9f91] to-[#3d8a7e] p-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center">
                  <Shield className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">Acesso Master</h2>
                  <p className="text-white/70 text-sm">Painel administrativo Vissmed</p>
                </div>
              </div>
            </div>

            <form onSubmit={handleMasterLogin} className="p-6 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="masterUsername" className="text-sm font-medium text-slate-700">
                  Usuário Master
                </Label>
                <Input
                  id="masterUsername"
                  type="text"
                  value={masterUsername}
                  onChange={(e) => setMasterUsername(e.target.value)}
                  placeholder="Digite o usuário master"
                  className="rounded-full"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="masterPassword" className="text-sm font-medium text-slate-700">
                  Senha
                </Label>
                <div className="relative">
                  <Input
                    id="masterPassword"
                    type={showMasterPassword ? 'text' : 'password'}
                    value={masterPassword}
                    onChange={(e) => setMasterPassword(e.target.value)}
                    placeholder="Digite a senha"
                    className="pr-10 rounded-full"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full"
                    onClick={() => setShowMasterPassword(!showMasterPassword)}
                  >
                    {showMasterPassword ? <EyeOff className="h-4 w-4 text-slate-400" /> : <Eye className="h-4 w-4 text-slate-400" />}
                  </Button>
                </div>
              </div>

              <DialogFooter className="flex gap-3 md:flex-row pt-4">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 rounded-full"
                  onClick={() => setMasterModalOpen(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  className="flex-1 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]"
                  disabled={isMasterLoading}
                >
                  {isMasterLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Entrando...
                    </>
                  ) : (
                    "Acessar"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={resetModalOpen} onOpenChange={(open) => !open && closeResetModal()}>
        <DialogContent className="md:max-w-[420px] rounded-3xl p-0 [&>button]:hidden overflow-hidden gap-0 border-0" data-testid="modal-reset-password">
          <div className="flex flex-col">
            <div className="relative bg-gradient-to-br from-[#4a9f91] to-[#3d8a7e] p-6">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center">
                  {resetStep === 1 && <Smartphone className="h-6 w-6 text-white" />}
                  {resetStep === 2 && <KeyRound className="h-6 w-6 text-white" />}
                  {resetStep === 3 && <CheckCircle2 className="h-6 w-6 text-white" />}
                </div>
                <div>
                  <DialogTitle className="text-xl font-bold text-white">Recuperar Senha</DialogTitle>
                  <DialogDescription className="text-white/70 text-sm">
                    {resetStep === 1 && "Informe seu usuario"}
                    {resetStep === 2 && "Digite o codigo recebido"}
                    {resetStep === 3 && "Defina sua nova senha"}
                  </DialogDescription>
                </div>
              </div>
              <div className="flex gap-1.5 mt-4">
                {[1, 2, 3].map((s) => (
                  <div key={s} className={`h-1 flex-1 rounded-full transition-colors ${s <= resetStep ? "bg-white" : "bg-white/30"}`} />
                ))}
              </div>
            </div>

            <div className="p-6 space-y-4">
              {resetStep === 1 && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="resetUsername" className="text-sm font-medium text-slate-700">
                      Nome de Usuario
                    </Label>
                    <Input
                      id="resetUsername"
                      data-testid="input-reset-username"
                      value={resetUsername}
                      onChange={(e) => setResetUsername(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleRequestCode()}
                      placeholder="Digite seu usuario"
                      className="rounded-full"
                    />
                    <p className="text-xs text-muted-foreground">
                      Um codigo de 6 digitos sera enviado para o WhatsApp cadastrado.
                    </p>
                  </div>
                  <DialogFooter className="flex gap-3 md:flex-row pt-2">
                    <Button type="button" variant="outline" className="flex-1 rounded-full" onClick={closeResetModal}>
                      Cancelar
                    </Button>
                    <Button
                      type="button"
                      data-testid="button-request-code"
                      className="flex-1 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]"
                      onClick={handleRequestCode}
                      disabled={resetLoading}
                    >
                      {resetLoading ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
                      Enviar Codigo
                    </Button>
                  </DialogFooter>
                </>
              )}

              {resetStep === 2 && (
                <>
                  <div className="text-center space-y-2">
                    <p className="text-sm text-slate-600">
                      Codigo enviado para o WhatsApp
                    </p>
                    <p className="text-lg font-semibold text-[#4a9f91]" data-testid="text-masked-phone">{maskedPhone}</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="resetCode" className="text-sm font-medium text-slate-700">
                      Codigo de Verificacao
                    </Label>
                    <Input
                      id="resetCode"
                      data-testid="input-reset-code"
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      onKeyDown={(e) => e.key === "Enter" && handleVerifyCode()}
                      placeholder="000000"
                      className="rounded-full text-center text-xl tracking-[0.5em] font-mono"
                      maxLength={6}
                    />
                  </div>
                  <div className="text-center">
                    {countdown > 0 ? (
                      <p className="text-xs text-muted-foreground">
                        Reenviar em <span className="font-medium text-[#4a9f91]">{countdown}s</span>
                      </p>
                    ) : (
                      <button
                        type="button"
                        data-testid="button-resend-code"
                        onClick={handleResendCode}
                        className="text-xs text-[#4a9f91] font-medium hover:underline"
                      >
                        Reenviar codigo
                      </button>
                    )}
                  </div>
                  <DialogFooter className="flex gap-3 md:flex-row pt-2">
                    <Button type="button" variant="outline" className="flex-1 rounded-full" onClick={() => setResetStep(1)}>
                      <ArrowLeft className="h-4 w-4 mr-1" />
                      Voltar
                    </Button>
                    <Button
                      type="button"
                      data-testid="button-verify-code"
                      className="flex-1 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]"
                      onClick={handleVerifyCode}
                      disabled={resetLoading || resetCode.length !== 6}
                    >
                      {resetLoading ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
                      Verificar
                    </Button>
                  </DialogFooter>
                </>
              )}

              {resetStep === 3 && (
                <>
                  <div className="space-y-3">
                    <div className="space-y-2">
                      <Label htmlFor="resetNewPassword" className="text-sm font-medium text-slate-700">
                        Nova Senha
                      </Label>
                      <div className="relative">
                        <Input
                          id="resetNewPassword"
                          data-testid="input-reset-new-password"
                          type={showResetPassword ? "text" : "password"}
                          value={resetNewPassword}
                          onChange={(e) => setResetNewPassword(e.target.value)}
                          placeholder="Digite a nova senha"
                          className="pr-10 rounded-full"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 rounded-full"
                          onClick={() => setShowResetPassword(!showResetPassword)}
                        >
                          {showResetPassword ? <EyeOff className="h-4 w-4 text-slate-400" /> : <Eye className="h-4 w-4 text-slate-400" />}
                        </Button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="resetConfirmPassword" className="text-sm font-medium text-slate-700">
                        Confirmar Nova Senha
                      </Label>
                      <Input
                        id="resetConfirmPassword"
                        data-testid="input-reset-confirm-password"
                        type={showResetPassword ? "text" : "password"}
                        value={resetConfirmPassword}
                        onChange={(e) => setResetConfirmPassword(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleResetPassword()}
                        placeholder="Repita a nova senha"
                        className="rounded-full"
                      />
                    </div>
                  </div>
                  <DialogFooter className="flex gap-3 md:flex-row pt-2">
                    <Button type="button" variant="outline" className="flex-1 rounded-full" onClick={closeResetModal}>
                      Cancelar
                    </Button>
                    <Button
                      type="button"
                      data-testid="button-reset-password"
                      className="flex-1 rounded-full bg-[#4a9f91] hover:bg-[#5cc4b3]"
                      onClick={handleResetPassword}
                      disabled={resetLoading || !resetNewPassword || !resetConfirmPassword}
                    >
                      {resetLoading ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
                      Redefinir Senha
                    </Button>
                  </DialogFooter>
                </>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

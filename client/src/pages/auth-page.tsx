import { useState } from "react";
import logoVissmed from "@/assets/vissmed-pocket-logo.png";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Shield, Eye, EyeOff } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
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
        toast.error("Credenciais inválidas");
      }
    } catch (error) {
      toast.error("Erro ao conectar com o servidor");
    } finally {
      setIsMasterLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex bg-background">
      <div className="hidden lg:flex w-1/2 bg-[#4a9f91] relative overflow-hidden items-center justify-center">
        <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?q=80&w=2070&auto=format&fit=crop')] bg-cover bg-center opacity-10 mix-blend-overlay"></div>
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
      <div className="w-full lg:w-1/2 flex items-center justify-center p-8 relative" style={{ backgroundImage: "url('/auth-bg.jpg')", backgroundSize: 'cover', backgroundPosition: 'center' }}>
        <div className="absolute inset-0 bg-white/70 backdrop-blur-[2px]" />
        <div className="w-full max-w-md space-y-8 animate-in fade-in slide-in-from-right-8 duration-700 relative z-10">
          <div className="text-center lg:text-left">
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
                    <a href="#" className="text-xs text-[#4a9f91] font-medium hover:underline">Esqueceu a senha?</a>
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
        <DialogContent className="sm:max-w-[400px] rounded-3xl p-0 [&>button]:hidden overflow-hidden gap-0 border-0">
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

              <DialogFooter className="flex gap-3 sm:flex-row pt-4">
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
    </div>
  );
}

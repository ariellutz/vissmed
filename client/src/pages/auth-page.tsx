import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";

export default function AuthPage() {
  const { login, register, isLoading } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [isFirstUser, setIsFirstUser] = useState(false);
  const [checkingUsers, setCheckingUsers] = useState(true);

  useEffect(() => {
    checkFirstUser();
  }, []);

  const checkFirstUser = async () => {
    try {
      const response = await fetch("/api/auth/me");
      if (response.status === 401) {
        const usersCheck = await fetch("/api/team");
        const team = await usersCheck.json();
        setIsFirstUser(team.length === 0);
      }
    } catch (error) {
      console.error("Error checking users:", error);
    } finally {
      setCheckingUsers(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isFirstUser) {
      await register(username, password, name);
    } else {
      await login(username, password);
    }
  };

  if (checkingUsers) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#17a2b8]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full flex bg-background">
      <div className="hidden lg:flex w-1/2 bg-[#17a2b8] relative overflow-hidden items-center justify-center">
        <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?q=80&w=2070&auto=format&fit=crop')] bg-cover bg-center opacity-10 mix-blend-overlay"></div>
        <div className="absolute inset-0 bg-gradient-to-tr from-black/20 to-transparent"></div>
        
        <div className="relative z-10 text-white max-w-lg px-12">
            <h1 className="font-heading text-5xl font-bold mb-6 leading-tight">
                Gestao medica <br/>
                <span className="text-cyan-200">reimaginada.</span>
            </h1>
            <p className="text-lg text-slate-200 leading-relaxed">
                Simplifique o dia a dia da sua clinica com a Vissmed. 
                Tecnologia, seguranca e eficiencia em um so lugar.
            </p>
        </div>
      </div>

      <div className="w-full lg:w-1/2 flex items-center justify-center p-8 bg-background">
        <div className="w-full max-w-md space-y-8 animate-in fade-in slide-in-from-right-8 duration-700">
          <div className="text-center lg:text-left">
            <h2 className="font-heading text-3xl font-bold text-foreground">
              {isFirstUser ? "Criar conta inicial" : "Bem-vindo de volta"}
            </h2>
            <p className="text-muted-foreground mt-2">
              {isFirstUser 
                ? "Configure sua conta de administrador para comecar." 
                : "Acesse sua conta para gerenciar sua clinica."}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-4">
              {isFirstUser && (
                <div className="space-y-2">
                  <Label htmlFor="name">Nome completo</Label>
                  <Input
                    id="name"
                    placeholder="Seu nome"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-11 bg-white rounded-full"
                    required
                  />
                </div>
              )}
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
                    {!isFirstUser && (
                      <a href="#" className="text-xs text-[#17a2b8] font-medium hover:underline">Esqueceu a senha?</a>
                    )}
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
                className="w-full h-11 text-base font-medium shadow-lg shadow-[#17a2b8]/20 transition-all hover:shadow-[#17a2b8]/30 rounded-full bg-[#17a2b8] hover:bg-[#138496]" 
                disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {isFirstUser ? "Criando conta..." : "Entrando..."}
                </>
              ) : (
                isFirstUser ? "Criar Conta" : "Entrar na Plataforma"
              )}
            </Button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">
                Vissmed Health Tech
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

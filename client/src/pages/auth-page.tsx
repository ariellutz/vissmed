import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Stethoscope } from "lucide-react";
import logoUrl from "@assets/generated_images/minimalist_abstract_medical_logo_with_v_shape.png";

export default function AuthPage() {
  const { login, isLoading } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await login(username, password);
  };

  return (
    <div className="min-h-screen w-full flex bg-background">
      {/* Left Panel - Visual */}
      <div className="hidden lg:flex w-1/2 bg-slate-900 relative overflow-hidden items-center justify-center">
        <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?q=80&w=2070&auto=format&fit=crop')] bg-cover bg-center opacity-20 mix-blend-overlay"></div>
        <div className="absolute inset-0 bg-gradient-to-tr from-primary/90 to-primary/40 mix-blend-multiply"></div>
        
        <div className="relative z-10 text-white max-w-lg px-12">
            <div className="h-16 w-16 bg-white/10 backdrop-blur-sm rounded-xl flex items-center justify-center mb-8 border border-white/20">
                <img src={logoUrl} alt="Logo" className="h-10 w-10 brightness-0 invert" />
            </div>
            <h1 className="font-heading text-5xl font-bold mb-6 leading-tight">
                Gestão médica <br/>
                <span className="text-secondary">reimaginada.</span>
            </h1>
            <p className="text-lg text-slate-300 leading-relaxed">
                Simplifique o dia a dia da sua clínica com a Vissmed. 
                Tecnologia, segurança e eficiência em um só lugar.
            </p>
        </div>
      </div>

      {/* Right Panel - Login Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-8 bg-background">
        <div className="w-full max-w-md space-y-8 animate-in fade-in slide-in-from-right-8 duration-700">
          <div className="text-center lg:text-left">
            <div className="h-12 w-12 bg-primary/10 rounded-lg flex items-center justify-center mx-auto lg:mx-0 mb-6 lg:hidden">
               <img src={logoUrl} alt="Logo" className="h-8 w-8" />
            </div>
            <h2 className="font-heading text-3xl font-bold text-foreground">Bem-vindo de volta</h2>
            <p className="text-muted-foreground mt-2">
              Acesse sua conta para gerenciar sua clínica.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="username">Usuário</Label>
                <Input
                  id="username"
                  placeholder="admin"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="h-11 bg-white"
                  required
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <Label htmlFor="password">Senha</Label>
                    <a href="#" className="text-xs text-primary font-medium hover:underline">Esqueceu a senha?</a>
                </div>
                <Input
                  id="password"
                  type="password"
                  placeholder="admin"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 bg-white"
                  required
                />
              </div>
            </div>

            <Button 
                type="submit" 
                className="w-full h-11 text-base font-medium shadow-lg shadow-primary/20 transition-all hover:shadow-primary/30" 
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

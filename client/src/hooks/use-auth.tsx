import { createContext, ReactNode, useContext, useState } from "react";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";

type User = {
  id: string;
  username: string;
  role: "admin" | "user" | "master";
  name: string;
};

type AuthContextType = {
  user: User | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(false); // Mock loading
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const login = async (username: string, password: string) => {
    setIsLoading(true);
    // Mock API delay
    await new Promise((resolve) => setTimeout(resolve, 1000));

    if (username === "admin" && password === "admin") {
      setUser({
        id: "1",
        username: "admin",
        role: "admin",
        name: "Dr. Administrador",
      });
      toast({
        title: "Login realizado com sucesso",
        description: "Bem-vindo ao Vissmed.",
      });
      setLocation("/dashboard");
    } else {
      toast({
        variant: "destructive",
        title: "Erro de autenticação",
        description: "Usuário ou senha incorretos.",
      });
    }
    setIsLoading(false);
  };

  const logout = () => {
    setUser(null);
    setLocation("/auth");
    toast({
      description: "Você saiu do sistema.",
    });
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

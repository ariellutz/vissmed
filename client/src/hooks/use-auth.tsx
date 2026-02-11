import { createContext, ReactNode, useContext, useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";

type User = {
  id: string;
  username: string;
  role: "admin" | "user" | "master" | "doctor" | "recepcao" | "gerente";
  name: string;
  teamMemberId?: string;
  avatar?: string;
  clinicId?: string;
  clinicName?: string;
};

type AuthContextType = {
  user: User | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  register: (username: string, password: string, name: string) => Promise<void>;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const response = await fetch("/api/auth/me", {
        credentials: "include",
      });
      if (response.ok) {
        const userData = await response.json();
        setUser(userData);
      } else if (response.status === 403) {
        const error = await response.json();
        if (error.clinicSuspended || error.clinicCancelled) {
          setUser(null);
          toast({
            variant: "destructive",
            title: error.error,
            description: error.message,
          });
          setLocation("/auth");
        }
      }
    } catch (error) {
      console.error("Auth check failed:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const refreshUser = async () => {
    try {
      const response = await fetch("/api/auth/me", {
        credentials: "include",
      });
      if (response.ok) {
        const userData = await response.json();
        setUser(userData);
      }
    } catch (error) {
      console.error("Refresh user failed:", error);
    }
  };

  const login = async (username: string, password: string) => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username, password }),
      });

      if (response.ok) {
        const userData = await response.json();
        setUser(userData);
        if (userData.role === "master") {
          setLocation("/master/dashboard");
        } else {
          setLocation("/dashboard");
        }
      } else {
        const error = await response.json();
        toast({
          variant: "destructive",
          title: error.error || "Erro de autenticação",
          description: error.message || "Usuário ou senha incorretos.",
        });
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Erro",
        description: "Erro ao conectar com o servidor.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (username: string, password: string, name: string) => {
    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username, password, name }),
      });

      if (response.ok) {
        const userData = await response.json();
        setUser(userData);
        if (userData.role === "master") {
          setLocation("/master/dashboard");
        } else {
          setLocation("/dashboard");
        }
      } else {
        const error = await response.json();
        toast({
          variant: "destructive",
          title: "Erro ao registrar",
          description: error.error || "Nao foi possivel criar a conta.",
        });
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Erro",
        description: "Erro ao conectar com o servidor.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      // Clear ALL cached data to prevent cross-tenant data leaks
      queryClient.clear();
      setUser(null);
      setLocation("/auth");
    }
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout, register, refreshUser }}>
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

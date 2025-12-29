import { useState, useMemo } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import {
  LogOut,
  Settings,
  User as UserIcon,
  Bell,
  Search,
  ArrowLeft,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";
import { useQuery } from "@tanstack/react-query";
import type { TeamMember } from "@shared/schema";

interface AdminLayoutProps {
  children: React.ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  const { user, logout } = useAuth();
  const isMobile = useIsMobile();
  const [location, setLocation] = useLocation();

  // Fetch team members to get doctor's avatar
  const { data: teamMembers = [] } = useQuery<TeamMember[]>({
    queryKey: ['team'],
    queryFn: async () => {
      const response = await fetch('/api/team');
      if (!response.ok) return [];
      return response.json();
    },
    enabled: user?.role === 'doctor' && !!user?.teamMemberId,
  });

  // Get user's avatar (from teamMember if doctor)
  const userAvatar = useMemo(() => {
    if (user?.role === 'doctor' && user?.teamMemberId && teamMembers.length > 0) {
      const doctorMember = teamMembers.find(m => m.id === user.teamMemberId);
      return doctorMember?.avatar || '';
    }
    return '';
  }, [user, teamMembers]);

  return (
    <div className="min-h-screen bg-background relative overflow-x-hidden flex flex-col">
      {/* Background Ambient Layer */}
      <div className="fixed inset-0 pointer-events-none z-0">
         <div className="absolute top-0 left-0 w-full h-96 bg-gradient-to-b from-primary/5 to-transparent" />
         <div className="absolute -top-[20%] -right-[10%] w-[50vw] h-[50vw] rounded-full bg-primary/5 blur-[120px]" />
         <div className="absolute top-[40%] -left-[10%] w-[40vw] h-[40vw] rounded-full bg-secondary/5 blur-[100px]" />
      </div>

      {/* Glass Header */}
      <header className="fixed top-0 left-0 right-0 h-20 z-50 px-8 flex items-center justify-between bg-white/95 backdrop-blur-sm border-b border-gray-200 shadow-sm">
        {/* Logo Area or Back Button */}
        <div className="flex items-center gap-4">
            {location !== "/dashboard" && (
                <Button 
                    variant="secondary" 
                    size="icon" 
                    onClick={() => setLocation("/dashboard")}
                    className="rounded-full bg-white/80 hover:bg-white text-cyan-700 shadow-sm mr-2 border border-cyan-100"
                >
                    <ArrowLeft className="h-5 w-5" />
                </Button>
            )}
             <img src="/assets/vissmed-logo.png" alt="Vissmed" className="h-5 md:h-6 w-auto object-contain" />
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="rounded-full hover:bg-white/50 text-muted-foreground relative">
                <Bell className="h-5 w-5" />
                <span className="absolute top-2 right-2 h-2 w-2 bg-destructive rounded-full border-2 border-background" />
            </Button>

            <div className="h-8 w-px bg-border/50 mx-0.5" />

            {/* Desktop User Menu - Modal */}
            {!isMobile && (
                <Dialog>
                    <DialogTrigger asChild>
                        <Button variant="ghost" className="relative h-10 w-10 rounded-full p-0 overflow-hidden ring-2 ring-transparent hover:ring-primary/20 transition-all">
                            <Avatar className="h-full w-full">
                                <AvatarImage src={userAvatar} className="object-cover" />
                                <AvatarFallback className="bg-gradient-to-br from-primary to-primary/80 text-white font-bold">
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
                                        {user?.role === 'admin' ? 'Administrador' : user?.role === 'doctor' ? 'Médico' : 'Usuário'}
                                    </p>
                                </div>
                             </div>

                             {/* Menu Items */}
                             <div className="flex-1 px-6 py-6 flex flex-col gap-2">
                                <Button variant="ghost" className="w-full justify-start h-12 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-full transition-colors">
                                    <UserIcon className="h-4 w-4 mr-3 text-slate-400" />
                                    Perfil
                                </Button>
                                <Button variant="ghost" className="w-full justify-start h-12 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-full transition-colors">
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
                    <SheetContent side="right" className="w-[75%] sm:w-[400px] p-0 border-l border-border bg-white shadow-2xl">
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
                                        {user?.role === 'admin' ? 'Administrador' : user?.role === 'doctor' ? 'Médico' : 'Usuário'}
                                    </p>
                                </div>
                             </div>

                             {/* Menu Items */}
                             <div className="flex-1 px-4 py-6 flex flex-col gap-2">
                                <Button variant="ghost" className="w-full justify-start h-12 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-full transition-colors">
                                    <UserIcon className="h-4 w-4 mr-3 text-slate-400" />
                                    Perfil
                                </Button>
                                <Button variant="ghost" className="w-full justify-start h-12 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-full transition-colors">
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
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 relative z-10 pt-20">
        <div className="w-full min-h-full animate-in fade-in duration-700">
            {children}
        </div>
      </main>
    </div>
  );
}

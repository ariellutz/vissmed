import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import {
  LogOut,
  Settings,
  User as UserIcon,
  Bell,
  Search,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useIsMobile } from "@/hooks/use-mobile";

interface AdminLayoutProps {
  children: React.ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  const { user, logout } = useAuth();
  const isMobile = useIsMobile();

  return (
    <div className="min-h-screen bg-background relative overflow-hidden flex flex-col">
      {/* Background Ambient Layer */}
      <div className="fixed inset-0 pointer-events-none z-0">
         <div className="absolute top-0 left-0 w-full h-96 bg-gradient-to-b from-primary/5 to-transparent" />
         <div className="absolute -top-[20%] -right-[10%] w-[50vw] h-[50vw] rounded-full bg-primary/5 blur-[120px]" />
         <div className="absolute top-[40%] -left-[10%] w-[40vw] h-[40vw] rounded-full bg-secondary/5 blur-[100px]" />
      </div>

      {/* Glass Header */}
      <header className="fixed top-0 left-0 right-0 h-20 z-50 px-8 flex items-center justify-between">
        {/* Logo Area */}
        <div className="flex items-center">
             <img src="/assets/vissmed-logo.png" alt="Vissmed" className="h-6 md:h-8 w-auto object-contain" />
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="hidden md:flex rounded-full hover:bg-white/50 text-muted-foreground">
                <Search className="h-5 w-5" />
            </Button>
            <Button variant="ghost" size="icon" className="rounded-full hover:bg-white/50 text-muted-foreground relative">
                <Bell className="h-5 w-5" />
                <span className="absolute top-2 right-2 h-2 w-2 bg-destructive rounded-full border-2 border-background" />
            </Button>

            <div className="h-8 w-px bg-border/50 mx-0.5" />

            {/* Desktop User Menu */}
            {!isMobile && (
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="relative h-10 w-10 rounded-full p-0 overflow-hidden ring-2 ring-transparent hover:ring-primary/20 transition-all">
                            <Avatar className="h-full w-full">
                                <AvatarImage src="" />
                                <AvatarFallback className="bg-gradient-to-br from-primary to-primary/80 text-white font-bold">
                                    {user?.name?.charAt(0) || "A"}
                                </AvatarFallback>
                            </Avatar>
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="w-56" align="end" forceMount>
                        <DropdownMenuLabel className="font-normal">
                            <div className="flex flex-col space-y-1">
                                <p className="text-sm font-medium leading-none">{user?.name}</p>
                                <p className="text-xs leading-none text-muted-foreground">{user?.role === 'admin' ? 'Administrador' : 'Usuário'}</p>
                            </div>
                        </DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="cursor-pointer">
                            <UserIcon className="mr-2 h-4 w-4" />
                            <span>Perfil</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem className="cursor-pointer">
                            <Settings className="mr-2 h-4 w-4" />
                            <span>Configurações</span>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="cursor-pointer text-destructive focus:text-destructive" onClick={logout}>
                            <LogOut className="mr-2 h-4 w-4" />
                            <span>Sair</span>
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            )}

            {/* Mobile User Menu - Full Side Sheet */}
            {isMobile && (
                <Sheet>
                    <SheetTrigger asChild>
                        <Button variant="ghost" className="relative h-10 w-10 rounded-full p-0 overflow-hidden ring-2 ring-transparent hover:ring-primary/20 transition-all">
                            <Avatar className="h-full w-full">
                                <AvatarImage src="" />
                                <AvatarFallback className="bg-gradient-to-br from-primary to-primary/80 text-white font-bold">
                                    {user?.name?.charAt(0) || "A"}
                                </AvatarFallback>
                            </Avatar>
                        </Button>
                    </SheetTrigger>
                    <SheetContent side="right" className="w-full sm:w-[350px] p-0 border-l border-white/10 bg-[#0a192f]/95 backdrop-blur-xl">
                         <div className="flex flex-col h-full">
                             {/* Sheet Header Profile Section */}
                             <div className="p-8 pb-10 bg-gradient-to-b from-cyan-950/50 to-transparent border-b border-cyan-500/10 relative overflow-hidden">
                                <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/20 blur-[60px] rounded-full" />
                                <div className="relative z-10 flex flex-col items-center text-center">
                                    <Avatar className="h-24 w-24 mb-4 ring-4 ring-cyan-500/20 shadow-[0_0_30px_rgba(6,182,212,0.3)]">
                                        <AvatarImage src="" />
                                        <AvatarFallback className="bg-gradient-to-br from-cyan-500 to-blue-600 text-3xl font-bold text-white">
                                            {user?.name?.charAt(0) || "A"}
                                        </AvatarFallback>
                                    </Avatar>
                                    <h2 className="text-2xl font-heading font-bold text-white mb-1">{user?.name}</h2>
                                    <p className="text-cyan-400 font-medium text-sm tracking-wide uppercase bg-cyan-950/50 px-3 py-1 rounded-full border border-cyan-500/20">
                                        {user?.role === 'admin' ? 'Administrador' : 'Usuário'}
                                    </p>
                                </div>
                             </div>

                             {/* Menu Items */}
                             <div className="flex-1 px-6 py-8 flex flex-col gap-2">
                                <Button variant="ghost" className="w-full justify-start h-14 text-lg font-medium text-cyan-100 hover:text-white hover:bg-cyan-500/10 rounded-xl transition-all group">
                                    <div className="w-10 h-10 rounded-lg bg-cyan-900/30 flex items-center justify-center mr-4 group-hover:bg-cyan-500/20 transition-colors">
                                        <UserIcon className="h-5 w-5 text-cyan-400" />
                                    </div>
                                    Perfil
                                </Button>
                                <Button variant="ghost" className="w-full justify-start h-14 text-lg font-medium text-cyan-100 hover:text-white hover:bg-cyan-500/10 rounded-xl transition-all group">
                                    <div className="w-10 h-10 rounded-lg bg-cyan-900/30 flex items-center justify-center mr-4 group-hover:bg-cyan-500/20 transition-colors">
                                        <Settings className="h-5 w-5 text-cyan-400" />
                                    </div>
                                    Configurações
                                </Button>
                             </div>

                             {/* Logout Footer */}
                             <div className="p-6 border-t border-white/10">
                                <Button 
                                    variant="destructive" 
                                    className="w-full h-14 text-lg font-bold rounded-xl shadow-lg shadow-red-900/20"
                                    onClick={logout}
                                >
                                    <LogOut className="mr-3 h-5 w-5" />
                                    Sair do Sistema
                                </Button>
                             </div>
                         </div>
                    </SheetContent>
                </Sheet>
            )}
        </div>
      </header>

      {/* Mobile Search Icon - Outside header, below it on right */}
      <div className="md:hidden absolute top-20 right-8 z-40 mt-4">
        <Button variant="ghost" size="icon" className="rounded-full bg-white/10 backdrop-blur-md border border-white/20 shadow-sm text-muted-foreground hover:bg-white/20">
            <Search className="h-5 w-5" />
        </Button>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 relative z-10 pt-20">
        <div className="w-full h-full animate-in fade-in duration-700">
            {children}
        </div>
      </main>
    </div>
  );
}

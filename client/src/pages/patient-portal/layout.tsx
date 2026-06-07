import { ReactNode } from "react";
import { Link, useLocation, useParams, Redirect } from "wouter";
import { Calendar, FileText, CreditCard, Wallet, Bell, Shield, Home, User, LogOut, CalendarPlus } from "lucide-react";
import { Lion } from "@/components/icons/lion";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { fmtBRL } from "@/lib/utils";
import { usePatient } from "@/hooks/use-patient";

const ITEMS = [
  { to: "", label: "Início", icon: Home },
  { to: "/consultas", label: "Consultas", icon: Calendar },
  { to: "/agendar", label: "Agendar", icon: CalendarPlus },
  { to: "/documentos", label: "Documentos", icon: FileText },
  { to: "/financeiro", label: "Financeiro", icon: CreditCard },
  { to: "/imposto-renda", label: "Imposto de Renda", icon: Lion },
  { to: "/creditos", label: "Créditos", icon: Wallet },
  { to: "/notificacoes", label: "Notificações", icon: Bell },
  { to: "/perfil", label: "Perfil", icon: User },
  { to: "/privacidade", label: "Privacidade", icon: Shield },
];

export default function PatientLayout({ children, fullBleed }: { children: ReactNode; fullBleed?: boolean }) {
  const params = useParams<{ clinicSlug: string }>();
  const [location] = useLocation();
  const { patient, clinic, isLoading, logout } = usePatient();
  const { data: credits } = useQuery<{ balance: number }>({
    queryKey: ["/api/patient-portal/credits"],
    enabled: !!patient,
  });

  if (isLoading) {
    return <div className="min-h-screen flex items-center justify-center text-gray-500">Carregando...</div>;
  }
  if (!patient || !clinic) {
    return <Redirect to={`/p/${params.clinicSlug}`} />;
  }

  const base = `/p/${params.clinicSlug}/portal`;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:flex-col w-64 bg-white border-r border-gray-200 sticky top-0 h-screen">
        <div className="shrink-0 flex items-center gap-3 px-4 py-6 border-b border-gray-300">
          {clinic.logo ? (
            <img src={clinic.logo} alt={clinic.name} className="h-10 w-10 rounded-full object-cover" />
          ) : (
            <div className="h-10 w-10 rounded-full bg-teal-600 text-white flex items-center justify-center font-semibold">
              {clinic.name.charAt(0)}
            </div>
          )}
          <div className="min-w-0">
            <div className="font-semibold text-gray-900 text-sm truncate">{clinic.name}</div>
            <div className="text-xs text-gray-500">Portal do paciente</div>
          </div>
        </div>
        <nav className="flex-1 min-h-0 overflow-y-auto space-y-1 px-4 py-4">
          {ITEMS.map((it) => {
            const href = `${base}${it.to}`;
            const active = location === href || (it.to === "" && location === base);
            const Icon = it.icon;
            return (
              <Link
                key={it.to}
                href={href}
                data-testid={`nav-${it.label.toLowerCase()}`}
                className={`flex items-center gap-3 px-3 py-2 rounded-full text-sm transition-colors ${
                  active ? "bg-[#4a9f91] text-white" : "text-gray-700 hover:bg-teal-50"
                }`}
              >
                <Icon className="h-4 w-4" />
                {it.label}
              </Link>
            );
          })}
        </nav>
        <div className="shrink-0 border-t border-gray-300 px-4 py-4 space-y-1">
          <div className="flex items-center justify-between px-3 py-2 text-sm" data-testid="text-saldo-credits">
            <span className="text-gray-700">Saldo</span>
            <span className="font-medium text-[#4a9f91]">
              {fmtBRL(credits?.balance ?? 0)}
            </span>
          </div>
          <div className="border-t border-gray-300 my-1" />
          <Button data-testid="button-logout" variant="ghost" onClick={logout} className="w-full justify-start text-gray-600 rounded-full">
            <LogOut className="h-4 w-4 mr-2" /> Sair
          </Button>
        </div>
      </aside>

      {/* Mobile header */}
      <header className="md:hidden flex items-center justify-between px-4 py-3 bg-white border-b border-gray-200 sticky top-0 z-20">
        <div className="flex items-center gap-2">
          {clinic.logo ? (
            <img src={clinic.logo} alt={clinic.name} className="h-8 w-8 rounded-full object-cover" />
          ) : (
            <div className="h-8 w-8 rounded-full bg-teal-600 text-white flex items-center justify-center font-semibold text-sm">
              {clinic.name.charAt(0)}
            </div>
          )}
          <div className="font-semibold text-gray-900 text-sm truncate max-w-[160px]">{clinic.name}</div>
        </div>
        <Button data-testid="button-logout-mobile" variant="ghost" size="icon" onClick={logout}>
          <LogOut className="h-5 w-5" />
        </Button>
      </header>

      <main
        className={
          fullBleed
            ? "flex-1 min-w-0 w-full"
            : "flex-1 min-w-0 px-4 md:px-8 py-6 pb-24 md:pb-8 max-w-5xl mx-auto w-full"
        }
      >
        {children}
      </main>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-gray-200 grid grid-cols-5 z-30">
        {ITEMS.slice(0, 5).map((it) => {
          const href = `${base}${it.to}`;
          const active = location === href || (it.to === "" && location === base);
          const Icon = it.icon;
          return (
            <Link
              key={it.to}
              href={href}
              data-testid={`nav-mobile-${it.label.toLowerCase()}`}
              className={`flex flex-col items-center justify-center gap-1 py-2 text-[11px] ${active ? "text-[#4a9f91]" : "text-gray-500"}`}
            >
              <Icon className="h-5 w-5" />
              {it.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

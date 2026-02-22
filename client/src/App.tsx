import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import AuthPage from "@/pages/auth-page";
import AdminDashboard from "@/pages/admin-dashboard";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { useRealtime } from "@/hooks/use-realtime";

function RealtimeProvider({ children }: { children: React.ReactNode }) {
  useRealtime();
  return <>{children}</>;
}

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, isLoading } = useAuth();

  if (isLoading) return null;

  if (!user) {
    return <Redirect to="/auth" />;
  }

  if (user.role === "master") {
    return <Redirect to="/master/dashboard" />;
  }

  return (
    <RealtimeProvider>
      <Component />
    </RealtimeProvider>
  );
}

function MasterProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, isLoading } = useAuth();

  if (isLoading) return null;

  if (!user) {
    return <Redirect to="/auth" />;
  }

  if (user.role !== "master") {
    return <Redirect to="/dashboard" />;
  }

  return <Component />;
}

import AgendaPage from "@/pages/agenda";
import EquipePage from "@/pages/equipe";
import ConveniosPage from "@/pages/convenios";
import PacientesPage from "@/pages/pacientes";
import ProntuarioPage from "@/pages/prontuario";
import FinanceiroPage from "@/pages/financeiro";
import DashboardStatsPage from "@/pages/dashboard";
import MasterDashboard from "@/pages/master-dashboard";
import VideochamadaPage from "@/pages/videochamada";
import PublicBookingPage from "@/pages/public-booking";
import PaymentConfirmedPage from "@/pages/payment-confirmed";
import VerificarAssinatura from "@/pages/verificar-assinatura";
import PainelTvPage from "@/pages/painel-tv";
import LandingPage from "@/pages/landing-page";

function Router() {
  const { user } = useAuth();

  return (
    <Switch>
      <Route path="/master/dashboard">
        <MasterProtectedRoute component={MasterDashboard} />
      </Route>

      <Route path="/auth">
        {user ? (user.role === "master" ? <Redirect to="/master/dashboard" /> : <Redirect to="/dashboard" />) : <AuthPage />}
      </Route>
      
      <Route path="/dashboard">
        <ProtectedRoute component={AdminDashboard} />
      </Route>

      <Route path="/dashboard/agenda">
        <ProtectedRoute component={AgendaPage} />
      </Route>

      <Route path="/dashboard/equipe">
        <ProtectedRoute component={EquipePage} />
      </Route>

      <Route path="/dashboard/convenios">
        <ProtectedRoute component={ConveniosPage} />
      </Route>

      <Route path="/dashboard/pacientes">
        <ProtectedRoute component={PacientesPage} />
      </Route>

      <Route path="/dashboard/prontuario">
        <ProtectedRoute component={ProntuarioPage} />
      </Route>

      <Route path="/dashboard/financeiro">
        <ProtectedRoute component={FinanceiroPage} />
      </Route>

      <Route path="/dashboard/estatisticas">
        <ProtectedRoute component={DashboardStatsPage} />
      </Route>

      <Route path="/agendar/:clinicSlug">
        <PublicBookingPage />
      </Route>

      <Route path="/pagamento-confirmado">
        <PaymentConfirmedPage />
      </Route>

      <Route path="/videochamada/:roomId">
        <VideochamadaPage />
      </Route>

      <Route path="/verificar-assinatura">
        <VerificarAssinatura />
      </Route>

      <Route path="/painel/:clinicId">
        <PainelTvPage />
      </Route>

      <Route path="/">
        <LandingPage />
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
        <AuthProvider>
            <TooltipProvider>
                <Toaster />
                <Router />
            </TooltipProvider>
        </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;

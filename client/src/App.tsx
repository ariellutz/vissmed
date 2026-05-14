import { useEffect } from "react";
import { Switch, Route, Redirect, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "sonner";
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

function ScrollToTop() {
  const [location] = useLocation();
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [location]);
  return null;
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
import MasterNewsletterPage from "@/pages/master-newsletter";
import MasterSitePlansPage from "@/pages/master-site-plans";
import VideochamadaPage from "@/pages/videochamada";
import PublicBookingPage from "@/pages/public-booking";
import PaymentConfirmedPage from "@/pages/payment-confirmed";
import VerificarAssinatura from "@/pages/verificar-assinatura";
import PainelTvPage from "@/pages/painel-tv";
import LandingPage from "@/pages/landing-page";
import { PrivacidadePage, TermosPage, LgpdPage, CookiesPage } from "@/pages/legal";
import { PortalPacientePage, StatusPage, AjudaPage } from "@/pages/info-pages";
import { PatientProvider } from "@/hooks/use-patient";
import PatientLoginPage from "@/pages/patient-portal/login";
import PatientHomePage from "@/pages/patient-portal/home";
import PatientConsultasPage from "@/pages/patient-portal/consultas";
import PatientDocumentosPage from "@/pages/patient-portal/documentos";
import PatientFinanceiroPage from "@/pages/patient-portal/financeiro";
import PatientCreditosPage from "@/pages/patient-portal/creditos";
import PatientPerfilPage from "@/pages/patient-portal/perfil";
import PatientNotificacoesPage from "@/pages/patient-portal/notificacoes";
import PatientPrivacidadePage from "@/pages/patient-portal/privacidade";
import PatientAgendarPage from "@/pages/patient-portal/agendar";
import PatientImpostoRendaPage from "@/pages/patient-portal/imposto-renda";

function Router() {
  const { user } = useAuth();

  return (
    <Switch>
      <Route path="/master/dashboard">
        <MasterProtectedRoute component={MasterDashboard} />
      </Route>

      <Route path="/master/newsletter">
        <MasterProtectedRoute component={MasterNewsletterPage} />
      </Route>

      <Route path="/master/site-plans">
        <MasterProtectedRoute component={MasterSitePlansPage} />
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

      <Route path="/p/:clinicSlug/portal/consultas"><PatientConsultasPage /></Route>
      <Route path="/p/:clinicSlug/portal/agendar"><PatientAgendarPage /></Route>
      <Route path="/p/:clinicSlug/portal/documentos"><PatientDocumentosPage /></Route>
      <Route path="/p/:clinicSlug/portal/financeiro"><PatientFinanceiroPage /></Route>
      <Route path="/p/:clinicSlug/portal/imposto-renda"><PatientImpostoRendaPage /></Route>
      <Route path="/p/:clinicSlug/portal/creditos"><PatientCreditosPage /></Route>
      <Route path="/p/:clinicSlug/portal/notificacoes"><PatientNotificacoesPage /></Route>
      <Route path="/p/:clinicSlug/portal/perfil"><PatientPerfilPage /></Route>
      <Route path="/p/:clinicSlug/portal/privacidade"><PatientPrivacidadePage /></Route>
      <Route path="/p/:clinicSlug/portal"><PatientHomePage /></Route>
      <Route path="/p/:clinicSlug"><PatientLoginPage /></Route>

      <Route path="/privacidade"><PrivacidadePage /></Route>
      <Route path="/termos"><TermosPage /></Route>
      <Route path="/lgpd"><LgpdPage /></Route>
      <Route path="/cookies"><CookiesPage /></Route>
      <Route path="/portal-paciente"><PortalPacientePage /></Route>
      <Route path="/status"><StatusPage /></Route>
      <Route path="/ajuda"><AjudaPage /></Route>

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
          <PatientProvider>
            <TooltipProvider>
                <Toaster />
                <SonnerToaster position="top-right" richColors closeButton />
                <ScrollToTop />
                <Router />
            </TooltipProvider>
          </PatientProvider>
        </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;

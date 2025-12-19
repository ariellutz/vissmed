import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import AuthPage from "@/pages/auth-page";
import AdminDashboard from "@/pages/admin-dashboard";
import { AuthProvider, useAuth } from "@/hooks/use-auth";

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, isLoading } = useAuth();

  if (isLoading) return null; // Or a loading spinner

  if (!user) {
    return <Redirect to="/auth" />;
  }

  return <Component />;
}

import AgendaPage from "@/pages/agenda";
import EquipePage from "@/pages/equipe";
import ConveniosPage from "@/pages/convenios";
import PacientesPage from "@/pages/pacientes";

function Router() {
  const { user } = useAuth();

  return (
    <Switch>
      <Route path="/auth">
        {user ? <Redirect to="/dashboard" /> : <AuthPage />}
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

      <Route path="/">
        <Redirect to="/auth" />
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

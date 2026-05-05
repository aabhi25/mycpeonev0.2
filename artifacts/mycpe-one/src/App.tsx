import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CandidateQuickViewProvider } from "@/components/candidate-quick-view-dialog";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";

import { Layout, AdminLayout } from "@/components/layout";
import { AuthProvider } from "@/lib/auth-context";
import { AuthGate, ModuleGate, RoleGate } from "@/components/auth-gate";

import LoginPage from "@/pages/login";
import Dashboard from "@/pages/dashboard";
import JobsList from "@/pages/jobs";
import NewJob from "@/pages/jobs-new";
import EditJob from "@/pages/jobs-edit";
import JobDetail from "@/pages/job-detail";
import CandidatesList from "@/pages/candidates";
import NewCandidate from "@/pages/candidates-new";
import CandidateDetail from "@/pages/candidate-detail";
import Pipeline from "@/pages/pipeline";
import ModuleComingSoon from "@/pages/module-coming-soon";
import Settings from "@/pages/settings";
import UsersPage from "@/pages/users";
import AdminConsole from "@/pages/admin-console";
import AdminApiKeys from "@/pages/admin-api-keys";
import AdminDatabase from "@/pages/admin-database";
import ActivityPage from "@/pages/activity";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient();

function BusinessApp() {
  return (
    <Layout>
      <Switch>
        <Route path="/">
          <ModuleGate moduleKey="recruitment">
            <Dashboard />
          </ModuleGate>
        </Route>
        <Route path="/jobs">
          <ModuleGate moduleKey="recruitment">
            <JobsList />
          </ModuleGate>
        </Route>
        <Route path="/jobs/new">
          <ModuleGate moduleKey="recruitment">
            <NewJob />
          </ModuleGate>
        </Route>
        <Route path="/jobs/:id/edit">
          <ModuleGate moduleKey="recruitment">
            <EditJob />
          </ModuleGate>
        </Route>
        <Route path="/jobs/:id">
          <ModuleGate moduleKey="recruitment">
            <JobDetail />
          </ModuleGate>
        </Route>
        <Route path="/candidates">
          <ModuleGate moduleKey="recruitment">
            <CandidatesList />
          </ModuleGate>
        </Route>
        <Route path="/candidates/new">
          <ModuleGate moduleKey="recruitment">
            <NewCandidate />
          </ModuleGate>
        </Route>
        <Route path="/candidates/:id">
          <ModuleGate moduleKey="recruitment">
            <CandidateDetail />
          </ModuleGate>
        </Route>
        <Route path="/pipeline">
          <ModuleGate moduleKey="recruitment">
            <Pipeline />
          </ModuleGate>
        </Route>
        <Route path="/activity">
          <ModuleGate moduleKey="recruitment">
            <ActivityPage />
          </ModuleGate>
        </Route>

        <Route path="/modules/hr" component={ModuleComingSoon} />
        <Route path="/modules/it" component={ModuleComingSoon} />

        <Route path="/users">
          <RoleGate role="business_admin">
            <UsersPage />
          </RoleGate>
        </Route>
        <Route path="/settings" component={Settings} />

        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={LoginPage} />

      <Route path="/admin/api-keys">
        <AuthGate require="superadmin">
          <AdminLayout>
            <AdminApiKeys />
          </AdminLayout>
        </AuthGate>
      </Route>

      <Route path="/admin/database">
        <AuthGate require="superadmin">
          <AdminLayout>
            <AdminDatabase />
          </AdminLayout>
        </AuthGate>
      </Route>

      <Route path="/admin">
        <AuthGate require="superadmin">
          <AdminLayout>
            <AdminConsole />
          </AdminLayout>
        </AuthGate>
      </Route>

      <Route>
        <AuthGate require="business">
          <BusinessApp />
        </AuthGate>
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthProvider>
            <CandidateQuickViewProvider>
              <Router />
            </CandidateQuickViewProvider>
          </AuthProvider>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;

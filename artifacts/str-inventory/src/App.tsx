import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";

import LoginPage from "@/pages/login";
import CleanerDashboard from "@/pages/cleaner";
import ManagerDashboard from "@/pages/manager/dashboard";
import PropertiesList from "@/pages/manager/properties";
import PropertyDetail from "@/pages/manager/properties/detail";
import InventoryHistory from "@/pages/manager/inventory";
import Thresholds from "@/pages/manager/thresholds";
import Marketplace from "@/pages/marketplace";
import Orders from "@/pages/manager/orders";
import Notifications from "@/pages/notifications";
import AdminLogin from "@/pages/admin/login";
import AdminDashboard from "@/pages/admin/index";
import InvitePage from "@/pages/invite";
import { Layout } from "@/components/layout";
import { RoleProvider, useRole } from "@/hooks/use-role";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      credentials: "include",
    },
  },
});

function isAdminPreview() {
  return sessionStorage.getItem("admin_preview") === "true";
}

function CleanerGuard({ children }: { children: React.ReactNode }) {
  const { role } = useRole();
  const [, setLocation] = useLocation();
  if (role !== "cleaner" && !isAdminPreview()) {
    setLocation("/");
    return null;
  }
  return <>{children}</>;
}

function ManagerGuard({ children }: { children: React.ReactNode }) {
  const { role } = useRole();
  const [, setLocation] = useLocation();
  if (!isAdminPreview() && (role !== "manager" || localStorage.getItem("manager_verified") !== "true")) {
    setLocation("/");
    return null;
  }
  return <>{children}</>;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={LoginPage} />

      <Route path="/cleaner">
        <CleanerGuard>
          <Layout>
            <CleanerDashboard />
          </Layout>
        </CleanerGuard>
      </Route>

      <Route path="/manager">
        <ManagerGuard>
          <Layout>
            <ManagerDashboard />
          </Layout>
        </ManagerGuard>
      </Route>

      <Route path="/manager/properties">
        <ManagerGuard>
          <Layout>
            <PropertiesList />
          </Layout>
        </ManagerGuard>
      </Route>

      <Route path="/manager/properties/:id">
        <ManagerGuard>
          <Layout>
            <PropertyDetail />
          </Layout>
        </ManagerGuard>
      </Route>

      <Route path="/manager/inventory">
        <ManagerGuard>
          <Layout>
            <InventoryHistory />
          </Layout>
        </ManagerGuard>
      </Route>

      <Route path="/manager/thresholds">
        <ManagerGuard>
          <Layout>
            <Thresholds />
          </Layout>
        </ManagerGuard>
      </Route>

      <Route path="/marketplace">
        <Layout>
          <Marketplace />
        </Layout>
      </Route>

      <Route path="/manager/orders">
        <ManagerGuard>
          <Layout>
            <Orders />
          </Layout>
        </ManagerGuard>
      </Route>

      <Route path="/notifications">
        <Layout>
          <Notifications />
        </Layout>
      </Route>

      <Route path="/admin/login" component={AdminLogin} />
      <Route path="/admin" component={AdminDashboard} />
      <Route path="/invite/:token" component={InvitePage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RoleProvider>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </RoleProvider>
    </QueryClientProvider>
  );
}

export default App;

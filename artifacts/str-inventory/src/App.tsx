import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";

import RoleSelection from "@/pages/role-selection";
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
import { RoleProvider } from "@/hooks/use-role";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      credentials: "include",
    },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/" component={RoleSelection} />
      <Route path="/cleaner">
        <Layout>
          <CleanerDashboard />
        </Layout>
      </Route>
      <Route path="/manager">
        <Layout>
          <ManagerDashboard />
        </Layout>
      </Route>
      <Route path="/manager/properties">
        <Layout>
          <PropertiesList />
        </Layout>
      </Route>
      <Route path="/manager/properties/:id">
        <Layout>
          <PropertyDetail />
        </Layout>
      </Route>
      <Route path="/manager/inventory">
        <Layout>
          <InventoryHistory />
        </Layout>
      </Route>
      <Route path="/manager/thresholds">
        <Layout>
          <Thresholds />
        </Layout>
      </Route>
      <Route path="/marketplace">
        <Layout>
          <Marketplace />
        </Layout>
      </Route>
      <Route path="/manager/orders">
        <Layout>
          <Orders />
        </Layout>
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

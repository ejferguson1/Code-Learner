import React from "react";
import { Link, useLocation } from "wouter";
import { Home, Store, Bell, ClipboardCheck, LogOut, Shield, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRole } from "@/hooks/use-role";
import { useListNotifications } from "@workspace/api-client-react";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const { role, setRole } = useRole();
  const isManager = role === "manager";
  const isAdminPreview = sessionStorage.getItem("admin_preview") === "true";
  const adminPreviewRole = sessionStorage.getItem("admin_preview_role") ?? "cleaner";

  const { data: notifications } = useListNotifications({ unreadOnly: true }, { query: { enabled: !!role } });
  const unreadCount = notifications?.length || 0;

  const handleSignOut = () => {
    setRole(null);
    setLocation("/");
  };

  const handleReturnToAdmin = () => {
    sessionStorage.removeItem("admin_preview");
    sessionStorage.removeItem("admin_preview_role");
    setLocation("/admin");
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      {isAdminPreview && (
        <div className="sticky top-0 z-50 flex items-center justify-between gap-3 bg-amber-500 px-4 py-2 text-sm font-medium text-amber-950">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 flex-shrink-0" />
            <span>
              Admin Preview — viewing as <strong className="capitalize">{adminPreviewRole}</strong>. Changes here affect real data.
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={handleReturnToAdmin}
            className="flex-shrink-0 h-7 gap-1.5 border-amber-700 bg-amber-400 hover:bg-amber-300 text-amber-950 text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Admin
          </Button>
        </div>
      )}

      <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b bg-background px-4 md:px-6" style={{ top: isAdminPreview ? "36px" : undefined }}>
        <nav className="flex flex-col gap-6 text-lg font-medium md:flex md:flex-row md:items-center md:gap-5 md:text-sm lg:gap-6">
          <Link href={isManager || (isAdminPreview && adminPreviewRole === "manager") ? "/manager" : "/cleaner"} className="flex items-center gap-2 text-lg font-semibold md:text-base text-primary">
            <ClipboardCheck className="h-6 w-6" />
            <span className="sr-only md:not-sr-only text-foreground">SupplyTrack</span>
          </Link>

          {(isManager || (isAdminPreview && adminPreviewRole === "manager")) ? (
            <>
              <Link href="/manager" className={`transition-colors hover:text-foreground ${location === '/manager' ? 'text-foreground font-semibold' : 'text-muted-foreground'}`}>
                Dashboard
              </Link>
              <Link href="/manager/properties" className={`transition-colors hover:text-foreground ${location.startsWith('/manager/properties') ? 'text-foreground font-semibold' : 'text-muted-foreground'}`}>
                Properties
              </Link>
              <Link href="/manager/inventory" className={`transition-colors hover:text-foreground ${location === '/manager/inventory' ? 'text-foreground font-semibold' : 'text-muted-foreground'}`}>
                Inventory
              </Link>
              <Link href="/manager/orders" className={`transition-colors hover:text-foreground ${location === '/manager/orders' ? 'text-foreground font-semibold' : 'text-muted-foreground'}`}>
                Orders
              </Link>
            </>
          ) : (
            <Link href="/cleaner" className={`transition-colors hover:text-foreground ${location === '/cleaner' ? 'text-foreground font-semibold' : 'text-muted-foreground'}`}>
              Check Inventory
            </Link>
          )}
          <Link href="/marketplace" className={`transition-colors hover:text-foreground ${location === '/marketplace' ? 'text-foreground font-semibold' : 'text-muted-foreground'}`}>
            Marketplace
          </Link>
        </nav>
        <div className="flex w-full items-center gap-4 md:ml-auto md:gap-2 lg:gap-4">
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={() => setLocation("/notifications")} className="relative">
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-medium text-destructive-foreground">
                  {unreadCount}
                </span>
              )}
            </Button>
            {!isAdminPreview && (
              <Button variant="outline" size="sm" onClick={handleSignOut} className="hidden md:flex">
                <LogOut className="mr-2 h-4 w-4" />
                Sign Out
              </Button>
            )}
          </div>
        </div>
      </header>
      <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
        {children}
      </main>
    </div>
  );
}

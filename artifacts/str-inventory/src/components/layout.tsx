import React from "react";
import { Link, useLocation } from "wouter";
import {
  Home, Store, Bell, ClipboardCheck, LogOut, Shield, ArrowLeft,
  LayoutDashboard, Building2, Package, ClipboardList,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRole } from "@/hooks/use-role";
import { useListNotifications } from "@workspace/api-client-react";

function BottomNav({
  isManager,
  isAdminPreview,
  adminPreviewRole,
  location,
  unreadCount,
}: {
  isManager: boolean;
  isAdminPreview: boolean;
  adminPreviewRole: string;
  location: string;
  unreadCount: number;
}) {
  const effectiveManager = isManager || (isAdminPreview && adminPreviewRole === "manager");

  const managerTabs = [
    { href: "/manager", icon: LayoutDashboard, label: "Dashboard" },
    { href: "/manager/properties", icon: Building2, label: "Properties" },
    { href: "/marketplace", icon: Store, label: "Marketplace" },
    { href: "/notifications", icon: Bell, label: "Alerts", badge: unreadCount },
  ];

  const cleanerTabs = [
    { href: "/cleaner", icon: ClipboardCheck, label: "Inventory" },
    { href: "/marketplace", icon: Store, label: "Marketplace" },
    { href: "/notifications", icon: Bell, label: "Alerts", badge: unreadCount },
  ];

  const tabs = effectiveManager ? managerTabs : cleanerTabs;

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 md:hidden border-t bg-background/95 backdrop-blur-sm">
      <div className="flex items-stretch h-16">
        {tabs.map(tab => {
          const Icon = tab.icon;
          const isActive = tab.href === "/manager/properties"
            ? location.startsWith("/manager/properties")
            : location === tab.href;

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 relative transition-colors ${
                isActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {tab.badge && tab.badge > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[9px] font-bold text-destructive-foreground">
                    {tab.badge > 9 ? "9+" : tab.badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-medium leading-none">{tab.label}</span>
              {isActive && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-primary" />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useLocation();
  const { role, setRole } = useRole();
  const isManager = role === "manager";
  const isAdminPreview = sessionStorage.getItem("admin_preview") === "true";
  const adminPreviewRole = sessionStorage.getItem("admin_preview_role") ?? "cleaner";

  const { data: notifications } = useListNotifications(
    { unreadOnly: true },
    { query: { enabled: !!role } }
  );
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

  const effectiveManager = isManager || (isAdminPreview && adminPreviewRole === "manager");

  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      {/* Admin preview banner */}
      {isAdminPreview && (
        <div className="sticky top-0 z-50 flex items-center justify-between gap-3 bg-amber-500 px-4 py-2 text-sm font-medium text-amber-950">
          <div className="flex items-center gap-2 min-w-0">
            <Shield className="h-4 w-4 flex-shrink-0" />
            <span className="truncate text-xs sm:text-sm">
              Admin Preview — viewing as <strong className="capitalize">{adminPreviewRole}</strong>
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={handleReturnToAdmin}
            className="flex-shrink-0 h-7 gap-1.5 border-amber-700 bg-amber-400 hover:bg-amber-300 text-amber-950 text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Back to Admin</span>
            <span className="sm:hidden">Exit</span>
          </Button>
        </div>
      )}

      {/* Top header */}
      <header
        className="sticky top-0 z-30 flex h-14 items-center border-b bg-background/95 backdrop-blur-sm px-4 md:px-6"
        style={{ top: isAdminPreview ? "36px" : undefined }}
      >
        {/* Logo — always visible */}
        <Link
          href={effectiveManager ? "/manager" : "/cleaner"}
          className="flex items-center gap-2 text-primary font-bold mr-6"
        >
          <ClipboardCheck className="h-5 w-5" />
          <span className="text-foreground text-sm font-semibold">SupplyTrack</span>
        </Link>

        {/* Desktop nav links — hidden on mobile */}
        <nav className="hidden md:flex items-center gap-5 text-sm font-medium flex-1">
          {effectiveManager ? (
            <>
              <Link href="/manager" className={`transition-colors hover:text-foreground ${location === "/manager" ? "text-foreground font-semibold" : "text-muted-foreground"}`}>
                Dashboard
              </Link>
              <Link href="/manager/properties" className={`transition-colors hover:text-foreground ${location.startsWith("/manager/properties") ? "text-foreground font-semibold" : "text-muted-foreground"}`}>
                Properties
              </Link>
              <Link href="/manager/inventory" className={`transition-colors hover:text-foreground ${location === "/manager/inventory" ? "text-foreground font-semibold" : "text-muted-foreground"}`}>
                Inventory
              </Link>
              <Link href="/manager/orders" className={`transition-colors hover:text-foreground ${location === "/manager/orders" ? "text-foreground font-semibold" : "text-muted-foreground"}`}>
                Orders
              </Link>
            </>
          ) : (
            <Link href="/cleaner" className={`transition-colors hover:text-foreground ${location === "/cleaner" ? "text-foreground font-semibold" : "text-muted-foreground"}`}>
              Check Inventory
            </Link>
          )}
          <Link href="/marketplace" className={`transition-colors hover:text-foreground ${location === "/marketplace" ? "text-foreground font-semibold" : "text-muted-foreground"}`}>
            Marketplace
          </Link>
        </nav>

        {/* Right-side actions */}
        <div className="ml-auto flex items-center gap-1">
          {/* Bell — desktop only (mobile has bottom nav) */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setLocation("/notifications")}
            className="relative hidden md:flex"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-medium text-destructive-foreground">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </Button>
          {!isAdminPreview && (
            <>
              {/* Desktop: text + icon */}
              <Button variant="outline" size="sm" onClick={handleSignOut} className="hidden md:flex gap-1.5 text-xs">
                <LogOut className="h-4 w-4" />
                Sign Out
              </Button>
              {/* Mobile: icon only */}
              <Button variant="ghost" size="icon" onClick={handleSignOut} className="md:hidden h-9 w-9 text-muted-foreground">
                <LogOut className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>
      </header>

      {/* Page content — extra bottom padding on mobile for the nav bar */}
      <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8 pb-20 md:pb-8">
        {children}
      </main>

      {/* Mobile bottom tab bar */}
      <BottomNav
        isManager={isManager}
        isAdminPreview={isAdminPreview}
        adminPreviewRole={adminPreviewRole}
        location={location}
        unreadCount={unreadCount}
      />
    </div>
  );
}

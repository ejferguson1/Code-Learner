import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ClipboardCheck, Home, Key, Shield, Lock } from "lucide-react";
import { useRole } from "@/hooks/use-role";
import { useEffect, useState } from "react";

export default function RoleSelection() {
  const [, setLocation] = useLocation();
  const { role, setRole } = useRole();
  const [showManagerGate, setShowManagerGate] = useState(false);

  useEffect(() => {
    if (role === "cleaner") {
      setLocation("/cleaner");
    } else if (role === "manager") {
      const verified = localStorage.getItem("manager_verified");
      if (verified === "true") {
        setLocation("/manager");
      }
    }
  }, [role, setLocation]);

  const handleSelectCleaner = () => {
    setRole("cleaner");
    setLocation("/cleaner");
  };

  const handleSelectManager = () => {
    const verified = localStorage.getItem("manager_verified");
    if (verified === "true") {
      setRole("manager");
      setLocation("/manager");
    } else {
      setShowManagerGate(true);
    }
  };

  if (showManagerGate) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-muted/40 p-4">
        <div className="w-full max-w-md text-center space-y-6">
          <div className="flex justify-center">
            <div className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center">
              <Lock className="h-10 w-10 text-primary" />
            </div>
          </div>
          <div>
            <h2 className="text-2xl font-bold mb-2">Manager Access Required</h2>
            <p className="text-muted-foreground">
              The property manager dashboard is invite-only. Please use the invite link sent to you by your admin.
            </p>
          </div>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Already have an invite link? Open it to gain access.
            </p>
            <Button variant="outline" className="w-full" onClick={() => setShowManagerGate(false)}>
              ← Back
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-muted/40 p-4">
      <div className="w-full max-w-3xl space-y-6">
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4 text-primary">
            <ClipboardCheck className="h-16 w-16" />
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-foreground">SupplyTrack</h1>
          <p className="mt-2 text-lg text-muted-foreground">Professional inventory tracking for short-term rentals</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Button
            variant="outline"
            className="h-64 flex flex-col items-center justify-center gap-6 p-8 hover:border-primary hover:bg-primary/5 transition-all"
            onClick={handleSelectCleaner}
          >
            <div className="rounded-full bg-primary/10 p-4">
              <Key className="h-12 w-12 text-primary" />
            </div>
            <div className="text-center">
              <h2 className="text-2xl font-semibold mb-2">Cleaner</h2>
              <p className="text-muted-foreground whitespace-normal">Check inventory and report low stock items during your clean.</p>
            </div>
          </Button>

          <Button
            variant="outline"
            className="h-64 flex flex-col items-center justify-center gap-6 p-8 hover:border-primary hover:bg-primary/5 transition-all"
            onClick={handleSelectManager}
          >
            <div className="rounded-full bg-primary/10 p-4">
              <Home className="h-12 w-12 text-primary" />
            </div>
            <div className="text-center">
              <h2 className="text-2xl font-semibold mb-2">Property Manager</h2>
              <p className="text-muted-foreground whitespace-normal">Manage thresholds, track orders, and view property status.</p>
              <Badge variant="secondary" className="mt-2 flex items-center gap-1 justify-center w-fit mx-auto">
                <Lock className="h-3 w-3" />
                Invite Only
              </Badge>
            </div>
          </Button>
        </div>

        <div className="text-center pt-4 border-t">
          <Button variant="ghost" size="sm" onClick={() => setLocation("/admin/login")} className="text-muted-foreground">
            <Shield className="h-4 w-4 mr-2" />
            Admin Portal
          </Button>
        </div>
      </div>
    </div>
  );
}

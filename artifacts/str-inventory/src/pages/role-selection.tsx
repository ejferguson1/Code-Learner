import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { ClipboardCheck, Home, Key, MapPin } from "lucide-react";
import { useRole } from "@/hooks/use-role";
import { useEffect } from "react";

export default function RoleSelection() {
  const [, setLocation] = useLocation();
  const { role, setRole } = useRole();

  useEffect(() => {
    if (role === "cleaner") {
      setLocation("/cleaner");
    } else if (role === "manager") {
      setLocation("/manager");
    }
  }, [role, setLocation]);

  const handleSelectRole = (selected: "cleaner" | "manager") => {
    setRole(selected);
    setLocation(selected === "cleaner" ? "/cleaner" : "/manager");
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-muted/40 p-4">
      <div className="w-full max-w-3xl grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="col-span-1 md:col-span-2 text-center mb-8">
          <div className="flex justify-center mb-4 text-primary">
            <ClipboardCheck className="h-16 w-16" />
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-foreground">SupplyTrack</h1>
          <p className="mt-2 text-lg text-muted-foreground">Professional inventory tracking for short-term rentals</p>
        </div>

        <Button 
          variant="outline" 
          className="h-64 flex flex-col items-center justify-center gap-6 p-8 hover:border-primary hover:bg-primary/5 transition-all"
          onClick={() => handleSelectRole("cleaner")}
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
          onClick={() => handleSelectRole("manager")}
        >
          <div className="rounded-full bg-primary/10 p-4">
            <Home className="h-12 w-12 text-primary" />
          </div>
          <div className="text-center">
            <h2 className="text-2xl font-semibold mb-2">Property Manager</h2>
            <p className="text-muted-foreground whitespace-normal">Manage thresholds, track orders, and view property status.</p>
          </div>
        </Button>
      </div>
    </div>
  );
}

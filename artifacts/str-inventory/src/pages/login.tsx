import { useState } from "react";
import { useLocation } from "wouter";
import { useAdminLogin, useCleanerLogin } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useRole } from "@/hooks/use-role";
import {
  ClipboardCheck, CheckCircle2, Key, Home, Shield, ArrowRight, Loader2, Lock, Eye, EyeOff,
  HelpCircle, Mail, UserCheck,
} from "lucide-react";

type Tab = "cleaner" | "manager" | "admin";

const FEATURES = [
  "Log amenity stock during every clean",
  "Instant low-stock alerts to managers",
  "Invite-only property manager access",
  "Marketplace ordering in a few clicks",
  "Full inventory history & audit trail",
];

function ForgotCredentialsDialog({
  open,
  onClose,
  tab,
}: {
  open: boolean;
  onClose: () => void;
  tab: Tab;
}) {
  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2 rounded-full bg-primary/10 flex-shrink-0">
              <HelpCircle className="h-4 w-4 text-primary" />
            </div>
            <DialogTitle className="text-base">Forgot your credentials?</DialogTitle>
          </div>
          <DialogDescription className="text-sm text-left">
            {tab === "cleaner"
              ? "Your login details are managed by your administrator."
              : "Admin credentials can be updated from inside the admin panel."}
          </DialogDescription>
        </DialogHeader>

        {tab === "cleaner" && (
          <div className="space-y-3 pt-1">
            <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <div className="p-1.5 rounded-full bg-blue-100 flex-shrink-0 mt-0.5">
                  <Mail className="h-3.5 w-3.5 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm font-medium">Contact your administrator</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Ask your admin to reset your password or remind you of your username. They can update your credentials directly from the Admin Panel.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="p-1.5 rounded-full bg-emerald-100 flex-shrink-0 mt-0.5">
                  <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-sm font-medium">New to SupplyTrack?</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    If you haven't been set up yet, ask your admin for a cleaner invite link to create your account.
                  </p>
                </div>
              </div>
            </div>
            <Button className="w-full" onClick={onClose}>Got it</Button>
          </div>
        )}

        {tab === "admin" && (
          <div className="space-y-3 pt-1">
            <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
              <div className="flex items-start gap-3">
                <div className="p-1.5 rounded-full bg-primary/10 flex-shrink-0 mt-0.5">
                  <Lock className="h-3.5 w-3.5 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-medium">Change from inside the panel</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Once signed in, go to the <strong>Profile</strong> tab in the Admin Dashboard to update your username, email, or password at any time.
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="p-1.5 rounded-full bg-amber-100 flex-shrink-0 mt-0.5">
                  <HelpCircle className="h-3.5 w-3.5 text-amber-600" />
                </div>
                <div>
                  <p className="text-sm font-medium">Locked out completely?</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Contact your SupplyTrack system administrator or the person who set up your account to restore access.
                  </p>
                </div>
              </div>
            </div>
            <Button className="w-full" onClick={onClose}>Got it</Button>
          </div>
        )}

        {tab === "manager" && (
          <div className="space-y-3 pt-1">
            <div className="rounded-lg border bg-muted/30 p-4">
              <div className="flex items-start gap-3">
                <div className="p-1.5 rounded-full bg-blue-100 flex-shrink-0 mt-0.5">
                  <Mail className="h-3.5 w-3.5 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm font-medium">Request a new invite token</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Manager access uses a one-time invite link. If your link has expired or you've lost it, ask your administrator to send a new invitation to your email.
                  </p>
                </div>
              </div>
            </div>
            <Button className="w-full" onClick={onClose}>Got it</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function LoginPage() {
  const [, setLocation] = useLocation();
  const { setRole } = useRole();
  const { toast } = useToast();

  const [tab, setTab] = useState<Tab>("cleaner");
  const [cleanerUsername, setCleanerUsername] = useState("");
  const [cleanerPassword, setCleanerPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [adminUsername, setAdminUsername] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [showAdminPw, setShowAdminPw] = useState(false);
  const [showCleanerPw, setShowCleanerPw] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const adminLogin = useAdminLogin();
  const cleanerLogin = useCleanerLogin();

  const managerAlreadyVerified = localStorage.getItem("manager_verified") === "true";

  const handleCleanerLogin = (e: React.FormEvent) => {
    e.preventDefault();
    cleanerLogin.mutate(
      { data: { username: cleanerUsername, password: cleanerPassword } },
      {
        onSuccess: (data) => {
          if (data.success && data.cleaner) {
            setRole("cleaner");
            localStorage.setItem("cleaner_name", data.cleaner.name);
            localStorage.setItem("cleaner_username", data.cleaner.username);
            setLocation("/cleaner");
          } else {
            toast({ title: "Login failed", description: data.message, variant: "destructive" });
          }
        },
        onError: () => {
          toast({ title: "Login failed", description: "Invalid username or password.", variant: "destructive" });
        },
      }
    );
  };

  const handleManagerLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (managerAlreadyVerified) {
      setRole("manager");
      setLocation("/manager");
      return;
    }
    if (!inviteCode.trim()) {
      toast({ title: "Enter your invite code", variant: "destructive" });
      return;
    }
    setLocation(`/invite/${inviteCode.trim()}`);
  };

  const handleAdminLogin = (e: React.FormEvent) => {
    e.preventDefault();
    adminLogin.mutate(
      { data: { username: adminUsername, password: adminPassword } },
      {
        onSuccess: (data) => {
          if (data.success) {
            setLocation("/admin");
          } else {
            toast({ title: "Login failed", description: data.message, variant: "destructive" });
          }
        },
        onError: () => {
          toast({ title: "Login failed", description: "Invalid username or password.", variant: "destructive" });
        },
      }
    );
  };

  const tabs: { id: Tab; label: string; icon: typeof Key }[] = [
    { id: "cleaner", label: "Cleaner", icon: Key },
    { id: "manager", label: "Manager", icon: Home },
    { id: "admin", label: "Admin", icon: Shield },
  ];

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Left Brand Panel */}
      <div
        className="hidden md:flex md:w-2/5 flex-col justify-between p-10 text-white"
        style={{ background: "linear-gradient(160deg, #0f2d6e 0%, #1d4ed8 60%, #2563eb 100%)" }}
      >
        <div>
          <div className="flex items-center gap-3 mb-12">
            <div className="h-12 w-12 rounded-xl bg-white/20 flex items-center justify-center backdrop-blur-sm">
              <ClipboardCheck className="h-7 w-7 text-white" />
            </div>
            <span className="text-2xl font-bold tracking-tight">SupplyTrack</span>
          </div>

          <h1 className="text-4xl font-bold leading-tight mb-4">
            Keep every property<br />
            <span className="text-blue-200">fully stocked.</span>
          </h1>
          <p className="text-blue-100 text-lg mb-10 leading-relaxed">
            The smarter way for STR cleaning businesses to track amenities, flag shortages, and order supplies.
          </p>

          <ul className="space-y-4">
            {FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-3">
                <div className="mt-0.5 h-5 w-5 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                  <CheckCircle2 className="h-3.5 w-3.5 text-white" />
                </div>
                <span className="text-blue-50 text-sm leading-snug">{f}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-blue-300 text-xs mt-8">
          &copy; {new Date().getFullYear()} SupplyTrack &middot; Inventory Management Platform
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="flex-1 flex flex-col justify-center items-center p-6 md:p-12 bg-background overflow-y-auto py-10">
        {/* Mobile header */}
        <div className="flex md:hidden items-center gap-2 mb-8 text-primary">
          <ClipboardCheck className="h-7 w-7" />
          <span className="text-2xl font-bold">SupplyTrack</span>
        </div>

        <div className="w-full max-w-md">
          <div className="mb-8">
            <h2 className="text-3xl font-bold text-foreground mb-1">Welcome back</h2>
            <p className="text-muted-foreground">Sign in to access your dashboard.</p>
          </div>

          {/* Role Tabs */}
          <div className="flex gap-2 mb-8 p-1 rounded-xl bg-muted">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`
                  flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-medium transition-all duration-150
                  ${tab === id
                    ? "bg-white text-primary shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                  }
                `}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </div>

          {/* ── Cleaner ── */}
          {tab === "cleaner" && (
            <form onSubmit={handleCleanerLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="cleanerUsername">Username</Label>
                <Input
                  id="cleanerUsername"
                  placeholder="your-username"
                  value={cleanerUsername}
                  onChange={e => setCleanerUsername(e.target.value)}
                  className="h-11"
                  autoComplete="username"
                  autoFocus
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="cleanerPw">Password</Label>
                  <button
                    type="button"
                    onClick={() => setForgotOpen(true)}
                    className="text-xs text-primary hover:underline"
                  >
                    Forgot credentials?
                  </button>
                </div>
                <div className="relative">
                  <Input
                    id="cleanerPw"
                    type={showCleanerPw ? "text" : "password"}
                    placeholder="••••••••"
                    value={cleanerPassword}
                    onChange={e => setCleanerPassword(e.target.value)}
                    className="h-11 pr-10"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    onClick={() => setShowCleanerPw(v => !v)}
                    tabIndex={-1}
                  >
                    {showCleanerPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <Button type="submit" className="w-full h-11 text-base font-medium" disabled={cleanerLogin.isPending}>
                {cleanerLogin.isPending
                  ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Signing in...</>
                  : <><ArrowRight className="mr-2 h-4 w-4" />Sign In</>
                }
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                Don't have an account? Ask your admin for a cleaner invite.
              </p>
            </form>
          )}

          {/* ── Manager ── */}
          {tab === "manager" && (
            <form onSubmit={handleManagerLogin} className="space-y-5">
              {managerAlreadyVerified ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 flex items-start gap-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm font-medium text-emerald-800">Access verified</p>
                    <p className="text-xs text-emerald-600 mt-0.5">Your manager invitation has already been accepted.</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <Label htmlFor="inviteCode">Invite Token</Label>
                  <Input
                    id="inviteCode"
                    placeholder="Paste your invite token..."
                    value={inviteCode}
                    onChange={e => setInviteCode(e.target.value)}
                    className="h-11 font-mono text-sm"
                    autoFocus
                  />
                  <p className="text-xs text-muted-foreground">
                    Paste the full token from the invite link your admin sent you.
                  </p>
                </div>
              )}
              <Button type="submit" className="w-full h-11 text-base font-medium">
                {managerAlreadyVerified ? "Access Manager Dashboard" : "Verify & Continue"}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
              <div className="flex items-center justify-between">
                {managerAlreadyVerified && (
                  <button
                    type="button"
                    className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                    onClick={() => {
                      localStorage.removeItem("manager_verified");
                      window.location.reload();
                    }}
                  >
                    Use a different invite token
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setForgotOpen(true)}
                  className="text-xs text-primary hover:underline ml-auto"
                >
                  Need help with access?
                </button>
              </div>
            </form>
          )}

          {/* ── Admin ── */}
          {tab === "admin" && (
            <form onSubmit={handleAdminLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="adminUsername">Username</Label>
                <Input
                  id="adminUsername"
                  placeholder="admin"
                  value={adminUsername}
                  onChange={e => setAdminUsername(e.target.value)}
                  className="h-11"
                  autoComplete="username"
                  autoFocus
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="adminPassword">Password</Label>
                  <button
                    type="button"
                    onClick={() => setForgotOpen(true)}
                    className="text-xs text-primary hover:underline"
                  >
                    Forgot credentials?
                  </button>
                </div>
                <div className="relative">
                  <Input
                    id="adminPassword"
                    type={showAdminPw ? "text" : "password"}
                    placeholder="••••••••"
                    value={adminPassword}
                    onChange={e => setAdminPassword(e.target.value)}
                    className="h-11 pr-11"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    onClick={() => setShowAdminPw(v => !v)}
                    tabIndex={-1}
                  >
                    {showAdminPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <Button type="submit" className="w-full h-11 text-base font-medium" disabled={adminLogin.isPending}>
                {adminLogin.isPending ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Signing in...</>
                ) : (
                  <><Lock className="mr-2 h-4 w-4" />Sign In to Admin Portal</>
                )}
              </Button>
            </form>
          )}

          <p className="text-center text-xs text-muted-foreground mt-8">
            Manager & cleaner access requires an invitation from your admin.
          </p>
        </div>
      </div>

      {/* Forgot credentials dialog */}
      <ForgotCredentialsDialog
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        tab={tab}
      />
    </div>
  );
}

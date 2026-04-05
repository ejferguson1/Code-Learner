import { useEffect, useState } from "react";
import { useParams, useLocation } from "wouter";
import { useVerifyInvitation, useRegisterCleaner } from "@workspace/api-client-react";
import { useRole } from "@/hooks/use-role";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ClipboardCheck, CheckCircle2, XCircle, Loader2, Eye, EyeOff, ArrowRight } from "lucide-react";

export default function InvitePage() {
  const { token } = useParams();
  const [, setLocation] = useLocation();
  const { setRole } = useRole();
  const { toast } = useToast();

  const [verified, setVerified] = useState<boolean | null>(null);
  const [inviteRole, setInviteRole] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);

  // Cleaner account creation form state
  const [form, setForm] = useState({ name: "", username: "", password: "", confirmPassword: "", email: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [accountCreated, setAccountCreated] = useState(false);

  const verify = useVerifyInvitation(token || "");
  const registerCleaner = useRegisterCleaner();

  useEffect(() => {
    if (verify.data !== undefined) {
      setVerified(verify.data.valid);
      setInviteRole(verify.data.role ?? "manager");
      setEmail(verify.data.email ?? null);
    }
  }, [verify.data]);

  // Manager: grant access immediately after verification
  const handleManagerAccess = () => {
    localStorage.setItem("manager_verified", "true");
    setRole("manager");
    setLocation("/manager");
  };

  // Cleaner: submit account creation form
  const handleCleanerRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      toast({ title: "Passwords don't match", variant: "destructive" });
      return;
    }
    if (form.password.length < 6) {
      toast({ title: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }
    registerCleaner.mutate({
      data: {
        token: token!,
        name: form.name,
        username: form.username,
        password: form.password,
        ...(form.email ? { email: form.email } : {}),
      },
    }, {
      onSuccess: (cleaner) => {
        setAccountCreated(true);
        // Store cleaner info and log them in
        localStorage.setItem("cleaner_name", cleaner.name);
        localStorage.setItem("cleaner_username", cleaner.username);
        sessionStorage.setItem("supplytrack_role", "cleaner");
        setRole("cleaner");
      },
      onError: (err: any) => {
        const msg = err?.response?.data?.error ?? err?.message ?? "Account creation failed.";
        toast({ title: "Registration failed", description: msg, variant: "destructive" });
      },
    });
  };

  if (verify.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Verifying your invitation...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        {/* Branding */}
        <div className="text-center">
          <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-primary/10 mb-3">
            <ClipboardCheck className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-xl font-bold">SupplyTrack</h1>
          <p className="text-sm text-muted-foreground">Inventory Management Platform</p>
        </div>

        <Card className="shadow-sm">
          {/* Invalid invite */}
          {!verified && (
            <>
              <CardHeader className="text-center">
                <div className="flex justify-center mb-3">
                  <div className="h-14 w-14 rounded-full bg-destructive/10 flex items-center justify-center">
                    <XCircle className="h-7 w-7 text-destructive" />
                  </div>
                </div>
                <CardTitle>Invalid Invitation</CardTitle>
                <CardDescription>
                  This link is invalid or has already been used. Contact your admin for a new one.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="outline" className="w-full" onClick={() => setLocation("/")}>
                  Back to Sign In
                </Button>
              </CardContent>
            </>
          )}

          {/* Manager invite - accepted */}
          {verified && inviteRole === "manager" && (
            <>
              <CardHeader className="text-center">
                <div className="flex justify-center mb-3">
                  <div className="h-14 w-14 rounded-full bg-emerald-100 flex items-center justify-center">
                    <CheckCircle2 className="h-7 w-7 text-emerald-600" />
                  </div>
                </div>
                <CardTitle>Manager Access Granted</CardTitle>
                <CardDescription>
                  {email ? (
                    <>Welcome, <strong>{email}</strong>! You now have access to the property manager dashboard.</>
                  ) : (
                    <>Your invitation is valid. You now have manager access.</>
                  )}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button className="w-full gap-2" onClick={handleManagerAccess}>
                  Go to Manager Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </CardContent>
            </>
          )}

          {/* Cleaner invite - account creation */}
          {verified && inviteRole === "cleaner" && !accountCreated && (
            <>
              <CardHeader>
                <CardTitle>Create Your Account</CardTitle>
                <CardDescription>
                  You've been invited to join SupplyTrack as a cleaner.
                  {email && <> Invite sent to <strong>{email}</strong>.</>}
                  {" "}Set up your account to start logging inventory.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCleanerRegister} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Full Name <span className="text-destructive">*</span></Label>
                    <Input
                      id="name"
                      placeholder="Maria Garcia"
                      value={form.name}
                      onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                      required
                      autoFocus
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="username">Username <span className="text-destructive">*</span></Label>
                    <Input
                      id="username"
                      placeholder="mariagarcia"
                      value={form.username}
                      onChange={e => setForm(f => ({ ...f, username: e.target.value.toLowerCase().replace(/\s/g, "") }))}
                      required
                    />
                    <p className="text-xs text-muted-foreground">Used to sign in. Lowercase letters, numbers, underscores.</p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="regEmail">Email <span className="text-muted-foreground text-xs">(optional)</span></Label>
                    <Input
                      id="regEmail"
                      type="email"
                      placeholder="you@example.com"
                      value={form.email}
                      onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="password">Password <span className="text-destructive">*</span></Label>
                    <div className="relative">
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        placeholder="Min. 6 characters"
                        value={form.password}
                        onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                        required
                        className="pr-10"
                      />
                      <button
                        type="button"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        onClick={() => setShowPassword(v => !v)}
                        tabIndex={-1}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="confirmPassword">Confirm Password <span className="text-destructive">*</span></Label>
                    <Input
                      id="confirmPassword"
                      type="password"
                      placeholder="Repeat password"
                      value={form.confirmPassword}
                      onChange={e => setForm(f => ({ ...f, confirmPassword: e.target.value }))}
                      required
                      className={form.confirmPassword && form.password !== form.confirmPassword ? "border-destructive" : ""}
                    />
                    {form.confirmPassword && form.password !== form.confirmPassword && (
                      <p className="text-xs text-destructive">Passwords don't match</p>
                    )}
                  </div>

                  <Button type="submit" className="w-full gap-2" disabled={registerCleaner.isPending}>
                    {registerCleaner.isPending ? (
                      <><Loader2 className="h-4 w-4 animate-spin" />Creating Account...</>
                    ) : (
                      <>Create Account <ArrowRight className="h-4 w-4" /></>
                    )}
                  </Button>
                </form>
              </CardContent>
            </>
          )}

          {/* Cleaner account created successfully */}
          {verified && inviteRole === "cleaner" && accountCreated && (
            <>
              <CardHeader className="text-center">
                <div className="flex justify-center mb-3">
                  <div className="h-14 w-14 rounded-full bg-emerald-100 flex items-center justify-center">
                    <CheckCircle2 className="h-7 w-7 text-emerald-600" />
                  </div>
                </div>
                <CardTitle>Account Created!</CardTitle>
                <CardDescription>
                  Welcome to SupplyTrack, <strong>{form.name}</strong>! Your account is ready.
                  You can now sign in with your username and password anytime.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button className="w-full gap-2" onClick={() => setLocation("/cleaner")}>
                  Start Using SupplyTrack
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </CardContent>
            </>
          )}
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          Having trouble? Contact your SupplyTrack admin.
        </p>
      </div>
    </div>
  );
}

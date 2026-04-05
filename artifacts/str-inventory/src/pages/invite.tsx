import { useEffect, useState } from "react";
import { useParams, useLocation } from "wouter";
import { useVerifyInvitation } from "@workspace/api-client-react";
import { useRole } from "@/hooks/use-role";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ClipboardCheck, CheckCircle2, XCircle, Loader2 } from "lucide-react";

export default function InvitePage() {
  const { token } = useParams();
  const [, setLocation] = useLocation();
  const { setRole } = useRole();
  const [verified, setVerified] = useState<boolean | null>(null);
  const [email, setEmail] = useState<string | null>(null);

  const verify = useVerifyInvitation(token || "");

  useEffect(() => {
    if (verify.data !== undefined) {
      setVerified(verify.data.valid);
      setEmail(verify.data.email ?? null);
    }
  }, [verify.data]);

  const handleAccess = () => {
    localStorage.setItem("manager_verified", "true");
    setRole("manager");
    setLocation("/manager");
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
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="flex items-center justify-center gap-2 mb-2">
            <ClipboardCheck className="h-8 w-8 text-primary" />
            <span className="text-2xl font-bold">SupplyTrack</span>
          </div>
        </div>

        <Card>
          <CardHeader className="text-center">
            {verified ? (
              <>
                <div className="flex justify-center mb-2">
                  <div className="h-16 w-16 rounded-full bg-green-100 flex items-center justify-center">
                    <CheckCircle2 className="h-8 w-8 text-green-600" />
                  </div>
                </div>
                <CardTitle>Invitation Accepted!</CardTitle>
                <CardDescription>
                  {email ? (
                    <>Welcome, <strong>{email}</strong>! You now have access to the property manager dashboard.</>
                  ) : (
                    <>Your invitation has been verified. You now have manager access.</>
                  )}
                </CardDescription>
              </>
            ) : (
              <>
                <div className="flex justify-center mb-2">
                  <div className="h-16 w-16 rounded-full bg-destructive/10 flex items-center justify-center">
                    <XCircle className="h-8 w-8 text-destructive" />
                  </div>
                </div>
                <CardTitle>Invalid Invitation</CardTitle>
                <CardDescription>
                  This invitation link is invalid or has already been used. Please contact your admin for a new link.
                </CardDescription>
              </>
            )}
          </CardHeader>
          <CardContent>
            {verified ? (
              <Button className="w-full" onClick={handleAccess}>
                Go to Manager Dashboard
              </Button>
            ) : (
              <Button variant="outline" className="w-full" onClick={() => setLocation("/")}>
                Back to Sign In
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

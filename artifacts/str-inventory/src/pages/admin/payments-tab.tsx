import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CheckCircle2, XCircle, AlertTriangle, CreditCard, ExternalLink,
  Copy, Check, Webhook, RefreshCw, Loader2, Info,
} from "lucide-react";

interface StripeStatus {
  configured: boolean;
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <Button variant="ghost" size="sm" onClick={copy} className="h-7 px-2 shrink-0 gap-1 text-xs">
      {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
      {copied ? "Copied" : "Copy"}
    </Button>
  );
}

export function PaymentsTab({ enabled }: { enabled: boolean }) {
  const [status, setStatus] = useState<StripeStatus | null>(null);
  const [loading, setLoading] = useState(false);

  const webhookUrl = `${window.location.origin}/api/stripe/webhook`;

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/stripe/status", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setStatus(data);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (enabled) fetchStatus();
  }, [enabled]);

  const isConfigured = status?.configured === true;

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Status card */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <CreditCard className="h-4 w-4" />
              Stripe Integration
            </CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={fetchStatus}
              disabled={loading}
              className="h-8 gap-1.5 text-xs"
            >
              {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
              Refresh
            </Button>
          </div>
          <CardDescription>
            Stripe powers secure payment checkout for property managers ordering supplies.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading && !status ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Checking connection…
            </div>
          ) : status === null ? (
            <p className="text-sm text-muted-foreground">Unable to check status.</p>
          ) : (
            <div className="flex items-center gap-3">
              {isConfigured ? (
                <>
                  <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-emerald-700">Connected</p>
                    <p className="text-xs text-muted-foreground">Stripe is configured and ready to accept payments.</p>
                  </div>
                  <Badge className="ml-auto bg-emerald-100 text-emerald-700 border-emerald-200 border text-xs">Active</Badge>
                </>
              ) : (
                <>
                  <XCircle className="h-5 w-5 text-destructive shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-destructive">Not configured</p>
                    <p className="text-xs text-muted-foreground">Add your Stripe Secret Key to enable payments.</p>
                  </div>
                  <Badge variant="destructive" className="ml-auto text-xs">Inactive</Badge>
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Setup Instructions */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Info className="h-4 w-4" />
            Setup Instructions
          </CardTitle>
          <CardDescription>
            Follow these steps to connect your Stripe account.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <ol className="space-y-4">
            {/* Step 1 */}
            <li className="flex gap-3">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">1</span>
              <div className="space-y-1 flex-1 min-w-0">
                <p className="text-sm font-medium">Get your Stripe Secret Key</p>
                <p className="text-xs text-muted-foreground">
                  Log in to your Stripe Dashboard and navigate to Developers → API Keys. Copy your <strong>Secret key</strong> (starts with <code className="bg-muted px-1 rounded text-xs">sk_live_</code> for live or <code className="bg-muted px-1 rounded text-xs">sk_test_</code> for test mode).
                </p>
                <a
                  href="https://dashboard.stripe.com/apikeys"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-1"
                >
                  Open Stripe API Keys <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </li>

            {/* Step 2 */}
            <li className="flex gap-3">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">2</span>
              <div className="space-y-1 flex-1 min-w-0">
                <p className="text-sm font-medium">Add the key to your environment secrets</p>
                <p className="text-xs text-muted-foreground">
                  In your Replit project, open the <strong>Secrets</strong> panel (padlock icon in the left sidebar) and add a secret named <code className="bg-muted px-1 rounded text-xs">STRIPE_SECRET_KEY</code> with the key you copied. Then restart the API Server workflow.
                </p>
              </div>
            </li>

            {/* Step 3 */}
            <li className="flex gap-3">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">3</span>
              <div className="space-y-1 flex-1 min-w-0">
                <p className="text-sm font-medium">Register the webhook endpoint in Stripe</p>
                <p className="text-xs text-muted-foreground">
                  In Stripe Dashboard, go to Developers → Webhooks → Add endpoint. Paste the URL below and listen for the <code className="bg-muted px-1 rounded text-xs">checkout.session.completed</code> event.
                </p>
                <div className="flex items-center gap-2 mt-2 bg-muted/50 border rounded-md px-3 py-2">
                  <code className="text-xs font-mono flex-1 min-w-0 truncate">{webhookUrl}</code>
                  <CopyButton value={webhookUrl} />
                </div>
                <a
                  href="https://dashboard.stripe.com/webhooks/create"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-1"
                >
                  Create webhook in Stripe <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </li>

            {/* Step 4 */}
            <li className="flex gap-3">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">4</span>
              <div className="space-y-1 flex-1 min-w-0">
                <p className="text-sm font-medium">Add the webhook signing secret</p>
                <p className="text-xs text-muted-foreground">
                  After creating the webhook, Stripe will show you a <strong>Signing secret</strong> (starts with <code className="bg-muted px-1 rounded text-xs">whsec_</code>). Add it to Replit Secrets as <code className="bg-muted px-1 rounded text-xs">STRIPE_WEBHOOK_SECRET</code>. This verifies that webhook events are genuinely from Stripe.
                </p>
              </div>
            </li>
          </ol>

          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 flex items-start gap-2 mt-2">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-800">
              Use <strong>test mode keys</strong> (starting with <code className="font-mono bg-amber-100 px-0.5 rounded">sk_test_</code>) during development. Switch to live keys only when you're ready to accept real payments.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Webhook events info */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Webhook className="h-4 w-4" />
            Webhook Events
          </CardTitle>
          <CardDescription>Events this app listens for.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div className="flex items-center justify-between rounded-md border px-3 py-2.5 text-sm">
              <div className="flex items-center gap-2">
                <CheckCircle2 className={`h-4 w-4 shrink-0 ${isConfigured ? "text-emerald-500" : "text-muted-foreground"}`} />
                <code className="text-xs font-mono">checkout.session.completed</code>
              </div>
              <Badge variant="outline" className="text-xs">Required</Badge>
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            When a manager completes payment on Stripe, this event marks the invoice as paid, deducts inventory, and auto-delivers the order.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

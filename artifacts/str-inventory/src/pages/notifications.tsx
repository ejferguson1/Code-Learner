import { useState } from "react";
import { 
  useListNotifications, 
  useMarkNotificationRead,
  usePostManagerInvoicesIdApprove,
  usePostManagerInvoicesIdDecline,
  useGetManagerInvoices,
  getListNotificationsQueryKey,
  getGetDashboardSummaryQueryKey,
  getGetManagerInvoicesQueryKey,
  getGetLowStockAlertsQueryKey,
  getGetAdminInvoicesQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  Bell, Package, AlertTriangle, CheckCircle2, Clock, ArrowLeft,
  Send, Loader2, X, ShoppingCart, ChevronRight, CreditCard, Lock,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import { useRole } from "@/hooks/use-role";

function formatCardNumber(v: string) {
  return v.replace(/\D/g, "").slice(0, 16).replace(/(.{4})/g, "$1 ").trim();
}
function formatExpiry(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 4);
  return d.length >= 3 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

function RestockDetailDialog({
  notif,
  open,
  onClose,
}: {
  notif: any;
  open: boolean;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const approveInvoice = usePostManagerInvoicesIdApprove();
  const declineInvoice = usePostManagerInvoicesIdDecline();

  const [step, setStep] = useState<"review" | "payment" | "done">("review");
  const [payment, setPayment] = useState({ name: "", card: "", expiry: "", cvv: "" });
  const [paymentError, setPaymentError] = useState("");

  const { data: invoices } = useGetManagerInvoices(
    { propertyId: notif.propertyId },
    { query: { enabled: open && !!notif.propertyId && !!notif.invoiceId } }
  );

  const invoice = invoices?.find((i: any) => i.id === notif.invoiceId);
  const isDraft = invoice?.status === "draft";
  const isApproved = invoice?.status === "approved" || invoice?.status === "paid";
  const isRejected = invoice?.status === "rejected";

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetManagerInvoicesQueryKey({ propertyId: notif.propertyId }) });
    queryClient.invalidateQueries({ queryKey: getGetLowStockAlertsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetAdminInvoicesQueryKey() });
  };

  const handleClose = () => {
    setStep("review");
    setPayment({ name: "", card: "", expiry: "", cvv: "" });
    setPaymentError("");
    onClose();
  };

  const markRead = useMarkNotificationRead();

  const handleDecline = () => {
    if (!notif.invoiceId) return;
    declineInvoice.mutate({ id: notif.invoiceId }, {
      onSuccess: () => {
        // Mark notification as read so it disappears from manager's view
        // (invoice record stays on admin side as "rejected")
        if (notif.id) markRead.mutate({ id: notif.id });
        invalidate();
        handleClose();
        toast({ title: "Declined", description: "Got it — you'll handle this one yourself." });
      },
      onError: () => toast({ title: "Failed to decline", variant: "destructive" }),
    });
  };

  const validatePayment = () => {
    if (!payment.name.trim()) return "Cardholder name is required.";
    const digits = payment.card.replace(/\s/g, "");
    if (digits.length < 13 || digits.length > 19) return "Enter a valid card number.";
    if (!/^\d{2}\/\d{2}$/.test(payment.expiry)) return "Enter expiry as MM/YY.";
    if (!/^\d{3,4}$/.test(payment.cvv)) return "Enter a valid CVV.";
    return "";
  };

  const handleConfirmPayment = () => {
    const err = validatePayment();
    if (err) { setPaymentError(err); return; }
    setPaymentError("");
    if (!notif.invoiceId) return;
    approveInvoice.mutate({ id: notif.invoiceId }, {
      onSuccess: () => {
        invalidate();
        setStep("done");
      },
      onError: () => toast({ title: "Failed to confirm restock", variant: "destructive" }),
    });
  };

  const canAct = isDraft;

  return (
    <Dialog open={open} onOpenChange={v => !v && handleClose()}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-1">
            <div className={`p-2 rounded-full flex-shrink-0 ${step === "done" || isApproved ? "bg-emerald-100" : isRejected ? "bg-muted" : "bg-amber-100"}`}>
              {step === "done" || isApproved
                ? <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                : isRejected
                ? <X className="h-4 w-4 text-muted-foreground" />
                : <AlertTriangle className="h-4 w-4 text-amber-600" />
              }
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-base leading-snug">
                {step === "payment" ? "Payment Details" : step === "done" ? "Restock Confirmed!" : `Low Stock Alert — ${notif.propertyName}`}
              </DialogTitle>
              <DialogDescription className="text-xs mt-0.5">
                {formatDistanceToNow(new Date(notif.createdAt), { addSuffix: true })}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* STEP: Review */}
        {step === "review" && (
          <div className="space-y-4">
            {isApproved && (
              <Badge className="gap-1 bg-emerald-100 text-emerald-700 border-emerald-200 border">
                <CheckCircle2 className="h-3 w-3" /> Restock Accepted
              </Badge>
            )}
            {isRejected && (
              <Badge variant="outline" className="gap-1 text-muted-foreground">
                <X className="h-3 w-3" /> Declined
              </Badge>
            )}

            {!isApproved && !isRejected && (
              <p className="text-sm text-muted-foreground">The following items are running low at this property.</p>
            )}

            {invoice ? (
              <div className="rounded-lg border overflow-hidden divide-y">
                {invoice.items.map((item: any, i: number) => {
                  const unitPrice = parseFloat(item.unitPrice ?? 0);
                  const lineTotal = unitPrice > 0 ? unitPrice * item.qty : null;
                  return (
                    <div key={i} className="flex items-center justify-between px-3 py-2.5 bg-card text-sm">
                      <div className="flex items-center gap-2 min-w-0">
                        <Package className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                        <div className="min-w-0">
                          <p className="font-medium truncate">{item.amenityName}</p>
                          <p className="text-[11px] text-muted-foreground">
                            Qty: {item.qty}{unitPrice > 0 ? ` · $${unitPrice.toFixed(2)} ea` : ""}
                          </p>
                        </div>
                      </div>
                      <span className="font-semibold text-sm flex-shrink-0 ml-3">
                        {lineTotal !== null ? `$${lineTotal.toFixed(2)}` : "—"}
                      </span>
                    </div>
                  );
                })}
                <div className="flex items-center justify-between px-3 py-2.5 bg-muted/40">
                  <span className="text-xs font-medium text-muted-foreground">Estimated total</span>
                  <span className="font-bold text-sm">
                    {invoice.subtotal > 0 ? `$${parseFloat(invoice.subtotal).toFixed(2)}` : "—"}
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border bg-muted/20 px-3 py-2.5">
                <p className="text-sm whitespace-pre-line">{notif.message}</p>
              </div>
            )}

            {invoice?.notes && (
              <p className="text-xs text-muted-foreground italic px-1">Note: {invoice.notes}</p>
            )}

            {canAct && (
              <div className="flex flex-col gap-2 pt-1">
                <Button
                  className="w-full gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={() => setStep("payment")}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Yes, restock for me
                </Button>
                <Button
                  variant="outline"
                  className="w-full gap-2 text-muted-foreground"
                  onClick={handleDecline}
                  disabled={declineInvoice.isPending}
                >
                  {declineInvoice.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
                  No thanks, I'll handle it
                </Button>
              </div>
            )}

            {isApproved && (
              <p className="text-xs text-emerald-700 font-medium flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5" />
                You approved this restock. We'll take care of it!
              </p>
            )}
            {isRejected && (
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <X className="h-3.5 w-3.5" />
                You declined this restock — you'll handle it yourself.
              </p>
            )}
          </div>
        )}

        {/* STEP: Payment */}
        {step === "payment" && (
          <div className="space-y-4">
            {invoice && (
              <div className="rounded-lg border bg-muted/30 px-3 py-2.5 text-sm divide-y">
                {invoice.items.map((item: any, i: number) => (
                  <div key={i} className="flex justify-between py-1.5 first:pt-0 last:pb-0">
                    <span className="font-medium">{item.amenityName}</span>
                    <span className="text-muted-foreground text-xs">
                      {item.qty} × {item.unitPrice > 0 ? `$${item.unitPrice.toFixed(2)}` : "—"}
                    </span>
                  </div>
                ))}
                {invoice.subtotal > 0 && (
                  <div className="flex justify-between pt-2 font-semibold">
                    <span>Total</span>
                    <span>${invoice.subtotal.toFixed(2)}</span>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">Cardholder Name</Label>
                <Input
                  placeholder="Name on card"
                  value={payment.name}
                  onChange={e => setPayment(p => ({ ...p, name: e.target.value }))}
                  className="h-10"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Card Number</Label>
                <div className="relative">
                  <Input
                    placeholder="1234 5678 9012 3456"
                    value={payment.card}
                    onChange={e => setPayment(p => ({ ...p, card: formatCardNumber(e.target.value) }))}
                    className="h-10 pr-9"
                    inputMode="numeric"
                  />
                  <CreditCard className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Expiry</Label>
                  <Input
                    placeholder="MM/YY"
                    value={payment.expiry}
                    onChange={e => setPayment(p => ({ ...p, expiry: formatExpiry(e.target.value) }))}
                    className="h-10"
                    inputMode="numeric"
                    maxLength={5}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">CVV</Label>
                  <Input
                    placeholder="123"
                    value={payment.cvv}
                    onChange={e => setPayment(p => ({ ...p, cvv: e.target.value.replace(/\D/g, "").slice(0, 4) }))}
                    className="h-10"
                    inputMode="numeric"
                    type="password"
                    maxLength={4}
                  />
                </div>
              </div>
              {paymentError && <p className="text-xs text-destructive">{paymentError}</p>}
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Lock className="h-3 w-3" />
              Payments are processed securely — no charge until the restock is completed.
            </div>

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1 gap-1" onClick={() => setStep("review")} disabled={approveInvoice.isPending}>
                Back
              </Button>
              <Button className="flex-1 gap-1" onClick={handleConfirmPayment} disabled={approveInvoice.isPending}>
                {approveInvoice.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
                Confirm & Pay
              </Button>
            </div>
          </div>
        )}

        {/* STEP: Done */}
        {step === "done" && (
          <div className="space-y-4 text-center py-2">
            <div className="mx-auto w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center">
              <CheckCircle2 className="h-7 w-7 text-emerald-600" />
            </div>
            <div>
              <p className="font-semibold text-base">Restock confirmed!</p>
              <p className="text-sm text-muted-foreground mt-1">
                We'll get everything restocked for {notif.propertyName}. You'll receive a notification when it's on its way.
              </p>
            </div>
            <Button className="w-full" onClick={handleClose}>Done</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function RestockInvoiceCard({
  notif,
}: {
  notif: any;
}) {
  const [open, setOpen] = useState(false);

  const { data: invoices } = useGetManagerInvoices(
    { propertyId: notif.propertyId },
    { query: { enabled: !!notif.propertyId && !!notif.invoiceId } }
  );

  const invoice = invoices?.find((i: any) => i.id === notif.invoiceId);
  const isApproved = invoice?.status === "approved" || invoice?.status === "paid";
  const isRejected = invoice?.status === "rejected";
  const isDraft = invoice?.status === "draft";
  const itemCount = invoice?.items?.length ?? 0;

  return (
    <>
      <Card
        className={`cursor-pointer transition-all hover:shadow-md active:scale-[0.99] ${
          notif.read || isRejected
            ? "opacity-70 bg-muted/20"
            : isApproved
            ? "border-emerald-200 bg-emerald-50/20"
            : "border-amber-300 shadow-sm bg-amber-50/20"
        }`}
        onClick={() => setOpen(true)}
      >
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-full flex-shrink-0 ${isApproved ? "bg-emerald-100" : isRejected ? "bg-muted" : "bg-amber-100"}`}>
              <AlertTriangle className={`h-4 w-4 ${isApproved ? "text-emerald-600" : isRejected ? "text-muted-foreground" : "text-amber-600"}`} />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="font-semibold text-sm text-foreground">
                  Low Stock Alert — {notif.propertyName}
                </p>
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  {formatDistanceToNow(new Date(notif.createdAt), { addSuffix: true })}
                </span>
              </div>

              <div className="flex items-center gap-2 mt-1 flex-wrap">
                {itemCount > 0 && (
                  <span className="text-xs text-muted-foreground">
                    {itemCount} item{itemCount !== 1 ? "s" : ""} low
                    {invoice?.subtotal > 0 ? ` · $${invoice.subtotal.toFixed(2)}` : ""}
                  </span>
                )}
                {isApproved && (
                  <Badge className="text-[10px] h-4 px-1.5 bg-emerald-100 text-emerald-700 border-emerald-200 border gap-0.5">
                    <CheckCircle2 className="h-2.5 w-2.5" />
                    Accepted
                  </Badge>
                )}
                {isRejected && (
                  <Badge variant="outline" className="text-[10px] h-4 px-1.5 text-muted-foreground gap-0.5">
                    <X className="h-2.5 w-2.5" />
                    Declined
                  </Badge>
                )}
                {isDraft && !notif.read && (
                  <Badge className="text-[10px] h-4 px-1.5 bg-amber-100 text-amber-700 border-amber-200 border gap-0.5">
                    Action needed
                  </Badge>
                )}
              </div>
            </div>

            <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </div>
        </CardContent>
      </Card>

      <RestockDetailDialog notif={notif} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export default function Notifications() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { role } = useRole();
  const { data: notifications, isLoading } = useListNotifications();
  const markRead = useMarkNotificationRead();

  const handleMarkRead = (id: number) => {
    markRead.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
      },
      onError: () => {
        toast({ title: "Failed to update notification", variant: "destructive" });
      }
    });
  };

  const getIcon = (type: string) => {
    switch (type) {
      case "low_stock": return <AlertTriangle className="h-5 w-5 text-destructive" />;
      case "restock_request": return <Send className="h-5 w-5 text-amber-600" />;
      case "order_placed": return <Package className="h-5 w-5 text-primary" />;
      case "order_confirmed": return <Clock className="h-5 w-5 text-yellow-500" />;
      case "order_delivered": return <CheckCircle2 className="h-5 w-5 text-green-600" />;
      default: return <Bell className="h-5 w-5 text-muted-foreground" />;
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-3xl mx-auto w-full">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto w-full">
      <div className="flex items-center gap-3">
        <Link href={role === "manager" ? "/manager" : "/"} className="hidden md:inline-flex">
          <Button variant="outline" size="icon" className="flex-shrink-0"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
          <p className="text-sm text-muted-foreground">Alerts and updates for your properties.</p>
        </div>
      </div>

      <div className="space-y-3">
        {notifications?.length === 0 ? (
          <div className="text-center py-16 border rounded-lg bg-card text-muted-foreground">
            <Bell className="h-12 w-12 mx-auto mb-4 opacity-20" />
            <p>You're all caught up!</p>
          </div>
        ) : (
          notifications?.map((notif) => {
            if (notif.type === "restock_request") {
              return (
                <RestockInvoiceCard
                  key={notif.id}
                  notif={notif}
                />
              );
            }

            return (
              <Card
                key={notif.id}
                className={`transition-colors ${notif.read ? "opacity-70 bg-muted/20" : "border-primary/30 shadow-sm"}`}
              >
                <CardContent className="p-4 flex items-start gap-4">
                  <div className={`mt-1 p-2 rounded-full ${notif.read ? "bg-muted" : "bg-primary/10"}`}>
                    {getIcon(notif.type)}
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between items-start gap-2">
                      <p className={`font-medium ${notif.read ? "text-muted-foreground" : "text-foreground"}`}>
                        {notif.propertyName}
                      </p>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {formatDistanceToNow(new Date(notif.createdAt), { addSuffix: true })}
                      </span>
                    </div>
                    <p className={`text-sm mt-1 ${notif.read ? "text-muted-foreground" : "text-foreground"}`}>
                      {notif.message}
                    </p>
                  </div>
                  {!notif.read && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs shrink-0"
                      onClick={() => handleMarkRead(notif.id)}
                      disabled={markRead.isPending}
                    >
                      Mark read
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}

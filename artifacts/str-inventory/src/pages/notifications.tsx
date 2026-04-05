import { 
  useListNotifications, 
  useMarkNotificationRead,
  usePostManagerInvoicesIdApprove,
  usePostManagerInvoicesIdDecline,
  useGetManagerInvoices,
  getListNotificationsQueryKey,
  getGetDashboardSummaryQueryKey,
  getGetManagerInvoicesQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Bell, Package, AlertTriangle, CheckCircle2, Clock, ArrowLeft,
  Send, Receipt, Loader2, DollarSign, X, ShoppingCart,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import { useRole } from "@/hooks/use-role";

function RestockInvoiceCard({
  notif,
  onMarkRead,
}: {
  notif: any;
  onMarkRead: (id: number) => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const approveInvoice = usePostManagerInvoicesIdApprove();
  const declineInvoice = usePostManagerInvoicesIdDecline();

  const { data: invoices } = useGetManagerInvoices(
    { propertyId: notif.propertyId },
    { query: { enabled: !!notif.propertyId && !!notif.invoiceId } }
  );

  const invoice = invoices?.find((i: any) => i.id === notif.invoiceId);
  const isPending = approveInvoice.isPending || declineInvoice.isPending;
  const isDraft = invoice?.status === "draft";
  const isApproved = invoice?.status === "approved" || invoice?.status === "paid";
  const isRejected = invoice?.status === "rejected";

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetManagerInvoicesQueryKey({ propertyId: notif.propertyId }) });
  };

  const handleAccept = () => {
    if (!notif.invoiceId) return;
    approveInvoice.mutate({ id: notif.invoiceId }, {
      onSuccess: () => {
        invalidate();
        toast({
          title: "Restock accepted!",
          description: "We'll get that restocked for you. You'll receive a follow-up once it's done.",
        });
      },
      onError: () => toast({ title: "Failed to accept restock", variant: "destructive" }),
    });
  };

  const handleDecline = () => {
    if (!notif.invoiceId) return;
    declineInvoice.mutate({ id: notif.invoiceId }, {
      onSuccess: () => {
        invalidate();
        toast({ title: "Declined", description: "Got it — you'll handle this one yourself." });
      },
      onError: () => toast({ title: "Failed to decline", variant: "destructive" }),
    });
  };

  return (
    <Card
      className={`transition-colors ${
        notif.read || isRejected
          ? "opacity-70 bg-muted/20"
          : isApproved
          ? "border-emerald-200 bg-emerald-50/20"
          : "border-amber-300 shadow-sm bg-amber-50/20"
      }`}
    >
      <CardContent className="p-5 space-y-4">
        {/* Header */}
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 p-2 rounded-full flex-shrink-0 ${
              isApproved
                ? "bg-emerald-100"
                : isRejected
                ? "bg-muted"
                : "bg-amber-100"
            }`}
          >
            <AlertTriangle
              className={`h-4 w-4 ${
                isApproved
                  ? "text-emerald-600"
                  : isRejected
                  ? "text-muted-foreground"
                  : "text-amber-600"
              }`}
            />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="font-semibold text-foreground">
                Low Stock Alert — {notif.propertyName}
              </p>
              <div className="flex items-center gap-2">
                {isApproved && (
                  <Badge className="text-xs bg-emerald-100 text-emerald-700 border-emerald-200 border gap-1">
                    <CheckCircle2 className="h-3 w-3" />
                    Restock Accepted
                  </Badge>
                )}
                {isRejected && (
                  <Badge variant="outline" className="text-xs text-muted-foreground gap-1">
                    <X className="h-3 w-3" />
                    Declined
                  </Badge>
                )}
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  {formatDistanceToNow(new Date(notif.createdAt), { addSuffix: true })}
                </span>
              </div>
            </div>
            <p className="text-sm text-muted-foreground mt-0.5">
              The following items are running low at this property.
            </p>
          </div>
        </div>

        {/* Items list from invoice */}
        {invoice ? (
          <div className="rounded-lg border bg-background divide-y">
            {invoice.items.map((item: any, i: number) => (
              <div key={i} className="flex items-center justify-between px-3 py-2 text-sm">
                <div className="flex items-center gap-2">
                  <ShoppingCart className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                  <span className="font-medium">{item.amenityName}</span>
                </div>
                <div className="flex items-center gap-3 text-muted-foreground text-xs">
                  <span>Qty: {item.qty}</span>
                  {item.unitPrice > 0 && (
                    <span>${item.unitPrice.toFixed(2)} ea</span>
                  )}
                </div>
              </div>
            ))}
            <div className="flex items-center justify-between px-3 py-2 bg-muted/30">
              <span className="text-xs text-muted-foreground">Estimated restock cost</span>
              <span className="font-bold text-sm">${invoice.subtotal.toFixed(2)}</span>
            </div>
          </div>
        ) : (
          /* Fallback: parse message if invoice not loaded yet */
          <div className="rounded-lg border bg-background px-3 py-2.5">
            <p className="text-sm text-foreground whitespace-pre-line">{notif.message}</p>
          </div>
        )}

        {/* Notes from admin */}
        {invoice?.notes && (
          <p className="text-xs text-muted-foreground italic px-1">Note: {invoice.notes}</p>
        )}

        {/* Action buttons — only when offer is still open (draft) */}
        {isDraft && !notif.read && (
          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <Button
              className="flex-1 gap-2 bg-amber-600 hover:bg-amber-700 text-white"
              onClick={handleAccept}
              disabled={isPending}
            >
              {approveInvoice.isPending
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : <CheckCircle2 className="h-4 w-4" />
              }
              Yes, restock for me
            </Button>
            <Button
              variant="outline"
              className="flex-1 gap-2 text-muted-foreground"
              onClick={handleDecline}
              disabled={isPending}
            >
              {declineInvoice.isPending
                ? <Loader2 className="h-4 w-4 animate-spin" />
                : <X className="h-4 w-4" />
              }
              No thanks, I'll handle it
            </Button>
          </div>
        )}

        {/* Already-acted state */}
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
      </CardContent>
    </Card>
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
                  onMarkRead={handleMarkRead}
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

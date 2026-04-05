import { 
  useListNotifications, 
  useMarkNotificationRead,
  usePostManagerInvoicesIdApprove,
  useGetManagerInvoices,
  getListNotificationsQueryKey,
  getGetDashboardSummaryQueryKey,
  getGetManagerInvoicesQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bell, Package, AlertTriangle, CheckCircle2, Clock, ArrowLeft, Send, Receipt, Loader2, DollarSign } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import { useRole } from "@/hooks/use-role";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

function RestockInvoiceCard({
  notif,
  onMarkRead,
  markReadPending,
}: {
  notif: any;
  onMarkRead: (id: number) => void;
  markReadPending: boolean;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [detailOpen, setDetailOpen] = useState(false);
  const approveInvoice = usePostManagerInvoicesIdApprove();

  const { data: invoices } = useGetManagerInvoices(
    { propertyId: notif.propertyId },
    { query: { enabled: !!notif.propertyId && !!notif.invoiceId } }
  );

  const invoice = invoices?.find((i: any) => i.id === notif.invoiceId);

  const handleApprove = () => {
    if (!notif.invoiceId) return;
    approveInvoice.mutate({ id: notif.invoiceId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetManagerInvoicesQueryKey({ propertyId: notif.propertyId }) });
        toast({ title: "Restock approved!", description: "The admin has been notified and the order is being processed." });
        setDetailOpen(false);
      },
      onError: () => toast({ title: "Failed to approve restock", variant: "destructive" }),
    });
  };

  return (
    <>
      <Card className={`transition-colors ${notif.read ? 'opacity-70 bg-muted/20' : 'border-amber-300 shadow-sm bg-amber-50/30'}`}>
        <CardContent className="p-4">
          <div className="flex items-start gap-4">
            <div className={`mt-1 p-2 rounded-full flex-shrink-0 ${notif.read ? 'bg-muted' : 'bg-amber-100'}`}>
              <Send className={`h-5 w-5 ${notif.read ? 'text-muted-foreground' : 'text-amber-600'}`} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <p className={`font-semibold ${notif.read ? 'text-muted-foreground' : 'text-foreground'}`}>
                    Restock Request — {notif.propertyName}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {formatDistanceToNow(new Date(notif.createdAt), { addSuffix: true })}
                  </p>
                </div>
                {notif.invoiceId && invoice && (
                  <Badge variant="outline" className="text-xs shrink-0">
                    ${invoice.subtotal.toFixed(2)}
                  </Badge>
                )}
              </div>
              <p className={`text-sm mt-1 ${notif.read ? 'text-muted-foreground' : 'text-foreground'}`}>
                {notif.message}
              </p>

              {notif.invoiceId && (
                <div className="flex items-center gap-2 mt-3 flex-wrap">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs gap-1"
                    onClick={() => setDetailOpen(true)}
                  >
                    <Receipt className="h-3.5 w-3.5" />
                    View Invoice
                  </Button>
                  {!notif.read && invoice && invoice.status === "sent" && (
                    <Button
                      size="sm"
                      className="h-7 text-xs gap-1 bg-amber-600 hover:bg-amber-700"
                      onClick={handleApprove}
                      disabled={approveInvoice.isPending}
                    >
                      {approveInvoice.isPending
                        ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        : <CheckCircle2 className="h-3.5 w-3.5" />
                      }
                      Approve Restock
                    </Button>
                  )}
                  {invoice && invoice.status === "approved" && (
                    <Badge className="h-6 text-xs bg-emerald-100 text-emerald-700 border-emerald-200 border">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Approved
                    </Badge>
                  )}
                  {invoice && invoice.status === "paid" && (
                    <Badge className="h-6 text-xs bg-blue-100 text-blue-700 border-blue-200 border">
                      <DollarSign className="h-3 w-3 mr-1" />
                      Paid
                    </Badge>
                  )}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Invoice detail dialog */}
      {invoice && (
        <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
          <DialogContent className="sm:max-w-lg max-h-[90vh] flex flex-col">
            <DialogHeader className="flex-shrink-0">
              <DialogTitle className="flex items-center gap-2">
                <Receipt className="h-5 w-5 text-primary" />
                Restock Invoice #{invoice.id}
              </DialogTitle>
              <DialogDescription>
                {invoice.propertyName} · {format(new Date(invoice.createdAt), "MMM d, yyyy")}
              </DialogDescription>
            </DialogHeader>

            <div className="flex-1 overflow-y-auto space-y-4 py-2">
              {invoice.notes && (
                <div className="rounded-lg bg-muted/40 border px-3 py-2 text-sm text-muted-foreground">
                  {invoice.notes}
                </div>
              )}

              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead className="text-center">Qty</TableHead>
                    <TableHead className="text-right">Unit Price</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoice.items.map((item: any, i: number) => (
                    <TableRow key={i}>
                      <TableCell className="font-medium">{item.amenityName}</TableCell>
                      <TableCell className="text-center">{item.qty}</TableCell>
                      <TableCell className="text-right">${item.unitPrice.toFixed(2)}</TableCell>
                      <TableCell className="text-right font-medium">${item.total.toFixed(2)}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="border-t-2">
                    <TableCell colSpan={3} className="text-right font-bold">Total</TableCell>
                    <TableCell className="text-right font-bold text-lg">${invoice.subtotal.toFixed(2)}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>

              {invoice.status === "sent" && (
                <div className="flex justify-end">
                  <Button
                    className="gap-2 bg-amber-600 hover:bg-amber-700"
                    onClick={handleApprove}
                    disabled={approveInvoice.isPending}
                  >
                    {approveInvoice.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    Approve & Authorize Payment
                  </Button>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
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
      case 'low_stock': return <AlertTriangle className="h-5 w-5 text-destructive" />;
      case 'restock_request': return <Send className="h-5 w-5 text-amber-600" />;
      case 'order_placed': return <Package className="h-5 w-5 text-primary" />;
      case 'order_confirmed': return <Clock className="h-5 w-5 text-yellow-500" />;
      case 'order_delivered': return <CheckCircle2 className="h-5 w-5 text-green-600" />;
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
      <div className="flex items-center gap-4">
        <Link href={role === "manager" ? "/manager" : "/"}>
          <Button variant="outline" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Notifications</h1>
          <p className="text-muted-foreground">Alerts and updates for your properties.</p>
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
            if (notif.type === "restock_request" && role === "manager") {
              return (
                <RestockInvoiceCard
                  key={notif.id}
                  notif={notif}
                  onMarkRead={handleMarkRead}
                  markReadPending={markRead.isPending}
                />
              );
            }

            return (
              <Card key={notif.id} className={`transition-colors ${notif.read ? 'opacity-70 bg-muted/20' : 'border-primary/30 shadow-sm'}`}>
                <CardContent className="p-4 flex items-start gap-4">
                  <div className={`mt-1 p-2 rounded-full ${notif.read ? 'bg-muted' : 'bg-primary/10'}`}>
                    {getIcon(notif.type)}
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between items-start gap-2">
                      <p className={`font-medium ${notif.read ? 'text-muted-foreground' : 'text-foreground'}`}>
                        {notif.propertyName}
                      </p>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {formatDistanceToNow(new Date(notif.createdAt), { addSuffix: true })}
                      </span>
                    </div>
                    <p className={`text-sm mt-1 ${notif.read ? 'text-muted-foreground' : 'text-foreground'}`}>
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

import { useState, useEffect, useMemo } from "react";
import {
  useGetDashboardSummary, useGetLowStockAlerts, useListOrders, useCreateOrder,
  useListNotifications,
  getListOrdersQueryKey,
  getGetLowStockAlertsQueryKey,
  getGetDashboardSummaryQueryKey,
  getGetAdminInvoicesQueryKey,
  getListNotificationsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Building, Package, ClipboardList, AlertTriangle, ArrowRight,
  ShoppingCart, ChevronRight, CheckCircle2, Clock, Truck, X,
  Loader2, Send,
} from "lucide-react";
import { RestockDetailDialog } from "@/pages/notifications";
import { Link, useLocation } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { format, formatDistanceToNow } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

interface LowStockAlert {
  propertyId: number;
  propertyName: string;
  amenityId: number;
  amenityName: string;
  currentQuantity: number;
  threshold: number;
  marketplaceItemId?: number | null;
}


function AlertDetailDialog({
  alert,
  open,
  onClose,
}: {
  alert: LowStockAlert | null;
  open: boolean;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const createOrder = useCreateOrder();

  const [declined, setDeclined] = useState(false);

  const handleClose = () => {
    setDeclined(false);
    onClose();
  };

  if (!alert) return null;
  const shortage = Math.max(1, alert.threshold - alert.currentQuantity);

  const handlePlaceOrder = () => {
    if (!alert.marketplaceItemId) {
      queryClient.invalidateQueries({ queryKey: getGetLowStockAlertsQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
      handleClose();
      return;
    }

    createOrder.mutate(
      { data: { propertyId: alert.propertyId, items: [{ marketplaceItemId: alert.marketplaceItemId, quantity: shortage }] } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetLowStockAlertsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetAdminInvoicesQueryKey() });
          toast({ title: "Order placed!", description: "Once delivered, you can pay the invoice from your Orders page." });
          handleClose();
        },
        onError: () => {
          toast({ title: "Could not place order — please try again", variant: "destructive" });
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={v => !v && handleClose()}>
      <DialogContent className="sm:max-w-sm max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-1">
            <div className={`p-2 rounded-full flex-shrink-0 ${declined ? "bg-muted" : "bg-destructive/10"}`}>
              {declined
                ? <X className="h-4 w-4 text-muted-foreground" />
                : <AlertTriangle className="h-4 w-4 text-destructive" />
              }
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-base leading-snug">Low Stock Alert</DialogTitle>
              <DialogDescription className="text-xs mt-0.5">{alert.propertyName}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {!declined && (
          <div className="space-y-4">
            <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">{alert.amenityName}</span>
                <Badge variant="destructive" className="text-xs">Low Stock</Badge>
              </div>
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="rounded-md bg-background border p-2">
                  <p className="text-lg font-bold text-destructive">{alert.currentQuantity}</p>
                  <p className="text-[10px] text-muted-foreground">In Stock</p>
                </div>
                <div className="rounded-md bg-background border p-2">
                  <p className="text-lg font-bold">{alert.threshold}</p>
                  <p className="text-[10px] text-muted-foreground">Minimum</p>
                </div>
                <div className="rounded-md bg-background border p-2">
                  <p className="text-lg font-bold text-amber-600">{shortage}</p>
                  <p className="text-[10px] text-muted-foreground">Needed</p>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {alert.marketplaceItemId ? (
                <Button
                  className="w-full gap-2 bg-primary hover:bg-primary/90 text-white"
                  onClick={handlePlaceOrder}
                  disabled={createOrder.isPending}
                >
                  {createOrder.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}
                  Place Order
                </Button>
              ) : (
                <Button className="w-full gap-2 bg-emerald-600 hover:bg-emerald-700 text-white" onClick={handleClose}>
                  <CheckCircle2 className="h-4 w-4" />
                  Acknowledged
                </Button>
              )}
              <Button
                variant="outline"
                className="w-full gap-2 text-muted-foreground"
                onClick={() => setDeclined(true)}
              >
                <X className="h-4 w-4" />
                No thanks, I'll handle it
              </Button>
              <Button
                variant="ghost"
                className="w-full gap-2 text-xs text-muted-foreground"
                onClick={() => { handleClose(); setLocation(`/manager/properties/${alert.propertyId}`); }}
              >
                <Building className="h-3.5 w-3.5" />
                View Property Inventory
              </Button>
            </div>
          </div>
        )}

        {/* Declined */}
        {declined && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">Got it — you'll handle this one yourself. Stock will remain flagged until updated.</p>
            <Button className="w-full" onClick={handleClose}>Close</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function RestockAllDialog({
  alerts,
  open,
  onClose,
}: {
  alerts: LowStockAlert[];
  open: boolean;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createOrder = useCreateOrder();

  const [placing, setPlacing] = useState(false);

  const orderable = alerts.filter(a => a.marketplaceItemId);
  const nonOrderable = alerts.filter(a => !a.marketplaceItemId);

  const handleClose = () => {
    setPlacing(false);
    onClose();
  };

  const handlePlaceAll = async () => {
    if (orderable.length === 0) return;

    setPlacing(true);

    const byProperty = orderable.reduce<Record<number, { propertyId: number; items: { marketplaceItemId: number; quantity: number }[] }>>(
      (acc, a) => {
        const shortage = Math.max(1, a.threshold - a.currentQuantity);
        if (!acc[a.propertyId]) acc[a.propertyId] = { propertyId: a.propertyId, items: [] };
        acc[a.propertyId].items.push({ marketplaceItemId: a.marketplaceItemId!, quantity: shortage });
        return acc;
      },
      {}
    );

    let successCount = 0;
    const groups = Object.values(byProperty);

    for (const group of groups) {
      try {
        await new Promise<any>((resolve, reject) => {
          createOrder.mutate(
            { data: { propertyId: group.propertyId, items: group.items } },
            { onSuccess: resolve, onError: reject }
          );
        });
        successCount++;
      } catch {
        // continue with rest
      }
    }

    queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetLowStockAlertsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetAdminInvoicesQueryKey() });

    setPlacing(false);

    if (successCount === 0) {
      toast({ title: "All orders failed — please try again", variant: "destructive" });
      return;
    }

    toast({
      title: `${successCount} order${successCount > 1 ? "s" : ""} placed!`,
      description: "Once delivered, you can pay the invoices from your Orders page.",
    });
    handleClose();
  };

  return (
    <Dialog open={open} onOpenChange={v => !v && handleClose()}>
      <DialogContent className="sm:max-w-sm max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2 rounded-full flex-shrink-0 bg-primary/10">
              {placing
                ? <Loader2 className="h-4 w-4 text-primary animate-spin" />
                : <ShoppingCart className="h-4 w-4 text-primary" />
              }
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-base leading-snug">Restock All Low Stock Items</DialogTitle>
              <DialogDescription className="text-xs mt-0.5">
                {orderable.length} item(s) can be ordered automatically
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          {orderable.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Will be ordered</p>
              <div className="rounded-lg border overflow-hidden divide-y">
                {orderable.map(a => {
                  const shortage = Math.max(1, a.threshold - a.currentQuantity);
                  return (
                    <div key={`${a.propertyId}-${a.amenityId}`} className="flex items-center justify-between px-3 py-2.5 bg-card text-sm">
                      <div className="min-w-0">
                        <p className="font-medium truncate">{a.amenityName}</p>
                        <p className="text-[11px] text-muted-foreground truncate">{a.propertyName}</p>
                      </div>
                      <Badge variant="outline" className="ml-2 flex-shrink-0 text-xs font-semibold text-amber-700 border-amber-200 bg-amber-50">
                        +{shortage} needed
                      </Badge>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {nonOrderable.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">No supplier — handle manually</p>
              <div className="rounded-lg border overflow-hidden divide-y bg-muted/20">
                {nonOrderable.map(a => (
                  <div key={`${a.propertyId}-${a.amenityId}`} className="flex items-center justify-between px-3 py-2 text-sm text-muted-foreground">
                    <span>{a.amenityName}</span>
                    <span className="text-[11px]">{a.propertyName}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {orderable.length === 0 ? (
            <div className="text-center py-4 text-sm text-muted-foreground">
              None of the low stock items have a marketplace supplier. You'll need to handle these manually.
            </div>
          ) : (
            <Button
              className="w-full gap-2 bg-primary hover:bg-primary/90 text-white"
              onClick={handlePlaceAll}
              disabled={placing}
            >
              {placing ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}
              Place {orderable.length} Order{orderable.length > 1 ? "s" : ""}
            </Button>
          )}
          <Button variant="ghost" className="w-full text-muted-foreground" onClick={handleClose}>Cancel</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function getStatusBadge(status: string) {
  switch (status) {
    case "pending":
      return <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200 gap-1 text-[10px]"><Clock className="h-2.5 w-2.5" />Pending</Badge>;
    case "confirmed":
      return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 gap-1 text-[10px]"><Package className="h-2.5 w-2.5" />Confirmed</Badge>;
    case "delivered":
      return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 gap-1 text-[10px]"><CheckCircle2 className="h-2.5 w-2.5" />Delivered</Badge>;
    case "cancelled":
      return <Badge variant="destructive" className="text-[10px] gap-1"><X className="h-2.5 w-2.5" />Cancelled</Badge>;
    default:
      return <Badge className="text-[10px]">{status}</Badge>;
  }
}

export default function ManagerDashboard() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const { data: summary, isLoading: summaryLoading } = useGetDashboardSummary();
  const { data: lowStockAlerts, isLoading: alertsLoading } = useGetLowStockAlerts();
  const { data: orders, isLoading: ordersLoading } = useListOrders({});
  const { data: notifications } = useListNotifications();

  const [selectedAlert, setSelectedAlert] = useState<LowStockAlert | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [restockAllOpen, setRestockAllOpen] = useState(false);
  const [selectedRestockNotif, setSelectedRestockNotif] = useState<any | null>(null);
  const [restockDialogOpen, setRestockDialogOpen] = useState(false);

  // Pending restock notifications: admin sent an offer, manager hasn't responded yet
  const pendingRestockNotifs = useMemo(() =>
    (notifications as any[] ?? []).filter(
      (n: any) => n.type === "restock_request" && n.invoiceStatus === "draft"
    ),
    [notifications]
  );

  // Property IDs that already have a pending restock offer — hide their low stock alerts from Action Required
  const pendingRestockPropertyIds = useMemo(() =>
    new Set(pendingRestockNotifs.map((n: any) => n.propertyId)),
    [pendingRestockNotifs]
  );

  // Low stock alerts not already covered by a pending restock offer
  const uncoveredAlerts = useMemo(() =>
    (lowStockAlerts ?? []).filter(
      (a: any) => !pendingRestockPropertyIds.has(a.propertyId)
    ) as LowStockAlert[],
    [lowStockAlerts, pendingRestockPropertyIds]
  );

  // Show success toast when returning from Stripe payment
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("payment_success")) {
      toast({ title: "Payment successful!", description: "Your order has been confirmed and inventory will be updated." });
      // Remove the param from URL
      const url = new URL(window.location.href);
      url.searchParams.delete("payment_success");
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  const openAlert = (alert: LowStockAlert) => {
    setSelectedAlert(alert);
    setDialogOpen(true);
  };

  const recentOrders = orders?.slice(0, 5) ?? [];

  if (summaryLoading || alertsLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-32 w-full" />)}
        </div>
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">Overview of your properties and inventory.</p>
      </div>

      {/* Stat cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Properties</CardTitle>
            <Building className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary?.totalProperties || 0}</div>
            <p className="text-xs text-muted-foreground">Active managed units</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Checks Today</CardTitle>
            <ClipboardList className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary?.totalChecksToday || 0}</div>
            <p className="text-xs text-muted-foreground">Inventory logs submitted</p>
          </CardContent>
        </Card>

        <Card className={summary?.lowStockCount ? "border-destructive/50 bg-destructive/5" : ""}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className={`text-sm font-medium ${summary?.lowStockCount ? "text-destructive" : ""}`}>
              Low Stock Alerts
            </CardTitle>
            <AlertTriangle className={`h-4 w-4 ${summary?.lowStockCount ? "text-destructive" : "text-muted-foreground"}`} />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${summary?.lowStockCount ? "text-destructive" : ""}`}>
              {summary?.lowStockCount || 0}
            </div>
            <p className="text-xs text-muted-foreground">Items below threshold</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Orders</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{summary?.pendingOrders || 0}</div>
            <p className="text-xs text-muted-foreground">Awaiting delivery</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-7">
        {/* Action Required */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardTitle>Action Required</CardTitle>
                <p className="text-sm text-muted-foreground mt-1">Tap any item to see details and take action</p>
              </div>
              {uncoveredAlerts.length > 0 && (
                <Button
                  size="sm"
                  className="gap-1.5 bg-primary hover:bg-primary/90 text-white flex-shrink-0"
                  onClick={() => setRestockAllOpen(true)}
                >
                  <ShoppingCart className="h-3.5 w-3.5" />
                  Restock All
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {pendingRestockNotifs.length === 0 && uncoveredAlerts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center text-muted-foreground">
                <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
                  <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                </div>
                <p className="text-sm font-medium">All properties are fully stocked</p>
                <p className="text-xs mt-1">No action needed right now.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {/* Pending restock offers from admin — respond to accept or decline */}
                {pendingRestockNotifs.map((notif: any) => (
                  <button
                    key={`restock-${notif.id}`}
                    onClick={() => { setSelectedRestockNotif(notif); setRestockDialogOpen(true); }}
                    className="w-full text-left flex items-center justify-between gap-3 p-3 border border-amber-200 rounded-lg bg-amber-50/40 hover:bg-amber-50 hover:border-amber-300 active:scale-[0.99] transition-all cursor-pointer group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-1.5 rounded-full bg-amber-100 flex-shrink-0">
                        <Send className="h-3.5 w-3.5 text-amber-600" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-medium text-sm truncate">{notif.propertyName}</p>
                          <Badge className="text-[10px] h-4 px-1.5 bg-amber-100 text-amber-700 border-amber-200 border gap-0.5 flex-shrink-0">
                            Restock offered
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {notif.invoiceItems?.length > 0
                            ? `${notif.invoiceItems.length} item${notif.invoiceItems.length !== 1 ? "s" : ""}${notif.invoiceSubtotal > 0 ? ` · est. $${notif.invoiceSubtotal.toFixed(2)}` : ""} — tap to accept or decline`
                            : "Admin is offering to restock — tap to respond"
                          }
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-amber-400 flex-shrink-0 group-hover:text-amber-600 transition-colors" />
                  </button>
                ))}

                {/* Uncovered low stock alerts */}
                {uncoveredAlerts.map((alert) => (
                  <button
                    key={`${alert.propertyId}-${alert.amenityId}`}
                    onClick={() => openAlert(alert as LowStockAlert)}
                    className="w-full text-left flex items-center justify-between gap-3 p-3 border rounded-lg bg-card hover:bg-muted/40 hover:border-destructive/40 active:scale-[0.99] transition-all cursor-pointer group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-1.5 rounded-full bg-destructive/10 flex-shrink-0">
                        <AlertTriangle className="h-3.5 w-3.5 text-destructive" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">{alert.propertyName}</p>
                        <div className="flex items-center gap-2 text-xs flex-wrap mt-0.5">
                          <span className="text-destructive font-semibold">{alert.amenityName}</span>
                          <span className="text-muted-foreground">
                            {alert.currentQuantity} left · Min: {alert.threshold}
                          </span>
                          {alert.marketplaceItemId ? (
                            <Badge className="text-[10px] h-4 px-1.5 bg-primary/10 text-primary border-primary/20 border">
                              Orderable
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] h-4 px-1.5 text-muted-foreground">
                              No supplier
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0 group-hover:text-foreground transition-colors" />
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Links */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Quick Links</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Link href="/manager/properties" className="flex items-center p-3 border rounded-md hover:bg-muted/50 transition-colors">
              <Building className="h-5 w-5 mr-3 text-primary flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm">Manage Properties</p>
                <p className="text-xs text-muted-foreground">Add or edit units</p>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            </Link>
            <Link href="/manager/inventory" className="flex items-center p-3 border rounded-md hover:bg-muted/50 transition-colors">
              <ClipboardList className="h-5 w-5 mr-3 text-primary flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm">Inventory Logs</p>
                <p className="text-xs text-muted-foreground">View cleaner submissions</p>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            </Link>
            <Link href="/manager/orders" className="flex items-center p-3 border rounded-md hover:bg-muted/50 transition-colors">
              <Package className="h-5 w-5 mr-3 text-primary flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm">Orders</p>
                <p className="text-xs text-muted-foreground">Track supply deliveries</p>
              </div>
              <ArrowRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Recent Purchases */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div>
            <CardTitle>Recent Purchases</CardTitle>
            <p className="text-sm text-muted-foreground mt-0.5">Your most recent supply orders across all properties</p>
          </div>
          <Link href="/manager/orders">
            <Button variant="outline" size="sm" className="gap-1.5 text-xs">
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent className="p-0">
          {ordersLoading ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3].map(i => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : recentOrders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground">
              <Package className="h-10 w-10 mb-3 opacity-20" />
              <p className="text-sm">No purchases yet</p>
              <Link href="/marketplace">
                <Button variant="link" className="text-xs mt-1 h-auto p-0">Browse the marketplace →</Button>
              </Link>
            </div>
          ) : (
            <div className="divide-y">
              {recentOrders.map((order: any) => (
                <div key={order.id} className="flex items-center gap-3 px-4 py-3">
                  <div className={`p-1.5 rounded-full flex-shrink-0 ${
                    order.status === "delivered" ? "bg-green-100" :
                    order.status === "confirmed" ? "bg-blue-100" :
                    order.status === "cancelled" ? "bg-red-100" : "bg-yellow-100"
                  }`}>
                    {order.status === "delivered" ? <CheckCircle2 className="h-3.5 w-3.5 text-green-600" /> :
                     order.status === "confirmed" ? <Truck className="h-3.5 w-3.5 text-blue-600" /> :
                     order.status === "cancelled" ? <X className="h-3.5 w-3.5 text-red-600" /> :
                     <Clock className="h-3.5 w-3.5 text-yellow-600" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium">{order.propertyName}</p>
                      {getStatusBadge(order.status)}
                    </div>
                    <p className="text-xs text-muted-foreground truncate mt-0.5">
                      {order.items?.map((i: any) => `${i.quantity}× ${i.itemName}`).join(", ")}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm font-semibold">${order.totalPrice?.toFixed(2)}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {formatDistanceToNow(new Date(order.createdAt), { addSuffix: true })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDetailDialog
        alert={selectedAlert}
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
      />

      <RestockAllDialog
        alerts={(lowStockAlerts ?? []) as LowStockAlert[]}
        open={restockAllOpen}
        onClose={() => setRestockAllOpen(false)}
      />

      {selectedRestockNotif && (
        <RestockDetailDialog
          notif={selectedRestockNotif}
          open={restockDialogOpen}
          onClose={() => { setRestockDialogOpen(false); setSelectedRestockNotif(null); }}
        />
      )}
    </div>
  );
}

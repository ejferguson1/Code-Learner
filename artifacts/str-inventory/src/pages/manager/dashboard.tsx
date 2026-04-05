import { useState } from "react";
import { useGetDashboardSummary, useGetLowStockAlerts, useListOrders } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Building, Package, ClipboardList, AlertTriangle, ArrowRight,
  ShoppingCart, ChevronRight, CheckCircle2, Clock, Truck, X,
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { format, formatDistanceToNow } from "date-fns";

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
  const [, setLocation] = useLocation();
  if (!alert) return null;

  const shortage = alert.threshold - alert.currentQuantity;

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2 rounded-full bg-destructive/10 flex-shrink-0">
              <AlertTriangle className="h-4 w-4 text-destructive" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-base leading-snug">Low Stock Alert</DialogTitle>
              <DialogDescription className="text-xs mt-0.5">{alert.propertyName}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          {/* Item detail */}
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

          {/* Actions */}
          <div className="space-y-2">
            {alert.marketplaceItemId ? (
              <Button
                className="w-full gap-2"
                onClick={() => {
                  onClose();
                  setLocation(`/marketplace?amenity=${alert.amenityId}&property=${alert.propertyId}`);
                }}
              >
                <ShoppingCart className="h-4 w-4" />
                Order from Marketplace
              </Button>
            ) : (
              <Button className="w-full" variant="outline" disabled>
                Not available in marketplace
              </Button>
            )}
            <Button
              variant="outline"
              className="w-full gap-2"
              onClick={() => {
                onClose();
                setLocation(`/manager/properties/${alert.propertyId}`);
              }}
            >
              <Building className="h-4 w-4" />
              View Property Inventory
            </Button>
          </div>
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
  const { data: summary, isLoading: summaryLoading } = useGetDashboardSummary();
  const { data: lowStockAlerts, isLoading: alertsLoading } = useGetLowStockAlerts();
  const { data: orders, isLoading: ordersLoading } = useListOrders({});

  const [selectedAlert, setSelectedAlert] = useState<LowStockAlert | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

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
            <CardTitle>Action Required</CardTitle>
            <p className="text-sm text-muted-foreground">Tap any alert to see details and reorder options</p>
          </CardHeader>
          <CardContent>
            {lowStockAlerts && lowStockAlerts.length > 0 ? (
              <div className="space-y-2">
                {lowStockAlerts.map((alert) => (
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
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center text-muted-foreground">
                <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
                  <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                </div>
                <p className="text-sm font-medium">All properties are fully stocked</p>
                <p className="text-xs mt-1">No action needed right now.</p>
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

      {/* Low stock alert detail dialog */}
      <AlertDetailDialog
        alert={selectedAlert}
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
      />
    </div>
  );
}

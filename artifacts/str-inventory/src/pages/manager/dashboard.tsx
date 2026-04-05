import { useGetDashboardSummary, useGetLowStockAlerts, getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Building, Package, ClipboardList, AlertTriangle, ArrowRight, ShoppingCart } from "lucide-react";
import { Link } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

export default function ManagerDashboard() {
  const { data: summary, isLoading: summaryLoading } = useGetDashboardSummary();
  const { data: lowStockAlerts, isLoading: alertsLoading } = useGetLowStockAlerts();

  if (summaryLoading || alertsLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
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
            <CardTitle className={`text-sm font-medium ${summary?.lowStockCount ? 'text-destructive' : ''}`}>
              Low Stock Alerts
            </CardTitle>
            <AlertTriangle className={`h-4 w-4 ${summary?.lowStockCount ? 'text-destructive' : 'text-muted-foreground'}`} />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${summary?.lowStockCount ? 'text-destructive' : ''}`}>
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
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Action Required</CardTitle>
            <p className="text-sm text-muted-foreground">Properties with items below threshold</p>
          </CardHeader>
          <CardContent>
            {lowStockAlerts && lowStockAlerts.length > 0 ? (
              <div className="space-y-3">
                {lowStockAlerts.map((alert) => (
                  <div key={`${alert.propertyId}-${alert.amenityId}`} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3 border rounded-lg bg-card">
                    <div className="space-y-0.5 min-w-0">
                      <p className="font-medium text-sm truncate">{alert.propertyName}</p>
                      <div className="flex items-center gap-2 text-sm flex-wrap">
                        <span className="text-destructive font-semibold">{alert.amenityName}</span>
                        <span className="text-muted-foreground text-xs">
                          {alert.currentQuantity} left · Min: {alert.threshold}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {alert.marketplaceItemId ? (
                        <Link href={`/marketplace?amenity=${alert.amenityId}&property=${alert.propertyId}`}>
                          <Button size="sm" className="bg-primary hover:bg-primary/90 h-8 text-xs gap-1.5">
                            <ShoppingCart className="h-3.5 w-3.5" />
                            Order
                          </Button>
                        </Link>
                      ) : (
                        <Button size="sm" variant="outline" disabled className="h-8 text-xs">Unavailable</Button>
                      )}
                      <Link href={`/manager/properties/${alert.propertyId}`}>
                        <Button size="sm" variant="ghost" className="h-8 text-xs gap-1">
                          Details <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center text-muted-foreground">
                <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
                  <ClipboardList className="h-6 w-6" />
                </div>
                <p className="text-sm">All properties are fully stocked.</p>
              </div>
            )}
          </CardContent>
        </Card>
        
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
    </div>
  );
}

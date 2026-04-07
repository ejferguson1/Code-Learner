import { useMemo, useState } from "react";
import {
  useListOrders,
  useListProperties,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Package, CheckCircle2, Clock, Truck, ArrowLeft, CreditCard,
  Loader2, Receipt, Calendar, AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";

async function createStripeCheckout(invoiceId: number): Promise<string> {
  const origin = window.location.origin;
  const base = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
  const successUrl = `${origin}${base}/manager/orders?payment_success=1`;
  const cancelUrl = `${origin}${base}/manager/orders`;

  const res = await fetch(`/api/stripe/invoices/${invoiceId}/checkout`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ successUrl, cancelUrl }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Failed to create payment session");
  }
  const data = await res.json();
  return data.url;
}

interface TabSummary {
  invoiceId: number;
  propertyId: number;
  propertyName: string;
  dueDate: string | null;
  total: number;
  orderIds: number[];
}

function getStatusBadge(status: string) {
  switch (status) {
    case "pending":
      return <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200 gap-1"><Clock className="h-3 w-3" /> Pending</Badge>;
    case "confirmed":
      return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 gap-1"><Package className="h-3 w-3" /> Confirmed</Badge>;
    case "delivered":
      return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 gap-1"><Truck className="h-3 w-3" /> Delivered</Badge>;
    case "cancelled":
      return <Badge variant="destructive" className="gap-1"><AlertCircle className="h-3 w-3" /> Cancelled</Badge>;
    default:
      return <Badge>{status}</Badge>;
  }
}

function isDueSoon(dueDateStr: string | null): boolean {
  if (!dueDateStr) return false;
  const due = new Date(dueDateStr);
  const now = new Date();
  const diff = due.getTime() - now.getTime();
  return diff >= 0 && diff < 3 * 24 * 60 * 60 * 1000; // within 3 days
}

function isOverdue(dueDateStr: string | null): boolean {
  if (!dueDateStr) return false;
  return new Date(dueDateStr) < new Date();
}

export default function Orders() {
  const { toast } = useToast();
  const [propertyIdFilter, setPropertyIdFilter] = useState<string>("all");
  const [payingInvoiceId, setPayingInvoiceId] = useState<number | null>(null);

  const { data: properties, isLoading: propsLoading } = useListProperties();
  const queryParams = propertyIdFilter !== "all" ? { propertyId: Number(propertyIdFilter) } : {};
  const { data: orders, isLoading: ordersLoading } = useListOrders(queryParams);

  const [paymentSuccess] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("payment_success") === "1";
  });

  // Derive open billing tabs from orders — group delivered, unpaid tab-linked orders by invoiceId
  const openTabs = useMemo<TabSummary[]>(() => {
    const tabMap = new Map<number, TabSummary>();
    for (const order of (orders as any[]) ?? []) {
      if (!order.isTabInvoice || !order.linkedInvoiceId) continue;
      if (order.linkedInvoiceStatus === "paid") continue;
      if (order.status !== "delivered") continue;

      const existing = tabMap.get(order.linkedInvoiceId);
      if (existing) {
        existing.total += order.totalPrice;
        existing.orderIds.push(order.id);
      } else {
        tabMap.set(order.linkedInvoiceId, {
          invoiceId: order.linkedInvoiceId,
          propertyId: order.propertyId,
          propertyName: order.propertyName,
          dueDate: order.linkedInvoiceDueDate ?? null,
          total: order.totalPrice,
          orderIds: [order.id],
        });
      }
    }
    return Array.from(tabMap.values());
  }, [orders]);

  // Paid tabs (for receipt reference in the history)
  const paidTabInvoiceIds = useMemo<Set<number>>(() => {
    const s = new Set<number>();
    for (const order of (orders as any[]) ?? []) {
      if (order.isTabInvoice && order.linkedInvoiceId && order.linkedInvoiceStatus === "paid") {
        s.add(order.linkedInvoiceId);
      }
    }
    return s;
  }, [orders]);

  const handlePayTab = async (invoiceId: number) => {
    setPayingInvoiceId(invoiceId);
    try {
      const url = await createStripeCheckout(invoiceId);
      window.location.href = url;
    } catch (err: any) {
      setPayingInvoiceId(null);
      toast({ title: "Payment setup failed", description: err.message, variant: "destructive" });
    }
  };

  if (propsLoading || ordersLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {paymentSuccess && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
          Payment received — thank you! Your balance has been cleared.
        </div>
      )}

      <div className="flex items-center gap-4">
        <Link href="/manager">
          <Button variant="outline" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Orders</h1>
          <p className="text-muted-foreground">Track your supply deliveries and manage your billing tabs.</p>
        </div>
      </div>

      {/* ---- Outstanding Billing Tabs ---- */}
      {openTabs.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-base font-semibold">Outstanding Balances</h2>
            <span className="rounded-full bg-destructive/10 text-destructive text-xs font-semibold px-2 py-0.5">
              {openTabs.length} tab{openTabs.length > 1 ? "s" : ""} due
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {openTabs.map(tab => {
              const overdue = isOverdue(tab.dueDate);
              const soon = isDueSoon(tab.dueDate);
              const paying = payingInvoiceId === tab.invoiceId;

              return (
                <Card key={tab.invoiceId} className={`border ${overdue ? "border-destructive/40 bg-destructive/5" : soon ? "border-amber-300 bg-amber-50/40" : "border-border"}`}>
                  <CardContent className="pt-4 pb-4 space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate">{tab.propertyName}</p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <Calendar className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                          {tab.dueDate ? (
                            <p className={`text-xs font-medium ${overdue ? "text-destructive" : soon ? "text-amber-700" : "text-muted-foreground"}`}>
                              {overdue ? "Overdue · " : "Due "}
                              {format(new Date(tab.dueDate), "MMM d, yyyy")}
                            </p>
                          ) : (
                            <p className="text-xs text-muted-foreground">Due on billing date</p>
                          )}
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-xl font-bold">${tab.total.toFixed(2)}</p>
                        <p className="text-[10px] text-muted-foreground">{tab.orderIds.length} order{tab.orderIds.length !== 1 ? "s" : ""}</p>
                      </div>
                    </div>

                    <Button
                      className="w-full gap-2 h-9"
                      disabled={paying}
                      onClick={() => handlePayTab(tab.invoiceId)}
                    >
                      {paying
                        ? <Loader2 className="h-4 w-4 animate-spin" />
                        : <CreditCard className="h-4 w-4" />
                      }
                      {paying ? "Redirecting to payment…" : `Pay $${tab.total.toFixed(2)}`}
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* ---- No outstanding balances ---- */}
      {openTabs.length === 0 && !ordersLoading && (orders as any[])?.some((o: any) => o.status === "delivered") && (
        <Card className="border-emerald-200 bg-emerald-50/30">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-emerald-800">All caught up!</p>
                <p className="text-xs text-emerald-700">No outstanding balances. New deliveries will appear here when the next billing period closes.</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ---- Billing cycle info ---- */}
      <Card className="bg-muted/30 border-dashed">
        <CardContent className="pt-3 pb-3">
          <div className="flex items-start gap-2">
            <Calendar className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
            <p className="text-xs text-muted-foreground">
              <span className="font-medium">Billing cycle:</span> Delivered orders are accumulated into a single invoice per property.
              Invoices are issued on the <span className="font-medium">15th</span> and <span className="font-medium">last day of each month</span>.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* ---- Filter ---- */}
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-base font-semibold">Order History</h2>
        <div className="w-full sm:w-64">
          <Select value={propertyIdFilter} onValueChange={setPropertyIdFilter}>
            <SelectTrigger>
              <SelectValue placeholder="Filter by property" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Properties</SelectItem>
              {properties?.map(p => (
                <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* ---- Order History Table ---- */}
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Property</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Items</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Invoice</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(orders as any[])?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-16 text-muted-foreground">
                    <Package className="h-12 w-12 mx-auto mb-4 opacity-20" />
                    No orders found.
                  </TableCell>
                </TableRow>
              ) : (
                (orders as any[])?.map((order: any) => {
                  const onUnpaidTab = order.isTabInvoice && order.linkedInvoiceId && order.linkedInvoiceStatus !== "paid" && order.status === "delivered";
                  const onPaidTab = paidTabInvoiceIds.has(order.linkedInvoiceId);
                  const isPaid = order.linkedInvoiceStatus === "paid";

                  return (
                    <TableRow key={order.id}>
                      <TableCell className="font-mono text-xs">#{String(order.id).padStart(6, "0")}</TableCell>
                      <TableCell className="font-medium">{order.propertyName}</TableCell>
                      <TableCell className="text-sm">{format(new Date(order.createdAt), "MMM d, yyyy")}</TableCell>
                      <TableCell>
                        <div className="text-sm max-w-[180px] truncate" title={order.items.map((i: any) => `${i.quantity}× ${i.itemName}`).join(", ")}>
                          {order.items.map((i: any) => `${i.quantity}× ${i.itemName}`).join(", ")}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium">${order.totalPrice.toFixed(2)}</TableCell>
                      <TableCell>{getStatusBadge(order.status)}</TableCell>
                      <TableCell>
                        {order.status === "delivered" && order.isTabInvoice && (
                          <span className={`text-xs font-medium flex items-center gap-1 ${isPaid ? "text-emerald-600" : "text-amber-600"}`}>
                            <Receipt className="h-3 w-3" />
                            {isPaid ? "Paid" : "On tab"}
                            {!isPaid && order.linkedInvoiceDueDate && (
                              <span className="text-muted-foreground font-normal">
                                · due {format(new Date(order.linkedInvoiceDueDate), "MMM d")}
                              </span>
                            )}
                          </span>
                        )}
                        {order.status === "delivered" && !order.isTabInvoice && order.linkedInvoiceStatus === "paid" && (
                          <span className="text-xs text-emerald-600 font-medium flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Paid
                          </span>
                        )}
                        {order.status === "delivered" && !order.isTabInvoice && order.linkedInvoiceStatus && order.linkedInvoiceStatus !== "paid" && (
                          <span className="text-xs text-muted-foreground">Awaiting payment</span>
                        )}
                        {order.status !== "delivered" && (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

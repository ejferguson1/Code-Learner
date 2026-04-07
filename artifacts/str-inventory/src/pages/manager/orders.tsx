import { useMemo, useState } from "react";
import {
  useListOrders,
  useListProperties,
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Package, CheckCircle2, Clock, Truck, ArrowLeft, CreditCard,
  Loader2, Receipt, Calendar, AlertCircle, Hourglass,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";

async function createStripeCheckoutBulk(invoiceIds: number[]): Promise<string> {
  const origin = window.location.origin;
  const base = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
  const successUrl = `${origin}${base}/manager/orders?payment_success=1`;
  const cancelUrl = `${origin}${base}/manager/orders`;

  const res = await fetch(`/api/stripe/bulk-checkout`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ invoiceIds, successUrl, cancelUrl }),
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
  return diff >= 0 && diff < 3 * 24 * 60 * 60 * 1000;
}

function isOverdue(dueDateStr: string | null): boolean {
  if (!dueDateStr) return false;
  return new Date(dueDateStr) < new Date();
}

/** Returns the end of the current billing period (the 15th or last day of month). */
function getCurrentBillingPeriodEnd(): Date {
  const now = new Date();
  const day = now.getDate();
  const month = now.getMonth();
  const year = now.getFullYear();
  if (day <= 15) return new Date(year, month, 15, 23, 59, 59);
  return new Date(year, month + 1, 0, 23, 59, 59); // last day of month
}

export default function Orders() {
  const { toast } = useToast();
  const [propertyIdFilter, setPropertyIdFilter] = useState<string>("all");
  const [payingPeriod, setPayingPeriod] = useState(false);

  const { data: properties, isLoading: propsLoading } = useListProperties();
  const queryParams = propertyIdFilter !== "all" ? { propertyId: Number(propertyIdFilter) } : {};
  const { data: orders, isLoading: ordersLoading } = useListOrders(queryParams);

  const [paymentSuccess] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("payment_success") === "1";
  });

  // Derive open billing tabs — group all unpaid delivered orders by invoiceId
  const openTabs = useMemo<TabSummary[]>(() => {
    const tabMap = new Map<number, TabSummary>();
    for (const order of (orders as any[]) ?? []) {
      if (!order.linkedInvoiceId) continue;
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

  // Split tabs into current/overdue (due ≤ end of this billing period) vs future
  const billingPeriodEnd = useMemo(() => getCurrentBillingPeriodEnd(), []);
  const currentAndOverdueTabs = useMemo(
    () => openTabs.filter(t => !t.dueDate || new Date(t.dueDate) <= billingPeriodEnd),
    [openTabs, billingPeriodEnd]
  );
  const futureTabs = useMemo(
    () => openTabs.filter(t => t.dueDate && new Date(t.dueDate) > billingPeriodEnd),
    [openTabs, billingPeriodEnd]
  );

  // Paid invoice IDs (for receipt reference in the history)
  const paidInvoiceIds = useMemo<Set<number>>(() => {
    const s = new Set<number>();
    for (const order of (orders as any[]) ?? []) {
      if (order.linkedInvoiceId && order.linkedInvoiceStatus === "paid") {
        s.add(order.linkedInvoiceId);
      }
    }
    return s;
  }, [orders]);

  const handlePayPeriod = async (invoiceIds: number[]) => {
    setPayingPeriod(true);
    try {
      const url = await createStripeCheckoutBulk(invoiceIds);
      window.location.href = url;
    } catch (err: any) {
      setPayingPeriod(false);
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

      {/* ---- Current & Overdue Invoice (grouped by due date) ---- */}
      {currentAndOverdueTabs.length > 0 && (() => {
        const periodTotal = currentAndOverdueTabs.reduce((s, t) => s + t.total, 0);
        const periodOrderCount = currentAndOverdueTabs.reduce((s, t) => s + t.orderIds.length, 0);
        const dueDate = currentAndOverdueTabs[0].dueDate;
        const overdue = currentAndOverdueTabs.some(t => isOverdue(t.dueDate));
        const soon = !overdue && currentAndOverdueTabs.some(t => isDueSoon(t.dueDate));
        return (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-muted-foreground" />
              <h2 className="text-base font-semibold">Current Invoice</h2>
              {overdue && (
                <span className="rounded-full bg-destructive/10 text-destructive text-xs font-semibold px-2 py-0.5">Overdue</span>
              )}
            </div>
            <Card className={`border ${overdue ? "border-destructive/40 bg-destructive/5" : soon ? "border-amber-300 bg-amber-50/40" : "border-border"}`}>
              <CardContent className="pt-4 pb-4 space-y-4">
                {/* Period header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                    {dueDate ? (
                      <span className={`text-sm font-semibold ${overdue ? "text-destructive" : soon ? "text-amber-700" : "text-foreground"}`}>
                        {overdue ? "Overdue · " : "Due "}
                        {format(new Date(dueDate), "MMM d, yyyy")}
                      </span>
                    ) : (
                      <span className="text-sm font-semibold text-foreground">Due on billing date</span>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-bold">${periodTotal.toFixed(2)}</p>
                    <p className="text-[10px] text-muted-foreground">{periodOrderCount} order{periodOrderCount !== 1 ? "s" : ""} across {currentAndOverdueTabs.length} propert{currentAndOverdueTabs.length !== 1 ? "ies" : "y"}</p>
                  </div>
                </div>
                {/* Divider */}
                <div className="border-t" />
                {/* One row per property — amounts only */}
                <div className="space-y-2">
                  {currentAndOverdueTabs.map(tab => (
                    <div key={tab.invoiceId} className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{tab.propertyName}</p>
                        <p className="text-[11px] text-muted-foreground">{tab.orderIds.length} order{tab.orderIds.length !== 1 ? "s" : ""}</p>
                      </div>
                      <span className="text-sm font-semibold flex-shrink-0">${tab.total.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
                {/* Single pay button for the whole period */}
                <div className="border-t pt-3">
                  <Button
                    className="w-full gap-2 h-10"
                    disabled={payingPeriod}
                    onClick={() => handlePayPeriod(currentAndOverdueTabs.map(t => t.invoiceId))}
                  >
                    {payingPeriod ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
                    {payingPeriod ? "Redirecting to payment…" : `Pay $${periodTotal.toFixed(2)}`}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        );
      })()}

      {/* ---- All current invoices paid ---- */}
      {currentAndOverdueTabs.length === 0 && !ordersLoading && (orders as any[])?.some((o: any) => o.status === "delivered") && (
        <Card className="border-emerald-200 bg-emerald-50/30">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-emerald-800">All caught up!</p>
                <p className="text-xs text-emerald-700">
                  No invoices due this period.{futureTabs.length > 0 ? " Upcoming deliveries are accumulating below." : " New deliveries will appear here when the next billing period opens."}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ---- Upcoming Invoice (grouped by due date) ---- */}
      {futureTabs.length > 0 && (() => {
        const futurePeriodTotal = futureTabs.reduce((s, t) => s + t.total, 0);
        const futureOrderCount = futureTabs.reduce((s, t) => s + t.orderIds.length, 0);
        const futureDueDate = futureTabs[0].dueDate;
        return (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Hourglass className="h-4 w-4 text-muted-foreground" />
              <h2 className="text-base font-semibold">Upcoming Invoice</h2>
              <span className="rounded-full bg-muted text-muted-foreground text-xs font-medium px-2 py-0.5">Not yet due</span>
            </div>
            <Card className="border border-dashed border-border bg-muted/20">
              <CardContent className="pt-4 pb-4 space-y-4">
                {/* Period header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-sm font-semibold text-muted-foreground">
                      Due {futureDueDate ? format(new Date(futureDueDate), "MMM d, yyyy") : "next billing date"}
                    </span>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-bold text-muted-foreground">${futurePeriodTotal.toFixed(2)}</p>
                    <p className="text-[10px] text-muted-foreground">{futureOrderCount} order{futureOrderCount !== 1 ? "s" : ""} · accumulating</p>
                  </div>
                </div>
                {/* Divider */}
                <div className="border-t border-dashed" />
                {/* Property rows — informational only, no pay button */}
                <div className="space-y-2">
                  {futureTabs.map(tab => (
                    <div key={tab.invoiceId} className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-muted-foreground truncate">{tab.propertyName}</p>
                        <p className="text-[11px] text-muted-foreground">{tab.orderIds.length} order{tab.orderIds.length !== 1 ? "s" : ""}</p>
                      </div>
                      <span className="text-sm font-semibold text-muted-foreground flex-shrink-0">${tab.total.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground italic">
                  Payment will be due on {futureDueDate ? format(new Date(futureDueDate), "MMM d") : "the next billing date"}.
                </p>
              </CardContent>
            </Card>
          </div>
        );
      })()}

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

      {/* ---- Order History ---- */}
      <Card>
        <CardContent className="p-0">
          {(orders as any[])?.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Package className="h-12 w-12 mx-auto mb-4 opacity-20" />
              No orders found.
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block">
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
                    {(orders as any[])?.map((order: any) => {
                      const isPaid = order.linkedInvoiceId && paidInvoiceIds.has(order.linkedInvoiceId);
                      const awaitingPayment = order.status === "delivered" && order.linkedInvoiceId && !isPaid;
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
                          <TableCell className="text-right font-medium">${parseFloat(order.totalPrice as any).toFixed(2)}</TableCell>
                          <TableCell>{getStatusBadge(order.status)}</TableCell>
                          <TableCell>
                            {isPaid ? (
                              <span className="text-xs text-emerald-600 font-medium flex items-center gap-1">
                                <CheckCircle2 className="h-3 w-3" /> Paid
                              </span>
                            ) : awaitingPayment ? (
                              <span className="text-xs text-muted-foreground">Awaiting payment</span>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile card list */}
              <div className="md:hidden divide-y">
                {(orders as any[])?.map((order: any) => {
                  const isPaid = order.linkedInvoiceId && paidInvoiceIds.has(order.linkedInvoiceId);
                  const awaitingPayment = order.status === "delivered" && order.linkedInvoiceId && !isPaid;
                  const itemsLabel = order.items.map((i: any) => `${i.quantity}× ${i.itemName}`).join(", ");
                  return (
                    <div key={order.id} className="p-4 space-y-2">
                      {/* Row 1: order # + date + total */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs text-muted-foreground">#{String(order.id).padStart(6, "0")}</span>
                        <span className="text-xs text-muted-foreground">{format(new Date(order.createdAt), "MMM d, yyyy")}</span>
                        <span className="font-semibold text-sm ml-auto">${parseFloat(order.totalPrice as any).toFixed(2)}</span>
                      </div>
                      {/* Row 2: property name */}
                      <p className="font-medium text-sm">{order.propertyName}</p>
                      {/* Row 3: items (wraps freely — no truncation) */}
                      <p className="text-sm text-muted-foreground leading-snug">{itemsLabel}</p>
                      {/* Row 4: status + invoice badge */}
                      <div className="flex items-center gap-2 flex-wrap">
                        {getStatusBadge(order.status)}
                        {isPaid && (
                          <span className="text-xs text-emerald-600 font-medium flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Paid
                          </span>
                        )}
                        {awaitingPayment && (
                          <span className="text-xs text-muted-foreground">Awaiting payment</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

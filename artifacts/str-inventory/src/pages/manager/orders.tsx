import { useState } from "react";
import {
  useListOrders,
  useListProperties,
  getListOrdersQueryKey,
  getGetManagerInvoicesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { Package, CheckCircle2, Clock, Truck, ArrowLeft, CreditCard, Loader2 } from "lucide-react";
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

export default function Orders() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [propertyIdFilter, setPropertyIdFilter] = useState<string>("all");
  const [payingInvoiceId, setPayingInvoiceId] = useState<number | null>(null);

  const { data: properties, isLoading: propsLoading } = useListProperties();
  const queryParams = propertyIdFilter !== "all" ? { propertyId: Number(propertyIdFilter) } : {};
  const { data: orders, isLoading: ordersLoading } = useListOrders(queryParams);

  const [paymentSuccess] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("payment_success") === "1";
  });

  const handlePayInvoice = async (invoiceId: number, propertyId: number) => {
    setPayingInvoiceId(invoiceId);
    try {
      const url = await createStripeCheckout(invoiceId);
      window.location.href = url;
    } catch (err: any) {
      setPayingInvoiceId(null);
      toast({ title: "Payment setup failed", description: err.message, variant: "destructive" });
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':   return <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200"><Clock className="mr-1 h-3 w-3" /> Pending</Badge>;
      case 'confirmed': return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200"><Package className="mr-1 h-3 w-3" /> Confirmed</Badge>;
      case 'delivered': return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200"><CheckCircle2 className="mr-1 h-3 w-3" /> Delivered</Badge>;
      case 'cancelled': return <Badge variant="destructive"><Truck className="mr-1 h-3 w-3" />Cancelled</Badge>;
      default:          return <Badge>{status}</Badge>;
    }
  };

  if (propsLoading || ordersLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-[600px] w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {paymentSuccess && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
          Payment received — thank you! Your invoice has been marked as paid.
        </div>
      )}

      <div className="flex items-center gap-4">
        <Link href="/manager">
          <Button variant="outline" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Orders</h1>
          <p className="text-muted-foreground">Track your supply deliveries.</p>
        </div>
      </div>

      <div className="flex justify-end">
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
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-16 text-muted-foreground">
                    <Package className="h-12 w-12 mx-auto mb-4 opacity-20" />
                    No orders found.
                  </TableCell>
                </TableRow>
              ) : (
                orders?.map((order: any) => {
                  const needsPayment =
                    order.status === "delivered" &&
                    order.linkedInvoiceId &&
                    order.linkedInvoiceStatus !== "paid";

                  return (
                    <TableRow key={order.id}>
                      <TableCell className="font-mono text-xs">#{order.id.toString().padStart(6, '0')}</TableCell>
                      <TableCell className="font-medium">{order.propertyName}</TableCell>
                      <TableCell>{format(new Date(order.createdAt), 'MMM d, yyyy')}</TableCell>
                      <TableCell>
                        <div className="text-sm max-w-[180px] truncate" title={order.items.map((i: any) => `${i.quantity}x ${i.itemName}`).join(', ')}>
                          {order.items.map((i: any) => `${i.quantity}x ${i.itemName}`).join(', ')}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-medium">${order.totalPrice.toFixed(2)}</TableCell>
                      <TableCell>{getStatusBadge(order.status)}</TableCell>
                      <TableCell>
                        {needsPayment && (
                          <Button
                            size="sm"
                            className="gap-1.5 h-8 text-xs bg-primary hover:bg-primary/90 text-white whitespace-nowrap"
                            disabled={payingInvoiceId === order.linkedInvoiceId}
                            onClick={() => handlePayInvoice(order.linkedInvoiceId, order.propertyId)}
                          >
                            {payingInvoiceId === order.linkedInvoiceId
                              ? <Loader2 className="h-3 w-3 animate-spin" />
                              : <CreditCard className="h-3 w-3" />
                            }
                            Pay Invoice
                          </Button>
                        )}
                        {order.status === "delivered" && order.linkedInvoiceStatus === "paid" && (
                          <span className="text-xs text-emerald-600 font-medium flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Paid
                          </span>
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

import { useState } from "react";
import {
  useListOrders,
  useUpdateOrderStatus,
  getListOrdersQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { format, formatDistanceToNow } from "date-fns";
import {
  Package, CheckCircle2, Clock, Truck, X, Building2, ShoppingCart,
  Loader2, ChevronDown, ChevronUp,
} from "lucide-react";

function OrderStatusBadge({ status }: { status: string }) {
  switch (status) {
    case "pending":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium bg-yellow-50 text-yellow-700 border-yellow-200">
          <Clock className="h-3 w-3" /> Pending
        </span>
      );
    case "confirmed":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium bg-blue-50 text-blue-700 border-blue-200">
          <CheckCircle2 className="h-3 w-3" /> Confirmed
        </span>
      );
    case "delivered":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium bg-emerald-50 text-emerald-700 border-emerald-200">
          <Truck className="h-3 w-3" /> Delivered
        </span>
      );
    case "cancelled":
      return (
        <span className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium bg-red-50 text-red-700 border-red-200">
          <X className="h-3 w-3" /> Cancelled
        </span>
      );
    default:
      return <span className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium bg-gray-100 text-gray-600">{status}</span>;
  }
}

function OrderRow({ order, onConfirm, onDeliver, confirming, delivering }: {
  order: any;
  onConfirm: (id: number) => void;
  onDeliver: (id: number) => void;
  confirming: boolean;
  delivering: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const isPending = order.status === "pending";
  const isConfirmed = order.status === "confirmed";

  return (
    <div className={`border rounded-lg bg-card overflow-hidden transition-all ${
      isPending ? "border-yellow-200 bg-yellow-50/20" :
      isConfirmed ? "border-blue-100" : ""
    }`}>
      <div
        className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-muted/30 transition-colors"
        onClick={() => setExpanded(e => !e)}
      >
        <div className={`p-2 rounded-full flex-shrink-0 ${
          order.status === "delivered" ? "bg-emerald-100" :
          order.status === "confirmed" ? "bg-blue-100" :
          order.status === "cancelled" ? "bg-red-100" : "bg-yellow-100"
        }`}>
          {order.status === "delivered" ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> :
           order.status === "confirmed" ? <Truck className="h-3.5 w-3.5 text-blue-600" /> :
           order.status === "cancelled" ? <X className="h-3.5 w-3.5 text-red-600" /> :
           <Clock className="h-3.5 w-3.5 text-yellow-600" />}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-medium text-sm">{order.propertyName}</p>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Order #{order.id} · {order.items?.length ?? 0} item{(order.items?.length ?? 0) !== 1 ? "s" : ""}
            {" · "}
            {formatDistanceToNow(new Date(order.createdAt), { addSuffix: true })}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <p className="text-sm font-semibold">${order.totalPrice?.toFixed(2)}</p>

          {isPending && (
            <Button
              size="sm"
              className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white h-8 text-xs"
              disabled={confirming}
              onClick={e => { e.stopPropagation(); onConfirm(order.id); }}
            >
              {confirming ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
              Confirm
            </Button>
          )}

          {isConfirmed && (
            <Button
              size="sm"
              className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white h-8 text-xs"
              disabled={delivering}
              onClick={e => { e.stopPropagation(); onDeliver(order.id); }}
            >
              {delivering ? <Loader2 className="h-3 w-3 animate-spin" /> : <Truck className="h-3 w-3" />}
              Mark Delivered
            </Button>
          )}

          {expanded
            ? <ChevronUp className="h-4 w-4 text-muted-foreground" />
            : <ChevronDown className="h-4 w-4 text-muted-foreground" />
          }
        </div>
      </div>

      {expanded && (
        <div className="px-4 pb-3 border-t bg-muted/10">
          <div className="pt-3 space-y-1.5">
            {order.items?.map((item: any, i: number) => (
              <div key={i} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2 min-w-0">
                  <Package className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                  <span className="font-medium truncate">{item.itemName}</span>
                  <span className="text-muted-foreground text-xs">× {item.quantity}</span>
                </div>
                <span className="text-xs text-muted-foreground flex-shrink-0 ml-3">
                  ${(item.unitPrice * item.quantity).toFixed(2)}
                </span>
              </div>
            ))}
            <div className="flex justify-between pt-2 border-t text-xs font-semibold">
              <span>Total</span>
              <span>${order.totalPrice?.toFixed(2)}</span>
            </div>
            {order.linkedInvoiceStatus && (
              <p className="text-[11px] text-muted-foreground">
                Invoice: <span className={`font-medium ${order.linkedInvoiceStatus === "paid" ? "text-emerald-600" : "text-amber-600"}`}>
                  {order.linkedInvoiceStatus === "paid" ? "Paid" :
                   order.linkedInvoiceStatus === "approved" ? "Awaiting payment" :
                   order.linkedInvoiceStatus === "draft" ? "Pending acceptance" :
                   order.linkedInvoiceStatus}
                </span>
              </p>
            )}
            <p className="text-[11px] text-muted-foreground pt-1">
              Placed {format(new Date(order.createdAt), "MMM d, yyyy 'at' h:mm a")}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

type StatusFilter = "all" | "pending" | "confirmed" | "delivered" | "cancelled";

export function OrdersTab({ enabled }: { enabled: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: orders, isLoading } = useListOrders({}, { query: { enabled } });
  const updateStatus = useUpdateOrderStatus();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [deliveringId, setDeliveringId] = useState<number | null>(null);

  const handleConfirm = (id: number) => {
    setConfirmingId(id);
    updateStatus.mutate(
      { id, data: { status: "confirmed" } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
          toast({ title: "Order confirmed", description: "The manager has been notified." });
        },
        onError: () => toast({ title: "Failed to confirm order", variant: "destructive" }),
        onSettled: () => setConfirmingId(null),
      }
    );
  };

  const handleDeliver = (id: number) => {
    setDeliveringId(id);
    updateStatus.mutate(
      { id, data: { status: "delivered" } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
          toast({ title: "Order marked as delivered", description: "Inventory updated. Manager can now pay the invoice." });
        },
        onError: () => toast({ title: "Failed to mark as delivered", variant: "destructive" }),
        onSettled: () => setDeliveringId(null),
      }
    );
  };

  const filtered = (orders ?? []).filter(o =>
    statusFilter === "all" ? true : o.status === statusFilter
  );

  const counts = {
    all: (orders ?? []).length,
    pending: (orders ?? []).filter(o => o.status === "pending").length,
    confirmed: (orders ?? []).filter(o => o.status === "confirmed").length,
    delivered: (orders ?? []).filter(o => o.status === "delivered").length,
    cancelled: (orders ?? []).filter(o => o.status === "cancelled").length,
  };

  const filters: { value: StatusFilter; label: string; count: number }[] = [
    { value: "all",       label: "All",       count: counts.all },
    { value: "pending",   label: "Pending",   count: counts.pending },
    { value: "confirmed", label: "Confirmed", count: counts.confirmed },
    { value: "delivered", label: "Delivered", count: counts.delivered },
    { value: "cancelled", label: "Cancelled", count: counts.cancelled },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-2xl font-bold">{counts.pending}</p>
            <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
              <Clock className="h-3 w-3 text-yellow-500" /> Pending
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-2xl font-bold text-blue-600">{counts.confirmed}</p>
            <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
              <CheckCircle2 className="h-3 w-3 text-blue-500" /> Confirmed
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-2xl font-bold text-emerald-600">{counts.delivered}</p>
            <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
              <Truck className="h-3 w-3 text-emerald-500" /> Delivered
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-2xl font-bold">{counts.all}</p>
            <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
              <ShoppingCart className="h-3 w-3" /> Total
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Package className="h-4 w-4" />
                All Orders
              </CardTitle>
              <CardDescription className="mt-0.5">
                Confirm pending orders, then mark them as delivered once supplies are dropped off.
              </CardDescription>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 mt-3">
            {filters.map(f => (
              <button
                key={f.value}
                onClick={() => setStatusFilter(f.value)}
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-all ${
                  statusFilter === f.value
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-muted-foreground hover:bg-muted border-border"
                }`}
              >
                {f.label}
                {f.count > 0 && (
                  <span className={`rounded-full px-1.5 py-0 text-[10px] font-semibold ${
                    statusFilter === f.value
                      ? "bg-white/20 text-white"
                      : "bg-muted text-muted-foreground"
                  }`}>
                    {f.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </CardHeader>

        <CardContent className="pt-0">
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => <Skeleton key={i} className="h-16 w-full" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground">
              <ShoppingCart className="h-10 w-10 mb-3 opacity-20" />
              <p className="text-sm">
                {statusFilter === "all" ? "No orders yet." : `No ${statusFilter} orders.`}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filtered.map(order => (
                <OrderRow
                  key={order.id}
                  order={order}
                  onConfirm={handleConfirm}
                  onDeliver={handleDeliver}
                  confirming={confirmingId === order.id}
                  delivering={deliveringId === order.id}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

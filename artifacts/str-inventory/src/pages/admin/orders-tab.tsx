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
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Package, CheckCircle2, Clock, Truck, X, ShoppingCart,
  Loader2, ChevronDown, ChevronUp, Receipt,
} from "lucide-react";

type OrderStatus = "pending" | "confirmed" | "delivered" | "cancelled";

const STATUS_CONFIG: Record<OrderStatus, { label: string; color: string; icon: React.ReactNode }> = {
  pending:   { label: "Pending",   color: "text-yellow-700 bg-yellow-50 border-yellow-200",  icon: <Clock className="h-3 w-3" /> },
  confirmed: { label: "Confirmed", color: "text-blue-700 bg-blue-50 border-blue-200",        icon: <CheckCircle2 className="h-3 w-3" /> },
  delivered: { label: "Delivered", color: "text-emerald-700 bg-emerald-50 border-emerald-200", icon: <Truck className="h-3 w-3" /> },
  cancelled: { label: "Cancelled", color: "text-red-700 bg-red-50 border-red-200",           icon: <X className="h-3 w-3" /> },
};

function OrderStatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status as OrderStatus];
  if (!cfg) return <span className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium bg-gray-100 text-gray-600">{status}</span>;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${cfg.color}`}>
      {cfg.icon} {cfg.label}
    </span>
  );
}

function StatusDropdown({ orderId, currentStatus, onUpdate, loading }: {
  orderId: number;
  currentStatus: OrderStatus;
  onUpdate: (id: number, status: OrderStatus) => void;
  loading: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      ) : null}
      <Select
        value={currentStatus}
        onValueChange={(val) => {
          if (val !== currentStatus) onUpdate(orderId, val as OrderStatus);
        }}
        disabled={loading}
      >
        <SelectTrigger className="h-8 text-xs w-32 gap-1">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="pending">
            <span className="flex items-center gap-1.5 text-yellow-700"><Clock className="h-3 w-3" /> Pending</span>
          </SelectItem>
          <SelectItem value="confirmed">
            <span className="flex items-center gap-1.5 text-blue-700"><CheckCircle2 className="h-3 w-3" /> Confirmed</span>
          </SelectItem>
          <SelectItem value="delivered">
            <span className="flex items-center gap-1.5 text-emerald-700"><Truck className="h-3 w-3" /> Delivered</span>
          </SelectItem>
          <SelectItem value="cancelled">
            <span className="flex items-center gap-1.5 text-red-700"><X className="h-3 w-3" /> Cancelled</span>
          </SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

function OrderRow({ order, onUpdateStatus, updatingId }: {
  order: any;
  onUpdateStatus: (id: number, status: OrderStatus) => void;
  updatingId: number | null;
}) {
  const [expanded, setExpanded] = useState(false);
  const isUpdating = updatingId === order.id;

  const iconBg =
    order.status === "delivered" ? "bg-emerald-100" :
    order.status === "confirmed" ? "bg-blue-100" :
    order.status === "cancelled" ? "bg-red-100" : "bg-yellow-100";

  const iconEl =
    order.status === "delivered" ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> :
    order.status === "confirmed" ? <Truck className="h-3.5 w-3.5 text-blue-600" /> :
    order.status === "cancelled" ? <X className="h-3.5 w-3.5 text-red-600" /> :
    <Clock className="h-3.5 w-3.5 text-yellow-600" />;

  return (
    <div className={`border rounded-lg bg-card overflow-hidden transition-all ${
      order.status === "pending" ? "border-yellow-200 bg-yellow-50/20" :
      order.status === "confirmed" ? "border-blue-100" : ""
    }`}>
      <div
        className="flex items-start gap-3 px-4 py-3 cursor-pointer hover:bg-muted/30 transition-colors"
        onClick={() => setExpanded(e => !e)}
      >
        {/* Status icon */}
        <div className={`p-2 rounded-full flex-shrink-0 mt-0.5 ${iconBg}`}>{iconEl}</div>

        {/* Main content — all text flows here */}
        <div className="flex-1 min-w-0">

          {/* Row 1: Property name + price + chevron */}
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold text-sm truncate">{order.propertyName}</p>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <span className="text-sm font-semibold">${order.totalPrice?.toFixed(2)}</span>
              {expanded
                ? <ChevronUp className="h-4 w-4 text-muted-foreground" />
                : <ChevronDown className="h-4 w-4 text-muted-foreground" />
              }
            </div>
          </div>

          {/* Row 2: Status badge + On-tab pill */}
          <div className="flex items-center gap-1.5 mt-1 flex-wrap">
            <OrderStatusBadge status={order.status} />
            {order.isTabInvoice && order.linkedInvoiceStatus && (
              <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground border rounded-full px-2 py-0.5">
                <Receipt className="h-2.5 w-2.5" /> On tab
              </span>
            )}
          </div>

          {/* Row 3: Order meta + status dropdown */}
          <div className="flex items-center justify-between gap-2 mt-2" onClick={e => e.stopPropagation()}>
            <p className="text-xs text-muted-foreground">
              #{order.id} · {order.items?.length ?? 0} item{(order.items?.length ?? 0) !== 1 ? "s" : ""} ·{" "}
              {formatDistanceToNow(new Date(order.createdAt), { addSuffix: true })}
            </p>
            <StatusDropdown
              orderId={order.id}
              currentStatus={order.status as OrderStatus}
              onUpdate={onUpdateStatus}
              loading={isUpdating}
            />
          </div>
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
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground pt-1">
                <Receipt className="h-3 w-3" />
                {order.isTabInvoice ? (
                  <span>
                    On billing tab ·{" "}
                    <span className={`font-medium ${order.linkedInvoiceStatus === "paid" ? "text-emerald-600" : "text-amber-600"}`}>
                      {order.linkedInvoiceStatus === "paid" ? "Paid" : "Awaiting payment"}
                    </span>
                    {order.linkedInvoiceDueDate && (
                      <span className="ml-1 text-muted-foreground">
                        (due {format(new Date(order.linkedInvoiceDueDate), "MMM d")})
                      </span>
                    )}
                  </span>
                ) : (
                  <span>
                    Invoice:{" "}
                    <span className={`font-medium ${order.linkedInvoiceStatus === "paid" ? "text-emerald-600" : "text-amber-600"}`}>
                      {order.linkedInvoiceStatus === "paid" ? "Paid" :
                       order.linkedInvoiceStatus === "approved" ? "Awaiting payment" :
                       order.linkedInvoiceStatus === "draft" ? "Pending acceptance" :
                       order.linkedInvoiceStatus}
                    </span>
                  </span>
                )}
              </div>
            )}

            <p className="text-[11px] text-muted-foreground">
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
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const handleUpdateStatus = (id: number, status: OrderStatus) => {
    setUpdatingId(id);
    updateStatus.mutate(
      { id, data: { status } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
          const label = STATUS_CONFIG[status]?.label ?? status;
          const messages: Record<OrderStatus, string> = {
            confirmed: "Manager has been notified.",
            delivered: "Inventory updated. Order added to billing tab.",
            pending: "Order moved back to pending.",
            cancelled: "Order has been cancelled.",
          };
          toast({ title: `Order marked as ${label}`, description: messages[status] });
        },
        onError: () => toast({ title: "Failed to update order status", variant: "destructive" }),
        onSettled: () => setUpdatingId(null),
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
                Use the status dropdown on each order to move it through the lifecycle. Delivered orders are automatically added to the property's billing tab.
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
                  onUpdateStatus={handleUpdateStatus}
                  updatingId={updatingId}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

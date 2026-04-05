import { useState } from "react";
import {
  useGetAdminInvoices,
  usePatchAdminInvoicesId,
  useDeleteAdminInvoicesId,
  useGetAdminInvoicesId,
  getGetAdminInvoicesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import {
  FileText, Trash2, Loader2, CheckCircle2, Clock, Send, Receipt, ChevronDown, ChevronUp,
  AlertTriangle, Building2, DollarSign,
} from "lucide-react";

type InvoiceStatus = "draft" | "sent" | "approved" | "paid";

function statusConfig(status: string) {
  switch (status) {
    case "draft": return { label: "Awaiting Response", color: "bg-amber-50 text-amber-700 border-amber-200" };
    case "sent": return { label: "Sent", color: "bg-blue-100 text-blue-700 border-blue-200" };
    case "approved": return { label: "Accepted", color: "bg-emerald-100 text-emerald-700 border-emerald-200" };
    case "paid": return { label: "Paid", color: "bg-blue-100 text-blue-800 border-blue-300" };
    case "rejected": return { label: "Declined", color: "bg-gray-100 text-gray-500 border-gray-200" };
    default: return { label: status, color: "bg-gray-100 text-gray-700 border-gray-200" };
  }
}

function StatusBadge({ status }: { status: string }) {
  const cfg = statusConfig(status);
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${cfg.color}`}>{cfg.label}</span>;
}

function InvoiceDetailDialog({ invoiceId, open, onOpenChange }: { invoiceId: number | null; open: boolean; onOpenChange: (v: boolean) => void }) {
  const { data: invoice, isLoading } = useGetAdminInvoicesId(invoiceId!, { query: { enabled: open && !!invoiceId } });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-primary" />
            Invoice #{invoiceId}
          </DialogTitle>
          {invoice && (
            <DialogDescription>
              {invoice.propertyName} · Created {format(new Date(invoice.createdAt), "MMM d, yyyy")}
              {invoice.managerEmail && <span> · {invoice.managerEmail}</span>}
            </DialogDescription>
          )}
        </DialogHeader>

        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="space-y-3 py-4">
              {[1,2,3].map(i => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : invoice ? (
            <div className="space-y-4 py-2">
              <div className="flex items-center gap-3">
                <StatusBadge status={invoice.status} />
                {invoice.dueDate && (
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    Due {format(new Date(invoice.dueDate), "MMM d, yyyy")}
                  </span>
                )}
              </div>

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
                  {invoice.items.map((item, i) => (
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
            </div>
          ) : (
            <p className="text-sm text-muted-foreground py-4">Invoice not found.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

const STATUS_FILTERS = ["all", "draft", "sent", "approved", "paid", "rejected"] as const;

export function InvoicesTab({ enabled }: { enabled: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; property: string } | null>(null);
  const [detailInvoiceId, setDetailInvoiceId] = useState<number | null>(null);

  const { data: invoices, isLoading } = useGetAdminInvoices(
    statusFilter !== "all" ? { status: statusFilter } : {},
    { query: { enabled } }
  );

  const patchInvoice = usePatchAdminInvoicesId();
  const deleteInvoice = useDeleteAdminInvoicesId();

  const handleMarkPaid = (id: number) => {
    patchInvoice.mutate({ id, data: { status: "paid" } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAdminInvoicesQueryKey() });
        toast({ title: "Invoice marked as paid" });
      },
      onError: () => toast({ title: "Failed to update invoice", variant: "destructive" }),
    });
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    deleteInvoice.mutate({ id: deleteTarget.id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAdminInvoicesQueryKey() });
        setDeleteTarget(null);
        toast({ title: "Invoice deleted" });
      },
      onError: () => toast({ title: "Failed to delete invoice", variant: "destructive" }),
    });
  };

  const totalPaid = (invoices ?? []).filter(i => i.status === "paid").reduce((s, i) => s + i.subtotal, 0);
  const totalPending = (invoices ?? []).filter(i => i.status === "sent" || i.status === "approved").reduce((s, i) => s + i.subtotal, 0);

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{invoices?.length ?? 0}</p>
                <p className="text-xs text-muted-foreground">Total Invoices</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-amber-100 flex items-center justify-center">
                <Clock className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">${totalPending.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">Awaiting Payment</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-emerald-100 flex items-center justify-center">
                <DollarSign className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">${totalPaid.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">Collected</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle>Invoices</CardTitle>
              <CardDescription>
                Track restock offers sent to property managers. Offers start as "Awaiting Response" — managers can accept or decline. Mark accepted invoices as paid once fulfilled.
              </CardDescription>
            </div>
          </div>
          {/* Status filter pills */}
          <div className="flex gap-1.5 flex-wrap mt-3">
            {STATUS_FILTERS.map(s => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors capitalize ${
                  statusFilter === s
                    ? "bg-primary text-primary-foreground border-primary"
                    : "border-border hover:bg-muted"
                }`}
              >
                {s === "all" ? "All" : statusConfig(s).label}
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {[1,2,3].map(i => <Skeleton key={i} className="h-14 w-full" />)}
            </div>
          ) : !invoices || invoices.length === 0 ? (
            <div className="p-10 text-center">
              <Receipt className="h-10 w-10 text-muted-foreground mx-auto mb-3 opacity-30" />
              <p className="text-sm font-medium">No invoices yet</p>
              <p className="text-xs text-muted-foreground mt-1">
                Go to the Inventory tab, find a low-stock property, and click "Notify Manager" to create your first invoice.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Property</TableHead>
                  <TableHead>Manager</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map(inv => (
                  <TableRow key={inv.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                        {inv.propertyName}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {inv.managerEmail ?? <span className="italic">—</span>}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="text-xs">{inv.itemCount} item{inv.itemCount !== 1 ? "s" : ""}</Badge>
                    </TableCell>
                    <TableCell className="font-semibold">${inv.subtotal.toFixed(2)}</TableCell>
                    <TableCell><StatusBadge status={inv.status} /></TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {format(new Date(inv.createdAt), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-xs gap-1"
                          onClick={() => { setDetailInvoiceId(inv.id); }}
                        >
                          <FileText className="h-3.5 w-3.5" />
                          View
                        </Button>
                        {(inv.status === "sent" || inv.status === "approved") && inv.status !== "rejected" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-xs gap-1 text-emerald-700 hover:text-emerald-800"
                            onClick={() => handleMarkPaid(inv.id)}
                            disabled={patchInvoice.isPending}
                          >
                            {patchInvoice.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                            Mark Paid
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleteTarget({ id: inv.id, property: inv.propertyName })}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <InvoiceDetailDialog
        invoiceId={detailInvoiceId}
        open={!!detailInvoiceId}
        onOpenChange={open => { if (!open) setDetailInvoiceId(null); }}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Invoice?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the invoice for <strong>{deleteTarget?.property}</strong>. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteInvoice.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

import { useState, useMemo, useEffect } from "react";
import {
  useGetAdminInvoices,
  usePostAdminInvoices,
  usePatchAdminInvoicesId,
  useDeleteAdminInvoicesId,
  useGetAdminInvoicesId,
  usePostAdminInvoicesIdSend,
  useListProperties,
  getGetAdminInvoicesQueryKey,
  type InvoiceSummary,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import {
  FileText, Trash2, Loader2, CheckCircle2, Clock, Receipt, Send,
  DollarSign, Plus, Pencil, RotateCcw, Building2, X, ChevronDown, ChevronUp,
} from "lucide-react";

function statusConfig(status: string) {
  switch (status) {
    case "draft":    return { label: "Draft",            color: "bg-gray-100 text-gray-600 border-gray-200" };
    case "sent":     return { label: "Awaiting Response", color: "bg-amber-50 text-amber-700 border-amber-200" };
    case "approved": return { label: "Due Payment",       color: "bg-emerald-100 text-emerald-700 border-emerald-200" };
    case "paid":     return { label: "Paid",              color: "bg-blue-100 text-blue-800 border-blue-300" };
    case "rejected": return { label: "Declined",          color: "bg-gray-100 text-gray-500 border-gray-200" };
    default:         return { label: status,              color: "bg-gray-100 text-gray-700 border-gray-200" };
  }
}

function StatusBadge({ status }: { status: string }) {
  const cfg = statusConfig(status);
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${cfg.color}`}>{cfg.label}</span>;
}

type LineItem = { amenityName: string; qty: number; unitPrice: number };

function LineItemsEditor({
  items,
  onChange,
}: {
  items: LineItem[];
  onChange: (items: LineItem[]) => void;
}) {
  const addItem = () => onChange([...items, { amenityName: "", qty: 1, unitPrice: 0 }]);
  const removeItem = (i: number) => onChange(items.filter((_, idx) => idx !== i));
  const updateItem = (i: number, field: keyof LineItem, value: string | number) =>
    onChange(items.map((item, idx) => idx === i ? { ...item, [field]: value } : item));

  return (
    <div className="space-y-2">
      {items.map((item, i) => (
        <div key={i} className="flex gap-2 items-start">
          <div className="flex-1 min-w-0">
            <Input
              placeholder="Item name"
              value={item.amenityName}
              onChange={e => updateItem(i, "amenityName", e.target.value)}
              className="h-8 text-sm"
            />
          </div>
          <div className="w-16 flex-shrink-0">
            <Input
              type="number"
              placeholder="Qty"
              min={1}
              value={item.qty}
              onChange={e => updateItem(i, "qty", parseInt(e.target.value) || 1)}
              className="h-8 text-sm text-center"
            />
          </div>
          <div className="w-24 flex-shrink-0">
            <Input
              type="number"
              placeholder="Price"
              min={0}
              step={0.01}
              value={item.unitPrice}
              onChange={e => updateItem(i, "unitPrice", parseFloat(e.target.value) || 0)}
              className="h-8 text-sm"
            />
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0 text-destructive flex-shrink-0"
            onClick={() => removeItem(i)}
            disabled={items.length <= 1}
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      ))}
      <div className="flex items-center justify-between pt-1">
        <Button variant="outline" size="sm" onClick={addItem} className="gap-1 text-xs h-7">
          <Plus className="h-3 w-3" />
          Add Item
        </Button>
        <span className="text-xs font-semibold text-muted-foreground">
          Total: ${items.reduce((s, i) => s + i.qty * i.unitPrice, 0).toFixed(2)}
        </span>
      </div>
    </div>
  );
}

interface CreateEditDialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  existingInvoice?: (InvoiceSummary & { items?: LineItem[] }) | null;
  onSaved: () => void;
}

function CreateEditInvoiceDialog({ open, onOpenChange, existingInvoice, onSaved }: CreateEditDialogProps) {
  const { toast } = useToast();
  const isEdit = !!existingInvoice;

  const { data: properties } = useListProperties({});
  const { data: fullInvoice, isLoading: loadingFull } = useGetAdminInvoicesId(
    existingInvoice?.id ?? 0,
    { query: { enabled: isEdit && open && !!existingInvoice?.id } }
  );

  const createInvoice = usePostAdminInvoices();
  const patchInvoice = usePatchAdminInvoicesId();

  const [propertyId, setPropertyId] = useState<string>("");
  const [managerEmail, setManagerEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [items, setItems] = useState<LineItem[]>([{ amenityName: "", qty: 1, unitPrice: 0 }]);

  const selectedProperty = properties?.find(p => p.id === parseInt(propertyId));

  useEffect(() => {
    if (!open) return;
    if (isEdit && fullInvoice) {
      setPropertyId(String(fullInvoice.propertyId));
      setManagerEmail(fullInvoice.managerEmail ?? "");
      setNotes(fullInvoice.notes ?? "");
      setDueDate(fullInvoice.dueDate ? format(new Date(fullInvoice.dueDate), "yyyy-MM-dd") : "");
      setItems(
        fullInvoice.items.length > 0
          ? fullInvoice.items.map(i => ({ amenityName: i.amenityName, qty: i.qty, unitPrice: i.unitPrice }))
          : [{ amenityName: "", qty: 1, unitPrice: 0 }]
      );
    } else if (!isEdit) {
      setPropertyId("");
      setManagerEmail("");
      setNotes("");
      setDueDate("");
      setItems([{ amenityName: "", qty: 1, unitPrice: 0 }]);
    }
  }, [open, isEdit, fullInvoice]);

  useEffect(() => {
    if (!isEdit && selectedProperty?.managerEmail) {
      setManagerEmail(selectedProperty.managerEmail);
    }
  }, [selectedProperty, isEdit]);

  const isPending = createInvoice.isPending || patchInvoice.isPending;

  const handleSubmit = () => {
    if (!propertyId) { toast({ title: "Select a property", variant: "destructive" }); return; }
    const validItems = items.filter(i => i.amenityName.trim());
    if (validItems.length === 0) { toast({ title: "Add at least one item", variant: "destructive" }); return; }

    if (isEdit && existingInvoice) {
      patchInvoice.mutate({
        id: existingInvoice.id,
        data: {
          notes: notes || undefined,
          dueDate: dueDate || null,
          items: validItems,
        },
      }, {
        onSuccess: () => { onSaved(); onOpenChange(false); toast({ title: "Invoice updated" }); },
        onError: () => toast({ title: "Failed to update invoice", variant: "destructive" }),
      });
    } else {
      createInvoice.mutate({
        data: {
          propertyId: parseInt(propertyId),
          managerEmail: managerEmail.trim() || undefined,
          notes: notes.trim() || undefined,
          dueDate: dueDate || undefined,
          items: validItems,
        },
      }, {
        onSuccess: () => { onSaved(); onOpenChange(false); toast({ title: "Invoice created" }); },
        onError: () => toast({ title: "Failed to create invoice", variant: "destructive" }),
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[92vh] flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-primary" />
            {isEdit ? "Edit Invoice" : "Create Invoice"}
          </DialogTitle>
          <DialogDescription>
            {isEdit ? "Update the invoice details and line items." : "Manually create an invoice for a property."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 py-2 pr-1">
          {isEdit && loadingFull ? (
            <div className="space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-9 w-full" />)}</div>
          ) : (
            <>
              {!isEdit && (
                <div className="space-y-1.5">
                  <Label>Property <span className="text-red-500">*</span></Label>
                  <Select value={propertyId} onValueChange={setPropertyId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a property…" />
                    </SelectTrigger>
                    <SelectContent>
                      {(properties ?? []).map(p => (
                        <SelectItem key={p.id} value={String(p.id)}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Manager / Client Email</Label>
                <Input
                  type="email"
                  placeholder="manager@example.com"
                  value={managerEmail}
                  onChange={e => setManagerEmail(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Due Date</Label>
                <Input
                  type="date"
                  value={dueDate}
                  onChange={e => setDueDate(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Notes</Label>
                <Textarea
                  placeholder="Any notes or terms…"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  rows={2}
                  className="text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <Label>Line Items <span className="text-red-500">*</span></Label>
                <div className="text-xs text-muted-foreground flex gap-6 mb-1">
                  <span className="flex-1">Item Name</span>
                  <span className="w-16 text-center">Qty</span>
                  <span className="w-24">Unit Price ($)</span>
                  <span className="w-8" />
                </div>
                <LineItemsEditor items={items} onChange={setItems} />
              </div>
            </>
          )}
        </div>

        <DialogFooter className="flex-shrink-0 pt-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isPending}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={isPending || (isEdit && loadingFull)} className="gap-2">
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {isEdit ? "Save Changes" : "Create Invoice"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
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
            <div className="space-y-3 py-4">{[1,2,3].map(i => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : invoice ? (
            <div className="space-y-4 py-2">
              <div className="flex items-center gap-3 flex-wrap">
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

type ActiveFilter = "all" | "approved" | "paid";

export function InvoicesTab({ enabled }: { enabled: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [activeFilter, setActiveFilter] = useState<ActiveFilter>("all");
  const [pendingCollapsed, setPendingCollapsed] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: number; property: string } | null>(null);
  const [detailInvoiceId, setDetailInvoiceId] = useState<number | null>(null);
  const [createEditTarget, setCreateEditTarget] = useState<InvoiceSummary | null | "new">(null);

  const { data: allInvoices, isLoading } = useGetAdminInvoices({}, { query: { enabled } });

  const pendingInvoices = useMemo(
    () => (allInvoices ?? []).filter(i => i.status === "draft" || i.status === "sent"),
    [allInvoices]
  );

  const activeInvoices = useMemo(() => {
    const accepted = (allInvoices ?? []).filter(i => i.status === "approved" || i.status === "paid");
    if (activeFilter === "approved") return accepted.filter(i => i.status === "approved");
    if (activeFilter === "paid")     return accepted.filter(i => i.status === "paid");
    return accepted;
  }, [allInvoices, activeFilter]);

  const totalPaid    = useMemo(() => (allInvoices ?? []).filter(i => i.status === "paid").reduce((s, i) => s + i.subtotal, 0), [allInvoices]);
  const totalPending = useMemo(() => (allInvoices ?? []).filter(i => i.status === "approved").reduce((s, i) => s + i.subtotal, 0), [allInvoices]);

  const patchInvoice  = usePatchAdminInvoicesId();
  const deleteInvoice = useDeleteAdminInvoicesId();
  const sendInvoice   = usePostAdminInvoicesIdSend();

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getGetAdminInvoicesQueryKey() });

  const handleMarkPaid = (id: number) => {
    patchInvoice.mutate({ id, data: { status: "paid" } }, {
      onSuccess: () => { invalidate(); toast({ title: "Marked as paid" }); },
      onError: () => toast({ title: "Failed to update invoice", variant: "destructive" }),
    });
  };

  const handleSend = (id: number, resend = false) => {
    sendInvoice.mutate({ id }, {
      onSuccess: () => { invalidate(); toast({ title: resend ? "Invoice resent to manager" : "Invoice sent to manager" }); },
      onError: () => toast({ title: "Failed to send invoice", variant: "destructive" }),
    });
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    deleteInvoice.mutate({ id: deleteTarget.id }, {
      onSuccess: () => { invalidate(); setDeleteTarget(null); toast({ title: "Invoice deleted" }); },
      onError: () => toast({ title: "Failed to delete invoice", variant: "destructive" }),
    });
  };

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{(allInvoices ?? []).filter(i => i.status === "approved" || i.status === "paid").length}</p>
                <p className="text-xs text-muted-foreground">Active Invoices</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-amber-100 flex items-center justify-center flex-shrink-0">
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
              <div className="h-10 w-10 rounded-lg bg-emerald-100 flex items-center justify-center flex-shrink-0">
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

      {/* Pending Requests (draft + sent) */}
      {(isLoading || pendingInvoices.length > 0) && (
        <Card className="border-amber-200">
          <CardHeader className="pb-3">
            <button
              className="w-full flex items-center justify-between gap-4 text-left"
              onClick={() => setPendingCollapsed(c => !c)}
            >
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Send className="h-4 w-4 text-amber-600" />
                  Pending Requests
                  {pendingInvoices.length > 0 && (
                    <span className="ml-1 text-xs bg-amber-100 text-amber-700 rounded-full px-2 py-0.5 font-medium">
                      {pendingInvoices.length}
                    </span>
                  )}
                </CardTitle>
                <CardDescription className="mt-0.5">
                  Drafts and sent offers awaiting manager response. Send to notify the manager; they can accept or decline.
                </CardDescription>
              </div>
              {pendingCollapsed ? <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" /> : <ChevronUp className="h-4 w-4 text-muted-foreground flex-shrink-0" />}
            </button>
          </CardHeader>
          {!pendingCollapsed && (
            <CardContent className="p-0">
              {isLoading ? (
                <div className="p-6 space-y-3">{[1,2].map(i => <Skeleton key={i} className="h-14 w-full" />)}</div>
              ) : pendingInvoices.length === 0 ? (
                <div className="p-6 text-center text-sm text-muted-foreground">No pending requests.</div>
              ) : (
                <>
                  {/* Desktop table */}
                  <div className="hidden md:block overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Property</TableHead>
                          <TableHead>Items</TableHead>
                          <TableHead>Total</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Date</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {pendingInvoices.map(inv => (
                          <TableRow key={inv.id}>
                            <TableCell className="font-medium">
                              <div className="flex items-center gap-1.5">
                                <Building2 className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                                {inv.propertyName}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="secondary" className="text-xs">{inv.itemCount} item{inv.itemCount !== 1 ? "s" : ""}</Badge>
                            </TableCell>
                            <TableCell className="font-semibold">${inv.subtotal.toFixed(2)}</TableCell>
                            <TableCell><StatusBadge status={inv.status} /></TableCell>
                            <TableCell className="text-muted-foreground text-sm">{format(new Date(inv.createdAt), "MMM d, yyyy")}</TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-1">
                                <Button variant="ghost" size="sm" className="text-xs gap-1" onClick={() => setDetailInvoiceId(inv.id)}>
                                  <FileText className="h-3.5 w-3.5" />View
                                </Button>
                                <Button variant="ghost" size="sm" className="text-xs gap-1" onClick={() => setCreateEditTarget(inv)}>
                                  <Pencil className="h-3.5 w-3.5" />Edit
                                </Button>
                                {inv.status === "draft" ? (
                                  <Button
                                    variant="ghost" size="sm"
                                    className="text-xs gap-1 text-primary hover:text-primary"
                                    onClick={() => handleSend(inv.id, false)}
                                    disabled={sendInvoice.isPending}
                                  >
                                    {sendInvoice.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                                    Send
                                  </Button>
                                ) : (
                                  <Button
                                    variant="ghost" size="sm"
                                    className="text-xs gap-1 text-amber-700 hover:text-amber-800"
                                    onClick={() => handleSend(inv.id, true)}
                                    disabled={sendInvoice.isPending}
                                  >
                                    {sendInvoice.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
                                    Resend
                                  </Button>
                                )}
                                <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => setDeleteTarget({ id: inv.id, property: inv.propertyName })}>
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                  {/* Mobile card list */}
                  <div className="md:hidden divide-y">
                    {pendingInvoices.map(inv => (
                      <div key={inv.id} className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-medium text-sm truncate">{inv.propertyName}</p>
                            <p className="text-xs text-muted-foreground">{format(new Date(inv.createdAt), "MMM d, yyyy")}</p>
                          </div>
                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            <StatusBadge status={inv.status} />
                            <span className="font-semibold text-sm">${inv.subtotal.toFixed(2)}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Button variant="ghost" size="sm" className="text-xs gap-1 h-7" onClick={() => setDetailInvoiceId(inv.id)}>
                            <FileText className="h-3 w-3" />View
                          </Button>
                          <Button variant="ghost" size="sm" className="text-xs gap-1 h-7" onClick={() => setCreateEditTarget(inv)}>
                            <Pencil className="h-3 w-3" />Edit
                          </Button>
                          {inv.status === "draft" ? (
                            <Button variant="ghost" size="sm" className="text-xs gap-1 h-7 text-primary" onClick={() => handleSend(inv.id, false)} disabled={sendInvoice.isPending}>
                              <Send className="h-3 w-3" />Send to Client
                            </Button>
                          ) : (
                            <Button variant="ghost" size="sm" className="text-xs gap-1 h-7 text-amber-700" onClick={() => handleSend(inv.id, true)} disabled={sendInvoice.isPending}>
                              <RotateCcw className="h-3 w-3" />Resend
                            </Button>
                          )}
                          <Button variant="ghost" size="sm" className="text-xs h-7 text-destructive" onClick={() => setDeleteTarget({ id: inv.id, property: inv.propertyName })}>
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          )}
        </Card>
      )}

      {/* Active Invoices (approved + paid) */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <CardTitle>Invoices</CardTitle>
              <CardDescription>
                Accepted invoices. "Due Payment" = manager accepted; mark paid once fulfilled.
              </CardDescription>
            </div>
            <Button onClick={() => setCreateEditTarget("new")} className="gap-2 flex-shrink-0">
              <Plus className="h-4 w-4" />
              Create Invoice
            </Button>
          </div>
          {/* Filter pills */}
          <div className="flex gap-1.5 flex-wrap mt-3">
            {(["all", "approved", "paid"] as ActiveFilter[]).map(f => (
              <button
                key={f}
                onClick={() => setActiveFilter(f)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                  activeFilter === f
                    ? "bg-primary text-primary-foreground border-primary"
                    : "border-border hover:bg-muted"
                }`}
              >
                {f === "all" ? "All" : f === "approved" ? "Due Payment" : "Paid"}
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">{[1,2,3].map(i => <Skeleton key={i} className="h-14 w-full" />)}</div>
          ) : activeInvoices.length === 0 ? (
            <div className="p-10 text-center">
              <Receipt className="h-10 w-10 text-muted-foreground mx-auto mb-3 opacity-30" />
              <p className="text-sm font-medium">No accepted invoices yet</p>
              <p className="text-xs text-muted-foreground mt-1">
                Invoices appear here once a manager accepts a restock offer, or you create one manually.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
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
                    {activeInvoices.map(inv => (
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
                        <TableCell className="text-muted-foreground text-sm">{format(new Date(inv.createdAt), "MMM d, yyyy")}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="sm" className="text-xs gap-1" onClick={() => setDetailInvoiceId(inv.id)}>
                              <FileText className="h-3.5 w-3.5" />View
                            </Button>
                            {inv.status === "approved" && (
                              <Button
                                variant="ghost" size="sm"
                                className="text-xs gap-1 text-emerald-700 hover:text-emerald-800"
                                onClick={() => handleMarkPaid(inv.id)}
                                disabled={patchInvoice.isPending}
                              >
                                {patchInvoice.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                                Mark Paid
                              </Button>
                            )}
                            <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => setDeleteTarget({ id: inv.id, property: inv.propertyName })}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile card list */}
              <div className="md:hidden divide-y">
                {activeInvoices.map(inv => (
                  <div key={inv.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">{inv.propertyName}</p>
                        <p className="text-xs text-muted-foreground truncate">{inv.managerEmail ?? "—"}</p>
                        <p className="text-xs text-muted-foreground">{format(new Date(inv.createdAt), "MMM d, yyyy")}</p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="font-bold text-sm">${inv.subtotal.toFixed(2)}</p>
                        <StatusBadge status={inv.status} />
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Button variant="ghost" size="sm" className="text-xs gap-1 h-7" onClick={() => setDetailInvoiceId(inv.id)}>
                        <FileText className="h-3 w-3" />View
                      </Button>
                      {inv.status === "approved" && (
                        <Button variant="ghost" size="sm" className="text-xs gap-1 h-7 text-emerald-700" onClick={() => handleMarkPaid(inv.id)} disabled={patchInvoice.isPending}>
                          <CheckCircle2 className="h-3 w-3" />Mark Paid
                        </Button>
                      )}
                      <Button variant="ghost" size="sm" className="text-xs h-7 text-destructive" onClick={() => setDeleteTarget({ id: inv.id, property: inv.propertyName })}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <InvoiceDetailDialog
        invoiceId={detailInvoiceId}
        open={!!detailInvoiceId}
        onOpenChange={open => { if (!open) setDetailInvoiceId(null); }}
      />

      <CreateEditInvoiceDialog
        open={createEditTarget !== null}
        onOpenChange={open => { if (!open) setCreateEditTarget(null); }}
        existingInvoice={createEditTarget === "new" || createEditTarget === null ? null : createEditTarget}
        onSaved={invalidate}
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

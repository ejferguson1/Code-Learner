import { useState, useMemo } from "react";
import {
  useListMarketplaceItems,
  usePostAdminSendRestock,
  getGetAdminInvoicesQueryKey,
  getListNotificationsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { AlertTriangle, Loader2, Send, Trash2, Plus, ShoppingCart } from "lucide-react";

interface LowStockItem {
  amenityId: number;
  amenityName: string;
  category: string;
  status: string;
  quantity: number | null;
  threshold: number;
  unit: string;
  marketplaceItemId?: number | null;
}

interface Property {
  propertyId: number;
  propertyName: string;
  propertyAddress: string;
  managerEmail?: string | null;
  stockItems: LowStockItem[];
}

interface SendRestockDialogProps {
  property: Property | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface RestockLine {
  amenityName: string;
  marketplaceItemId?: number | null;
  qty: number;
  unitPrice: number;
}

export function SendRestockDialog({ property, open, onOpenChange }: SendRestockDialogProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const sendRestock = usePostAdminSendRestock();
  const { data: products } = useListMarketplaceItems();

  // Build product lookups — by marketplace item ID and by amenityId (fallback)
  const productById = useMemo(
    () => Object.fromEntries((products ?? []).map(p => [p.id, p])),
    [products]
  );

  const productByAmenityId = useMemo(
    () => Object.fromEntries(
      (products ?? [])
        .filter(p => p.amenityId != null)
        .map(p => [p.amenityId, p])
    ),
    [products]
  );

  // Pre-fill lines from low/critical items
  const initialLines = useMemo<RestockLine[]>(() => {
    if (!property) return [];
    return property.stockItems
      .filter(s => s.status === "low" || s.status === "critical")
      .map(s => {
        // Try exact marketplace item link first, then fall back to amenityId match
        const product = s.marketplaceItemId
          ? productById[s.marketplaceItemId]
          : productByAmenityId[s.amenityId];
        return {
          amenityName: s.amenityName,
          marketplaceItemId: product ? (s.marketplaceItemId ?? product.id) : s.marketplaceItemId ?? undefined,
          qty: Math.max(1, (s.threshold ?? 1) - (s.quantity ?? 0)),
          unitPrice: product ? parseFloat(product.price as unknown as string) : 0,
        };
      });
  }, [property, productById, productByAmenityId]);

  const [lines, setLines] = useState<RestockLine[]>([]);
  const [notes, setNotes] = useState("");

  // Reset when dialog opens with a new property
  const [lastPropId, setLastPropId] = useState<number | null>(null);
  if (property && property.propertyId !== lastPropId) {
    setLastPropId(property.propertyId);
    setLines(initialLines);
    setNotes("");
  }

  const subtotal = lines.reduce((s, l) => s + l.qty * l.unitPrice, 0);

  const updateLine = (idx: number, field: keyof RestockLine, value: string | number) => {
    setLines(prev => prev.map((l, i) => i === idx ? { ...l, [field]: value } : l));
  };

  const removeLine = (idx: number) => setLines(prev => prev.filter((_, i) => i !== idx));

  const addEmptyLine = () => setLines(prev => [
    ...prev,
    { amenityName: "", qty: 1, unitPrice: 0 },
  ]);

  const handleSend = () => {
    if (!property) return;
    const validLines = lines.filter(l => l.amenityName.trim() && l.qty > 0);
    if (validLines.length === 0) {
      toast({ title: "Add at least one item to the restock order", variant: "destructive" });
      return;
    }

    sendRestock.mutate({
      data: {
        propertyId: property.propertyId,
        notes: notes || undefined,
        items: validLines.map(l => ({
          amenityName: l.amenityName,
          marketplaceItemId: l.marketplaceItemId,
          qty: l.qty,
          unitPrice: l.unitPrice,
        })),
      },
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetAdminInvoicesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() });
        toast({ title: "Restock notification sent!", description: "An invoice has been created and the manager has been notified." });
        onOpenChange(false);
      },
      onError: () => toast({ title: "Failed to send notification", variant: "destructive" }),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="flex items-center gap-2">
            <Send className="h-5 w-5 text-primary" />
            Send Restock Notification
          </DialogTitle>
          <DialogDescription>
            {property?.propertyName} — notify the manager and create an invoice for restocking.
            {property?.managerEmail && (
              <span className="block mt-0.5 text-xs">Notification will be sent to: <strong>{property.managerEmail}</strong></span>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 py-2">
          {/* Item lines */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <Label className="text-sm font-semibold">Items to Restock</Label>
              <Button variant="outline" size="sm" onClick={addEmptyLine} className="h-7 gap-1 text-xs">
                <Plus className="h-3.5 w-3.5" />
                Add Item
              </Button>
            </div>

            {lines.length === 0 ? (
              <div className="text-center py-6 border border-dashed rounded-lg text-sm text-muted-foreground">
                <ShoppingCart className="h-8 w-8 mx-auto mb-2 opacity-30" />
                No items to restock. All stock levels look good, or click "Add Item" to add manually.
              </div>
            ) : (
              <div className="space-y-2">
                <div className="grid grid-cols-12 gap-2 px-1">
                  <span className="col-span-5 text-xs font-medium text-muted-foreground">Item</span>
                  <span className="col-span-3 text-xs font-medium text-muted-foreground">Qty</span>
                  <span className="col-span-3 text-xs font-medium text-muted-foreground">Unit Price ($)</span>
                  <span className="col-span-1" />
                </div>
                {lines.map((line, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-5">
                      <Input
                        value={line.amenityName}
                        onChange={e => updateLine(idx, "amenityName", e.target.value)}
                        placeholder="Item name"
                        className="h-8 text-sm"
                      />
                    </div>
                    <div className="col-span-3">
                      <Input
                        type="number"
                        min="1"
                        value={line.qty}
                        onChange={e => updateLine(idx, "qty", parseInt(e.target.value) || 1)}
                        className="h-8 text-sm text-center"
                      />
                    </div>
                    <div className="col-span-3">
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={line.unitPrice}
                        onChange={e => updateLine(idx, "unitPrice", parseFloat(e.target.value) || 0)}
                        className="h-8 text-sm"
                      />
                    </div>
                    <div className="col-span-1 flex justify-center">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => removeLine(idx)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Subtotal */}
          {lines.length > 0 && (
            <div className="flex items-center justify-end gap-2 pt-1 border-t">
              <span className="text-sm text-muted-foreground">Subtotal:</span>
              <span className="text-lg font-bold">${subtotal.toFixed(2)}</span>
            </div>
          )}

          {/* Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="restock-notes" className="text-sm">Notes (optional)</Label>
            <textarea
              id="restock-notes"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Any additional information for the manager…"
              rows={2}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
            />
          </div>

          <div className="flex items-start gap-2 rounded-lg bg-blue-50 border border-blue-100 px-3 py-2.5 text-xs text-blue-700">
            <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />
            <span>
              This will notify the property manager of the items that are running low and offer them the option to have you restock. They can accept or decline — no charge occurs until they accept.
            </span>
          </div>
        </div>

        <DialogFooter className="flex-shrink-0 gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            onClick={handleSend}
            disabled={sendRestock.isPending || lines.filter(l => l.amenityName.trim()).length === 0}
            className="gap-2"
          >
            {sendRestock.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Notify Manager
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

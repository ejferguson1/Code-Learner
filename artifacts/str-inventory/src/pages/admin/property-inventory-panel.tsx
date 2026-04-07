import { useState, useMemo, useEffect, useCallback } from "react";
import {
  useListAmenities,
  useListThresholds,
  useUpsertThreshold,
  useDeleteThreshold,
  useCreateAmenity,
  useSubmitInventory,
  useGetPropertyCurrentStock,
  getListThresholdsQueryKey,
  getGetAdminInventoryOverviewQueryKey,
  getListAmenitiesQueryKey,
  getGetPropertyCurrentStockQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import {
  Trash2, Plus, Loader2, Package, Tag, ChevronDown, ChevronUp,
  Boxes, Minus, Clock, Save, RotateCcw,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

const AMENITY_CATEGORIES = ["Toiletries", "Bedding", "Kitchen", "Cleaning Supplies", "Bathroom", "Laundry", "Other"];
const AMENITY_UNITS = ["each", "pack", "bottle", "roll", "set", "bag", "box", "case", "pair"];

interface PropertyInventoryPanelProps {
  property: { id: number; name: string; address: string };
}

function stockColor(current: number | null, min: number) {
  if (current === null) return "text-muted-foreground";
  if (current === 0) return "text-red-600";
  if (current < min) return "text-amber-600";
  return "text-emerald-600";
}

function stockRingColor(current: number | null, min: number) {
  if (current === null) return "border-border";
  if (current === 0) return "border-red-400 ring-1 ring-red-200";
  if (current < min) return "border-amber-400 ring-1 ring-amber-200";
  return "border-emerald-400";
}

export function PropertyInventoryPanel({ property }: PropertyInventoryPanelProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: allAmenities, isLoading: amenitiesLoading } = useListAmenities();
  const { data: thresholds, isLoading: thresholdsLoading } = useListThresholds(
    { propertyId: property.id },
    { query: { enabled: !!property } }
  );
  const { data: currentStock, isLoading: stockLoading } = useGetPropertyCurrentStock(property.id, {
    query: { enabled: !!property },
  });

  const upsertThreshold = useUpsertThreshold();
  const deleteThreshold = useDeleteThreshold();
  const createAmenity = useCreateAmenity();
  const submitInventory = useSubmitInventory();

  // Combined editable state: key = amenityId
  const [pendingQtys, setPendingQtys] = useState<Record<number, number>>({});
  const [pendingMins, setPendingMins] = useState<Record<number, number>>({});

  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [showAddNew, setShowAddNew] = useState(false);
  const [showCreateAmenity, setShowCreateAmenity] = useState(false);
  const [selectedAmenityId, setSelectedAmenityId] = useState<string>("");
  const [newThreshold, setNewThreshold] = useState("2");
  const [newAmenity, setNewAmenity] = useState({ name: "", unit: "each", category: "Other" });

  const stockMap = useMemo(
    () => Object.fromEntries((currentStock?.items ?? []).map(i => [i.amenityId, i.currentQuantity])),
    [currentStock]
  );

  // Initialise pending quantities from current stock once loaded
  useEffect(() => {
    if (currentStock?.items) {
      setPendingQtys(prev => {
        const next = { ...prev };
        for (const item of currentStock.items) {
          if (next[item.amenityId] === undefined && item.currentQuantity !== null) {
            next[item.amenityId] = item.currentQuantity;
          }
        }
        return next;
      });
    }
  }, [currentStock]);

  // Merge thresholds + stock into a single item list
  const mergedItems = useMemo(() => {
    if (!thresholds || !allAmenities) return [];
    const amenityMap = Object.fromEntries(allAmenities.map(a => [a.id, a]));
    return thresholds.map(t => ({
      ...t,
      amenity: amenityMap[t.amenityId],
    }));
  }, [thresholds, allAmenities]);

  const groupedItems = useMemo(() => {
    const groups: Record<string, typeof mergedItems> = {};
    for (const item of mergedItems) {
      const cat = item.amenity?.category ?? "Other";
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(item);
    }
    return groups;
  }, [mergedItems]);

  const hasPendingQtyChanges = useMemo(() => {
    return Object.entries(pendingQtys).some(([id, qty]) => {
      const orig = stockMap[Number(id)] ?? null;
      return orig !== qty;
    });
  }, [pendingQtys, stockMap]);

  const hasPendingMinChanges = useMemo(() => {
    if (!thresholds) return false;
    return Object.entries(pendingMins).some(([id, min]) => {
      const t = thresholds.find(t => t.amenityId === Number(id));
      return t && t.minQuantity !== min;
    });
  }, [pendingMins, thresholds]);

  const hasChanges = hasPendingQtyChanges || hasPendingMinChanges;

  const invalidate = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: getListThresholdsQueryKey({ propertyId: property.id }) });
    queryClient.invalidateQueries({ queryKey: getGetAdminInventoryOverviewQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetPropertyCurrentStockQueryKey(property.id) });
  }, [queryClient, property.id]);

  const handleDiscard = () => {
    // Reset pending qtys back to current stock
    const qtys: Record<number, number> = {};
    for (const item of currentStock?.items ?? []) {
      if (item.currentQuantity !== null) qtys[item.amenityId] = item.currentQuantity;
    }
    setPendingQtys(qtys);
    // Reset pending mins back to thresholds
    setPendingMins({});
  };

  const handleSaveAll = async () => {
    const savePromises: Promise<void>[] = [];

    if (hasPendingMinChanges && thresholds) {
      for (const [id, min] of Object.entries(pendingMins)) {
        const t = thresholds.find(t => t.amenityId === Number(id));
        if (!t || t.minQuantity === min) continue;
        savePromises.push(
          new Promise((resolve, reject) =>
            upsertThreshold.mutate(
              { data: { propertyId: property.id, amenityId: Number(id), minQuantity: min } },
              { onSuccess: () => resolve(), onError: reject }
            )
          )
        );
      }
    }

    if (hasPendingQtyChanges) {
      const items = mergedItems.map(t => ({
        amenityId: t.amenityId,
        quantity: pendingQtys[t.amenityId] ?? stockMap[t.amenityId] ?? 0,
      }));
      savePromises.push(
        new Promise((resolve, reject) =>
          submitInventory.mutate(
            { data: { propertyId: property.id, cleanerName: "Admin", items } },
            { onSuccess: () => resolve(), onError: reject }
          )
        )
      );
    }

    try {
      await Promise.all(savePromises);
      invalidate();
      setPendingMins({});
      toast({ title: "Changes saved", description: "Inventory updated successfully." });
    } catch {
      toast({ title: "Failed to save some changes", variant: "destructive" });
    }
  };

  const handleRemove = () => {
    if (!deleteTarget) return;
    deleteThreshold.mutate({ id: deleteTarget.id }, {
      onSuccess: () => {
        invalidate();
        setDeleteTarget(null);
        toast({ title: "Removed from inventory list" });
      },
      onError: () => toast({ title: "Failed to remove", variant: "destructive" }),
    });
  };

  const handleAddAmenity = () => {
    if (!selectedAmenityId) return;
    const threshold = parseInt(newThreshold);
    if (isNaN(threshold) || threshold < 0) {
      toast({ title: "Enter a valid minimum quantity", variant: "destructive" });
      return;
    }
    upsertThreshold.mutate(
      { data: { propertyId: property.id, amenityId: parseInt(selectedAmenityId), minQuantity: threshold } },
      {
        onSuccess: () => {
          invalidate();
          setSelectedAmenityId("");
          setNewThreshold("2");
          setShowAddNew(false);
          toast({ title: "Amenity added" });
        },
        onError: () => toast({ title: "Failed to add amenity", variant: "destructive" }),
      }
    );
  };

  const handleCreateAmenity = () => {
    if (!newAmenity.name.trim()) {
      toast({ title: "Name required", variant: "destructive" });
      return;
    }
    createAmenity.mutate({ data: newAmenity }, {
      onSuccess: (created) => {
        setNewAmenity({ name: "", unit: "each", category: "Other" });
        setShowCreateAmenity(false);
        setShowAddNew(true);
        setSelectedAmenityId(String(created.id));
        setNewThreshold("2");
        toast({ title: `"${created.name}" created — select it below to add` });
        queryClient.invalidateQueries({ queryKey: getListAmenitiesQueryKey() });
      },
      onError: () => toast({ title: "Failed to create amenity", variant: "destructive" }),
    });
  };

  const assignedIds = useMemo(() => new Set((thresholds ?? []).map(t => t.amenityId)), [thresholds]);
  const availableAmenities = useMemo(
    () => (allAmenities ?? []).filter(a => !assignedIds.has(a.id)),
    [allAmenities, assignedIds]
  );

  const isLoading = amenitiesLoading || thresholdsLoading || stockLoading;
  const total = thresholds?.length ?? 0;
  const isSaving = submitInventory.isPending || upsertThreshold.isPending;

  return (
    <>
      <div className="bg-muted/20 border-t px-4 py-4 space-y-3">
        {/* Panel header */}
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <p className="text-sm font-semibold">Inventory — {property.name}</p>
            <div className="flex items-center gap-3 mt-0.5 flex-wrap">
              <span className="text-xs text-muted-foreground">{total} item{total !== 1 ? "s" : ""} tracked</span>
              {currentStock?.lastChecked && (
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  Updated {formatDistanceToNow(new Date(currentStock.lastChecked), { addSuffix: true })}
                  {currentStock.cleanerName ? ` by ${currentStock.cleanerName}` : ""}
                </span>
              )}
            </div>
          </div>
          {hasChanges && (
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDiscard}
                disabled={isSaving}
                className="h-8 gap-1.5 text-muted-foreground"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Discard
              </Button>
              <Button
                size="sm"
                onClick={handleSaveAll}
                disabled={isSaving}
                className="h-8 gap-1.5"
              >
                {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Save Changes
              </Button>
            </div>
          )}
        </div>

        {/* Column headers */}
        {!isLoading && total > 0 && (
          <div className="grid items-center px-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
            style={{ gridTemplateColumns: "1fr 110px 130px 28px" }}>
            <span>Item</span>
            <span className="text-center">Min Stock</span>
            <span className="text-center">On Hand</span>
            <span />
          </div>
        )}

        {/* Unified item list */}
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-12 w-full" />)}
          </div>
        ) : total === 0 ? (
          <div className="py-8 text-center rounded-lg border border-dashed bg-background">
            <Boxes className="h-7 w-7 text-muted-foreground mx-auto mb-2 opacity-30" />
            <p className="text-sm font-medium">No items tracked yet</p>
            <p className="text-xs text-muted-foreground mt-0.5">Add amenities below to start tracking inventory for this property.</p>
          </div>
        ) : (
          <div className="rounded-lg border bg-background overflow-hidden divide-y">
            {Object.entries(groupedItems).map(([category, items]) => (
              <div key={category}>
                {/* Category header */}
                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-muted/40 border-b">
                  <Tag className="h-2.5 w-2.5 text-muted-foreground" />
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{category}</span>
                  <span className="text-[10px] text-muted-foreground">({items.length})</span>
                </div>

                {/* Item rows */}
                <div className="divide-y">
                  {items.map(t => {
                    const currentQty = pendingQtys[t.amenityId] ?? stockMap[t.amenityId] ?? null;
                    const minVal = pendingMins[t.amenityId] ?? t.minQuantity;
                    const isQtyDirty = currentQty !== (stockMap[t.amenityId] ?? null);
                    const isMinDirty = pendingMins[t.amenityId] !== undefined && pendingMins[t.amenityId] !== t.minQuantity;
                    const displayQty = currentQty ?? 0;

                    return (
                      <div
                        key={t.id}
                        className="grid items-center gap-2 px-3 py-2.5 hover:bg-muted/30 transition-colors"
                        style={{ gridTemplateColumns: "1fr 110px 130px 28px" }}
                      >
                        {/* Name + unit */}
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate leading-tight flex items-center gap-1.5">
                            {t.amenityName}
                            {(isQtyDirty || isMinDirty) && (
                              <span className="inline-block h-1.5 w-1.5 rounded-full bg-blue-500 flex-shrink-0" />
                            )}
                          </p>
                          <p className="text-[11px] text-muted-foreground">{t.amenity?.unit ?? ""}</p>
                        </div>

                        {/* Min quantity — editable inline */}
                        <div className="flex items-center justify-center">
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] text-muted-foreground">min</span>
                            <Input
                              type="number"
                              min="0"
                              value={minVal}
                              onChange={e => {
                                const v = parseInt(e.target.value);
                                setPendingMins(prev => ({
                                  ...prev,
                                  [t.amenityId]: isNaN(v) || v < 0 ? 0 : v,
                                }));
                              }}
                              className="h-7 w-14 text-center text-sm font-medium px-1"
                            />
                          </div>
                        </div>

                        {/* Current quantity — +/- controls */}
                        <div className="flex items-center justify-center gap-1">
                          <button
                            className="h-7 w-7 rounded-md border flex items-center justify-center hover:bg-muted transition-colors flex-shrink-0"
                            onClick={() =>
                              setPendingQtys(prev => ({
                                ...prev,
                                [t.amenityId]: Math.max(0, (prev[t.amenityId] ?? stockMap[t.amenityId] ?? 0) - 1),
                              }))
                            }
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <Input
                            type="number"
                            min="0"
                            value={displayQty}
                            onChange={e => {
                              const v = parseInt(e.target.value);
                              setPendingQtys(prev => ({
                                ...prev,
                                [t.amenityId]: isNaN(v) || v < 0 ? 0 : v,
                              }));
                            }}
                            className={`h-7 w-14 text-center text-sm font-semibold px-1 ${stockRingColor(displayQty, minVal)} ${stockColor(displayQty, minVal)}`}
                          />
                          <button
                            className="h-7 w-7 rounded-md border flex items-center justify-center hover:bg-muted transition-colors flex-shrink-0"
                            onClick={() =>
                              setPendingQtys(prev => ({
                                ...prev,
                                [t.amenityId]: (prev[t.amenityId] ?? stockMap[t.amenityId] ?? 0) + 1,
                              }))
                            }
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        {/* Delete */}
                        <button
                          className="h-7 w-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                          onClick={() => setDeleteTarget({ id: t.id, name: t.amenityName })}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Save bar — also at bottom for long lists */}
        {hasChanges && (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-blue-50 border border-blue-200 px-3 py-2">
            <p className="text-xs text-blue-700 font-medium">You have unsaved changes</p>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" className="h-7 text-xs text-blue-700 hover:bg-blue-100" onClick={handleDiscard} disabled={isSaving}>
                Discard
              </Button>
              <Button size="sm" className="h-7 text-xs gap-1" onClick={handleSaveAll} disabled={isSaving}>
                {isSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                Save
              </Button>
            </div>
          </div>
        )}

        {/* Add / Create section */}
        <div className="flex flex-wrap gap-2">
          <div className="flex-1 min-w-[200px] border rounded-lg overflow-hidden bg-background">
            <button
              onClick={() => { setShowAddNew(v => !v); setShowCreateAmenity(false); }}
              className="w-full flex items-center justify-between px-3 py-2 hover:bg-muted/60 transition-colors text-sm font-medium"
            >
              <span className="flex items-center gap-1.5 text-primary">
                <Plus className="h-3.5 w-3.5" />
                Add from Global List
              </span>
              {showAddNew ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />}
            </button>
            {showAddNew && (
              <div className="px-3 pb-3 pt-1 space-y-3 border-t">
                {availableAmenities.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-1">All global amenities are already on this list.</p>
                ) : (
                  <div className="flex gap-2 items-end flex-wrap">
                    <div className="flex-1 min-w-[140px] space-y-1">
                      <Label className="text-xs">Amenity</Label>
                      <Select value={selectedAmenityId} onValueChange={setSelectedAmenityId}>
                        <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Choose…" /></SelectTrigger>
                        <SelectContent>
                          {availableAmenities.map(a => (
                            <SelectItem key={a.id} value={String(a.id)}>
                              <span className="flex items-center gap-1.5">
                                {a.name}
                                <Badge variant="secondary" className="text-[10px] py-0">{a.category}</Badge>
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Min qty</Label>
                      <Input type="number" min="0" value={newThreshold} onChange={e => setNewThreshold(e.target.value)} className="h-8 w-16 text-xs text-center" />
                    </div>
                    <Button size="sm" onClick={handleAddAmenity} disabled={!selectedAmenityId || upsertThreshold.isPending} className="h-8 gap-1">
                      {upsertThreshold.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                      Add
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex-1 min-w-[200px] border rounded-lg overflow-hidden bg-background">
            <button
              onClick={() => { setShowCreateAmenity(v => !v); setShowAddNew(false); }}
              className="w-full flex items-center justify-between px-3 py-2 hover:bg-muted/60 transition-colors text-sm font-medium"
            >
              <span className="flex items-center gap-1.5 text-violet-600">
                <Package className="h-3.5 w-3.5" />
                Create New Amenity
              </span>
              {showCreateAmenity ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />}
            </button>
            {showCreateAmenity && (
              <div className="px-3 pb-3 pt-1 space-y-3 border-t">
                <div className="space-y-1">
                  <Label className="text-xs">Name</Label>
                  <Input placeholder="e.g. Hand Soap" value={newAmenity.name} onChange={e => setNewAmenity(a => ({ ...a, name: e.target.value }))} className="h-8 text-xs" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Unit</Label>
                    <Select value={newAmenity.unit} onValueChange={v => setNewAmenity(a => ({ ...a, unit: v }))}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>{AMENITY_UNITS.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Category</Label>
                    <Select value={newAmenity.category} onValueChange={v => setNewAmenity(a => ({ ...a, category: v }))}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>{AMENITY_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                </div>
                <Button size="sm" onClick={handleCreateAmenity} disabled={!newAmenity.name.trim() || createAmenity.isPending} variant="outline" className="w-full h-8 gap-1 text-xs">
                  {createAmenity.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                  Create Amenity
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      <AlertDialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove from Inventory List?</AlertDialogTitle>
            <AlertDialogDescription>
              This will stop tracking <strong>{deleteTarget?.name}</strong> for <strong>{property.name}</strong>. Historical log data is preserved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleRemove} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleteThreshold.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

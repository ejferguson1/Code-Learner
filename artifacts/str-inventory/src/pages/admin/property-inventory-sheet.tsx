import { useState, useMemo } from "react";
import {
  useListAmenities,
  useListThresholds,
  useUpsertThreshold,
  useDeleteThreshold,
  useCreateAmenity,
  getListThresholdsQueryKey,
  getGetAdminInventoryOverviewQueryKey,
  getListAmenitiesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import {
  Trash2, Plus, Loader2, Package, Tag, ChevronDown, ChevronUp, Pencil, Check, X,
  ClipboardList, AlertTriangle, Boxes,
} from "lucide-react";

const AMENITY_CATEGORIES = ["Toiletries", "Bedding", "Kitchen", "Cleaning Supplies", "Bathroom", "Laundry", "Other"];
const AMENITY_UNITS = ["each", "pack", "bottle", "roll", "set", "bag", "box", "case", "pair"];

interface PropertyInventorySheetProps {
  property: { id: number; name: string; address: string } | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PropertyInventorySheet({ property, open, onOpenChange }: PropertyInventorySheetProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: allAmenities, isLoading: amenitiesLoading } = useListAmenities({ query: { enabled: open } });
  const { data: thresholds, isLoading: thresholdsLoading } = useListThresholds(
    { propertyId: property?.id },
    { query: { enabled: open && !!property } }
  );

  const upsertThreshold = useUpsertThreshold();
  const deleteThreshold = useDeleteThreshold();
  const createAmenity = useCreateAmenity();

  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [editingThreshold, setEditingThreshold] = useState<{ id: number; value: string } | null>(null);
  const [showAddNew, setShowAddNew] = useState(false);
  const [showCreateAmenity, setShowCreateAmenity] = useState(false);

  // Add amenity to list form
  const [selectedAmenityId, setSelectedAmenityId] = useState<string>("");
  const [newThreshold, setNewThreshold] = useState("2");

  // Create new global amenity form
  const [newAmenity, setNewAmenity] = useState({ name: "", unit: "each", category: "Other" });

  const assignedIds = useMemo(() => new Set((thresholds ?? []).map(t => t.amenityId)), [thresholds]);

  const availableAmenities = useMemo(
    () => (allAmenities ?? []).filter(a => !assignedIds.has(a.id)),
    [allAmenities, assignedIds]
  );

  const groupedThresholds = useMemo(() => {
    if (!thresholds || !allAmenities) return {};
    const amenityMap = Object.fromEntries(allAmenities.map(a => [a.id, a]));
    const groups: Record<string, typeof thresholds> = {};
    for (const t of thresholds) {
      const cat = amenityMap[t.amenityId]?.category ?? "Other";
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(t);
    }
    return groups;
  }, [thresholds, allAmenities]);

  const amenityMap = useMemo(
    () => Object.fromEntries((allAmenities ?? []).map(a => [a.id, a])),
    [allAmenities]
  );

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getListThresholdsQueryKey({ propertyId: property?.id }) });
    queryClient.invalidateQueries({ queryKey: getGetAdminInventoryOverviewQueryKey() });
  };

  const handleAddAmenity = () => {
    if (!selectedAmenityId || !property) return;
    const threshold = parseInt(newThreshold);
    if (isNaN(threshold) || threshold < 0) {
      toast({ title: "Enter a valid minimum quantity", variant: "destructive" });
      return;
    }
    upsertThreshold.mutate({
      data: { propertyId: property.id, amenityId: parseInt(selectedAmenityId), minQuantity: threshold },
    }, {
      onSuccess: () => {
        invalidate();
        setSelectedAmenityId("");
        setNewThreshold("2");
        setShowAddNew(false);
        toast({ title: "Amenity added to inventory list" });
      },
      onError: () => toast({ title: "Failed to add amenity", variant: "destructive" }),
    });
  };

  const handleUpdateThreshold = (thresholdId: number) => {
    if (!editingThreshold || editingThreshold.id !== thresholdId) return;
    const val = parseInt(editingThreshold.value);
    if (isNaN(val) || val < 0) {
      toast({ title: "Enter a valid minimum quantity", variant: "destructive" });
      return;
    }
    const t = (thresholds ?? []).find(t => t.id === thresholdId);
    if (!t || !property) return;
    upsertThreshold.mutate({
      data: { propertyId: property.id, amenityId: t.amenityId, minQuantity: val },
    }, {
      onSuccess: () => {
        invalidate();
        setEditingThreshold(null);
        toast({ title: "Threshold updated" });
      },
      onError: () => toast({ title: "Failed to update threshold", variant: "destructive" }),
    });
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

  const handleCreateAmenity = () => {
    if (!newAmenity.name.trim()) {
      toast({ title: "Amenity name required", variant: "destructive" });
      return;
    }
    createAmenity.mutate({ data: newAmenity }, {
      onSuccess: (created) => {
        setNewAmenity({ name: "", unit: "each", category: "Other" });
        setShowCreateAmenity(false);
        setShowAddNew(true);
        setSelectedAmenityId(String(created.id));
        setNewThreshold("2");
        toast({ title: `"${created.name}" created — select it below to add to this property` });
        queryClient.invalidateQueries({ queryKey: getListAmenitiesQueryKey() });
      },
      onError: () => toast({ title: "Failed to create amenity", variant: "destructive" }),
    });
  };

  const isLoading = amenitiesLoading || thresholdsLoading;
  const total = thresholds?.length ?? 0;

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="w-full sm:max-w-xl overflow-y-auto flex flex-col">
          <SheetHeader className="flex-shrink-0">
            <SheetTitle className="flex items-center gap-2">
              <ClipboardList className="h-5 w-5 text-primary" />
              {property?.name} — Inventory List
            </SheetTitle>
            <SheetDescription>
              {property?.address} · {total} item{total !== 1 ? "s" : ""} tracked
            </SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto space-y-5 py-4">
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map(i => <Skeleton key={i} className="h-14 w-full" />)}
              </div>
            ) : total === 0 ? (
              <div className="py-10 text-center">
                <Boxes className="h-10 w-10 text-muted-foreground mx-auto mb-3 opacity-30" />
                <p className="text-sm font-medium">No items tracked yet</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Add amenities below to start tracking inventory for this property.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {Object.entries(groupedThresholds).map(([category, items]) => (
                  <div key={category}>
                    <div className="flex items-center gap-2 mb-2">
                      <Tag className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {category}
                      </span>
                      <span className="text-xs text-muted-foreground">({items.length})</span>
                    </div>
                    <div className="space-y-1.5">
                      {items.map(t => {
                        const amenity = amenityMap[t.amenityId];
                        const isEditing = editingThreshold?.id === t.id;

                        return (
                          <div
                            key={t.id}
                            className="flex items-center gap-3 rounded-lg border bg-card px-3 py-2.5 group"
                          >
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium truncate">{t.amenityName}</p>
                              <p className="text-xs text-muted-foreground">{amenity?.unit ?? ""}</p>
                            </div>

                            <div className="flex items-center gap-2 flex-shrink-0">
                              <span className="text-xs text-muted-foreground hidden sm:inline">Min qty:</span>
                              {isEditing ? (
                                <div className="flex items-center gap-1">
                                  <Input
                                    type="number"
                                    min="0"
                                    value={editingThreshold.value}
                                    onChange={e => setEditingThreshold({ id: t.id, value: e.target.value })}
                                    className="h-7 w-16 text-center text-sm"
                                    autoFocus
                                    onKeyDown={e => {
                                      if (e.key === "Enter") handleUpdateThreshold(t.id);
                                      if (e.key === "Escape") setEditingThreshold(null);
                                    }}
                                  />
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-7 w-7 text-emerald-600 hover:text-emerald-700"
                                    onClick={() => handleUpdateThreshold(t.id)}
                                    disabled={upsertThreshold.isPending}
                                  >
                                    {upsertThreshold.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                                  </Button>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-7 w-7 text-muted-foreground"
                                    onClick={() => setEditingThreshold(null)}
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              ) : (
                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={() => setEditingThreshold({ id: t.id, value: String(t.minQuantity) })}
                                    className="flex items-center gap-1 text-sm font-semibold rounded px-2 py-0.5 hover:bg-muted transition-colors"
                                    title="Click to edit minimum quantity"
                                  >
                                    {t.minQuantity}
                                    <Pencil className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                                  </button>
                                </div>
                              )}
                            </div>

                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-muted-foreground hover:text-destructive flex-shrink-0"
                              onClick={() => setDeleteTarget({ id: t.id, name: t.amenityName })}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Add amenity section */}
            <div className="border rounded-lg overflow-hidden">
              <button
                onClick={() => { setShowAddNew(v => !v); setShowCreateAmenity(false); }}
                className="w-full flex items-center justify-between px-4 py-3 bg-muted/50 hover:bg-muted transition-colors text-sm font-medium"
              >
                <span className="flex items-center gap-2">
                  <Plus className="h-4 w-4 text-primary" />
                  Add from Global Amenity List
                </span>
                {showAddNew ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              {showAddNew && (
                <div className="p-4 space-y-4 border-t">
                  {availableAmenities.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-2">
                      All global amenities are already on this property's list.
                    </p>
                  ) : (
                    <>
                      <div className="space-y-2">
                        <Label>Select Amenity</Label>
                        <Select value={selectedAmenityId} onValueChange={setSelectedAmenityId}>
                          <SelectTrigger>
                            <SelectValue placeholder="Choose an amenity..." />
                          </SelectTrigger>
                          <SelectContent>
                            {availableAmenities.map(a => (
                              <SelectItem key={a.id} value={String(a.id)}>
                                <span className="flex items-center gap-2">
                                  <span>{a.name}</span>
                                  <Badge variant="secondary" className="text-[10px] py-0">{a.category}</Badge>
                                </span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="new-threshold">Minimum Quantity Alert</Label>
                        <div className="flex items-center gap-2">
                          <Input
                            id="new-threshold"
                            type="number"
                            min="0"
                            value={newThreshold}
                            onChange={e => setNewThreshold(e.target.value)}
                            className="w-24"
                          />
                          <span className="text-sm text-muted-foreground">
                            {selectedAmenityId && amenityMap[parseInt(selectedAmenityId)]?.unit
                              ? `${amenityMap[parseInt(selectedAmenityId)].unit}s`
                              : "units"} before alert
                          </span>
                        </div>
                      </div>

                      <Button
                        onClick={handleAddAmenity}
                        disabled={!selectedAmenityId || upsertThreshold.isPending}
                        className="w-full gap-2"
                      >
                        {upsertThreshold.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                        Add to Inventory List
                      </Button>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Create new global amenity section */}
            <div className="border rounded-lg overflow-hidden">
              <button
                onClick={() => { setShowCreateAmenity(v => !v); setShowAddNew(false); }}
                className="w-full flex items-center justify-between px-4 py-3 bg-muted/50 hover:bg-muted transition-colors text-sm font-medium"
              >
                <span className="flex items-center gap-2">
                  <Package className="h-4 w-4 text-violet-600" />
                  Create New Amenity Type
                </span>
                {showCreateAmenity ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>

              {showCreateAmenity && (
                <div className="p-4 space-y-4 border-t">
                  <p className="text-xs text-muted-foreground">
                    Creates a new amenity in the global catalog — you can then add it to any property's inventory list.
                  </p>
                  <div className="space-y-2">
                    <Label htmlFor="new-amenity-name">Amenity Name</Label>
                    <Input
                      id="new-amenity-name"
                      placeholder="e.g. Hand Soap"
                      value={newAmenity.name}
                      onChange={e => setNewAmenity(a => ({ ...a, name: e.target.value }))}
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Unit</Label>
                      <Select value={newAmenity.unit} onValueChange={v => setNewAmenity(a => ({ ...a, unit: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {AMENITY_UNITS.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Category</Label>
                      <Select value={newAmenity.category} onValueChange={v => setNewAmenity(a => ({ ...a, category: v }))}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {AMENITY_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <Button
                    onClick={handleCreateAmenity}
                    disabled={!newAmenity.name.trim() || createAmenity.isPending}
                    variant="outline"
                    className="w-full gap-2"
                  >
                    {createAmenity.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                    Create Amenity
                  </Button>
                </div>
              )}
            </div>

            {/* Info note */}
            {total > 0 && (
              <div className="flex items-start gap-2 rounded-lg bg-blue-50 border border-blue-100 px-3 py-2.5 text-xs text-blue-700">
                <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />
                <span>
                  Minimum quantity sets the alert threshold. When stock drops below this number, the property is flagged as "Low" or "Critical" in the Inventory overview.
                </span>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      <AlertDialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove from Inventory List?</AlertDialogTitle>
            <AlertDialogDescription>
              This will stop tracking <strong>{deleteTarget?.name}</strong> for <strong>{property?.name}</strong>. Historical log data is preserved, but this item will no longer appear in inventory checks.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemove}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteThreshold.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Remove Item
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

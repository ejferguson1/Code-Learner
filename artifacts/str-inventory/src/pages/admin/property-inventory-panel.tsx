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
  AlertTriangle, Boxes,
} from "lucide-react";

const AMENITY_CATEGORIES = ["Toiletries", "Bedding", "Kitchen", "Cleaning Supplies", "Bathroom", "Laundry", "Other"];
const AMENITY_UNITS = ["each", "pack", "bottle", "roll", "set", "bag", "box", "case", "pair"];

interface PropertyInventoryPanelProps {
  property: { id: number; name: string; address: string };
}

export function PropertyInventoryPanel({ property }: PropertyInventoryPanelProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: allAmenities, isLoading: amenitiesLoading } = useListAmenities();
  const { data: thresholds, isLoading: thresholdsLoading } = useListThresholds(
    { propertyId: property.id },
    { query: { enabled: !!property } }
  );

  const upsertThreshold = useUpsertThreshold();
  const deleteThreshold = useDeleteThreshold();
  const createAmenity = useCreateAmenity();

  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);
  const [editingThreshold, setEditingThreshold] = useState<{ id: number; value: string } | null>(null);
  const [showAddNew, setShowAddNew] = useState(false);
  const [showCreateAmenity, setShowCreateAmenity] = useState(false);

  const [selectedAmenityId, setSelectedAmenityId] = useState<string>("");
  const [newThreshold, setNewThreshold] = useState("2");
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
    queryClient.invalidateQueries({ queryKey: getListThresholdsQueryKey({ propertyId: property.id }) });
    queryClient.invalidateQueries({ queryKey: getGetAdminInventoryOverviewQueryKey() });
  };

  const handleAddAmenity = () => {
    if (!selectedAmenityId) return;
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
    if (!t) return;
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
      <div className="bg-muted/30 border-t px-6 py-5 space-y-4">
        {/* Header row */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-foreground">Inventory List — {property.name}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{property.address} · {total} item{total !== 1 ? "s" : ""} tracked</p>
          </div>
        </div>

        {/* Item list */}
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        ) : total === 0 ? (
          <div className="py-6 text-center rounded-lg border border-dashed bg-background">
            <Boxes className="h-8 w-8 text-muted-foreground mx-auto mb-2 opacity-30" />
            <p className="text-sm font-medium">No items tracked yet</p>
            <p className="text-xs text-muted-foreground mt-0.5">Add amenities below to start tracking inventory for this property.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {Object.entries(groupedThresholds).map(([category, items]) => (
              <div key={category}>
                <div className="flex items-center gap-2 mb-1.5">
                  <Tag className="h-3 w-3 text-muted-foreground" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {category}
                  </span>
                  <span className="text-[11px] text-muted-foreground">({items.length})</span>
                </div>
                <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map(t => {
                    const amenity = amenityMap[t.amenityId];
                    const isEditing = editingThreshold?.id === t.id;
                    return (
                      <div
                        key={t.id}
                        className="flex items-center gap-2 rounded-md border bg-background px-3 py-2 group"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate leading-tight">{t.amenityName}</p>
                          <p className="text-[11px] text-muted-foreground">{amenity?.unit ?? ""}</p>
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <span className="text-[11px] text-muted-foreground">min:</span>
                          {isEditing ? (
                            <div className="flex items-center gap-0.5">
                              <Input
                                type="number"
                                min="0"
                                value={editingThreshold.value}
                                onChange={e => setEditingThreshold({ id: t.id, value: e.target.value })}
                                className="h-6 w-14 text-center text-xs px-1"
                                autoFocus
                                onKeyDown={e => {
                                  if (e.key === "Enter") handleUpdateThreshold(t.id);
                                  if (e.key === "Escape") setEditingThreshold(null);
                                }}
                              />
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-6 w-6 text-emerald-600 hover:text-emerald-700"
                                onClick={() => handleUpdateThreshold(t.id)}
                                disabled={upsertThreshold.isPending}
                              >
                                {upsertThreshold.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-6 w-6 text-muted-foreground"
                                onClick={() => setEditingThreshold(null)}
                              >
                                <X className="h-3 w-3" />
                              </Button>
                            </div>
                          ) : (
                            <button
                              onClick={() => setEditingThreshold({ id: t.id, value: String(t.minQuantity) })}
                              className="flex items-center gap-0.5 text-sm font-semibold rounded px-1.5 py-0.5 hover:bg-muted transition-colors"
                              title="Click to edit"
                            >
                              {t.minQuantity}
                              <Pencil className="h-2.5 w-2.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                            </button>
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-muted-foreground hover:text-destructive flex-shrink-0"
                          onClick={() => setDeleteTarget({ id: t.id, name: t.amenityName })}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Action row — add from list + create new */}
        <div className="flex flex-wrap gap-2 pt-1">
          <div className="flex-1 min-w-0 border rounded-lg overflow-hidden bg-background">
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
                  <p className="text-xs text-muted-foreground py-1">All global amenities are already on this property's list.</p>
                ) : (
                  <>
                    <div className="flex gap-2 items-end">
                      <div className="flex-1 space-y-1">
                        <Label className="text-xs">Amenity</Label>
                        <Select value={selectedAmenityId} onValueChange={setSelectedAmenityId}>
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue placeholder="Choose…" />
                          </SelectTrigger>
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
                        <Input
                          type="number"
                          min="0"
                          value={newThreshold}
                          onChange={e => setNewThreshold(e.target.value)}
                          className="h-8 w-16 text-xs text-center"
                        />
                      </div>
                      <Button
                        size="sm"
                        onClick={handleAddAmenity}
                        disabled={!selectedAmenityId || upsertThreshold.isPending}
                        className="h-8 gap-1"
                      >
                        {upsertThreshold.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                        Add
                      </Button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0 border rounded-lg overflow-hidden bg-background">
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
                  <Input
                    placeholder="e.g. Hand Soap"
                    value={newAmenity.name}
                    onChange={e => setNewAmenity(a => ({ ...a, name: e.target.value }))}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Unit</Label>
                    <Select value={newAmenity.unit} onValueChange={v => setNewAmenity(a => ({ ...a, unit: v }))}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {AMENITY_UNITS.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Category</Label>
                    <Select value={newAmenity.category} onValueChange={v => setNewAmenity(a => ({ ...a, category: v }))}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {AMENITY_CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Button
                  size="sm"
                  onClick={handleCreateAmenity}
                  disabled={!newAmenity.name.trim() || createAmenity.isPending}
                  variant="outline"
                  className="w-full h-8 gap-1 text-xs"
                >
                  {createAmenity.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                  Create Amenity
                </Button>
              </div>
            )}
          </div>
        </div>

        {total > 0 && (
          <div className="flex items-start gap-2 rounded-lg bg-blue-50 border border-blue-100 px-3 py-2 text-xs text-blue-700">
            <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0 mt-0.5" />
            <span>Min quantity sets the alert threshold — when stock drops below this, the property is flagged in the Inventory overview.</span>
          </div>
        )}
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

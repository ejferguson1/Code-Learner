import { useMemo, useState } from "react";
import {
  useListProperties,
  useCreateProperty,
  useDeleteProperty,
  useListInventoryLogs,
  useListAmenities,
  useListThresholds,
  useUpsertThreshold,
  useDeleteThreshold,
  getListPropertiesQueryKey,
  getGetDashboardSummaryQueryKey,
  getListThresholdsQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Plus, Trash2, Loader2, Building2,
  MapPin, User, CalendarDays, ClipboardList, Settings2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";

// ─── Customize Sheet ────────────────────────────────────────────────────────

function CustomizeSheet({
  property,
  open,
  onClose,
}: {
  property: { id: number; name: string } | null;
  open: boolean;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: amenities, isLoading: amenitiesLoading } = useListAmenities({
    query: { enabled: open },
  });

  const { data: thresholds, isLoading: thresholdsLoading } = useListThresholds(
    { propertyId: property?.id ?? 0 },
    { query: { enabled: open && !!property } }
  );

  const upsertThreshold = useUpsertThreshold();
  const deleteThreshold = useDeleteThreshold();

  // Local state for threshold values being edited (amenityId → string value)
  const [pendingValues, setPendingValues] = useState<Record<number, string>>({});

  // Map amenityId → threshold
  const thresholdMap = useMemo(
    () => new Map((thresholds ?? []).map((t) => [t.amenityId, t])),
    [thresholds]
  );

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getListThresholdsQueryKey({ propertyId: property?.id }) });
  };

  const handleToggle = (amenityId: number, enabled: boolean) => {
    if (!property) return;
    if (enabled) {
      // Add to tracking with minQuantity=0
      upsertThreshold.mutate(
        { data: { propertyId: property.id, amenityId, minQuantity: 0 } },
        {
          onSuccess: () => {
            invalidate();
            setPendingValues((p) => ({ ...p, [amenityId]: "0" }));
          },
          onError: () => toast({ title: "Failed to add item", variant: "destructive" }),
        }
      );
    } else {
      const t = thresholdMap.get(amenityId);
      if (!t) return;
      deleteThreshold.mutate(
        { id: t.id },
        {
          onSuccess: () => {
            invalidate();
            setPendingValues((p) => { const n = { ...p }; delete n[amenityId]; return n; });
          },
          onError: () => toast({ title: "Failed to remove item", variant: "destructive" }),
        }
      );
    }
  };

  const handleThresholdSave = (amenityId: number) => {
    if (!property) return;
    const raw = pendingValues[amenityId];
    const val = parseInt(raw ?? "", 10);
    if (isNaN(val) || val < 0) {
      toast({ title: "Enter a valid minimum (0 or more)", variant: "destructive" });
      return;
    }
    upsertThreshold.mutate(
      { data: { propertyId: property.id, amenityId, minQuantity: val } },
      {
        onSuccess: () => { invalidate(); toast({ title: "Threshold updated" }); },
        onError: () => toast({ title: "Failed to update threshold", variant: "destructive" }),
      }
    );
  };

  const getDisplayValue = (amenityId: number) => {
    if (amenityId in pendingValues) return pendingValues[amenityId];
    const t = thresholdMap.get(amenityId);
    return t ? String(t.minQuantity) : "0";
  };

  const loading = amenitiesLoading || thresholdsLoading;

  // Group amenities: tracked first, then untracked
  const tracked = (amenities ?? []).filter((a) => thresholdMap.has(a.id));
  const untracked = (amenities ?? []).filter((a) => !thresholdMap.has(a.id));

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader className="mb-4">
          <SheetTitle className="flex items-center gap-2">
            <Settings2 className="h-4 w-4" />
            Customize — {property?.name}
          </SheetTitle>
          <SheetDescription>
            Choose which items to track and set minimum stock thresholds for this property.
          </SheetDescription>
        </SheetHeader>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-14 w-full" />)}
          </div>
        ) : !amenities?.length ? (
          <div className="py-10 text-center text-muted-foreground text-sm">
            No amenities in the global catalog yet. Ask your admin to add items.
          </div>
        ) : (
          <div className="space-y-5">
            {/* Tracked items */}
            {tracked.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide px-0.5">
                  Tracked ({tracked.length})
                </p>
                <div className="divide-y border rounded-lg">
                  {tracked.map((amenity) => (
                    <div key={amenity.id} className="flex items-center gap-3 px-3 py-2.5">
                      <Switch
                        checked={true}
                        onCheckedChange={(v) => handleToggle(amenity.id, v)}
                        disabled={upsertThreshold.isPending || deleteThreshold.isPending}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium leading-tight">{amenity.name}</p>
                        <p className="text-xs text-muted-foreground">{amenity.unit} · {amenity.category}</p>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <span className="text-xs text-muted-foreground whitespace-nowrap">Min:</span>
                        <Input
                          type="number"
                          min="0"
                          className="h-7 w-16 text-center text-sm px-1"
                          value={getDisplayValue(amenity.id)}
                          onChange={(e) =>
                            setPendingValues((p) => ({ ...p, [amenity.id]: e.target.value }))
                          }
                          onBlur={() => handleThresholdSave(amenity.id)}
                          onKeyDown={(e) => e.key === "Enter" && handleThresholdSave(amenity.id)}
                        />
                        <span className="text-xs text-muted-foreground">{amenity.unit}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Untracked items */}
            {untracked.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide px-0.5">
                  Not Tracked ({untracked.length})
                </p>
                <div className="divide-y border rounded-lg">
                  {untracked.map((amenity) => (
                    <div key={amenity.id} className="flex items-center gap-3 px-3 py-2.5 opacity-60">
                      <Switch
                        checked={false}
                        onCheckedChange={(v) => handleToggle(amenity.id, v)}
                        disabled={upsertThreshold.isPending || deleteThreshold.isPending}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium leading-tight">{amenity.name}</p>
                        <p className="text-xs text-muted-foreground">{amenity.unit} · {amenity.category}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tracked.length === 0 && untracked.length > 0 && (
              <p className="text-xs text-muted-foreground text-center pt-1">
                Toggle items on to start tracking them for this property.
              </p>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function PropertiesAndInventory() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: properties, isLoading: propsLoading } = useListProperties();
  const { data: allLogs, isLoading: logsLoading } = useListInventoryLogs({});

  const createProperty = useCreateProperty();
  const deleteProperty = useDeleteProperty();

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    address: "",
    managerName: "",
    managerEmail: "",
  });

  // Customize sheet state
  const [customizingProperty, setCustomizingProperty] = useState<{ id: number; name: string } | null>(null);

  // Latest log per property (keyed by propertyId)
  const latestLogByProperty = useMemo(() => {
    const map = new Map<number, NonNullable<typeof allLogs>[number]>();
    for (const log of allLogs ?? []) {
      const existing = map.get(log.propertyId);
      if (!existing || new Date(log.submittedAt) > new Date(existing.submittedAt)) {
        map.set(log.propertyId, log);
      }
    }
    return map;
  }, [allLogs]);

  const handleAddProperty = () => {
    if (!formData.name || !formData.address) {
      toast({ title: "Missing fields", description: "Name and address are required.", variant: "destructive" });
      return;
    }
    createProperty.mutate({ data: formData }, {
      onSuccess: () => {
        toast({ title: "Property added" });
        setIsAddOpen(false);
        setFormData({ name: "", address: "", managerName: "", managerEmail: "" });
        queryClient.invalidateQueries({ queryKey: getListPropertiesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
      },
      onError: (err) => {
        toast({ title: "Failed to add property", description: String(err), variant: "destructive" });
      },
    });
  };

  const handleDelete = (id: number, name: string) => {
    if (confirm(`Remove "${name}"? This cannot be undone.`)) {
      deleteProperty.mutate({ id }, {
        onSuccess: () => {
          toast({ title: "Property removed" });
          queryClient.invalidateQueries({ queryKey: getListPropertiesQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        },
      });
    }
  };

  const isLoading = propsLoading || logsLoading;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Properties & Inventory</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Current stock levels for each rental unit.</p>
        </div>
        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              Add Property
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Property</DialogTitle>
              <DialogDescription>Enter the details for the new rental unit.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="name">Property Name <span className="text-red-500">*</span></Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={e => setFormData(p => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Downtown Loft"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="address">Address <span className="text-red-500">*</span></Label>
                <Input
                  id="address"
                  value={formData.address}
                  onChange={e => setFormData(p => ({ ...p, address: e.target.value }))}
                  placeholder="123 Main St, Miami FL 33101"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="managerName">Manager Name</Label>
                  <Input
                    id="managerName"
                    value={formData.managerName}
                    onChange={e => setFormData(p => ({ ...p, managerName: e.target.value }))}
                    placeholder="Jane Smith"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="managerEmail">Manager Email</Label>
                  <Input
                    id="managerEmail"
                    type="email"
                    value={formData.managerEmail}
                    onChange={e => setFormData(p => ({ ...p, managerEmail: e.target.value }))}
                    placeholder="jane@example.com"
                  />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsAddOpen(false)}>Cancel</Button>
              <Button onClick={handleAddProperty} disabled={createProperty.isPending}>
                {createProperty.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Property
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Property list */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-52 w-full" />)}
        </div>
      ) : !properties?.length ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground">
            <Building2 className="h-10 w-10 mb-3 opacity-30" />
            <p className="text-sm font-medium">No properties yet</p>
            <p className="text-xs mt-1">Click "Add Property" to get started.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {properties.map(property => {
            const latestLog = latestLogByProperty.get(property.id);
            const lowCount = latestLog?.items.filter(i => i.belowThreshold).length ?? 0;

            return (
              <Card key={property.id} className="overflow-hidden">
                {/* Property info row */}
                <div className="flex items-start justify-between gap-4 p-4 pb-3">
                  <div className="min-w-0 space-y-1.5">
                    <p className="font-semibold text-base leading-tight">{property.name}</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3 w-3 flex-shrink-0" />
                        {property.address}
                      </span>
                      {property.managerName && (
                        <span className="flex items-center gap-1">
                          <User className="h-3 w-3 flex-shrink-0" />
                          {property.managerName}
                          {property.managerEmail && (
                            <span className="text-muted-foreground/70">· {property.managerEmail}</span>
                          )}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <CalendarDays className="h-3 w-3 flex-shrink-0" />
                        Added {format(new Date(property.createdAt), "MMM d, yyyy")}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5 text-xs h-8"
                      onClick={() => setCustomizingProperty({ id: property.id, name: property.name })}
                    >
                      <Settings2 className="h-3.5 w-3.5" />
                      Customize
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive h-8 w-8"
                      onClick={() => handleDelete(property.id, property.name)}
                      disabled={deleteProperty.isPending}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                {/* Divider */}
                <div className="border-t mx-4" />

                {/* Inventory section */}
                <div className="p-4 pt-3">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                      <ClipboardList className="h-3.5 w-3.5" />
                      Current Inventory
                      {latestLog && (
                        <span className="font-normal">
                          · Last checked {format(new Date(latestLog.submittedAt), "MMM d, h:mm a")} by {latestLog.cleanerName}
                        </span>
                      )}
                    </p>
                    {latestLog && (
                      lowCount > 0 ? (
                        <Badge variant="destructive" className="text-[10px] h-5">{lowCount} Low Stock</Badge>
                      ) : (
                        <Badge className="bg-emerald-600 hover:bg-emerald-700 text-[10px] h-5">All Good</Badge>
                      )
                    )}
                  </div>

                  {!latestLog ? (
                    <div className="py-4 text-center text-muted-foreground">
                      <p className="text-xs">No inventory check submitted yet for this property.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
                      {latestLog.items.map(item => (
                        <div
                          key={item.amenityId}
                          className={`p-2.5 rounded-md border text-sm ${
                            item.belowThreshold
                              ? "bg-destructive/5 border-destructive/20"
                              : "bg-muted/30 border-border"
                          }`}
                        >
                          <p className="text-xs font-medium leading-tight mb-1">{item.amenityName}</p>
                          <div className="flex items-end justify-between">
                            <span className={`text-lg font-bold leading-none ${item.belowThreshold ? "text-destructive" : ""}`}>
                              {item.quantity}
                            </span>
                            <span className="text-[10px] text-muted-foreground">{item.unit}</span>
                          </div>
                          {item.belowThreshold && item.threshold != null && (
                            <p className="text-[10px] text-destructive mt-1">Min: {item.threshold}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Customize sheet — rendered once, driven by state */}
      <CustomizeSheet
        property={customizingProperty}
        open={!!customizingProperty}
        onClose={() => setCustomizingProperty(null)}
      />
    </div>
  );
}

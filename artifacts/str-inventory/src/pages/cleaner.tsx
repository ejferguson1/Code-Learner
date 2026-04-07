import { useState, useEffect, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListProperties,
  useListAmenities,
  useSubmitInventory,
  useCreateProperty,
  useUpdateProperty,
  useDeleteProperty,
  useCreateAmenity,
  useUpdateAmenity,
  useDeleteAmenity,
  useListThresholds,
  useGetPropertyCurrentStock,
  getListInventoryLogsQueryKey,
  getGetPropertyCurrentStockQueryKey,
  getListPropertiesQueryKey,
  getListAmenitiesQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import {
  ClipboardCheck, Minus, Plus, Loader2, CheckCircle2, Pencil, Trash2, Building2, Package,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

function PropertyManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: properties, isLoading } = useListProperties();

  const createProperty = useCreateProperty();
  const updateProperty = useUpdateProperty();
  const deleteProperty = useDeleteProperty();

  const [showDialog, setShowDialog] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [form, setForm] = useState({ name: "", address: "", managerName: "", managerEmail: "" });

  const openCreate = () => {
    setEditing(null);
    setForm({ name: "", address: "", managerName: "", managerEmail: "" });
    setShowDialog(true);
  };

  const openEdit = (p: { id: number; name: string; address: string; managerName: string; managerEmail: string }) => {
    setEditing(p.id);
    setForm({ name: p.name, address: p.address, managerName: p.managerName, managerEmail: p.managerEmail });
    setShowDialog(true);
  };

  const handleSave = () => {
    if (!form.name || !form.address || !form.managerName || !form.managerEmail) {
      toast({ title: "All fields are required", variant: "destructive" });
      return;
    }
    const onSuccess = () => {
      toast({ title: editing ? "Property updated" : "Property added" });
      setShowDialog(false);
      queryClient.invalidateQueries({ queryKey: getListPropertiesQueryKey() });
    };
    const onError = () => toast({ title: "Failed to save", variant: "destructive" });

    if (editing) {
      updateProperty.mutate({ id: editing, data: form }, { onSuccess, onError });
    } else {
      createProperty.mutate({ data: form }, { onSuccess, onError });
    }
  };

  const handleDelete = (id: number) => {
    if (!confirm("Delete this property? This cannot be undone.")) return;
    deleteProperty.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Property deleted" });
        queryClient.invalidateQueries({ queryKey: getListPropertiesQueryKey() });
      },
      onError: () => toast({ title: "Failed to delete", variant: "destructive" }),
    });
  };

  if (isLoading) return <Skeleton className="h-48 w-full" />;

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Properties</CardTitle>
            <CardDescription>Add and manage rental properties.</CardDescription>
          </div>
          <Button onClick={openCreate} size="sm">
            <Plus className="h-4 w-4 mr-2" /> Add Property
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {properties?.length === 0 ? (
            <div className="p-6 text-center text-muted-foreground">No properties yet.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Address</TableHead>
                  <TableHead>Manager</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {properties?.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">{p.address}</TableCell>
                    <TableCell className="text-sm">{p.managerName}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(p)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => handleDelete(p.id)}>
                          <Trash2 className="h-4 w-4" />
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

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Property" : "Add Property"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Property Name</Label>
              <Input value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Beachside Bungalow" />
            </div>
            <div className="space-y-2">
              <Label>Address</Label>
              <Input value={form.address} onChange={(e) => setForm(f => ({ ...f, address: e.target.value }))} placeholder="123 Ocean Dr" />
            </div>
            <div className="space-y-2">
              <Label>Manager Name</Label>
              <Input value={form.managerName} onChange={(e) => setForm(f => ({ ...f, managerName: e.target.value }))} placeholder="Jane Doe" />
            </div>
            <div className="space-y-2">
              <Label>Manager Email</Label>
              <Input type="email" value={form.managerEmail} onChange={(e) => setForm(f => ({ ...f, managerEmail: e.target.value }))} placeholder="jane@example.com" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={createProperty.isPending || updateProperty.isPending}>
              {(createProperty.isPending || updateProperty.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function AmenityManager() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: amenities, isLoading } = useListAmenities();

  const createAmenity = useCreateAmenity();
  const updateAmenity = useUpdateAmenity();
  const deleteAmenity = useDeleteAmenity();

  const [showDialog, setShowDialog] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [form, setForm] = useState({ name: "", unit: "", category: "" });

  const openCreate = () => {
    setEditing(null);
    setForm({ name: "", unit: "", category: "" });
    setShowDialog(true);
  };

  const openEdit = (a: { id: number; name: string; unit: string; category: string }) => {
    setEditing(a.id);
    setForm({ name: a.name, unit: a.unit, category: a.category });
    setShowDialog(true);
  };

  const handleSave = () => {
    if (!form.name || !form.unit || !form.category) {
      toast({ title: "All fields are required", variant: "destructive" });
      return;
    }
    const onSuccess = () => {
      toast({ title: editing ? "Amenity updated" : "Amenity added" });
      setShowDialog(false);
      queryClient.invalidateQueries({ queryKey: getListAmenitiesQueryKey() });
    };
    const onError = () => toast({ title: "Failed to save", variant: "destructive" });

    if (editing) {
      updateAmenity.mutate({ id: editing, data: form }, { onSuccess, onError });
    } else {
      createAmenity.mutate({ data: form }, { onSuccess, onError });
    }
  };

  const handleDelete = (id: number) => {
    if (!confirm("Delete this amenity? This cannot be undone.")) return;
    deleteAmenity.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Amenity deleted" });
        queryClient.invalidateQueries({ queryKey: getListAmenitiesQueryKey() });
      },
      onError: () => toast({ title: "Failed to delete", variant: "destructive" }),
    });
  };

  if (isLoading) return <Skeleton className="h-48 w-full" />;

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Amenities</CardTitle>
            <CardDescription>Manage the amenity types tracked across all properties.</CardDescription>
          </div>
          <Button onClick={openCreate} size="sm">
            <Plus className="h-4 w-4 mr-2" /> Add Amenity
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {amenities?.length === 0 ? (
            <div className="p-6 text-center text-muted-foreground">No amenities yet.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Unit</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {amenities?.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{a.name}</TableCell>
                    <TableCell className="text-muted-foreground">{a.category}</TableCell>
                    <TableCell className="text-sm">{a.unit}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(a)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => handleDelete(a.id)}>
                          <Trash2 className="h-4 w-4" />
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

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Amenity" : "Add Amenity"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Shampoo" />
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Input value={form.category} onChange={(e) => setForm(f => ({ ...f, category: e.target.value }))} placeholder="e.g. Bathroom" />
            </div>
            <div className="space-y-2">
              <Label>Unit</Label>
              <Input value={form.unit} onChange={(e) => setForm(f => ({ ...f, unit: e.target.value }))} placeholder="e.g. bottles" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={createAmenity.isPending || updateAmenity.isPending}>
              {(createAmenity.isPending || updateAmenity.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function InventoryCheck() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>("");
  const [cleanerName, setCleanerName] = useState(() => localStorage.getItem("cleaner_name") ?? "");
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);

  const { data: properties, isLoading: propertiesLoading } = useListProperties();

  const propId = selectedPropertyId ? Number(selectedPropertyId) : 0;

  const { data: thresholds, isLoading: thresholdsLoading } = useListThresholds(
    { propertyId: propId },
    { query: { enabled: !!selectedPropertyId } }
  );

  const { data: currentStock, isLoading: stockLoading } = useGetPropertyCurrentStock(propId, {
    query: { enabled: !!selectedPropertyId },
  });

  const submitInventory = useSubmitInventory();

  const groupedItems = useMemo(() => {
    if (!thresholds || !currentStock) return [];
    const stockMap = Object.fromEntries(currentStock.items.map(i => [i.amenityId, i]));
    return thresholds.map(t => ({
      ...t,
      unit: stockMap[t.amenityId]?.unit ?? "",
      category: stockMap[t.amenityId]?.category ?? "Other",
      currentQuantity: stockMap[t.amenityId]?.currentQuantity ?? null,
    }));
  }, [thresholds, currentStock]);

  const grouped = useMemo(() => {
    const groups: Record<string, typeof groupedItems> = {};
    for (const item of groupedItems) {
      const cat = item.category;
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(item);
    }
    return groups;
  }, [groupedItems]);

  useEffect(() => {
    if (selectedPropertyId && currentStock?.items) {
      setQuantities(prev => {
        const next = { ...prev };
        for (const item of currentStock.items) {
          if (next[item.amenityId] === undefined && item.currentQuantity !== null) {
            next[item.amenityId] = item.currentQuantity;
          }
        }
        return next;
      });
    }
  }, [currentStock, selectedPropertyId]);

  const handlePropertyChange = (val: string) => {
    setSelectedPropertyId(val);
    setIsSubmitted(false);
    setQuantities({});
  };

  const handleIncrement = (amenityId: number) => {
    setQuantities(prev => ({ ...prev, [amenityId]: (prev[amenityId] ?? 0) + 1 }));
  };

  const handleDecrement = (amenityId: number) => {
    setQuantities(prev => ({ ...prev, [amenityId]: Math.max(0, (prev[amenityId] ?? 0) - 1) }));
  };

  const handleQuantityChange = (amenityId: number, value: string) => {
    const parsed = parseInt(value, 10);
    setQuantities(prev => ({ ...prev, [amenityId]: isNaN(parsed) || parsed < 0 ? 0 : parsed }));
  };

  const handleSubmit = () => {
    if (!selectedPropertyId) {
      toast({ title: "Select a property", variant: "destructive" });
      return;
    }
    if (!cleanerName.trim()) {
      toast({ title: "Name required", description: "Please enter your name.", variant: "destructive" });
      return;
    }
    if (groupedItems.length === 0) {
      toast({ title: "No tracked items", description: "This property has no amenities set up yet.", variant: "destructive" });
      return;
    }
    const items = groupedItems.map(t => ({
      amenityId: t.amenityId,
      quantity: quantities[t.amenityId] ?? 0,
    }));
    submitInventory.mutate(
      { data: { propertyId: propId, cleanerName: cleanerName.trim(), items } },
      {
        onSuccess: () => {
          setIsSubmitted(true);
          toast({ title: "Inventory submitted" });
          queryClient.invalidateQueries({ queryKey: getListInventoryLogsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetPropertyCurrentStockQueryKey(propId) });
        },
        onError: () => {
          toast({ title: "Failed to submit", variant: "destructive" });
        },
      }
    );
  };

  if (propertiesLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (isSubmitted) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center max-w-md mx-auto">
        <div className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center mb-6">
          <CheckCircle2 className="h-10 w-10 text-primary" />
        </div>
        <h2 className="text-2xl font-bold mb-2">All set!</h2>
        <p className="text-muted-foreground mb-8">
          Inventory check submitted. The property manager has been notified of any low-stock items.
        </p>
        <Button
          onClick={() => {
            setIsSubmitted(false);
            setSelectedPropertyId("");
            setQuantities({});
          }}
          className="w-full"
        >
          Start Another Check
        </Button>
      </div>
    );
  }

  const isLoading = thresholdsLoading || stockLoading;

  return (
    <div className="space-y-6 pb-20">
      <Card>
        <CardContent className="pt-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="property">Property</Label>
            <Select value={selectedPropertyId} onValueChange={handlePropertyChange}>
              <SelectTrigger id="property" className="h-12 text-lg">
                <SelectValue placeholder="Select a property..." />
              </SelectTrigger>
              <SelectContent>
                {properties?.map(p => (
                  <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="cleanerName">Your Name</Label>
            <Input
              id="cleanerName"
              placeholder="e.g. Maria G."
              value={cleanerName}
              onChange={(e) => setCleanerName(e.target.value)}
              className="h-12 text-lg"
            />
          </div>
        </CardContent>
      </Card>

      {selectedPropertyId && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Stock Levels</CardTitle>
            <CardDescription>
              {currentStock?.lastChecked
                ? `Last updated by ${currentStock.cleanerName ?? "unknown"} — adjust quantities to reflect what's at the property now.`
                : "No previous stock logged — enter the current quantities at the property."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {isLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : groupedItems.length === 0 ? (
              <div className="py-8 text-center text-muted-foreground text-sm">
                No amenities are tracked for this property yet. Ask your admin to set up the inventory list.
              </div>
            ) : (
              Object.entries(grouped).map(([category, items]) => (
                <div key={category}>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">{category}</p>
                  <div className="space-y-4 divide-y">
                    {items.map((item, i) => {
                      const qty = quantities[item.amenityId] ?? item.currentQuantity ?? 0;
                      const isLow = qty < item.minQuantity;
                      return (
                        <div key={item.amenityId} className={`flex items-center justify-between ${i === 0 ? "" : "pt-4"}`}>
                          <div>
                            <p className="font-medium text-base">{item.amenityName}</p>
                            <p className="text-sm text-muted-foreground">
                              {item.unit}
                              {isLow && qty !== undefined && (
                                <span className="ml-2 text-amber-600 font-medium">· below min ({item.minQuantity})</span>
                              )}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              className="h-11 w-11 rounded-full border flex items-center justify-center hover:bg-muted transition-colors"
                              onClick={() => handleDecrement(item.amenityId)}
                            >
                              <Minus className="h-5 w-5" />
                            </button>
                            <Input
                              type="number"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              value={qty}
                              onChange={(e) => handleQuantityChange(item.amenityId, e.target.value)}
                              className={`w-16 h-11 text-center text-lg font-bold ${isLow ? "border-amber-400 text-amber-700" : ""}`}
                            />
                            <button
                              className="h-11 w-11 rounded-full border flex items-center justify-center hover:bg-muted transition-colors"
                              onClick={() => handleIncrement(item.amenityId)}
                            >
                              <Plus className="h-5 w-5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {selectedPropertyId && (
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-background border-t shadow-lg md:relative md:p-0 md:bg-transparent md:border-t-0 md:shadow-none z-10">
          <Button className="w-full h-14 text-lg" onClick={handleSubmit} disabled={submitInventory.isPending || isLoading}>
            {submitInventory.isPending && <Loader2 className="mr-2 h-5 w-5 animate-spin" />}
            <ClipboardCheck className="mr-2 h-5 w-5" />
            Submit Inventory
          </Button>
        </div>
      )}
    </div>
  );
}

export default function CleanerDashboard() {
  return (
    <div className="max-w-2xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Cleaner Dashboard</h1>
        <p className="text-muted-foreground">Log inventory or manage properties and amenities.</p>
      </div>

      <Tabs defaultValue="check">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="check" className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4" />
            <span className="hidden sm:inline">Inventory Check</span>
            <span className="sm:hidden">Check</span>
          </TabsTrigger>
          <TabsTrigger value="properties" className="flex items-center gap-2">
            <Building2 className="h-4 w-4" />
            <span className="hidden sm:inline">Properties</span>
            <span className="sm:hidden">Properties</span>
          </TabsTrigger>
          <TabsTrigger value="amenities" className="flex items-center gap-2">
            <Package className="h-4 w-4" />
            <span className="hidden sm:inline">Amenities</span>
            <span className="sm:hidden">Amenities</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="check" className="mt-4">
          <InventoryCheck />
        </TabsContent>

        <TabsContent value="properties" className="mt-4">
          <PropertyManager />
        </TabsContent>

        <TabsContent value="amenities" className="mt-4">
          <AmenityManager />
        </TabsContent>
      </Tabs>
    </div>
  );
}

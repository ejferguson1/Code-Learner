import { useState } from "react";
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
  getListInventoryLogsQueryKey,
  useGetLatestInventory,
  getGetLatestInventoryQueryKey,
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
  const [cleanerName, setCleanerName] = useState("");
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);

  const { data: properties, isLoading: propertiesLoading } = useListProperties();
  const { data: amenities, isLoading: amenitiesLoading } = useListAmenities();

  const { data: latestInventory, isLoading: inventoryLoading } = useGetLatestInventory(
    Number(selectedPropertyId),
    {
      query: {
        enabled: !!selectedPropertyId,
        queryKey: getGetLatestInventoryQueryKey(Number(selectedPropertyId)),
      },
    }
  );

  const submitInventory = useSubmitInventory();

  const handlePropertyChange = (val: string) => {
    setSelectedPropertyId(val);
    setIsSubmitted(false);
    setQuantities({});
  };

  const handleIncrement = (amenityId: number) => {
    setQuantities(prev => ({ ...prev, [amenityId]: (prev[amenityId] || 0) + 1 }));
  };

  const handleDecrement = (amenityId: number) => {
    setQuantities(prev => ({ ...prev, [amenityId]: Math.max(0, (prev[amenityId] || 0) - 1) }));
  };

  const handleQuantityChange = (amenityId: number, value: string) => {
    const parsed = parseInt(value, 10);
    if (!isNaN(parsed) && parsed >= 0) {
      setQuantities(prev => ({ ...prev, [amenityId]: parsed }));
    } else if (value === "") {
      setQuantities(prev => ({ ...prev, [amenityId]: 0 }));
    }
  };

  const handleSubmit = () => {
    if (!selectedPropertyId) {
      toast({ title: "Select a property", description: "Please select a property first.", variant: "destructive" });
      return;
    }
    if (!cleanerName) {
      toast({ title: "Name required", description: "Please enter your name.", variant: "destructive" });
      return;
    }
    const items = Object.entries(quantities).map(([amenityId, quantity]) => ({
      amenityId: Number(amenityId),
      quantity,
    }));
    if (items.length === 0) {
      toast({ title: "No items", description: "Please log at least one item.", variant: "destructive" });
      return;
    }
    submitInventory.mutate(
      { data: { propertyId: Number(selectedPropertyId), cleanerName, items } },
      {
        onSuccess: () => {
          setIsSubmitted(true);
          toast({ title: "Inventory submitted successfully" });
          queryClient.invalidateQueries({ queryKey: getListInventoryLogsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetLatestInventoryQueryKey(Number(selectedPropertyId)) });
        },
        onError: (err) => {
          toast({ title: "Failed to submit", description: String(err), variant: "destructive" });
        },
      }
    );
  };

  if (propertiesLoading || amenitiesLoading) {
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
          Inventory check submitted successfully. The property manager has been notified of any low stock items.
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
          <CardHeader>
            <CardTitle>Amenities</CardTitle>
            <CardDescription>Enter the current quantity for each item.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {inventoryLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <div className="space-y-6 divide-y">
                {amenities?.map((amenity, i) => {
                  const currentQty =
                    quantities[amenity.id] ??
                    (latestInventory?.items?.find(item => item.amenityId === amenity.id)?.quantity || 0);

                  if (quantities[amenity.id] === undefined && currentQty > 0) {
                    setTimeout(() => {
                      setQuantities(prev => ({ ...prev, [amenity.id]: currentQty }));
                    }, 0);
                  }

                  return (
                    <div key={amenity.id} className={`flex items-center justify-between ${i === 0 ? "" : "pt-6"}`}>
                      <div>
                        <p className="font-medium text-lg">{amenity.name}</p>
                        <p className="text-sm text-muted-foreground">{amenity.category} &middot; {amenity.unit}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Button variant="outline" size="icon" className="h-12 w-12 rounded-full" onClick={() => handleDecrement(amenity.id)}>
                          <Minus className="h-5 w-5" />
                        </Button>
                        <Input
                          type="number"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={currentQty}
                          onChange={(e) => handleQuantityChange(amenity.id, e.target.value)}
                          className="w-16 h-12 text-center text-lg font-bold"
                        />
                        <Button variant="outline" size="icon" className="h-12 w-12 rounded-full" onClick={() => handleIncrement(amenity.id)}>
                          <Plus className="h-5 w-5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {selectedPropertyId && (
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-background border-t shadow-lg md:relative md:p-0 md:bg-transparent md:border-t-0 md:shadow-none z-10">
          <Button className="w-full h-14 text-lg" onClick={handleSubmit} disabled={submitInventory.isPending}>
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

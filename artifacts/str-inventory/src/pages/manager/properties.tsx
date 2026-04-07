import { useState } from "react";
import {
  useListProperties,
  useCreateProperty,
  useDeleteProperty,
  useListInventoryLogs,
  getListPropertiesQueryKey,
  getGetDashboardSummaryQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Plus, Trash2, ExternalLink, Loader2, Building2, ClipboardList } from "lucide-react";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";

type InternalTab = "properties" | "inventory";

export default function PropertiesAndInventory() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<InternalTab>("properties");

  const { data: properties, isLoading: propsLoading } = useListProperties();
  const createProperty = useCreateProperty();
  const deleteProperty = useDeleteProperty();

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    address: "",
    managerName: "",
    managerEmail: "",
  });

  const [propertyIdFilter, setPropertyIdFilter] = useState<string>("all");
  const queryParams = propertyIdFilter !== "all" ? { propertyId: Number(propertyIdFilter) } : {};
  const { data: logs, isLoading: logsLoading } = useListInventoryLogs(queryParams);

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

  const handleDelete = (id: number) => {
    if (confirm("Are you sure you want to remove this property?")) {
      deleteProperty.mutate({ id }, {
        onSuccess: () => {
          toast({ title: "Property removed" });
          queryClient.invalidateQueries({ queryKey: getListPropertiesQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
        },
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Properties & Inventory</h1>
        <p className="text-muted-foreground text-sm mt-1">Manage your rental units and review stock check history.</p>
      </div>

      {/* Internal tab switcher */}
      <div className="flex gap-1 p-1 bg-muted rounded-lg w-fit">
        <button
          onClick={() => setActiveTab("properties")}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            activeTab === "properties"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Building2 className="h-4 w-4" />
          Properties
        </button>
        <button
          onClick={() => setActiveTab("inventory")}
          className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            activeTab === "inventory"
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <ClipboardList className="h-4 w-4" />
          Inventory Logs
        </button>
      </div>

      {/* ── Properties tab ── */}
      {activeTab === "properties" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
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
                    <Label htmlFor="name">Property Name</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={e => setFormData(p => ({ ...p, name: e.target.value }))}
                      placeholder="e.g. Downtown Loft"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="address">Address</Label>
                    <Input
                      id="address"
                      value={formData.address}
                      onChange={e => setFormData(p => ({ ...p, address: e.target.value }))}
                      placeholder="123 Main St, Apt 4B"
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

          {propsLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => <Skeleton key={i} className="h-14 w-full" />)}
            </div>
          ) : (
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Property</TableHead>
                      <TableHead>Address</TableHead>
                      <TableHead>Manager</TableHead>
                      <TableHead>Added</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {!properties?.length ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-10 text-muted-foreground">
                          No properties yet. Click "Add Property" to get started.
                        </TableCell>
                      </TableRow>
                    ) : (
                      properties.map(property => (
                        <TableRow key={property.id}>
                          <TableCell className="font-medium">{property.name}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{property.address}</TableCell>
                          <TableCell>
                            {property.managerName && <span className="text-sm">{property.managerName}</span>}
                            {property.managerEmail && (
                              <span className="block text-xs text-muted-foreground">{property.managerEmail}</span>
                            )}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {format(new Date(property.createdAt), "MMM d, yyyy")}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Link href={`/manager/properties/${property.id}`}>
                                <Button variant="outline" size="sm">
                                  <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                                  Details
                                </Button>
                              </Link>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-destructive hover:bg-destructive/10 hover:text-destructive h-8 w-8"
                                onClick={() => handleDelete(property.id)}
                                disabled={deleteProperty.isPending}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* ── Inventory Logs tab ── */}
      {activeTab === "inventory" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Select value={propertyIdFilter} onValueChange={setPropertyIdFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="All Properties" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Properties</SelectItem>
                {properties?.map(p => (
                  <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {logsLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => <Skeleton key={i} className="h-40 w-full" />)}
            </div>
          ) : !logs?.length ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-16 text-muted-foreground">
                <ClipboardList className="h-10 w-10 mb-3 opacity-30" />
                <p className="text-sm font-medium">No inventory logs found.</p>
                <p className="text-xs mt-1">Logs appear here after stock checks are submitted.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {logs.map(log => {
                const lowStockItems = log.items.filter(i => i.belowThreshold);
                return (
                  <Card key={log.id}>
                    <CardHeader className="pb-3 border-b">
                      <div className="flex justify-between items-start">
                        <div>
                          <CardTitle className="text-base">{log.propertyName}</CardTitle>
                          <CardDescription className="mt-0.5">
                            Checked by <span className="font-medium text-foreground">{log.cleanerName}</span>{" "}
                            on {format(new Date(log.submittedAt), "PPp")}
                          </CardDescription>
                        </div>
                        {lowStockItems.length > 0 ? (
                          <Badge variant="destructive">{lowStockItems.length} Low Stock</Badge>
                        ) : (
                          <Badge className="bg-emerald-600 hover:bg-emerald-700">All Good</Badge>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="pt-4">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        {log.items.map(item => (
                          <div
                            key={item.amenityId}
                            className={`p-3 rounded-md border ${item.belowThreshold ? "bg-destructive/5 border-destructive/20" : "bg-muted/30"}`}
                          >
                            <p className="text-sm font-medium">{item.amenityName}</p>
                            <div className="flex items-end justify-between mt-1">
                              <span className={`text-lg font-bold ${item.belowThreshold ? "text-destructive" : ""}`}>
                                {item.quantity}
                              </span>
                              <span className="text-xs text-muted-foreground mb-1">{item.unit}</span>
                            </div>
                            {item.belowThreshold && (
                              <p className="text-[10px] text-destructive mt-1">Min: {item.threshold}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

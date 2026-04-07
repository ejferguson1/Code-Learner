import { useState, useMemo, Fragment, useEffect } from "react";
import { useLocation } from "wouter";
import { PropertyInventoryPanel } from "./property-inventory-panel";
import { SendRestockDialog } from "./send-restock-dialog";
import { InvoicesTab } from "./invoices-tab";
import { PaymentsTab } from "./payments-tab";
import { OrdersTab } from "./orders-tab";
import {
  useGetMe,
  useLogout,
  useListInvitations,
  useCreateInvitation,
  useDeleteInvitation,
  useUpdateAdminProfile,
  useGetAdminInventoryOverview,
  useListCleaners,
  useListProperties,
  useCreateProperty,
  useUpdateProperty,
  useDeleteProperty,
  useListMarketplaceItems,
  useCreateMarketplaceItem,
  useUpdateMarketplaceItem,
  useDeleteMarketplaceItem,
  getListInvitationsQueryKey,
  getGetAdminInventoryOverviewQueryKey,
  getListCleanersQueryKey,
  getListPropertiesQueryKey,
  getListMarketplaceItemsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  ClipboardCheck, LogOut, Loader2, Mail, Plus, Trash2, Copy, Shield, User, Lock,
  BarChart3, Users, AlertTriangle, CheckCircle2, Clock, Package, ChevronDown, ChevronUp,
  Home, Key, ArrowLeft, Pencil, Building2, Search, Tag, DollarSign, Boxes, X, UserCheck,
  ClipboardList, Eye, Send, Receipt, CreditCard,
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";

function getInviteLink(token: string) {
  return `${window.location.origin}/invite/${token}`;
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; className: string }> = {
    ok: { label: "OK", className: "bg-emerald-100 text-emerald-800 border-emerald-200" },
    low: { label: "Low", className: "bg-amber-100 text-amber-800 border-amber-200" },
    critical: { label: "Critical", className: "bg-red-100 text-red-800 border-red-200" },
    unchecked: { label: "Unchecked", className: "bg-slate-100 text-slate-600 border-slate-200" },
  };
  const s = map[status] ?? map.unchecked;
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${s.className}`}>
      {s.label}
    </span>
  );
}

function OverviewTab({ enabled, setTab }: { enabled: boolean; setTab: (tab: string) => void }) {
  const { data: overview, isLoading } = useGetAdminInventoryOverview({ query: { enabled } });
  const { data: propertiesList } = useListProperties({ query: { enabled } });
  const [expanded, setExpanded] = useState<number | null>(null);
  const [restockTarget, setRestockTarget] = useState<any | null>(null);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const propEmailMap = useMemo(
    () => Object.fromEntries((propertiesList ?? []).map(p => [p.id, p.managerEmail])),
    [propertiesList]
  );

  const filteredOverview = useMemo(() => {
    if (!statusFilter) return overview ?? [];
    if (statusFilter === "attention") return (overview ?? []).filter(p => p.overallStatus === "critical" || p.overallStatus === "unchecked");
    return (overview ?? []).filter(p => p.overallStatus === statusFilter);
  }, [overview, statusFilter]);

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map(i => <Skeleton key={i} className="h-24 w-full" />)}
      </div>
    );
  }

  const total = overview?.length ?? 0;
  const okCount = overview?.filter(p => p.overallStatus === "ok").length ?? 0;
  const lowCount = overview?.filter(p => p.overallStatus === "low").length ?? 0;
  const criticalCount = overview?.filter(p => p.overallStatus === "critical").length ?? 0;
  const uncheckedCount = overview?.filter(p => p.overallStatus === "unchecked").length ?? 0;

  const toggleFilter = (f: string) => setStatusFilter(prev => (prev === f ? null : f));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card
          className={`cursor-pointer hover:shadow-md transition-all ${statusFilter === null && "ring-0"} hover:border-primary/40`}
          onClick={() => setTab("properties")}
          title="Go to Properties"
        >
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Home className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{total}</p>
                <p className="text-xs text-muted-foreground">Properties</p>
              </div>
            </div>
            <p className="text-[10px] text-primary mt-2 font-medium">→ View all properties</p>
          </CardContent>
        </Card>
        <Card
          className={`cursor-pointer hover:shadow-md transition-all ${statusFilter === "ok" ? "ring-2 ring-emerald-400 border-emerald-300" : "hover:border-emerald-300"}`}
          onClick={() => toggleFilter("ok")}
          title="Filter: Fully Stocked"
        >
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-emerald-100 flex items-center justify-center">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{okCount}</p>
                <p className="text-xs text-muted-foreground">Fully Stocked</p>
              </div>
            </div>
            <p className="text-[10px] text-emerald-600 mt-2 font-medium">{statusFilter === "ok" ? "✓ Filtering below" : "→ Filter inventory"}</p>
          </CardContent>
        </Card>
        <Card
          className={`cursor-pointer hover:shadow-md transition-all ${statusFilter === "low" ? "ring-2 ring-amber-400 border-amber-300" : "hover:border-amber-300"}`}
          onClick={() => toggleFilter("low")}
          title="Filter: Low Stock"
        >
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-amber-100 flex items-center justify-center">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{lowCount}</p>
                <p className="text-xs text-muted-foreground">Low Stock</p>
              </div>
            </div>
            <p className="text-[10px] text-amber-600 mt-2 font-medium">{statusFilter === "low" ? "✓ Filtering below" : "→ Filter inventory"}</p>
          </CardContent>
        </Card>
        <Card
          className={`cursor-pointer hover:shadow-md transition-all ${statusFilter === "attention" ? "ring-2 ring-red-400 border-red-300" : "hover:border-red-300"}`}
          onClick={() => toggleFilter("attention")}
          title="Filter: Need Attention"
        >
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-red-100 flex items-center justify-center">
                <AlertTriangle className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{criticalCount + uncheckedCount}</p>
                <p className="text-xs text-muted-foreground">Need Attention</p>
              </div>
            </div>
            <p className="text-[10px] text-red-600 mt-2 font-medium">{statusFilter === "attention" ? "✓ Filtering below" : "→ Filter inventory"}</p>
          </CardContent>
        </Card>
      </div>

      {statusFilter && (
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Showing:</span>
          <span className="font-medium capitalize">
            {statusFilter === "ok" ? "Fully Stocked" : statusFilter === "low" ? "Low Stock" : "Need Attention"}
          </span>
          <button onClick={() => setStatusFilter(null)} className="text-xs text-primary underline ml-1">Clear filter</button>
        </div>
      )}

      <div className="space-y-3">
        {filteredOverview.length === 0 && (
          <div className="text-center py-10 text-muted-foreground text-sm border rounded-lg">
            No properties match this filter.
          </div>
        )}
        {filteredOverview.map(property => {
          const isExpanded = expanded === property.propertyId;
          const categories = [...new Set(property.stockItems.map(s => s.category))];
          const alertItems = property.stockItems.filter(s => s.status === "critical" || s.status === "low");

          return (
            <Card key={property.propertyId} className={`transition-shadow hover:shadow-md ${property.overallStatus === "critical" ? "border-red-200" : property.overallStatus === "low" ? "border-amber-200" : ""}`}>
              <CardContent className="p-0">
                <button
                  className="w-full text-left p-5"
                  onClick={() => setExpanded(isExpanded ? null : property.propertyId)}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-base">{property.propertyName}</h3>
                        <StatusBadge status={property.overallStatus} />
                      </div>
                      <p className="text-sm text-muted-foreground mt-0.5">{property.propertyAddress}</p>
                      <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground flex-wrap">
                        {property.lastChecked ? (
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            Checked {formatDistanceToNow(new Date(property.lastChecked), { addSuffix: true })}
                            {property.checkedBy && ` by ${property.checkedBy}`}
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-amber-600">
                            <Clock className="h-3 w-3" />
                            Never checked
                          </span>
                        )}
                        {alertItems.length > 0 && (
                          <span className="flex items-center gap-1 text-red-600 font-medium">
                            <AlertTriangle className="h-3 w-3" />
                            {alertItems.length} item{alertItems.length !== 1 ? "s" : ""} need attention
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0 pt-0.5">
                      {alertItems.length > 0 && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 gap-1.5 text-xs border-amber-300 text-amber-700 hover:bg-amber-50"
                          onClick={e => {
                            e.stopPropagation();
                            setRestockTarget({
                              propertyId: property.propertyId,
                              propertyName: property.propertyName,
                              propertyAddress: property.propertyAddress,
                              managerEmail: propEmailMap[property.propertyId] ?? undefined,
                              stockItems: property.stockItems,
                            });
                          }}
                        >
                          <Send className="h-3.5 w-3.5" />
                          Notify Manager
                        </Button>
                      )}
                      <div className="text-muted-foreground">
                        {isExpanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                      </div>
                    </div>
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t px-5 pb-5 pt-4 space-y-4">
                    {categories.map(cat => {
                      const catItems = property.stockItems.filter(s => s.category === cat);
                      return (
                        <div key={cat}>
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">{cat}</p>
                          <div className="space-y-2">
                            {catItems.map(item => {
                              const qty = item.quantity ?? 0;
                              const pct = item.threshold > 0 ? Math.min(100, (qty / (item.threshold * 2)) * 100) : 0;
                              return (
                                <div key={item.amenityId} className="flex items-center gap-3">
                                  <div className="w-32 text-sm truncate" title={item.amenityName}>{item.amenityName}</div>
                                  <div className="flex-1 flex items-center gap-2">
                                    <Progress
                                      value={item.status === "unchecked" ? 0 : pct}
                                      className={`h-2 flex-1 ${item.status === "critical" ? "[&>div]:bg-red-500" : item.status === "low" ? "[&>div]:bg-amber-500" : "[&>div]:bg-emerald-500"}`}
                                    />
                                    {item.status === "unchecked" ? (
                                      <span className="text-xs text-muted-foreground w-20 text-right">—</span>
                                    ) : (
                                      <span className="text-xs text-muted-foreground w-20 text-right">
                                        {qty} / {item.threshold} {item.unit}
                                      </span>
                                    )}
                                  </div>
                                  <StatusBadge status={item.status} />
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <SendRestockDialog
        property={restockTarget}
        open={!!restockTarget}
        onOpenChange={open => { if (!open) setRestockTarget(null); }}
      />
    </div>
  );
}

const EMPTY_PROPERTY_FORM = { name: "", address: "", managerName: "", managerEmail: "" };

function PropertiesTab({ enabled, managerInvitations }: { enabled: boolean; managerInvitations: any[] }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: properties, isLoading } = useListProperties({ query: { enabled } });
  const createProperty = useCreateProperty();
  const updateProperty = useUpdateProperty();
  const deleteProperty = useDeleteProperty();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [form, setForm] = useState(EMPTY_PROPERTY_FORM);
  const [managerSource, setManagerSource] = useState<"manual" | "existing">("manual");
  const [selectedManagerEmail, setSelectedManagerEmail] = useState("");
  const [expandedPropertyId, setExpandedPropertyId] = useState<number | null>(null);

  const managerOptions = useMemo(
    () => (managerInvitations ?? []).filter(i => (i.role ?? "manager") === "manager"),
    [managerInvitations]
  );

  const openAdd = () => {
    setEditTarget(null);
    setForm(EMPTY_PROPERTY_FORM);
    setManagerSource("manual");
    setSelectedManagerEmail("");
    setSheetOpen(true);
  };

  const openEdit = (p: any) => {
    setEditTarget(p);
    setForm({
      name: p.name,
      address: p.address,
      managerName: p.managerName ?? "",
      managerEmail: p.managerEmail ?? "",
    });
    setManagerSource("manual");
    setSelectedManagerEmail(p.managerEmail ?? "");
    setSheetOpen(true);
  };

  const handleSelectManager = (email: string) => {
    setSelectedManagerEmail(email);
    const inv = managerOptions.find((i: any) => i.email === email);
    if (inv) setForm(f => ({ ...f, managerEmail: inv.email, managerName: "" }));
  };

  const getManagerPayload = () => {
    if (managerSource === "existing" && selectedManagerEmail) {
      const inv = managerOptions.find((i: any) => i.email === selectedManagerEmail);
      return { managerEmail: inv?.email ?? null, managerName: null };
    }
    return {
      managerName: form.managerName.trim() || null,
      managerEmail: form.managerEmail.trim() || null,
    };
  };

  const handleSave = () => {
    if (!form.name.trim() || !form.address.trim()) {
      toast({ title: "Name and address are required", variant: "destructive" });
      return;
    }
    const payload = { name: form.name.trim(), address: form.address.trim(), ...getManagerPayload() };

    if (editTarget) {
      updateProperty.mutate({ id: editTarget.id, data: payload as any }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListPropertiesQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetAdminInventoryOverviewQueryKey() });
          setSheetOpen(false);
          toast({ title: "Property updated" });
        },
        onError: () => toast({ title: "Failed to update property", variant: "destructive" }),
      });
    } else {
      createProperty.mutate({ data: payload as any }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListPropertiesQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetAdminInventoryOverviewQueryKey() });
          setSheetOpen(false);
          toast({ title: "Property added" });
        },
        onError: () => toast({ title: "Failed to add property", variant: "destructive" }),
      });
    }
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    deleteProperty.mutate({ id: deleteTarget.id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListPropertiesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetAdminInventoryOverviewQueryKey() });
        setDeleteTarget(null);
        toast({ title: "Property removed" });
      },
      onError: () => toast({ title: "Failed to remove property", variant: "destructive" }),
    });
  };

  const total = properties?.length ?? 0;
  const assigned = properties?.filter(p => p.managerEmail).length ?? 0;
  const unassigned = total - assigned;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardContent className="pt-4 pb-4 px-3 sm:px-5">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-1.5 sm:gap-3">
              <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                <Building2 className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
              </div>
              <div className="text-center sm:text-left min-w-0">
                <p className="text-xl sm:text-2xl font-bold">{total}</p>
                <p className="text-[10px] sm:text-xs text-muted-foreground leading-tight">Total</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4 px-3 sm:px-5">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-1.5 sm:gap-3">
              <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-lg bg-emerald-100 flex items-center justify-center flex-shrink-0">
                <UserCheck className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-600" />
              </div>
              <div className="text-center sm:text-left min-w-0">
                <p className="text-xl sm:text-2xl font-bold">{assigned}</p>
                <p className="text-[10px] sm:text-xs text-muted-foreground leading-tight">Assigned</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4 px-3 sm:px-5">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-1.5 sm:gap-3">
              <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-lg bg-amber-100 flex items-center justify-center flex-shrink-0">
                <Home className="h-4 w-4 sm:h-5 sm:w-5 text-amber-600" />
              </div>
              <div className="text-center sm:text-left min-w-0">
                <p className="text-xl sm:text-2xl font-bold">{unassigned}</p>
                <p className="text-[10px] sm:text-xs text-muted-foreground leading-tight">Unassigned</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Building2 className="h-4 w-4" />
                All Properties
              </CardTitle>
              <CardDescription className="mt-0.5">
                Add, edit, or remove properties. Assign managers at any time.
              </CardDescription>
            </div>
            <Button onClick={openAdd} className="gap-2">
              <Plus className="h-4 w-4" />
              Add Property
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map(i => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : !properties || properties.length === 0 ? (
            <div className="p-10 text-center">
              <Building2 className="h-10 w-10 text-muted-foreground mx-auto mb-3 opacity-30" />
              <p className="text-sm font-medium">No properties yet</p>
              <p className="text-xs text-muted-foreground mt-1">Click "Add Property" to get started.</p>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto">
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
                    {properties.map(p => (
                      <Fragment key={p.id}>
                      <TableRow className={expandedPropertyId === p.id ? "bg-muted/20" : undefined}>
                        <TableCell className="font-medium max-w-[160px]">
                          <span className="block truncate" title={p.name}>{p.name}</span>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm max-w-[180px]">
                          <span className="block truncate" title={p.address}>{p.address}</span>
                        </TableCell>
                        <TableCell className="max-w-[160px]">
                          {p.managerEmail ? (
                            <div className="min-w-0">
                              <p className="text-sm font-medium truncate" title={p.managerName || p.managerEmail}>{p.managerName || p.managerEmail}</p>
                              {p.managerName && <p className="text-xs text-muted-foreground truncate" title={p.managerEmail}>{p.managerEmail}</p>}
                            </div>
                          ) : (
                            <Badge variant="outline" className="text-muted-foreground gap-1">
                              <X className="h-3 w-3" />Unassigned
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
                          {format(new Date(p.createdAt), "MMM d, yyyy")}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant={expandedPropertyId === p.id ? "secondary" : "ghost"}
                              size="sm"
                              onClick={() => setExpandedPropertyId(expandedPropertyId === p.id ? null : p.id)}
                              className="gap-1.5 text-xs text-primary hover:text-primary"
                            >
                              <ClipboardList className="h-3.5 w-3.5" />
                              Inventory
                              {expandedPropertyId === p.id ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => openEdit(p)} className="gap-1.5 text-xs">
                              <Pencil className="h-3.5 w-3.5" />Edit
                            </Button>
                            <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => setDeleteTarget(p)}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                      {expandedPropertyId === p.id && (
                        <TableRow className="hover:bg-transparent">
                          <TableCell colSpan={5} className="p-0">
                            <PropertyInventoryPanel property={p} />
                          </TableCell>
                        </TableRow>
                      )}
                      </Fragment>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile card list */}
              <div className="md:hidden divide-y">
                {properties.map(p => (
                  <div key={p.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-sm">{p.name}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{p.address}</p>
                        {p.managerEmail ? (
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {p.managerName ? `${p.managerName} · ` : ""}{p.managerEmail}
                          </p>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                            <X className="h-3 w-3" />Unassigned
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground whitespace-nowrap flex-shrink-0">
                        {format(new Date(p.createdAt), "MMM d, yy")}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Button
                        variant={expandedPropertyId === p.id ? "secondary" : "outline"}
                        size="sm"
                        onClick={() => setExpandedPropertyId(expandedPropertyId === p.id ? null : p.id)}
                        className="gap-1 text-xs h-7 text-primary"
                      >
                        <ClipboardList className="h-3 w-3" />
                        Inventory
                        {expandedPropertyId === p.id ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => openEdit(p)} className="gap-1 text-xs h-7">
                        <Pencil className="h-3 w-3" />Edit
                      </Button>
                      <Button variant="outline" size="sm" className="text-destructive border-destructive/30 h-7 px-2" onClick={() => setDeleteTarget(p)}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                    {expandedPropertyId === p.id && (
                      <div className="pt-2">
                        <PropertyInventoryPanel property={p} />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={sheetOpen} onOpenChange={setSheetOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editTarget ? "Edit Property" : "Add Property"}</DialogTitle>
            <DialogDescription>
              {editTarget ? "Update property details or reassign the manager." : "Create a new property. A manager can be assigned now or later."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5 py-2">
            <div className="space-y-2">
              <Label htmlFor="prop-name">Property Name <span className="text-red-500">*</span></Label>
              <Input
                id="prop-name"
                placeholder="e.g. Oceanview Suite 4A"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="prop-address">Address <span className="text-red-500">*</span></Label>
              <Input
                id="prop-address"
                placeholder="123 Beach Road, Miami, FL"
                value={form.address}
                onChange={e => setForm(f => ({ ...f, address: e.target.value }))}
              />
            </div>

            <div className="border-t pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold">Property Manager</Label>
                <span className="text-xs text-muted-foreground">Optional</span>
              </div>
              <div className="flex rounded-lg border p-1 gap-1 text-sm w-fit">
                {(["manual", "existing"] as const).map(src => (
                  <button
                    key={src}
                    onClick={() => { setManagerSource(src); setSelectedManagerEmail(""); setForm(f => ({ ...f, managerName: "", managerEmail: "" })); }}
                    className={`px-3 py-1 rounded-md font-medium capitalize transition-colors ${managerSource === src ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    {src === "manual" ? "Enter Manually" : "Select Existing"}
                  </button>
                ))}
              </div>

              {managerSource === "existing" ? (
                <div className="space-y-2">
                  <Label>Select from Invited Managers</Label>
                  {managerOptions.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No manager invitations sent yet. Go to Invitations to add one.</p>
                  ) : (
                    <Select value={selectedManagerEmail} onValueChange={handleSelectManager}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose a manager..." />
                      </SelectTrigger>
                      <SelectContent>
                        {managerOptions.map((inv: any) => (
                          <SelectItem key={inv.id} value={inv.email}>
                            {inv.email}
                            {inv.used && <span className="ml-2 text-xs text-emerald-600">(active)</span>}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="mgr-name">Manager Name</Label>
                    <Input
                      id="mgr-name"
                      placeholder="Jane Smith"
                      value={form.managerName}
                      onChange={e => setForm(f => ({ ...f, managerName: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="mgr-email">Manager Email</Label>
                    <Input
                      id="mgr-email"
                      type="email"
                      placeholder="jane@example.com"
                      value={form.managerEmail}
                      onChange={e => setForm(f => ({ ...f, managerEmail: e.target.value }))}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSheetOpen(false)}>Cancel</Button>
            <Button
              onClick={handleSave}
              disabled={createProperty.isPending || updateProperty.isPending}
              className="gap-2"
            >
              {(createProperty.isPending || updateProperty.isPending) && <Loader2 className="h-4 w-4 animate-spin" />}
              {editTarget ? "Save Changes" : "Add Property"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Property?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove <strong>{deleteTarget?.name}</strong> and all associated inventory data. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteProperty.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Remove Property
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </div>
  );
}

const CATEGORIES = ["Toiletries", "Bedding", "Kitchen", "Cleaning Supplies", "Bathroom", "Laundry", "Other"];
const UNITS = ["each", "pack", "bottle", "roll", "set", "bag", "box", "case", "pair"];
const EMPTY_PRODUCT_FORM = { name: "", description: "", price: "", unit: "each", category: "Other", inStock: true, stockQuantity: "" };

function ProductsTab({ enabled }: { enabled: boolean }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: products, isLoading } = useListMarketplaceItems({ query: { enabled } });
  const createProduct = useCreateMarketplaceItem();
  const updateProduct = useUpdateMarketplaceItem();
  const deleteProduct = useDeleteMarketplaceItem();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [form, setForm] = useState(EMPTY_PRODUCT_FORM);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");

  const categories = useMemo(() => {
    if (!products) return [];
    return ["All", ...Array.from(new Set(products.map(p => p.category))).sort()];
  }, [products]);

  const filtered = useMemo(() => {
    if (!products) return [];
    return products.filter(p => {
      const matchSearch = !search || p.name.toLowerCase().includes(search.toLowerCase()) || p.description?.toLowerCase().includes(search.toLowerCase());
      const matchCat = categoryFilter === "All" || p.category === categoryFilter;
      return matchSearch && matchCat;
    });
  }, [products, search, categoryFilter]);

  const openAdd = () => {
    setEditTarget(null);
    setForm(EMPTY_PRODUCT_FORM);
    setSheetOpen(true);
  };

  const openEdit = (p: any) => {
    setEditTarget(p);
    setForm({
      name: p.name,
      description: p.description ?? "",
      price: String(p.price),
      unit: p.unit,
      category: p.category,
      inStock: p.inStock,
      stockQuantity: p.stockQuantity != null ? String(p.stockQuantity) : "",
    });
    setSheetOpen(true);
  };

  const handleSave = () => {
    if (!form.name.trim()) {
      toast({ title: "Product name is required", variant: "destructive" });
      return;
    }
    const price = parseFloat(form.price);
    if (isNaN(price) || price < 0) {
      toast({ title: "Enter a valid price", variant: "destructive" });
      return;
    }
    const stockQty = form.stockQuantity.trim() !== "" ? parseInt(form.stockQuantity, 10) : null;
    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      price,
      unit: form.unit,
      category: form.category,
      inStock: form.inStock,
      stockQuantity: stockQty,
    };

    if (editTarget) {
      updateProduct.mutate({ id: editTarget.id, data: payload }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListMarketplaceItemsQueryKey() });
          setSheetOpen(false);
          toast({ title: "Product updated" });
        },
        onError: () => toast({ title: "Failed to update product", variant: "destructive" }),
      });
    } else {
      createProduct.mutate({ data: payload }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListMarketplaceItemsQueryKey() });
          setSheetOpen(false);
          toast({ title: "Product added to catalog" });
        },
        onError: () => toast({ title: "Failed to add product", variant: "destructive" }),
      });
    }
  };

  const handleToggleStock = (p: any) => {
    updateProduct.mutate({ id: p.id, data: { name: p.name, description: p.description, price: p.price, unit: p.unit, category: p.category, inStock: !p.inStock } }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListMarketplaceItemsQueryKey() });
        toast({ title: `Marked as ${!p.inStock ? "in stock" : "out of stock"}` });
      },
    });
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    deleteProduct.mutate({ id: deleteTarget.id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListMarketplaceItemsQueryKey() });
        setDeleteTarget(null);
        toast({ title: "Product removed from catalog" });
      },
      onError: () => toast({ title: "Failed to remove product", variant: "destructive" }),
    });
  };

  const totalProducts = products?.length ?? 0;
  const inStockCount = products?.filter(p => p.inStock).length ?? 0;
  const outOfStockCount = totalProducts - inStockCount;
  const uniqueCategories = new Set(products?.map(p => p.category) ?? []).size;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Boxes className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{totalProducts}</p>
                <p className="text-xs text-muted-foreground">Total Products</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-emerald-100 flex items-center justify-center">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{inStockCount}</p>
                <p className="text-xs text-muted-foreground">In Stock</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-red-100 flex items-center justify-center">
                <X className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{outOfStockCount}</p>
                <p className="text-xs text-muted-foreground">Out of Stock</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-violet-100 flex items-center justify-center">
                <Tag className="h-5 w-5 text-violet-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{uniqueCategories}</p>
                <p className="text-xs text-muted-foreground">Categories</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Package className="h-4 w-4" />
                Product Catalog
              </CardTitle>
              <CardDescription className="mt-0.5">
                Manage all amenities and supplies your business carries.
              </CardDescription>
            </div>
            <Button onClick={openAdd} className="gap-2">
              <Plus className="h-4 w-4" />
              Add Product
            </Button>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search products..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <div className="flex gap-1.5 flex-wrap">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${categoryFilter === cat ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground hover:text-foreground hover:border-foreground/30"}`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-14 w-full" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center">
              <Package className="h-10 w-10 text-muted-foreground mx-auto mb-3 opacity-30" />
              <p className="text-sm font-medium">{search || categoryFilter !== "All" ? "No products match your search" : "No products yet"}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {search || categoryFilter !== "All" ? "Try a different search or filter." : "Click \"Add Product\" to build your catalog."}
              </p>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Unit</TableHead>
                      <TableHead>Warehouse Stock</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map(p => (
                      <TableRow key={p.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{p.name}</p>
                            {p.description && <p className="text-xs text-muted-foreground truncate max-w-[200px]">{p.description}</p>}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="gap-1">
                            <Tag className="h-3 w-3" />{p.category}
                          </Badge>
                        </TableCell>
                        <TableCell><span className="font-semibold">${Number(p.price).toFixed(2)}</span></TableCell>
                        <TableCell className="text-muted-foreground text-sm">{p.unit}</TableCell>
                        <TableCell>
                          {p.stockQuantity != null ? (
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2 text-xs">
                                <span className="font-semibold">{p.availableQuantity ?? 0}</span>
                                <span className="text-muted-foreground">available</span>
                              </div>
                              {(p.pendingQuantity ?? 0) > 0 && (
                                <div className="text-[10px] text-amber-600">
                                  {p.pendingQuantity} pending delivery
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground italic">Unlimited</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <button
                            onClick={() => handleToggleStock(p)}
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors ${p.inStock ? "bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-200" : "bg-red-100 text-red-800 border-red-200 hover:bg-red-200"}`}
                          >
                            {p.inStock ? <CheckCircle2 className="h-3 w-3" /> : <X className="h-3 w-3" />}
                            {p.inStock ? "In Stock" : "Out of Stock"}
                          </button>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="sm" onClick={() => openEdit(p)} className="gap-1.5 text-xs">
                              <Pencil className="h-3.5 w-3.5" />Edit
                            </Button>
                            <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => setDeleteTarget(p)}>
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
                {filtered.map(p => (
                  <div key={p.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-sm">{p.name}</p>
                        {p.description && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{p.description}</p>}
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <Badge variant="secondary" className="gap-1 text-xs">
                            <Tag className="h-2.5 w-2.5" />{p.category}
                          </Badge>
                          <span className="text-xs text-muted-foreground">{p.unit}</span>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="font-bold text-sm">${Number(p.price).toFixed(2)}</p>
                        <button
                          onClick={() => handleToggleStock(p)}
                          className={`mt-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold transition-colors ${p.inStock ? "bg-emerald-100 text-emerald-800 border-emerald-200" : "bg-red-100 text-red-800 border-red-200"}`}
                        >
                          {p.inStock ? <CheckCircle2 className="h-2.5 w-2.5" /> : <X className="h-2.5 w-2.5" />}
                          {p.inStock ? "In Stock" : "Out of Stock"}
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button variant="outline" size="sm" onClick={() => openEdit(p)} className="gap-1 text-xs h-7">
                        <Pencil className="h-3 w-3" />Edit
                      </Button>
                      <Button variant="outline" size="sm" className="text-destructive border-destructive/30 h-7 px-2" onClick={() => setDeleteTarget(p)}>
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

      <Dialog open={sheetOpen} onOpenChange={setSheetOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editTarget ? "Edit Product" : "Add Product"}</DialogTitle>
            <DialogDescription>
              {editTarget ? "Update product details, pricing, or availability." : "Add a new product or amenity to your catalog."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5 py-2">
            <div className="space-y-2">
              <Label htmlFor="prod-name">Product Name <span className="text-red-500">*</span></Label>
              <Input
                id="prod-name"
                placeholder="e.g. Shampoo — Hotel Size"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="prod-desc">Description</Label>
              <Textarea
                id="prod-desc"
                placeholder="Brand, scent, size, or other details..."
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                rows={3}
                className="resize-none"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="prod-price">Price ($) <span className="text-red-500">*</span></Label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="prod-price"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={form.price}
                    onChange={e => setForm(f => ({ ...f, price: e.target.value }))}
                    className="pl-8"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Unit</Label>
                <Select value={form.unit} onValueChange={v => setForm(f => ({ ...f, unit: v }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {UNITS.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="prod-stock">
                Warehouse Stock
                <span className="ml-1.5 text-xs font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="prod-stock"
                type="number"
                min="0"
                step="1"
                placeholder="Leave blank for unlimited"
                value={form.stockQuantity}
                onChange={e => setForm(f => ({ ...f, stockQuantity: e.target.value }))}
              />
              <p className="text-xs text-muted-foreground">
                Set a warehouse quantity to track available inventory. Orders will be blocked when stock runs out.
                Leave blank to allow unlimited ordering.
              </p>
            </div>

            <div className="flex items-center justify-between rounded-lg border p-4">
              <div>
                <p className="font-medium text-sm">In Stock</p>
                <p className="text-xs text-muted-foreground">Override availability status (only used when stock is not tracked)</p>
              </div>
              <Switch
                checked={form.inStock}
                onCheckedChange={v => setForm(f => ({ ...f, inStock: v }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSheetOpen(false)}>Cancel</Button>
            <Button
              onClick={handleSave}
              disabled={createProduct.isPending || updateProduct.isPending}
              className="gap-2"
            >
              {(createProduct.isPending || updateProduct.isPending) && <Loader2 className="h-4 w-4 animate-spin" />}
              {editTarget ? "Save Changes" : "Add to Catalog"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Product?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove <strong>{deleteTarget?.name}</strong> from the catalog. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteProduct.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Remove Product
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function InvitationsTab({
  invitations,
  invLoading,
  enabled,
}: {
  invitations: any[];
  invLoading: boolean;
  enabled: boolean;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createInvitation = useCreateInvitation();
  const deleteInvitation = useDeleteInvitation();

  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState<"manager" | "cleaner">("manager");
  const [filter, setFilter] = useState<"all" | "manager" | "cleaner">("all");

  const handleCreate = () => {
    if (!newEmail.trim()) {
      toast({ title: "Email required", variant: "destructive" });
      return;
    }
    createInvitation.mutate({ data: { email: newEmail.trim(), role: newRole } }, {
      onSuccess: (inv) => {
        setNewEmail("");
        queryClient.invalidateQueries({ queryKey: getListInvitationsQueryKey() });
        navigator.clipboard.writeText(getInviteLink(inv.token)).catch(() => {});
        toast({
          title: `${newRole === "manager" ? "Manager" : "Cleaner"} invite created!`,
          description: "Link copied to clipboard.",
        });
      },
      onError: () => toast({ title: "Failed to create invitation", variant: "destructive" }),
    });
  };

  const handleDelete = (id: number) => {
    deleteInvitation.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListInvitationsQueryKey() });
        toast({ title: "Invitation revoked" });
      },
    });
  };

  const filtered = (invitations ?? []).filter(inv =>
    filter === "all" ? true : (inv.role ?? "manager") === filter
  );

  const managerCount = (invitations ?? []).filter(i => (i.role ?? "manager") === "manager").length;
  const cleanerCount = (invitations ?? []).filter(i => i.role === "cleaner").length;

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Send an Invitation</CardTitle>
          <CardDescription>
            Managers get invite-only portal access. Cleaners can create a registered account to log inventory.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto]">
            <Input
              type="email"
              placeholder="email@example.com"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            />
            <Select value={newRole} onValueChange={(v: any) => setNewRole(v)}>
              <SelectTrigger className="w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="manager">
                  <span className="flex items-center gap-2"><Home className="h-4 w-4" />Manager</span>
                </SelectItem>
                <SelectItem value="cleaner">
                  <span className="flex items-center gap-2"><Key className="h-4 w-4" />Cleaner</span>
                </SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={handleCreate} disabled={createInvitation.isPending} className="gap-2">
              {createInvitation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              Send Invite
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <CardTitle className="text-base">All Invitations</CardTitle>
              <CardDescription className="mt-0.5">
                {managerCount} manager{managerCount !== 1 ? "s" : ""} · {cleanerCount} cleaner{cleanerCount !== 1 ? "s" : ""}
              </CardDescription>
            </div>
            <div className="flex rounded-lg border p-1 gap-1 text-sm">
              {(["all", "manager", "cleaner"] as const).map(f => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-3 py-1 rounded-md font-medium capitalize transition-colors ${filter === f ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {invLoading ? (
            <div className="p-6 space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center">
              <Mail className="h-8 w-8 text-muted-foreground mx-auto mb-2 opacity-40" />
              <p className="text-sm text-muted-foreground">No invitations yet.</p>
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Email</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Sent</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((inv) => (
                      <TableRow key={inv.id}>
                        <TableCell className="font-medium">{inv.email}</TableCell>
                        <TableCell>
                          {(inv.role ?? "manager") === "cleaner" ? (
                            <Badge variant="outline" className="gap-1"><Key className="h-3 w-3" />Cleaner</Badge>
                          ) : (
                            <Badge variant="outline" className="gap-1"><Home className="h-3 w-3" />Manager</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {inv.used ? (
                            <Badge className="bg-emerald-600 hover:bg-emerald-700 gap-1"><CheckCircle2 className="h-3 w-3" />Used</Badge>
                          ) : (
                            <Badge variant="secondary">Pending</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {format(new Date(inv.createdAt), "MMM d, yyyy")}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button variant="ghost" size="sm" className="gap-1.5 text-xs" onClick={() => { navigator.clipboard.writeText(getInviteLink(inv.token)); toast({ title: "Link copied!" }); }}>
                              <Copy className="h-3.5 w-3.5" />Copy Link
                            </Button>
                            <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => handleDelete(inv.id)}>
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
                {filtered.map((inv) => (
                  <div key={inv.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-medium text-sm break-all">{inv.email}</p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          {(inv.role ?? "manager") === "cleaner" ? (
                            <Badge variant="outline" className="gap-1 text-xs"><Key className="h-2.5 w-2.5" />Cleaner</Badge>
                          ) : (
                            <Badge variant="outline" className="gap-1 text-xs"><Home className="h-2.5 w-2.5" />Manager</Badge>
                          )}
                          {inv.used ? (
                            <Badge className="bg-emerald-600 gap-1 text-xs"><CheckCircle2 className="h-2.5 w-2.5" />Used</Badge>
                          ) : (
                            <Badge variant="secondary" className="text-xs">Pending</Badge>
                          )}
                        </div>
                      </div>
                      <span className="text-xs text-muted-foreground whitespace-nowrap flex-shrink-0">
                        {format(new Date(inv.createdAt), "MMM d, yy")}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button variant="outline" size="sm" className="gap-1 text-xs h-7" onClick={() => { navigator.clipboard.writeText(getInviteLink(inv.token)); toast({ title: "Link copied!" }); }}>
                        <Copy className="h-3 w-3" />Copy Link
                      </Button>
                      <Button variant="outline" size="sm" className="text-destructive border-destructive/30 h-7 px-2" onClick={() => handleDelete(inv.id)}>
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
    </div>
  );
}

function TeamTab({ enabled }: { enabled: boolean }) {
  const { data: cleaners, isLoading } = useListCleaners({ query: { enabled } });

  if (isLoading) {
    return <div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-14 w-full" />)}</div>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Users className="h-4 w-4" />
          Registered Cleaners
        </CardTitle>
        <CardDescription>
          Cleaners who have set up accounts via invite links. They can log in with a username and password.
        </CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        {!cleaners || cleaners.length === 0 ? (
          <div className="p-8 text-center">
            <Users className="h-8 w-8 text-muted-foreground mx-auto mb-2 opacity-40" />
            <p className="text-sm text-muted-foreground">No registered cleaners yet.</p>
            <p className="text-xs text-muted-foreground mt-1">
              Send cleaner invites to let them create accounts.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Username</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Joined</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cleaners.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      <TableCell className="text-muted-foreground font-mono text-sm">@{c.username}</TableCell>
                      <TableCell className="text-muted-foreground">{c.email ?? "—"}</TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {format(new Date(c.createdAt), "MMM d, yyyy")}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile card list */}
            <div className="md:hidden divide-y">
              {cleaners.map((c) => (
                <div key={c.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-sm">{c.name}</p>
                    <p className="text-xs text-muted-foreground font-mono mt-0.5">@{c.username}</p>
                    {c.email && <p className="text-xs text-muted-foreground mt-0.5 break-all">{c.email}</p>}
                  </div>
                  <span className="text-xs text-muted-foreground whitespace-nowrap flex-shrink-0">
                    {format(new Date(c.createdAt), "MMM d, yy")}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function previewAs(role: "cleaner" | "manager", setLocation: (path: string) => void) {
  sessionStorage.setItem("admin_preview", "true");
  sessionStorage.setItem("admin_preview_role", role);
  sessionStorage.setItem("supplytrack_role", role);
  if (role === "manager") localStorage.setItem("manager_verified", "true");
  setLocation(role === "manager" ? "/manager" : "/cleaner");
}

export default function AdminDashboard() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("inventory");

  const { data: me, isLoading: meLoading } = useGetMe();
  const { data: invitations, isLoading: invLoading } = useListInvitations({
    query: { enabled: !!me?.authenticated },
  });

  const logout = useLogout();
  const updateProfile = useUpdateAdminProfile();

  const [profileForm, setProfileForm] = useState({
    username: "",
    email: "",
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  useEffect(() => {
    if (!meLoading && !me?.authenticated) {
      setLocation("/admin/login");
    }
  }, [me?.authenticated, meLoading]);

  if (meLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!me?.authenticated) return null;

  const handleLogout = () => {
    logout.mutate({}, {
      onSuccess: () => setLocation("/"),
    });
  };

  const handleUpdateProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (profileForm.newPassword && profileForm.newPassword !== profileForm.confirmPassword) {
      toast({ title: "Passwords don't match", variant: "destructive" });
      return;
    }
    updateProfile.mutate({
      data: {
        currentPassword: profileForm.currentPassword,
        ...(profileForm.username ? { username: profileForm.username } : {}),
        ...(profileForm.email ? { email: profileForm.email } : {}),
        ...(profileForm.newPassword ? { newPassword: profileForm.newPassword } : {}),
      },
    }, {
      onSuccess: () => {
        toast({ title: "Profile updated successfully" });
        setProfileForm({ username: "", email: "", currentPassword: "", newPassword: "", confirmPassword: "" });
      },
      onError: (err: any) => {
        toast({ title: "Update failed", description: err?.message || "Current password may be incorrect.", variant: "destructive" });
      },
    });
  };

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b bg-background px-4 md:px-8 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <ClipboardCheck className="h-5 w-5 text-primary" />
          </div>
          <span className="font-bold text-foreground">SupplyTrack</span>
          <Badge variant="secondary" className="gap-1 hidden sm:flex">
            <Shield className="h-3 w-3" />
            Admin
          </Badge>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-sm text-muted-foreground hidden md:block">
            {me.user?.username}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => previewAs("cleaner", setLocation)}
            className="gap-1.5 hidden sm:flex border-blue-200 text-blue-700 hover:bg-blue-50"
            title="Preview the app as a cleaner"
          >
            <Eye className="h-4 w-4" />
            <span className="hidden md:inline">View as Cleaner</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => previewAs("manager", setLocation)}
            className="gap-1.5 hidden sm:flex border-violet-200 text-violet-700 hover:bg-violet-50"
            title="Preview the app as a property manager"
          >
            <Eye className="h-4 w-4" />
            <span className="hidden md:inline">View as Manager</span>
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setLocation("/")} className="gap-1.5">
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Back to App</span>
          </Button>
          <Button variant="outline" size="sm" onClick={handleLogout} disabled={logout.isPending} className="gap-1.5">
            {logout.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
            <span className="hidden sm:inline">Sign Out</span>
          </Button>
        </div>
      </header>

      <main className="p-4 md:p-8 max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Admin Dashboard</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Full oversight across all properties, inventory, products, and your team.
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <div className="overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0 pb-1">
            <TabsList className="inline-flex h-auto gap-0.5 w-max">
              <TabsTrigger value="inventory" className="gap-1.5 text-xs sm:text-sm px-2.5 sm:px-4 whitespace-nowrap">
                <BarChart3 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Inventory
              </TabsTrigger>
              <TabsTrigger value="properties" className="gap-1.5 text-xs sm:text-sm px-2.5 sm:px-4 whitespace-nowrap">
                <Building2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Properties
              </TabsTrigger>
              <TabsTrigger value="products" className="gap-1.5 text-xs sm:text-sm px-2.5 sm:px-4 whitespace-nowrap">
                <Package className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Products
              </TabsTrigger>
              <TabsTrigger value="invitations" className="gap-1.5 text-xs sm:text-sm px-2.5 sm:px-4 whitespace-nowrap">
                <Mail className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Invitations
              </TabsTrigger>
              <TabsTrigger value="team" className="gap-1.5 text-xs sm:text-sm px-2.5 sm:px-4 whitespace-nowrap">
                <Users className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Team
              </TabsTrigger>
              <TabsTrigger value="orders" className="gap-1.5 text-xs sm:text-sm px-2.5 sm:px-4 whitespace-nowrap">
                <Package className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Orders
              </TabsTrigger>
              <TabsTrigger value="invoices" className="gap-1.5 text-xs sm:text-sm px-2.5 sm:px-4 whitespace-nowrap">
                <Receipt className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Invoices
              </TabsTrigger>
              <TabsTrigger value="payments" className="gap-1.5 text-xs sm:text-sm px-2.5 sm:px-4 whitespace-nowrap">
                <CreditCard className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Payments
              </TabsTrigger>
              <TabsTrigger value="profile" className="gap-1.5 text-xs sm:text-sm px-2.5 sm:px-4 whitespace-nowrap">
                <User className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                Profile
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="inventory" className="mt-6">
            <OverviewTab enabled={!!me?.authenticated} setTab={setActiveTab} />
          </TabsContent>

          <TabsContent value="properties" className="mt-6">
            <PropertiesTab enabled={!!me?.authenticated} managerInvitations={invitations ?? []} />
          </TabsContent>

          <TabsContent value="products" className="mt-6">
            <ProductsTab enabled={!!me?.authenticated} />
          </TabsContent>

          <TabsContent value="invitations" className="mt-6">
            <InvitationsTab
              invitations={invitations ?? []}
              invLoading={invLoading}
              enabled={!!me?.authenticated}
            />
          </TabsContent>

          <TabsContent value="team" className="mt-6">
            <TeamTab enabled={!!me?.authenticated} />
          </TabsContent>

          <TabsContent value="orders" className="mt-6">
            <OrdersTab enabled={!!me?.authenticated} />
          </TabsContent>

          <TabsContent value="invoices" className="mt-6">
            <InvoicesTab enabled={!!me?.authenticated} />
          </TabsContent>

          <TabsContent value="payments" className="mt-6">
            <PaymentsTab enabled={!!me?.authenticated} />
          </TabsContent>

          <TabsContent value="profile" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Lock className="h-4 w-4" />
                  Update Profile
                </CardTitle>
                <CardDescription>
                  Change your username, email, or password. Current password is always required.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleUpdateProfile} className="space-y-4 max-w-md">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Current Username</Label>
                      <Input value={me.user?.username ?? ""} disabled className="bg-muted" />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Current Email</Label>
                      <Input value={me.user?.email ?? ""} disabled className="bg-muted" />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="newUsername">New Username <span className="text-muted-foreground text-xs">(optional)</span></Label>
                    <Input
                      id="newUsername"
                      placeholder="New username"
                      value={profileForm.username}
                      onChange={e => setProfileForm(f => ({ ...f, username: e.target.value }))}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="newEmail">New Email <span className="text-muted-foreground text-xs">(optional)</span></Label>
                    <Input
                      id="newEmail"
                      type="email"
                      placeholder="new@email.com"
                      value={profileForm.email}
                      onChange={e => setProfileForm(f => ({ ...f, email: e.target.value }))}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="newPassword">New Password <span className="text-muted-foreground text-xs">(optional)</span></Label>
                    <Input
                      id="newPassword"
                      type="password"
                      placeholder="New password"
                      value={profileForm.newPassword}
                      onChange={e => setProfileForm(f => ({ ...f, newPassword: e.target.value }))}
                    />
                  </div>

                  {profileForm.newPassword && (
                    <div className="space-y-2">
                      <Label htmlFor="confirmPassword">Confirm New Password</Label>
                      <Input
                        id="confirmPassword"
                        type="password"
                        placeholder="Confirm new password"
                        value={profileForm.confirmPassword}
                        onChange={e => setProfileForm(f => ({ ...f, confirmPassword: e.target.value }))}
                      />
                    </div>
                  )}

                  <div className="border-t pt-4 space-y-2">
                    <Label htmlFor="currentPassword">
                      Current Password <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="currentPassword"
                      type="password"
                      placeholder="Required to save changes"
                      value={profileForm.currentPassword}
                      onChange={e => setProfileForm(f => ({ ...f, currentPassword: e.target.value }))}
                    />
                  </div>

                  <Button type="submit" disabled={updateProfile.isPending} className="w-full gap-2">
                    {updateProfile.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                    Save Changes
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

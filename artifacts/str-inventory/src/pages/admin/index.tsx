import { useState } from "react";
import { useLocation } from "wouter";
import {
  useGetMe,
  useLogout,
  useListInvitations,
  useCreateInvitation,
  useDeleteInvitation,
  useUpdateAdminProfile,
  useGetAdminInventoryOverview,
  useListCleaners,
  getListInvitationsQueryKey,
  getGetAdminInventoryOverviewQueryKey,
  getListCleanersQueryKey,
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
import {
  ClipboardCheck, LogOut, Loader2, Mail, Plus, Trash2, Copy, Shield, User, Lock,
  BarChart3, Users, AlertTriangle, CheckCircle2, Clock, Package, ChevronDown, ChevronUp,
  Home, Key, ArrowLeft,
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

function OverviewTab({ enabled }: { enabled: boolean }) {
  const { data: overview, isLoading } = useGetAdminInventoryOverview({ query: { enabled } });
  const [expanded, setExpanded] = useState<number | null>(null);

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

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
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
          </CardContent>
        </Card>
        <Card>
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
          </CardContent>
        </Card>
        <Card>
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
          </CardContent>
        </Card>
        <Card>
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
          </CardContent>
        </Card>
      </div>

      {/* Property cards */}
      <div className="space-y-3">
        {(overview ?? []).map(property => {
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
                    <div className="flex-shrink-0 text-muted-foreground pt-1">
                      {isExpanded ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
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
                        <Badge variant="outline" className="gap-1">
                          <Key className="h-3 w-3" />Cleaner
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="gap-1">
                          <Home className="h-3 w-3" />Manager
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {inv.used ? (
                        <Badge className="bg-emerald-600 hover:bg-emerald-700 gap-1">
                          <CheckCircle2 className="h-3 w-3" />Used
                        </Badge>
                      ) : (
                        <Badge variant="secondary">Pending</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {format(new Date(inv.createdAt), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="gap-1.5 text-xs"
                          onClick={() => {
                            navigator.clipboard.writeText(getInviteLink(inv.token));
                            toast({ title: "Link copied!" });
                          }}
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Copy Link
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => handleDelete(inv.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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
        )}
      </CardContent>
    </Card>
  );
}

export default function AdminDashboard() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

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

  if (meLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!me?.authenticated) {
    setLocation("/admin/login");
    return null;
  }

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
      {/* Header */}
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
            Full oversight across all properties, invitations, and your team.
          </p>
        </div>

        <Tabs defaultValue="inventory">
          <TabsList className="grid w-full grid-cols-4 md:w-auto md:inline-flex">
            <TabsTrigger value="inventory" className="gap-2">
              <BarChart3 className="h-4 w-4" />
              <span className="hidden sm:inline">Inventory</span>
            </TabsTrigger>
            <TabsTrigger value="invitations" className="gap-2">
              <Mail className="h-4 w-4" />
              <span className="hidden sm:inline">Invitations</span>
            </TabsTrigger>
            <TabsTrigger value="team" className="gap-2">
              <Users className="h-4 w-4" />
              <span className="hidden sm:inline">Team</span>
            </TabsTrigger>
            <TabsTrigger value="profile" className="gap-2">
              <User className="h-4 w-4" />
              <span className="hidden sm:inline">Profile</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="inventory" className="mt-6">
            <OverviewTab enabled={!!me?.authenticated} />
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
                      value={profileForm.username}
                      onChange={(e) => setProfileForm(f => ({ ...f, username: e.target.value }))}
                      placeholder="new-username"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="newEmail">New Email <span className="text-muted-foreground text-xs">(optional)</span></Label>
                    <Input
                      id="newEmail"
                      type="email"
                      value={profileForm.email}
                      onChange={(e) => setProfileForm(f => ({ ...f, email: e.target.value }))}
                      placeholder="new@email.com"
                    />
                  </div>

                  <div className="border-t pt-4 space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="newPassword">New Password <span className="text-muted-foreground text-xs">(optional)</span></Label>
                      <Input
                        id="newPassword"
                        type="password"
                        value={profileForm.newPassword}
                        onChange={(e) => setProfileForm(f => ({ ...f, newPassword: e.target.value }))}
                        placeholder="••••••••"
                      />
                    </div>
                    {profileForm.newPassword && (
                      <div className="space-y-2">
                        <Label htmlFor="confirmPassword">Confirm New Password</Label>
                        <Input
                          id="confirmPassword"
                          type="password"
                          value={profileForm.confirmPassword}
                          onChange={(e) => setProfileForm(f => ({ ...f, confirmPassword: e.target.value }))}
                          placeholder="••••••••"
                        />
                      </div>
                    )}
                    <div className="space-y-2">
                      <Label htmlFor="currentPassword">
                        Current Password <span className="text-destructive text-xs">*required</span>
                      </Label>
                      <Input
                        id="currentPassword"
                        type="password"
                        value={profileForm.currentPassword}
                        onChange={(e) => setProfileForm(f => ({ ...f, currentPassword: e.target.value }))}
                        placeholder="••••••••"
                        required
                      />
                    </div>
                  </div>

                  <Button type="submit" disabled={updateProfile.isPending} className="gap-2">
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

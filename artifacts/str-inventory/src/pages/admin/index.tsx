import { useState } from "react";
import { useLocation } from "wouter";
import {
  useGetMe,
  useLogout,
  useListInvitations,
  useCreateInvitation,
  useDeleteInvitation,
  useUpdateAdminProfile,
  getListInvitationsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  ClipboardCheck, LogOut, Loader2, Mail, Plus, Trash2, Copy, Shield, User, Lock,
} from "lucide-react";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";

function getInviteLink(token: string) {
  return `${window.location.origin}/invite/${token}`;
}

export default function AdminDashboard() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: me, isLoading: meLoading } = useGetMe();
  const { data: invitations, isLoading: invLoading } = useListInvitations({
    query: { enabled: me?.authenticated },
  });

  const logout = useLogout();
  const createInvitation = useCreateInvitation();
  const deleteInvitation = useDeleteInvitation();
  const updateProfile = useUpdateAdminProfile();

  const [newEmail, setNewEmail] = useState("");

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
      onSuccess: () => {
        setLocation("/admin/login");
      },
    });
  };

  const handleCreateInvitation = () => {
    if (!newEmail.trim()) {
      toast({ title: "Email required", variant: "destructive" });
      return;
    }
    createInvitation.mutate({ data: { email: newEmail.trim() } }, {
      onSuccess: (inv) => {
        toast({ title: "Invitation created" });
        setNewEmail("");
        queryClient.invalidateQueries({ queryKey: getListInvitationsQueryKey() });
        navigator.clipboard.writeText(getInviteLink(inv.token)).catch(() => {});
        toast({ title: "Invite link copied to clipboard!", description: `For: ${inv.email}` });
      },
      onError: () => toast({ title: "Failed to create invitation", variant: "destructive" }),
    });
  };

  const handleDeleteInvitation = (id: number) => {
    deleteInvitation.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListInvitationsQueryKey() });
        toast({ title: "Invitation deleted" });
      },
    });
  };

  const handleCopyLink = (token: string) => {
    navigator.clipboard.writeText(getInviteLink(token)).then(() => {
      toast({ title: "Link copied to clipboard!" });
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
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b bg-background px-4 md:px-6">
        <div className="flex items-center gap-2 text-lg font-semibold text-primary">
          <ClipboardCheck className="h-6 w-6" />
          <span>SupplyTrack</span>
        </div>
        <div className="flex items-center gap-2 ml-2">
          <Badge variant="secondary" className="flex items-center gap-1">
            <Shield className="h-3 w-3" />
            Admin Panel
          </Badge>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-sm text-muted-foreground hidden md:block">
            Signed in as <span className="font-medium">{me.user?.username}</span>
          </span>
          <Button variant="ghost" size="sm" onClick={() => setLocation("/")}>
            View App
          </Button>
          <Button variant="outline" size="sm" onClick={handleLogout} disabled={logout.isPending}>
            {logout.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
            <span className="ml-2 hidden md:inline">Sign Out</span>
          </Button>
        </div>
      </header>

      <main className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
          <p className="text-muted-foreground">Manage manager invitations and your account settings.</p>
        </div>

        <Tabs defaultValue="invitations">
          <TabsList>
            <TabsTrigger value="invitations" className="flex items-center gap-2">
              <Mail className="h-4 w-4" />
              Manager Invitations
            </TabsTrigger>
            <TabsTrigger value="profile" className="flex items-center gap-2">
              <User className="h-4 w-4" />
              My Profile
            </TabsTrigger>
          </TabsList>

          <TabsContent value="invitations" className="space-y-4 mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Create Invitation</CardTitle>
                <CardDescription>
                  Generate an invite link for a property manager. Share the link — they'll use it to unlock manager access.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex gap-3">
                  <div className="flex-1">
                    <Label htmlFor="inviteEmail" className="sr-only">Manager email</Label>
                    <Input
                      id="inviteEmail"
                      type="email"
                      placeholder="manager@example.com"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleCreateInvitation()}
                    />
                  </div>
                  <Button onClick={handleCreateInvitation} disabled={createInvitation.isPending}>
                    {createInvitation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                    <span className="ml-2">Create & Copy Link</span>
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>All Invitations</CardTitle>
                <CardDescription>Track which managers have been invited and whether they've accessed the app.</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {invLoading ? (
                  <div className="p-6 space-y-3">
                    <Skeleton className="h-8 w-full" />
                    <Skeleton className="h-8 w-full" />
                  </div>
                ) : invitations?.length === 0 ? (
                  <div className="p-6 text-center text-muted-foreground">
                    No invitations yet. Create one above.
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Email</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Created</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {invitations?.map((inv) => (
                        <TableRow key={inv.id}>
                          <TableCell className="font-medium">{inv.email}</TableCell>
                          <TableCell>
                            {inv.used ? (
                              <Badge className="bg-green-600 hover:bg-green-700">Used</Badge>
                            ) : (
                              <Badge variant="secondary">Pending</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {format(new Date(inv.createdAt), "PP")}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleCopyLink(inv.token)}
                                title="Copy invite link"
                              >
                                <Copy className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-destructive hover:text-destructive"
                                onClick={() => handleDeleteInvitation(inv.id)}
                              >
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
          </TabsContent>

          <TabsContent value="profile" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Lock className="h-5 w-5" />
                  Update Profile
                </CardTitle>
                <CardDescription>
                  Change your username, email, or password. Your current password is always required.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleUpdateProfile} className="space-y-4 max-w-md">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Current Username</Label>
                      <Input value={me.user?.username ?? ""} disabled className="bg-muted" />
                    </div>
                    <div className="space-y-2">
                      <Label>Current Email</Label>
                      <Input value={me.user?.email ?? ""} disabled className="bg-muted" />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="newUsername">New Username <span className="text-muted-foreground">(leave blank to keep)</span></Label>
                    <Input
                      id="newUsername"
                      value={profileForm.username}
                      onChange={(e) => setProfileForm(f => ({ ...f, username: e.target.value }))}
                      placeholder="new-username"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="newEmail">New Email <span className="text-muted-foreground">(leave blank to keep)</span></Label>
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
                      <Label htmlFor="newPassword">New Password <span className="text-muted-foreground">(leave blank to keep)</span></Label>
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
                      <Label htmlFor="currentPassword">Current Password <span className="text-destructive">*</span></Label>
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

                  <Button type="submit" disabled={updateProfile.isPending}>
                    {updateProfile.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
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

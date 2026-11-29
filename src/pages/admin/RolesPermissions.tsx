import { useEffect, useState, type FormEvent } from "react";
import { Plus, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";

interface Permission { _id: string; name: string; description?: string }
interface Role { _id: string; name: string; description?: string; permissions: Permission[]; userCount: number }

async function adminRequest(path: string, options: RequestInit = {}) {
  const token = localStorage.getItem("adminToken") || localStorage.getItem("auth_token");
  const origin = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "");
  const response = await fetch(`${origin}/api/admin${path}`, {
    ...options, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401) throw new Error("Your session has expired. Please sign in again.");
  if (response.status === 403) throw new Error("Your account does not have permission to manage roles and permissions.");
  if (!response.ok) throw new Error(data.errors?.[0]?.msg || "Unable to complete this request.");
  return data;
}

export default function RolesPermissions() {
  const { toast } = useToast();
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editing, setEditing] = useState<Role | null>(null);
  const [selected, setSelected] = useState(new Set<string>());
  const [permissionSearch, setPermissionSearch] = useState("");
  const [deleting, setDeleting] = useState<Role | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    Promise.all([adminRequest("/roles", { signal: controller.signal }), adminRequest("/permissions", { signal: controller.signal })])
      .then(([roleData, permissionData]) => {
        if (!controller.signal.aborted) { setRoles(roleData.roles); setPermissions(permissionData.permissions); }
      })
      .catch(cause => { if (!controller.signal.aborted) setError(cause.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [refresh]);

  function editPermissions(role: Role) {
    setEditing(role);
    setSelected(new Set(role.permissions.map(permission => permission._id)));
    setPermissionSearch("");
    setActionError("");
  }

  async function createRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setActionError("");
    try {
      const result = await adminRequest("/roles", { method: "POST", body: JSON.stringify({ name: name.trim(), description: description.trim() }) });
      setCreateOpen(false);
      setName("");
      setDescription("");
      setRefresh(value => value + 1);
      editPermissions(result.role);
      toast({ title: "Role created", description: "Choose the permissions to grant to this role." });
    } catch (cause) { setActionError(cause instanceof Error ? cause.message : "Unable to create role."); }
    finally { setSaving(false); }
  }

  async function savePermissions() {
    if (!editing) return;
    setSaving(true);
    setActionError("");
    try {
      await adminRequest(`/roles/${editing._id}/permissions`, { method: "PATCH", body: JSON.stringify({ permissionIds: [...selected] }) });
      setEditing(null);
      setRefresh(value => value + 1);
      toast({ title: "Permissions updated", description: `Saved permissions for ${editing.name}.` });
    } catch (cause) { setActionError(cause instanceof Error ? cause.message : "Unable to save permissions."); }
    finally { setSaving(false); }
  }

  async function deleteRole() {
    if (!deleting) return;
    setSaving(true);
    setActionError("");
    try {
      await adminRequest(`/roles/${deleting._id}`, { method: "DELETE" });
      setDeleting(null);
      setRefresh(value => value + 1);
      toast({ title: "Role deleted" });
    } catch (cause) { setActionError(cause instanceof Error ? cause.message : "Unable to delete role."); }
    finally { setSaving(false); }
  }

  const term = search.trim().toLowerCase();
  const visibleRoles = roles.filter(role => `${role.name} ${role.description || ""}`.toLowerCase().includes(term));
  const visibleCatalog = permissions.filter(permission => `${permission.name} ${permission.description || ""}`.toLowerCase().includes(term));
  const availablePermissions = permissions.filter(permission => `${permission.name} ${permission.description || ""}`.toLowerCase().includes(permissionSearch.trim().toLowerCase()));
  const groups = [...new Set(availablePermissions.map(permission => permission.name.split(":")[0]))];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><div className="mb-2 flex items-center gap-2 text-sm font-medium text-primary"><ShieldCheck className="h-4 w-4" />Access management</div><h1 className="text-3xl font-heading font-bold">Roles & permissions</h1><p className="mt-2 text-muted-foreground">Manage what each role can access and change.</p></div>
        <div className="flex gap-2"><Button variant="outline" disabled={loading} onClick={() => setRefresh(value => value + 1)}><RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />Refresh</Button><Button disabled={loading || !!error} onClick={() => { setActionError(""); setCreateOpen(true); }}><Plus className="mr-2 h-4 w-4" />Create role</Button></div>
      </div>
      {error ? <div role="alert" className="space-y-3 rounded-xl border bg-card p-8 text-center"><p className="text-destructive">{error}</p><Button variant="outline" onClick={() => setRefresh(value => value + 1)}>Try again</Button></div>
        : loading ? <p role="status" className="p-12 text-center text-muted-foreground">Loading roles and permissions...</p> : <>
          <div className="grid gap-4 sm:grid-cols-3">{[["Roles", roles.length], ["Permissions", permissions.length], ["Assigned users", roles.reduce((count, role) => count + role.userCount, 0)]].map(([label, count]) => <div key={label} className="rounded-xl border bg-card p-5"><p className="text-3xl font-bold">{count}</p><p className="mt-1 text-sm text-muted-foreground">{label}</p></div>)}</div>
          <Tabs defaultValue="roles" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3"><TabsList><TabsTrigger value="roles">Roles</TabsTrigger><TabsTrigger value="permissions">Permissions</TabsTrigger></TabsList><Input className="sm:max-w-sm" aria-label="Search roles or permissions" placeholder="Search roles or permissions..." value={search} onChange={event => setSearch(event.target.value)} /></div>
            <TabsContent value="roles" className="overflow-hidden rounded-xl border bg-card">
              <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-muted/40 text-muted-foreground"><tr>{["Role", "Users", "Permissions", "Actions"].map(column => <th key={column} scope="col" className="px-5 py-4 font-medium">{column}</th>)}</tr></thead><tbody>
                {visibleRoles.map(role => <tr key={role._id} className="border-t align-top"><td className="px-5 py-4"><p className="font-semibold">{role.name}</p>{role.description && <p className="mt-1 max-w-sm text-muted-foreground">{role.description}</p>}</td><td className="px-5 py-4">{role.userCount}</td><td className="px-5 py-4"><div className="flex max-w-lg flex-wrap gap-1.5">{role.permissions.slice(0, 4).map(permission => <Badge key={permission._id} variant="secondary">{permission.name}</Badge>)}{role.permissions.length > 4 && <Badge variant="outline">+{role.permissions.length - 4} more</Badge>}{!role.permissions.length && <span className="text-muted-foreground">No permissions assigned</span>}</div></td><td className="px-5 py-3"><div className="flex gap-2"><Button variant="outline" size="sm" onClick={() => editPermissions(role)}>Manage permissions</Button><Button variant="ghost" size="icon" disabled={role.userCount > 0} aria-label={`Delete ${role.name}`} title={role.userCount ? "Reassign users before deleting this role" : `Delete ${role.name}`} onClick={() => { setActionError(""); setDeleting(role); }}><Trash2 className="h-4 w-4 text-destructive" /></Button></div></td></tr>)}
                {!visibleRoles.length && <tr><td colSpan={4} className="p-10 text-center text-muted-foreground">No roles found.</td></tr>}
              </tbody></table></div>
            </TabsContent>
            <TabsContent value="permissions" className="overflow-hidden rounded-xl border bg-card">
              <p className="border-b px-5 py-4 text-sm text-muted-foreground">Assign these permissions to a role from the Roles tab.</p>
              <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-muted/40 text-muted-foreground"><tr><th scope="col" className="px-5 py-4 font-medium">Permission</th><th scope="col" className="px-5 py-4 font-medium">Description</th><th scope="col" className="px-5 py-4 font-medium">Roles</th></tr></thead><tbody>
                {visibleCatalog.map(permission => <tr key={permission._id} className="border-t"><td className="px-5 py-4 font-mono">{permission.name}</td><td className="px-5 py-4 text-muted-foreground">{permission.description || "-"}</td><td className="px-5 py-4">{roles.filter(role => role.permissions.some(item => item._id === permission._id)).length}</td></tr>)}
                {!visibleCatalog.length && <tr><td colSpan={3} className="p-10 text-center text-muted-foreground">No permissions found.</td></tr>}
              </tbody></table></div>
            </TabsContent>
          </Tabs>
        </>}

      <Dialog open={createOpen} onOpenChange={open => { if (!saving) setCreateOpen(open); }}><DialogContent><DialogHeader><DialogTitle>Create role</DialogTitle><DialogDescription>After creating the role, choose its permissions.</DialogDescription></DialogHeader><form onSubmit={createRole} className="space-y-4"><div className="space-y-2"><Label htmlFor="role-name">Role name</Label><Input id="role-name" required maxLength={100} value={name} onChange={event => setName(event.target.value)} placeholder="For example, Reviewer" disabled={saving} /></div><div className="space-y-2"><Label htmlFor="role-description">Description</Label><Textarea id="role-description" maxLength={500} value={description} onChange={event => setDescription(event.target.value)} disabled={saving} /></div>{actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}<DialogFooter><Button type="button" variant="outline" disabled={saving} onClick={() => setCreateOpen(false)}>Cancel</Button><Button type="submit" disabled={saving || !name.trim()}>{saving ? "Creating..." : "Create role"}</Button></DialogFooter></form></DialogContent></Dialog>

      <Dialog open={!!editing} onOpenChange={open => { if (!open && !saving) setEditing(null); }}><DialogContent className="flex max-h-[90vh] flex-col sm:max-w-2xl"><DialogHeader><DialogTitle>Permissions for {editing?.name}</DialogTitle><DialogDescription>Changes affect everyone assigned to this role.</DialogDescription></DialogHeader><Input aria-label="Search available permissions" placeholder="Search permissions..." value={permissionSearch} onChange={event => setPermissionSearch(event.target.value)} /><div className="flex flex-wrap items-center gap-2"><Button size="sm" variant="outline" disabled={saving} onClick={() => setSelected(new Set(permissions.map(permission => permission._id)))}>Select all</Button><Button size="sm" variant="ghost" disabled={saving} onClick={() => setSelected(new Set())}>Clear selection</Button><span className="ml-auto text-sm text-muted-foreground">{selected.size} selected</span></div>
        <div className="min-h-0 space-y-5 overflow-y-auto pr-2">{groups.map(group => <fieldset key={group} className="space-y-3 rounded-lg border p-4"><legend className="px-1 text-sm font-semibold capitalize">{group.replace(/_/g, " ")}</legend>{availablePermissions.filter(permission => permission.name.split(":")[0] === group).map(permission => <label key={permission._id} className="flex cursor-pointer items-start gap-3"><Checkbox className="mt-1" checked={selected.has(permission._id)} disabled={saving} onCheckedChange={checked => setSelected(current => { const next = new Set(current); if (checked === true) next.add(permission._id); else next.delete(permission._id); return next; })} /><span><span className="block text-sm font-medium">{permission.name}</span><span className="mt-1 block text-sm text-muted-foreground">{permission.description}</span></span></label>)}</fieldset>)}{!groups.length && <p className="py-6 text-center text-muted-foreground">No matching permissions.</p>}</div>
        {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}<DialogFooter><Button variant="outline" disabled={saving} onClick={() => setEditing(null)}>Cancel</Button><Button disabled={saving} onClick={savePermissions}>{saving ? "Saving..." : "Save permissions"}</Button></DialogFooter></DialogContent></Dialog>

      <AlertDialog open={!!deleting} onOpenChange={open => { if (!open && !saving) setDeleting(null); }}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete {deleting?.name}?</AlertDialogTitle><AlertDialogDescription>This removes the role and its permission assignments. Roles with assigned users cannot be deleted.</AlertDialogDescription></AlertDialogHeader>{actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}<AlertDialogFooter><AlertDialogCancel disabled={saving}>Cancel</AlertDialogCancel><Button variant="destructive" disabled={saving} onClick={deleteRole}>{saving ? "Deleting..." : "Delete role"}</Button></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </div>
  );
}

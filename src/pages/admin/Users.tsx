import { getAdminToken } from "@/lib/adminAuth";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { User } from "@/types/User";
import { useToast } from "@/hooks/use-toast";
import { useMasterOptions } from "@/lib/masters";
import { IdSelect } from "@/components/submission/SubmissionFields";
import { PasswordInput, validatePassword } from "@/components/AuthForm";
import {
  UserCircle,
  Calendar,
  MapPin,
  Search,
  MoreVertical,
  Edit,
  Trash2,
  Eye,
  Loader2,
  Users as UsersIcon,
  Filter,
  Download,
  UserPlus,
} from "lucide-react";

// Roles an administrator may assign from this dialog; Admin and SuperAdmin stay as they are.
const EDITABLE_ROLES = ["Viewer", "Contributor", "Researcher", "Custodian"];

const emptyAddForm = { name: "", email: "", role: "Viewer", password: "" };

const emptyEditForm = {
  name: "",
  role: "",
  countryId: "",
  country: "",
  stateRegionId: "",
  state: "",
  tribeId: "",
  tribe: "",
  villageId: "",
  village: "",
  bio: "",
};

const Users = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  
  // Dialog states
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  
  // Edit form
  const [editForm, setEditForm] = useState(emptyEditForm);
  const changeEdit = (patch: Partial<typeof emptyEditForm>) => setEditForm((prev) => ({ ...prev, ...patch }));
  const countries = useMasterOptions(editDialogOpen ? "country" : null);
  const states = useMasterOptions(editDialogOpen && editForm.countryId ? "state" : null, editForm.countryId);
  const villages = useMasterOptions(editDialogOpen && editForm.stateRegionId ? "village" : null, editForm.stateRegionId);
  const tribes = useMasterOptions(editDialogOpen ? "tribe" : null);

  const [actionLoading, setActionLoading] = useState(false);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [addForm, setAddForm] = useState(emptyAddForm);
  const addPasswordError = addForm.password ? validatePassword(addForm.password) : null;

  const navigate = useNavigate();
  const { toast } = useToast();

  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

  const getAuthHeaders = () => {
    const token = getAdminToken();
    return {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    };
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  useEffect(() => {
    const debounce = setTimeout(() => {
      fetchUsers();
    }, 500);
    return () => clearTimeout(debounce);
  }, [searchTerm, roleFilter]);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const roleParam = roleFilter === "all" ? "" : roleFilter;
      const response = await fetch(
        `${API_URL}/api/admin/users?search=${searchTerm}&role=${roleParam}`,
        { headers: getAuthHeaders() }
      );

      if (response.status === 401 || response.status === 403) {
        navigate("/admin/login", { replace: true });
        return;
      }

      const data = await response.json();
      if (!response.ok) throw new Error(data?.errors?.[0]?.msg || "Failed to fetch users");

      setUsers(data.users || []);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to fetch users",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleViewUser = (user: User) => {
    setSelectedUser(user);
    setViewDialogOpen(true);
  };

  const handleEditUser = (user: User) => {
    setSelectedUser(user);
    setEditForm({
      name: user.name || "",
      role: user.role || "",
      countryId: user.countryId || "",
      country: user.country || "",
      stateRegionId: user.stateRegionId || "",
      state: user.state || "",
      tribeId: user.tribeId || "",
      tribe: user.tribe || "",
      villageId: user.villageId || "",
      village: user.village || "",
      bio: user.bio || "",
    });
    setEditDialogOpen(true);
  };

  const handleUpdateUser = async () => {
    if (!selectedUser) return;

    setActionLoading(true);
    try {
      const { name, bio, countryId, stateRegionId, tribeId, villageId, role } = editForm;
      const response = await fetch(`${API_URL}/api/admin/users/${selectedUser._id}`, {
        method: "PATCH",
        headers: getAuthHeaders(),
        body: JSON.stringify({ name, bio, countryId, stateRegionId, tribeId, villageId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.errors?.[0]?.msg || "Failed to update user");

      if (role && role !== selectedUser.role) {
        const roleResponse = await fetch(`${API_URL}/api/admin/users/${selectedUser._id}/role`, {
          method: "PATCH",
          headers: getAuthHeaders(),
          body: JSON.stringify({ role }),
        });
        const roleData = await roleResponse.json();
        if (!roleResponse.ok) {
          fetchUsers();
          throw new Error(`Details saved, but the role was not changed: ${roleData?.errors?.[0]?.msg || "request failed"}`);
        }
      }

      toast({ title: "Success", description: "User updated successfully" });
      setEditDialogOpen(false);
      setSelectedUser(null);
      fetchUsers();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update user",
        variant: "destructive",
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (addPasswordError) return;
    setActionLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/admin/users`, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(addForm),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.errors?.[0]?.msg || "Failed to create user");
      toast({ title: "User created", description: `${data.user.email} can now sign in with the password you set.` });
      setAddDialogOpen(false);
      fetchUsers();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create user",
        variant: "destructive",
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!selectedUser) return;

    setActionLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/admin/users/${selectedUser._id}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data?.errors?.[0]?.msg || "Failed to delete user");

      toast({ title: "Success", description: "User deleted successfully" });
      setDeleteDialogOpen(false);
      setSelectedUser(null);
      fetchUsers();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to delete user",
        variant: "destructive",
      });
    } finally {
      setActionLoading(false);
    }
  };

  const exportUsers = () => {
    const csv = [
      ["Name", "Email", "Role", "Country", "Tribe", "Joined"],
      ...users.map((user) => [
        user.name || "",
        user.email,
        user.role || "",
        user.country || "",
        user.tribe || "",
        new Date(user.createdAt).toLocaleDateString(),
      ]),
    ]
      .map((row) => row.map((cell) => `"${cell}"`).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `users-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const renderGridView = () => (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {users.map((user) => (
        <Card key={user._id} className="">
          <CardHeader>
            <div className="flex items-center gap-3">
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.name || "User"}
                  className="h-12 w-12 rounded-full object-cover"
                />
              ) : (
                <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                  <UserCircle className="h-8 w-8 text-primary" />
                </div>
              )}
              <div className="flex-1">
                <CardTitle className="text-base">{user.name || "Unnamed User"}</CardTitle>
                <CardDescription className="text-sm">{user.email}</CardDescription>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Actions</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => handleViewUser(user)}>
                    <Eye className="h-4 w-4 mr-2" />
                    View Details
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleEditUser(user)}>
                    <Edit className="h-4 w-4 mr-2" />
                    Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      setSelectedUser(user);
                      setDeleteDialogOpen(true);
                    }}
                    className="text-destructive"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              {user.role && (
                <Badge variant="outline" className="mb-2">
                  {user.role}
                </Badge>
              )}
              {user.tribe && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <MapPin className="h-4 w-4" />
                  <span>{user.tribe}</span>
                </div>
              )}
              <div className="flex items-center gap-2 text-muted-foreground">
                <Calendar className="h-4 w-4" />
                <span>Joined: {new Date(user.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );

  const renderTableView = () => (
    <div className="border rounded-sm overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>User</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Location</TableHead>
            <TableHead>Joined</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user._id}>
              <TableCell>
                <div className="flex items-center gap-3">
                  {user.avatar ? (
                    <img
                      src={user.avatar}
                      alt={user.name || "User"}
                      className="h-8 w-8 rounded-full object-cover"
                    />
                  ) : (
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                      <UserCircle className="h-5 w-5 text-primary" />
                    </div>
                  )}
                  <span className="font-medium">{user.name || "Unnamed"}</span>
                </div>
              </TableCell>
              <TableCell>{user.email}</TableCell>
              <TableCell>
                {user.role ? <Badge variant="outline">{user.role}</Badge> : "-"}
              </TableCell>
              <TableCell>
                {user.country || user.tribe ? (
                  <span className="text-sm">
                    {[user.tribe, user.country].filter(Boolean).join(", ")}
                  </span>
                ) : (
                  "-"
                )}
              </TableCell>
              <TableCell>{new Date(user.createdAt).toLocaleDateString()}</TableCell>
              <TableCell className="text-right">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => handleViewUser(user)}>
                      <Eye className="h-4 w-4 mr-2" />
                      View
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleEditUser(user)}>
                      <Edit className="h-4 w-4 mr-2" />
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => {
                        setSelectedUser(user);
                        setDeleteDialogOpen(true);
                      }}
                      className="text-destructive"
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="mb-2 flex flex-col gap-5 border-b pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow mb-2">People</p>
            <h1 className="text-[clamp(2.1rem,4vw,3.1rem)] font-medium leading-[1.02] tracking-[-0.015em]">Users</h1>
          <p className="text-muted-foreground mt-1">
            Manage platform users and their roles
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={exportUsers}>
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Button onClick={() => { setAddForm(emptyAddForm); setAddDialogOpen(true); }}>
            <UserPlus className="h-4 w-4 mr-2" />
            Add User
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <UsersIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="font-display text-4xl font-medium tabular-nums">{users.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Custodians</CardTitle>
            <Badge variant="outline">Role</Badge>
          </CardHeader>
          <CardContent>
            <div className="font-display text-4xl font-medium tabular-nums">
              {users.filter((u) => u.role === "Custodian").length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Researchers</CardTitle>
            <Badge variant="outline">Role</Badge>
          </CardHeader>
          <CardContent>
            <div className="font-display text-4xl font-medium tabular-nums">
              {users.filter((u) => u.role === "Researcher").length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Contributors</CardTitle>
            <Badge variant="outline">Role</Badge>
          </CardHeader>
          <CardContent>
            <div className="font-display text-4xl font-medium tabular-nums">
              {users.filter((u) => u.role === "Contributor").length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search users by name, email, or tribe..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-full sm:w-48">
            <Filter className="h-4 w-4 mr-2" />
            <SelectValue placeholder="Filter by role" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Roles</SelectItem>
            <SelectItem value="Custodian">Custodian</SelectItem>
            <SelectItem value="Researcher">Researcher</SelectItem>
            <SelectItem value="Contributor">Contributor</SelectItem>
            <SelectItem value="Viewer">Viewer</SelectItem>
          </SelectContent>
        </Select>
        <Select value={viewMode} onValueChange={(v: any) => setViewMode(v)}>
          <SelectTrigger className="w-full sm:w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="grid">Grid</SelectItem>
            <SelectItem value="table">Table</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : users.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <UsersIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
          <p>No users found</p>
        </div>
      ) : viewMode === "grid" ? (
        renderGridView()
      ) : (
        renderTableView()
      )}

      {/* View User Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>User Details</DialogTitle>
          </DialogHeader>
          {selectedUser && (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                {selectedUser.avatar ? (
                  <img
                    src={selectedUser.avatar}
                    alt={selectedUser.name || "User"}
                    className="h-20 w-20 rounded-full object-cover"
                  />
                ) : (
                  <div className="h-20 w-20 rounded-full bg-primary/10 flex items-center justify-center">
                    <UserCircle className="h-12 w-12 text-primary" />
                  </div>
                )}
                <div className="flex-1">
                  <h3 className="text-xl font-semibold">
                    {selectedUser.name || "Unnamed User"}
                  </h3>
                  <p className="text-muted-foreground">{selectedUser.email}</p>
                  {selectedUser.role && <Badge className="mt-2">{selectedUser.role}</Badge>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                {selectedUser.country && (
                  <div>
                    <span className="font-semibold">Country:</span> {selectedUser.country}
                  </div>
                )}
                {selectedUser.state && (
                  <div>
                    <span className="font-semibold">State:</span> {selectedUser.state}
                  </div>
                )}
                {selectedUser.tribe && (
                  <div>
                    <span className="font-semibold">Tribe:</span> {selectedUser.tribe}
                  </div>
                )}
                {selectedUser.village && (
                  <div>
                    <span className="font-semibold">Village:</span> {selectedUser.village}
                  </div>
                )}
              </div>

              {selectedUser.bio && (
                <div>
                  <h4 className="font-semibold mb-2">Bio</h4>
                  <p className="text-sm text-muted-foreground">{selectedUser.bio}</p>
                </div>
              )}

              <div className="text-sm text-muted-foreground">
                Joined: {new Date(selectedUser.createdAt).toLocaleString()}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewDialogOpen(false)}>
              Close
            </Button>
            {selectedUser && (
              <Button onClick={() => {
                setViewDialogOpen(false);
                handleEditUser(selectedUser);
              }}>
                Edit User
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add User Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="max-w-lg">
          <form onSubmit={handleAddUser} className="space-y-4">
            <DialogHeader>
              <DialogTitle>Add user</DialogTitle>
              <DialogDescription>
                Create an account and share the starting password with the person. They can change it with "Forgot password".
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="add-name">Name</Label>
              <Input id="add-name" required maxLength={100} value={addForm.name} onChange={(e) => setAddForm({ ...addForm, name: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-email">Email</Label>
              <Input id="add-email" type="email" required autoComplete="off" value={addForm.email} onChange={(e) => setAddForm({ ...addForm, email: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-role">Role</Label>
              <Select value={addForm.role} onValueChange={(role) => setAddForm({ ...addForm, role })}>
                <SelectTrigger id="add-role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EDITABLE_ROLES.map((role) => <SelectItem key={role} value={role}>{role}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-password">Starting password</Label>
              <PasswordInput
                id="add-password"
                required
                autoComplete="new-password"
                value={addForm.password}
                onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                aria-describedby="add-password-hint"
              />
              <p id="add-password-hint" className={addPasswordError ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
                {addPasswordError || "At least 8 characters, with uppercase, lowercase and a special character."}
              </p>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={actionLoading || !!addPasswordError}>
                {actionLoading ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Creating...</> : "Create user"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit User Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>Update user information and settings</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-name">Name</Label>
                <Input
                  id="edit-name"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-email">Email</Label>
                <Input id="edit-email" type="email" value={selectedUser?.email || ""} readOnly disabled />
                <p className="text-xs text-muted-foreground">The sign-in email can't be changed here.</p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-role">Role</Label>
              <Select
                value={editForm.role}
                onValueChange={(value) => setEditForm({ ...editForm, role: value })}
              >
                <SelectTrigger id="edit-role">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  {[...new Set([...EDITABLE_ROLES, editForm.role].filter(Boolean))].map((role) => (
                    <SelectItem key={role} value={role}>{role}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Country</Label>
                <IdSelect
                  label="Country"
                  optional
                  value={editForm.countryId}
                  name={editForm.country}
                  options={countries}
                  placeholder="Select country"
                  onChange={(countryId, country) =>
                    changeEdit({ countryId, country, stateRegionId: "", state: "", villageId: "", village: "" })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>State / Region</Label>
                <IdSelect
                  label="State / region"
                  optional
                  value={editForm.stateRegionId}
                  name={editForm.state}
                  options={states}
                  disabled={!editForm.countryId}
                  placeholder="Select a country first"
                  onChange={(stateRegionId, state) => changeEdit({ stateRegionId, state, villageId: "", village: "" })}
                />
              </div>
              <div className="space-y-2">
                <Label>Tribe / Community</Label>
                <IdSelect
                  label="Tribe / community"
                  optional
                  value={editForm.tribeId}
                  name={editForm.tribe}
                  options={tribes}
                  placeholder="Select tribe / community"
                  onChange={(tribeId, tribe) => changeEdit({ tribeId, tribe })}
                />
              </div>
              <div className="space-y-2">
                <Label>Village / Town</Label>
                <IdSelect
                  label="Village / town"
                  optional
                  value={editForm.villageId}
                  name={editForm.village}
                  options={villages}
                  disabled={!editForm.stateRegionId}
                  placeholder="Select a state first"
                  onChange={(villageId, village) => changeEdit({ villageId, village })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-bio">Bio</Label>
              <Textarea
                id="edit-bio"
                value={editForm.bio}
                onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setEditDialogOpen(false);
                setSelectedUser(null);
              }}
            >
              Cancel
            </Button>
            <Button onClick={handleUpdateUser} disabled={actionLoading}>
              {actionLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Updating...
                </>
              ) : (
                "Update User"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete User</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this user? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          {selectedUser && (
            <div className="py-4">
              <p className="text-sm">
                <span className="font-semibold">User:</span> {selectedUser.name || "Unnamed"}
              </p>
              <p className="text-sm text-muted-foreground">{selectedUser.email}</p>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setDeleteDialogOpen(false);
                setSelectedUser(null);
              }}
            >
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteUser} disabled={actionLoading}>
              {actionLoading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete User"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Users;
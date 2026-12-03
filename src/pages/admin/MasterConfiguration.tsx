import { FormEvent, useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Database, Loader2, MoreHorizontal, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { adminFetch } from "@/lib/adminAuth";

export type MasterType = "country" | "state" | "village" | "tribe" | "language" | "culturalDomain";

interface MasterEntry {
  _id: string;
  type: MasterType;
  name: string;
  parent: string | null;
  childCount?: number;
  updatedAt: string;
}

const CONFIG: Record<MasterType, {
  title: string;
  singular: string;
  plural: string;
  description: string;
  /** Entries nested under this type: their page and the query parameter that filters it. */
  child?: { title: string; href: string; param: "country" | "state"; singular: string; plural: string };
}> = {
  country: {
    title: "Countries",
    singular: "country",
    plural: "countries",
    description: "The top of the place hierarchy. States and regions are added under a country.",
    child: { title: "States / regions", href: "/admin/masters/states", param: "country", singular: "state", plural: "states" },
  },
  state: {
    title: "States / Regions",
    singular: "state or region",
    plural: "states and regions",
    description: "Each belongs to a country. Villages are added under a state or region.",
    child: { title: "Villages", href: "/admin/masters/villages", param: "state", singular: "village", plural: "villages" },
  },
  village: {
    title: "Villages",
    singular: "village",
    plural: "villages",
    description: "Villages and towns, each within a state or region.",
  },
  tribe: {
    title: "Tribes / Communities",
    singular: "tribe or community",
    plural: "tribes and communities",
    description: "The communities a contribution can belong to.",
  },
  language: {
    title: "Languages",
    singular: "language",
    plural: "languages",
    description: "Languages and dialects used in recorded material.",
  },
  culturalDomain: {
    title: "Cultural Domains",
    singular: "cultural domain",
    plural: "cultural domains",
    description: "Categories of heritage, such as folk song, ritual or oral narrative.",
  },
};

const PAGE_SIZE = 20;
const ALL = "all";
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/** All entries of one type; pass null to skip loading (parent lists a page does not need). */
function useMasterItems(type: MasterType | null) {
  const { toast } = useToast();
  const [items, setItems] = useState<MasterEntry[]>([]);
  const [loading, setLoading] = useState(Boolean(type));

  const reload = useCallback(async () => {
    if (!type) return;
    setLoading(true);
    try {
      setItems((await adminFetch(`/api/admin/masters?type=${type}`)).items);
    } catch (error) {
      toast({ title: `Could not load ${CONFIG[type].plural}`, description: (error as Error).message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [type, toast]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { items, loading, reload };
}

function FilterSelect({ value, onChange, placeholder, allLabel, options }: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  allLabel: string;
  options: MasterEntry[];
}) {
  return (
    <Select value={value || ALL} onValueChange={(next) => onChange(next === ALL ? "" : next)}>
      <SelectTrigger className="w-full sm:w-52" aria-label={placeholder}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="max-h-72">
        <SelectItem value={ALL}>{allLabel}</SelectItem>
        {options.map((option) => (
          <SelectItem key={option._id} value={option._id}>{option.name}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function EntryDialog({ type, entry, open, onClose, onSaved, countries, states, defaults }: {
  type: MasterType;
  /** The entry being renamed; null when adding. */
  entry: MasterEntry | null;
  open: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
  countries: MasterEntry[];
  states: MasterEntry[];
  defaults: { country: string; state: string };
}) {
  const config = CONFIG[type];
  const [name, setName] = useState("");
  const [country, setCountry] = useState("");
  const [state, setState] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError("");
    setName(entry?.name ?? "");
    const stateId = type === "village" ? (entry?.parent ?? defaults.state) : "";
    setState(stateId);
    setCountry(
      type === "state"
        ? (entry?.parent ?? defaults.country)
        : states.find((s) => s._id === stateId)?.parent ?? defaults.country,
    );
  }, [open, entry, type, states, defaults.country, defaults.state]);

  const parent = type === "state" ? country : type === "village" ? state : null;
  const statesInCountry = states.filter((s) => !country || s.parent === country);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Enter a name.");
    if (parent === "") return setError(`Choose a ${type === "state" ? "country" : "state or region"}.`);
    setSaving(true);
    setError("");
    try {
      if (entry) {
        await adminFetch(`/api/admin/masters/${entry._id}`, { method: "PATCH", body: JSON.stringify({ name: name.trim() }) });
        onSaved(`${capitalize(config.singular)} renamed`);
      } else {
        await adminFetch("/api/admin/masters", { method: "POST", body: JSON.stringify({ type, name: name.trim(), parent }) });
        onSaved(`${capitalize(config.singular)} added`);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="space-y-6">
          <DialogHeader>
            <DialogTitle>{entry ? `Edit ${config.singular}` : `Add ${config.singular}`}</DialogTitle>
            <DialogDescription>
              {entry && parent !== null ? "Only the name can be changed. To move it, add it under the new parent instead." : config.description}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {(type === "state" || type === "village") && (
              <div className="space-y-2">
                <Label>Country</Label>
                <Select value={country} onValueChange={(next) => { setCountry(next); setState(""); }} disabled={Boolean(entry)}>
                  <SelectTrigger aria-label="Country">
                    <SelectValue placeholder="Select a country" />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {countries.map((c) => <SelectItem key={c._id} value={c._id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                {countries.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    No countries yet. <Link to="/admin/masters/countries" className="link">Add a country</Link> first.
                  </p>
                )}
              </div>
            )}
            {type === "village" && (
              <div className="space-y-2">
                <Label>State / region</Label>
                <Select value={state} onValueChange={setState} disabled={Boolean(entry) || !country}>
                  <SelectTrigger aria-label="State or region">
                    <SelectValue placeholder={country ? "Select a state or region" : "Select a country first"} />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {statesInCountry.map((s) => <SelectItem key={s._id} value={s._id}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="master-name">Name</Label>
              <Input id="master-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus autoComplete="off" />
            </div>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {entry ? "Save changes" : `Add ${config.singular}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** One master list as a table page: search, parent filters, add/edit dialog and delete. */
export function MasterPage({ type }: { type: MasterType }) {
  const config = CONFIG[type];
  const { toast } = useToast();
  const [params, setParams] = useSearchParams();
  const { items, loading, reload } = useMasterItems(type);
  const countries = useMasterItems(type === "state" || type === "village" ? "country" : null);
  const states = useMasterItems(type === "village" ? "state" : null);

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<{ entry: MasterEntry | null } | null>(null);
  const [toDelete, setToDelete] = useState<MasterEntry | null>(null);

  const countryFilter = params.get("country") ?? "";
  const stateFilter = params.get("state") ?? "";
  const setFilter = (key: "country" | "state", value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === "country") next.delete("state");
    setParams(next, { replace: true });
    setPage(1);
  };

  const nameOf = (list: MasterEntry[], id?: string | null) => list.find((entry) => entry._id === id)?.name ?? "—";
  const countryIdOf = (item: MasterEntry) =>
    type === "state" ? item.parent : type === "village" ? states.items.find((s) => s._id === item.parent)?.parent : null;

  const query = search.trim().toLowerCase();
  const filtered = items.filter(
    (item) =>
      (!query || item.name.toLowerCase().includes(query)) &&
      (!countryFilter || countryIdOf(item) === countryFilter) &&
      (!stateFilter || item.parent === stateFilter),
  );
  const filtering = Boolean(query || countryFilter || stateFilter);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const columnCount = 3 + (type === "state" ? 1 : 0) + (type === "village" ? 2 : 0) + (config.child ? 1 : 0);

  const clearFilters = () => {
    setSearch("");
    setParams(new URLSearchParams(), { replace: true });
    setPage(1);
  };

  const remove = async () => {
    try {
      await adminFetch(`/api/admin/masters/${toDelete._id}`, { method: "DELETE" });
      toast({ title: `${capitalize(config.singular)} deleted`, description: toDelete.name });
      reload();
    } catch (error) {
      toast({ title: "Could not delete", description: (error as Error).message, variant: "destructive" });
    }
  };

  const blockedChildren = toDelete?.childCount ?? 0;

  return (
    <div>
      <PageHeader
        eyebrow="Master & Configuration"
        title={config.title}
        description={config.description}
        actions={
          <Button onClick={() => setDialog({ entry: null })}>
            <Plus className="mr-2 h-4 w-4" />
            Add {config.singular}
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder={`Search ${config.plural}`}
            aria-label={`Search ${config.plural}`}
            className="pl-9"
          />
        </div>
        {(type === "state" || type === "village") && (
          <FilterSelect
            value={countryFilter}
            onChange={(value) => setFilter("country", value)}
            placeholder="Country"
            allLabel="All countries"
            options={countries.items}
          />
        )}
        {type === "village" && (
          <FilterSelect
            value={stateFilter}
            onChange={(value) => setFilter("state", value)}
            placeholder="State / region"
            allLabel="All states and regions"
            options={states.items.filter((s) => !countryFilter || s.parent === countryFilter)}
          />
        )}
        {filtering && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            <X className="mr-1 h-4 w-4" />
            Clear
          </Button>
        )}
        <p className="text-sm text-muted-foreground sm:ml-auto">
          {loading ? "Loading…" : `${filtered.length} ${filtered.length === 1 ? config.singular : config.plural}`}
        </p>
      </div>

      <div className="overflow-hidden rounded-sm border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/40 hover:bg-muted/40">
              <TableHead>Name</TableHead>
              {type === "village" && <TableHead>State / region</TableHead>}
              {(type === "state" || type === "village") && <TableHead>Country</TableHead>}
              {config.child && <TableHead className="text-right">{config.child.title}</TableHead>}
              <TableHead>Last updated</TableHead>
              <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={columnCount} className="h-40 text-center">
                  <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" aria-label="Loading" />
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={columnCount} className="h-56 text-center">
                  <Database className="mx-auto mb-3 h-8 w-8 text-muted-foreground/50" aria-hidden="true" />
                  {filtering ? (
                    <>
                      <p className="font-medium">No {config.plural} match these filters</p>
                      <Button variant="link" onClick={clearFilters}>Clear filters</Button>
                    </>
                  ) : (
                    <>
                      <p className="font-medium">No {config.plural} yet</p>
                      <p className="mb-4 text-sm text-muted-foreground">Add the first one to make it available to contributors.</p>
                      <Button variant="outline" onClick={() => setDialog({ entry: null })}>
                        <Plus className="mr-2 h-4 w-4" />
                        Add {config.singular}
                      </Button>
                    </>
                  )}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((item) => (
                <TableRow key={item._id}>
                  <TableCell className="font-medium">{item.name}</TableCell>
                  {type === "village" && <TableCell>{nameOf(states.items, item.parent)}</TableCell>}
                  {(type === "state" || type === "village") && (
                    <TableCell>{nameOf(countries.items, countryIdOf(item))}</TableCell>
                  )}
                  {config.child && (
                    <TableCell className="text-right tabular-nums">
                      <Link to={`${config.child.href}?${config.child.param}=${item._id}`} className="link">
                        {item.childCount ?? 0}
                      </Link>
                    </TableCell>
                  )}
                  <TableCell className="text-muted-foreground">{formatDate(item.updatedAt)}</TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" aria-label={`Actions for ${item.name}`}>
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => setDialog({ entry: item })}>
                          <Pencil className="mr-2 h-4 w-4" />
                          Edit
                        </DropdownMenuItem>
                        {config.child && (
                          <DropdownMenuItem asChild>
                            <Link to={`${config.child.href}?${config.child.param}=${item._id}`}>
                              <Database className="mr-2 h-4 w-4" />
                              View {config.child.plural}
                            </Link>
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => setToDelete(item)} className="text-destructive focus:text-destructive">
                          <Trash2 className="mr-2 h-4 w-4" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {filtered.length > PAGE_SIZE && (
        <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
          <p>
            Showing {(current - 1) * PAGE_SIZE + 1}–{Math.min(current * PAGE_SIZE, filtered.length)} of {filtered.length}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={current === pageCount} onClick={() => setPage(current + 1)}>Next</Button>
          </div>
        </div>
      )}

      <EntryDialog
        type={type}
        entry={dialog?.entry ?? null}
        open={dialog !== null}
        onClose={() => setDialog(null)}
        onSaved={(message) => {
          setDialog(null);
          toast({ title: message });
          reload();
        }}
        countries={countries.items}
        states={states.items}
        defaults={{ country: countryFilter, state: stateFilter }}
      />

      <AlertDialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {blockedChildren ? `“${toDelete?.name}” can’t be deleted yet` : `Delete “${toDelete?.name}”?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {blockedChildren && config.child
                ? `It still has ${blockedChildren} ${blockedChildren === 1 ? config.child.singular : config.child.plural}. Delete those first.`
                : "Existing submissions keep the text they were saved with. This cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{blockedChildren ? "Close" : "Cancel"}</AlertDialogCancel>
            {!blockedChildren && (
              <AlertDialogAction onClick={remove} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                Delete
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

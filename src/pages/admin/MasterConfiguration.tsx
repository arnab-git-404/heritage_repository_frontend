import { FormEvent, useCallback, useEffect, useState } from "react";
import { Check, ChevronRight, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { adminFetch } from "@/lib/adminAuth";
import { cn } from "@/lib/utils";

type MasterType = "country" | "state" | "village" | "tribe" | "language" | "culturalDomain";

interface MasterEntry {
  _id: string;
  type: MasterType;
  name: string;
  parent: string | null;
}

/** Add, rename and delete the entries of one master type (under `parent`, for states and villages). */
function MasterList({ type, title, description, parent, selectedId, onSelect }: {
  type: MasterType;
  title: string;
  description?: string;
  parent?: MasterEntry;
  selectedId?: string;
  /** Makes rows selectable, to show their children in the next list. */
  onSelect?: (entry: MasterEntry | null) => void;
}) {
  const { toast } = useToast();
  const [items, setItems] = useState<MasterEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [toDelete, setToDelete] = useState<MasterEntry | null>(null);
  const parentId = parent?._id;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ type });
      if (parentId) params.set("parent", parentId);
      setItems((await adminFetch(`/api/admin/masters?${params}`)).items);
    } catch (error) {
      toast({ title: `Could not load ${title.toLowerCase()}`, description: (error as Error).message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [type, parentId, title, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (request: () => Promise<void>) => {
    setBusy(true);
    try {
      await request();
      await load();
    } catch (error) {
      toast({ title: "Could not save", description: (error as Error).message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    save(async () => {
      await adminFetch("/api/admin/masters", {
        method: "POST",
        body: JSON.stringify({ type, name: newName.trim(), parent: parentId ?? null }),
      });
      setNewName("");
    });
  };

  const rename = () => {
    if (!editing?.name.trim()) return;
    save(async () => {
      const { item } = await adminFetch(`/api/admin/masters/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({ name: editing.name.trim() }),
      });
      if (item._id === selectedId) onSelect?.(item);
      setEditing(null);
    });
  };

  const remove = () =>
    save(async () => {
      await adminFetch(`/api/admin/masters/${toDelete._id}`, { method: "DELETE" });
      if (toDelete._id === selectedId) onSelect?.(null);
      setToDelete(null);
    });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
        <CardDescription>{description ?? `${items.length} ${items.length === 1 ? "entry" : "entries"}`}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={add} className="flex gap-2">
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Add new…"
            maxLength={120}
            aria-label={`New ${title.toLowerCase()} entry`}
          />
          <Button type="submit" disabled={busy || !newName.trim()}>
            <Plus className="h-4 w-4 mr-1" />
            Add
          </Button>
        </form>

        {loading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : items.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Nothing added yet.</p>
        ) : (
          <ul className="max-h-[28rem] divide-y overflow-y-auto border rounded-sm">
            {items.map((item) =>
              editing?.id === item._id ? (
                <li key={item._id} className="flex items-center gap-2 p-2">
                  <Input
                    autoFocus
                    value={editing.name}
                    maxLength={120}
                    aria-label={`Rename ${item.name}`}
                    onChange={(e) => setEditing({ id: item._id, name: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") rename();
                      if (e.key === "Escape") setEditing(null);
                    }}
                  />
                  <Button size="icon" variant="ghost" onClick={rename} disabled={busy} aria-label="Save name">
                    <Check className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => setEditing(null)} aria-label="Cancel rename">
                    <X className="h-4 w-4" />
                  </Button>
                </li>
              ) : (
                <li key={item._id} className={cn("flex items-center gap-1 pr-2", item._id === selectedId && "bg-primary/10")}>
                  {onSelect ? (
                    <button
                      type="button"
                      onClick={() => onSelect(item)}
                      aria-pressed={item._id === selectedId}
                      className="flex flex-1 items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-muted/60"
                    >
                      {item.name}
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </button>
                  ) : (
                    <span className="flex-1 px-3 py-2.5 text-sm">{item.name}</span>
                  )}
                  <Button size="icon" variant="ghost" onClick={() => setEditing({ id: item._id, name: item.name })} aria-label={`Rename ${item.name}`}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => setToDelete(item)} aria-label={`Delete ${item.name}`}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </li>
              ),
            )}
          </ul>
        )}
      </CardContent>

      <AlertDialog open={!!toDelete} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{toDelete?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              Existing submissions keep their text. Entries listed under this one must be deleted first.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={remove} disabled={busy} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

function Placeholder({ children }: { children: string }) {
  return (
    <div className="flex min-h-[10rem] items-center justify-center rounded-sm border border-dashed p-6 text-center text-sm text-muted-foreground">
      {children}
    </div>
  );
}

const EYEBROW = "Master Configuration";

export function PlacesMaster() {
  const [country, setCountry] = useState<MasterEntry | null>(null);
  const [state, setState] = useState<MasterEntry | null>(null);

  return (
    <div>
      <PageHeader
        eyebrow={EYEBROW}
        title="Places"
        description="Countries, their states and regions, and the villages within them. Select a row to manage what sits under it."
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <MasterList
          type="country"
          title="Countries"
          selectedId={country?._id}
          onSelect={(next) => {
            if (next?._id !== country?._id) setState(null);
            setCountry(next);
          }}
        />
        {country ? (
          <MasterList
            key={country._id}
            type="state"
            title={`States / regions of ${country.name}`}
            parent={country}
            selectedId={state?._id}
            onSelect={setState}
          />
        ) : (
          <Placeholder>Select a country to manage its states and regions.</Placeholder>
        )}
        {state ? (
          <MasterList key={state._id} type="village" title={`Villages in ${state.name}`} parent={state} />
        ) : (
          <Placeholder>Select a state or region to manage its villages.</Placeholder>
        )}
      </div>
    </div>
  );
}

/** A flat master list on its own page (tribes, languages, cultural domains). */
export function SimpleMaster({ type, title, description }: { type: MasterType; title: string; description: string }) {
  return (
    <div>
      <PageHeader eyebrow={EYEBROW} title={title} description={description} />
      <div className="max-w-xl">
        <MasterList type={type} title={title} />
      </div>
    </div>
  );
}

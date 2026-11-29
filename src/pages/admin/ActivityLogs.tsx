import { useEffect, useState, type FormEvent } from "react";
import { ChevronDown, RefreshCw, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { ActivityLog, ActivityLogPage } from "@/types/ActivityLog";

const emptyFilters = { q: "", method: "", outcome: "", action: "", statusCode: "", actorId: "", from: "", to: "", limit: "30" };
const methods = ["POST", "PUT", "PATCH", "DELETE"];
const fallbackActions = ["LOGIN", "LOGOUT", "REGISTER", "FORGOT_PASSWORD", "RESET_PASSWORD", "REFRESH_TOKEN", "CREATE", "UPDATE", "DELETE", "UPLOAD", "DOWNLOAD", "VIEW", "APPROVE", "REJECT", "REQUEST"];
const outcomes = { success: "Success", client_error: "Client error", server_error: "Server error", aborted: "Aborted" };
const payloadTabs = [["requestBody", "Request Body"], ["queryParams", "Query Params"], ["requestHeaders", "Request Headers"], ["responseBody", "Response"], ["userAgent", "User Agent"]] as const;
const selectClass = "h-11 w-full appearance-none rounded-xl border border-input bg-background pl-3 pr-9 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const actorName = (log: ActivityLog) => log.actorName || log.actorId?.name || (log.actorType === "user" ? "Deleted account" : "Anonymous");
const identifier = (log: ActivityLog) => log.actorIdentifier || log.actorId?._id || "";
const formatTime = (value: string) => new Date(value).toLocaleString("en-GB", {
  day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true,
}).replace(/\//g, "-").replace(",", "");

async function fetchActivity(path: string, signal: AbortSignal) {
  const token = localStorage.getItem("adminToken") || localStorage.getItem("auth_token");
  const origin = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "");
  const response = await fetch(`${origin}/api/admin/activity-logs${path}`, {
    headers: { Authorization: `Bearer ${token}` }, signal,
  });
  const result = await response.json();
  if (response.status === 403) throw new Error("Your account does not have permission to view activity logs.");
  if (response.status === 401) throw new Error("Your session has expired. Please sign in again.");
  if (!response.ok) throw new Error(result.errors?.[0]?.msg || "Unable to load activity logs.");
  return result;
}

export default function ActivityLogs() {
  const [draft, setDraft] = useState(emptyFilters);
  const [filters, setFilters] = useState(emptyFilters);
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [data, setData] = useState<ActivityLogPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [selected, setSelected] = useState<ActivityLog | null>(null);
  const [detail, setDetail] = useState<ActivityLog | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [detailRefresh, setDetailRefresh] = useState(0);
  const [activeTab, setActiveTab] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    const query = new URLSearchParams({ page: String(page), limit: filters.limit });
    for (const key of ["q", "method", "outcome", "action", "statusCode", "actorId"] as const) {
      if (filters[key].trim()) query.set(key, filters[key].trim());
    }
    if (filters.from) query.set("from", new Date(`${filters.from}T00:00:00`).toISOString());
    if (filters.to) query.set("to", new Date(`${filters.to}T23:59:59.999`).toISOString());
    fetchActivity(`?${query}`, controller.signal)
      .then(result => { if (!controller.signal.aborted) setData(result); })
      .catch(cause => { if (!controller.signal.aborted) { setData(null); setError(cause.message); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [filters, page, refresh]);

  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    setDetail(null);
    setDetailError("");
    setDetailLoading(true);
    fetchActivity(`/${selected._id}`, controller.signal)
      .then(result => { if (!controller.signal.aborted) setDetail(result); })
      .catch(cause => { if (!controller.signal.aborted) setDetailError(cause.message); })
      .finally(() => { if (!controller.signal.aborted) setDetailLoading(false); });
    return () => controller.abort();
  }, [selected, detailRefresh]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.from && draft.to && draft.from > draft.to) {
      setFormError("The start date must be on or before the end date.");
      return;
    }
    setFormError("");
    setPage(1);
    setFilters({ ...draft });
  }

  function resetFilters() {
    setDraft(emptyFilters);
    setFilters(emptyFilters);
    setPage(1);
    setFormError("");
  }

  const loadedSuccess = data?.items.filter(log => log.outcome === "success").length || 0;
  const summary = data?.summary || { totalLogs: data?.total || 0, loadedSuccess, loadedFailed: (data?.items.length || 0) - loadedSuccess, loadedRows: data?.items.length || 0 };
  const current = detail || selected;
  const metadata = current ? [
    ["Time", formatTime(current.startedAt || current.createdAt)],
    ["User", `${identifier(current) || actorName(current)} (${current.actorRole || "-"})`],
    ["Action", `${current.action || "REQUEST"} / ${current.method}`],
    ["Status", `${current.statusCode} ${outcomes[current.outcome]}`],
    ["Duration", `${current.durationMs} ms`], ["IP Address", current.ipAddress || "-"],
    ["Forwarded For", current.forwardedFor || "-"], ["Browser", current.browser || "Unknown"],
    ["OS", current.os || "Unknown"], ["Device", current.device || "Unknown"],
    ["Origin", current.origin || "-"], ["Referrer", current.referrer || "-"],
  ] : [];

  return (
    <div className="min-w-0 space-y-5">
      <div><h1 className="text-3xl font-heading font-bold">Activity logs</h1><p className="mt-2 text-muted-foreground">Inspect POST, PUT, PATCH, and DELETE requests across the repository.</p></div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-live="polite">
        {[
          ["Total logs", summary.totalLogs, "border-l-indigo-500"], ["Loaded success", summary.loadedSuccess, "border-l-emerald-600"],
          ["Loaded failed", summary.loadedFailed, "border-l-red-600"], ["Loaded rows", summary.loadedRows, "border-l-indigo-500"],
        ].map(([label, value, color]) => <div key={label} className={`rounded-xl border border-l-4 bg-card px-6 py-5 shadow-sm ${color}`}>
          <p className="text-3xl font-bold">{loading ? "-" : Number(value).toLocaleString()}</p><p className="mt-1 text-sm font-semibold uppercase text-muted-foreground">{label}</p>
        </div>)}
      </div>

      <form onSubmit={applyFilters} className="space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Input aria-label="Search activity" className="h-11 min-w-[220px] flex-1 rounded-xl bg-card" placeholder="Search user, endpoint, IP, browser..." maxLength={200} value={draft.q} onChange={e => setDraft({ ...draft, q: e.target.value })} />
          {([
            ["method", "All Methods", methods.map(value => [value, value])],
            ["outcome", "All Status", Object.entries(outcomes)],
            ["action", "All Actions", (data?.actions || fallbackActions).map(value => [value, value.replace(/_/g, " ")])],
          ] as ["method" | "outcome" | "action", string, string[][]][]).map(([key, label, options]) => <div key={key} className="relative w-full sm:w-40">
            <select aria-label={label} className={selectClass} value={draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.value })}>
              <option value="">{label}</option>{options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            </select><ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-muted-foreground" />
          </div>)}
          <Button type="submit" className="h-11 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700">Apply</Button>
          <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={() => { setDraft({ ...draft, q: "" }); setFilters({ ...filters, q: "" }); setPage(1); }}>Clear</Button>
          <Button type="button" variant="outline" className="h-11 rounded-xl" onClick={() => setRefresh(value => value + 1)} disabled={loading}><RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />Refresh</Button>
          <Button type="button" variant="outline" className="h-11 rounded-xl border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-200" onClick={resetFilters}><RotateCcw className="mr-2 h-4 w-4" />Clear filters</Button>
        </div>
        <details className="rounded-xl border bg-card px-4 py-3">
          <summary className="cursor-pointer text-sm font-medium text-muted-foreground">More filters</summary>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <div className="space-y-2"><Label htmlFor="activity-from">From</Label><Input id="activity-from" type="date" value={draft.from} onChange={e => setDraft({ ...draft, from: e.target.value })} /></div>
            <div className="space-y-2"><Label htmlFor="activity-to">To</Label><Input id="activity-to" type="date" value={draft.to} onChange={e => setDraft({ ...draft, to: e.target.value })} /></div>
            <div className="space-y-2"><Label htmlFor="activity-status">HTTP status</Label><Input id="activity-status" type="number" min={100} max={599} step={1} placeholder="Any status" value={draft.statusCode} onChange={e => setDraft({ ...draft, statusCode: e.target.value })} /></div>
            <div className="space-y-2"><Label htmlFor="activity-user">User ID</Label><Input id="activity-user" placeholder="Any user" pattern="[a-fA-F0-9]{24}" title="Enter a 24-character user ID" value={draft.actorId} onChange={e => setDraft({ ...draft, actorId: e.target.value })} /></div>
            <div className="space-y-2"><Label htmlFor="activity-limit">Rows per page</Label><div className="relative"><select id="activity-limit" className={selectClass} value={draft.limit} onChange={e => setDraft({ ...draft, limit: e.target.value })}>{[10, 25, 30, 50, 100].map(limit => <option key={limit}>{limit}</option>)}</select><ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-muted-foreground" /></div></div>
          </div>
        </details>
        {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
      </form>

      <section className="overflow-hidden rounded-2xl border bg-card shadow-sm" aria-label="API activity" aria-busy={loading}>
        {error ? <div role="alert" className="space-y-3 p-8 text-center"><p className="text-destructive">{error}</p><Button variant="outline" onClick={() => setRefresh(value => value + 1)}>Try again</Button></div> : <div className="max-h-[65vh] overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 z-10 bg-muted text-muted-foreground"><tr>{["Time", "User", "Action", "Endpoint", "Client", "Status"].map(column => <th key={column} scope="col" className="whitespace-nowrap px-5 py-4 text-sm font-semibold uppercase">{column}</th>)}</tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={6} className="p-12 text-center text-muted-foreground">Loading activity logs...</td></tr>
                : !data?.items.length ? <tr><td colSpan={6} className="p-12 text-center text-muted-foreground">No requests found. Change your filters or refresh after using the system.</td></tr>
                : data.items.map(log => <tr key={log._id} className="border-t hover:bg-muted/30">
                  <td className="whitespace-nowrap px-5 py-5 text-muted-foreground"><time dateTime={log.startedAt || log.createdAt}>{formatTime(log.startedAt || log.createdAt)}</time></td>
                  <td className="px-5 py-5"><p className="max-w-[200px] truncate font-semibold" title={identifier(log)}>{identifier(log) || actorName(log)}</p><p className="mt-1 text-muted-foreground">{log.actorType === "user" ? `${actorName(log)}${log.actorRole ? ` / ${log.actorRole}` : ""}` : "-"}</p></td>
                  <td className="px-5 py-5"><span className={`mr-2 inline-block rounded-md px-2 py-1 text-xs font-bold ${log.method === "PUT" || log.method === "PATCH" ? "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-200" : log.method === "DELETE" ? "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200"}`}>{log.method}</span><span className="font-semibold">{log.action || "REQUEST"}</span></td>
                  <td className="max-w-sm px-5 py-5"><button type="button" className="break-all text-left font-medium hover:text-indigo-600 hover:underline focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => { setDetail(null); setActiveTab(""); setSelected(log); }} aria-label={`View details for ${log.method} ${log.path}`}>{log.path}</button></td>
                  <td className="whitespace-nowrap px-5 py-5"><p className="font-semibold">{log.ipAddress || "-"}</p><p className="mt-1 text-muted-foreground">{log.browser || "Unknown"} / {log.os || "Unknown"} / {log.device || "Unknown"}</p></td>
                  <td className="whitespace-nowrap px-5 py-5"><span className={`rounded-full px-3 py-1 text-xs font-bold uppercase ${log.outcome === "success" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200" : "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200"}`}>{log.statusCode} {outcomes[log.outcome]}</span><p className="mt-2 text-muted-foreground">{log.durationMs.toLocaleString()} ms</p></td>
                </tr>)}
            </tbody>
          </table>
        </div>}
        {data && !error && <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-4"><p className="text-sm text-muted-foreground">{data.total.toLocaleString()} matching requests · Page {data.page} of {data.totalPages} · Local timezone</p><div className="flex gap-2"><Button variant="outline" size="sm" disabled={loading || page === 1} onClick={() => setPage(value => value - 1)}>Previous</Button><Button variant="outline" size="sm" disabled={loading || page >= data.totalPages} onClick={() => setPage(value => value + 1)}>Next</Button></div></div>}
      </section>

      <Dialog open={!!selected} onOpenChange={open => { if (!open) { setSelected(null); setDetail(null); } }}>
        <DialogContent className="max-h-[90vh] w-[96vw] max-w-6xl gap-0 overflow-y-auto rounded-2xl p-0 [&>button]:hidden">
          <div className="flex items-start justify-between gap-4 border-b px-6 py-5"><DialogHeader><DialogTitle className="text-2xl font-bold">Activity Details</DialogTitle><DialogDescription className="break-all">{current?.path}</DialogDescription></DialogHeader><DialogClose asChild><Button variant="outline">Close</Button></DialogClose></div>
          <div className="space-y-4 p-6">
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{metadata.map(([label, value]) => <div key={label} className="rounded-xl border bg-muted/30 px-4 py-3"><dt className="mb-1 text-sm font-bold uppercase text-muted-foreground">{label}</dt><dd className="break-all font-semibold">{value}</dd></div>)}</dl>
            <p className="break-all text-sm text-muted-foreground">Request ID: {current?.requestId}</p>
            {detailError && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">{detailError}<Button size="sm" variant="outline" onClick={() => setDetailRefresh(value => value + 1)}>Retry details</Button></div>}
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="h-auto flex-wrap justify-start gap-3 bg-transparent p-0">{payloadTabs.map(([key, label]) => <TabsTrigger key={key} value={key} className="rounded-xl border px-4 py-3 data-[state=active]:bg-indigo-50 data-[state=active]:text-indigo-700 dark:data-[state=active]:bg-indigo-950 dark:data-[state=active]:text-indigo-200">{label}</TabsTrigger>)}</TabsList>
              {payloadTabs.map(([key]) => <TabsContent key={key} value={key} className="mt-4">
                {detailLoading ? <p role="status" className="text-sm text-muted-foreground">Loading details...</p> : detailError ? <p className="text-sm text-muted-foreground">Request details could not be loaded.</p> : <>
                  {key !== "userAgent" && detail?.captureTruncated?.[key] && <p className="mb-2 text-sm text-muted-foreground">This snapshot was shortened to fit the capture limit.</p>}
                  <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-xl border bg-muted/30 p-4 text-sm">{detail?.[key] == null || detail[key] === "" ? "Not captured for this request. Older logs contain metadata only." : typeof detail[key] === "string" ? String(detail[key]) : JSON.stringify(detail[key], null, 2)}</pre>
                </>}
              </TabsContent>)}
            </Tabs>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

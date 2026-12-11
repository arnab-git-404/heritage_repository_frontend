import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CheckCircle2, Clock, Loader2, RefreshCw, XCircle } from "lucide-react";
import { getAdminToken } from "@/lib/adminAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import PageHeader from "@/components/PageHeader";
import { ChartView, Panel, Segmented } from "@/components/admin/charts";
import { sections } from "@/layouts/adminNav";
import { MASTER_ROUTES } from "@/pages/admin/MasterConfiguration";
import type { DashboardData } from "@/types/DashboardStats";

const API_URL = import.meta.env.VITE_API_URL || "";

// Fixed status colours; each is always paired with an icon and a label.
const GOOD = "#0aac23";
const WARNING = "#fbb315";
const CRITICAL = "#dc3c3d";
const STATUSES = [
  { key: "approved", label: "Approved", color: GOOD, icon: CheckCircle2, href: "/admin/approved" },
  { key: "pending", label: "Pending", color: WARNING, icon: Clock, href: "/admin/pending" },
  { key: "rejected", label: "Rejected", color: CRITICAL, icon: XCircle, href: "/admin/rejected" },
] as const;

type Range = "30d" | "6m" | "12m";
const RANGES: [Range, string][] = [["30d", "30 days"], ["6m", "6 months"], ["12m", "12 months"]];

type Dimension = keyof DashboardData["breakdowns"];
const DIMENSIONS: [Dimension, string][] = [
  ["contentFileType", "Type"],
  ["culturalDomain", "Domain"],
  ["accessTier", "Access"],
  ["country", "Country"],
  ["tribe", "Tribe"],
  ["language", "Language"],
];

const statusVariant = (status: string): "success" | "destructive" | "warning" =>
  status === "approved" ? "success" : status === "rejected" ? "destructive" : "warning";

const fmt = (n?: number) => (n || 0).toLocaleString();
const date = (d: string) => new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
// Periods arrive as UTC "YYYY-MM" or "YYYY-MM-DD"; format them in UTC so they do not shift a day.
const month = (p: string) => new Date(`${p}-01`).toLocaleDateString(undefined, { month: "short", year: "2-digit", timeZone: "UTC" });
const day = (p: string) => new Date(p).toLocaleDateString(undefined, { day: "2-digit", month: "short", timeZone: "UTC" });

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [range, setRange] = useState<Range>("30d");
  const [dimension, setDimension] = useState<Dimension>("contentFileType");
  const [topBy, setTopBy] = useState<"views" | "downloads">("views");

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_URL}/api/admin/dashboard`, { headers: { Authorization: `Bearer ${getAdminToken()}` } });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body?.errors?.[0]?.msg || "Failed to load the dashboard");
      setData(body);
    } catch (caught) {
      setError((caught as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  return (
    <div>
      <PageHeader
        eyebrow="Admin console"
        title="Dashboard"
        description="The whole repository at a glance: review work, publications, people, activity and every module."
        actions={
          <Button variant="outline" size="sm" onClick={fetchDashboard} disabled={loading}>
            <RefreshCw className={loading ? "animate-spin" : ""} /> Refresh
          </Button>
        }
      />

      {error && (
        <p role="alert" className="mb-8 border-l-2 border-destructive bg-destructive/5 px-4 py-3 text-destructive">
          {error}
        </p>
      )}

      {loading && !data && (
        <div role="status" className="flex items-center gap-3 py-16 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading statistics…
        </div>
      )}

      {data && render(data)}
    </div>
  );

  function render({ stats, totals, ...d }: DashboardData) {
    const waiting = stats.pendingSubmissions + stats.amendmentRequests;
    const decided = stats.approvedSubmissions + stats.rejectedSubmissions;
    const tiles = [
      { label: "Awaiting review", value: fmt(stats.pendingSubmissions), href: "/admin/pending" },
      { label: "Amendments waiting", value: fmt(stats.amendmentRequests), href: "/admin/amendments" },
      { label: "Published records", value: fmt(stats.approvedSubmissions), href: "/admin/approved" },
      { label: "Rejected", value: fmt(stats.rejectedSubmissions), href: "/admin/rejected" },
      { label: "Registered people", value: fmt(stats.totalUsers), href: "/admin/users" },
      { label: "Approval rate", value: decided ? `${Math.round((stats.approvedSubmissions / decided) * 100)}%` : "—" },
      { label: "Views", value: fmt(stats.totalViews) },
      { label: "Downloads", value: fmt(stats.totalDownloads) },
    ];

    const moduleCounts: Record<string, number> = {
      "/admin/pending": stats.pendingSubmissions,
      "/admin/amendments": totals.amendments,
      "/admin/approved": stats.approvedSubmissions,
      "/admin/rejected": stats.rejectedSubmissions,
      "/admin/users": stats.totalUsers,
      "/admin/roles": totals.roles,
      ...Object.fromEntries(MASTER_ROUTES.map(([path, type]) => [`/admin/masters/${path}`, d.masterCounts[type] || 0])),
    };
    // Every sidebar page except this one; a group contributes its sub-pages.
    const modules = sections
      .flatMap((section) => section.items.flatMap((item) => ("children" in item ? item.children : [item])))
      .filter((item) => item.href !== "/admin");

    const topRecords = topBy === "views" ? d.mostViewed : d.mostDownloaded;
    const statusCounts = [stats.approvedSubmissions, stats.pendingSubmissions, stats.rejectedSubmissions];
    const series = (rows: DashboardData["usersByMonth"], key: string) => rows.map((row) => Number(row[key]));
    const sum = (values: number[]) => values.reduce((total, n) => total + n, 0);
    const daily = range === "30d";
    // `?? []`: a backend not yet restarted has no daily figures, which must not blank the page.
    const trend = daily
      ? (d.submissionsByDay ?? []).map((row) => ({ label: day(row.period), count: Number(row.submissions) }))
      : d.submissionsByMonth.slice(range === "6m" ? -6 : -12).map((row) => ({
          label: month(row.period),
          count: Number(row.approved) + Number(row.pending) + Number(row.rejected),
        }));
    // The master lists, labelled and ordered as they are in the sidebar.
    const masters = modules.filter((item) => item.href.startsWith("/admin/masters/"));

    return (
      <div className="space-y-6">
        {waiting > 0 && (
          <section className="flex flex-col gap-4 bg-secondary px-6 py-6 text-secondary-foreground md:flex-row md:items-center md:justify-between md:px-8">
            <div>
              <p className="eyebrow text-secondary-foreground/60">Review queue</p>
              <p className="mt-1 font-display text-3xl font-medium">
                {waiting} {waiting === 1 ? "item needs" : "items need"} your attention.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {!!stats.pendingSubmissions && (
                <Button asChild className="bg-secondary-foreground text-secondary hover:bg-primary hover:text-primary-foreground">
                  <Link to="/admin/pending">Review submissions <ArrowRight /></Link>
                </Button>
              )}
              {!!stats.amendmentRequests && (
                <Button asChild variant="outline" className="border-secondary-foreground/50 text-secondary-foreground hover:bg-secondary-foreground hover:text-secondary">
                  <Link to="/admin/amendments">Review amendments</Link>
                </Button>
              )}
            </div>
          </section>
        )}

        <dl className="grid grid-cols-2 border-l border-t lg:grid-cols-4">
          {tiles.map(({ label, value, href }) => {
            const body = (
              <>
                <dt className="eyebrow">{label}</dt>
                <dd className="mt-3 font-display text-4xl font-medium leading-none">{value}</dd>
              </>
            );
            return (
              <div key={label} className="border-b border-r">
                {href
                  ? <Link to={href} className="block h-full p-5 transition-colors hover:bg-muted/60">{body}</Link>
                  : <div className="h-full p-5">{body}</div>}
              </div>
            );
          })}
        </dl>

        <div className="grid gap-6 xl:grid-cols-3">
          <Panel
            tag="Trend"
            title={daily ? "Submissions by day" : "Submissions by month"}
            total={sum(trend.map((point) => point.count))}
            className="xl:col-span-2"
            actions={<Segmented<Range> label="Time range" value={range} onChange={setRange} options={RANGES} />}
          >
            <ChartView
              type="line"
              title={daily ? "Submissions by day" : "Submissions by month"}
              empty="No submissions in this period."
              labels={trend.map((point) => point.label)}
              datasets={[{ label: "Submissions", data: trend.map((point) => point.count) }]}
              height={300}
            />
          </Panel>
          <Panel tag="Status" title="Submissions by status" accent="#f2a600" total={sum(statusCounts)}>
            <ChartView
              type="doughnut"
              legend={false}
              title="Submissions by status"
              empty="No submissions yet."
              labels={STATUSES.map((status) => status.label)}
              datasets={[{ label: "Submissions", data: statusCounts, colors: STATUSES.map((status) => status.color) }]}
              onSelect={(i) => navigate(STATUSES[i].href)}
            />
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {STATUSES.map(({ label, href, color, icon: Icon }, i) => (
                <li key={href}>
                  <Link to={href} className="link inline-flex items-center gap-1.5">
                    <Icon className="h-3.5 w-3.5" style={{ color }} aria-hidden="true" /> {label} {fmt(statusCounts[i])}
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <div className="grid gap-6 xl:grid-cols-3">
          <Panel
            tag="Breakdown"
            accent="#6a4ce2"
            title="What is in the archive"
            className="xl:col-span-2"
            actions={<Segmented<Dimension> label="Group submissions by" value={dimension} onChange={setDimension} options={DIMENSIONS} />}
          >
            <ChartView
              type="bar"
              horizontal
              title="Submissions grouped"
              empty="No submissions yet."
              labels={d.breakdowns[dimension].map((row) => row.name)}
              datasets={[{ label: "Submissions", color: "primary", data: d.breakdowns[dimension].map((row) => row.count) }]}
              height={300}
            />
          </Panel>
          <Panel tag="People" title="People by role" accent="#00b894" total={stats.totalUsers} actions={<Link to="/admin/roles" className="link text-sm">Manage roles</Link>}>
            <ChartView
              type="doughnut"
              title="People by role"
              empty="No users yet."
              labels={d.usersByRole.map((row) => row.name)}
              datasets={[{ label: "People", data: d.usersByRole.map((row) => row.count) }]}
              onSelect={() => navigate("/admin/users")}
              height={300}
            />
          </Panel>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <Panel tag="Trend" title="New people per month" total={sum(series(d.usersByMonth, "people"))} actions={<Link to="/admin/users" className="link text-sm">All users</Link>}>
            <ChartView
              type="line"
              title="New people per month"
              empty="Nobody joined in the last 12 months."
              labels={d.usersByMonth.map((row) => month(row.period))}
              datasets={[{ label: "New people", data: series(d.usersByMonth, "people") }]}
            />
          </Panel>
          <Panel tag="Activity" title="Activity, last 30 days" accent="#f47230" total={sum(series(d.activityByDay, "success")) + sum(series(d.activityByDay, "failed"))} actions={<Link to="/admin/activity-logs" className="link text-sm">Activity logs</Link>}>
            <ChartView
              type="line"
              title="Activity per day, last 30 days"
              empty="No activity in the last 30 days."
              labels={d.activityByDay.map((row) => day(row.period))}
              datasets={[
                { label: "Succeeded", color: GOOD, data: series(d.activityByDay, "success") },
                { label: "Failed", color: CRITICAL, data: series(d.activityByDay, "failed") },
              ]}
              onSelect={() => navigate("/admin/activity-logs")}
            />
          </Panel>
        </div>

        <div className="grid gap-6 xl:grid-cols-3">
          <Panel tag="Configuration" title="Master data entries" accent="#00b894" total={sum(masters.map((item) => moduleCounts[item.href]))} className="xl:col-span-2">
            <ChartView
              type="bar"
              horizontal
              title="Entries in each master list"
              empty="No master data yet."
              labels={masters.map((item) => item.title)}
              datasets={[{ label: "Entries", color: "primary", data: masters.map((item) => moduleCounts[item.href]) }]}
              onSelect={(i) => navigate(masters[i].href)}
              height={340}
            />
          </Panel>
          <Panel
            tag="Ranking"
            accent="#6a4ce2"
            title="Top records"
            actions={<Segmented<"views" | "downloads"> label="Rank records by" value={topBy} onChange={setTopBy} options={[["views", "Views"], ["downloads", "Downloads"]]} />}
          >
            <ChartView
              type="bar"
              horizontal
              title={`Top records by ${topBy}`}
              empty={`No ${topBy} yet.`}
              labels={topRecords.map((record) => (record.title.length > 24 ? `${record.title.slice(0, 23)}…` : record.title))}
              datasets={[{ label: topBy === "views" ? "Views" : "Downloads", color: "primary", data: topRecords.map((record) => record[topBy]) }]}
              onSelect={() => navigate("/admin/approved")}
              height={340}
            />
          </Panel>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <Panel tag="Latest" title="Latest submissions" accent="#f2a600" actions={<Link to="/admin/pending" className="link text-sm">All pending</Link>}>
            {d.recentSubmissions.length === 0 ? (
              <p className="py-4 text-muted-foreground">No submissions yet.</p>
            ) : (
              <ul className="divide-y">
                {d.recentSubmissions.map((s) => (
                  <li key={s._id} className="flex items-center justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{s.title || "Untitled"}</p>
                      <p className="text-sm text-muted-foreground">{s.userId?.name || "Deleted user"} · {date(s.createdAt)}</p>
                    </div>
                    <Badge variant={statusVariant(s.status)}>{s.status}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel tag="Latest" title="New people" accent="#00b894" actions={<Link to="/admin/users" className="link text-sm">All users</Link>}>
            {d.recentUsers.length === 0 ? (
              <p className="py-4 text-muted-foreground">No users yet.</p>
            ) : (
              <ul className="divide-y">
                {d.recentUsers.map((u) => (
                  <li key={u._id} className="py-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="truncate font-medium">{u.name}</p>
                      <p className="eyebrow shrink-0">{typeof u.role === "object" ? u.role?.name : "Member"}</p>
                    </div>
                    <p className="truncate text-sm text-muted-foreground">{u.email}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <Panel tag="Navigate" title="All modules">
          <ul className="grid gap-px border bg-border sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {modules.map(({ title, href, icon: Icon }) => (
              <li key={href} className="bg-card">
                <Link to={href} className="group flex h-full items-center gap-3 p-4 transition-colors hover:bg-muted/60">
                  <Icon className="h-5 w-5 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden="true" />
                  <span className="min-w-0 flex-1">{title}</span>
                  {href in moduleCounts && <span className="font-display text-2xl tabular-nums">{fmt(moduleCounts[href])}</span>}
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel tag="System" title="Also in the system" accent="#6a4ce2">
          <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              ["Saved drafts", totals.drafts],
              ["Uploaded media files", totals.mediaFiles],
              ["Contact enquiries", totals.enquiries],
              ["Collaboration requests", totals.collaborations],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="eyebrow">{label}</dt>
                <dd className="mt-2 font-display text-3xl">{fmt(value as number)}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>
    );
  }
}

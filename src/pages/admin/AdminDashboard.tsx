import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Loader2, RefreshCw } from "lucide-react";
import { getAdminToken } from "@/lib/adminAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import PageHeader from "@/components/PageHeader";
import { DashboardStats } from "@/types/DashboardStats";

const API_URL = import.meta.env.VITE_API_URL || "";

type RecentSubmission = { _id: string; title: string; status: string; createdAt: string; userId?: { name?: string } | null };
type RecentUser = { _id: string; name: string; email: string; createdAt: string; role?: { name?: string } | string };

const statusVariant = (status: string): "success" | "destructive" | "warning" =>
  status === "approved" ? "success" : status === "rejected" ? "destructive" : "warning";

const fmt = (n?: number) => (n || 0).toLocaleString();
const date = (d: string) => new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export default function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentSubmissions, setRecentSubmissions] = useState<RecentSubmission[]>([]);
  const [recentUsers, setRecentUsers] = useState<RecentUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_URL}/api/admin/stats`, { headers: { Authorization: `Bearer ${getAdminToken()}` } });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.errors?.[0]?.msg || "Failed to fetch dashboard statistics");
      setStats(data.stats);
      setRecentSubmissions(data.recentSubmissions || []);
      setRecentUsers(data.recentUsers || []);
    } catch (caught) {
      const err = caught as Error;
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const ledger = [
    { label: "Awaiting review", value: stats?.pendingSubmissions, href: "/admin/pending", accent: true },
    { label: "Amendments waiting", value: stats?.amendmentRequests, href: "/admin/amendments", accent: true },
    { label: "Published records", value: stats?.approvedSubmissions, href: "/admin/approved" },
    { label: "Rejected", value: stats?.rejectedSubmissions, href: "/admin/rejected" },
    { label: "Registered people", value: stats?.totalUsers, href: "/admin/users" },
    { label: "Views · Downloads", value: undefined, text: `${fmt(stats?.totalViews)} · ${fmt(stats?.totalDownloads)}` },
  ];

  const waiting = (stats?.pendingSubmissions || 0) + (stats?.amendmentRequests || 0);

  return (
    <div>
      <PageHeader
        eyebrow="Admin console"
        title="Overview"
        description="The state of the archive at a glance: what is waiting for review, what is published, and who has joined."
        actions={
          <Button variant="outline" size="sm" onClick={fetchStats} disabled={loading}>
            <RefreshCw className={loading ? "animate-spin" : ""} /> Refresh
          </Button>
        }
      />

      {error && (
        <p role="alert" className="mb-8 border-l-2 border-destructive bg-destructive/5 px-4 py-3 text-destructive">
          {error}
        </p>
      )}

      {loading && !stats ? (
        <div role="status" className="flex items-center gap-3 py-16 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" /> Loading statistics…
        </div>
      ) : (
        <>
          {waiting > 0 && (
            <section className="mb-10 flex flex-col gap-4 bg-secondary px-6 py-6 text-secondary-foreground md:flex-row md:items-center md:justify-between md:px-8">
              <div>
                <p className="eyebrow text-secondary-foreground/60">Review queue</p>
                <p className="mt-1 font-display text-3xl font-medium">
                  {waiting} {waiting === 1 ? "item needs" : "items need"} your attention.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {!!stats?.pendingSubmissions && (
                  <Button asChild className="bg-secondary-foreground text-secondary hover:bg-primary hover:text-primary-foreground">
                    <Link to="/admin/pending">Review submissions <ArrowRight /></Link>
                  </Button>
                )}
                {!!stats?.amendmentRequests && (
                  <Button asChild variant="outline" className="border-secondary-foreground/50 text-secondary-foreground hover:bg-secondary-foreground hover:text-secondary">
                    <Link to="/admin/amendments">Review amendments</Link>
                  </Button>
                )}
              </div>
            </section>
          )}

          <dl className="grid border-l border-t sm:grid-cols-2 xl:grid-cols-3">
            {ledger.map((item) => {
              const body = (
                <>
                  <dt className="eyebrow">{item.label}</dt>
                  <dd className={`mt-3 font-display text-5xl font-medium leading-none tabular-nums ${item.accent && item.value ? "text-primary" : ""}`}>
                    {item.text ?? fmt(item.value)}
                  </dd>
                </>
              );
              return (
                <div key={item.label} className="border-b border-r">
                  {item.href ? (
                    <Link to={item.href} className="group block h-full p-6 transition-colors hover:bg-muted/60">
                      {body}
                      <span className="mt-4 inline-flex items-center gap-1 text-sm text-muted-foreground group-hover:text-primary">
                        Open <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </Link>
                  ) : (
                    <div className="h-full p-6">{body}</div>
                  )}
                </div>
              );
            })}
          </dl>

          <div className="mt-12 grid gap-12 lg:grid-cols-2">
            <section aria-labelledby="recent-submissions">
              <div className="mb-3 flex items-baseline justify-between border-b-2 border-foreground pb-2">
                <h2 id="recent-submissions" className="text-2xl font-semibold">Latest submissions</h2>
                <Link to="/admin/pending" className="link text-sm">All pending</Link>
              </div>
              {recentSubmissions.length === 0 ? (
                <p className="py-6 text-muted-foreground">No submissions yet.</p>
              ) : (
                <ul className="divide-y">
                  {recentSubmissions.map((s) => (
                    <li key={s._id} className="flex items-center justify-between gap-4 py-3.5">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{s.title || "Untitled"}</p>
                        <p className="text-sm text-muted-foreground">
                          {s.userId?.name || "Deleted user"} · {date(s.createdAt)}
                        </p>
                      </div>
                      <Badge variant={statusVariant(s.status)}>{s.status}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="recent-users">
              <div className="mb-3 flex items-baseline justify-between border-b-2 border-foreground pb-2">
                <h2 id="recent-users" className="text-2xl font-semibold">New people</h2>
                <Link to="/admin/users" className="link text-sm">All users</Link>
              </div>
              {recentUsers.length === 0 ? (
                <p className="py-6 text-muted-foreground">No users yet.</p>
              ) : (
                <ul className="divide-y">
                  {recentUsers.map((u) => (
                    <li key={u._id} className="flex items-center justify-between gap-4 py-3.5">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{u.name}</p>
                        <p className="truncate text-sm text-muted-foreground">{u.email}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="eyebrow">{typeof u.role === "object" ? u.role?.name : "Member"}</p>
                        <p className="text-xs text-muted-foreground">{date(u.createdAt)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

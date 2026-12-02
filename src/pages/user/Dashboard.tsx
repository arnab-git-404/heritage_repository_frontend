import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Check, Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/context/AuthContext";
import { authFetch } from "@/lib/api";
import { websiteUrl } from "@/lib/links";

interface DashboardStats {
  totalSubmissions: number;
  approvedSubmissions: number;
  pendingSubmissions: number;
  rejectedSubmissions: number;
  totalViews: number;
  totalDownloads: number;
  pendingAmendments: number;
  approvedAmendments: number;
  rejectedAmendments: number;
}

interface RecentSubmission {
  _id: string;
  title: string;
  status: "pending" | "approved" | "rejected";
  culturalDomain: string;
  tribe: string;
  createdAt: string;
  amendmentStatus?: { currentVersion: number; hasPendingAmendment: boolean };
}

interface UserProfile {
  name: string;
  email: string;
  role?: string;
  country?: string;
  tribe?: string;
  village?: string;
  avatar?: string;
  bio?: string;
  createdAt: string;
}

const RECENT_LIMIT = 5;
const formatDate = (d: string) => new Date(d).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
const statusVariant = { approved: "success", pending: "warning", rejected: "destructive" } as const;
const statusLabel = { approved: "Published", pending: "In review", rejected: "Needs changes" };

export default function Dashboard() {
  const { user: authUser } = useAuth();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recent, setRecent] = useState<RecentSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      // Independent requests: load in parallel, and keep whatever succeeds.
      const [profile, statsData, submissions] = await Promise.allSettled([
        authFetch("/api/auth/me").then((r) => r.json()),
        authFetch("/api/submissions/my/stats").then((r) => r.json()),
        authFetch("/api/submissions/my").then((r) => r.json()),
      ]);
      if (profile.status === "fulfilled") setUser(profile.value.user);
      if (statsData.status === "fulfilled") setStats(statsData.value);
      // The API returns every submission, newest first; show only the latest few.
      if (submissions.status === "fulfilled") setRecent(Array.isArray(submissions.value) ? submissions.value.slice(0, RECENT_LIMIT) : []);
      if ([profile, statsData, submissions].some((r) => r.status === "rejected")) setError("Some of your dashboard could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const name = user?.name || authUser?.name || "contributor";
  const profileChecks = [
    ["Name and email", !!(user?.name && user?.email)],
    ["Country", !!user?.country],
    ["Community or tribe", !!user?.tribe],
    ["Profile photo", !!user?.avatar],
    ["Short biography", !!user?.bio],
  ] as const;
  const completed = profileChecks.filter(([, ok]) => ok).length;
  const completion = Math.round((completed / profileChecks.length) * 100);

  const ledger = [
    { label: "Contributions", value: stats?.totalSubmissions },
    { label: "Published", value: stats?.approvedSubmissions, tone: "text-tier-public" },
    { label: "In review", value: stats?.pendingSubmissions, tone: "text-tier-restricted" },
    { label: "Views", value: stats?.totalViews },
    { label: "Downloads", value: stats?.totalDownloads },
  ];

  return (
    <div className="container py-10 md:py-14">
      {/* Greeting */}
      <section className="grid gap-8 border-b pb-10 lg:grid-cols-12 lg:items-end">
        <div className="space-y-4 lg:col-span-8">
          <p className="eyebrow">Contributor workspace</p>
          <h1 className="text-[clamp(2.6rem,6vw,4.75rem)] font-medium leading-[0.98] tracking-[-0.02em]">
            Welcome back, <em className="font-normal text-primary">{name.split(" ")[0]}</em>.
          </h1>
          <p className="max-w-xl text-lg text-muted-foreground">
            Your stories, recordings and objects, and where each one stands in review.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
          <Button asChild size="lg">
            <Link to="/user/dashboard/upload">
              <Plus /> Share a new story
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <a href={websiteUrl("/explore")}>
              Browse archive <ArrowUpRight />
            </a>
          </Button>
        </div>
      </section>

      {error && (
        <p role="alert" className="mt-8 flex flex-wrap items-center gap-3 border-l-2 border-destructive bg-destructive/5 px-4 py-3 text-destructive">
          {error}
          <Button size="sm" variant="outline" onClick={load}>Try again</Button>
        </p>
      )}

      {/* Ledger */}
      <dl className="grid grid-cols-2 border-b md:grid-cols-5">
        {ledger.map((item, i) => (
          <div key={item.label} className={`py-7 ${i % 2 ? "pl-6" : "pr-6"} md:px-6 md:first:pl-0 ${i ? "md:border-l" : ""}`}>
            <dt className="eyebrow">{item.label}</dt>
            <dd className={`mt-3 font-display text-5xl font-medium leading-none tabular-nums ${item.tone || ""}`}>
              {loading && !stats ? "–" : (item.value || 0).toLocaleString()}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-12 grid gap-12 lg:grid-cols-12">
        {/* Recent submissions */}
        <section aria-labelledby="recent-heading" className="lg:col-span-8">
          <div className="mb-2 flex items-baseline justify-between border-b-2 border-foreground pb-2">
            <h2 id="recent-heading" className="text-3xl font-semibold">Recent contributions</h2>
            <Link to="/user/dashboard/submissions" className="link text-sm">
              View all
            </Link>
          </div>

          {loading && recent.length === 0 ? (
            <p role="status" className="flex items-center gap-3 py-12 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" /> Loading your contributions…
            </p>
          ) : recent.length === 0 ? (
            <div className="space-y-4 py-14">
              <p className="font-display text-3xl">Nothing shared yet.</p>
              <p className="max-w-md text-muted-foreground">
                Upload a song, story, ritual or object with your community's consent. Reviewers check every contribution before it is published.
              </p>
              <Button asChild>
                <Link to="/user/dashboard/upload">
                  Share your first story <ArrowRight />
                </Link>
              </Button>
            </div>
          ) : (
            <ol className="divide-y">
              {recent.map((s, i) => (
                <li key={s._id}>
                  <Link
                    to={`/user/dashboard/profile/submissions/${s._id}`}
                    className="group grid grid-cols-[2.5rem_1fr_auto] items-baseline gap-4 py-5 transition-colors hover:bg-muted/50 md:px-2"
                  >
                    <span className="font-display text-xl text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                    <span className="min-w-0">
                      <span className="block truncate font-display text-2xl font-medium group-hover:text-primary">{s.title}</span>
                      <span className="mt-1 block text-sm text-muted-foreground">
                        {[s.culturalDomain, s.tribe, formatDate(s.createdAt)].filter(Boolean).join(" · ")}
                        {s.amendmentStatus && s.amendmentStatus.currentVersion > 1 && ` · v${s.amendmentStatus.currentVersion}`}
                        {s.amendmentStatus?.hasPendingAmendment && " · amendment in review"}
                      </span>
                    </span>
                    <Badge variant={statusVariant[s.status] || "secondary"}>{statusLabel[s.status] || s.status}</Badge>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>

        <aside className="space-y-10 lg:col-span-4">
          {/* Profile */}
          <section aria-labelledby="profile-heading" className="border-t-2 border-foreground pt-5">
            <div className="flex items-center gap-4">
              <Avatar className="h-14 w-14 rounded-sm">
                <AvatarImage src={user?.avatar} alt="" className="object-cover" />
                <AvatarFallback className="rounded-sm bg-secondary font-display text-xl text-secondary-foreground">
                  {name.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <h2 id="profile-heading" className="truncate text-2xl font-semibold">{user?.name || name}</h2>
                <p className="eyebrow">
                  {user?.role || "Member"}
                  {user?.createdAt && ` · since ${new Date(user.createdAt).getFullYear()}`}
                </p>
              </div>
            </div>
            <div className="mt-6">
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-medium">Profile {completion}% complete</span>
                <span className="text-muted-foreground">
                  {completed}/{profileChecks.length}
                </span>
              </div>
              <div className="mt-2 h-1 bg-muted" aria-hidden="true">
                <div className="h-full bg-primary transition-all" style={{ width: `${completion}%` }} />
              </div>
              <ul className="mt-4 space-y-2 text-sm">
                {profileChecks.map(([label, ok]) => (
                  <li key={label} className={`flex items-center gap-2 ${ok ? "text-muted-foreground" : ""}`}>
                    <span className={`flex h-4 w-4 items-center justify-center border ${ok ? "border-tier-public bg-tier-public text-background" : "border-foreground/30"}`}>
                      {ok && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                    <span className={ok ? "line-through decoration-foreground/30" : ""}>{label}</span>
                  </li>
                ))}
              </ul>
              {completion < 100 && (
                <Button asChild variant="outline" size="sm" className="mt-5">
                  <Link to="/user/dashboard/profile">Complete profile</Link>
                </Button>
              )}
            </div>
          </section>

          {/* Amendments */}
          {stats && stats.pendingAmendments + stats.approvedAmendments + stats.rejectedAmendments > 0 && (
            <section aria-labelledby="amend-heading" className="border-t-2 border-foreground pt-5">
              <h2 id="amend-heading" className="text-2xl font-semibold">Amendments</h2>
              <dl className="mt-3 divide-y text-sm">
                {[
                  ["In review", stats.pendingAmendments, "text-tier-restricted"],
                  ["Accepted", stats.approvedAmendments, "text-tier-public"],
                  ["Declined", stats.rejectedAmendments, "text-destructive"],
                ].map(([label, value, tone]) => (
                  <div key={label as string} className="flex items-baseline justify-between py-2.5">
                    <dt>{label}</dt>
                    <dd className={`font-display text-2xl tabular-nums ${tone}`}>{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {/* Guidance */}
          <section className="bg-secondary p-6 text-secondary-foreground">
            <p className="eyebrow text-secondary-foreground/60">Before you upload</p>
            <p className="mt-3 font-display text-2xl leading-snug">
              Have the community's consent, and choose who may see it.
            </p>
            <p className="mt-3 text-sm text-secondary-foreground/70">
              Each contribution records consent and an access tier: public, restricted or sacred.
            </p>
            <a href={websiteUrl("/about-us")} className="mt-4 inline-flex items-center gap-1 text-sm underline decoration-secondary-foreground/40 underline-offset-4 hover:text-primary">
              How the archive works <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </section>
        </aside>
      </div>
    </div>
  );
}

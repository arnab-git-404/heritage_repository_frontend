import { useCallback, useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  ChevronDown,
  FilePen,
  Globe,
  Inbox,
  Languages,
  LayoutDashboard,
  LogOut,
  Mail,
  Map as MapIcon,
  MapPin,
  Menu,
  Network,
  Settings,
  Shapes,
  ShieldCheck,
  SlidersHorizontal,
  Tags,
  Users,
  UsersRound,
  XCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import ThemeToggle from "@/components/ThemeToggle";
import BrandLogo from "@/components/BrandLogo";
import { useToast } from "@/hooks/use-toast";
import { websiteUrl } from "@/lib/links";
import { clearAdminSession, getAdminToken } from "@/lib/adminAuth";
import { cn } from "@/lib/utils";

const API_URL = import.meta.env.VITE_API_URL || "";

type Stats = { pendingSubmissions?: number; amendmentRequests?: number };

const sections = [
  {
    label: "Review",
    items: [
      { title: "Overview", href: "/admin", icon: LayoutDashboard, end: true },
      { title: "Pending", href: "/admin/pending", icon: Inbox, count: "pendingSubmissions" as const },
      { title: "Amendments", href: "/admin/amendments", icon: FilePen, count: "amendmentRequests" as const },
      { title: "Approved", href: "/admin/approved", icon: CheckCircle2 },
      { title: "Rejected", href: "/admin/rejected", icon: XCircle },
    ],
  },
  {
    label: "People",
    items: [
      { title: "Users", href: "/admin/users", icon: Users },
      { title: "Roles & permissions", href: "/admin/roles", icon: ShieldCheck },
    ],
  },
  {
    label: "System",
    items: [
      {
        title: "Master & Configuration",
        href: "/admin/masters",
        icon: SlidersHorizontal,
        children: [
          { title: "Countries", href: "/admin/masters/countries", icon: Globe },
          { title: "States / Regions", href: "/admin/masters/states", icon: MapIcon },
          { title: "Villages", href: "/admin/masters/villages", icon: MapPin },
          { title: "Tribes / Communities", href: "/admin/masters/tribes", icon: UsersRound },
          { title: "Clans / Sub-groups", href: "/admin/masters/clans", icon: Network },
          { title: "Languages", href: "/admin/masters/languages", icon: Languages },
          { title: "Cultural Domains", href: "/admin/masters/cultural-domains", icon: Shapes },
          { title: "Keywords", href: "/admin/masters/keywords", icon: Tags },
          { title: "Content Warnings", href: "/admin/masters/content-warnings", icon: AlertTriangle },
          { title: "Rejection Reasons", href: "/admin/masters/rejection-reasons", icon: Ban },
          { title: "Enquiry Types", href: "/admin/masters/enquiry-types", icon: Mail },
        ],
      },
      { title: "Activity logs", href: "/admin/activity-logs", icon: Activity },
      { title: "Settings", href: "/admin/settings", icon: Settings },
    ],
  },
];

type NavLeaf = { title: string; href: string; icon: LucideIcon };

/** A collapsible parent item whose sub-pages share the parent's URL prefix. */
function NavGroup({ title, href, icon: Icon, children }: NavLeaf & { children: NavLeaf[] }) {
  const { pathname } = useLocation();
  const active = pathname.startsWith(href);
  const [open, setOpen] = useState(active);

  useEffect(() => {
    if (active) setOpen(true);
  }, [active]);

  return (
    <li>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className={cn(
          "flex w-full items-center gap-3 border-l-2 border-transparent px-3 py-2 text-left text-[0.92rem] transition-colors hover:bg-white/[0.04] hover:text-sidebar-foreground",
          active ? "text-sidebar-foreground" : "text-sidebar-foreground/65",
        )}
      >
        <Icon className="h-4 w-4 shrink-0 opacity-80" aria-hidden="true" />
        <span className="flex-1">{title}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 opacity-60 transition-transform", !open && "-rotate-90")} aria-hidden="true" />
      </button>
      {open && (
        <ul className="ml-5 mt-0.5 space-y-0.5 border-l border-white/10 pl-2">
          {children.map(({ title: childTitle, href: childHref, icon: ChildIcon }) => (
            <li key={childHref}>
              <NavLink
                to={childHref}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-2.5 px-2 py-1.5 text-[0.88rem] transition-colors",
                    isActive
                      ? "bg-white/[0.06] text-sidebar-foreground"
                      : "text-sidebar-foreground/60 hover:bg-white/[0.04] hover:text-sidebar-foreground",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      aria-hidden="true"
                      className={cn("h-1.5 w-1.5 shrink-0 rounded-full", isActive ? "bg-primary" : "bg-sidebar-foreground/30")}
                    />
                    <ChildIcon className="h-4 w-4 shrink-0 opacity-80" aria-hidden="true" />
                    <span>{childTitle}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export default function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [stats, setStats] = useState<Stats | null>(null);

  const signOut = useCallback(
    (message?: string) => {
      clearAdminSession();
      if (message) toast({ title: "Signed out", description: message });
      navigate("/admin/login", { replace: true });
    },
    [navigate, toast],
  );

  // Also validates the session: an expired token or a non-admin account goes back to sign-in.
  const fetchStats = useCallback(async () => {
    const token = getAdminToken();
    if (!token) return signOut();
    try {
      const response = await fetch(`${API_URL}/api/admin/stats`, { headers: { Authorization: `Bearer ${token}` } });
      if (response.status === 401) return signOut("Your session has expired. Please sign in again.");
      if (response.status === 403) return signOut("This account does not have admin access.");
      if (response.ok) setStats((await response.json()).stats);
    } catch (error) {
      console.error("Failed to fetch stats:", error);
    }
  }, [signOut]);

  // Refresh the review counts on each navigation so badges reflect approvals just made.
  useEffect(() => {
    fetchStats();
  }, [fetchStats, location.pathname]);

  useEffect(() => setMobileOpen(false), [location.pathname]);

  const sidebar = (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div aria-hidden="true" className="shawl-band h-2 shrink-0" />
      <div className="flex items-start justify-between gap-2 px-6 pb-6 pt-7">
        <Link to="/admin" className="block">
          <BrandLogo className="h-14 max-w-[11rem] bg-white p-1">
            <span className="block font-display text-[1.65rem] font-semibold leading-none tracking-tight">Heritage</span>
            <span className="block font-display text-[1.65rem] font-semibold leading-tight tracking-tight">Repository</span>
          </BrandLogo>
          <span className="eyebrow mt-2 block text-sidebar-foreground/50">Admin console</span>
        </Link>
        <ThemeToggle className="text-sidebar-foreground/60 hover:bg-white/10 hover:text-sidebar-foreground" />
      </div>

      <nav aria-label="Admin navigation" className="scrollbar-none min-h-0 flex-1 space-y-7 overflow-y-auto px-3 pb-6">
        {sections.map((section) => (
          <div key={section.label}>
            <p className="eyebrow mb-2 px-3 text-sidebar-foreground/40">{section.label}</p>
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                if ("children" in item) return <NavGroup key={item.href} {...item} />;
                const Icon = item.icon;
                const count = "count" in item && item.count ? stats?.[item.count] : 0;
                return (
                  <li key={item.href}>
                    <NavLink
                      to={item.href}
                      end={"end" in item ? item.end : false}
                      className={({ isActive }) =>
                        cn(
                          "group flex items-center gap-3 border-l-2 px-3 py-2 text-[0.92rem] transition-colors",
                          isActive
                            ? "border-primary bg-white/[0.06] text-sidebar-foreground"
                            : "border-transparent text-sidebar-foreground/65 hover:bg-white/[0.04] hover:text-sidebar-foreground",
                        )
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0 opacity-80" aria-hidden="true" />
                      <span className="flex-1">{item.title}</span>
                      {!!count && (
                        <span className="min-w-[1.5rem] bg-primary px-1.5 py-0.5 text-center text-[0.68rem] font-semibold tabular-nums text-primary-foreground">
                          {count}
                          <span className="sr-only"> waiting</span>
                        </span>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="space-y-1 border-t border-white/10 px-3 py-4">
        <a
          href={websiteUrl()}
          className="flex items-center gap-3 px-3 py-2 text-[0.92rem] text-sidebar-foreground/65 transition-colors hover:text-sidebar-foreground"
        >
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          Public website
        </a>
        <button
          type="button"
          onClick={() => signOut("You have been signed out.")}
          className="flex w-full items-center gap-3 px-3 py-2 text-left text-[0.92rem] text-sidebar-foreground/65 transition-colors hover:text-primary"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background lg:flex">
      <a
        href="#admin-main"
        className="sr-only z-[60] bg-foreground px-4 py-2 text-background focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>

      {/* Mobile header */}
      <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur lg:hidden">
        <div aria-hidden="true" className="shawl-band h-1.5" />
        <div className="flex h-14 items-center justify-between px-4">
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <button type="button" aria-label="Open navigation" className="rounded-sm p-2 hover:bg-muted">
                <Menu className="h-5 w-5" />
              </button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 border-0 p-0 [&>button]:text-sidebar-foreground">
              <SheetTitle className="sr-only">Admin navigation</SheetTitle>
              {sidebar}
            </SheetContent>
          </Sheet>
          <Link to="/admin" className="font-display text-xl font-semibold">
            <BrandLogo className="h-9">Heritage Repository</BrandLogo>
          </Link>
          <span className="eyebrow">Admin</span>
        </div>
      </header>

      <aside className="sticky top-0 hidden h-screen w-[17rem] shrink-0 lg:block">{sidebar}</aside>

      <main id="admin-main" className="min-w-0 flex-1">
        <div className="mx-auto max-w-[1400px] px-5 py-8 md:px-8 lg:px-10 lg:py-10">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

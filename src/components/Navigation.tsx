import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ArrowUpRight, LogOut, Menu, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { websiteUrl } from "@/lib/links";
import { cn } from "@/lib/utils";
import ThemeToggle from "@/components/ThemeToggle";
import BrandLogo from "@/components/BrandLogo";

const pages = [
  { label: "Overview", to: "/user/dashboard", end: true },
  { label: "Contribute", to: "/user/dashboard/upload" },
  { label: "My submissions", to: "/user/dashboard/submissions" },
  { label: "Profile", to: "/user/dashboard/profile" },
];

export default function Navigation() {
  const { logout, user } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  // Close the mobile menu after navigating, and with Escape.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-50 border-b bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div aria-hidden="true" className="shawl-band h-2" />
      <nav aria-label="Workspace navigation" className="container flex h-16 items-center justify-between gap-6">
        <Link to="/user/dashboard" className="flex items-center gap-3">
          <BrandLogo>
            <span className="font-display text-[1.4rem] font-semibold tracking-tight md:text-[1.6rem]">Heritage Repository</span>
          </BrandLogo>
          <span className="eyebrow hidden xl:inline">Contributor workspace</span>
        </Link>

        <div className="hidden items-center gap-7 md:flex">
          <ul className="flex items-center gap-6">
            {pages.map((page) => (
              <li key={page.to}>
                <NavLink
                  to={page.to}
                  end={page.end}
                  className={({ isActive }) =>
                    cn(
                      "text-[0.95rem] underline-offset-[10px] transition-colors hover:text-primary",
                      isActive && "underline decoration-primary decoration-2",
                    )
                  }
                >
                  {page.label}
                </NavLink>
              </li>
            ))}
          </ul>
          <span aria-hidden="true" className="h-5 w-px bg-border" />
          <div className="flex items-center gap-3">
            <a href={websiteUrl()} className="inline-flex items-center gap-1 text-[0.95rem] hover:text-primary">
              Website <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={logout}
              title={user?.name ? `Signed in as ${user.name}` : undefined}
              className="inline-flex h-9 items-center gap-1.5 rounded-sm border border-foreground/25 px-3.5 text-sm font-medium transition-colors hover:border-foreground hover:bg-muted"
            >
              <LogOut aria-hidden="true" className="h-3.5 w-3.5" />
              Sign out
            </button>
            <ThemeToggle />
          </div>
        </div>

        <div className="flex items-center gap-1 md:hidden">
          <ThemeToggle />
          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="workspace-menu"
            className="rounded-sm p-2 hover:bg-muted"
            onClick={() => setOpen(!open)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      <div id="workspace-menu" hidden={!open} className="border-t bg-background md:hidden">
        {user?.name && <p className="container eyebrow pt-5">Signed in as {user.name}</p>}
        <ul className="container divide-y">
          {pages.map((page, index) => (
            <li key={page.to}>
              <NavLink
                to={page.to}
                end={page.end}
                className="flex items-baseline gap-4 py-4 font-display text-3xl aria-[current=page]:text-primary"
              >
                <span className="font-body text-xs text-muted-foreground">0{index + 1}</span>
                {page.label}
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="container flex gap-3 pb-6 pt-2">
          <a
            href={websiteUrl()}
            className="flex h-11 flex-1 items-center justify-center rounded-sm border border-foreground/70 text-sm font-medium"
          >
            Public website
          </a>
          <button
            type="button"
            onClick={logout}
            className="flex h-11 flex-1 items-center justify-center rounded-sm bg-foreground text-sm font-medium text-background"
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}

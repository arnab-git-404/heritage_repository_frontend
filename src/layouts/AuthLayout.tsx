import { Link, Outlet, useLocation } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { websiteUrl } from "@/lib/links";
import ThemeToggle from "@/components/ThemeToggle";
import BrandLogo from "@/components/BrandLogo";

const principles = [
  ["01", "Consent first", "Every record carries the community's permission and its terms."],
  ["02", "Tiered access", "Public, restricted and sacred material are shared on the community's terms."],
  ["03", "Community-led", "Contributors and custodians decide what is kept, and how."],
];

export default function AuthLayout() {
  const isAdmin = useLocation().pathname.startsWith("/admin");

  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-secondary text-secondary-foreground lg:flex">
        <div aria-hidden="true" className="shawl-band h-3" />
        <div className="flex flex-1 flex-col justify-between px-12 py-12 xl:px-16">
          <a href={websiteUrl()} className="font-display text-3xl font-semibold leading-tight">
            <BrandLogo className="h-16 max-w-[14rem] bg-white p-2">
              Heritage
              <br />
              Repository
            </BrandLogo>
          </a>
          <div className="space-y-10">
            <p className="max-w-md font-display text-[2.6rem] font-medium leading-[1.05] tracking-[-0.01em]">
              Safeguarding Naga heritage, <em className="font-normal text-primary">together</em>.
            </p>
            <ol className="space-y-5 border-t border-secondary-foreground/15 pt-8">
              {principles.map(([n, title, text]) => (
                <li key={n} className="grid grid-cols-[2.5rem_1fr] gap-2">
                  <span className="font-display text-xl text-primary">{n}</span>
                  <span>
                    <span className="block font-medium">{title}</span>
                    <span className="text-sm text-secondary-foreground/60">{text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <p className="text-sm text-secondary-foreground/50">CHRIST (Deemed to be University), Bengaluru</p>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col">
        <div aria-hidden="true" className="shawl-band h-2 lg:hidden" />
        <header className="flex h-16 items-center justify-between gap-4 px-5 md:px-10">
          <Link to={isAdmin ? "/admin/login" : "/login"} className="font-display text-xl font-semibold lg:invisible">
            <BrandLogo>Heritage Repository</BrandLogo>
          </Link>
          <div className="flex items-center gap-4 text-sm">
            <a href={websiteUrl()} className="inline-flex items-center gap-1 hover:text-primary">
              Public website <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
            </a>
            {isAdmin ? (
              <Link to="/login" className="hidden hover:text-primary sm:inline">Contributor sign-in</Link>
            ) : (
              <Link to="/admin/login" className="hidden hover:text-primary sm:inline">Admin sign-in</Link>
            )}
            <ThemeToggle />
          </div>
        </header>
        <main id="main" className="flex flex-1 items-center justify-center px-5 py-10 md:px-10">
          <div className="w-full max-w-[26rem]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

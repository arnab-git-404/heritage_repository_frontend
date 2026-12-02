import { Outlet } from "react-router-dom";
import Navigation from "@/components/Navigation";
import { websiteUrl } from "@/lib/links";

export default function UserLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only z-[60] bg-foreground px-4 py-2 text-background focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <Navigation />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t">
        <div className="container flex flex-wrap justify-between gap-3 py-6 text-sm text-muted-foreground">
          <p>Heritage Repository · Community-led, consent-based archive</p>
          <a href={websiteUrl("/contact")} className="link">
            Need help? Contact the archive team
          </a>
        </div>
      </footer>
    </div>
  );
}

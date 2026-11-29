import { Link, Outlet } from "react-router-dom";
import { websiteUrl } from "@/lib/links";

export default function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b">
        <nav aria-label="ERP navigation" className="container flex flex-wrap items-center justify-between gap-4 py-4">
          <Link to="/" className="font-heading text-xl font-bold">Heritage Repository ERP</Link>
          <div className="flex items-center gap-4">
            <a href={websiteUrl()} className="text-primary hover:underline">Visit website</a>
            <Link to="/admin/login" className="hover:underline">Admin login</Link>
          </div>
        </nav>
      </header>
      <main className="flex-1"><Outlet /></main>
    </div>
  );
}

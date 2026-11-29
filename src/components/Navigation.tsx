import { Link, NavLink } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { websiteUrl } from "@/lib/links";
import { Button } from "@/components/ui/button";

export default function Navigation() {
  const { logout } = useAuth();
  return (
    <header className="border-b bg-background">
      <nav aria-label="ERP navigation" className="container flex flex-wrap items-center justify-between gap-4 py-4">
        <Link to="/user/dashboard" className="font-heading text-xl font-bold">Heritage Repository ERP</Link>
        <div className="flex flex-wrap items-center gap-4">
          {[
            ["Dashboard", "/user/dashboard"],
            ["Upload", "/user/dashboard/upload"],
            ["My submissions", "/user/dashboard/submissions"],
            ["Profile", "/user/dashboard/profile"],
          ].map(([label, to]) => (
            <NavLink key={to} to={to} end className={({ isActive }) => isActive ? "font-semibold text-primary underline" : "hover:underline"}>{label}</NavLink>
          ))}
          <a href={websiteUrl()} className="text-primary hover:underline">Visit website</a>
          <Button variant="outline" onClick={logout}>Logout</Button>
        </div>
      </nav>
    </header>
  );
}

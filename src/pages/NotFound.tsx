import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";

const NotFound = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const isAdmin = pathname.startsWith("/admin");

  return (
    <div className="flex min-h-screen flex-col">
      <div aria-hidden="true" className="shawl-band h-2" />
      <main className="container flex flex-1 items-center py-16">
        <div className="max-w-xl space-y-6">
          <p className="eyebrow">Error 404 · Not in the catalogue</p>
          <h1 className="text-[clamp(3rem,8vw,6rem)] font-medium leading-[0.95] tracking-[-0.02em]">
            This page is <em className="font-normal text-primary">missing</em>.
          </h1>
          <p className="text-lg text-muted-foreground">
            The address <code className="break-all bg-muted px-1.5 py-0.5 text-sm text-foreground">{pathname}</code> doesn't exist or has moved.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button asChild size="lg">
              <Link to={isAdmin ? "/admin" : "/user/dashboard"}>{isAdmin ? "Admin overview" : "Your workspace"}</Link>
            </Button>
            <Button variant="outline" size="lg" onClick={() => navigate(-1)}>
              Go back
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default NotFound;

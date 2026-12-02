import { useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/AuthContext";
import { AuthHeading, FormNotice, PasswordInput } from "@/components/AuthForm";

const Login = () => {
  const [searchParams] = useSearchParams();
  const { state } = useLocation() as { state?: { message?: string; email?: string } };
  const redirect = searchParams.get("redirect");
  const authSearch = redirect ? `?${new URLSearchParams({ redirect })}` : "";
  const { login } = useAuth();
  const [email, setEmail] = useState(state?.email || "");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || ""}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.errors?.[0]?.msg || data?.message || "Sign-in failed");
      if (!data.token) throw new Error("No token received");
      await login(data.token);
    } catch (caught) {
      const err = caught as Error;
      setError(err.message === "Failed to fetch" ? "Cannot reach the server. Check your connection and try again." : err.message || "Sign-in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <AuthHeading eyebrow="Contributor workspace" title={<>Welcome <em className="font-normal text-primary">back</em>.</>}>
        Sign in to share stories, track your submissions and manage consent.
      </AuthHeading>

      <form onSubmit={handleSubmit} className="space-y-6">
        {state?.message && <FormNotice tone="success">{state.message}</FormNotice>}
        {error && <FormNotice tone="error">{error}</FormNotice>}
        <fieldset disabled={loading} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <Label htmlFor="password">Password</Label>
              <Link to="/forgot-password" className="link text-sm text-muted-foreground">
                Forgot password?
              </Link>
            </div>
            <PasswordInput id="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <Button type="submit" className="w-full" size="lg">
            {loading ? "Signing in…" : "Sign in"}
          </Button>
        </fieldset>
      </form>

      <p className="mt-8 border-t pt-6 text-sm text-muted-foreground">
        New to the archive?{" "}
        <Link to={`/signup${authSearch}`} className="link font-medium text-foreground">
          Create an account
        </Link>
      </p>
    </>
  );
};

export default Login;

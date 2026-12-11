import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthHeading, FormNotice, PasswordInput } from "@/components/AuthForm";
import { ADMIN_TOKEN_KEY } from "@/lib/adminAuth";

const API_URL = import.meta.env.VITE_API_URL || "";

export default function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.errors?.[0]?.msg || "Sign-in failed");

      // Only keep the session if this account can actually use the console.
      const check = await fetch(`${API_URL}/api/admin/stats`, { headers: { Authorization: `Bearer ${data.token}` } });
      if (check.status === 403) throw new Error("This account does not have admin access. Use the contributor sign-in instead.");
      if (!check.ok) throw new Error("Could not verify admin access. Please try again.");

      localStorage.setItem(ADMIN_TOKEN_KEY, data.token);
      navigate("/admin", { replace: true });
    } catch (caught) {
      const err = caught as Error;
      setError(err.message === "Failed to fetch" ? "Cannot reach the server. Check your connection and try again." : err.message || "Sign-in failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <AuthHeading eyebrow="Admin console" title={<>Review &amp; <em className="font-normal text-primary">steward</em>.</>}>
        Sign in with an administrator account to review submissions and manage the archive.
      </AuthHeading>
      <form onSubmit={handleSubmit} className="space-y-6">
        {error && <FormNotice tone="error">{error}</FormNotice>}
        <fieldset disabled={loading} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <PasswordInput id="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <Button type="submit" className="w-full" size="lg">
            {loading ? "Signing in…" : "Sign in to console"}
          </Button>
        </fieldset>
      </form>
      <p className="mt-8 border-t pt-6 text-sm text-muted-foreground">
        Contributing material?{" "}
        <Link to="/login" className="link font-medium text-foreground">
          Use the contributor sign-in
        </Link>
      </p>
    </>
  );
}

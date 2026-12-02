import { FormEvent, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/AuthContext";
import { AuthHeading, FormNotice, PasswordInput, validatePassword } from "@/components/AuthForm";

const SignUp = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get("redirect");
  const authSearch = redirect ? `?${new URLSearchParams({ redirect })}` : "";
  const { login } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const passwordError = password ? validatePassword(password) : null;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    const problem = validatePassword(password);
    if (problem) return setError(problem);
    setLoading(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL || ""}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.errors?.[0]?.msg || data?.message || "Registration failed");
      if (data.token) await login(data.token);
      else navigate(`/login${authSearch}`, { state: { message: "Account created. Please sign in.", email }, replace: true });
    } catch (caught) {
      const err = caught as Error;
      setError(err.message || "An error occurred during registration");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <AuthHeading eyebrow="Join the archive" title={<>Create your <em className="font-normal text-primary">account</em>.</>}>
        Contribute recordings, stories and objects with your community's consent.
      </AuthHeading>

      <form onSubmit={onSubmit} className="space-y-6">
        {error && <FormNotice tone="error">{error}</FormNotice>}
        <fieldset disabled={loading} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" autoComplete="name" maxLength={50} value={name} onChange={(e) => setName(e.target.value)} required placeholder="Your name" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <PasswordInput
              id="password"
              autoComplete="new-password"
              aria-describedby="password-help"
              aria-invalid={!!passwordError}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <p id="password-help" className={passwordError ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
              {passwordError || (password ? "Password meets the requirements." : "At least 8 characters, with uppercase, lowercase and a special character.")}
            </p>
          </div>
          <Button type="submit" className="w-full" size="lg" disabled={!!passwordError}>
            {loading ? "Creating account…" : "Create account"}
          </Button>
          <p className="text-xs text-muted-foreground">By signing up you agree to the archive's consent-first community principles.</p>
        </fieldset>
      </form>

      <p className="mt-8 border-t pt-6 text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link to={`/login${authSearch}`} className="link font-medium text-foreground">
          Sign in
        </Link>
      </p>
    </>
  );
};

export default SignUp;

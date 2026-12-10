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
  const [otp, setOtp] = useState("");
  const [sentMessage, setSentMessage] = useState("");
  const passwordError = password ? validatePassword(password) : null;

  const post = async (path: string, body: object) => {
    const response = await fetch(`${import.meta.env.VITE_API_URL || ""}/api/auth/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.errors?.[0]?.msg || data?.message || "Registration failed");
    return data;
  };

  const run = async (action: () => Promise<void>) => {
    setError("");
    setLoading(true);
    try {
      await action();
    } catch (caught) {
      const err = caught as Error;
      setError(err.message || "An error occurred during registration");
    } finally {
      setLoading(false);
    }
  };

  const sendCode = () =>
    run(async () => {
      const data = await post("register/otp", { email: email.trim() });
      setOtp("");
      setSentMessage(data.message);
    });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const problem = validatePassword(password);
    if (problem) return setError(problem);
    if (!sentMessage) return sendCode();
    return run(async () => {
      const data = await post("register", { name: name.trim(), email: email.trim(), password, otp });
      if (data.token) await login(data.token);
      else navigate(`/login${authSearch}`, { state: { message: "Account created. Please sign in.", email }, replace: true });
    });
  };

  return (
    <>
      <AuthHeading eyebrow="Join the archive" title={<>Create your <em className="font-normal text-primary">account</em>.</>}>
        Contribute recordings, stories and objects with your community's consent.
      </AuthHeading>

      <form onSubmit={onSubmit} className="space-y-6">
        {error && <FormNotice tone="error">{error}</FormNotice>}
        <fieldset disabled={loading} className="space-y-6">
          {sentMessage ? (
            <div className="space-y-2">
              <FormNotice tone="success">{sentMessage}</FormNotice>
              <Label htmlFor="otp">Verification code</Label>
              <Input id="otp" autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} required placeholder="6-digit code" />
              <div className="flex justify-between text-xs">
                <button type="button" className="link" onClick={() => { setSentMessage(""); setError(""); }}>Change details</button>
                <button type="button" className="link" onClick={sendCode}>Resend code</button>
              </div>
            </div>
          ) : (
            <>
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
            </>
          )}
          <Button type="submit" className="w-full" size="lg" disabled={!!passwordError}>
            {sentMessage ? (loading ? "Please wait…" : "Verify and create account") : loading ? "Sending code…" : "Send verification code"}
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

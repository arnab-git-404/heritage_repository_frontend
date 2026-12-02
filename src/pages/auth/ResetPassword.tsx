import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { AuthHeading, FormNotice, PasswordInput, validatePassword } from "@/components/AuthForm";

const ResetPassword = () => {
  const navigate = useNavigate();
  const token = useSearchParams()[0].get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const passwordError = password ? validatePassword(password) : null;
  const matchError = confirm && password !== confirm ? "Passwords do not match" : null;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const problem = validatePassword(password) || (password !== confirm ? "Passwords do not match" : null);
    if (problem) return setError(problem);
    setLoading(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || ""}/api/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.errors?.[0]?.msg || data?.message || "Request failed");
      navigate("/login", { replace: true, state: { message: "Your password has been reset. Sign in with your new password." } });
    } catch (caught) {
      const err = caught as Error;
      setError(err.message || "Failed to reset password. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <>
        <AuthHeading eyebrow="Account recovery" title="This link is incomplete.">
          The reset link is missing its token. Request a new link and open it from your email.
        </AuthHeading>
        <Button asChild size="lg" className="w-full">
          <Link to="/forgot-password">Request a new link</Link>
        </Button>
      </>
    );
  }

  return (
    <>
      <AuthHeading eyebrow="Account recovery" title={<>Choose a new <em className="font-normal text-primary">password</em>.</>}>
        Reset links expire one hour after they are sent.
      </AuthHeading>
      <form onSubmit={onSubmit} className="space-y-6">
        {error && (
          <FormNotice tone="error">
            {error}
            {/expired|invalid/i.test(error) && (
              <>
                {" "}
                <Link to="/forgot-password" className="link font-medium">Request a new link</Link>.
              </>
            )}
          </FormNotice>
        )}
        <fieldset disabled={loading} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="password">New password</Label>
            <PasswordInput id="password" autoComplete="new-password" aria-describedby="password-help" aria-invalid={!!passwordError} value={password} onChange={(e) => setPassword(e.target.value)} required />
            <p id="password-help" className={passwordError ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
              {passwordError || "At least 8 characters, with uppercase, lowercase and a special character."}
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm">Confirm password</Label>
            <PasswordInput id="confirm" autoComplete="new-password" aria-invalid={!!matchError} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
            {matchError && <p className="text-xs text-destructive">{matchError}</p>}
          </div>
          <Button type="submit" className="w-full" size="lg" disabled={!!passwordError || !!matchError}>
            {loading ? "Saving…" : "Reset password"}
          </Button>
        </fieldset>
      </form>
    </>
  );
};

export default ResetPassword;

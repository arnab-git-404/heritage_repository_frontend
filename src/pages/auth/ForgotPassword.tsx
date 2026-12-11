import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthHeading, FormNotice } from "@/components/AuthForm";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setSuccess("");
    setError("");
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || ""}/api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.errors?.[0]?.msg || "Request failed");
      setSuccess("If an account exists for that email, a reset link is on its way. It expires in one hour.");
    } catch (caught) {
      const err = caught as Error;
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <AuthHeading eyebrow="Account recovery" title={<>Reset your <em className="font-normal text-primary">password</em>.</>}>
        Enter the email you signed up with and we'll send you a link to choose a new password.
      </AuthHeading>
      <form onSubmit={onSubmit} className="space-y-6">
        {error && <FormNotice tone="error">{error}</FormNotice>}
        {success && <FormNotice tone="success">{success}</FormNotice>}
        <fieldset disabled={loading} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="you@example.com" />
          </div>
          <Button type="submit" className="w-full" size="lg">
            {loading ? "Sending…" : "Send reset link"}
          </Button>
        </fieldset>
      </form>
      <p className="mt-8 border-t pt-6 text-sm text-muted-foreground">
        Remembered it?{" "}
        <Link to="/login" className="link font-medium text-foreground">
          Back to sign in
        </Link>
      </p>
    </>
  );
};

export default ForgotPassword;

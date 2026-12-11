import { getAdminToken } from "@/lib/adminAuth";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Eye, EyeOff, Loader2, RefreshCw, Save, Send } from "lucide-react";
import type { ApplicationSettings, SmtpSettings } from "@/types/Settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

type SmtpForm = Omit<SmtpSettings, "hasPassword">;
const defaults: SmtpForm = {
  enabled: false, host: "", port: 587, security: "starttls", authEnabled: true,
  username: "", fromName: "Heritage Repository", fromEmail: "", replyTo: "", contactEmail: "", supportEmail: "",
};
const securityLabels: Record<SmtpForm["security"], string> = {
  starttls: "STARTTLS (587)",
  tls: "TLS (465)",
  none: "None",
};

async function settingsRequest(path = "", options: RequestInit = {}) {
  const token = getAdminToken();
  const origin = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "");
  const response = await fetch(`${origin}/api/admin/settings${path}`, {
    ...options, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });
  const result = await response.json().catch(() => ({}));
  if (response.status === 401) throw new Error("Your session has expired. Please sign in again.");
  if (response.status === 403) throw new Error("Your account does not have permission to access these settings.");
  if (!response.ok) throw new Error(result.errors?.[0]?.msg || "Unable to complete the settings request.");
  return result;
}

function Field({ id, label, hint, className, children }: { id: string; label: string; hint?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={cn("min-w-0 space-y-2", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && <p id={`${id}-hint`} className="text-xs leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={title} className="space-y-3 px-5 py-4">
      <h3 className="eyebrow">{title}</h3>
      {children}
    </div>
  );
}

function Notice({ tone, children }: { tone: "error" | "success"; children: ReactNode }) {
  return tone === "error"
    ? <p role="alert" className="border-l-2 border-destructive bg-destructive/5 px-3 py-2 text-sm text-destructive">{children}</p>
    : <p role="status" className="border-l-2 border-tier-public bg-tier-public/5 px-3 py-2 text-sm">{children}</p>;
}

export default function EmailSettings() {
  const [saved, setSaved] = useState<ApplicationSettings | null>(null);
  const [form, setForm] = useState<SmtpForm>(defaults);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [clearPassword, setClearPassword] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [notice, setNotice] = useState("");
  const [testTo, setTestTo] = useState("");
  const [testError, setTestError] = useState("");
  const [testNotice, setTestNotice] = useState("");

  function acceptSettings(result: ApplicationSettings) {
    const { hasPassword, ...configuration } = result.smtp;
    setSaved(result);
    setForm(configuration);
    setPassword("");
    setClearPassword(false);
    setShowPassword(false);
    setTestTo(value => value || result.smtp.supportEmail || result.smtp.fromEmail);
  }

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    setSaveError("");
    setNotice("");
    settingsRequest("", { signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) acceptSettings(result); })
      .catch(cause => { if (!controller.signal.aborted) setLoadError(cause.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [refresh]);

  const savedForm = saved ? Object.fromEntries(Object.entries(saved.smtp).filter(([key]) => key !== "hasPassword")) : defaults;
  const dirty = JSON.stringify(form) !== JSON.stringify(savedForm) || !!password || clearPassword;
  const busy = saving || testing;
  function update<K extends keyof SmtpForm>(key: K, value: SmtpForm[K]) {
    setForm(current => ({ ...current, [key]: value }));
    setNotice("");
    setTestNotice("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!saved) return;
    setSaving(true);
    setSaveError("");
    setNotice("");
    setTestNotice("");
    try {
      const result = await settingsRequest("/smtp", {
        method: "PATCH", body: JSON.stringify({ version: saved.version, smtp: { ...form, password, clearPassword } }),
      });
      acceptSettings(result);
      setNotice("SMTP settings saved. Outgoing emails will use this configuration.");
    } catch (cause) { setSaveError(cause instanceof Error ? cause.message : "Unable to save SMTP settings."); }
    finally { setSaving(false); }
  }

  async function sendTest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTesting(true);
    setTestError("");
    setTestNotice("");
    try {
      const result = await settingsRequest("/smtp/test", { method: "POST", body: JSON.stringify({ to: testTo.trim() }) });
      setTestNotice(result.message);
    } catch (cause) { setTestError(cause instanceof Error ? cause.message : "Unable to send the test email."); }
    finally { setTesting(false); }
  }

  if (loading && !saved) {
    return <p role="status" className="flex items-center gap-3 py-10 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> Loading settings…</p>;
  }

  if (loadError) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 border-l-2 border-destructive bg-destructive/5 px-4 py-3 text-destructive">
        {loadError}
        <Button size="sm" variant="outline" onClick={() => setRefresh(value => value + 1)}>Try again</Button>
      </div>
    );
  }

  const testBlockedReason = dirty
    ? "Save your changes before sending a test."
    : !saved?.smtp.enabled
      ? "Turn on outgoing email and save to run a test."
      : "";
  const testBlocked = busy || !!testBlockedReason;

  return (
    <section aria-labelledby="smtp-title" className="border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b px-5 py-4">
        <div>
          <h2 id="smtp-title" className="text-xl font-semibold">Outgoing email (SMTP)</h2>
          <p className="text-sm text-muted-foreground">Password resets, review decisions and website enquiries.</p>
        </div>
        <div className="flex items-center gap-4">
          <label htmlFor="smtp-enabled" className="flex cursor-pointer items-center gap-2 text-sm font-medium">
            <Switch id="smtp-enabled" disabled={busy} checked={form.enabled} onCheckedChange={checked => update("enabled", checked)} />
            {form.enabled ? "Enabled" : "Disabled"}
          </label>
          <Dialog onOpenChange={() => { setTestError(""); setTestNotice(""); }}>
            <DialogTrigger asChild>
              <Button type="button" variant="outline" size="sm"><Send /> Send test</Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Send a test email</DialogTitle>
                <DialogDescription>
                  {testBlockedReason || "Checks the saved connection, sign-in and sender. Inbox delivery depends on your provider."}
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={sendTest} className="space-y-4">
                <Field id="smtp-test-to" label="Recipient">
                  <Input id="smtp-test-to" type="email" required maxLength={254} value={testTo} onChange={event => setTestTo(event.target.value)} disabled={testBlocked} placeholder="you@example.com" />
                </Field>
                {testError && <Notice tone="error">{testError}</Notice>}
                {testNotice && <Notice tone="success">{testNotice}</Notice>}
                <Button type="submit" className="w-full" disabled={testBlocked}>
                  {testing ? <Loader2 className="animate-spin" /> : <Send />}
                  {testing ? "Sending…" : "Send test email"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <form onSubmit={save} aria-labelledby="smtp-title">
        <fieldset disabled={busy} className="min-w-0">
          <div className="grid divide-y xl:grid-cols-2 xl:divide-x xl:divide-y-0">
            <div className="min-w-0 divide-y">
              <Group title="Server">
                <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_6rem_10rem]">
                  <Field id="smtp-host" label="Host">
                    <Input id="smtp-host" required={form.enabled} maxLength={253} placeholder="smtp.example.com" autoComplete="off" spellCheck={false} value={form.host} onChange={event => update("host", event.target.value)} />
                  </Field>
                  <Field id="smtp-port" label="Port">
                    <Input id="smtp-port" required type="number" min={1} max={65535} step={1} value={form.port || ""} onChange={event => update("port", Number(event.target.value))} />
                  </Field>
                  <Field id="smtp-security" label="Encryption">
                    <Select value={form.security} onValueChange={value => update("security", value as SmtpForm["security"])} disabled={busy}>
                      <SelectTrigger id="smtp-security"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(securityLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </Field>
                </div>
              </Group>

              <Group title="Authentication">
                <label htmlFor="smtp-auth" className="flex w-fit cursor-pointer items-center gap-2 text-sm">
                  <Checkbox id="smtp-auth" checked={form.authEnabled} onCheckedChange={checked => update("authEnabled", checked === true)} />
                  Server requires authentication
                </label>

                {form.authEnabled && (
                  <div className="grid items-start gap-4 sm:grid-cols-2">
                    <Field id="smtp-username" label="Username">
                      <Input id="smtp-username" required={form.enabled} autoComplete="off" maxLength={254} value={form.username} onChange={event => update("username", event.target.value)} />
                    </Field>
                    <Field
                      id="smtp-password"
                      label="Password"
                      hint={saved?.smtp.hasPassword ? "Saved and never displayed. Leave blank to keep it." : "Password or app password from your provider."}
                    >
                      <div className="relative">
                        <Input
                          id="smtp-password"
                          type={showPassword ? "text" : "password"}
                          autoComplete="new-password"
                          aria-describedby="smtp-password-hint"
                          required={form.enabled && !saved?.smtp.hasPassword}
                          maxLength={4096}
                          placeholder={saved?.smtp.hasPassword ? "••••••••" : ""}
                          className="pr-11"
                          value={password}
                          onChange={event => { setPassword(event.target.value); if (event.target.value) setClearPassword(false); setNotice(""); setTestNotice(""); }}
                        />
                        <button
                          type="button"
                          aria-label={showPassword ? "Hide SMTP password" : "Show SMTP password"}
                          onClick={() => setShowPassword(value => !value)}
                          className="absolute right-1 top-1/2 -translate-y-1/2 rounded-sm p-2 text-muted-foreground hover:text-foreground"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </Field>
                  </div>
                )}

                {saved?.smtp.hasPassword && form.authEnabled && (
                  <label htmlFor="smtp-clear" className="flex w-fit cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                    <Checkbox id="smtp-clear" checked={clearPassword} onCheckedChange={checked => { setClearPassword(checked === true); setPassword(""); setNotice(""); }} />
                    Remove the saved password
                  </label>
                )}
              </Group>
            </div>

            <Group title="Sender">
              <div className="grid items-start gap-4 sm:grid-cols-2">
                <Field id="smtp-from-name" label="Sender name">
                  <Input id="smtp-from-name" maxLength={100} value={form.fromName} onChange={event => update("fromName", event.target.value)} placeholder="Heritage Repository" />
                </Field>
                <Field id="smtp-from-email" label="Sender email">
                  <Input id="smtp-from-email" type="email" required={form.enabled} maxLength={254} value={form.fromEmail} onChange={event => update("fromEmail", event.target.value)} placeholder="notifications@example.com" />
                </Field>
                <Field id="smtp-reply-to" label="Reply-to (optional)">
                  <Input id="smtp-reply-to" type="email" maxLength={254} value={form.replyTo} onChange={event => update("replyTo", event.target.value)} />
                </Field>
                <Field id="smtp-support" label="Support email (optional)" hint="Contact address shown in emails.">
                  <Input id="smtp-support" type="email" aria-describedby="smtp-support-hint" maxLength={254} value={form.supportEmail} onChange={event => update("supportEmail", event.target.value)} />
                </Field>
                <Field id="smtp-contact" className="sm:col-span-2" label="Enquiry inbox (optional)" hint="Receives contact-form messages. Falls back to support, then sender.">
                  <Input id="smtp-contact" type="email" aria-describedby="smtp-contact-hint" maxLength={254} value={form.contactEmail} onChange={event => update("contactEmail", event.target.value)} />
                </Field>
              </div>
            </Group>
          </div>
        </fieldset>

        <div className="bottom-0 z-10 space-y-2 border-t bg-card px-5 py-3 sm:sticky">
          {saveError && <Notice tone="error">{saveError}</Notice>}
          {notice && <Notice tone="success">{notice}</Notice>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {dirty
                ? <span className="font-medium text-tier-restricted">Unsaved changes</span>
                : saved?.updatedAt ? `Last saved ${new Date(saved.updatedAt).toLocaleString()}` : "Not saved yet"}
            </p>
            <div className="flex gap-2">
              <Button type="button" variant="ghost" size="sm" disabled={loading || busy} onClick={() => setRefresh(value => value + 1)}>
                <RefreshCw className={loading ? "animate-spin" : ""} /> Reload
              </Button>
              {dirty && (
                <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => saved && acceptSettings(saved)}>Discard</Button>
              )}
              <Button type="submit" size="sm" disabled={busy || !dirty}>
                {saving ? <Loader2 className="animate-spin" /> : <Save />}
                {saving ? "Saving…" : "Save settings"}
              </Button>
            </div>
          </div>
        </div>
      </form>
    </section>
  );
}

import { getAdminToken } from "@/lib/adminAuth";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Eye, EyeOff, Loader2, RefreshCw, Save, Send } from "lucide-react";
import type { ApplicationSettings, SmtpSettings } from "@/types/Settings";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

type SmtpForm = Omit<SmtpSettings, "hasPassword">;
const defaults: SmtpForm = {
  enabled: false, host: "", port: 587, security: "starttls", authEnabled: true,
  username: "", fromName: "Heritage Repository", fromEmail: "", replyTo: "", contactEmail: "", supportEmail: "",
};
const securityLabels: Record<SmtpForm["security"], string> = {
  starttls: "STARTTLS · usually port 587",
  tls: "TLS · usually port 465",
  none: "None · trusted network only",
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

// A form section: title and explanation on the left, its fields on the right.
function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-10 gap-y-5 border-b py-8 first:pt-0 md:grid-cols-[13rem_minmax(0,1fr)]">
      <div>
        <h2 className="text-2xl font-semibold leading-tight">{title}</h2>
        <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="min-w-0 space-y-5">{children}</div>
    </section>
  );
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

function Notice({ tone, children }: { tone: "error" | "success"; children: ReactNode }) {
  return tone === "error"
    ? <p role="alert" className="border-l-2 border-destructive bg-destructive/5 px-4 py-3 text-sm text-destructive">{children}</p>
    : <p role="status" className="border-l-2 border-tier-public bg-tier-public/5 px-4 py-3 text-sm">{children}</p>;
}

export default function Settings() {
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

  const reload = (
    <Button variant="outline" size="sm" disabled={loading || busy} onClick={() => setRefresh(value => value + 1)}>
      <RefreshCw className={loading ? "animate-spin" : ""} /> Reload
    </Button>
  );

  if (loading && !saved) {
    return (
      <div>
        <PageHeader eyebrow="System · Configuration" title="Settings" actions={reload} />
        <p role="status" className="flex items-center gap-3 py-16 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /> Loading settings…</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div>
        <PageHeader eyebrow="System · Configuration" title="Settings" />
        <div role="alert" className="flex flex-wrap items-center gap-3 border-l-2 border-destructive bg-destructive/5 px-4 py-3 text-destructive">
          {loadError}
          <Button size="sm" variant="outline" onClick={() => setRefresh(value => value + 1)}>Try again</Button>
        </div>
      </div>
    );
  }

  const enabled = !!saved?.smtp.enabled;
  const testBlocked = busy || !enabled || dirty;
  const summary: [string, ReactNode][] = [
    ["Server", saved?.smtp.host ? `${saved.smtp.host}:${saved.smtp.port}` : "Not set"],
    ["Encryption", saved ? securityLabels[saved.smtp.security].split(" · ")[0] : "—"],
    ["Sign-in", saved?.smtp.authEnabled ? (saved.smtp.hasPassword ? `${saved.smtp.username || "—"} · password saved` : "Password missing") : "Not required"],
    ["Sender", saved?.smtp.fromEmail ? `${saved.smtp.fromName || "—"} <${saved.smtp.fromEmail}>` : "Not set"],
    ["Last saved", saved?.updatedAt ? new Date(saved.updatedAt).toLocaleString() : "Never"],
  ];

  return (
    <div>
      <PageHeader
        eyebrow="System · Configuration"
        title="Settings"
        description="Outgoing email for password resets, review decisions and website enquiries."
        actions={reload}
      />

      <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_22rem] 2xl:grid-cols-[minmax(0,1fr)_24rem]">
        {/* Configuration form */}
        <form onSubmit={save} className="min-w-0" aria-labelledby="smtp-title">
          <h2 id="smtp-title" className="sr-only">Email (SMTP) configuration</h2>
          <fieldset disabled={busy} className="min-w-0">
            <Section title="Delivery" description="Nothing is sent until outgoing email is switched on and saved.">
              <label htmlFor="smtp-enabled" className="flex cursor-pointer items-center justify-between gap-6 border bg-card px-5 py-4">
                <span>
                  <span className="block font-medium">Enable outgoing email</span>
                  <span className="block text-sm text-muted-foreground">Password resets, review decisions and enquiry notifications.</span>
                </span>
                <Switch id="smtp-enabled" checked={form.enabled} onCheckedChange={checked => update("enabled", checked)} />
              </label>
            </Section>

            <Section title="SMTP server" description="Connection details from your email provider, e.g. Gmail, Outlook or SES.">
              <div className="grid gap-5 sm:grid-cols-6">
                <Field id="smtp-host" label="Host" className="sm:col-span-6 lg:col-span-3">
                  <Input id="smtp-host" required={form.enabled} maxLength={253} placeholder="smtp.example.com" autoComplete="off" spellCheck={false} value={form.host} onChange={event => update("host", event.target.value)} />
                </Field>
                <Field id="smtp-port" label="Port" className="sm:col-span-2 lg:col-span-1">
                  <Input id="smtp-port" required type="number" min={1} max={65535} step={1} value={form.port || ""} onChange={event => update("port", Number(event.target.value))} />
                </Field>
                <Field id="smtp-security" label="Encryption" className="sm:col-span-4 lg:col-span-2">
                  <Select value={form.security} onValueChange={value => update("security", value as SmtpForm["security"])} disabled={busy}>
                    <SelectTrigger id="smtp-security"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(securityLabels).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </Field>
              </div>

              <label htmlFor="smtp-auth" className="flex cursor-pointer items-center gap-3 text-sm">
                <Checkbox id="smtp-auth" checked={form.authEnabled} onCheckedChange={checked => update("authEnabled", checked === true)} />
                Server requires authentication
              </label>

              <div className={cn("grid gap-5 sm:grid-cols-2", !form.authEnabled && "opacity-50")}>
                <Field id="smtp-username" label="Username">
                  <Input id="smtp-username" required={form.enabled && form.authEnabled} disabled={!form.authEnabled} autoComplete="off" maxLength={254} value={form.username} onChange={event => update("username", event.target.value)} />
                </Field>
                <Field
                  id="smtp-password"
                  label="Password"
                  hint={saved?.smtp.hasPassword ? "A password is saved and never displayed. Leave blank to keep it." : "The password or app password from your email provider."}
                >
                  <div className="relative">
                    <Input
                      id="smtp-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      aria-describedby="smtp-password-hint"
                      disabled={!form.authEnabled}
                      required={form.enabled && form.authEnabled && !saved?.smtp.hasPassword}
                      maxLength={4096}
                      placeholder={saved?.smtp.hasPassword ? "••••••••  (saved)" : "Enter SMTP or app password"}
                      className="pr-11"
                      value={password}
                      onChange={event => { setPassword(event.target.value); if (event.target.value) setClearPassword(false); setNotice(""); setTestNotice(""); }}
                    />
                    <button
                      type="button"
                      disabled={!form.authEnabled}
                      aria-label={showPassword ? "Hide SMTP password" : "Show SMTP password"}
                      onClick={() => setShowPassword(value => !value)}
                      className="absolute right-1 top-1/2 -translate-y-1/2 rounded-sm p-2 text-muted-foreground hover:text-foreground disabled:opacity-50"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </Field>
              </div>

              {saved?.smtp.hasPassword && form.authEnabled && (
                <label htmlFor="smtp-clear" className="flex cursor-pointer items-center gap-3 text-sm text-muted-foreground">
                  <Checkbox id="smtp-clear" checked={clearPassword} onCheckedChange={checked => { setClearPassword(checked === true); setPassword(""); setNotice(""); }} />
                  Remove the saved password
                </label>
              )}
            </Section>

            <Section title="Sender" description="Who emails appear to come from, and where replies and enquiries go.">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="smtp-from-name" label="Sender name">
                  <Input id="smtp-from-name" maxLength={100} value={form.fromName} onChange={event => update("fromName", event.target.value)} placeholder="Heritage Repository" />
                </Field>
                <Field id="smtp-from-email" label="Sender email">
                  <Input id="smtp-from-email" type="email" required={form.enabled} maxLength={254} value={form.fromEmail} onChange={event => update("fromEmail", event.target.value)} placeholder="notifications@example.com" />
                </Field>
                <Field id="smtp-reply-to" label="Reply-to · optional" hint="Used unless an email sets its own reply-to.">
                  <Input id="smtp-reply-to" type="email" aria-describedby="smtp-reply-to-hint" maxLength={254} value={form.replyTo} onChange={event => update("replyTo", event.target.value)} />
                </Field>
                <Field id="smtp-support" label="Support email · optional" hint="Shown as the contact address in email templates.">
                  <Input id="smtp-support" type="email" aria-describedby="smtp-support-hint" maxLength={254} value={form.supportEmail} onChange={event => update("supportEmail", event.target.value)} />
                </Field>
                <Field id="smtp-contact" label="Website enquiry inbox · optional" className="sm:col-span-2" hint="Contact-form notifications go here. Falls back to the support email, then the sender email.">
                  <Input id="smtp-contact" type="email" aria-describedby="smtp-contact-hint" maxLength={254} value={form.contactEmail} onChange={event => update("contactEmail", event.target.value)} />
                </Field>
              </div>
            </Section>
          </fieldset>

          {/* Save bar stays in view while editing a long form. */}
          <div className="sticky bottom-0 z-10 -mx-1 mt-6 space-y-3 border-t-2 border-foreground bg-background/95 px-1 py-4 backdrop-blur">
            {saveError && <Notice tone="error">{saveError}</Notice>}
            {notice && <Notice tone="success">{notice}</Notice>}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                {dirty ? <span className="font-medium text-tier-restricted">You have unsaved changes.</span> : "All changes saved."}
              </p>
              <div className="flex gap-2">
                {dirty && (
                  <Button type="button" variant="ghost" disabled={busy} onClick={() => saved && acceptSettings(saved)}>Discard</Button>
                )}
                <Button type="submit" disabled={busy || !dirty}>
                  {saving ? <Loader2 className="animate-spin" /> : <Save />}
                  {saving ? "Saving…" : "Save settings"}
                </Button>
              </div>
            </div>
          </div>
        </form>

        {/* Live status and test */}
        <aside className="space-y-6 xl:sticky xl:top-8 xl:self-start">
          <section aria-labelledby="status-title" className="bg-secondary text-secondary-foreground">
            <div aria-hidden="true" className="shawl-band h-1.5" />
            <div className="p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 id="status-title" className="text-2xl font-semibold">Email status</h2>
                <Badge variant={enabled ? "success" : "outline"} className={enabled ? "" : "border-secondary-foreground/30 text-secondary-foreground/70"}>
                  {enabled ? "Enabled" : "Disabled"}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-secondary-foreground/60">Saved configuration currently in use.</p>
              <dl className="mt-5 divide-y divide-secondary-foreground/10 border-t border-secondary-foreground/10 text-sm">
                {summary.map(([label, value]) => (
                  <div key={label} className="grid grid-cols-[6rem_minmax(0,1fr)] gap-3 py-2.5">
                    <dt className="eyebrow pt-0.5 text-secondary-foreground/50">{label}</dt>
                    <dd className="break-words">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>

          <section aria-labelledby="test-title" className="border border-t-2 border-t-foreground bg-card p-6">
            <h2 id="test-title" className="text-2xl font-semibold">Send a test email</h2>
            <p className="mt-1 text-sm text-muted-foreground">Checks the saved connection, sign-in and sender.</p>
            <form onSubmit={sendTest} className="mt-5 space-y-4">
              <Field id="smtp-test-to" label="Recipient">
                <Input id="smtp-test-to" type="email" required maxLength={254} value={testTo} onChange={event => setTestTo(event.target.value)} disabled={testBlocked} placeholder="you@example.com" />
              </Field>
              <Button type="submit" variant="outline" className="w-full" disabled={testBlocked}>
                {testing ? <Loader2 className="animate-spin" /> : <Send />}
                {testing ? "Sending…" : "Send test email"}
              </Button>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {dirty
                  ? "Save your changes before sending a test."
                  : !enabled
                    ? "Enable and save outgoing email to run a test."
                    : "A successful test means the server accepted the email; inbox delivery depends on your provider."}
              </p>
              {testError && <Notice tone="error">{testError}</Notice>}
              {testNotice && <Notice tone="success">{testNotice}</Notice>}
            </form>
          </section>
        </aside>
      </div>
    </div>
  );
}

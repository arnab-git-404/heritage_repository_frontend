import { useEffect, useState, type FormEvent } from "react";
import { ChevronDown, Mail, RefreshCw, Save, Send, Settings as SettingsIcon } from "lucide-react";
import type { ApplicationSettings, SmtpSettings } from "@/types/Settings";
import "./Settings.css";

type SmtpForm = Omit<SmtpSettings, "hasPassword">;
const defaults: SmtpForm = {
  enabled: false, host: "", port: 587, security: "starttls", authEnabled: true,
  username: "", fromName: "Heritage Repository", fromEmail: "", replyTo: "", contactEmail: "", supportEmail: "",
};

async function settingsRequest(path = "", options: RequestInit = {}) {
  const token = localStorage.getItem("adminToken") || localStorage.getItem("auth_token");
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

  return (
    <div className="settings-page">
      <header className="settings-heading">
        <div><span className="settings-eyebrow"><SettingsIcon size={16} aria-hidden="true" />Application configuration</span><h1>Software settings</h1><p>Manage the configuration used across your application.</p></div>
        <button type="button" className="settings-button settings-button-secondary" disabled={loading || busy} onClick={() => setRefresh(value => value + 1)}><RefreshCw size={16} aria-hidden="true" />Reload settings</button>
      </header>

      {loading ? <p role="status" className="settings-loading">Loading settings...</p> : loadError ? <div role="alert" className="settings-message settings-message-error"><p>{loadError}</p><button type="button" className="settings-button settings-button-secondary" onClick={() => setRefresh(value => value + 1)}>Try again</button></div> : <div className="settings-layout">
        <nav className="settings-navigation" aria-label="Settings sections"><a href="#smtp-settings" aria-current="page"><Mail size={18} aria-hidden="true" /><span>Email (SMTP)</span></a></nav>
        <div className="settings-content">
          <section id="smtp-settings" className="settings-card" aria-labelledby="smtp-title">
            <header className="settings-card-heading"><div><h2 id="smtp-title">Email configuration</h2><p>Connect your SMTP provider for password resets and application notifications.</p></div><span className={`settings-status ${saved?.smtp.enabled ? "settings-status-enabled" : ""}`}>{saved?.smtp.enabled ? "Enabled" : "Disabled"}</span></header>
            <form onSubmit={save}>
              <fieldset className="settings-fields" disabled={busy}>
                <label className="settings-checkbox settings-enabled"><input type="checkbox" checked={form.enabled} onChange={event => update("enabled", event.target.checked)} /><span><strong>Enable outgoing email</strong><small>Emails are sent only when this is enabled and saved.</small></span></label>
                <h3>SMTP server</h3>
                <div className="settings-grid">
                  <label className="settings-field settings-field-wide"><span>SMTP host</span><input required={form.enabled} maxLength={253} placeholder="smtp.example.com" autoComplete="off" spellCheck={false} value={form.host} onChange={event => update("host", event.target.value)} /></label>
                  <label className="settings-field"><span>Port</span><input required type="number" min={1} max={65535} step={1} value={form.port || ""} onChange={event => update("port", Number(event.target.value))} /></label>
                  <label className="settings-field"><span>Encryption</span><span className="settings-select"><select value={form.security} onChange={event => update("security", event.target.value as SmtpForm["security"])}><option value="starttls">STARTTLS (usually port 587)</option><option value="tls">TLS (usually port 465)</option><option value="none">None (trusted network only)</option></select><ChevronDown size={16} aria-hidden="true" /></span></label>
                </div>
                <label className="settings-checkbox"><input type="checkbox" checked={form.authEnabled} onChange={event => update("authEnabled", event.target.checked)} /><span>SMTP server requires authentication</span></label>
                <div className="settings-grid">
                  <label className="settings-field"><span>SMTP username</span><input required={form.enabled && form.authEnabled} disabled={!form.authEnabled} autoComplete="off" maxLength={254} value={form.username} onChange={event => update("username", event.target.value)} /></label>
                  <div className="settings-field"><label htmlFor="smtp-password">SMTP password</label><div className="settings-password"><input id="smtp-password" type={showPassword ? "text" : "password"} autoComplete="new-password" disabled={!form.authEnabled} required={form.enabled && form.authEnabled && !saved?.smtp.hasPassword} maxLength={4096} placeholder={saved?.smtp.hasPassword ? "Leave blank to keep saved password" : "Enter SMTP or app password"} value={password} onChange={event => { setPassword(event.target.value); if (event.target.value) setClearPassword(false); setNotice(""); setTestNotice(""); }} /><button type="button" disabled={!form.authEnabled} aria-label={showPassword ? "Hide SMTP password" : "Show SMTP password"} onClick={() => setShowPassword(value => !value)}>{showPassword ? "Hide" : "Show"}</button></div><small>{saved?.smtp.hasPassword ? "A password is saved. Its value is never displayed." : "Use the password or app password supplied by your email provider."}</small></div>
                </div>
                {saved?.smtp.hasPassword && <label className="settings-checkbox"><input type="checkbox" checked={clearPassword} onChange={event => { setClearPassword(event.target.checked); setPassword(""); setNotice(""); }} /><span>Remove the saved password</span></label>}
                <h3>Sender details</h3>
                <div className="settings-grid">
                  <label className="settings-field"><span>Sender name</span><input maxLength={100} value={form.fromName} onChange={event => update("fromName", event.target.value)} placeholder="Heritage Repository" /></label>
                  <label className="settings-field"><span>Sender email</span><input type="email" required={form.enabled} maxLength={254} value={form.fromEmail} onChange={event => update("fromEmail", event.target.value)} placeholder="notifications@example.com" /></label>
                  <label className="settings-field"><span>Reply-to email (optional)</span><input type="email" maxLength={254} value={form.replyTo} onChange={event => update("replyTo", event.target.value)} /><small>Replies use this address unless an email provides its own reply-to.</small></label>
                  <label className="settings-field"><span>Support email (optional)</span><input type="email" maxLength={254} value={form.supportEmail} onChange={event => update("supportEmail", event.target.value)} /><small>Contact address used in application email templates.</small></label>
                  <label className="settings-field settings-field-wide"><span>Website enquiry inbox (optional)</span><input type="email" maxLength={254} value={form.contactEmail} onChange={event => update("contactEmail", event.target.value)} /><small>Website contact notifications go here. Defaults to the support email, then the sender email.</small></label>
                </div>
              </fieldset>
              {saveError && <p role="alert" className="settings-message settings-message-error">{saveError}</p>}
              {notice && <p role="status" className="settings-message settings-message-success">{notice}</p>}
              <footer className="settings-card-footer"><span>{saved?.updatedAt ? `Last saved ${new Date(saved.updatedAt).toLocaleString()}` : "Configuration has not been saved yet."}</span><button type="submit" className="settings-button settings-button-primary" disabled={busy || !dirty}><Save size={16} aria-hidden="true" />{saving ? "Saving..." : "Save SMTP settings"}</button></footer>
            </form>
          </section>

          <section className="settings-card" aria-labelledby="smtp-test-title"><header className="settings-card-heading"><div><h2 id="smtp-test-title">Send a test email</h2><p>Check the saved connection, authentication, and sender configuration.</p></div></header><form className="settings-test-form" onSubmit={sendTest}><label className="settings-field"><span>Recipient email</span><input type="email" required maxLength={254} value={testTo} onChange={event => setTestTo(event.target.value)} disabled={busy || !saved?.smtp.enabled || dirty} placeholder="you@example.com" /></label><button className="settings-button settings-button-secondary" type="submit" disabled={busy || !saved?.smtp.enabled || dirty}><Send size={16} aria-hidden="true" />{testing ? "Sending..." : "Send test email"}</button><p className="settings-test-hint">{dirty ? "Save your changes before sending a test email." : !saved?.smtp.enabled ? "Enable and save outgoing email to run a test." : "A successful test means the SMTP server accepted the email; inbox delivery depends on your provider."}</p>{testError && <p role="alert" className="settings-message settings-message-error">{testError}</p>}{testNotice && <p role="status" className="settings-message settings-message-success">{testNotice}</p>}</form></section>
        </div>
      </div>}
    </div>
  );
}

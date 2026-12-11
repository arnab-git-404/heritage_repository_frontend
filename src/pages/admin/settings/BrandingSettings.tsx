import { useRef, useState, type ChangeEvent } from "react";
import { Loader2, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import BrandLogo from "@/components/BrandLogo";
import { getAdminToken } from "@/lib/adminAuth";
import { API_ORIGIN, setLogoUrl, useLogoUrl } from "@/lib/branding";

const types = ["image/png", "image/jpeg", "image/webp"];

export default function BrandingSettings() {
  const logoUrl = useLogoUrl();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function change(method: "PUT" | "DELETE", body?: FormData) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`${API_ORIGIN}/api/admin/settings/logo`, { method, body, headers: { Authorization: `Bearer ${getAdminToken()}` } });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.errors?.[0]?.msg || "Unable to update the logo.");
      setLogoUrl(result.logoUrl);
      setNotice(method === "PUT" ? "Logo uploaded." : "Logo removed.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to update the logo."); }
    finally { setBusy(false); }
  }

  function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // so the same file can be chosen again
    if (!file) return;
    setNotice("");
    if (!types.includes(file.type)) return setError("Choose a PNG, JPG or WebP image.");
    if (file.size > 1024 * 1024) return setError("The logo must be 1 MB or smaller.");
    const body = new FormData();
    body.append("logo", file);
    change("PUT", body);
  }

  const preview = (
    <BrandLogo className="h-14">
      <span className="font-display text-2xl font-semibold">Heritage Repository</span>
    </BrandLogo>
  );

  return (
    <section aria-labelledby="logo-title" className="border bg-card">
      <div className="border-b px-5 py-4">
        <h2 id="logo-title" className="text-xl font-semibold">Logo</h2>
        <p className="text-sm text-muted-foreground">Shown in the admin console, sign-in pages, contributor workspace and public website.</p>
      </div>
      <div className="grid gap-5 px-5 py-4 md:grid-cols-2">
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">PNG, JPG or WebP, up to 1 MB. A wide logo with a transparent background works best.</p>
          <input ref={input} type="file" accept={types.join(",")} onChange={upload} className="hidden" />
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" disabled={busy} onClick={() => input.current?.click()}>
              {busy ? <Loader2 className="animate-spin" /> : <Upload />} {logoUrl ? "Replace logo" : "Upload logo"}
            </Button>
            {logoUrl && (
              <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => change("DELETE")}><Trash2 /> Remove</Button>
            )}
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          {notice && <p role="status" className="text-sm">{notice}</p>}
        </div>
        <div>
          <h3 className="eyebrow mb-2">Preview</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex h-24 items-center justify-center border bg-background px-4 text-center">{preview}</div>
            <div className="flex h-24 items-center justify-center bg-sidebar px-4 text-center text-sidebar-foreground [&_img]:bg-white [&_img]:p-1">{preview}</div>
          </div>
        </div>
      </div>
    </section>
  );
}

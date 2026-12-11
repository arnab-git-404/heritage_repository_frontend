import { Fragment, useState } from "react";
import { CheckCircle, XCircle } from "lucide-react";
import { adminFetch } from "@/lib/adminAuth";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { FilePreview } from "@/components/FilePreview";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RejectionReasonSelect, withReason } from "@/components/admin/RejectionReason";
import { ActionDialog } from "@/components/admin/SubmissionReview";
import type { AmendmentRequest } from "@/types/AmendmentRequest";

// Shared pieces of the admin amendment list and detail pages.

/** `field` is the name the API reports as changed; `key` is where its value sits in a version snapshot. */
const row = (field: string, label: string, key = field) => ({ field, label, key });
const consent = (key: string, label: string) => row("consent", label, `consent.${key}`);

const SECTIONS = [
  {
    title: "About the material",
    rows: [
      row("title", "Title"), row("description", "Description"), row("culturalSignificance", "Cultural significance"),
      row("backgroundInfo", "Background information"), row("keywords", "Keywords"), row("dateOfRecording", "Date of recording"),
    ],
  },
  {
    title: "Origin",
    rows: [
      row("country", "Country"), row("stateRegion", "State / Region"), row("village", "Village"), row("tribe", "Tribe"),
      row("clan", "Clan / sub-group"), row("culturalDomain", "Cultural domain"), row("language", "Language"),
    ],
  },
  {
    title: "Files",
    rows: [
      row("contentFileType", "File type"), row("contentFile", "Content file", "contentUrl"),
      row("translationFile", "Translation", "translationFileUrl"), row("verificationDoc", "Verification document", "verificationDocUrl"),
    ],
  },
  {
    title: "Consent",
    rows: [
      consent("consentType", "Consent type"), consent("consentNames", "Consent provider"), consent("consentDate", "Consent date"),
      consent("duration", "Duration"), consent("permissionType", "Permissions"), consent("digitalSignature", "Digital signature"),
      consent("fileType", "Document type"), consent("fileUrl", "Consent document"),
    ],
  },
  {
    title: "Access and warnings",
    rows: [row("accessTier", "Access tier"), row("contentWarnings", "Content warnings"), row("warningOtherText", "Other warning")],
  },
];

/** Readable names of the changed fields, e.g. ["Title", "Consent"]. */
export const changeLabels = (fields: { fieldName: string }[]) =>
  fields.map(({ fieldName }) =>
    fieldName === "consent"
      ? "Consent"
      : SECTIONS.flatMap((s) => s.rows).find((r) => r.field === fieldName)?.label ?? fieldName,
  );

const isEmpty = (value: unknown) => value === undefined || value === null || value === "" || (Array.isArray(value) && !value.length);
const isDate = (key: string) => key === "dateOfRecording" || key === "consent.consentDate";
const read = (data: unknown, key: string) => key.split(".").reduce((value, part) => value?.[part], data);
const comparable = (key: string, value: unknown) =>
  isEmpty(value) ? "" : isDate(key) ? String(value).slice(0, 10) : JSON.stringify(value);

function Value({ field, label, value }: { field: string; label: string; value: unknown }) {
  if (isEmpty(value)) return <span className="text-muted-foreground">—</span>;
  if (field.endsWith("Url")) return <FilePreview url={String(value)} title={label} />;
  // Dates are stored as midnight UTC, so they are shown in UTC to keep the same day.
  if (isDate(field)) {
    return <>{new Date(String(value)).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}</>;
  }
  if (Array.isArray(value)) {
    return (
      <span className="flex flex-wrap gap-1.5">
        {value.map((item) => <Badge key={String(item)} variant="secondary">{String(item)}</Badge>)}
      </span>
    );
  }
  return <span className="whitespace-pre-wrap break-words">{String(value)}</span>;
}

/** Current and proposed values side by side, grouped by section, with the changed ones highlighted. */
export function ComparisonTable({ before, after, changed, showAll, from, to }: {
  before: unknown;
  after: unknown;
  /** Field names the API reports as changed. */
  changed: string[];
  showAll: boolean;
  from: string;
  to: string;
}) {
  const sections = SECTIONS.map((section) => ({
    ...section,
    rows: section.rows
      .map((r) => ({
        ...r,
        // Consent is reported as one field, so its rows are compared one by one.
        isChanged: changed.includes(r.field) && (r.field !== "consent" || comparable(r.key, read(before, r.key)) !== comparable(r.key, read(after, r.key))),
      }))
      .filter((r) => showAll || r.isChanged),
  })).filter((section) => section.rows.length);

  if (!sections.length) return <p className="p-6 text-center text-sm text-muted-foreground">No field differences found.</p>;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[40rem] table-fixed text-sm">
        <thead>
          <tr className="border-b bg-muted/60 text-left">
            <th scope="col" className="eyebrow w-48 px-4 py-2">Field</th>
            <th scope="col" className="eyebrow px-4 py-2">Current ({from})</th>
            <th scope="col" className="eyebrow px-4 py-2">Proposed ({to})</th>
          </tr>
        </thead>
        <tbody>
          {sections.map((section) => (
            <Fragment key={section.title}>
              <tr className="border-t">
                <th colSpan={3} scope="colgroup" className="eyebrow bg-muted/30 px-4 py-1.5 text-left">{section.title}</th>
              </tr>
              {section.rows.map((r) => (
                <tr key={r.key} className="border-t align-top">
                  <th scope="row" className="px-4 py-3 text-left font-medium">
                    {r.label}
                    {r.isChanged && showAll && <span className="ml-2 inline-block h-1.5 w-1.5 rounded-full bg-primary align-middle"><span className="sr-only">changed</span></span>}
                  </th>
                  <td className={cn("px-4 py-3", r.isChanged && "bg-destructive/5")}>
                    <Value field={r.key} label={r.label} value={read(before, r.key)} />
                  </td>
                  <td className={cn("px-4 py-3", r.isChanged && "bg-tier-public/10 font-medium")}>
                    <Value field={r.key} label={r.label} value={read(after, r.key)} />
                  </td>
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AmendmentStatusBadge({ status }: { status: AmendmentRequest["status"] }) {
  const variant = status === "approved" ? "success" : status === "rejected" ? "destructive" : "warning";
  return <Badge variant={variant}>{status}</Badge>;
}

export interface ReviewTarget {
  action: "approve" | "reject";
  id: string;
  title: string;
  from: number;
  to: number;
  summary: string;
}

/** Confirmation popup for approving or rejecting an amendment; the result is reported in a toast. */
export function AmendmentReviewDialog({ target, onClose, onDone }: {
  target: ReviewTarget | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const { toast } = useToast();
  const [notes, setNotes] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  if (!target) return null;
  const approving = target.action === "approve";
  const reviewNotes = approving ? notes.trim() : withReason(reason, notes);

  const close = () => {
    if (busy) return;
    setNotes("");
    setReason("");
    onClose();
  };

  const confirm = async () => {
    setBusy(true);
    try {
      await adminFetch(`/api/admin/amendments/${target.id}/review`, {
        method: "PATCH",
        body: JSON.stringify({ approved: approving, reviewNotes: reviewNotes || undefined }),
      });
      toast({
        title: approving ? "Amendment approved" : "Amendment rejected",
        description: approving ? `"${target.title}" is now v${target.to}.` : `"${target.title}" stays at v${target.from}.`,
      });
      setNotes("");
      setReason("");
      onClose();
      onDone();
    } catch (error) {
      toast({ title: "Review failed", description: (error as Error).message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <ActionDialog
      open
      onClose={close}
      title={approving ? "Approve this amendment?" : "Reject this amendment?"}
      description={
        approving
          ? `"${target.title}" will change from v${target.from} to v${target.to}. The contributor is told by email.`
          : `"${target.title}" stays at v${target.from}. The contributor receives your reason by email.`
      }
      confirmLabel={approving ? "Yes, approve" : "Reject amendment"}
      confirmIcon={approving ? CheckCircle : XCircle}
      variant={approving ? "success" : "destructive"}
      busyLabel={approving ? "Approving..." : "Rejecting..."}
      busy={busy}
      disabled={!approving && !reviewNotes}
      onConfirm={confirm}
    >
      <div className="space-y-4">
        <div className="rounded-sm border bg-muted/40 p-3 text-sm">
          <p className="eyebrow mb-1">Contributor's summary</p>
          <p className="max-h-32 overflow-y-auto whitespace-pre-line break-words">{target.summary}</p>
        </div>
        {!approving && <RejectionReasonSelect value={reason} onChange={setReason} />}
        <div className="space-y-2">
          <Label htmlFor="amendment-notes">{approving ? "Note to the contributor (optional)" : "Note to the contributor"}</Label>
          <Textarea id="amendment-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
          {!approving && !reviewNotes && <p className="text-xs text-muted-foreground">Choose a reason or write a note to reject.</p>}
        </div>
      </div>
    </ActionDialog>
  );
}

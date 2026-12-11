import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { AlertCircle, CheckCircle2, ChevronsRight, Save, Send, X, Loader2 } from "lucide-react";
import {
  EditableSubmission,
  FormChange,
  SUBMISSION_STEPS,
  SubmissionFields,
  SubmissionFormValues,
  emptySubmissionForm,
  existingFilesOf,
  formChanges,
  stepError,
  submissionToForm,
  toSubmissionFormData,
} from "@/components/submission/SubmissionFields";

interface Submission extends EditableSubmission {
  _id: string;
  status: string;
}

interface EditSubmissionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  submission: Submission | null;
  onSuccess: (updated: any) => void;
}

const SECTIONS = [...SUBMISSION_STEPS.map((step) => step.title), "Changes Summary"];

/** The contributor's own description of the change, as shown in both popups. */
const SummaryQuote = ({ text }: { text: string }) => (
  <div>
    <p className="eyebrow mb-2">Summary of changes</p>
    <p className="max-h-40 overflow-y-auto whitespace-pre-line break-words rounded-sm border bg-muted/40 p-3 text-sm">{text}</p>
  </div>
);

/** Old and new value of each edited field, so the contributor can check them before submitting. */
const ChangeList = ({ changes }: { changes: FormChange[] }) => (
  <div>
    <p className="eyebrow mb-2">What you changed ({changes.length})</p>
    <ul className="max-h-[40vh] divide-y overflow-y-auto rounded-sm border">
      {changes.map(({ label, before, after }) => (
        <li key={label} className="space-y-1.5 p-3 text-sm">
          <p className="font-semibold">{label}</p>
          <dl className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-baseline gap-x-2 gap-y-1">
            <dt className="text-xs text-muted-foreground">Before</dt>
            <dd className="whitespace-pre-wrap break-words rounded-sm bg-destructive/5 px-2 py-1 text-muted-foreground">{before || "—"}</dd>
            <dt className="text-xs text-muted-foreground">After</dt>
            <dd className="whitespace-pre-wrap break-words rounded-sm bg-tier-public/10 px-2 py-1 font-medium">{after || "—"}</dd>
          </dl>
        </li>
      ))}
    </ul>
  </div>
);

export const EditSubmissionModal = ({ open, onOpenChange, submission, onSuccess }: EditSubmissionModalProps) => {
  const [saving, setSaving] = useState(false);
  const [currentSection, setCurrentSection] = useState(1);
  const [validationError, setValidationError] = useState("");
  const [values, setValues] = useState<SubmissionFormValues>(emptySubmissionForm);
  const [changesSummary, setChangesSummary] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [submitError, setSubmitError] = useState("");
  /** The saved amendment; while set, the success popup replaces the form. */
  const [saved, setSaved] = useState<{
    data: { amendment: { currentVersion: number; proposedVersion: number; changesSummary: string } };
    title: string;
  } | null>(null);

  useEffect(() => {
    if (submission) {
      setValues(submissionToForm(submission));
      setChangesSummary("");
      setValidationError("");
    }
  }, [submission]);

  if (!submission) return null;

  const existing = existingFilesOf(submission);
  const changes = formChanges(submissionToForm(submission), values, existing);

  const requestSave = () => {
    for (let step = 1; step <= SUBMISSION_STEPS.length; step++) {
      const error = stepError(step, values, existing);
      if (error) {
        setCurrentSection(step);
        setValidationError(error);
        return;
      }
    }
    if (!changesSummary.trim()) {
      setValidationError("Changes summary is required");
      return;
    }

    setValidationError("");
    setSubmitError("");
    setConfirming(true);
  };

  const submit = async () => {
    setSaving(true);
    setSubmitError("");

    try {
      const token = localStorage.getItem("auth_token");
      const body = toSubmissionFormData(values);
      body.append("submissionId", submission._id);
      body.append("changesSummary", changesSummary);

      const res = await fetch(`${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/amendments`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.errors?.[0]?.msg || data?.message || "Failed to update");
      }

      setConfirming(false);
      setSaved({ data, title: values.title });
    } catch (error) {
      console.error("Error updating submission:", error);
      setSubmitError(error instanceof Error ? error.message : "Failed to update submission");
    } finally {
      setSaving(false);
    }
  };

  // onSuccess reloads the page behind and unmounts this component, so it waits until the popup is dismissed.
  const finish = () => {
    onSuccess(saved.data);
    onOpenChange(false);
    setSaved(null);
  };

  return (
    <>
    <Dialog open={open && !saved} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl">Edit Submission</DialogTitle>
          <DialogDescription>Update your submission details. Changes will require re-approval.</DialogDescription>
        </DialogHeader>

        {submission.status === "approved" && (
          <Alert className="border-tier-restricted bg-tier-restricted/5">
            <AlertCircle className="h-4 w-4 text-tier-restricted" />
            <AlertDescription className="text-tier-restricted">
              This submission is currently approved. Editing will reset its status to "pending" for review.
            </AlertDescription>
          </Alert>
        )}

        {validationError && (
          <Alert className="border-destructive bg-destructive/5">
            <AlertCircle className="h-4 w-4 text-destructive" />
            <AlertDescription className="text-destructive">{validationError}</AlertDescription>
          </Alert>
        )}

        <div className="flex gap-2 flex-wrap mb-4">
          {SECTIONS.map((section, idx) => (
            <Button
              key={section}
              variant={currentSection === idx + 1 ? "default" : "outline"}
              size="sm"
              onClick={() => setCurrentSection(idx + 1)}
              className="text-xs"
            >
              {idx + 1}. {section}
            </Button>
          ))}
        </div>

        {currentSection <= SUBMISSION_STEPS.length ? (
          <SubmissionFields
            step={currentSection}
            values={values}
            onChange={(patch) => setValues((prev) => ({ ...prev, ...patch }))}
            existing={existing}
          />
        ) : changes.length === 0 ? (
          <p role="status" className="rounded-sm border border-dashed p-6 text-center text-sm text-muted-foreground">
            You haven't changed anything yet. Edit at least one field, then come back here to describe your change.
          </p>
        ) : (
          <div className="space-y-4">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <strong>Important:</strong> Please describe what you changed in this submission. This helps the admin
                review your updates.
              </AlertDescription>
            </Alert>
            <div className="space-y-2">
              <Label htmlFor="edit-changes-summary">Summary of Changes * (What did you update?)</Label>
              <Textarea
                id="edit-changes-summary"
                value={changesSummary}
                onChange={(e) => setChangesSummary(e.target.value)}
                rows={3}
                placeholder="Example: Updated title from 'Old Title' to 'New Title', replaced main video file with better quality version, added new consent document"
                maxLength={500}
                required
              />
              <p className="text-xs text-muted-foreground">{changesSummary.length}/500 characters</p>
            </div>
          </div>
        )}

        <Separator />

        <div className="flex flex-col sm:flex-row justify-between items-center gap-3 sm:gap-0">
          <div className="text-xs sm:text-sm text-muted-foreground order-2 sm:order-1">
            Section {currentSection} of {SECTIONS.length}
          </div>
          <div className="flex gap-2 w-full sm:w-auto order-1 sm:order-2">
            {currentSection > 1 && (
              <Button
                variant="outline"
                onClick={() => setCurrentSection((prev) => prev - 1)}
                disabled={saving}
                className="flex-1 sm:flex-none text-sm"
                size="sm"
              >
                Previous
              </Button>
            )}
            {/* Amendments often touch one field. Save still checks every section. Hidden where Next already goes there. */}
            {currentSection < SECTIONS.length - 1 && (
              <Button
                variant="outline"
                onClick={() => setCurrentSection(SECTIONS.length)}
                disabled={saving}
                className="flex-1 sm:flex-none text-sm"
                size="sm"
              >
                Skip to summary
                <ChevronsRight />
              </Button>
            )}
            {currentSection < SECTIONS.length ? (
              <Button
                onClick={() => setCurrentSection((prev) => prev + 1)}
                disabled={saving}
                className="flex-1 sm:flex-none text-sm"
                size="sm"
              >
                Next
              </Button>
            ) : (
              <>
                <Button
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={saving}
                  className="flex-1 sm:flex-none text-sm"
                  size="sm"
                >
                  <X className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                  Cancel
                </Button>
                <Button onClick={requestSave} disabled={saving || changes.length === 0} className="flex-1 sm:flex-none text-sm" size="sm">
                  <Save className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                  Save
                </Button>
              </>
            )}
          </div>
        </div>

        <AlertDialog open={confirming} onOpenChange={(next) => !saving && setConfirming(next)}>
          <AlertDialogContent className="max-h-[90vh] overflow-y-auto focus:outline-none">
            <AlertDialogHeader>
              <AlertDialogTitle>Submit for review?</AlertDialogTitle>
              <AlertDialogDescription>
                An admin will review your changes before they are applied. You cannot request another amendment until
                this one is reviewed.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <ChangeList changes={changes} />
            <SummaryQuote text={changesSummary.trim()} />
            {submitError && (
              <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                {submitError}
              </p>
            )}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={saving}>Keep editing</AlertDialogCancel>
              <Button variant="success" onClick={submit} disabled={saving}>
                {saving ? <Loader2 className="animate-spin" /> : <Send />}
                {saving ? "Submitting..." : "Yes, submit"}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>

    <Dialog open={!!saved} onOpenChange={(next) => !next && finish()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        {saved && (
          <>
            <DialogHeader className="items-center space-y-3 sm:text-center">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-tier-public/10 text-tier-public">
                <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
              </span>
              <DialogTitle>Amendment submitted</DialogTitle>
              <DialogDescription>Your changes are waiting for admin review.</DialogDescription>
            </DialogHeader>

            <dl className="divide-y rounded-sm border text-sm">
              {[
                ["Submission", saved.title],
                ["Version", `v${saved.data.amendment.currentVersion} → v${saved.data.amendment.proposedVersion}`],
                ["Status", <Badge variant="warning">Pending review</Badge>],
              ].map(([label, value]) => (
                <div key={String(label)} className="flex items-center justify-between gap-4 px-3 py-2">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="min-w-0 break-words text-right font-medium">{value}</dd>
                </div>
              ))}
            </dl>

            <SummaryQuote text={saved.data.amendment.changesSummary} />

            <Button className="w-full" onClick={finish}>Done</Button>
          </>
        )}
      </DialogContent>
    </Dialog>
    </>
  );
};

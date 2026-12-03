import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { AlertCircle, Save, X, Loader2 } from "lucide-react";
import {
  EditableSubmission,
  SUBMISSION_STEPS,
  SubmissionFields,
  SubmissionFormValues,
  emptySubmissionForm,
  existingFilesOf,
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

export const EditSubmissionModal = ({ open, onOpenChange, submission, onSuccess }: EditSubmissionModalProps) => {
  const [saving, setSaving] = useState(false);
  const [currentSection, setCurrentSection] = useState(1);
  const [validationError, setValidationError] = useState("");
  const [values, setValues] = useState<SubmissionFormValues>(emptySubmissionForm);
  const [changesSummary, setChangesSummary] = useState("");

  useEffect(() => {
    if (submission) {
      setValues(submissionToForm(submission));
      setChangesSummary("");
      setValidationError("");
    }
  }, [submission]);

  if (!submission) return null;

  const existing = existingFilesOf(submission);

  const handleSave = async () => {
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

    setSaving(true);
    setValidationError("");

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

      alert(
        `Amendment request submitted successfully!\n\n` +
          `Current Version: v${data.amendment.currentVersion}\n` +
          `Proposed Version: v${data.amendment.proposedVersion}\n` +
          `Status: ${data.amendment.status}\n\n` +
          `Your changes are pending admin review.`
      );

      onSuccess(data);
      onOpenChange(false);
    } catch (error) {
      console.error("Error updating submission:", error);
      alert(error instanceof Error ? error.message : "Failed to update submission");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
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
                <Button onClick={handleSave} disabled={saving} className="flex-1 sm:flex-none text-sm" size="sm">
                  {saving ? (
                    <>
                      <Loader2 className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
                      Save
                    </>
                  )}
                </Button>
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

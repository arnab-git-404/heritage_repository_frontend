import { useEffect, useState, FormEvent, ReactNode } from "react";
import { FilePreview } from "@/components/FilePreview";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";
import {
  Upload as UploadIcon,
  AlertCircle,
  ArrowRight,
  Check,
  CloudOff,
  History,
  Loader2,
  CheckCircle,
} from "lucide-react";
import {
  type SubmissionDraft,
  discardDraft,
  existingFromDraft,
  formFromDraft,
  loadDraft,
  saveDraft,
} from "@/lib/submissionDraft";
import {
  CONTENT_TYPE_CONFIG,
  type ExistingFiles,
  SUBMISSION_STEPS,
  SubmissionFields,
  SubmissionFormValues,
  emptySubmissionForm,
  stepError,
  toSubmissionFormData,
} from "@/components/submission/SubmissionFields";

const STEPS = [
  ...SUBMISSION_STEPS,
  {
    title: "Review & Submit",
    icon: CheckCircle,
    description: "Final review and ethics acknowledgement",
  },
];
const LAST_STEP = STEPS.length;

const Upload = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { isAuthenticated, token } = useAuth();

  const [currentStep, setCurrentStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [values, setValues] =
    useState<SubmissionFormValues>(emptySubmissionForm);
  const [ethicsAgreed, setEthicsAgreed] = useState(false);

  // Server-side draft: created when the first step is left, updated on every later step change.
  const [draftId, setDraftId] = useState<string | null>(null);
  const [existing, setExisting] = useState<ExistingFiles>({});
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [saving, setSaving] = useState(false);
  const [resumable, setResumable] = useState<SubmissionDraft | null>(null);
  const [checkingDraft, setCheckingDraft] = useState(true);

  useEffect(() => {
    if (!isAuthenticated) return;
    let live = true;
    loadDraft(token)
      .then((draft) => live && setResumable(draft))
      .catch(() => live && setResumable(null))
      .finally(() => live && setCheckingDraft(false));
    return () => {
      live = false;
    };
  }, [isAuthenticated, token]);

  const applyDraft = (draft: SubmissionDraft) => {
    setDraftId(draft._id);
    setExisting(existingFromDraft(draft));
    setSavedAt(new Date(draft.updatedAt));
  };

  const resumeDraft = (draft: SubmissionDraft) => {
    applyDraft(draft);
    setValues(formFromDraft(draft));
    setCurrentStep(Math.min(Math.max(draft.step, 1), LAST_STEP));
    setResumable(null);
  };

  const startOver = async (draft: SubmissionDraft) => {
    try {
      await discardDraft(token, draft._id);
      setResumable(null);
    } catch (error) {
      toast({
        title: "Could not discard the draft",
        description: error instanceof Error ? error.message : "Please try again",
        variant: "destructive",
      });
    }
  };

  /** Saves the form (and any newly picked files) to the draft. Returns false when saving failed. */
  const save = async (step: number) => {
    setSaving(true);
    try {
      const draft = await saveDraft(token, draftId, values, step);
      applyDraft(draft);
      // Uploaded files now live on the draft; the form shows them as existing files.
      setValues((prev) => ({ ...prev, contentFile: null, consentFile: null, translationFile: null, verificationDoc: null }));
      return true;
    } catch (error) {
      toast({
        title: "Your progress was not saved",
        description: error instanceof Error ? error.message : "Check your connection and try again",
        variant: "destructive",
      });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const showError = (description: string) =>
    toast({
      title: "Please check this step",
      description,
      variant: "destructive",
    });

  // Any step can be opened; moving forward stops at the first earlier step that is incomplete.
  // Every move saves the draft first, so leaving the page loses at most the current step.
  const goTo = async (target: number) => {
    let next = target;
    let error = "";
    for (let step = 1; step < target && !error; step++) {
      error = stepError(step, values, existing);
      if (error) next = step;
    }
    if (next !== currentStep && !(await save(next))) return;
    setCurrentStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (error) showError(error);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!ethicsAgreed) {
      toast({
        title: "Ethics Agreement Required",
        description: "Please acknowledge the ethics statement",
        variant: "destructive",
      });
      return;
    }

    if (STEPS.some((_, index) => stepError(index + 1, values, existing))) return goTo(LAST_STEP);

    setSubmitting(true);

    try {
      const body = toSubmissionFormData(values);
      body.append("ethicsAgreed", "true");
      if (draftId) body.append("draftId", draftId);

      const response = await fetch(
        `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/submissions`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body,
        },
      );

      if (!response.ok) {
        const data = await response.json();

        const errorHandlers: Record<number, () => void> = {
          413: () => {
            toast({
              title: "File Too Large",
              description:
                "One or more files exceed the 10MB limit. Please compress and retry.",
              variant: "destructive",
            });
          },
          401: () => {
            toast({
              title: "Authentication Required",
              description: "Your session expired. Please log in again.",
              variant: "destructive",
            });
            navigate("/signup?redirect=/upload");
          },
          403: () => {
            toast({
              title: "Access Denied",
              description: "You don't have permission to upload content.",
              variant: "destructive",
            });
          },
          400: () => {
            toast({
              title: "Validation Error",
              description: data?.errors?.[0]?.msg || "Please check your form",
              variant: "destructive",
            });
          },
        };

        if (errorHandlers[response.status]) {
          errorHandlers[response.status]();
        } else {
          throw new Error(data?.errors?.[0]?.msg || "Submission failed");
        }

        return;
      }

      toast({
        title: "Success!",
        description: "Your submission has been uploaded and is pending review",
      });

      navigate("/dashboard");
    } catch (error) {
      console.error("Upload error:", error);
      const message = error instanceof Error ? error.message : "";

      toast({
        title:
          message === "Failed to fetch" ? "Network Error" : "Upload Failed",
        description:
          message === "Failed to fetch"
            ? "Unable to connect. Check your internet connection."
            : message || "An unexpected error occurred",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle>Authentication Required</CardTitle>
            <CardDescription>
              Please log in to upload cultural heritage content
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              onClick={() => navigate("/signup?redirect=/upload")}
              className="w-full"
            >
              Sign Up / Login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // One block per earlier step: [label, value, full width] fields, then [label, url] files.
  const summarySections = (): {
    title: string;
    fields: [string, ReactNode, boolean?][];
    files: [string, string | undefined][];
  }[] => {
    const v = values;
    // Date-only strings are UTC midnight; formatting in UTC avoids a day shift.
    const formatDate = (date: string) =>
      date && new Date(date).toLocaleDateString(undefined, { dateStyle: "medium", timeZone: "UTC" });
    const { recordingYear: y, recordingMonth: m, recordingDay: d } = v;

    return [
      {
        title: SUBMISSION_STEPS[0].title,
        fields: [
          ["Title", v.title, true],
          ["Country", v.country],
          ["State / Region", v.stateRegion],
          ["Village", v.village],
          ["Tribe / Community", v.tribe],
          ["Clan / Sub-group", v.clan],
          ["Cultural Domain", v.culturalDomain],
          ["Description", v.description, true],
          ["Cultural Significance", v.culturalSignificance, true],
          ["Keywords", v.keywords.join(", ")],
          // Only a complete date is submitted (see toSubmissionFormData).
          ["Date of Recording / Creation", y && m && d ? formatDate(`${y}-${m}-${d}`) : ""],
        ],
        files: [],
      },
      {
        title: SUBMISSION_STEPS[1].title,
        fields: [
          ["Content Type", CONTENT_TYPE_CONFIG[v.contentFileType].label],
          ...(v.contentFileType === "image" ? [] : [["Language / Dialect", v.language] as [string, string]]),
          ["Background Information", v.backgroundInfo, true],
        ],
        files: [
          ["Content File", existing.content],
          ["Translation File", existing.translation],
          ["Verification Document", existing.verification],
        ],
      },
      {
        title: SUBMISSION_STEPS[2].title,
        fields: [
          ["Access Tier", <Badge>{v.accessTier || "Not set"}</Badge>],
          ["Content Warnings", v.contentWarnings.join(", ") || "None"],
          ...(v.warningOtherText ? [["Other Warning", v.warningOtherText] as [string, string]] : []),
          ["Consent Type", v.consentType],
          ["Consent Date", formatDate(v.consentDate)],
          ["Consenting Person(s)", v.consentNames],
          ["Permission Type", v.permissionType.join(", ")],
          ["Duration / Validity", <span className="capitalize">{v.consentDuration || "Not provided"}</span>],
          ["Digital Signature", v.digitalSignature],
        ],
        files: [["Consent Document", existing.consent]],
      },
    ];
  };

  const renderReview = () => (
    <div className="space-y-6">
      <Alert className="border-primary">
        <CheckCircle className="h-4 w-4" />
        <AlertTitle>Review Your Submission</AlertTitle>
        <AlertDescription>
          Please review all information before final submission
        </AlertDescription>
      </Alert>

      {summarySections().map((section) => (
        <Card key={section.title}>
          <CardHeader>
            <CardTitle className="text-lg">{section.title}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <dl className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
              {section.fields.map(([label, value, wide]) => (
                <div key={label} className={cn("min-w-0", wide && "col-span-full")}>
                  <dt className="font-semibold mb-1">{label}</dt>
                  <dd className="whitespace-pre-wrap break-words text-muted-foreground">
                    {value || "Not provided"}
                  </dd>
                </div>
              ))}
            </dl>
            {section.files.map(([label, url]) => (
              <div key={label} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <p className="font-semibold">{label}</p>
                {url ? (
                  <FilePreview url={url} title={label} />
                ) : (
                  <p className="text-muted-foreground">Not provided</p>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      ))}

      <Alert className="border-tier-restricted bg-tier-restricted/5">
        <AlertCircle className="h-4 w-4 text-tier-restricted" />
        <AlertTitle>Important Notice</AlertTitle>
        <AlertDescription className="space-y-2">
          <p>
            By submitting this content, you acknowledge and agree to the
            following:
          </p>
          <ul className="list-disc list-inside space-y-1 text-sm">
            <li>
              This content is uploaded with informed consent and cultural
              approval
            </li>
            <li>All provided information is accurate and complete</li>
            <li>
              You understand that modifications require administrative approval
            </li>
            <li>The content respects cultural protocols and sensitivities</li>
          </ul>
        </AlertDescription>
      </Alert>

      <Card className="bg-muted/50">
        <CardContent className="pt-6">
          <div className="flex items-start space-x-3">
            <Checkbox
              id="ethicsAgreed"
              checked={ethicsAgreed}
              onCheckedChange={(checked) => setEthicsAgreed(checked === true)}
            />
            <Label
              htmlFor="ethicsAgreed"
              className="cursor-pointer text-sm leading-relaxed"
            >
              I acknowledge that this content is uploaded with{" "}
              <strong>informed consent</strong> and{" "}
              <strong>cultural approval</strong>. I agree that once uploaded, it
              cannot be deleted or altered except by authorised custodians. I
              confirm all information provided is accurate and complete.
            </Label>
          </div>
        </CardContent>
      </Card>

      {!ethicsAgreed && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            You must acknowledge the ethics statement to submit
          </AlertDescription>
        </Alert>
      )}
    </div>
  );

  const currentStepConfig = STEPS[currentStep - 1];
  const busy = submitting || saving;
  const formatSaved = (date: Date) =>
    date.toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

  const resumePrompt = resumable && (
    <Card className="mb-8">
      <CardContent className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-4">
          <History className="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <h2 className="text-lg font-semibold">You have an unfinished submission</h2>
            <p className="text-muted-foreground">
              {formFromDraft(resumable).title ? `“${formFromDraft(resumable).title}”` : "Untitled"} · saved{" "}
              {formatSaved(new Date(resumable.updatedAt))} · step {Math.min(resumable.step, LAST_STEP)} of {LAST_STEP}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline">Start over</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Discard the unfinished submission?</AlertDialogTitle>
                <AlertDialogDescription>
                  Everything entered so far, including uploaded files, will be deleted. This cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep it</AlertDialogCancel>
                <AlertDialogAction onClick={() => startOver(resumable)}>Discard and start over</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <Button onClick={() => resumeDraft(resumable)}>
            Continue where you left off
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="py-10 md:py-14">
      <div className="container mx-auto px-4">
        <div className="mb-8">
          <p className="eyebrow mb-2">Contribute</p>
          <h1 className="text-[clamp(2.1rem,4vw,3.1rem)] font-medium leading-[1.02] tracking-[-0.015em] mb-2">
            Share a story with the{" "}
            <em className="font-normal text-primary">archive</em>.
          </h1>
          <p className="text-muted-foreground">
            Preserve and share your cultural heritage with the world
          </p>
        </div>

        {checkingDraft ? (
          <p className="flex items-center gap-2 py-12 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Checking for an unfinished submission…
          </p>
        ) : resumable ? (
          resumePrompt
        ) : (
        <>
        <nav aria-label="Submission steps" className="mb-8">
          <ol className="grid grid-cols-4 border-b">
            {STEPS.map((step, index) => {
              const n = index + 1;
              const done = n < currentStep;
              const current = n === currentStep;
              return (
                <li key={step.title}>
                  <button
                    type="button"
                    onClick={() => goTo(n)}
                    disabled={busy}
                    aria-current={current ? "step" : undefined}
                    className={cn(
                      "-mb-px flex h-full w-full items-start gap-3 border-b-2 py-4 pr-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      current ? "border-primary" : "border-transparent hover:border-foreground/20",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-sm tabular-nums",
                        done && "border-primary bg-primary text-primary-foreground",
                        current && "border-primary text-primary",
                        !done && !current && "text-muted-foreground",
                      )}
                    >
                      {done ? <Check className="h-4 w-4" aria-hidden="true" /> : n}
                    </span>
                    <span className="hidden min-w-0 sm:block">
                      <span className={cn("block font-medium leading-tight", !current && "text-muted-foreground")}>
                        {step.title}
                      </span>
                      <span className="mt-1 hidden text-xs leading-snug text-muted-foreground lg:block">
                        {step.description}
                      </span>
                    </span>
                    {done && <span className="sr-only">(completed)</span>}
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="mt-3 text-sm text-muted-foreground sm:hidden">
            Step {currentStep} of {LAST_STEP} · <span className="text-foreground">{currentStepConfig.title}</span>
          </p>
        </nav>

        <form onSubmit={handleSubmit}>
          <Card>
            <CardContent className="pt-6">
              {currentStep < LAST_STEP ? (
                <SubmissionFields
                  step={currentStep}
                  values={values}
                  existing={existing}
                  onChange={(patch) =>
                    setValues((prev) => ({ ...prev, ...patch }))
                  }
                />
              ) : (
                renderReview()
              )}
            </CardContent>
          </Card>

          <div className="flex justify-between items-center mt-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => goTo(Math.max(1, currentStep - 1))}
              disabled={currentStep === 1 || busy}
              size="lg"
            >
              Back
            </Button>

            <p className="hidden items-center gap-2 text-sm text-muted-foreground sm:flex" aria-live="polite">
              {saving ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> Saving draft…</>
              ) : savedAt ? (
                <><Check className="h-4 w-4" /> Draft saved {formatSaved(savedAt)}</>
              ) : (
                <><CloudOff className="h-4 w-4" /> Saved when you continue</>
              )}
            </p>

            {currentStep < LAST_STEP ? (
              <Button
                type="button"
                onClick={() => goTo(currentStep + 1)}
                disabled={busy}
                size="lg"
              >
                {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                Continue to {STEPS[currentStep].title.toLowerCase()}
                {!saving && <ArrowRight className="ml-2 h-4 w-4" />}
              </Button>
            ) : (
              <Button
                type="submit"
                disabled={busy || !ethicsAgreed}
                size="lg"
              >
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <UploadIcon className="mr-2 h-4 w-4" />
                    Submit Upload
                  </>
                )}
              </Button>
            )}
          </div>
        </form>
        </>
        )}
      </div>
    </div>
  );
};

export default Upload;

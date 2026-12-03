import { useState, FormEvent } from "react";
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
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/context/AuthContext";
import {
  Upload as UploadIcon,
  AlertCircle,
  Loader2,
  CheckCircle,
} from "lucide-react";
import {
  CONTENT_TYPE_CONFIG,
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

  const showError = (description: string) =>
    toast({
      title: "Please check this step",
      description,
      variant: "destructive",
    });

  const handleNext = () => {
    const error = stepError(currentStep, values);
    if (error) return showError(error);
    setCurrentStep((prev) => Math.min(LAST_STEP, prev + 1));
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

    for (let step = 1; step < LAST_STEP; step++) {
      const error = stepError(step, values);
      if (error) {
        setCurrentStep(step);
        return showError(error);
      }
    }

    setSubmitting(true);

    try {
      const body = toSubmissionFormData(values);
      body.append("ethicsAgreed", "true");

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

  const renderReview = () => (
    <div className="space-y-6">
      <Alert className="border-primary">
        <CheckCircle className="h-4 w-4" />
        <AlertTitle>Review Your Submission</AlertTitle>
        <AlertDescription>
          Please review all information before final submission
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Submission Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="font-semibold mb-1">Title</p>
              <p className="text-muted-foreground">
                {values.title || "Not provided"}
              </p>
            </div>
            <div>
              <p className="font-semibold mb-1">Cultural Domain</p>
              <p className="text-muted-foreground">
                {values.culturalDomain || "Not provided"}
              </p>
            </div>
            <div>
              <p className="font-semibold mb-1">Location</p>
              <p className="text-muted-foreground">
                {values.tribe}, {values.stateRegion}, {values.country}
              </p>
            </div>
            <div>
              <p className="font-semibold mb-1">Content Type</p>
              <p className="text-muted-foreground">
                {CONTENT_TYPE_CONFIG[values.contentFileType].label}
              </p>
            </div>
            <div>
              <p className="font-semibold mb-1">Access Tier</p>
              <Badge>{values.accessTier || "Not set"}</Badge>
            </div>
            <div>
              <p className="font-semibold mb-1">Consent Type</p>
              <p className="text-muted-foreground">
                {values.consentType || "Not provided"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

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

  const progressPercentage = (currentStep / LAST_STEP) * 100;
  const currentStepConfig = STEPS[currentStep - 1];
  const StepIcon = currentStepConfig.icon;

  return (
    <div className="py-10 md:py-14">
      <div className="container mx-auto max-w-4xl px-4">
        <div className="mb-10 border-b pb-6">
          <p className="eyebrow mb-2">Contribute</p>
          <h1 className="text-[clamp(2.1rem,4vw,3.1rem)] font-medium leading-[1.02] tracking-[-0.015em] mb-2">
            Share a story with the{" "}
            <em className="font-normal text-primary">archive</em>.
          </h1>
          <p className="text-muted-foreground">
            Preserve and share your cultural heritage with the world
          </p>
        </div>

        <Card className="mb-8">
          <CardContent className="pt-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>
                    Step {currentStep} of {LAST_STEP}
                  </span>
                  <span>{Math.round(progressPercentage)}% Complete</span>
                </div>
                <Progress value={progressPercentage} className="h-2" />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <div className="flex items-center justify-center h-10 w-10 rounded-full bg-primary/10">
                  <StepIcon className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold">{currentStepConfig.title}</h3>
                  <p className="text-sm text-muted-foreground">
                    {currentStepConfig.description}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 border-t">
                {STEPS.map((step, index) => {
                  const Icon = step.icon;
                  const isCompleted = index + 1 < currentStep;
                  const isCurrent = index + 1 === currentStep;

                  return (
                    <div
                      key={step.title}
                      className="flex flex-col items-center gap-1"
                    >
                      <div
                        className={`h-8 w-8 rounded-full flex items-center justify-center border-2 transition-all ${
                          isCompleted
                            ? "bg-primary border-primary text-primary-foreground"
                            : isCurrent
                              ? "border-primary bg-primary/10 text-primary"
                              : "border-muted-foreground/30 text-muted-foreground"
                        }`}
                      >
                        {isCompleted ? (
                          <CheckCircle className="h-4 w-4" />
                        ) : (
                          <Icon className="h-4 w-4" />
                        )}
                      </div>
                      <span
                        className={`text-xs font-medium hidden md:block ${
                          isCurrent ? "text-primary" : "text-muted-foreground"
                        }`}
                      >
                        {index + 1}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        <form onSubmit={handleSubmit}>
          <Card>
            <CardContent className="pt-6">
              {currentStep < LAST_STEP ? (
                <SubmissionFields
                  step={currentStep}
                  values={values}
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
              onClick={() => setCurrentStep((prev) => Math.max(1, prev - 1))}
              disabled={currentStep === 1 || submitting}
              size="lg"
            >
              Previous
            </Button>

            <div className="text-sm text-muted-foreground">
              Step {currentStep} of {LAST_STEP}
            </div>

            {currentStep < LAST_STEP ? (
              <Button
                type="button"
                onClick={handleNext}
                disabled={submitting}
                size="lg"
              >
                Next Step
              </Button>
            ) : (
              <Button
                type="submit"
                disabled={submitting || !ethicsAgreed}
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
      </div>
    </div>
  );
};

export default Upload;

import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle, Loader2, XCircle } from "lucide-react";
import { adminFetch } from "@/lib/adminAuth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/admin/charts";
import { AmendmentReviewDialog, AmendmentStatusBadge, ComparisonTable, ReviewTarget } from "@/components/admin/AmendmentReview";
import type { AmendmentRequest } from "@/types/AmendmentRequest";
import type { Comparison } from "@/types/Comparison";

const dateTime = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export default function AmendmentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [data, setData] = useState<{ amendment: AmendmentRequest; comparison: Comparison } | null>(null);
  const [view, setView] = useState<"changes" | "all">("changes");
  const [review, setReview] = useState<ReviewTarget | null>(null);

  const back = useCallback(() => navigate("/admin/amendments"), [navigate]);

  useEffect(() => {
    adminFetch(`/api/admin/amendments/${id}`)
      .then(setData)
      .catch((error) => {
        if ([401, 403].includes(error.status)) return navigate("/admin/login", { replace: true });
        toast({ title: "Could not load the amendment", description: error.message, variant: "destructive" });
        back();
      });
  }, [id, navigate, back, toast]);

  if (!data) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const { amendment, comparison } = data;
  const { userId: user } = amendment;
  const title = amendment.submissionId?.title || comparison.current.data?.title || "Deleted submission";
  const count = comparison.changes.length;
  const ask = (action: ReviewTarget["action"]) =>
    setReview({ action, id: amendment._id, title, from: amendment.previousVersionNumber, to: amendment.versionNumber, summary: amendment.changesSummary });

  return (
    <div className="space-y-4">
      <div className="border-b pb-5">
        <Button variant="ghost" size="sm" className="-ml-3.5 mb-2" onClick={back}>
          <ArrowLeft />
          Back to amendments
        </Button>
        <p className="eyebrow mb-2">
          Review · Amendment {comparison.current.version} → {comparison.proposed.version}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-medium leading-tight">{title}</h1>
          <AmendmentStatusBadge status={amendment.status} />
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          {[
            `Requested by ${user?.name || "Unknown user"}`,
            user?.email,
            [user?.tribe, user?.country].filter(Boolean).join(", "),
            dateTime(amendment.requestedAt),
          ].filter(Boolean).join(" · ")}
        </p>
      </div>

      <div className="rounded-md border bg-card px-4 py-3">
        <p className="eyebrow mb-1">Contributor's summary</p>
        <p className="whitespace-pre-line break-words">{amendment.changesSummary}</p>
      </div>

      {amendment.status !== "pending" && (
        <div className="rounded-md border bg-muted/40 px-4 py-3 text-sm">
          <p className="eyebrow mb-1">Review</p>
          <p>
            {amendment.status === "approved" ? "Approved" : "Rejected"} by {amendment.reviewedBy?.name || "Unknown"}
            {amendment.reviewedAt && ` on ${dateTime(amendment.reviewedAt)}`}
          </p>
          {amendment.reviewNotes && <p className="mt-1 whitespace-pre-line text-muted-foreground">{amendment.reviewNotes}</p>}
        </div>
      )}

      <section className="overflow-hidden rounded-md border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
          <h2 className="text-lg font-semibold">
            {count} change{count !== 1 ? "s" : ""}
          </h2>
          <Segmented<"changes" | "all"> label="Fields shown" value={view} options={[["changes", "Changes only"], ["all", "All fields"]]} onChange={setView} />
        </div>
        <ComparisonTable
          before={comparison.current.data}
          after={comparison.proposed.data}
          changed={comparison.changes.map((c) => c.field)}
          showAll={view === "all"}
          from={comparison.current.version}
          to={comparison.proposed.version}
        />
      </section>

      {amendment.status === "pending" && (
        <div className="sticky bottom-0 flex justify-end gap-2 border-t bg-background/95 py-3 backdrop-blur">
          <Button variant="destructive" onClick={() => ask("reject")}>
            <XCircle />
            Reject
          </Button>
          <Button variant="success" onClick={() => ask("approve")}>
            <CheckCircle />
            Approve
          </Button>
        </div>
      )}

      <AmendmentReviewDialog target={review} onClose={() => setReview(null)} onDone={back} />
    </div>
  );
}

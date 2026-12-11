import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle, ChevronLeft, ChevronRight, Eye, FileEdit, Loader2, XCircle } from "lucide-react";
import { adminFetch } from "@/lib/adminAuth";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Segmented } from "@/components/admin/charts";
import { ActionButtons, shortDate } from "@/components/admin/SubmissionReview";
import { AmendmentReviewDialog, ReviewTarget, changeLabels } from "@/components/admin/AmendmentReview";
import type { AmendmentRequest } from "@/types/AmendmentRequest";

type Status = AmendmentRequest["status"];

export default function AmendmentRequests() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [status, setStatus] = useState<Status>("pending");
  const [page, setPage] = useState(1);
  const [amendments, setAmendments] = useState<AmendmentRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [review, setReview] = useState<ReviewTarget | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminFetch(`/api/admin/amendments?status=${status}&page=${page}&limit=20`);
      setAmendments(data.amendments || []);
      setTotal(data.pagination?.total || 0);
      setTotalPages(data.pagination?.pages || 1);
    } catch (error) {
      if ([401, 403].includes((error as { status?: number }).status)) {
        navigate("/admin/login", { replace: true });
        return;
      }
      toast({ title: "Could not load amendment requests", description: (error as Error).message, variant: "destructive" });
      setAmendments([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [status, page, navigate, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const open = (amendment: AmendmentRequest) => navigate(`/admin/amendments/${amendment._id}`);
  const titleOf = (a: AmendmentRequest) => a.submissionId?.title || "Deleted submission";
  const ask = (a: AmendmentRequest, action: ReviewTarget["action"]) =>
    setReview({ action, id: a._id, title: titleOf(a), from: a.previousVersionNumber, to: a.versionNumber, summary: a.changesSummary });

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 border-b pb-5 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow mb-2">Review · Amendments</p>
          <h1 className="text-[clamp(2.1rem,4vw,3.1rem)] font-medium leading-[1.02] tracking-[-0.015em]">Amendment Requests</h1>
          <p className="mt-1 text-muted-foreground">
            {total} {status} request{total !== 1 ? "s" : ""}
          </p>
        </div>
        <Segmented
          label="Status"
          value={status}
          options={[["pending", "Pending"], ["approved", "Approved"], ["rejected", "Rejected"]]}
          onChange={(next) => {
            setStatus(next);
            setPage(1);
          }}
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : amendments.length === 0 ? (
        <div className="rounded-md border border-dashed py-16 text-center text-muted-foreground">
          <FileEdit className="mx-auto mb-4 h-12 w-12 opacity-20" />
          <p>No {status} amendment requests</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-md border bg-card">
          {/* Fixed column widths keep the list from scrolling sideways; narrower screens scroll below 60rem. */}
          <Table className="min-w-[60rem] table-fixed [&_td]:px-3 [&_th]:px-3">
            <TableHeader>
              <TableRow className="bg-muted/60 hover:bg-muted/60">
                <TableHead>Submission</TableHead>
                <TableHead className="w-[13rem]">Contributor</TableHead>
                <TableHead className="w-[14rem]">Changed</TableHead>
                <TableHead className="w-[8rem]">Requested</TableHead>
                {status !== "pending" && <TableHead className="w-[9rem]">Reviewed</TableHead>}
                <TableHead className={status === "pending" ? "w-[12.5rem] text-right" : "w-[7rem] text-right"}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {amendments.map((a) => {
                const labels = changeLabels(a.changedFields);
                return (
                  <TableRow key={a._id}>
                    <TableCell className="py-3">
                      <div className="min-w-0">
                        <button type="button" onClick={() => open(a)} className="block max-w-full truncate text-left font-semibold hover:text-primary">
                          {titleOf(a)}
                        </button>
                        <p className="truncate text-xs text-muted-foreground" title={a.changesSummary}>
                          <span className="font-mono">v{a.previousVersionNumber} → v{a.versionNumber}</span> · {a.changesSummary}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="py-3">
                      <div className="flex items-center gap-2.5">
                        <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-primary/10 text-sm font-semibold uppercase text-primary">
                          {a.userId?.avatar
                            ? <img src={a.userId.avatar} alt="" className="h-full w-full object-cover" />
                            : a.userId?.name?.trim().charAt(0) || "?"}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{a.userId?.name || "Unknown"}</p>
                          <p className="truncate text-xs text-muted-foreground" title={a.userId?.email}>{a.userId?.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="py-3">
                      <div className="flex flex-wrap gap-1" title={labels.join(", ")}>
                        {labels.slice(0, 3).map((label, i) => <Badge key={i} variant="outline" className="whitespace-nowrap">{label}</Badge>)}
                        {labels.length > 3 && <Badge variant="secondary">+{labels.length - 3}</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap py-3">
                      <p className="text-sm">{shortDate(a.requestedAt)}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(a.requestedAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </TableCell>
                    {status !== "pending" && (
                      <TableCell className="py-3">
                        <p className="truncate text-sm">{a.reviewedBy?.name || "Unknown"}</p>
                        <p className="text-xs text-muted-foreground">{a.reviewedAt && shortDate(a.reviewedAt)}</p>
                      </TableCell>
                    )}
                    <TableCell className="py-3">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="outline" size="sm" className="mr-1" onClick={() => open(a)} aria-label={`View amendment to ${titleOf(a)}`}>
                          <Eye />
                          View
                        </Button>
                        {a.status === "pending" && (
                          <ActionButtons
                            iconOnly
                            actions={[
                              { label: "Approve", icon: CheckCircle, variant: "success", onClick: () => ask(a, "approve") },
                              { label: "Reject", icon: XCircle, variant: "destructive", onClick: () => ask(a, "reject") },
                            ]}
                          />
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-3">
          <span className="text-sm text-muted-foreground">Page {page} of {totalPages}</span>
          <Button variant="outline" size="sm" onClick={() => setPage(page - 1)} disabled={page === 1}>
            <ChevronLeft />
            Previous
          </Button>
          <Button variant="outline" size="sm" onClick={() => setPage(page + 1)} disabled={page >= totalPages}>
            Next
            <ChevronRight />
          </Button>
        </div>
      )}

      <AmendmentReviewDialog target={review} onClose={() => setReview(null)} onDone={load} />
    </div>
  );
}

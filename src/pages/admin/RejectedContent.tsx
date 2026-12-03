import { useState } from "react";
import type { Submission } from "@/types/Submission";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertTriangle, Calendar, RotateCcw, Trash2, XCircle } from "lucide-react";
import {
  ActionButtons, ActionDialog, MetaLine, RowAction, SubmissionCard, SubmissionGrid, SubmissionListPage,
  SubmissionTable, SubmissionViewDialog, useAdminSubmissions,
} from "@/components/admin/SubmissionReview";

const reviewedOn = (s: Submission) => new Date(s.reviewedAt || s.updatedAt);
const reason = (s: Submission) => s.rejectionReason || "No reason provided";

const Rejected = () => {
  const list = useAdminSubmissions("rejected");
  const [selected, setSelected] = useState<Submission | null>(null);
  const [dialog, setDialog] = useState<"view" | "reReview" | "delete" | null>(null);

  const open = (submission: Submission, next: typeof dialog) => {
    setSelected(submission);
    setDialog(next);
  };
  const close = () => setDialog(null);

  const actions = (s: Submission): RowAction[] => [
    { label: "Re-Review", icon: RotateCcw, variant: "outline", onClick: () => open(s, "reReview") },
    { label: "Delete", icon: Trash2, variant: "destructive", onClick: () => open(s, "delete") },
  ];

  const run = async (path: string, init: RequestInit, success: string) => {
    if (await list.act(path, init, success)) close();
  };

  const summary = selected && (
    <div className="space-y-2">
      <p className="text-sm"><span className="font-semibold">Title:</span> {selected.title}</p>
      <p className="text-sm text-muted-foreground">{selected.description}</p>
    </div>
  );

  return (
    <>
      <SubmissionListPage
        list={list}
        eyebrow="Review · Archive"
        title="Rejected Submissions"
        summary={`${list.total} rejected submission${list.total !== 1 ? "s" : ""}`}
        viewToggle
        emptyIcon={XCircle}
        emptyText="No rejected submissions found"
      >
        {(view) =>
          view === "grid" ? (
            <SubmissionGrid>
              {list.submissions.map((s) => (
                <SubmissionCard
                  key={s._id}
                  submission={s}
                  className="border-destructive/30"
                  badge={<Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" />Rejected</Badge>}
                  meta={
                    <>
                      <MetaLine icon={Calendar}>Rejected: {reviewedOn(s).toLocaleDateString()}</MetaLine>
                      {s.reviewedBy && <div className="text-xs text-muted-foreground">By: {s.reviewedBy.name}</div>}
                    </>
                  }
                  onView={() => open(s, "view")}
                  menu={actions(s)}
                  top={
                    <Alert variant="destructive" className="border-destructive/30">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertTitle>Rejection Reason</AlertTitle>
                      <AlertDescription className="text-sm">{reason(s)}</AlertDescription>
                    </Alert>
                  }
                  footer={
                    <div className="flex gap-2 pt-2 border-t">
                      <ActionButtons actions={actions(s)} disabled={list.acting} />
                    </div>
                  }
                />
              ))}
            </SubmissionGrid>
          ) : (
            <SubmissionTable
              submissions={list.submissions}
              rowClassName="bg-destructive/5"
              onView={(s) => open(s, "view")}
              actions={actions}
              disabled={list.acting}
              columns={[
                {
                  head: "Rejection Reason",
                  cell: (s) => <p className="max-w-[200px] text-sm text-destructive line-clamp-2">{reason(s)}</p>,
                },
                {
                  head: "Reviewed By",
                  cell: (s) => (
                    <div className="text-sm">
                      <p>{s.reviewedBy?.name || "Unknown"}</p>
                      <p className="text-xs text-muted-foreground">{s.reviewedBy?.email}</p>
                    </div>
                  ),
                },
                { head: "Date", cell: (s) => <div className="text-sm text-muted-foreground">{reviewedOn(s).toLocaleDateString()}</div> },
              ]}
            />
          )
        }
      </SubmissionListPage>

      <SubmissionViewDialog
        submission={selected}
        open={dialog === "view"}
        onOpenChange={(isOpen) => !isOpen && setDialog(null)}
        title={<><XCircle className="h-5 w-5 text-destructive" />Rejected Submission Details</>}
        badge={<Badge variant="destructive">Rejected</Badge>}
        top={
          selected && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Rejection Reason</AlertTitle>
              <AlertDescription>{reason(selected)}</AlertDescription>
              {selected.reviewedBy && (
                <div className="mt-2 text-sm">
                  <p>Reviewed by: {selected.reviewedBy.name}</p>
                  <p className="text-xs text-muted-foreground">{reviewedOn(selected).toLocaleString()}</p>
                </div>
              )}
            </Alert>
          )
        }
        actions={selected ? actions(selected) : []}
      />

      <ActionDialog
        open={dialog === "reReview"}
        onClose={close}
        title={<><RotateCcw className="h-5 w-5 text-primary" />Move to Pending for Re-Review</>}
        description="This submission will be moved back to the pending queue for re-review. The rejection reason will be preserved for reference."
        confirmLabel="Move to Pending"
        confirmIcon={RotateCcw}
        busyLabel="Moving..."
        busy={list.acting}
        onConfirm={() =>
          run(
            `/api/admin/submissions/${selected._id}/status`,
            { method: "PATCH", body: JSON.stringify({ status: "pending" }) },
            "Submission moved to pending for re-review"
          )
        }
      >
        {selected && (
          <div className="py-4 space-y-4">
            {summary}
            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Previous Rejection Reason</AlertTitle>
              <AlertDescription>{reason(selected)}</AlertDescription>
            </Alert>
          </div>
        )}
      </ActionDialog>

      <ActionDialog
        open={dialog === "delete"}
        onClose={close}
        title={<span className="flex items-center gap-2 text-destructive"><Trash2 className="h-5 w-5" />Permanently Delete Submission</span>}
        description="This action cannot be undone. This will permanently delete the submission and all associated files from the system."
        confirmLabel="Delete Permanently"
        confirmIcon={Trash2}
        variant="destructive"
        busyLabel="Deleting..."
        busy={list.acting}
        onConfirm={() => run(`/api/admin/submissions/${selected._id}`, { method: "DELETE" }, "Submission permanently deleted")}
      >
        {selected && (
          <div className="py-4 space-y-4">
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Warning</AlertTitle>
              <AlertDescription>You are about to permanently delete this submission. All files and data will be lost.</AlertDescription>
            </Alert>
            {summary}
          </div>
        )}
      </ActionDialog>
    </>
  );
};

export default Rejected;

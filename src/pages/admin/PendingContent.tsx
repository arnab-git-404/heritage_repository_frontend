import { useState } from "react";
import type { Submission } from "@/types/Submission";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RejectionReasonSelect, withReason } from "@/components/admin/RejectionReason";
import { AlertTriangle, CheckCircle, CheckCircle2, FileText, Shield, XCircle } from "lucide-react";
import {
  ActionButtons, ActionDialog, RowAction, SubmissionCard, SubmissionGrid, SubmissionListPage,
  SubmissionTable, SubmissionViewDialog, shortDate, useAdminSubmissions,
} from "@/components/admin/SubmissionReview";

const CHECKLIST = [
  { key: "contentReviewed", label: "Content Reviewed", detail: "I have reviewed the main content and verified its quality and appropriateness" },
  { key: "consentVerified", label: "Consent Document Verified", detail: "I have reviewed the consent document and verified all permissions are properly granted", icon: Shield },
  { key: "qualityCheck", label: "Quality Standards Met", detail: "Content meets platform quality standards (clarity, completeness, metadata)" },
  { key: "culturalRespect", label: "Cultural Sensitivity Verified", detail: "Content respects cultural protocols and does not contain sensitive material" },
];

const pendingBadge = (label: string) => (
  <Badge variant="secondary" className="bg-tier-restricted/10 text-tier-restricted">{label}</Badge>
);

const Pending = () => {
  const list = useAdminSubmissions("pending");
  const [selected, setSelected] = useState<Submission | null>(null);
  const [dialog, setDialog] = useState<"view" | "approve" | "reject" | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [checked, setChecked] = useState<string[]>([]);

  const open = (submission: Submission, next: typeof dialog) => {
    setSelected(submission);
    if (next === "approve") setChecked([]);
    setDialog(next);
  };
  const close = () => {
    setDialog(null);
    setRejectReason("");
    setRejectionReason("");
  };

  const actions = (s: Submission): RowAction[] => [
    { label: "Approve", icon: CheckCircle, onClick: () => open(s, "approve") },
    { label: "Reject", icon: XCircle, variant: "destructive", onClick: () => open(s, "reject") },
  ];

  const setStatus = async (body: object, success: string) => {
    if (await list.act(`/api/admin/submissions/${selected._id}/status`, { method: "PATCH", body: JSON.stringify(body) }, success)) close();
  };
  const allChecked = checked.length === CHECKLIST.length;

  return (
    <>
      <SubmissionListPage
        list={list}
        eyebrow="Review · Queue"
        title="Pending Submissions"
        summary={`${list.total} submission${list.total !== 1 ? "s" : ""} awaiting review`}
        viewToggle
        emptyIcon={FileText}
        emptyText="No pending submissions found"
      >
        {(view) =>
          view === "grid" ? (
            <SubmissionGrid>
              {list.submissions.map((s) => (
                <SubmissionCard
                  key={s._id}
                  submission={s}
                  date={`Submitted ${shortDate(s.createdAt)}`}
                  onView={() => open(s, "view")}
                  menu={actions(s)}
                  top={
                    <p className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Shield className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      <span className="truncate">{s.consent?.consentType || "No consent type"}</span>
                    </p>
                  }
                  footer={
                    <div className="flex gap-2">
                      <ActionButtons actions={actions(s)} disabled={list.acting} />
                    </div>
                  }
                />
              ))}
            </SubmissionGrid>
          ) : (
            <SubmissionTable
              submissions={list.submissions}
              onView={(s) => open(s, "view")}
              actions={actions}
              disabled={list.acting}
              columns={[
                { head: "Domain", cell: (s) => <Badge variant="outline">{s.culturalDomain}</Badge> },
                {
                  head: "Consent",
                  cell: (s) => (
                    <Badge variant="outline" className="text-xs bg-muted text-foreground">
                      <Shield className="h-3 w-3 mr-1" />
                      {s.consent?.consentType}
                    </Badge>
                  ),
                },
                { head: "Submitted", cell: (s) => <div className="text-sm text-muted-foreground">{new Date(s.createdAt).toLocaleDateString()}</div> },
              ]}
            />
          )
        }
      </SubmissionListPage>

      <SubmissionViewDialog
        submission={selected}
        open={dialog === "view"}
        onOpenChange={(isOpen) => !isOpen && setDialog(null)}
        title="Submission Review - Complete Details"
        badge={pendingBadge("Pending Review")}
        bottom={selected && <div className="text-sm text-muted-foreground">Submitted: {new Date(selected.createdAt).toLocaleString()}</div>}
        actions={selected ? actions(selected) : []}
      />

      <ActionDialog
        open={dialog === "approve"}
        onClose={close}
        className="max-w-2xl"
        title={<><AlertTriangle className="h-5 w-5 text-tier-restricted" />Confirm Approval - Review Checklist</>}
        description="Please confirm you have reviewed all aspects of this submission before approving."
        confirmLabel="Confirm Approval"
        confirmIcon={CheckCircle}
        busyLabel="Approving..."
        busy={list.acting}
        disabled={!allChecked}
        onConfirm={() => setStatus({ status: "approved" }, "Submission approved successfully")}
      >
        {selected && (
          <div className="space-y-6">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{selected.title}</CardTitle>
                <CardDescription>By {selected.userId?.name} • {selected.tribe}, {selected.country}</CardDescription>
              </CardHeader>
            </Card>
            <div className="space-y-4">
              <h4 className="font-semibold flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5" />
                Review Checklist
              </h4>
              <div className="space-y-3 p-4 border rounded-sm divide-y">
                {CHECKLIST.map(({ key, label, detail, icon: Icon }) => (
                  <div key={key} className="flex items-start space-x-3 pt-3 first:pt-0">
                    <Checkbox
                      id={key}
                      checked={checked.includes(key)}
                      onCheckedChange={(on) => setChecked((prev) => (on ? [...prev, key] : prev.filter((k) => k !== key)))}
                    />
                    <div className="space-y-1">
                      <Label htmlFor={key} className="text-sm font-medium leading-none flex items-center gap-2">
                        {Icon && <Icon className="h-4 w-4 text-primary" />}
                        {label}
                      </Label>
                      <p className="text-xs text-muted-foreground">{detail}</p>
                    </div>
                  </div>
                ))}
              </div>
              {!allChecked && (
                <div className="flex items-center gap-2 p-3 bg-tier-restricted/5 rounded-sm">
                  <AlertTriangle className="h-4 w-4 text-tier-restricted" />
                  <p className="text-xs text-tier-restricted">Please complete all checklist items before approving</p>
                </div>
              )}
            </div>
          </div>
        )}
      </ActionDialog>

      <ActionDialog
        open={dialog === "reject"}
        onClose={close}
        title="Reject Submission"
        description="Please provide a detailed reason for rejecting this submission. This will be sent to the user via email."
        confirmLabel="Reject Submission"
        variant="destructive"
        busyLabel="Rejecting..."
        busy={list.acting}
        disabled={!withReason(rejectReason, rejectionReason)}
        onConfirm={() => setStatus({ status: "rejected", reason: withReason(rejectReason, rejectionReason) }, "Submission rejected successfully")}
      >
        <div className="space-y-4">
          <RejectionReasonSelect value={rejectReason} onChange={setRejectReason} />
          <div className="space-y-2">
            <Label htmlFor="rejection-note">Note to the contributor</Label>
            <Textarea
              id="rejection-note"
              placeholder={rejectReason ? "Optional: add details or what to change" : "Explain why, if no reason above fits"}
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              rows={4}
            />
          </div>
        </div>
      </ActionDialog>
    </>
  );
};

export default Pending;

import { useEffect, useState } from "react";
import type { Submission } from "@/types/Submission";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckCircle2, Download, Eye, Trash2 } from "lucide-react";
import { adminFetch } from "@/lib/adminAuth";
import {
  ActionDialog, RowAction, SubmissionCard, SubmissionGrid, SubmissionListPage, SubmissionTable, SubmissionViewDialog,
  TierBadge, shortDate, useAdminSubmissions,
} from "@/components/admin/SubmissionReview";

type SortBy = "recent" | "views" | "downloads";

const approvedOn = (s: Submission) => shortDate(s.reviewedAt || s.updatedAt);
const number = new Intl.NumberFormat();

/** Archive-wide totals from /api/admin/stats, independent of the filters on this page. */
function useArchiveTotals() {
  const [totals, setTotals] = useState<{ approved: number; views: number; downloads: number } | null>(null);
  useEffect(() => {
    adminFetch("/api/admin/stats")
      .then(({ stats }) =>
        setTotals({ approved: stats.approvedSubmissions || 0, views: stats.totalViews || 0, downloads: stats.totalDownloads || 0 }),
      )
      .catch(() => setTotals(null));
  }, []);
  return totals;
}

function StatStrip({ totals }: { totals: ReturnType<typeof useArchiveTotals> }) {
  const cells = [
    { label: "Published items", value: totals?.approved },
    { label: "Total views", value: totals?.views },
    { label: "Total downloads", value: totals?.downloads },
    { label: "Views per item", value: totals && (totals.approved ? Math.round(totals.views / totals.approved) : 0) },
  ];
  return (
    <dl className="grid grid-cols-2 overflow-hidden rounded-sm border bg-card lg:grid-cols-4">
      {cells.map(({ label, value }, i) => (
        <div key={label} className={`px-6 py-5 ${i % 2 ? "border-l" : ""} ${i >= 2 ? "border-t lg:border-t-0" : ""} ${i === 2 ? "lg:border-l" : ""}`}>
          <dt className="eyebrow">{label}</dt>
          <dd className="mt-2 font-display text-3xl font-medium tabular-nums">{value === undefined || value === null ? "—" : number.format(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

function Counters({ s }: { s: Submission }) {
  return (
    <span className="inline-flex items-center gap-4 text-sm text-muted-foreground tabular-nums">
      <span className="inline-flex items-center gap-1.5" title="Views">
        <Eye className="h-4 w-4" aria-hidden="true" />
        {number.format(s.views || 0)}
        <span className="sr-only">views</span>
      </span>
      <span className="inline-flex items-center gap-1.5" title="Downloads">
        <Download className="h-4 w-4" aria-hidden="true" />
        {number.format(s.downloads || 0)}
        <span className="sr-only">downloads</span>
      </span>
    </span>
  );
}

const Approved = () => {
  const [sortBy, setSortBy] = useState<SortBy>("recent");
  const list = useAdminSubmissions("approved", sortBy);
  const totals = useArchiveTotals();
  const [selected, setSelected] = useState<Submission | null>(null);
  const [dialog, setDialog] = useState<"view" | "delete" | null>(null);

  const open = (submission: Submission, next: typeof dialog) => {
    setSelected(submission);
    setDialog(next);
  };
  const download = (s: Submission): RowAction => ({
    label: "Download content",
    icon: Download,
    variant: "outline",
    onClick: () => window.open(s.contentUrl, "_blank", "noopener,noreferrer"),
  });
  const actions = (s: Submission): RowAction[] => [
    download(s),
    { label: "Delete", icon: Trash2, variant: "destructive", onClick: () => open(s, "delete") },
  ];

  return (
    <>
      <SubmissionListPage
        list={list}
        eyebrow="Review · Published"
        title="Approved Content"
        summary={`${list.total} approved submission${list.total !== 1 ? "s" : ""}`}
        pageSizes={[12, 24, 48, 96]}
        viewToggle
        defaultView="grid"
        emptyIcon={CheckCircle2}
        emptyText="No approved submissions found"
        stats={<StatStrip totals={totals} />}
        extraFilters={
          <Select
            value={sortBy}
            onValueChange={(v: SortBy) => {
              setSortBy(v);
              list.setPage(1);
            }}
          >
            <SelectTrigger className="w-full sm:w-48" aria-label="Sort by">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">Most recent</SelectItem>
              <SelectItem value="views">Most viewed</SelectItem>
              <SelectItem value="downloads">Most downloaded</SelectItem>
            </SelectContent>
          </Select>
        }
      >
        {(view) =>
          view === "grid" ? (
            <SubmissionGrid>
              {list.submissions.map((s) => (
                <SubmissionCard
                  key={s._id}
                  submission={s}
                  date={approvedOn(s)}
                  onView={() => open(s, "view")}
                  menu={actions(s)}
                  footer={<Counters s={s} />}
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
                { head: "Access", cell: (s) => <TierBadge tier={s.accessTier} /> },
                { head: "Approved", cell: (s) => <span className="whitespace-nowrap text-sm text-muted-foreground">{approvedOn(s)}</span> },
                { head: "Reach", cell: (s) => <Counters s={s} /> },
              ]}
            />
          )
        }
      </SubmissionListPage>

      <SubmissionViewDialog
        submission={selected}
        open={dialog === "view"}
        onOpenChange={(isOpen) => !isOpen && setDialog(null)}
        eyebrow="Published submission"
        badge={<Badge variant="success">Approved</Badge>}
        bottom={
          selected?.reviewedBy && (
            <div className="rounded-sm border bg-muted/40 p-4">
              <h4 className="mb-2 text-sm font-semibold">Review information</h4>
              <div className="space-y-1 text-sm text-muted-foreground">
                <p>Reviewed by {selected.reviewedBy.name} ({selected.reviewedBy.email})</p>
                <p>{new Date(selected.reviewedAt || selected.updatedAt).toLocaleString()}</p>
                <Counters s={selected} />
              </div>
            </div>
          )
        }
        actions={selected ? [download(selected)] : []}
      />

      <ActionDialog
        open={dialog === "delete"}
        onClose={() => setDialog(null)}
        title="Delete approved submission"
        description="It will be removed from the public archive. This action cannot be undone."
        confirmLabel="Delete submission"
        variant="destructive"
        busyLabel="Deleting..."
        busy={list.acting}
        onConfirm={async () => {
          if (await list.act(`/api/admin/submissions/${selected._id}`, { method: "DELETE" }, "Submission deleted successfully")) {
            setDialog(null);
          }
        }}
      >
        {selected && (
          <div className="py-2">
            <p className="text-sm"><span className="font-semibold">Title:</span> {selected.title}</p>
            <p className="line-clamp-3 text-sm text-muted-foreground">{selected.description}</p>
          </div>
        )}
      </ActionDialog>
    </>
  );
};

export default Approved;

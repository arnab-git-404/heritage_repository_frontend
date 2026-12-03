import { useState } from "react";
import type { Submission } from "@/types/Submission";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { LucideIcon } from "lucide-react";
import { Award, Calendar, CheckCircle2, Download, Eye, Trash2, TrendingUp } from "lucide-react";
import {
  ActionDialog, MetaLine, RowAction, SubmissionCard, SubmissionGrid, SubmissionListPage, SubmissionViewDialog,
  useAdminSubmissions,
} from "@/components/admin/SubmissionReview";

type SortBy = "recent" | "views" | "downloads";

const approvedBadge = (
  <Badge variant="default" className="bg-tier-public/10 text-tier-public hover:bg-tier-public/15">
    <CheckCircle2 className="h-3 w-3 mr-1" />
    Approved
  </Badge>
);

function StatCard({ title, value, icon: Icon, iconClass }: { title: string; value: number; icon: LucideIcon; iconClass: string }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className={`h-4 w-4 ${iconClass}`} />
      </CardHeader>
      <CardContent>
        <div className="font-display text-4xl font-medium tabular-nums">{value}</div>
      </CardContent>
    </Card>
  );
}

const Approved = () => {
  const [sortBy, setSortBy] = useState<SortBy>("recent");
  const list = useAdminSubmissions("approved", sortBy);
  const [selected, setSelected] = useState<Submission | null>(null);
  const [dialog, setDialog] = useState<"view" | "delete" | null>(null);

  const open = (submission: Submission, next: typeof dialog) => {
    setSelected(submission);
    setDialog(next);
  };
  const download = (s: Submission): RowAction => ({
    label: "Download Content",
    icon: Download,
    variant: "outline",
    onClick: () => window.open(s.contentUrl, "_blank", "noopener,noreferrer"),
  });

  // Page-level figures: they cover the submissions on the current page only.
  const views = list.submissions.reduce((sum, s) => sum + (s.views || 0), 0);
  const downloads = list.submissions.reduce((sum, s) => sum + (s.downloads || 0), 0);

  return (
    <>
      <SubmissionListPage
        list={list}
        eyebrow="Review · Published"
        title="Approved Content"
        summary={`${list.total} approved submission${list.total !== 1 ? "s" : ""}`}
        pageSizes={[12, 24, 48, 96]}
        emptyIcon={CheckCircle2}
        emptyText="No approved submissions found"
        stats={
          <div className="grid gap-4 md:grid-cols-4">
            <StatCard title="Total Approved" value={list.total} icon={CheckCircle2} iconClass="text-tier-public" />
            <StatCard title="Total Views" value={views} icon={Eye} iconClass="text-primary" />
            <StatCard title="Total Downloads" value={downloads} icon={Download} iconClass="text-primary" />
            <StatCard
              title="Avg. Views/Item"
              value={list.submissions.length ? Math.round(views / list.submissions.length) : 0}
              icon={TrendingUp}
              iconClass="text-tier-restricted"
            />
          </div>
        }
        extraFilters={
          <Select
            value={sortBy}
            onValueChange={(v: SortBy) => {
              setSortBy(v);
              list.setPage(1);
            }}
          >
            <SelectTrigger className="w-full sm:w-48">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recent">Most Recent</SelectItem>
              <SelectItem value="views">Most Viewed</SelectItem>
              <SelectItem value="downloads">Most Downloaded</SelectItem>
            </SelectContent>
          </Select>
        }
      >
        {() => (
          <SubmissionGrid>
            {list.submissions.map((s) => (
              <SubmissionCard
                key={s._id}
                submission={s}
                badge={approvedBadge}
                meta={
                  <>
                    <MetaLine icon={Calendar}>Approved: {new Date(s.reviewedAt || s.updatedAt).toLocaleDateString()}</MetaLine>
                    {s.reviewedBy && <MetaLine icon={Award}>By: {s.reviewedBy.name}</MetaLine>}
                  </>
                }
                onView={() => open(s, "view")}
                menu={[download(s), { label: "Delete", icon: Trash2, variant: "destructive", onClick: () => open(s, "delete") }]}
                footer={
                  <div className="flex gap-4 pt-2 border-t text-sm text-muted-foreground">
                    <div className="flex items-center gap-1">
                      <Eye className="h-4 w-4" />
                      <span>{s.views || 0} views</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Download className="h-4 w-4" />
                      <span>{s.downloads || 0} downloads</span>
                    </div>
                  </div>
                }
              />
            ))}
          </SubmissionGrid>
        )}
      </SubmissionListPage>

      <SubmissionViewDialog
        submission={selected}
        open={dialog === "view"}
        onOpenChange={(isOpen) => !isOpen && setDialog(null)}
        title="Submission Details"
        badge={approvedBadge}
        bottom={
          selected?.reviewedBy && (
            <div className="p-4 bg-tier-public/5 rounded-sm">
              <h4 className="text-sm font-semibold mb-2">Review Information</h4>
              <div className="space-y-1 text-sm">
                <p>Reviewed by: {selected.reviewedBy.name}</p>
                <p>Email: {selected.reviewedBy.email}</p>
                <p>Date: {new Date(selected.reviewedAt || selected.updatedAt).toLocaleString()}</p>
              </div>
            </div>
          )
        }
        actions={selected ? [download(selected)] : []}
      />

      <ActionDialog
        open={dialog === "delete"}
        onClose={() => setDialog(null)}
        title="Delete Approved Submission"
        description="Are you sure you want to delete this approved submission? This action cannot be undone."
        confirmLabel="Delete Submission"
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
          <div className="py-4">
            <p className="text-sm"><span className="font-semibold">Title:</span> {selected.title}</p>
            <p className="text-sm text-muted-foreground">{selected.description}</p>
          </div>
        )}
      </ActionDialog>
    </>
  );
};

export default Approved;

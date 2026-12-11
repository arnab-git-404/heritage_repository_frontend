import { ReactNode, useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  Box, CheckCircle2, Eye, FileText, Filter, Globe, Image as ImageIcon, LayoutGrid, Loader2, MoreHorizontal, Music, Play,
  Search, Table as TableIcon, UserCircle,
} from "lucide-react";
import { adminFetch } from "@/lib/adminAuth";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import type { Submission } from "@/types/Submission";
import { FilePreview } from "@/components/FilePreview";
import { useMasterOptions } from "@/lib/masters";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious,
} from "@/components/ui/pagination";

// Shared pieces of the admin Pending / Rejected / Approved review pages.

export interface RowAction {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  variant?: "default" | "outline" | "destructive" | "success";
}

/** Paged, filtered list of submissions in one status, plus a helper for actions that change it. */
export function useAdminSubmissions(status: Submission["status"], sortBy?: string) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(false);
  const [acting, setActing] = useState(false);
  const [filters, setFilters] = useState({ search: "", culturalDomain: "all", country: "all" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        status,
        page: String(page),
        limit: String(pageSize),
        search: filters.search,
        culturalDomain: filters.culturalDomain === "all" ? "" : filters.culturalDomain,
        country: filters.country === "all" ? "" : filters.country,
      });
      if (sortBy) params.set("sortBy", sortBy);
      const data = await adminFetch(`/api/admin/submissions?${params}`);
      setSubmissions(data.submissions || []);
      setTotal(data.pagination?.total || 0);
      setTotalPages(data.pagination?.pages || 1);
    } catch (error) {
      if ([401, 403].includes((error as { status?: number }).status)) {
        navigate("/admin/login", { replace: true });
        return;
      }
      toast({ title: "Error", description: (error as Error).message || `Failed to fetch ${status} submissions`, variant: "destructive" });
      setSubmissions([]);
    } finally {
      setLoading(false);
    }
  }, [status, sortBy, page, pageSize, filters, navigate, toast]);

  useEffect(() => {
    load();
  }, [load]);

  /** Runs a mutating admin request, toasts the result and reloads. Resolves true on success. */
  const act = async (path: string, init: RequestInit, success: string) => {
    setActing(true);
    try {
      await adminFetch(path, init);
      toast({ title: "Success", description: success });
      load();
      return true;
    } catch (error) {
      toast({ title: "Error", description: (error as Error).message, variant: "destructive" });
      return false;
    } finally {
      setActing(false);
    }
  };

  return {
    submissions, loading, acting, act, total, totalPages, page, setPage, pageSize,
    filters,
    setFilter: (patch: Partial<typeof filters>) => {
      setFilters((prev) => ({ ...prev, ...patch }));
      setPage(1);
    },
    setPageSize: (size: number) => {
      setPageSize(size);
      setPage(1);
    },
  };
}

type SubmissionList = ReturnType<typeof useAdminSubmissions>;

function SubmitterAvatar({ user, size }: { user?: Submission["userId"]; size: "sm" | "md" }) {
  const box = { sm: "h-5 w-5", md: "h-9 w-9" }[size];
  if (user?.avatar) return <img src={user.avatar} alt={user.name} className={cn(box, "shrink-0 rounded-full object-cover")} />;
  if (size === "sm") return <UserCircle className={box} />;
  return (
    <div aria-hidden="true" className={cn(box, "grid shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold uppercase text-primary")}>
      {user?.name?.trim().charAt(0) || "?"}
    </div>
  );
}

export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

const TIER_VARIANT: Record<string, "success" | "warning" | "destructive"> = {
  public: "success",
  restricted: "warning",
  "confidential/sacred": "destructive",
};

export function TierBadge({ tier }: { tier?: string }) {
  if (!tier) return null;
  return <Badge variant={TIER_VARIANT[tier.toLowerCase()] ?? "outline"}>{tier}</Badge>;
}

const placeLine = (s: Submission) => [s.tribe, s.clan, s.village, s.stateRegion, s.country].filter(Boolean).join(" · ");

const TYPE_ICON: Record<string, LucideIcon> = { image: ImageIcon, video: Play, audio: Music, "3d": Box };

function MediaThumb({ url, type }: { url?: string; type: string }) {
  if (url && type === "image") {
    return <img src={url} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]" />;
  }
  if (url && type === "video") {
    return (
      <>
        {/* #t= asks the browser for an early frame to use as the poster. */}
        <video src={`${url}#t=0.5`} preload="metadata" muted playsInline className="h-full w-full object-cover" />
        <span className="absolute inset-0 grid place-items-center">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-black/55 text-white">
            <Play className="h-5 w-5 translate-x-px" aria-hidden="true" />
          </span>
        </span>
      </>
    );
  }
  const Icon = TYPE_ICON[type] ?? FileText;
  return (
    <span className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted-foreground">
      <Icon className="h-8 w-8" aria-hidden="true" />
      <span className="eyebrow">{type}</span>
    </span>
  );
}

export function ActionButtons({ actions, disabled, iconOnly }: { actions: RowAction[]; disabled?: boolean; iconOnly?: boolean }) {
  return (
    <>
      {actions.map(({ label, icon: Icon, onClick, variant = "default" }) => (
        <Button
          key={label}
          variant={iconOnly ? "ghost" : variant}
          size={iconOnly ? "icon" : "default"}
          className={iconOnly ? cn("h-9 w-9", variant === "destructive" && "text-destructive hover:bg-destructive/10", variant === "success" && "text-tier-public hover:bg-tier-public/10") : "flex-1"}
          onClick={onClick}
          disabled={disabled}
          aria-label={iconOnly ? label : undefined}
          title={iconOnly ? label : undefined}
        >
          <Icon className={cn("h-4 w-4", !iconOnly && "mr-2")} />
          {!iconOnly && label}
        </Button>
      ))}
    </>
  );
}

/** Gallery card: media thumbnail, title, place, domain and tier, submitter and date. */
export function SubmissionCard({ submission: s, badge, date, onView, menu, top, footer, className }: {
  submission: Submission;
  /** Status chip shown over the thumbnail. */
  badge?: ReactNode;
  /** e.g. "Approved 26 Jan 2026". */
  date: string;
  onView: () => void;
  menu: RowAction[];
  top?: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("group flex flex-col overflow-hidden transition-colors hover:border-foreground/30", className)}>
      <button
        type="button"
        onClick={onView}
        aria-label={`View details of ${s.title}`}
        className="relative block aspect-[16/10] w-full overflow-hidden border-b bg-muted"
      >
        <MediaThumb url={s.contentUrl} type={s.contentFileType} />
        {badge && <span className="absolute left-3 top-3">{badge}</span>}
      </button>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 font-display text-lg font-medium leading-snug">
              <button type="button" onClick={onView} className="text-left hover:text-primary">{s.title}</button>
            </h3>
            <p className="mt-1 line-clamp-1 text-sm text-muted-foreground" title={placeLine(s)}>{placeLine(s)}</p>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="-mr-2 -mt-1 shrink-0" aria-label={`Actions for ${s.title}`}>
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onView}>
                <Eye className="mr-2 h-4 w-4" />
                View details
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {menu.map(({ label, icon: Icon, onClick, variant }) => (
                <DropdownMenuItem
                  key={label}
                  onClick={onClick}
                  className={variant === "destructive" ? "text-destructive focus:text-destructive" : undefined}
                >
                  <Icon className="mr-2 h-4 w-4" />
                  {label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Badge variant="outline">{s.culturalDomain}</Badge>
          <TierBadge tier={s.accessTier} />
        </div>

        {top}

        <div className="mt-auto flex items-center gap-2 border-t pt-3 text-sm">
          <SubmitterAvatar user={s.userId} size="sm" />
          <span className="min-w-0 flex-1 truncate">{s.userId?.name || "Unknown user"}</span>
          <span className="shrink-0 text-muted-foreground">{date}</span>
        </div>

        {footer}
      </div>
    </Card>
  );
}

export function SubmissionGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{children}</div>;
}

/** Title, submitter and location columns, then `columns`, then the view button and `actions`. */
export function SubmissionTable({ submissions, columns, onView, actions, disabled, rowClassName }: {
  submissions: Submission[];
  columns: { head: string; cell: (s: Submission) => ReactNode }[];
  onView: (s: Submission) => void;
  actions: (s: Submission) => RowAction[];
  disabled?: boolean;
  rowClassName?: string;
}) {
  return (
    <div className="overflow-hidden rounded-md border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/60 hover:bg-muted/60">
            <TableHead>Title</TableHead>
            <TableHead>Submitter</TableHead>
            <TableHead>Location</TableHead>
            {columns.map(({ head }) => <TableHead key={head}>{head}</TableHead>)}
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {submissions.map((s) => {
            const Icon = TYPE_ICON[s.contentFileType] ?? FileText;
            return (
              <TableRow key={s._id} className={rowClassName}>
                <TableCell>
                  <div className="flex min-w-[13rem] max-w-[20rem] items-center gap-3">
                    <span title={s.contentFileType} className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-sm border bg-muted text-muted-foreground">
                      {s.contentFileType === "image" && s.contentUrl
                        ? <img src={s.contentUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
                        : <Icon className="h-5 w-5" aria-hidden="true" />}
                    </span>
                    <div className="min-w-0">
                      <button type="button" onClick={() => onView(s)} className="block max-w-full truncate text-left font-semibold hover:text-primary">
                        {s.title}
                      </button>
                      <p className="truncate text-xs text-muted-foreground">{s.description}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <SubmitterAvatar user={s.userId} size="md" />
                    <div>
                      <p className="text-sm font-medium">{s.userId?.name || "Unknown"}</p>
                      <p className="text-xs text-muted-foreground">{s.userId?.email}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell>
                  <p className="text-sm">{s.tribe}</p>
                  <p className="text-xs text-muted-foreground">{[s.stateRegion, s.country].filter(Boolean).join(", ")}</p>
                </TableCell>
                {columns.map(({ head, cell }) => <TableCell key={head}>{cell(s)}</TableCell>)}
                <TableCell>
                  <div className="flex items-center justify-end gap-1">
                    <Button variant="outline" size="sm" className="mr-1" onClick={() => onView(s)} aria-label={`View details of ${s.title}`}>
                      <Eye />
                      View
                    </Button>
                    <ActionButtons iconOnly actions={actions(s)} disabled={disabled} />
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function ListPagination({ list }: { list: SubmissionList }) {
  const { page, setPage, totalPages, total, pageSize } = list;
  if (totalPages <= 1) return null;
  const first = totalPages <= 5 || page <= 3 ? 1 : page >= totalPages - 2 ? totalPages - 4 : page - 2;
  const pages = Array.from({ length: Math.min(5, totalPages) }, (_, i) => first + i);

  return (
    <div className="flex items-center justify-between">
      <p className="text-sm text-muted-foreground">
        Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of {total} results
      </p>
      <Pagination>
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              onClick={() => setPage(Math.max(1, page - 1))}
              className={page === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
            />
          </PaginationItem>
          {pages.map((n) => (
            <PaginationItem key={n}>
              <PaginationLink onClick={() => setPage(n)} isActive={page === n} className="cursor-pointer">
                {n}
              </PaginationLink>
            </PaginationItem>
          ))}
          {totalPages > 5 && page < totalPages - 2 && (
            <PaginationItem>
              <PaginationEllipsis />
            </PaginationItem>
          )}
          <PaginationItem>
            <PaginationNext
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              className={page === totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
}

const FILTER_TRIGGER = "w-full justify-start gap-2 sm:w-48 [&>svg:last-child]:ml-auto";

/** Page header, filters, loading/empty states and pagination around a submission list. */
export function SubmissionListPage({ list, eyebrow, title, summary, stats, extraFilters, pageSizes = [12, 24, 48], viewToggle, defaultView = "table", emptyIcon: EmptyIcon, emptyText, children }: {
  list: SubmissionList;
  eyebrow: string;
  title: string;
  summary: string;
  stats?: ReactNode;
  extraFilters?: ReactNode;
  pageSizes?: number[];
  viewToggle?: boolean;
  defaultView?: "table" | "grid";
  emptyIcon: LucideIcon;
  emptyText: string;
  children: (view: "table" | "grid") => ReactNode;
}) {
  const [view, setView] = useState<"table" | "grid">(viewToggle ? defaultView : "grid");
  const { filters, setFilter } = list;
  const domains = useMasterOptions("culturalDomain");
  const countries = useMasterOptions("country");

  return (
    <div className="space-y-6">
      <div className="mb-2 flex flex-col gap-5 border-b pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="eyebrow mb-2">{eyebrow}</p>
          <h1 className="text-[clamp(2.1rem,4vw,3.1rem)] font-medium leading-[1.02] tracking-[-0.015em]">{title}</h1>
          <p className="text-muted-foreground mt-1">{summary}</p>
        </div>
      </div>

      {stats}

      <div className="flex flex-col gap-3 rounded-md border bg-card p-3 sm:flex-row sm:flex-wrap">
        <div className="relative flex-1 sm:min-w-[16rem]">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by title, description, or tribe..."
            value={filters.search}
            onChange={(e) => setFilter({ search: e.target.value })}
            className="pl-10"
          />
        </div>
        <Select value={filters.culturalDomain} onValueChange={(culturalDomain) => setFilter({ culturalDomain })}>
          <SelectTrigger className={FILTER_TRIGGER} aria-label="Cultural domain">
            <Filter className="h-4 w-4 shrink-0 text-muted-foreground" />
            <SelectValue placeholder="Cultural Domain" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Domains</SelectItem>
            {domains.map(({ _id, name }) => <SelectItem key={_id} value={name}>{name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filters.country} onValueChange={(country) => setFilter({ country })}>
          <SelectTrigger className={FILTER_TRIGGER} aria-label="Country">
            <Globe className="h-4 w-4 shrink-0 text-muted-foreground" />
            <SelectValue placeholder="Country" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Countries</SelectItem>
            {countries.map(({ _id, name }) => <SelectItem key={_id} value={name}>{name}</SelectItem>)}
          </SelectContent>
        </Select>
        {extraFilters}
        <Select value={String(list.pageSize)} onValueChange={(v) => list.setPageSize(Number(v))}>
          <SelectTrigger className="w-full sm:w-32">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {pageSizes.map((size) => <SelectItem key={size} value={String(size)}>{size} per page</SelectItem>)}
          </SelectContent>
        </Select>
        {viewToggle && (
          <div role="group" aria-label="Layout" className="flex h-10 shrink-0 self-start rounded-sm border p-0.5">
            {([["table", TableIcon, "Table view"], ["grid", LayoutGrid, "Grid view"]] as const).map(([value, Icon, label]) => (
              <Button
                key={value}
                variant={view === value ? "default" : "ghost"}
                size="icon"
                className="h-full w-9"
                onClick={() => setView(value)}
                aria-pressed={view === value}
                aria-label={label}
                title={label}
              >
                <Icon className="h-4 w-4" />
              </Button>
            ))}
          </div>
        )}
      </div>

      {list.loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : list.submissions.length === 0 ? (
        <div className="rounded-md border border-dashed py-16 text-center text-muted-foreground">
          <EmptyIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
          <p>{emptyText}</p>
        </div>
      ) : (
        <>
          {children(view)}
          <ListPagination list={list} />
        </>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="eyebrow border-b pb-2">{title}</h3>
      {children}
    </section>
  );
}

/** Label and value pairs. A missing value shows as a dash so the reviewer notices it. */
function Facts({ items, className }: { items: [string, ReactNode][]; className?: string }) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-3 text-sm", className)}>
      {items.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 font-medium">{value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

function FileRow({ label, url }: { label: string; url?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border bg-card px-4 py-3">
      <p className="flex items-center gap-2 text-sm font-medium">
        <FileText className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
        {label}
      </p>
      <FilePreview url={url} title={label} />
    </div>
  );
}

function SubmissionDetails({ submission: s }: { submission: Submission }) {
  const consent: Partial<Submission["consent"]> = s.consent ?? {};
  return (
    <>
      <Section title="Description">
        <p className="whitespace-pre-line text-sm">{s.description}</p>
      </Section>

      {s.culturalSignificance && (
        <Section title="Cultural significance">
          <p className="whitespace-pre-line text-sm">{s.culturalSignificance}</p>
        </Section>
      )}

      <Section title="Content files">
        <FileRow label="Main Content" url={s.contentUrl} />
        {s.translationFileUrl && <FileRow label="Translation" url={s.translationFileUrl} />}
        {s.verificationDocUrl && <FileRow label="Verification Document" url={s.verificationDocUrl} />}
      </Section>

      <Section title="Consent">
        <Facts
          className="sm:grid-cols-2"
          items={[
            ["Consent type", consent.consentType],
            ["Consent date", consent.consentDate && shortDate(consent.consentDate)],
            ["Consent provider", consent.consentNames],
            ["Duration", consent.duration],
          ]}
        />
        {consent.permissionType?.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {consent.permissionType.map((permission) => (
              <Badge key={permission} variant="success">
                <CheckCircle2 className="h-3 w-3" />
                {permission}
              </Badge>
            ))}
          </div>
        )}
        {consent.digitalSignature && (
          <div>
            <p className="text-xs text-muted-foreground">Digital signature</p>
            <p className="mt-1 break-all rounded-sm bg-muted p-2 font-mono text-xs">{consent.digitalSignature}</p>
          </div>
        )}
        <FileRow label="Consent Document" url={consent.fileUrl} />
      </Section>

      {s.keywords?.length > 0 && (
        <Section title="Keywords">
          <div className="flex flex-wrap gap-2">
            {s.keywords.map((keyword) => <Badge key={keyword} variant="secondary">{keyword}</Badge>)}
          </div>
        </Section>
      )}
    </>
  );
}

/** Sidebar of the review dialog: who sent it and how it is classified. */
function SubmissionFacts({ submission: s }: { submission: Submission }) {
  return (
    <aside className="space-y-6 border-t bg-muted/40 p-6 lg:border-l lg:border-t-0">
      <Section title="Submitter">
        <div className="flex items-center gap-3">
          <SubmitterAvatar user={s.userId} size="md" />
          <div className="min-w-0 text-sm">
            <p className="font-semibold">{s.userId?.name || "Unknown user"}</p>
            <p className="break-all text-muted-foreground">{s.userId?.email}</p>
          </div>
        </div>
        {s.userId?.role && <Badge variant="outline">{s.userId.role}</Badge>}
      </Section>

      <Section title="Classification">
        <Facts
          className="grid-cols-2"
          items={[
            ["Cultural domain", s.culturalDomain],
            ["Language", s.language],
            ["Access", s.accessTier && <TierBadge tier={s.accessTier} />],
          ]}
        />
      </Section>

      <Section title="Location">
        <Facts
          className="grid-cols-2"
          items={[
            ["Country", s.country],
            ["State / Region", s.stateRegion],
            ["Tribe", s.tribe],
            ["Clan / sub-group", s.clan],
            ["Village", s.village],
          ]}
        />
      </Section>
    </aside>
  );
}

/** Full submission review. Each action closes this dialog before running. */
export function SubmissionViewDialog({ submission: s, open, onOpenChange, eyebrow, badge, top, bottom, actions }: {
  submission: Submission | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eyebrow: string;
  badge: ReactNode;
  top?: ReactNode;
  bottom?: ReactNode;
  actions: RowAction[];
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] max-w-5xl flex-col gap-0 overflow-hidden p-0">
        {s && (
          <>
            <DialogHeader className="border-b px-6 py-5 pr-14">
              <p className="eyebrow">{eyebrow}</p>
              <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start">
                <DialogTitle>{s.title}</DialogTitle>
                {badge}
              </div>
              <DialogDescription>
                Submitted by {s.userId?.name || "Unknown user"} on{" "}
                {new Date(s.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
              </DialogDescription>
            </DialogHeader>

            <div className="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[minmax(0,1fr)_20rem]">
              <div className="space-y-7 p-6">
                {top}
                <SubmissionDetails submission={s} />
                {bottom}
              </div>
              <SubmissionFacts submission={s} />
            </div>

            <DialogFooter className="gap-2 border-t bg-card px-6 py-4 sm:space-x-0 [&>button]:flex-none">
              <Button variant="ghost" className="sm:mr-auto" onClick={() => onOpenChange(false)}>Close</Button>
              <ActionButtons
                actions={actions.map((action) => ({
                  ...action,
                  onClick: () => {
                    onOpenChange(false);
                    action.onClick();
                  },
                }))}
              />
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Confirmation dialog for one admin action (approve, reject, re-review, delete). */
export function ActionDialog({ open, onClose, title, description, children, confirmLabel, confirmIcon: Icon, variant = "default", busyLabel, busy, disabled, onConfirm, className }: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  confirmLabel: string;
  confirmIcon?: LucideIcon;
  variant?: RowAction["variant"];
  busyLabel: string;
  busy: boolean;
  disabled?: boolean;
  onConfirm: () => void;
  className?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className={className}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button variant={variant} onClick={onConfirm} disabled={busy || disabled}>
            {busy ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : Icon && <Icon className="h-4 w-4 mr-2" />}
            {busy ? busyLabel : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

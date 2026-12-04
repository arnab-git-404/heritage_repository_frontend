import { ReactNode, useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  Box, CheckCircle2, Eye, FileCheck, FileText, Filter, Globe, LayoutGrid, Loader2, MoreHorizontal, Music, Play,
  Search, Shield, Table as TableIcon, UserCircle,
} from "lucide-react";
import { adminFetch } from "@/lib/adminAuth";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import type { Submission } from "@/types/Submission";
import { FilePreview } from "@/components/FilePreview";
import { useMasterOptions } from "@/lib/masters";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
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
  variant?: "default" | "outline" | "destructive";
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

function SubmitterAvatar({ user, size }: { user?: Submission["userId"]; size: "sm" | "md" | "lg" }) {
  const box = { sm: "h-5 w-5", md: "h-8 w-8", lg: "h-16 w-16" }[size];
  if (user?.avatar) return <img src={user.avatar} alt={user.name} className={cn(box, "rounded-full object-cover")} />;
  if (size === "sm") return <UserCircle className={box} />;
  return (
    <div className={cn(box, "rounded-full bg-primary/10 flex items-center justify-center")}>
      <UserCircle className={cn(size === "lg" ? "h-10 w-10" : "h-5 w-5", "text-primary")} />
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
  const Icon = { audio: Music, "3d": Box }[type] ?? FileText;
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
          variant={variant}
          size={iconOnly ? "sm" : "default"}
          className={iconOnly ? undefined : "flex-1"}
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
    <div className="border rounded-sm overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Title</TableHead>
            <TableHead>Submitter</TableHead>
            <TableHead>Location</TableHead>
            {columns.map(({ head }) => <TableHead key={head}>{head}</TableHead>)}
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {submissions.map((s) => (
            <TableRow key={s._id} className={rowClassName}>
              <TableCell>
                <div className="max-w-[200px]">
                  <p className="font-medium truncate">{s.title}</p>
                  <p className="text-xs text-muted-foreground truncate">{s.description}</p>
                </div>
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <SubmitterAvatar user={s.userId} size="md" />
                  <div>
                    <p className="text-sm font-medium">{s.userId?.name || "Unknown"}</p>
                    <p className="text-xs text-muted-foreground">{s.userId?.email}</p>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <div className="text-sm">
                  <p>{s.tribe}</p>
                  <p className="text-xs text-muted-foreground">{s.country}</p>
                </div>
              </TableCell>
              {columns.map(({ head, cell }) => <TableCell key={head}>{cell(s)}</TableCell>)}
              <TableCell className="text-right">
                <div className="flex justify-end gap-2">
                  <ActionButtons iconOnly actions={[{ label: "View details", icon: Eye, onClick: () => onView(s), variant: "outline" }]} />
                  <ActionButtons iconOnly actions={actions(s)} disabled={disabled} />
                </div>
              </TableCell>
            </TableRow>
          ))}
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

      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by title, description, or tribe..."
            value={filters.search}
            onChange={(e) => setFilter({ search: e.target.value })}
            className="pl-10"
          />
        </div>
        <Select value={filters.culturalDomain} onValueChange={(culturalDomain) => setFilter({ culturalDomain })}>
          <SelectTrigger className="w-full sm:w-48">
            <Filter className="h-4 w-4 mr-2" />
            <SelectValue placeholder="Cultural Domain" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Domains</SelectItem>
            {domains.map(({ _id, name }) => <SelectItem key={_id} value={name}>{name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filters.country} onValueChange={(country) => setFilter({ country })}>
          <SelectTrigger className="w-full sm:w-48">
            <Globe className="h-4 w-4 mr-2" />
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
          <div className="flex gap-2">
            <Button variant={view === "table" ? "default" : "outline"} size="icon" onClick={() => setView("table")} aria-label="Table view">
              <TableIcon className="h-4 w-4" />
            </Button>
            <Button variant={view === "grid" ? "default" : "outline"} size="icon" onClick={() => setView("grid")} aria-label="Grid view">
              <LayoutGrid className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      {list.loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : list.submissions.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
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

function ConsentDetails({ consent }: { consent: Submission["consent"] }) {
  return (
    <Card className="border-2 border-foreground/20 bg-muted">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Shield className="h-5 w-5 text-primary" />
          Consent Document
        </CardTitle>
        <CardDescription>Review consent form and permissions</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="font-semibold">Consent Type:</span>
            <p className="text-muted-foreground">{consent.consentType}</p>
          </div>
          <div>
            <span className="font-semibold">Consent Date:</span>
            <p className="text-muted-foreground">{new Date(consent.consentDate).toLocaleDateString()}</p>
          </div>
          <div>
            <span className="font-semibold">Consent Provider:</span>
            <p className="text-muted-foreground">{consent.consentNames}</p>
          </div>
          <div>
            <span className="font-semibold">Duration:</span>
            <p className="text-muted-foreground">{consent.duration}</p>
          </div>
        </div>

        {consent.permissionType?.length > 0 && (
          <div>
            <span className="font-semibold text-sm">Permissions Granted:</span>
            <div className="flex flex-wrap gap-2 mt-2">
              {consent.permissionType.map((permission) => (
                <Badge key={permission} variant="outline" className="bg-tier-public/5 text-tier-public">
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                  {permission}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {consent.digitalSignature && (
          <div>
            <span className="font-semibold text-sm">Digital Signature:</span>
            <p className="text-xs text-muted-foreground mt-1 font-mono bg-muted p-2 rounded">{consent.digitalSignature}</p>
          </div>
        )}

        <Separator />

        <div>
          <span className="font-semibold text-sm flex items-center gap-2 mb-3">
            <FileCheck className="h-4 w-4" />
            Consent Document ({consent.fileType})
          </span>
          <FilePreview url={consent.fileUrl} type={consent.fileType} title="Consent Document" />
        </div>
      </CardContent>
    </Card>
  );
}

function SubmissionDetails({ submission: s }: { submission: Submission }) {
  return (
    <Accordion type="single" collapsible defaultValue="content" className="w-full">
      <AccordionItem value="content">
        <AccordionTrigger className="text-lg font-semibold">Content Details</AccordionTrigger>
        <AccordionContent className="space-y-4 pt-4">
          <div>
            <h4 className="text-sm font-semibold mb-2">Title</h4>
            <p className="text-sm">{s.title}</p>
          </div>
          <div>
            <h4 className="text-sm font-semibold mb-2">Description</h4>
            <p className="text-sm text-muted-foreground">{s.description}</p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <h4 className="text-sm font-semibold mb-2">Location</h4>
              <div className="space-y-1 text-sm">
                <p>Country: {s.country}</p>
                <p>State/Region: {s.stateRegion}</p>
                <p>Tribe: {s.tribe}</p>
                {s.clan && <p>Clan / sub-group: {s.clan}</p>}
                {s.village && <p>Village: {s.village}</p>}
              </div>
            </div>
            <div>
              <h4 className="text-sm font-semibold mb-2">Details</h4>
              <div className="space-y-1 text-sm">
                <p>Domain: {s.culturalDomain}</p>
                <p>Language: {s.language}</p>
                <p>Access: {s.accessTier}</p>
              </div>
            </div>
          </div>
          {s.keywords?.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold mb-2">Keywords</h4>
              <div className="flex flex-wrap gap-2">
                {s.keywords.map((keyword) => <Badge key={keyword} variant="secondary">{keyword}</Badge>)}
              </div>
            </div>
          )}
          <div>
            <h4 className="text-sm font-semibold mb-2">Main Content</h4>
            <FilePreview url={s.contentUrl} type={s.contentFileType} title="Main Content" />
          </div>
          {s.culturalSignificance && (
            <div>
              <h4 className="text-sm font-semibold mb-2">Cultural Significance</h4>
              <p className="text-sm text-muted-foreground">{s.culturalSignificance}</p>
            </div>
          )}
        </AccordionContent>
      </AccordionItem>

      <AccordionItem value="consent">
        <AccordionTrigger className="text-lg font-semibold">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Consent Documentation
          </div>
        </AccordionTrigger>
        <AccordionContent className="pt-4">
          <ConsentDetails consent={s.consent} />
        </AccordionContent>
      </AccordionItem>

      {(s.translationFileUrl || s.verificationDocUrl) && (
        <AccordionItem value="additional">
          <AccordionTrigger className="text-lg font-semibold">Additional Documents</AccordionTrigger>
          <AccordionContent className="space-y-4 pt-4">
            {s.translationFileUrl && (
              <div>
                <h4 className="text-sm font-semibold mb-2">Translation</h4>
                <FilePreview url={s.translationFileUrl} type="text" title="Translation" />
              </div>
            )}
            {s.verificationDocUrl && (
              <div>
                <h4 className="text-sm font-semibold mb-2">Verification Document</h4>
                <FilePreview url={s.verificationDocUrl} type="text" title="Verification" />
              </div>
            )}
          </AccordionContent>
        </AccordionItem>
      )}
    </Accordion>
  );
}

/** Full submission review. Each action closes this dialog before running. */
export function SubmissionViewDialog({ submission: s, open, onOpenChange, title, badge, top, bottom, actions }: {
  submission: Submission | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  badge: ReactNode;
  top?: ReactNode;
  bottom?: ReactNode;
  actions: RowAction[];
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">{title}</DialogTitle>
        </DialogHeader>
        {s && (
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <SubmitterAvatar user={s.userId} size="lg" />
              <div className="flex-1">
                <h3 className="text-lg font-semibold">{s.userId?.name}</h3>
                <p className="text-sm text-muted-foreground">{s.userId?.email}</p>
                {s.userId?.role && <Badge className="mt-1">{s.userId.role}</Badge>}
              </div>
              {badge}
            </div>
            {top}
            <SubmissionDetails submission={s} />
            {bottom}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          {s && (
            <ActionButtons
              actions={actions.map((action) => ({
                ...action,
                onClick: () => {
                  onOpenChange(false);
                  action.onClick();
                },
              }))}
            />
          )}
        </DialogFooter>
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

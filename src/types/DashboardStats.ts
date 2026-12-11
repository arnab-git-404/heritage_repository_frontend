export interface DashboardStats {
  totalUsers: number;
  pendingSubmissions: number;
  approvedSubmissions: number;
  rejectedSubmissions: number;
  totalViews: number;
  totalDownloads: number;
  amendmentRequests: number;
}

type Count = { name: string; count: number };
type Period = { period: string } & Record<string, string | number>;
type TopRecord = { _id: string; title: string; views: number; downloads: number };

// GET /api/admin/dashboard
export interface DashboardData {
  stats: DashboardStats;
  recentSubmissions: { _id: string; title: string; status: string; createdAt: string; userId?: { name?: string } | null }[];
  recentUsers: { _id: string; name: string; email: string; createdAt: string; role?: { name?: string } | string }[];
  submissionsByMonth: Period[];
  submissionsByDay: Period[];
  usersByMonth: Period[];
  activityByDay: Period[];
  breakdowns: Record<"contentFileType" | "culturalDomain" | "accessTier" | "country" | "tribe" | "language", Count[]>;
  usersByRole: Count[];
  masterCounts: Record<string, number>;
  mostViewed: TopRecord[];
  mostDownloaded: TopRecord[];
  totals: { roles: number; amendments: number; drafts: number; mediaFiles: number; enquiries: number; collaborations: number };
}
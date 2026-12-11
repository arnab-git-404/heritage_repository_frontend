export interface ActivityLog {
  _id: string;
  requestId: string;
  method: "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  actorId: { _id: string; name: string; role?: { name: string } } | null;
  actorType: "user" | "anonymous";
  actorIdentifier?: string;
  actorName?: string;
  actorEmail?: string;
  actorRole?: string;
  action?: string;
  ipAddress?: string;
  forwardedFor?: string;
  browser?: string;
  os?: string;
  device?: string;
  origin?: string;
  referrer?: string;
  userAgent?: string;
  requestBody?: unknown;
  queryParams?: unknown;
  requestHeaders?: unknown;
  responseBody?: unknown;
  captureTruncated?: Partial<Record<"requestBody" | "queryParams" | "requestHeaders" | "responseBody", boolean>>;
  statusCode: number;
  outcome: "success" | "client_error" | "server_error" | "aborted";
  durationMs: number;
  startedAt: string;
  createdAt: string;
}

export interface ActivityLogPage {
  items: ActivityLog[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  actions?: string[];
  summary?: { totalLogs: number; loadedSuccess: number; loadedFailed: number; loadedRows: number };
}

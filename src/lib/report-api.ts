import { authFetch } from "./api";
import { CoreApiError } from "./core-api";

/**
 * Phase 10 API client — Reports, against the Express server.
 *
 * Reports are the shared support/moderation channel: ANY signed-in
 * role submits them (POST /reports), each user sees and edits only
 * their own, and admins work the whole queue (including the status
 * endpoint) from /admin/moderation. Same error contract as
 * lib/core-api.ts / lib/match-api.ts: helpers resolve with the parsed
 * success body and throw CoreApiError (server `code`, HTTP status,
 * zod `issues`) on error responses.
 */

// --- types (mirror the server shapes in server/index.js) ----------------------

export type ReportType =
  | "match_issue"
  | "player_misconduct"
  | "team_issue"
  | "result_dispute"
  | "technical"
  | "other";

export type ReportPriority = "low" | "medium" | "high";

export type ReportStatus =
  | "pending"
  | "in_review"
  | "resolved"
  | "dismissed";

export interface Report {
  id: string;
  type: ReportType | string;
  title: string | null;
  description: string | null;
  relatedMatchId: string | null;
  relatedMatchLabel: string | null;
  relatedMatchDate: string | null;
  relatedTeamId: string | null;
  relatedTeamName: string | null;
  relatedPlayerId: string | null;
  relatedPlayerName: string | null;
  priority: ReportPriority | string;
  status: ReportStatus | string;
  submittedBy: string | null;
  submittedByName: string | null;
  submittedByRole: string | null;
  adminNote: string | null;
  resolvedBy: string | null;
  resolvedByName: string | null;
  resolvedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface CreateReportInput {
  type: ReportType;
  title: string;
  description: string;
  priority?: ReportPriority;
  relatedMatchId?: string | null;
  relatedTeamId?: string | null;
  relatedPlayerId?: string | null;
}

export type UpdateReportInput = Partial<CreateReportInput>;

export interface ReportListResult {
  reports: Report[];
  total: number;
  page: number;
  limit: number;
}

// --- request plumbing (same pattern as lib/match-api.ts) ------------------------

function buildQuery(
  params: Record<string, string | number | undefined>
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await authFetch(path, {
    ...init,
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers ?? {}),
    },
  });
  if (!response) {
    throw new CoreApiError(
      "No API session available (not signed in or API unreachable).",
      0,
      "NO_SESSION"
    );
  }
  const data = (await response.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  if (!response.ok) {
    throw new CoreApiError(
      (data.message as string) ?? `API error (HTTP ${response.status})`,
      response.status,
      (data.code as string) ?? null,
      data.issues
    );
  }
  return data as T;
}

// --- reports --------------------------------------------------------------------

export function createReport(
  input: CreateReportInput
): Promise<{ report: Report }> {
  return request("/reports", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function listReports(params?: {
  status?: string;
  type?: string;
  priority?: string;
  q?: string;
  page?: number;
  limit?: number;
}): Promise<ReportListResult> {
  return request(`/reports${buildQuery(params ?? {})}`);
}

export function getReport(id: string): Promise<{ report: Report }> {
  return request(`/reports/${encodeURIComponent(id)}`);
}

export function updateReport(
  id: string,
  patch: UpdateReportInput
): Promise<{ report: Report }> {
  return request(`/reports/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export function setReportStatus(
  id: string,
  status: ReportStatus,
  adminNote?: string | null
): Promise<{ report: Report }> {
  return request(`/reports/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify({
      status,
      ...(adminNote !== undefined ? { adminNote } : {}),
    }),
  });
}

export function deleteReport(id: string): Promise<{ ok: boolean }> {
  return request(`/reports/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

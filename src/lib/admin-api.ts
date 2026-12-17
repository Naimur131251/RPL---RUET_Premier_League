import { authFetch } from "./api";
import {
  CoreApiError,
  type Application,
  type SquadRequest,
  type Team,
} from "./core-api";
import type { PublicMatch } from "./public-api";

/**
 * Phase 8 admin API client — typed helpers for the Admin panel
 * endpoints on the Express server (all verifyJWT + requireRole
 * ("admin") server-side; the fresh DB user is the authority).
 *
 * Kept in its own module (rather than growing lib/core-api.ts) so
 * the admin surface — the only place a user's phone number is ever
 * returned — stays easy to audit. The request plumbing mirrors
 * core-api.ts: authFetch attaches the JWT and refreshes once on 401;
 * errors throw CoreApiError with the server's `code`.
 */

// --- types (mirror the server shapes in server/index.js) ---------------------

export type ExtraRole = "admin" | "captain" | "moderator";

export type UserStatus = "active" | "blocked" | "suspended";

/** Admin user shape — the ONLY client type carrying a phone number. */
export interface AdminUser {
  id: string;
  name: string | null;
  email: string | null;
  phoneNumber: string | null;
  image: string | null;
  position: string | null;
  /** Category Pick letter ("A"–"J") or null when uncategorized. */
  category: string | null;
  roles: string[];
  /** True when Coder set isFixedAdmin in MongoDB — protected admin. */
  isFixedAdmin?: boolean;
  status: string;
  teamId: string | null;
  teamName: string | null;
  createdAt: string | null;
}

export interface AdminParticipation {
  id: string;
  tournamentId: string | null;
  tournamentName: string | null;
  status: string | null;
  submittedAt: string | null;
}

export interface ActivityLog {
  id: string | null;
  actorId: string | null;
  actorName?: string | null;
  actorRole: string | null;
  action: string | null;
  targetType: string | null;
  targetId: string | null;
  targetName?: string | null;
  details?: Record<string, unknown>;
  createdAt: string | null;
}

export interface AdminUserDetails {
  user: AdminUser;
  participation: AdminParticipation[];
  recentActivity: ActivityLog[];
}

export interface AdminStats {
  totals: {
    players: number;
    captains: number;
    teams: number;
    tournaments: number;
    matches: number;
  };
  attention: {
    /** Modification Round 3 — tournament applications awaiting a decision. */
    pendingApplications: number;
    pendingResults: number;
    openReports: number;
    /** Modification Round 2 — captain-created teams awaiting a decision. */
    pendingTeams: number;
    /** Modification Round 2 — squad-add requests awaiting a decision. */
    pendingSquadRequests: number;
  };
  upcomingMatches: PublicMatch[];
  recentActivities: ActivityLog[];
}

export type AnnouncementStatus = "draft" | "published" | "unpublished";

export interface AdminAnnouncement {
  id: string;
  title: string | null;
  content: string | null;
  category: string | null;
  tournamentId: string | null;
  publishDate: string | null;
  visibility: "public" | "all" | string;
  status: AnnouncementStatus | string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface CreateAnnouncementInput {
  title: string;
  content: string;
  category?: string;
  tournamentId?: string;
  publishDate?: string;
  visibility?: "public" | "all";
  status?: "draft" | "published";
}

export interface UpdateAnnouncementInput {
  title?: string;
  content?: string;
  category?: string;
  tournamentId?: string | null;
  publishDate?: string | null;
  visibility?: "public" | "all";
}

/** The five stored settings sections (server `settings` doc, key "app"). */
export interface AdminSettings {
  general: Record<string, unknown>;
  tournament: Record<string, unknown>;
  registration: Record<string, unknown>;
  notification: Record<string, unknown>;
  security: Record<string, unknown>;
}

/** Modification Round 3 — application decisions are binary. */
export type ApplicationDecision = "approved" | "rejected";

// --- request plumbing (mirrors lib/core-api.ts) --------------------------------

function buildQuery(
  params: Record<string, string | number | boolean | undefined>,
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
      "NO_SESSION",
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
      data.issues,
    );
  }
  return data as T;
}

// --- stats ----------------------------------------------------------------------

export function getAdminStats(): Promise<AdminStats> {
  return request("/admin/stats");
}

// --- users ----------------------------------------------------------------------

export function listAdminUsers(params?: {
  q?: string;
  role?: string;
  status?: string;
  page?: number;
  limit?: number;
}): Promise<{
  users: AdminUser[];
  total: number;
  page: number;
  limit: number;
}> {
  return request(`/admin/users${buildQuery(params ?? {})}`);
}

export function getAdminUser(id: string): Promise<AdminUserDetails> {
  return request(`/admin/users/${encodeURIComponent(id)}`);
}

/** Set a user's EXTRA roles; the server composes ["player", ...extras]. */
export function changeUserRoles(
  id: string,
  extraRoles: ExtraRole[],
): Promise<{ user: AdminUser }> {
  return request(`/admin/users/${encodeURIComponent(id)}/roles`, {
    method: "PATCH",
    body: JSON.stringify({ extraRoles }),
  });
}

export function changeUserStatus(
  id: string,
  status: UserStatus,
): Promise<{ user: AdminUser }> {
  return request(`/admin/users/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function updateAdminUser(
  id: string,
  patch: {
    name?: string;
    position?: string;
    image?: string;
    category?: string | null;
  },
): Promise<{ user: AdminUser }> {
  return request(`/admin/users/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

/** Assign / switch / remove (teamId null) a user's team — admin only. */
export function setUserTeam(
  id: string,
  teamId: string | null,
): Promise<{
  user: AdminUser;
  team: {
    id: string;
    name: string | null;
    logoUrl: string | null;
    status: string | null;
  } | null;
}> {
  return request(`/admin/users/${encodeURIComponent(id)}/team`, {
    method: "PATCH",
    body: JSON.stringify({ teamId }),
  });
}

// --- application decisions (Modification Round 3) -------------------------------

/** An application as the admin views shape it (captain name attached). */
export interface AdminApplication extends Application {
  captainName: string | null;
}

/** Every application for one tournament, newest first. */
export function listTournamentApplications(
  tournamentId: string,
): Promise<{ applications: AdminApplication[] }> {
  return request(
    `/admin/tournaments/${encodeURIComponent(tournamentId)}/applications`,
  );
}

/** Applications across tournaments (e.g. one team's history). */
export function listAdminApplications(params?: {
  status?: string;
  tournamentId?: string;
  teamId?: string;
}): Promise<{ applications: AdminApplication[] }> {
  return request(`/admin/applications${buildQuery(params ?? {})}`);
}

export function decideApplication(
  id: string,
  decision: ApplicationDecision,
  reason?: string,
): Promise<{ application: Application }> {
  return request(`/admin/applications/${encodeURIComponent(id)}/decision`, {
    method: "PATCH",
    body: JSON.stringify({ decision, reason }),
  });
}

// --- squad request decisions (Modification Round 2) -----------------------------

/** A squad request as the admin queue shapes it (team + captain context). */
export interface AdminSquadRequest extends SquadRequest {
  teamName: string | null;
  captainId: string | null;
  captainName: string | null;
}

/** The review queue; pass status "pending" for what needs a decision. */
export function listAdminSquadRequests(
  status?: string,
): Promise<{ requests: AdminSquadRequest[] }> {
  return request(`/admin/squad-requests${buildQuery({ status })}`);
}

/**
 * Approve (the player joins the team immediately, via the shared
 * membership mechanics) or reject a pending squad request.
 */
export function decideSquadRequest(
  id: string,
  decision: "approved" | "rejected",
): Promise<{ request: AdminSquadRequest }> {
  return request(`/admin/squad-requests/${encodeURIComponent(id)}/decision`, {
    method: "PATCH",
    body: JSON.stringify({ decision }),
  });
}

// --- squad rules (Category Pick) -------------------------------------------------

/** The admin view of the category pick limit (1 or 2). */
export function getAdminSquadRules(): Promise<{
  categoryPickLimit: number;
}> {
  return request("/admin/squad-rules");
}

export function updateAdminSquadRules(
  categoryPickLimit: number,
): Promise<{ categoryPickLimit: number }> {
  return request("/admin/squad-rules", {
    method: "PATCH",
    body: JSON.stringify({ categoryPickLimit }),
  });
}

// --- announcements -------------------------------------------------------------------

export function listAdminAnnouncements(params?: {
  status?: string;
  category?: string;
}): Promise<{ announcements: AdminAnnouncement[] }> {
  return request(`/announcements${buildQuery(params ?? {})}`);
}

export function createAnnouncement(
  input: CreateAnnouncementInput,
): Promise<{ announcement: AdminAnnouncement }> {
  return request("/announcements", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateAnnouncement(
  id: string,
  patch: UpdateAnnouncementInput,
): Promise<{ announcement: AdminAnnouncement }> {
  return request(`/announcements/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export function setAnnouncementStatus(
  id: string,
  status: AnnouncementStatus,
): Promise<{ announcement: AdminAnnouncement }> {
  return request(`/announcements/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function deleteAnnouncement(id: string): Promise<{ ok: boolean }> {
  return request(`/announcements/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

// --- activity logs ---------------------------------------------------------------------

export function listActivityLogs(params?: {
  q?: string;
  action?: string;
  actorId?: string;
  userId?: string;
  page?: number;
  limit?: number;
}): Promise<{
  logs: ActivityLog[];
  total: number;
  page: number;
  limit: number;
}> {
  return request(`/admin/activity-logs${buildQuery(params ?? {})}`);
}

// --- settings ----------------------------------------------------------------------------

export function getAdminSettings(): Promise<{ settings: AdminSettings }> {
  return request("/admin/settings");
}

export function patchAdminSettings(
  patch: Partial<AdminSettings>,
): Promise<{ settings: AdminSettings }> {
  return request("/admin/settings", {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

// --- Google Sheet sync -----------------------------------------------------------

export function syncGoogleSheet(): Promise<{
  counts: Record<string, number>;
}> {
  return request("/admin/sheet-sync-all", { method: "POST" });
}

// Re-exported for admin components that also need core team reads.
export type { Team };

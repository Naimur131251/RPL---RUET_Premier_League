import { authFetch } from "./api";
import { CoreApiError } from "./core-api";

/**
 * Phase 11 API client — in-app Notifications, against the Express
 * server.
 *
 * A notification is STRUCTURED, not a sentence: the server stores
 * { type, data } and the UI renders the text from bn/en dictionary
 * templates (components/dashboard/NotificationList.tsx), substituting
 * the values in `data`. The one exception is type "announcement",
 * whose data.title is the announcement's real title (content, not a
 * template). Same error contract as lib/core-api.ts: helpers resolve
 * with the parsed success body and throw CoreApiError on errors.
 */

// --- types (mirror the server shapes in server/index.js) ----------------------

export type NotificationType =
  | "registration_submitted"
  | "registration_decision"
  | "registration_cancelled"
  | "announcement"
  | "match_scheduled"
  | "match_live"
  | "result_submitted"
  | "result_verified"
  | "result_rejected"
  | "report_status"
  | "role_changed"
  | "team_joined"
  | "team_switched"
  | "team_removed";

export interface AppNotification {
  id: string;
  type: NotificationType | string;
  /** Structured template values (names, dates, decisions...). */
  data: Record<string, string | number | boolean | null>;
  link: string | null;
  relatedType: string | null;
  relatedId: string | null;
  isRead: boolean;
  createdAt: string | null;
}

export interface NotificationListResult {
  notifications: AppNotification[];
  total: number;
  page: number;
  limit: number;
}

// --- request plumbing (same pattern as lib/report-api.ts) ----------------------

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

// --- endpoints ------------------------------------------------------------------

export function listNotifications(params?: {
  page?: number;
  limit?: number;
  unread?: boolean;
}): Promise<NotificationListResult> {
  const search = new URLSearchParams();
  if (params?.page) search.set("page", String(params.page));
  if (params?.limit) search.set("limit", String(params.limit));
  if (params?.unread) search.set("unread", "true");
  const qs = search.toString();
  return request(`/notifications${qs ? `?${qs}` : ""}`);
}

export function fetchUnreadCount(): Promise<{ count: number }> {
  return request("/notifications/unread-count");
}

export function markNotificationRead(
  id: string
): Promise<{ notification: AppNotification }> {
  return request(`/notifications/${encodeURIComponent(id)}/read`, {
    method: "PATCH",
  });
}

export function markAllNotificationsRead(): Promise<{ updated: number }> {
  return request("/notifications/read-all", { method: "PATCH" });
}

export function deleteNotification(id: string): Promise<{ ok: boolean }> {
  return request(`/notifications/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

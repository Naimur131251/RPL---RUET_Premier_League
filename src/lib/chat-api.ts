import { authFetch } from "./api";
import { CoreApiError } from "./core-api";

/**
 * Group chat API client (Modification Round 4) — the private team
 * chat + captains chat, against the Express server.
 *
 * Membership is DERIVED on the server (team membership / captain
 * role), so this client never sends member lists: it just asks for
 * "my groups" and reads/writes messages in a group key
 * ("team:<teamId>" or "captains"). Sending carries a clientId so a
 * retried offline send is idempotent on the server. Same error
 * contract as lib/notification-api.ts: helpers resolve with the
 * parsed success body and throw CoreApiError on errors.
 */

// --- types (mirror the server shapes in server/index.js) ----------------------

/** A validated @-mention, snapshotted by the server as { id, name }. */
export interface ChatMention {
  id: string;
  name: string | null;
}

export interface ChatMessage {
  id: string;
  groupKey: string;
  senderId: string | null;
  senderName: string | null;
  senderImage: string | null;
  /** "captain" (of this team) or "admin", from the server. */
  senderBadge: "captain" | "admin" | null;
  text: string;
  clientId: string | null;
  createdAt: string | null;
  /**
   * Pack 15 — reply snapshot: the target message's id plus the
   * sender name and text excerpt the SERVER froze at send time, so
   * the quote renders even if the target is later deleted.
   */
  replyToId: string | null;
  replyToName: string | null;
  replyToText: string | null;
  /** Pack 15 — validated @-mentions ({ id, name } snapshots). */
  mentions: ChatMention[];
  /** Client-only: true while the message sits in the offline outbox. */
  pending?: boolean;
}

/** One group member for the @-mention popup (id/name/image only). */
export interface ChatGroupMember {
  id: string;
  name: string | null;
  image: string | null;
}

export interface ChatGroup {
  key: string;
  type: "team" | "captains";
  teamId: string | null;
  /** Team name for team groups; null for the captains group. */
  title: string | null;
  memberCount: number;
  /**
   * Pack 15 — the group's members (derived server-side). Optional in
   * the type because group objects cached in IndexedDB by older
   * builds do not carry it yet; the UI reads it defensively.
   */
  members?: ChatGroupMember[];
  lastMessage: ChatMessage | null;
  unreadCount: number;
  /** Client-only IndexedDB owner marker; never sent by the server. */
  cacheOwnerId?: string;
}

export interface ChatMessagesResult {
  messages: ChatMessage[];
  hasMore: boolean;
}

// --- request plumbing (same pattern as lib/notification-api.ts) ---------------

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

// --- endpoints ------------------------------------------------------------------

export function listChats(): Promise<{ groups: ChatGroup[] }> {
  return request("/chats");
}

export function fetchChatUnreadTotal(): Promise<{ count: number }> {
  return request("/chats/unread-total");
}

export function fetchChatMessages(
  groupKey: string,
  opts?: { before?: string; limit?: number },
): Promise<ChatMessagesResult> {
  const search = new URLSearchParams();
  if (opts?.before) search.set("before", opts.before);
  if (opts?.limit) search.set("limit", String(opts.limit));
  const qs = search.toString();
  return request(
    `/chats/${encodeURIComponent(groupKey)}/messages${qs ? `?${qs}` : ""}`,
  );
}

export function sendChatMessage(
  groupKey: string,
  text: string,
  clientId: string,
  opts?: { replyToId?: string | null; mentions?: string[] },
): Promise<{ message: ChatMessage; deduped?: boolean }> {
  return request(`/chats/${encodeURIComponent(groupKey)}/messages`, {
    method: "POST",
    body: JSON.stringify({
      text,
      clientId,
      ...(opts?.replyToId ? { replyToId: opts.replyToId } : {}),
      ...(opts?.mentions && opts.mentions.length > 0
        ? { mentions: opts.mentions }
        : {}),
    }),
  });
}

export function markChatRead(groupKey: string): Promise<{ ok: boolean }> {
  return request(`/chats/${encodeURIComponent(groupKey)}/read`, {
    method: "POST",
  });
}

export function deleteChatMessage(
  groupKey: string,
  messageId: string,
): Promise<{ ok: boolean }> {
  return request(
    `/chats/${encodeURIComponent(groupKey)}/messages/${encodeURIComponent(messageId)}`,
    { method: "DELETE" },
  );
}

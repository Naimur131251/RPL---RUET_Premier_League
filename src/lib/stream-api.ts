import { authFetch } from "./api";

/**
 * Live match video API (2026-12-20).
 *
 * The video itself is carried by LiveKit Cloud (hosted WebRTC) —
 * phone camera -> LiveKit -> viewers — so neither this client bundle
 * nor the Express server moves video bytes. These calls only manage
 * the stream registry (who is live) and fetch short-lived LiveKit
 * access tokens signed by the server:
 *   start     — logged-in user goes live, gets a publish token
 *   viewToken — anyone (guest too) gets a subscribe-only token
 *   heartbeat — streamer keeps their registry row alive (30s)
 *   stop      — streamer ends; deleteStream — own, or admin/moderator
 * When LiveKit env keys are absent on the server, `configured` is
 * false and the match page keeps its normal no-video UI.
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

/** Optional client-side override; normally the server returns the URL. */
export const LIVEKIT_URL_FALLBACK =
  process.env.NEXT_PUBLIC_LIVEKIT_URL || "";

export interface MatchStream {
  id: string;
  matchId: string;
  userId: string;
  userName: string | null;
  userImage: string | null;
  startedAt: string | null;
}

export interface StreamList {
  configured: boolean;
  streams: MatchStream[];
}

export interface StreamToken {
  url: string;
  room: string;
  token: string;
}

export type StreamStartResult =
  | { ok: true; data: StreamToken & { stream: MatchStream } }
  | { ok: false; code: string };

async function readJson(response: Response | null) {
  if (!response) return null;
  return (await response.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
}

/** GET /public/matches/:id/streams — public, no login needed. */
export async function fetchStreams(matchId: string): Promise<StreamList> {
  try {
    const response = await fetch(
      `${API_URL}/public/matches/${matchId}/streams`,
      { cache: "no-store" },
    );
    if (!response.ok) return { configured: false, streams: [] };
    const data = (await response.json()) as StreamList;
    return {
      configured: Boolean(data.configured),
      streams: Array.isArray(data.streams) ? data.streams : [],
    };
  } catch {
    return { configured: false, streams: [] };
  }
}

/** POST /matches/:id/streams/start — go live (logged-in only). */
export async function startStream(
  matchId: string,
): Promise<StreamStartResult> {
  const response = await authFetch(`/matches/${matchId}/streams/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  const data = await readJson(response);
  if (!response?.ok || !data?.token) {
    return { ok: false, code: String(data?.code ?? "SERVER_ERROR") };
  }
  return {
    ok: true,
    data: {
      url: String(data.url || LIVEKIT_URL_FALLBACK),
      room: String(data.room ?? ""),
      token: String(data.token),
      stream: data.stream as MatchStream,
    },
  };
}

/** POST /matches/:id/streams/view-token — subscribe-only, public. */
export async function fetchViewToken(
  matchId: string,
): Promise<StreamToken | null> {
  try {
    const response = await fetch(
      `${API_URL}/matches/${matchId}/streams/view-token`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      },
    );
    if (!response.ok) return null;
    const data = (await response.json()) as StreamToken;
    return { ...data, url: data.url || LIVEKIT_URL_FALLBACK };
  } catch {
    return null;
  }
}

/** POST /matches/:id/streams/heartbeat — best-effort, never throws. */
export async function streamHeartbeat(matchId: string): Promise<void> {
  await authFetch(`/matches/${matchId}/streams/heartbeat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  }).catch(() => null);
}

/** POST /matches/:id/streams/stop — end my own stream. */
export async function stopStream(matchId: string): Promise<void> {
  await authFetch(`/matches/${matchId}/streams/stop`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  }).catch(() => null);
}

/** DELETE /matches/:id/streams/:streamId — own, or admin/moderator. */
export async function deleteStream(
  matchId: string,
  streamId: string,
): Promise<boolean> {
  const response = await authFetch(
    `/matches/${matchId}/streams/${streamId}`,
    { method: "DELETE" },
  );
  return Boolean(response?.ok);
}

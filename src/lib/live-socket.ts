import { io, type Socket } from "socket.io-client";
import type { MatchMessage, PublicMatch } from "./public-api";
import type { MatchStream } from "./stream-api";

/**
 * Live-match Socket.io helper (Phase 9).
 *
 * Connects to the Express Socket.io server and joins the public room
 * `match:<matchId>`. Joining needs no login: the room only ever
 * receives the PUBLIC match shape (live score while live, verified
 * result when completed) — all writes go through the JWT + scorer-lock
 * guarded REST API. The returned cleanup function leaves the room and
 * disconnects.
 */

const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:5000";

export interface LiveMatchHandlers {
  onScoreUpdated?: (match: PublicMatch) => void;
  onMatchUpdated?: (match: PublicMatch) => void;
  onStandingsUpdated?: (payload: { tournamentId: string }) => void;
  /** A new chat message posted in this match's room. */
  onChatMessage?: (message: MatchMessage) => void;
  /** Live-video streamers changed (someone went live / stopped). */
  onMatchStreams?: (payload: { streams: MatchStream[] }) => void;
}

export function joinMatch(
  matchId: string,
  handlers: LiveMatchHandlers
): () => void {
  let socket: Socket | null = io(SOCKET_URL, {
    transports: ["websocket", "polling"],
  });
  socket.on("connect", () => {
    socket?.emit("join-match", { matchId });
  });
  if (handlers.onScoreUpdated) {
    socket.on("score-updated", handlers.onScoreUpdated);
  }
  if (handlers.onMatchUpdated) {
    socket.on("match-updated", handlers.onMatchUpdated);
  }
  if (handlers.onStandingsUpdated) {
    socket.on("standings-updated", handlers.onStandingsUpdated);
  }
  if (handlers.onChatMessage) {
    socket.on("match-chat", handlers.onChatMessage);
  }
  if (handlers.onMatchStreams) {
    socket.on("match-streams", handlers.onMatchStreams);
  }
  return () => {
    socket?.emit("leave-match", { matchId });
    socket?.disconnect();
    socket = null;
  };
}

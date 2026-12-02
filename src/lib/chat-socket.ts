import { io, type Socket } from "socket.io-client";
import { getAccessToken } from "./api";
import type { ChatMessage } from "./chat-api";

/**
 * Group chat Socket.io helper (Modification Round 4).
 *
 * Unlike the public match rooms, a chat room is PRIVATE: the join
 * carries the Express access token and the server verifies it plus
 * the derived group membership before joining `chat:<groupKey>`
 * (see the group-chat section in server/index.js). If the join is
 * refused (expired token, no longer a member) nothing arrives and
 * the chat UI's polling fallback keeps the thread fresh. The token
 * is re-read on every (re)connect, so a refreshed token re-joins
 * cleanly. The returned cleanup leaves the room and disconnects.
 */

const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:5000";

export interface ChatRoomHandlers {
  onMessage?: (message: ChatMessage) => void;
  onDeleted?: (messageId: string) => void;
}

export function joinChatRoom(
  groupKey: string,
  handlers: ChatRoomHandlers
): () => void {
  let socket: Socket | null = io(SOCKET_URL, {
    transports: ["websocket", "polling"],
  });
  socket.on("connect", () => {
    socket?.emit("join-chat", { groupKey, token: getAccessToken() });
  });
  socket.on("chat-message", (message: ChatMessage) => {
    if (message?.groupKey === groupKey) handlers.onMessage?.(message);
  });
  socket.on(
    "chat-message-deleted",
    (payload: { groupKey?: string; id?: string }) => {
      if (payload?.groupKey === groupKey && payload.id) {
        handlers.onDeleted?.(payload.id);
      }
    }
  );
  return () => {
    socket?.emit("leave-chat", { groupKey });
    socket?.disconnect();
    socket = null;
  };
}

/**
 * Join EVERY group room at once — used by the floating chat bubble
 * so a new message in ANY of the user's groups bumps the unread
 * badge (and pops the preview toast) live, without opening the
 * panel. Same verified join as joinChatRoom, once per group key.
 */
export function joinAllChatRooms(
  groupKeys: string[],
  handlers: { onMessage?: (message: ChatMessage) => void }
): () => void {
  let socket: Socket | null = io(SOCKET_URL, {
    transports: ["websocket", "polling"],
  });
  socket.on("connect", () => {
    for (const groupKey of groupKeys) {
      socket?.emit("join-chat", { groupKey, token: getAccessToken() });
    }
  });
  socket.on("chat-message", (message: ChatMessage) => {
    handlers.onMessage?.(message);
  });
  return () => {
    socket?.disconnect();
    socket = null;
  };
}

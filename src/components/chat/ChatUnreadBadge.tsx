"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchChatUnreadTotal } from "@/lib/chat-api";

/**
 * Group chat unread badge for the dashboard nav (Round 4). Mirrors
 * the NotificationBell contract: the count comes from
 * GET /chats/unread-total, polled every 30s and refetched on window
 * focus; the chat page invalidates the query as messages are read.
 * When the query fails (no API session yet) it renders nothing —
 * it never blocks the shell.
 */
export default function ChatUnreadBadge() {
  const { data } = useQuery({
    queryKey: ["chat-unread-total"],
    queryFn: fetchChatUnreadTotal,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const count = data?.count ?? 0;
  if (count <= 0) return null;
  return (
    <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-crimson-600 px-1.5 text-[11px] font-bold text-white">
      {count > 99 ? "99+" : count}
    </span>
  );
}

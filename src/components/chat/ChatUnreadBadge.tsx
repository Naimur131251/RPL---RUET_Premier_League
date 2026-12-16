"use client";

import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { springIndicator } from "@/components/motion/motion";
import { fetchChatUnreadTotal } from "@/lib/chat-api";
import { useSession } from "@/lib/auth-client";

/**
 * Group chat unread badge for the dashboard nav (Round 4). Mirrors
 * the NotificationBell contract: the count comes from
 * GET /chats/unread-total, polled every 30s and refetched on window
 * focus; the chat page invalidates the query as messages are read.
 * When the query fails (no API session yet) it renders nothing —
 * it never blocks the shell.
 */
export default function ChatUnreadBadge() {
  const { data: session } = useSession();
  const myId = session?.user?.id ?? null;
  const { data } = useQuery({
    queryKey: ["chat-unread-total", myId],
    queryFn: fetchChatUnreadTotal,
    enabled: !!myId,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const count = data?.count ?? 0;
  if (count <= 0) return null;
  return (
    <motion.span
      key={count}
      initial={{ scale: 0.6 }}
      animate={{ scale: 1 }}
      transition={springIndicator}
      className="rpl-count-badge ml-auto tabular-nums"
    >
      {count > 99 ? "99+" : count}
    </motion.span>
  );
}

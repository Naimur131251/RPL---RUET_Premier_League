"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { io } from "socket.io-client";
import RplIcon from "@/components/icons/RplIcon";
import { fetchUnreadCount } from "@/lib/notification-api";
import { useLanguage } from "@/components/language/LanguageProvider";
import type { DashboardRole } from "./DashboardShell";

/**
 * Phase 11 — the notification bell in the dashboard shell (desktop
 * sidebar header + mobile top bar).
 *
 * The badge count comes from GET /notifications/unread-count
 * (TanStack Query): refetched on window focus, and live — the bell
 * joins the user's personal Socket.io room `user:<userId>` (the
 * Phase 3 join convention) and invalidates the count + list queries
 * whenever a "notification" event arrives. A 60-second poll runs
 * underneath as a safety net (socket down, event missed). When the
 * count query fails (no API session yet, DB not configured) the bell
 * simply renders without a badge — it never blocks the shell.
 */

const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:5000";

export default function NotificationBell({
  role,
  userId,
}: {
  role: DashboardRole;
  userId?: string | null;
}) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: ["notifications-unread-count"],
    queryFn: fetchUnreadCount,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    retry: false,
  });

  useEffect(() => {
    if (!userId) return;
    const socket = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
    });
    socket.on("connect", () => {
      socket.emit("join", { userId });
    });
    socket.on("notification", () => {
      void queryClient.invalidateQueries({
        queryKey: ["notifications-unread-count"],
      });
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    });
    return () => {
      socket.disconnect();
    };
  }, [userId, queryClient]);

  const count = data?.count ?? 0;

  return (
    <Link
      href={`/${role}/notifications`}
      aria-label={t("notifications")}
      className="rpl-icon-btn relative text-chrome-muted transition hover:bg-chrome-hover hover:text-chrome-foreground"
    >
      <RplIcon name="bell" size={22} />
      {count > 0 && (
        <span className="rpl-count-badge absolute -right-0.5 -top-0.5 ring-2 ring-chrome">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}

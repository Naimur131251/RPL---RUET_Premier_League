"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import RplIcon from "@/components/icons/RplIcon";
import { popIn, springIndicator, springSheet } from "@/components/motion/motion";
import { useSession } from "@/lib/auth-client";
import { useLanguage } from "@/components/language/LanguageProvider";
import {
  fetchChatUnreadTotal,
  listChats,
  type ChatGroup,
} from "@/lib/chat-api";
import { joinAllChatRooms } from "@/lib/chat-socket";
import { fetchPreferences, getAccessToken } from "@/lib/api";
import {
  getChatIconLocal,
  setChatIconLocal,
  useChatIconVisible,
} from "@/lib/chat-icon-pref";
import { hasRole } from "@/lib/roles";
import ChatClient from "./ChatClient";

/**
 * Floating chat bubble (Round 4 follow-up, Coder's approved plan) —
 * a Messenger-style chat button fixed to the right edge of EVERY
 * page: mounted once in DashboardShell (all dashboard pages) and
 * once in PublicShell (public pages — but there it only appears
 * when signed in, since chat needs an account). The unread count
 * sits on the button; a socket joins all of the user's group rooms
 * so a new message bumps the badge live and, while the panel is
 * closed, pops a small preview toast — that is the "notify" for
 * chat. (Per-message bell notifications would flood the
 * notifications page, so chat notifies here instead.)
 *
 * The panel hosts the same ChatClient as the chat pages, in its
 * narrow one-column "panel" variant. On the chat pages themselves
 * the bubble hides — the full page is already the chat.
 *
 * The bubble's position is set with INLINE styles on purpose: its
 * fixed spot can never be lost to a CSS generation hiccup.
 */

interface ChatToast {
  id: number;
  groupLabel: string;
  senderName: string;
  text: string;
}

export default function FloatingChat() {
  const { t } = useLanguage();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { data: session, isPending: sessionPending } = useSession();
  const myId = session?.user?.id ?? null;
  const chatIconOn = useChatIconVisible();

  // Server wins for the chat-icon preference (same pattern as
  // PreferencesSync for theme/language): fetch once, and if the
  // saved value differs from this device's, apply it locally.
  useEffect(() => {
    if (!getAccessToken()) return;
    let cancelled = false;
    fetchPreferences()
      .then((prefs) => {
        if (cancelled || !prefs) return;
        if (
          typeof prefs.chatIcon === "boolean" &&
          prefs.chatIcon !== getChatIconLocal()
        ) {
          setChatIconLocal(prefs.chatIcon);
        }
      })
      .catch(() => {
        // Best-effort: the device-local value stays in effect.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<ChatToast | null>(null);
  const openRef = useRef(false);
  const groupsRef = useRef<ChatGroup[]>([]);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The translator in a ref so the socket effect need not re-run
  // when the language toggles.
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const unreadQuery = useQuery({
    queryKey: ["chat-unread-total", myId],
    queryFn: fetchChatUnreadTotal,
    enabled: !!myId,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    retry: false,
  });
  const unread = unreadQuery.data?.count ?? 0;

  const groupsQuery = useQuery({
    queryKey: ["chats", myId],
    queryFn: listChats,
    enabled: !!myId,
    retry: false,
    staleTime: 30_000,
  });
  const groups = groupsQuery.data?.groups;
  const groupKeysSig = (groups ?? []).map((g) => g.key).join("|");

  useEffect(() => {
    groupsRef.current = groups ?? [];
  }, [groups]);

  // Live notify: join every group room; a message anywhere bumps
  // the badge and (panel closed, not my own message) shows a toast.
  useEffect(() => {
    if (!groupKeysSig || !chatIconOn) return;
    const cleanup = joinAllChatRooms(groupKeysSig.split("|"), {
      onMessage: (message) => {
        void queryClient.invalidateQueries({
          queryKey: ["chat-unread-total"],
        });
        void queryClient.invalidateQueries({ queryKey: ["chats"] });
        if (openRef.current) return;
        if (myId && message.senderId === myId) return;
        const group = groupsRef.current.find((g) => g.key === message.groupKey);
        const groupLabel =
          group?.type === "captains"
            ? tRef.current("captainsChat")
            : (group?.title ?? "");
        setToast({
          id: Date.now(),
          groupLabel,
          senderName: message.senderName ?? "",
          text: message.text ?? "",
        });
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
        toastTimerRef.current = setTimeout(() => setToast(null), 4_500);
      },
    });
    return cleanup;
  }, [groupKeysSig, queryClient, myId, chatIconOn]);

  // Visibility (Coder's approved plan): the bubble lives on EVERY
  // page — dashboards always; public pages only when signed in
  // (chat needs an account). On the chat pages themselves it hides:
  // the full page already is the chat.
  const onDashboard =
    pathname != null &&
    ["/player", "/captain", "/admin", "/moderator"].some(
      (base) => pathname === base || pathname.startsWith(`${base}/`),
    );
  if (pathname?.endsWith("/chat")) return null;
  if (!onDashboard && (sessionPending || !session?.user)) return null;
  // Settings toggle: OFF hides the bubble everywhere (default ON).
  if (!chatIconOn) return null;

  const moderate = pathname?.startsWith("/admin") ?? false;
  const chatPageHref = pathname?.startsWith("/admin")
    ? "/admin/chat"
    : pathname?.startsWith("/captain")
      ? "/captain/chat"
      : pathname?.startsWith("/player")
        ? "/player/chat"
        : hasRole(session?.user, "admin")
          ? "/admin/chat"
          : hasRole(session?.user, "captain")
            ? "/captain/chat"
            : "/player/chat";

  return (
    <>
      {/* Preview toast + bubble, stacked at the marked spot:
          right edge, a little below the middle of the screen. */}
      {!open && (
        <div
          className="flex flex-col items-end gap-3"
          style={{
            position: "fixed",
            right: 12,
            top: "60%",
            transform: "translateY(-50%)",
            zIndex: 45,
          }}
        >
          <AnimatePresence>
          {toast && (
            <motion.button
              key={toast.id}
              type="button"
              variants={popIn}
              initial="hidden"
              animate="visible"
              exit="exit"
              onClick={() => {
                setToast(null);
                setOpen(true);
              }}
              className="w-64 max-w-[calc(100vw-5.5rem)] origin-bottom-right rounded-[20px] border border-navy-700 bg-navy-950 p-3.5 text-left text-white shadow-[var(--shadow-pop)] transition-colors hover:bg-navy-900"
            >
              <p className="truncate text-[11px] font-extrabold uppercase leading-snug text-gold-400">
                {toast.groupLabel || t("chat")}
              </p>
              <p className="mt-1 line-clamp-2 text-sm leading-snug">
                <span className="font-bold">{toast.senderName}: </span>
                {toast.text}
              </p>
            </motion.button>
          )}
          </AnimatePresence>
          <motion.button
            type="button"
            onClick={() => {
              setToast(null);
              setOpen(true);
            }}
            aria-label={t("chat")}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.93 }}
            className="relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-crimson-500 to-crimson-600 text-white shadow-xl shadow-crimson-600/35 ring-1 ring-inset ring-white/25"
          >
            <RplIcon name="chat" size={22} />
            {unread > 0 && (
              <motion.span
                key={unread}
                initial={{ scale: 0.5 }}
                animate={{ scale: 1 }}
                transition={springIndicator}
                className="absolute -left-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold-400 px-1 text-[11px] font-black tabular-nums text-navy-950 ring-2 ring-background"
              >
                {unread > 99 ? "99+" : unread}
              </motion.span>
            )}
          </motion.button>
        </div>
      )}

      {/* Chat panel */}
      <AnimatePresence>
      {open && (
        <motion.div
          key="floating-chat-panel"
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 14, scale: 0.98 }}
          transition={springSheet}
          role="dialog"
          aria-modal="true"
          aria-label={t("chat")}
          className="fixed inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] top-14 z-50 flex origin-bottom-right flex-col overflow-hidden rounded-[24px] border border-border bg-card shadow-[var(--shadow-pop)] sm:inset-x-4 md:inset-x-auto md:bottom-6 md:right-6 md:top-auto md:h-[min(35rem,calc(100dvh-3rem))] md:w-95"
        >
          <div className="rpl-accent-rule shrink-0" aria-hidden />
          <div className="flex items-center justify-between gap-3 bg-navy-950 py-1.5 pl-4 pr-1.5 text-white">
            <p className="flex min-w-0 items-center gap-2.5 text-sm font-extrabold leading-snug text-gold-400">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gold-400 text-navy-950">
                <RplIcon name="chat" size={16} />
              </span>
              <span className="truncate">{t("chat")}</span>
            </p>
            <div className="flex shrink-0 items-center gap-1">
              <Link
                href={chatPageHref}
                onClick={() => setOpen(false)}
                className="inline-flex min-h-11 items-center rounded-full px-3 text-xs font-extrabold text-gold-400 transition hover:bg-navy-800 hover:text-gold-400"
              >
                {t("chatBackToList")}
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t("close")}
                className="rpl-icon-btn shrink-0 text-white/80 transition hover:bg-navy-800 hover:text-white"
              >
                <RplIcon name="close" size={18} />
              </button>
            </div>
          </div>
          <div className="min-h-0 flex-1">
            <ChatClient variant="panel" moderate={moderate} />
          </div>
        </motion.div>
      )}
      </AnimatePresence>
    </>
  );
}

"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Clock,
  MessageCircle,
  Send,
  Shield,
  Trash2,
  Users,
  WifiOff,
} from "lucide-react";
import { useSession } from "@/lib/auth-client";
import { useLanguage } from "@/components/language/LanguageProvider";
import {
  deleteChatMessage,
  fetchChatMessages,
  listChats,
  markChatRead,
  sendChatMessage,
  type ChatGroup,
  type ChatMessage,
} from "@/lib/chat-api";
import {
  cacheGroups,
  cacheMessages,
  enqueueOutbox,
  listOutbox,
  readCachedGroups,
  readCachedMessages,
  removeCachedMessage,
  removeOutbox,
  type OutboxEntry,
} from "@/lib/chat-store";
import { joinChatRoom } from "@/lib/chat-socket";

/**
 * Group chat UI (Modification Round 4) — shared by the player,
 * captain and admin chat pages; the groups themselves come from
 * the server (derived membership), so the same component shows a
 * player their one team chat, a captain their team + captains
 * chats, and an admin every chat.
 *
 * Offline (Coder's requirement): the group list and each group's
 * history are cached in IndexedDB and shown instantly (and with no
 * network at all); sending always goes through the outbox — the
 * message appears at once as "pending" and is flushed when the
 * network allows, with the server deduping retries by clientId.
 * Live messages arrive over the chat Socket.io room; a slow poll
 * runs underneath in case the socket join was refused.
 */

function newClientId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function mergeMessages(
  prev: ChatMessage[],
  incoming: ChatMessage[],
): ChatMessage[] {
  if (incoming.length === 0) return prev;
  const byId = new Map(prev.map((m) => [m.id, m]));
  const pendingByClientId = new Map(
    prev.filter((m) => m.pending && m.clientId).map((m) => [m.clientId!, m]),
  );
  for (const message of incoming) {
    if (message.clientId && pendingByClientId.has(message.clientId)) {
      byId.delete(pendingByClientId.get(message.clientId)!.id);
    }
    byId.set(message.id, message);
  }
  return [...byId.values()].sort((a, b) =>
    String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? "")),
  );
}

/**
 * Reconcile a freshly fetched LATEST page against the thread: a
 * non-pending message inside the fetched window that the server no
 * longer returns was deleted there (its live "chat-message-deleted"
 * event may have been missed — panel closed, socket refused, phone
 * asleep). mergeMessages alone can never remove it, and the local
 * cache would resurrect it on every open, so prune it here and report
 * the removed ids so the caller can drop them from the cache too.
 * Messages older than the fetched window (loaded via "load older")
 * and pending outbox messages are never touched.
 */
function reconcileLatest(
  prev: ChatMessage[],
  fetched: ChatMessage[],
  hasMore: boolean,
): { next: ChatMessage[]; removedIds: string[] } {
  const merged = mergeMessages(prev, fetched);
  if (fetched.length === 0) {
    if (hasMore) return { next: merged, removedIds: [] };
    const removedIds = merged.filter((m) => !m.pending).map((m) => m.id);
    return { next: merged.filter((m) => m.pending), removedIds };
  }
  const fetchedIds = new Set(fetched.map((m) => m.id));
  const windowStart = fetched.reduce(
    (min, m) => {
      const at = String(m.createdAt ?? "");
      return at < min ? at : min;
    },
    String(fetched[0].createdAt ?? ""),
  );
  const removedIds: string[] = [];
  const next = merged.filter((m) => {
    if (m.pending || fetchedIds.has(m.id)) return true;
    if (String(m.createdAt ?? "") < windowStart) return true;
    removedIds.push(m.id);
    return false;
  });
  return { next, removedIds };
}

function formatTime(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function formatListTime(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const today = new Date();
  const sameDay =
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate();
  return sameDay
    ? formatTime(iso)
    : date.toLocaleDateString([], { day: "numeric", month: "short" });
}

function initials(name: string | null): string {
  if (!name) return "?";
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();
}

export default function ChatClient({
  moderate = false,
  variant = "page",
}: {
  /** Admin pages: may delete anyone's message (server re-checks). */
  moderate?: boolean;
  /**
   * "page" — the full dashboard page (list + thread side by side on
   * desktop). "panel" — the floating Messenger-style popup: narrow,
   * always one column (list OR thread), fills its container.
   */
  variant?: "page" | "panel";
}) {
  const panel = variant === "panel";
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const myId = session?.user?.id ?? null;
  const myName = session?.user?.name ?? null;
  const myImage = session?.user?.image ?? null;

  const [cachedGroups, setCachedGroups] = useState<ChatGroup[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [thread, setThread] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [threadError, setThreadError] = useState(false);
  const [draft, setDraft] = useState("");
  const [online, setOnline] = useState(true);
  // Message action sheet (long-press on a deletable message).
  const [menuMessage, setMenuMessage] = useState<ChatMessage | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const pressTimerRef = useRef<number | null>(null);
  const pressPosRef = useRef<{ x: number; y: number } | null>(null);
  const stickRef = useRef(true);
  const flushingRef = useRef(false);
  const selectedRef = useRef<string | null>(null);

  useEffect(() => {
    selectedRef.current = selectedKey;
  }, [selectedKey]);

  // --- group list: cache first, then the server (polled) ---------------------

  const groupsQuery = useQuery({
    queryKey: ["chats"],
    queryFn: listChats,
    refetchInterval: 30_000,
    retry: false,
  });

  // The cached list renders instantly (and offline); fresh server
  // data replaces it as soon as the query lands.
  const groups = groupsQuery.data?.groups ?? cachedGroups;
  const groupsLoaded =
    groupsQuery.data !== undefined ||
    cachedGroups.length > 0 ||
    groupsQuery.isError;

  const selectedGroup = groups.find((g) => g.key === selectedKey) ?? null;

  useEffect(() => {
    void readCachedGroups().then((cached) => {
      if (cached.length > 0) setCachedGroups(cached);
    });
  }, []);

  useEffect(() => {
    if (groupsQuery.data) void cacheGroups(groupsQuery.data.groups);
  }, [groupsQuery.data]);

  // --- online/offline state ----------------------------------------------------

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  // --- outbox flush ---------------------------------------------------------------

  const flushOutbox = useCallback(async () => {
    if (flushingRef.current) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    flushingRef.current = true;
    try {
      const entries = await listOutbox();
      for (const entry of entries) {
        try {
          const { message } = await sendChatMessage(
            entry.groupKey,
            entry.text,
            entry.clientId,
          );
          await removeOutbox(entry.clientId);
          await cacheMessages([message]);
          if (selectedRef.current === entry.groupKey) {
            setThread((prev) => mergeMessages(prev, [message]));
          }
        } catch {
          // Still unreachable — keep the entry queued for the next try.
          break;
        }
      }
    } finally {
      flushingRef.current = false;
    }
  }, []);

  useEffect(() => {
    void flushOutbox();
    const onOnline = () => void flushOutbox();
    window.addEventListener("online", onOnline);
    const interval = setInterval(() => void flushOutbox(), 25_000);
    return () => {
      window.removeEventListener("online", onOnline);
      clearInterval(interval);
    };
  }, [flushOutbox]);

  // Pending (queued) messages for the open group, as thread entries.
  const showPendingFromOutbox = useCallback(async (groupKey: string) => {
    const entries = await listOutbox();
    const mine = entries.filter((e) => e.groupKey === groupKey);
    if (mine.length === 0) return;
    const pending: ChatMessage[] = mine.map((entry) => ({
      id: `pending:${entry.clientId}`,
      groupKey: entry.groupKey,
      senderId: entry.senderId,
      senderName: entry.senderName,
      senderImage: entry.senderImage,
      senderBadge: null,
      text: entry.text,
      clientId: entry.clientId,
      createdAt: entry.queuedAt,
      pending: true,
    }));
    setThread((prev) => mergeMessages(prev, pending));
  }, []);

  // --- opening a group ---------------------------------------------------------------

  const refreshUnread = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["chat-unread-total"] });
    void queryClient.invalidateQueries({ queryKey: ["chats"] });
  }, [queryClient]);

  const openGroup = useCallback(
    async (groupKey: string) => {
      setSelectedKey(groupKey);
      setMenuMessage(null);
      setThread([]);
      setHasMore(false);
      setThreadError(false);
      stickRef.current = true;
      const cached = await readCachedMessages(groupKey);
      if (selectedRef.current !== groupKey) return;
      if (cached.length > 0) setThread(cached);
      await showPendingFromOutbox(groupKey);
      try {
        const result = await fetchChatMessages(groupKey);
        if (selectedRef.current !== groupKey) return;
        setThread((prev) => {
          const { next, removedIds } = reconcileLatest(
            prev,
            result.messages,
            result.hasMore,
          );
          for (const id of removedIds) void removeCachedMessage(id);
          return next;
        });
        setHasMore(result.hasMore);
        await cacheMessages(result.messages);
      } catch {
        if (cached.length === 0) setThreadError(true);
      }
      void markChatRead(groupKey)
        .then(refreshUnread)
        .catch(() => {});
      void flushOutbox();
    },
    [flushOutbox, refreshUnread, showPendingFromOutbox],
  );

  // Live room + slow poll for the open group.
  useEffect(() => {
    if (!selectedKey) return;
    const cleanup = joinChatRoom(selectedKey, {
      onMessage: (message) => {
        setThread((prev) => mergeMessages(prev, [message]));
        void cacheMessages([message]);
        if (message.senderId !== myId) {
          void markChatRead(selectedKey).catch(() => {});
        }
        refreshUnread();
      },
      onDeleted: (messageId) => {
        setThread((prev) => prev.filter((m) => m.id !== messageId));
        void removeCachedMessage(messageId);
      },
    });
    const poll = setInterval(() => {
      void fetchChatMessages(selectedKey)
        .then((result) => {
          if (selectedRef.current !== selectedKey) return;
          setThread((prev) => {
            const { next, removedIds } = reconcileLatest(
              prev,
              result.messages,
              result.hasMore,
            );
            for (const id of removedIds) void removeCachedMessage(id);
            return next;
          });
          void cacheMessages(result.messages);
        })
        .catch(() => {});
    }, 25_000);
    return () => {
      cleanup();
      clearInterval(poll);
    };
  }, [selectedKey, myId, refreshUnread]);

  // Keep the view pinned to the newest message while the user is
  // already at (or near) the bottom.
  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [thread]);

  // --- sending --------------------------------------------------------------------------

  async function handleSend(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !selectedKey || !myId) return;
    const entry: OutboxEntry = {
      clientId: newClientId(),
      groupKey: selectedKey,
      text,
      senderId: myId,
      senderName: myName,
      senderImage: myImage,
      queuedAt: new Date().toISOString(),
    };
    setDraft("");
    stickRef.current = true;
    setThread((prev) =>
      mergeMessages(prev, [
        {
          id: `pending:${entry.clientId}`,
          groupKey: entry.groupKey,
          senderId: entry.senderId,
          senderName: entry.senderName,
          senderImage: entry.senderImage,
          senderBadge: null,
          text: entry.text,
          clientId: entry.clientId,
          createdAt: entry.queuedAt,
          pending: true,
        },
      ]),
    );
    await enqueueOutbox(entry);
    void flushOutbox();
  }

  async function handleLoadOlder() {
    if (!selectedKey || loadingOlder || thread.length === 0) return;
    const oldest = thread.find((m) => !m.pending) ?? thread[0];
    if (!oldest?.createdAt) return;
    setLoadingOlder(true);
    try {
      const result = await fetchChatMessages(selectedKey, {
        before: oldest.createdAt,
      });
      setThread((prev) => mergeMessages(prev, result.messages));
      setHasMore(result.hasMore);
      stickRef.current = false;
      await cacheMessages(result.messages);
    } catch {
      // Keep the current thread; the button can be tapped again.
    } finally {
      setLoadingOlder(false);
    }
  }

  async function handleDelete(message: ChatMessage) {
    if (!selectedKey || message.pending) return;
    try {
      await deleteChatMessage(selectedKey, message.id);
      setThread((prev) => prev.filter((m) => m.id !== message.id));
      void removeCachedMessage(message.id);
    } catch {
      // Server refused (not own / not admin) — leave the message.
    }
  }

  // --- long-press → delete option (touch-first) --------------------------------
  // Holding a deletable message for ~500ms (without moving — a move
  // means the user is scrolling) opens the action sheet below. The
  // browser's own long-press menu / text callout is suppressed on
  // these bubbles so the hold is not hijacked.

  function cancelPress() {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    pressPosRef.current = null;
  }

  function startPress(event: React.PointerEvent, message: ChatMessage) {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
    pressPosRef.current = { x: event.clientX, y: event.clientY };
    pressTimerRef.current = window.setTimeout(() => {
      pressTimerRef.current = null;
      pressPosRef.current = null;
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate?.(15);
      }
      setMenuMessage(message);
    }, 500);
  }

  function movePress(event: React.PointerEvent) {
    const start = pressPosRef.current;
    if (!start) return;
    if (
      Math.abs(event.clientX - start.x) > 8 ||
      Math.abs(event.clientY - start.y) > 8
    ) {
      cancelPress();
    }
  }

  // --- render ------------------------------------------------------------------------------

  const groupTitle = (group: ChatGroup) =>
    group.type === "captains" ? t("captainsChat") : (group.title ?? "");

  // Coder's ask: the list is sectioned like Messenger/WhatsApp —
  // the captains group on top, then the team ("players") groups.
  const groupSections = [
    {
      key: "captains",
      label: t("chatSectionCaptainGroup"),
      items: groups.filter((g) => g.type === "captains"),
    },
    {
      key: "teams",
      label: t("chatSectionPlayersGroup"),
      items: groups.filter((g) => g.type === "team"),
    },
  ].filter((section) => section.items.length > 0);

  return (
    <div
      className={
        panel
          ? "flex h-full flex-col overflow-hidden bg-card"
          : "overflow-hidden rounded-3xl border border-border bg-card shadow"
      }
    >
      <div
        className={
          panel ? "flex min-h-0 flex-1" : "grid md:grid-cols-[300px_1fr]"
        }
      >
        {/* Group list */}
        <aside
          className={
            panel
              ? `h-full w-full flex-col ${selectedKey ? "hidden" : "flex"}`
              : `h-[72dvh] flex-col border-border md:flex md:border-r ${
                  selectedKey ? "hidden md:flex" : "flex"
                }`
          }
        >
          {!panel && (
            <div className="border-b border-border px-4 py-3">
              <h1 className="text-base font-bold text-foreground">
                {t("chat")}
              </h1>
            </div>
          )}
          <div className="flex-1 overflow-y-auto">
            {!groupsLoaded && (
              <p className="px-4 py-6 text-sm text-muted-foreground">
                {t("loading")}
              </p>
            )}
            {groupsLoaded && groups.length === 0 && (
              <div className="px-4 py-8 text-center">
                <MessageCircle className="mx-auto h-8 w-8 text-muted-foreground" />
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {t("chatNoGroups")}
                </p>
              </div>
            )}
            {groupSections.map((section) => (
              <div key={section.key}>
                <p className="px-4 pb-1 pt-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  {section.label}
                </p>
                {section.items.map((group) => {
                  const active = group.key === selectedKey;
                  return (
                    <button
                      key={group.key}
                      type="button"
                      onClick={() => void openGroup(group.key)}
                      className={`flex w-full items-center gap-3 px-4 py-3 text-left transition ${
                        active ? "bg-crimson-600/10" : "hover:bg-background/60"
                      }`}
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-navy-900 text-gold-400">
                        {group.type === "captains" ? (
                          <Users className="h-5 w-5" aria-hidden />
                        ) : (
                          <Shield className="h-5 w-5" aria-hidden />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-foreground">
                            {groupTitle(group)}
                          </span>
                          {group.lastMessage && (
                            <span className="shrink-0 text-[11px] text-muted-foreground">
                              {formatListTime(group.lastMessage.createdAt)}
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 flex items-center justify-between gap-2">
                          <span className="truncate text-xs text-muted-foreground">
                            {group.lastMessage
                              ? `${group.lastMessage.senderName ?? ""}: ${group.lastMessage.text ?? ""}`
                              : t("chatNoMessages")}
                          </span>
                          {group.unreadCount > 0 && (
                            <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-crimson-600 px-1.5 text-[11px] font-bold text-white">
                              {group.unreadCount > 99
                                ? "99+"
                                : group.unreadCount}
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </aside>

        {/* Thread */}
        <section
          className={
            panel
              ? `h-full w-full flex-col ${selectedKey ? "flex" : "hidden"}`
              : `h-[72dvh] flex-col ${selectedKey ? "flex" : "hidden md:flex"}`
          }
        >
          {!selectedGroup && (
            <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
              <MessageCircle className="h-10 w-10 text-muted-foreground" />
              <p className="mt-3 text-sm text-muted-foreground">
                {t("chatSelectPrompt")}
              </p>
            </div>
          )}

          {selectedGroup && (
            <>
              <div className="flex items-center gap-3 border-b border-border px-4 py-3">
                <button
                  type="button"
                  onClick={() => setSelectedKey(null)}
                  className={`rounded-full p-1.5 text-muted-foreground transition hover:bg-background hover:text-foreground ${panel ? "" : "md:hidden"}`}
                  aria-label={t("chatBackToList")}
                >
                  <ArrowLeft className="h-5 w-5" aria-hidden />
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-foreground">
                    {groupTitle(selectedGroup)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {selectedGroup.memberCount} {t("chatMembersLabel")}
                  </p>
                </div>
              </div>

              {!online && (
                <p className="flex items-center gap-2 bg-status-amber/15 px-4 py-2 text-xs text-muted-foreground">
                  <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  {t("chatOfflineQueued")}
                </p>
              )}

              <div
                ref={scrollRef}
                onScroll={(e) => {
                  const el = e.currentTarget;
                  stickRef.current =
                    el.scrollHeight - el.scrollTop - el.clientHeight < 120;
                }}
                className="flex-1 overflow-y-auto px-4 py-4"
              >
                {hasMore && (
                  <div className="mb-4 text-center">
                    <button
                      type="button"
                      onClick={() => void handleLoadOlder()}
                      disabled={loadingOlder}
                      className="rounded-full border border-border px-4 py-1.5 text-xs font-medium text-muted-foreground transition hover:text-foreground disabled:opacity-60"
                    >
                      {loadingOlder ? t("loading") : t("chatLoadOlder")}
                    </button>
                  </div>
                )}
                {threadError && thread.length === 0 && (
                  <p className="rounded-xl bg-status-red/10 px-4 py-3 text-center text-sm text-status-red">
                    {t("chatLoadFailed")}
                  </p>
                )}
                {!threadError && thread.length === 0 && (
                  <p className="py-10 text-center text-sm text-muted-foreground">
                    {t("chatNoMessages")}
                  </p>
                )}
                <div className="space-y-3">
                  {thread.map((message) => {
                    const mine = message.senderId === myId;
                    const canDelete = !message.pending && (mine || moderate);
                    return (
                      <div
                        key={message.id}
                        className={`flex ${mine ? "justify-end" : "justify-start"}`}
                      >
                        {!mine && (
                          <span className="mr-2 flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-navy-900 text-[11px] font-bold text-gold-400">
                            {message.senderImage ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={message.senderImage}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              initials(message.senderName)
                            )}
                          </span>
                        )}
                        <div
                          className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 sm:max-w-[70%] ${
                            mine
                              ? "rounded-br-md bg-crimson-600 text-white"
                              : "rounded-bl-md bg-background text-foreground"
                          } ${message.pending ? "opacity-70" : ""} ${
                            canDelete
                              ? "select-none [-webkit-touch-callout:none]"
                              : ""
                          }`}
                          {...(canDelete
                            ? {
                                onPointerDown: (e: React.PointerEvent) =>
                                  startPress(e, message),
                                onPointerMove: movePress,
                                onPointerUp: cancelPress,
                                onPointerLeave: cancelPress,
                                onPointerCancel: cancelPress,
                                onContextMenu: (e: React.MouseEvent) =>
                                  e.preventDefault(),
                              }
                            : {})}
                        >
                          {!mine && (
                            <p className="mb-0.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                              {message.senderName}
                              {message.senderBadge === "captain" && (
                                <span className="rounded-full bg-gold-400 px-1.5 py-px text-[10px] font-bold text-navy-950">
                                  {t("chatCaptainBadge")}
                                </span>
                              )}
                              {message.senderBadge === "admin" && (
                                <span className="rounded-full bg-crimson-600 px-1.5 py-px text-[10px] font-bold text-white">
                                  {t("chatAdminBadge")}
                                </span>
                              )}
                            </p>
                          )}
                          <p className="whitespace-pre-wrap wrap-break-word text-sm leading-relaxed">
                            {message.text}
                          </p>
                          <p
                            className={`mt-1 flex items-center gap-1 text-[10px] ${
                              mine ? "text-white/70" : "text-muted-foreground"
                            } ${mine ? "justify-end" : ""}`}
                          >
                            {message.pending ? (
                              <>
                                <Clock className="h-3 w-3" aria-hidden />
                                {t("chatSending")}
                              </>
                            ) : (
                              formatTime(message.createdAt)
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => void handleDelete(message)}
                                aria-label={t("chatDeleteMessage")}
                                className={`ml-1 rounded p-0.5 transition ${
                                  mine
                                    ? "text-white/70 hover:text-white"
                                    : "text-muted-foreground hover:text-status-red"
                                }`}
                              >
                                <Trash2 className="h-3 w-3" aria-hidden />
                              </button>
                            )}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <form
                onSubmit={handleSend}
                className="flex items-center gap-2 border-t border-border px-3 py-3"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={t("chatTypeMessage")}
                  maxLength={1000}
                  className="flex-1 rounded-full border border-border bg-background px-4 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-crimson-500"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || !myId}
                  aria-label={t("chatSend")}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-crimson-600 text-white shadow-md shadow-crimson-600/20 transition hover:bg-crimson-500 disabled:pointer-events-none disabled:opacity-50"
                >
                  <Send className="h-4.5 w-4.5" aria-hidden />
                </button>
              </form>
            </>
          )}
        </section>
      </div>

      {/* Long-press action sheet: delete for everyone (both sides). */}
      {menuMessage && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/60 p-4 sm:items-center"
          onClick={() => setMenuMessage(null)}
        >
          <div
            className="w-full max-w-xs overflow-hidden rounded-2xl border border-border bg-card shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="flex w-full items-center gap-2 px-4 py-3.5 text-sm font-semibold text-status-red transition hover:bg-background"
              onClick={() => {
                const target = menuMessage;
                setMenuMessage(null);
                void handleDelete(target);
              }}
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              {t("chatDeleteMessage")}
            </button>
            <button
              type="button"
              className="flex w-full items-center gap-2 border-t border-border px-4 py-3.5 text-sm text-foreground transition hover:bg-background"
              onClick={() => setMenuMessage(null)}
            >
              {t("cancel")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import RplIcon from "@/components/icons/RplIcon";
import { EASE_OUT, overlayFade, popIn, sheetUp } from "@/components/motion/motion";
import { useSession } from "@/lib/auth-client";
import { useLanguage } from "@/components/language/LanguageProvider";
import {
  deleteChatMessage,
  fetchChatMessages,
  listChats,
  markChatRead,
  sendChatMessage,
  type ChatGroup,
  type ChatGroupMember,
  type ChatMention,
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
 *
 * Pack 15: deleting happens ONLY from the hold/right-click action
 * sheet (no inline trash icon); a horizontal swipe on a bubble (or
 * the sheet's Reply option) starts a reply, shown as a preview bar
 * over the composer and rendered as a quote from the server's
 * snapshot; typing @ opens a member popup and picked mentions are
 * sent as ids, validated + snapshotted server-side, and rendered
 * highlighted.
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

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Pack 15 — render a message body with its validated @-mentions
 * highlighted (gold, semibold). Matching uses the { id, name }
 * snapshots the server stored on the message, longest names first
 * so "Md Naimur" wins over "Naimur"; anything that is not an exact
 * "@Name" occurrence stays plain text.
 */
function renderMessageText(message: ChatMessage, mine: boolean): ReactNode {
  const names = [
    ...new Set(
      (message.mentions ?? [])
        .map((m) => m.name)
        .filter((n): n is string => !!n),
    ),
  ].sort((a, b) => b.length - a.length);
  if (names.length === 0) return message.text;
  const pattern = new RegExp(
    `(@(?:${names.map(escapeRegExp).join("|")}))`,
    "g",
  );
  return message.text.split(pattern).map((part, index) => {
    if (part.startsWith("@") && names.includes(part.slice(1))) {
      return (
        <span
          key={index}
          className={`font-semibold ${mine ? "text-gold-400" : "text-gold-500"}`}
        >
          {part}
        </span>
      );
    }
    return <span key={index}>{part}</span>;
  });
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
  const [threadLoading, setThreadLoading] = useState(false);
  const [threadError, setThreadError] = useState(false);
  const [draft, setDraft] = useState("");
  const [online, setOnline] = useState(true);
  // Message action sheet (long-press / right-click on a message).
  const [menuMessage, setMenuMessage] = useState<ChatMessage | null>(null);

  // Escape closes the message action sheet (keyboard parity with the
  // overlay click / Cancel button).
  useEffect(() => {
    if (!menuMessage) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuMessage(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuMessage]);
  // Pack 15 — the message the draft is a reply to, the mentions
  // picked for the draft, and the open @-token in the composer
  // (its start index in the draft + the query typed after the @).
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [draftMentions, setDraftMentions] = useState<ChatMention[]>([]);
  const [mentionState, setMentionState] = useState<{
    start: number;
    query: string;
  } | null>(null);
  // Pack 15 — the bubble currently being swipe-dragged (reply
  // gesture) and its horizontal offset in px.
  const [drag, setDrag] = useState<{ id: string; dx: number } | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const pressTimerRef = useRef<number | null>(null);
  // One pointer gesture per bubble: "press" (may become a long-press
  // or a drag), "drag" (horizontal reply swipe), "dead" (vertical
  // scroll / other movement — ignore until the pointer lifts).
  const gestureRef = useRef<{
    messageId: string;
    startX: number;
    startY: number;
    mode: "press" | "drag" | "dead";
    fired: boolean;
  } | null>(null);
  const stickRef = useRef(true);
  const flushingRef = useRef(false);
  const selectedRef = useRef<string | null>(null);

  useEffect(() => {
    selectedRef.current = selectedKey;
  }, [selectedKey]);

  // --- group list: cache first, then the server (polled) ---------------------

  const groupsQuery = useQuery({
    queryKey: ["chats", myId],
    queryFn: listChats,
    enabled: !!myId,
    refetchInterval: 30_000,
    retry: false,
    staleTime: 30_000,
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
    let cancelled = false;
    void readCachedGroups(myId).then((cached) => {
      if (!cancelled) setCachedGroups(cached);
    });
    return () => {
      cancelled = true;
    };
  }, [myId]);

  useEffect(() => {
    if (groupsQuery.data && myId) {
      void cacheGroups(groupsQuery.data.groups, myId);
    }
  }, [groupsQuery.data, myId]);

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
            {
              replyToId: entry.replyToId ?? null,
              mentions: (entry.mentions ?? []).map((m) => m.id),
            },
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
      replyToId: entry.replyToId ?? null,
      replyToName: entry.replyToName ?? null,
      replyToText: entry.replyToText ?? null,
      mentions: entry.mentions ?? [],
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
      // A reply target / mention draft belongs to one group only.
      setReplyTo(null);
      setDraftMentions([]);
      setMentionState(null);
      setThread([]);
      setHasMore(false);
      setThreadError(false);
      setThreadLoading(true);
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
      } finally {
        if (selectedRef.current === groupKey) setThreadLoading(false);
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
    // Pack 15: only mentions whose "@Name" survived into the final
    // text are sent (a picked name the user later deleted is dropped).
    const finalMentions = draftMentions.filter(
      (m) => m.name && text.includes(`@${m.name}`),
    );
    const entry: OutboxEntry = {
      clientId: newClientId(),
      groupKey: selectedKey,
      text,
      senderId: myId,
      senderName: myName,
      senderImage: myImage,
      queuedAt: new Date().toISOString(),
      replyToId: replyTo?.id ?? null,
      replyToName: replyTo?.senderName ?? null,
      replyToText: replyTo ? replyTo.text.slice(0, 120) : null,
      mentions: finalMentions,
    };
    setDraft("");
    setReplyTo(null);
    setDraftMentions([]);
    setMentionState(null);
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
          replyToId: entry.replyToId ?? null,
          replyToName: entry.replyToName ?? null,
          replyToText: entry.replyToText ?? null,
          mentions: entry.mentions ?? [],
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

  // --- message gestures: long-press sheet + swipe-to-reply --------------
  // One pointer gesture per bubble, three outcomes:
  //   * hold ~500ms without moving → the action sheet (Reply/Delete);
  //   * a mostly-HORIZONTAL drag past ~10px cancels the long-press and
  //     becomes a reply swipe — the bubble follows the finger, and
  //     crossing ~56px arms the reply (Messenger-style);
  //   * anything mostly vertical is the message list scrolling: the
  //     gesture dies and the scroll is left alone. The bubble carries
  //     `touch-action: pan-y`, so the browser itself reserves vertical
  //     pans for scrolling and only horizontal movement streams in as
  //     pointer events. The browser's own long-press menu / text
  //     callout is suppressed on these bubbles so neither gesture is
  //     hijacked.

  function buzz(ms: number) {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate?.(ms);
    }
  }

  function cancelPressTimer() {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  }

  function beginReply(message: ChatMessage) {
    setReplyTo(message);
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function startGesture(event: React.PointerEvent, message: ChatMessage) {
    if (message.pending) return;
    cancelPressTimer();
    gestureRef.current = {
      messageId: message.id,
      startX: event.clientX,
      startY: event.clientY,
      mode: "press",
      fired: false,
    };
    pressTimerRef.current = window.setTimeout(() => {
      pressTimerRef.current = null;
      const gesture = gestureRef.current;
      if (
        gesture &&
        gesture.messageId === message.id &&
        gesture.mode === "press"
      ) {
        buzz(15);
        setMenuMessage(message);
      }
    }, 500);
  }

  function moveGesture(event: React.PointerEvent, message: ChatMessage) {
    const gesture = gestureRef.current;
    if (!gesture || gesture.messageId !== message.id) return;
    const dx = event.clientX - gesture.startX;
    const dy = event.clientY - gesture.startY;
    if (gesture.mode === "press") {
      if (Math.abs(dx) <= 10 && Math.abs(dy) <= 10) return;
      cancelPressTimer();
      gesture.mode = dx > 10 && Math.abs(dx) > Math.abs(dy) ? "drag" : "dead";
      if (gesture.mode === "dead") return;
    }
    if (gesture.mode === "drag") {
      setDrag({ id: message.id, dx: Math.max(0, Math.min(dx, 88)) });
      if (dx >= 56 && !gesture.fired) {
        gesture.fired = true;
        buzz(10);
        beginReply(message);
      }
    }
  }

  function endGesture() {
    cancelPressTimer();
    gestureRef.current = null;
    setDrag(null);
  }

  // --- @-mention composer state -------------------------------------------
  // The popup tracks the @-token ending at the caret: an "@" at the
  // start of the draft or right after a space, plus whatever was
  // typed after it (names may contain spaces, so the query can too;
  // it just filters the member list by substring).

  function updateMention(value: string, caret: number | null) {
    if (caret == null) {
      setMentionState(null);
      return;
    }
    const upto = value.slice(0, caret);
    const at = upto.lastIndexOf("@");
    if (at < 0) {
      setMentionState(null);
      return;
    }
    if (at > 0 && !/\s/.test(upto[at - 1])) {
      setMentionState(null);
      return;
    }
    const query = upto.slice(at + 1);
    if (query.length > 30 || query.startsWith(" ") || query.includes("@")) {
      setMentionState(null);
      return;
    }
    setMentionState({ start: at, query });
  }

  function selectMention(member: ChatGroupMember) {
    if (!mentionState || !member.name) return;
    const caret = inputRef.current?.selectionStart ?? draft.length;
    const insert = `@${member.name} `;
    const next =
      draft.slice(0, mentionState.start) + insert + draft.slice(caret);
    setDraft(next);
    setDraftMentions((prev) =>
      prev.some((m) => m.id === member.id)
        ? prev
        : [...prev, { id: member.id, name: member.name }],
    );
    setMentionState(null);
    const pos = mentionState.start + insert.length;
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(pos, pos);
      }
    });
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

  // Pack 15 — @-mention popup candidates: the open group's members
  // (from the server summary), minus me — you cannot mention
  // yourself — with a name, filtered by the current @-query.
  const mentionMatches =
    mentionState && selectedGroup
      ? (selectedGroup.members ?? [])
          .filter(
            (m) =>
              m.id !== myId &&
              !!m.name &&
              m.name
                .toLowerCase()
                .includes(mentionState.query.trim().toLowerCase()),
          )
          .slice(0, 6)
      : [];

  return (
    <div
      className={
        panel
          ? "flex h-full flex-col overflow-hidden bg-card"
          : "rpl-card overflow-hidden"
      }
    >
      <div
        className={
          panel ? "flex min-h-0 flex-1" : "grid md:grid-cols-[320px_1fr]"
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
            <div className="flex items-center gap-3 border-b border-border px-4 py-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-crimson-600/10 text-crimson-600 dark:text-gold-400">
                <RplIcon name="chat" size={20} />
              </span>
              <h1 className="min-w-0 truncate text-base font-extrabold leading-snug text-foreground">
                {t("chat")}
              </h1>
            </div>
          )}
          <div className="flex-1 overflow-y-auto px-2 pb-3">
            {!groupsLoaded && (
              <div className="space-y-2 px-2 py-4" aria-label={t("loading")}>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="rpl-skeleton h-12 w-12 shrink-0 rounded-2xl" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="rpl-skeleton h-3.5 w-2/3" />
                      <div className="rpl-skeleton h-3 w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            )}
            {groupsLoaded && groups.length === 0 && (
              <div className="px-4 py-10 text-center">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <RplIcon name="chat" size={28} />
                </span>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {t("chatNoGroups")}
                </p>
              </div>
            )}
            {groupSections.map((section) => (
              <div key={section.key}>
                <p className="px-3 pb-1.5 pt-4 text-[11px] font-bold uppercase leading-snug text-muted-foreground">
                  {section.label}
                </p>
                {section.items.map((group, itemIndex) => {
                  const active = group.key === selectedKey;
                  return (
                    <motion.button
                      key={group.key}
                      type="button"
                      onClick={() => void openGroup(group.key)}
                      initial={itemIndex < 12 ? { opacity: 0, y: 8 } : false}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.22,
                        delay: Math.min(itemIndex, 8) * 0.03,
                        ease: EASE_OUT,
                      }}
                      aria-current={active ? "true" : undefined}
                      className={`flex min-h-16 w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition-colors ${
                        active
                          ? "bg-crimson-600/10 ring-1 ring-inset ring-crimson-600/25"
                          : "hover:bg-muted/70 active:bg-muted"
                      }`}
                    >
                      <span
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ring-1 ring-inset ${
                          group.type === "captains"
                            ? "bg-gold-400 text-navy-950 ring-gold-500/50"
                            : "bg-navy-900 text-gold-400 ring-navy-700"
                        }`}
                      >
                        <RplIcon
                          name={group.type === "captains" ? "users" : "shield"}
                          size={20}
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span
                            className={`truncate text-sm leading-snug text-foreground ${
                              group.unreadCount > 0 ? "font-extrabold" : "font-semibold"
                            }`}
                          >
                            {groupTitle(group)}
                          </span>
                          {group.lastMessage && (
                            <span
                              className={`shrink-0 text-[11px] tabular-nums ${
                                group.unreadCount > 0
                                  ? "font-bold text-crimson-600 dark:text-gold-400"
                                  : "text-muted-foreground"
                              }`}
                            >
                              {formatListTime(group.lastMessage.createdAt)}
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 flex items-center justify-between gap-2">
                          <span
                            className={`truncate text-xs leading-snug ${
                              group.unreadCount > 0
                                ? "font-semibold text-foreground/80"
                                : "text-muted-foreground"
                            }`}
                          >
                            {group.lastMessage
                              ? `${group.lastMessage.senderName ?? ""}: ${group.lastMessage.text ?? ""}`
                              : t("chatNoMessages")}
                          </span>
                          {group.unreadCount > 0 && (
                            <span className="rpl-count-badge shrink-0">
                              {group.unreadCount > 99
                                ? "99+"
                                : group.unreadCount}
                            </span>
                          )}
                        </span>
                      </span>
                    </motion.button>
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
            <div className="flex flex-1 flex-col items-center justify-center bg-background/40 px-6 text-center">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <RplIcon name="chat" size={32} />
              </span>
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
                {t("chatSelectPrompt")}
              </p>
            </div>
          )}

          {selectedGroup && (
            <>
              <div className="flex items-center gap-2 border-b border-border bg-card px-3 py-2.5 sm:px-4">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedKey(null);
                    setReplyTo(null);
                    setDraftMentions([]);
                    setMentionState(null);
                  }}
                  className={`rpl-icon-btn -ml-1 text-muted-foreground transition hover:bg-muted hover:text-foreground ${panel ? "" : "md:hidden"}`}
                  aria-label={t("chatBackToList")}
                >
                  <RplIcon name="arrowLeft" size={20} />
                </button>
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ring-1 ring-inset ${
                    selectedGroup.type === "captains"
                      ? "bg-gold-400 text-navy-950 ring-gold-500/50"
                      : "bg-navy-900 text-gold-400 ring-navy-700"
                  }`}
                >
                  <RplIcon
                    name={selectedGroup.type === "captains" ? "users" : "shield"}
                    size={18}
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-extrabold leading-snug text-foreground">
                    {groupTitle(selectedGroup)}
                  </p>
                  <p className="text-xs leading-snug text-muted-foreground">
                    <span className="tabular-nums">{selectedGroup.memberCount}</span>{" "}
                    {t("chatMembersLabel")}
                  </p>
                </div>
              </div>

              {!online && (
                <p className="flex items-center gap-2 border-b border-status-amber/25 bg-status-amber/15 px-4 py-2.5 text-xs font-medium leading-snug text-foreground">
                  <span className="inline-flex shrink-0 text-status-amber"><RplIcon name="wifiOff" size={16} /></span>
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
                className="flex-1 overflow-y-auto bg-background/40 px-3 py-4 sm:px-4"
              >
                {hasMore && (
                  <div className="mb-4 text-center">
                    <button
                      type="button"
                      onClick={() => void handleLoadOlder()}
                      disabled={loadingOlder}
                      className="rpl-btn rpl-btn-outline min-h-11 px-5 text-xs"
                    >
                      {loadingOlder ? t("loading") : t("chatLoadOlder")}
                    </button>
                  </div>
                )}
                {threadError && thread.length === 0 && (
                  <p className="rounded-2xl border border-status-red/30 bg-status-red/10 px-4 py-3 text-center text-sm font-medium leading-relaxed text-status-red">
                    {t("chatLoadFailed")}
                  </p>
                )}
                {!threadError && threadLoading && thread.length === 0 && (
                  <div className="space-y-3 py-2" aria-label={t("loading")}>
                    <div className="rpl-skeleton h-12 w-3/5 rounded-2xl rounded-bl-md" />
                    <div className="rpl-skeleton ml-auto h-12 w-1/2 rounded-2xl rounded-br-md" />
                    <div className="rpl-skeleton h-16 w-2/3 rounded-2xl rounded-bl-md" />
                  </div>
                )}
                {!threadError && !threadLoading && thread.length === 0 && (
                  <div className="py-12 text-center">
                    <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
                      <RplIcon name="chat" size={28} />
                    </span>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                      {t("chatNoMessages")}
                    </p>
                  </div>
                )}
                <div className="space-y-3">
                  {thread.map((message, messageIndex) => {
                    const mine = message.senderId === myId;
                    // Pack 15: every sent message is actionable (hold /
                    // right-click → sheet, swipe → reply); the sheet's
                    // Delete option still obeys the own/admin rule.
                    // There is NO inline delete icon anymore — the
                    // sheet is the only delete path.
                    const canAct = !message.pending;
                    const mentionedMe =
                      !mine &&
                      (message.mentions ?? []).some((m) => m.id === myId);
                    const dragging = drag?.id === message.id;
                    return (
                      <motion.div
                        key={message.id}
                        initial={
                          messageIndex >= thread.length - 12
                            ? { opacity: 0, y: 8 }
                            : false
                        }
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, ease: EASE_OUT }}
                        className={`relative flex ${mine ? "justify-end" : "justify-start"}`}
                      >
                        {dragging && (
                          <span
                            aria-hidden
                            className={`absolute top-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-gold-400 text-navy-950 shadow-md ${
                              mine ? "left-1" : "left-11"
                            }`}
                            style={{
                              opacity: Math.min(drag.dx / 56, 1),
                              transform: `translateY(-50%) scale(${0.7 + Math.min(drag.dx / 56, 1) * 0.3})`,
                            }}
                          >
                            <RplIcon name="reply" size={16} />
                          </span>
                        )}
                        {!mine && (
                          <span className="mr-2 mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-navy-900 text-[11px] font-bold text-gold-400 ring-1 ring-inset ring-navy-700">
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
                          className={`max-w-[85%] rounded-[20px] px-3.5 py-2.5 shadow-sm sm:max-w-[72%] ${
                            mine
                              ? "rounded-br-md bg-gradient-to-br from-crimson-500 to-crimson-600 text-white"
                              : "rounded-bl-md border border-border/70 bg-card-elevated text-foreground"
                          } ${message.pending ? "opacity-70" : ""} ${
                            canAct
                              ? "select-none [touch-action:pan-y] [-webkit-touch-callout:none]"
                              : ""
                          } ${dragging ? "" : "transition-transform duration-200"} ${
                            mentionedMe
                              ? "border-l-4 border-l-gold-400 ring-1 ring-gold-400/50"
                              : ""
                          }`}
                          style={
                            dragging
                              ? { transform: `translateX(${drag.dx}px)` }
                              : undefined
                          }
                          title={
                            mentionedMe ? t("chatMentionedYou") : undefined
                          }
                          {...(canAct
                            ? {
                                onPointerDown: (e: React.PointerEvent) =>
                                  startGesture(e, message),
                                onPointerMove: (e: React.PointerEvent) =>
                                  moveGesture(e, message),
                                onPointerUp: endGesture,
                                onPointerLeave: endGesture,
                                onPointerCancel: endGesture,
                                onContextMenu: (e: React.MouseEvent) => {
                                  e.preventDefault();
                                  setMenuMessage(message);
                                },
                              }
                            : {})}
                        >
                          {!mine && (
                            <p className="mb-1 flex flex-wrap items-center gap-1.5 text-xs font-bold leading-snug text-crimson-600 dark:text-gold-400">
                              {message.senderName}
                              {message.senderBadge === "captain" && (
                                <span className="rounded-full bg-gold-400 px-2 py-0.5 text-[10px] font-extrabold leading-tight text-navy-950">
                                  {t("chatCaptainBadge")}
                                </span>
                              )}
                              {message.senderBadge === "admin" && (
                                <span className="rounded-full bg-crimson-600 px-2 py-0.5 text-[10px] font-extrabold leading-tight text-white">
                                  {t("chatAdminBadge")}
                                </span>
                              )}
                            </p>
                          )}
                          {message.replyToId && (
                            <div
                              className={`mb-1.5 rounded-xl border-l-4 px-2.5 py-2 ${
                                mine
                                  ? "border-gold-400 bg-navy-950/25"
                                  : "border-crimson-500 bg-background/70"
                              }`}
                            >
                              <p className="text-[11px] font-bold leading-tight">
                                {message.replyToName}
                              </p>
                              <p className="mt-0.5 line-clamp-2 text-xs leading-snug opacity-80">
                                {message.replyToText}
                              </p>
                            </div>
                          )}
                          <p className="whitespace-pre-wrap wrap-break-word text-sm leading-relaxed">
                            {renderMessageText(message, mine)}
                          </p>
                          <p
                            className={`mt-1 flex items-center gap-1 text-[10px] tabular-nums ${
                              mine ? "text-white/70" : "text-muted-foreground"
                            } ${mine ? "justify-end" : ""}`}
                          >
                            {message.pending ? (
                              <>
                                <span className="inline-flex shrink-0"><RplIcon name="clock" size={12} /></span>
                                {t("chatSending")}
                              </>
                            ) : (
                              formatTime(message.createdAt)
                            )}
                          </p>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>

              <div className="relative border-t border-border bg-card">
                {/* Pack 15 — @-mention popup: floats above the composer
                    while an @-token is open. onMouseDown (not onClick)
                    so the pick lands before the input can lose its
                    caret; the ✕ closes it without picking. */}
                <AnimatePresence>
                {mentionState && mentionMatches.length > 0 && (
                  <motion.div
                    key="mention-popup"
                    variants={popIn}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    className="absolute inset-x-3 bottom-full z-30 mb-2 max-h-64 origin-bottom overflow-y-auto rounded-2xl border border-border bg-card-elevated p-1.5 shadow-[var(--shadow-pop)]"
                  >
                    <button
                      type="button"
                      aria-label={t("cancel")}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        setMentionState(null);
                      }}
                      className="rpl-icon-btn absolute right-1 top-1 z-10 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                    >
                      <RplIcon name="close" size={16} />
                    </button>
                    {mentionMatches.map((member) => (
                      <button
                        key={member.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          selectMention(member);
                        }}
                        className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 pr-12 text-left transition hover:bg-muted active:bg-muted"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-navy-900 text-[11px] font-bold text-gold-400 ring-1 ring-inset ring-navy-700">
                          {member.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={member.image}
                              alt=""
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            initials(member.name)
                          )}
                        </span>
                        <span className="min-w-0 truncate text-sm font-semibold leading-snug text-foreground">
                          <span className="font-extrabold text-crimson-600 dark:text-gold-400">@</span>
                          {member.name}
                        </span>
                      </button>
                    ))}
                  </motion.div>
                )}
                </AnimatePresence>

                {/* Pack 15 — reply preview bar: who is being replied
                    to + a one-line excerpt, ✕ cancels the reply. */}
                <AnimatePresence>
                {replyTo && (
                  <motion.div
                    key="reply-preview"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.18, ease: EASE_OUT }}
                    className="mx-3 mt-2 flex items-center gap-2.5 rounded-2xl border border-border border-l-4 border-l-gold-400 bg-muted px-3 py-1.5"
                  >
                    <span className="inline-flex shrink-0 text-crimson-600 dark:text-gold-400"><RplIcon name="reply" size={16} /></span>
                    <div className="min-w-0 flex-1 py-1">
                      <p className="truncate text-xs font-extrabold leading-snug text-crimson-600 dark:text-gold-400">
                        {replyTo.senderName}
                      </p>
                      <p className="truncate text-xs leading-snug text-muted-foreground">
                        {replyTo.text}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyTo(null)}
                      aria-label={t("cancel")}
                      className="rpl-icon-btn -mr-1 shrink-0 text-muted-foreground transition hover:bg-card hover:text-foreground"
                    >
                      <RplIcon name="close" size={16} />
                    </button>
                  </motion.div>
                )}
                </AnimatePresence>

                <form
                  onSubmit={handleSend}
                  className="flex items-center gap-2 bg-card px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    value={draft}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      updateMention(e.target.value, e.target.selectionStart);
                    }}
                    onSelect={(e) =>
                      updateMention(draft, e.currentTarget.selectionStart)
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setMentionState(null);
                    }}
                    placeholder={t("chatTypeMessage")}
                    maxLength={1000}
                    className="h-11 min-w-0 flex-1 rounded-full border border-border bg-background px-4 text-base leading-snug text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-crimson-500 focus:ring-[3px] focus:ring-crimson-500/25"
                  />
                  <motion.button
                    type="submit"
                    disabled={!draft.trim() || !myId}
                    aria-label={t("chatSend")}
                    whileTap={{ scale: 0.92 }}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-crimson-600 text-white shadow-md shadow-crimson-600/25 transition-colors hover:bg-crimson-500 disabled:pointer-events-none disabled:opacity-45"
                  >
                    <RplIcon name="send" size={20} />
                  </motion.button>
                </form>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Message action sheet (Pack 15): the ONLY delete path — opened
          by holding a message or right-clicking it. Reply is offered
          for every message; Delete only for your own messages (or any
          message with the admin `moderate` flag), same rule as the
          server enforces. */}
      <AnimatePresence>
      {menuMessage && (
        <motion.div
          key="chat-action-sheet"
          variants={overlayFade}
          initial="hidden"
          animate="visible"
          exit="exit"
          className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/65 sm:items-center sm:p-4"
          onClick={() => setMenuMessage(null)}
        >
          <motion.div
            variants={sheetUp}
            initial="hidden"
            animate="visible"
            exit="exit"
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-t-[24px] border border-border bg-card p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[var(--shadow-pop)] sm:rounded-[24px] sm:pb-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              aria-hidden
              className="mx-auto mb-1.5 mt-1 h-1.5 w-11 rounded-full bg-muted-foreground/35 sm:hidden"
            />
            <button
              type="button"
              className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-3.5 py-2 text-left text-sm font-semibold leading-snug text-foreground transition hover:bg-muted active:bg-muted"
              onClick={() => {
                const target = menuMessage;
                setMenuMessage(null);
                beginReply(target);
              }}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-crimson-600/10 text-crimson-600 dark:text-gold-400">
                <RplIcon name="reply" size={18} />
              </span>
              {t("chatReply")}
            </button>
            {(menuMessage.senderId === myId || moderate) && (
              <button
                type="button"
                className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-3.5 py-2 text-left text-sm font-semibold leading-snug text-status-red transition hover:bg-status-red/10 active:bg-status-red/10"
                onClick={() => {
                  const target = menuMessage;
                  setMenuMessage(null);
                  void handleDelete(target);
                }}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-status-red/10">
                  <RplIcon name="trash" size={18} />
                </span>
                {t("chatDeleteMessage")}
              </button>
            )}
            <button
              type="button"
              className="mt-1 flex min-h-12 w-full items-center justify-center rounded-2xl border-t border-border px-3.5 py-2 text-sm font-semibold leading-snug text-muted-foreground transition hover:bg-muted hover:text-foreground active:bg-muted"
              onClick={() => setMenuMessage(null)}
            >
              {t("cancel")}
            </button>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}

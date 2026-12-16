"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import RplIcon from "@/components/icons/RplIcon";
import {
  fetchMatchMessages,
  postMatchMessage,
  type MatchMessage,
} from "@/lib/public-api";
import { getAccessToken } from "@/lib/api";
import { joinMatch } from "@/lib/live-socket";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import { PublicResultNotice } from "./PublicResultNotice";
import { EmptyState } from "./EmptyState";

/**
 * Match chat (public match page). Reading is public; posting needs
 * the Express JWT, which only exists in localStorage after the user
 * has been through a dashboard (the /auth/exchange flow). Without a
 * stored token the chat is honestly read-only with a login hint —
 * there is no way to mint a token from a public page.
 */
export default function MatchChat({ matchId }: { matchId: string }) {
  const { t } = useLanguage();
  // Keys added with the chat feature; pending merge into messages/*.json.
  const tx = (key: string) => t(key as MessageKey);
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Whether an Express JWT is stored can only be known on the client;
  // useSyncExternalStore reads it without a setState-in-effect.
  const canPost = useSyncExternalStore(
    () => () => {},
    () => Boolean(getAccessToken()),
    () => false
  );

  const queryKey = ["public", "match-messages", matchId] as const;
  const { data: result, isPending } = useQuery({
    queryKey,
    queryFn: () => fetchMatchMessages(matchId),
  });
  const messages =
    result?.kind === "ok" ? result.data.messages : [];

  // Live delivery: the match room also carries "match-chat" events.
  useEffect(() => {
    const cleanup = joinMatch(matchId, {
      onChatMessage: (message) => {
        queryClient.setQueryData<typeof result>(queryKey, (prev) => {
          if (!prev || prev.kind !== "ok") return prev;
          if (prev.data.messages.some((m) => m.id === message.id)) {
            return prev;
          }
          return {
            kind: "ok",
            data: { messages: [...prev.data.messages, message] },
          };
        });
      },
    });
    return cleanup;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchId, queryClient]);

  // Keep the newest message in view.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setSendError(null);
    try {
      const message: MatchMessage = await postMatchMessage(matchId, text);
      setDraft("");
      queryClient.setQueryData<typeof result>(queryKey, (prev) => {
        if (!prev || prev.kind !== "ok") return prev;
        if (prev.data.messages.some((m) => m.id === message.id)) return prev;
        return {
          kind: "ok",
          data: { messages: [...prev.data.messages, message] },
        };
      });
    } catch (err) {
      setSendError(
        err instanceof Error && err.message === "NO_SESSION"
          ? tx("loginToChat")
          : tx("chatSendFailed")
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rounded-3xl border border-border bg-card p-5 shadow sm:p-6">
      <h2 className="text-xl font-bold">{tx("matchChat")}</h2>

      <div className="mt-4">
        <PublicResultNotice result={result} />
      </div>

      <div
        ref={listRef}
        className="mt-2 max-h-80 space-y-3 overflow-y-auto pr-1"
        aria-live="polite"
      >
        {isPending ? (
          <p className="text-sm text-muted-foreground">{t("loading")}</p>
        ) : messages.length === 0 && result?.kind === "ok" ? (
          <EmptyState message={tx("chatEmpty")} />
        ) : (
          messages.map((message) => (
            <div key={message.id} className="rounded-2xl bg-card-elevated px-4 py-2.5">
              <p className="text-xs font-semibold text-gold-500">
                {message.userName ?? "—"}
                {message.createdAt && (
                  <span className="ml-2 font-normal text-muted-foreground">
                    {new Date(message.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                )}
              </p>
              <p className="mt-0.5 whitespace-pre-wrap wrap-break-words text-sm">
                {message.text}
              </p>
            </div>
          ))
        )}
      </div>

      {canPost ? (
        <form onSubmit={handleSend} className="mt-4 flex gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={300}
            placeholder={tx("chatPlaceholder")}
            aria-label={tx("matchChat")}
            className="w-full rounded-full border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold-400"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-crimson-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
          >
            <RplIcon name="sendHorizontal" size={16} />
            {tx("sendChat")}
          </button>
        </form>
      ) : (
        <p className="mt-4 rounded-2xl bg-card-elevated px-4 py-3 text-sm text-muted-foreground">
          {tx("loginToChat")}{" "}
          <Link
            href="/login"
            className="font-semibold text-crimson-500 hover:underline"
          >
            {t("signIn")}
          </Link>
        </p>
      )}
      {sendError && (
        <p className="mt-2 text-sm text-status-red" role="alert">
          {sendError}
        </p>
      )}
    </div>
  );
}

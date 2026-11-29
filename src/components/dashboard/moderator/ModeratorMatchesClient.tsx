"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { fetchMe } from "@/lib/api";
import { listMatchesAuth, type AuthMatch } from "@/lib/match-api";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { formatDate } from "@/components/public/public-utils";
import { useLanguage } from "@/components/language/LanguageProvider";
import { MatchKindBadge, PageTitle, QueryState } from "../shared";

/**
 * Moderator matches (Phase 9). Two variants share this list:
 *  - "matches": tabs Assigned to me / Live / Upcoming.
 *  - "live": the Live Scoring entry page — every scheduled or live
 *    match with a console link.
 * The console itself (/moderator/live/[matchId]) enforces the
 * single-scorer lock; this list only shows who currently holds it.
 */

type TabKey = "assigned" | "live" | "upcoming";

export default function ModeratorMatchesClient({
  variant,
}: {
  variant: "matches" | "live";
}) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<TabKey>("assigned");

  const { data: me } = useQuery({
    queryKey: ["auth-me"],
    queryFn: fetchMe,
  });

  const { data, isPending, error } = useQuery({
    queryKey: ["matches", { scope: "moderator" }],
    queryFn: () => listMatchesAuth({}),
    refetchInterval: 20_000,
  });
  const all = data?.matches ?? [];

  const filtered =
    variant === "live"
      ? all.filter((m) => m.status === "live" || m.status === "scheduled")
      : tab === "assigned"
        ? all.filter((m) => me && m.assignedModeratorId === me.id)
        : tab === "live"
          ? all.filter((m) => m.status === "live")
          : all.filter((m) => m.status === "scheduled");

  const tabs: { key: TabKey; label: string }[] = [
    { key: "assigned", label: t("assignedToMe") },
    { key: "live", label: t("liveMatches") },
    { key: "upcoming", label: t("upcomingMatches") },
  ];

  return (
    <>
      <PageTitle>
        {variant === "live" ? t("liveScoring") : t("moderatorMatchesTitle")}
      </PageTitle>

      {variant === "matches" && (
        <div className="mt-5 flex flex-wrap gap-2" role="tablist">
          {tabs.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={tab === item.key}
              onClick={() => setTab(item.key)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                tab === item.key
                  ? "bg-gold-400 text-navy-950"
                  : "border border-border bg-card hover:border-gold-400"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      <QueryState isPending={isPending} error={error}>
        {filtered.length ? (
          <div className="mt-6 space-y-3">
            {filtered.map((match) => (
              <MatchRow key={match.id} match={match} myId={me?.id ?? null} />
            ))}
          </div>
        ) : (
          <div className="mt-6">
            <EmptyState message={t("noMatches")} />
          </div>
        )}
      </QueryState>
    </>
  );
}

function MatchRow({ match, myId }: { match: AuthMatch; myId: string | null }) {
  const { t, lang } = useLanguage();
  const scorable = match.status === "scheduled" || match.status === "live";
  const mine = match.scorer && myId && match.scorer.scorerId === myId;

  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {match.tournamentName ?? ""}
          {match.round ? ` · ${match.round}` : ""}
        </p>
        <span className="flex items-center gap-2">
          <MatchKindBadge kind={match.kind} />
          <StatusBadge status={match.status} />
        </span>
      </div>
      <p className="mt-2 text-base font-bold">
        {match.teamA?.name ?? "—"} <span className="text-crimson-500">VS</span>{" "}
        {match.teamB?.name ?? "—"}
      </p>
      {match.status === "live" && match.liveScore && (
        <p className="mt-1 text-sm font-semibold text-gold-500">
          {match.teamA?.name ?? "A"} {match.liveScore.teamA.runs}/
          {match.liveScore.teamA.wickets} ({match.liveScore.teamA.overs}) ·{" "}
          {match.teamB?.name ?? "B"} {match.liveScore.teamB.runs}/
          {match.liveScore.teamB.wickets} ({match.liveScore.teamB.overs})
        </p>
      )}
      <p className="mt-1 text-sm text-muted-foreground">
        {formatDate(match.date, lang)}
        {match.time ? ` · ${match.time}` : ""}
        {match.venue ? ` · ${match.venue}` : ""}
      </p>
      <p className="mt-1 text-sm">
        <span className="font-medium text-muted-foreground">{t("scorer")}: </span>
        {match.scorer
          ? mine
            ? t("lockActiveYou")
            : `${t("scoringLockedBy")} ${match.scorer.scorerName ?? ""}`
          : match.scorerStale
            ? t("lockStale")
            : t("noScorer")}
      </p>
      <div className="mt-3">
        {scorable ? (
          <Link
            href={`/moderator/live/${match.id}`}
            className="inline-block rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500"
          >
            {t("openConsole")}
          </Link>
        ) : (
          <span className="inline-block rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-muted-foreground">
            {t("openConsole")}
          </span>
        )}
      </div>
    </div>
  );
}

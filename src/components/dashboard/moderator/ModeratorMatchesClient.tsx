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
import { MatchKindBadge, QueryState } from "../shared";
import { roleLabel } from "@/lib/roles";
import RplIcon, { type RplIconName } from "@/components/icons/RplIcon";
import { OpsHeader } from "../admin/ops-ui";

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
  const { t, lang } = useLanguage();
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

  const tabs: { key: TabKey; label: string; icon: RplIconName }[] = [
    { key: "assigned", label: t("assignedToMe"), icon: "user" },
    { key: "live", label: t("liveMatches"), icon: "radio" },
    { key: "upcoming", label: t("upcomingMatches"), icon: "calendar" },
  ];

  return (
    <>
      <OpsHeader
        icon={variant === "live" ? "radio" : "calendar"}
        eyebrow={roleLabel("moderator", lang)}
        title={
          variant === "live" ? t("liveScoring") : t("moderatorMatchesTitle")
        }
      />

      {variant === "matches" && (
        <div className="mt-5 flex flex-wrap gap-2" role="tablist">
          {tabs.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={tab === item.key}
              onClick={() => setTab(item.key)}
              className={`rpl-chip ${
                tab === item.key
                  ? "border-gold-400 bg-gold-400 font-bold text-navy-950 hover:bg-gold-500"
                  : ""
              }`}
            >
              <RplIcon name={item.icon} size={16} />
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
    <div
      className={`rpl-card p-4 sm:p-5 ${
        match.status === "live" ? "border-l-4 border-l-crimson-600" : ""
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="rpl-stat-label">
          {match.tournamentName ?? ""}
          {match.round ? ` · ${match.round}` : ""}
        </p>
        <span className="flex items-center gap-2">
          <MatchKindBadge kind={match.kind} />
          <StatusBadge status={match.status} />
        </span>
      </div>
      <p className="mt-2 text-base font-bold leading-tight sm:text-lg">
        {match.teamA?.name ?? "—"}{" "}
        <span className="text-sm font-black tracking-wide text-crimson-600 dark:text-crimson-500">
          VS
        </span>{" "}
        {match.teamB?.name ?? "—"}
      </p>
      {match.status === "live" && match.liveScore && (
        <p className="mt-1.5 inline-flex flex-wrap items-center gap-2 rounded-xl bg-muted px-3 py-1.5 text-sm font-bold tabular-nums text-crimson-600 dark:text-gold-400"><span className="rpl-badge rpl-badge-live"><span className="rpl-live-dot" aria-hidden />LIVE</span>
          {match.teamA?.name ?? "A"} {match.liveScore.teamA.runs}/
          {match.liveScore.teamA.wickets} ({match.liveScore.teamA.overs}) ·{" "}
          {match.teamB?.name ?? "B"} {match.liveScore.teamB.runs}/
          {match.liveScore.teamB.wickets} ({match.liveScore.teamB.overs})
        </p>
      )}
      <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-sm tabular-nums text-muted-foreground">
        <RplIcon name="calendar" size={16} />
        {formatDate(match.date, lang)}
        {match.time ? ` · ${match.time}` : ""}
        {match.venue ? ` · ${match.venue}` : ""}
      </p>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-sm">
        <span className="text-muted-foreground" aria-hidden>
          <RplIcon name="lock" size={16} />
        </span>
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
            className="rpl-btn rpl-btn-primary"
          >
            <RplIcon name="radio" size={18} />
            {t("openConsole")}
          </Link>
        ) : (
          <span className="rpl-btn rpl-btn-outline" aria-disabled="true">
            {t("openConsole")}
          </span>
        )}
      </div>
    </div>
  );
}

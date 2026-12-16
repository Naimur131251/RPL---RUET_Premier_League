"use client";

import Link from "next/link";
import { CalendarDays, Clock, MapPin } from "lucide-react";
import type { PublicMatch, TeamBrief } from "@/lib/public-api";
import { useLanguage } from "@/components/language/LanguageProvider";
import { formatDate, roundLabel, scoreText } from "./public-utils";
import { StatusBadge } from "./TournamentCard";

function TeamSide({
  team,
  align,
}: {
  team: TeamBrief | null;
  align: "left" | "right";
}) {
  const { t } = useLanguage();
  const displayName = team?.name ?? (team?.id ? t("deletedTeam") : "—");
  return (
    <div
      className={`flex min-w-0 flex-1 items-center gap-2 ${align === "right" ? "flex-row-reverse text-right" : ""}`}
    >
      {team?.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={team.logoUrl}
          alt={displayName}
          className="h-9 w-9 shrink-0 rounded-lg object-cover"
        />
      ) : (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-xs font-bold text-gold-400">
          {displayName.slice(0, 2).toUpperCase()}
        </span>
      )}
      <span className="truncate font-semibold">{displayName}</span>
    </div>
  );
}

export default function MatchCard({ match }: { match: PublicMatch }) {
  const { t, lang } = useLanguage();
  const winnerId = match.verifiedResult?.winnerTeamId;

  return (
    <Link
      href={`/matches/${match.id}`}
      className="block rounded-2xl border border-border bg-card p-5 shadow transition hover:border-gold-400"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="truncate text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {match.tournamentName ?? ""}
          {match.round ? ` · ${roundLabel(t, match.round)}` : ""}
        </p>
        <StatusBadge status={match.status} />
      </div>
      <div className="flex items-center gap-3">
        <TeamSide team={match.teamA} align="left" />
        <span className="shrink-0 rounded-full bg-crimson-600 px-2.5 py-1 text-xs font-bold text-white">
          VS
        </span>
        <TeamSide team={match.teamB} align="right" />
      </div>
      {match.status === "live" && match.liveScore && (
        <div className="mt-4 rounded-xl bg-card-elevated px-4 py-2.5">
          <p className="flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wide text-status-red">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-status-red opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-status-red" />
            </span>
            {t("liveScore")}
          </p>
          <p className="mt-1 text-center text-sm font-bold text-gold-500">
            {match.teamA?.name ?? t("deletedTeam")} {match.liveScore.teamA.runs}/
            {match.liveScore.teamA.wickets} ({match.liveScore.teamA.overs.toFixed(1)})
            {"  ·  "}
            {match.teamB?.name ?? t("deletedTeam")} {match.liveScore.teamB.runs}/
            {match.liveScore.teamB.wickets} ({match.liveScore.teamB.overs.toFixed(1)})
          </p>
        </div>
      )}
      {match.verifiedResult && (
        <div className="mt-4 rounded-xl bg-card-elevated px-4 py-2.5 text-center">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {t("verifiedResult")}
          </p>
          <p className="text-lg font-bold text-gold-500">
            {scoreText(match.verifiedResult.score)}
          </p>
          {winnerId && (
            <p className="text-xs text-muted-foreground">
              {t("winner")}:{" "}
              {winnerId === match.teamA?.id
                ? match.teamA?.name
                : winnerId === match.teamB?.id
                  ? match.teamB?.name
                  : t("deletedTeam")}
            </p>
          )}
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <CalendarDays className="h-4 w-4" aria-hidden />
          {formatDate(match.date, lang)}
        </span>
        {match.time && (
          <span className="flex items-center gap-1.5">
            <Clock className="h-4 w-4" aria-hidden />
            {match.time}
          </span>
        )}
        {match.venue && (
          <span className="flex items-center gap-1.5">
            <MapPin className="h-4 w-4" aria-hidden />
            {match.venue}
          </span>
        )}
      </div>
    </Link>
  );
}

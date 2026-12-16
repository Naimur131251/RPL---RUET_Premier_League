"use client";

import Link from "next/link";
import type { PublicMatch, TeamBrief } from "@/lib/public-api";
import { useLanguage } from "@/components/language/LanguageProvider";
import RplIcon from "@/components/icons/RplIcon";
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
      className={`flex min-w-0 flex-1 items-center gap-2.5 ${align === "right" ? "flex-row-reverse text-right" : ""}`}
    >
      {team?.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={team.logoUrl}
          alt={displayName}
          className="h-11 w-11 shrink-0 rounded-xl border border-border object-cover"
        />
      ) : (
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-xs font-extrabold text-gold-400 ring-1 ring-navy-700">
          {displayName.slice(0, 2).toUpperCase()}
        </span>
      )}
      <span className="min-w-0 text-sm leading-snug font-bold wrap-break-words sm:text-base">
        {displayName}
      </span>
    </div>
  );
}

export default function MatchCard({ match }: { match: PublicMatch }) {
  const { t, lang } = useLanguage();
  const winnerId = match.verifiedResult?.winnerTeamId;
  const isLive = match.status === "live" && Boolean(match.liveScore);

  return (
    <Link
      href={`/matches/${match.id}`}
      className={`rpl-card rpl-card-hover group block h-full p-5 sm:p-6 ${isLive ? "border-crimson-600/50" : ""}`}
    >
      <div className="mb-4 flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-xs leading-snug font-bold text-muted-foreground">
          {match.tournamentName ?? ""}
          {match.round ? ` · ${roundLabel(t, match.round)}` : ""}
        </p>
        <StatusBadge status={match.status} className="shrink-0" />
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <TeamSide team={match.teamA} align="left" />
        <span className="shrink-0 rounded-full bg-crimson-600 px-2.5 py-1 text-[11px] font-black tracking-widest text-white">
          VS
        </span>
        <TeamSide team={match.teamB} align="right" />
      </div>

      {match.status === "live" && match.liveScore && (
        <div className="mt-4 rounded-2xl border border-crimson-600/30 bg-crimson-600/5 px-4 py-3 dark:bg-crimson-600/10">
          <p className="flex items-center justify-center gap-2 text-xs font-extrabold text-crimson-600 dark:text-crimson-500">
            <span className="rpl-badge rpl-badge-live">
              <span className="rpl-live-dot" aria-hidden />
              LIVE
            </span>
            {t("liveScore")}
          </p>
          <p className="mt-2 text-center text-sm leading-relaxed font-bold tabular-nums">
            {match.teamA?.name ?? t("deletedTeam")}{" "}
            <span className="font-black text-crimson-600 dark:text-gold-400">
              {match.liveScore.teamA.runs}/{match.liveScore.teamA.wickets}
            </span>{" "}
            ({match.liveScore.teamA.overs.toFixed(1)})
            {"  ·  "}
            {match.teamB?.name ?? t("deletedTeam")}{" "}
            <span className="font-black text-crimson-600 dark:text-gold-400">
              {match.liveScore.teamB.runs}/{match.liveScore.teamB.wickets}
            </span>{" "}
            ({match.liveScore.teamB.overs.toFixed(1)})
          </p>
        </div>
      )}

      {match.verifiedResult && (
        <div className="mt-4 rounded-2xl border border-border bg-muted/60 px-4 py-3 text-center">
          <p className="text-xs font-bold text-muted-foreground">
            {t("verifiedResult")}
          </p>
          <p className="mt-0.5 text-xl font-black tabular-nums text-crimson-600 dark:text-gold-400">
            {scoreText(match.verifiedResult.score)}
          </p>
          {winnerId && (
            <p className="mt-0.5 text-xs text-muted-foreground">
              {t("winner")}:{" "}
              <span className="font-semibold text-foreground">
                {winnerId === match.teamA?.id
                  ? match.teamA?.name
                  : winnerId === match.teamB?.id
                    ? match.teamB?.name
                    : t("deletedTeam")}
              </span>
            </p>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-border pt-3.5 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <span className="text-crimson-600 dark:text-gold-400">
            <RplIcon name="calendar" size={16} />
          </span>
          {formatDate(match.date, lang)}
        </span>
        {match.time && (
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <span className="text-crimson-600 dark:text-gold-400">
              <RplIcon name="timer" size={16} />
            </span>
            {match.time}
          </span>
        )}
        {match.venue && (
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <span className="shrink-0 text-crimson-600 dark:text-gold-400">
              <RplIcon name="mapPin" size={16} />
            </span>
            <span className="min-w-0 wrap-break-words">{match.venue}</span>
          </span>
        )}
      </div>
    </Link>
  );
}

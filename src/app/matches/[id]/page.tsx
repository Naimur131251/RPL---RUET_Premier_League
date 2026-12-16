"use client";

import { Suspense, use, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarDays, Clock, MapPin } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import PublicShell from "@/components/public/PublicShell";
import ScorecardView from "@/components/public/ScorecardView";
import MatchChat from "@/components/public/MatchChat";
import { SectionShell } from "@/components/public/PublicResultNotice";
import { StatusBadge } from "@/components/public/TournamentCard";
import { NotFoundState } from "@/components/public/EmptyState";
import { DetailSkeleton } from "@/components/public/LoadingSkeleton";
import { PublicResultNotice } from "@/components/public/PublicResultNotice";
import { fetchMatch } from "@/lib/public-api";
import { joinMatch } from "@/lib/live-socket";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import { formatDate, roundLabel, scoreText } from "@/components/public/public-utils";

function MatchDetailsContent({ id }: { id: string }) {
  const { t, lang } = useLanguage();
  // Key added with the scorecard feature; pending merge into messages/*.json.
  const tx = (key: string) => t(key as MessageKey);
  const queryClient = useQueryClient();
  const { data: result, isPending } = useQuery({
    queryKey: ["public", "match", id],
    queryFn: () => fetchMatch(id),
    // Phase 9: while the match is live, poll as a fallback — the
    // socket below is the primary live channel.
    refetchInterval: (query) =>
      query.state.data?.kind === "ok" &&
      query.state.data.data.match.status === "live"
        ? 15_000
        : false,
  });

  // Phase 9 live updates: join the public match room; every score /
  // match / standings event simply invalidates this match's query.
  useEffect(() => {
    const invalidate = () =>
      queryClient.invalidateQueries({ queryKey: ["public", "match", id] });
    const cleanup = joinMatch(id, {
      onScoreUpdated: invalidate,
      onMatchUpdated: invalidate,
      onStandingsUpdated: invalidate,
    });
    return cleanup;
  }, [id, queryClient]);

  if (isPending) return <DetailSkeleton />;
  if (result?.kind === "not_found") return <NotFoundState />;
  if (!result || result.kind !== "ok") {
    return <PublicResultNotice result={result} />;
  }

  const { match } = result.data;
  const winnerId = match.verifiedResult?.winnerTeamId;
  const winnerName =
    winnerId === match.teamA?.id
      ? match.teamA?.name
      : winnerId === match.teamB?.id
        ? match.teamB?.name
        : null;

  return (
    <>
      <Link
        href="/matches"
        className="flex items-center gap-2 text-sm font-semibold text-crimson-500 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> {t("backToMatches")}
      </Link>

      <div className="mt-6 rounded-3xl border border-border bg-card p-6 shadow sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {match.tournamentName ?? ""}
            {match.round ? ` · ${roundLabel(t, match.round)}` : ""}
            {match.format ? ` · ${match.format}` : ""}
          </p>
          <StatusBadge status={match.status} />
        </div>

        <div className="mt-8 flex flex-col items-center gap-6 sm:flex-row sm:justify-center">
          {[match.teamA, match.teamB].map((team, i) => (
            <div key={i} className="flex items-center gap-6">
              {i === 1 && (
                <span className="hidden rounded-full bg-crimson-600 px-3 py-1.5 text-sm font-bold text-white sm:block">
                  VS
                </span>
              )}
              <Link
                href={`/teams/${team?.id}`}
                className="flex flex-col items-center gap-2 text-center"
              >
                {team?.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={team.logoUrl}
                    alt={team.name ?? ""}
                    className="h-20 w-20 rounded-2xl object-cover"
                  />
                ) : (
                  <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-navy-900 text-lg font-bold text-gold-400">
                    {(team?.name ?? "?").slice(0, 2).toUpperCase()}
                  </span>
                )}
                <span className="max-w-40 text-lg font-bold leading-snug">
                  {team?.name ?? "—"}
                </span>
              </Link>
            </div>
          ))}
        </div>

        {match.status === "live" && match.liveScore && (
          <div className="mx-auto mt-8 max-w-md rounded-2xl bg-card-elevated px-6 py-4">
            <p className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-status-red opacity-75" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-status-red" />
              </span>
              {t("liveScore")} · {t("innings")}{" "}
              {match.liveScore.currentInnings}
            </p>
            {(
              [
                [match.teamA, match.liveScore.teamA],
                [match.teamB, match.liveScore.teamB],
              ] as const
            ).map(([team, ts], i) => (
              <div
                key={i}
                className="mt-2 flex items-center justify-between gap-3"
              >
                <span className="min-w-0 truncate font-semibold">
                  {team?.name ?? "—"}
                  {match.liveScore?.battingTeamId === team?.id && (
                    <span className="ml-2 rounded-full bg-crimson-600 px-2 py-0.5 text-[11px] font-bold text-white">
                      {t("batting")}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-xl font-extrabold text-gold-500">
                  {ts.runs}/{ts.wickets}{" "}
                  <span className="text-sm font-semibold text-muted-foreground">
                    ({ts.overs.toFixed(1)} {t("overs")})
                  </span>
                </span>
              </div>
            ))}
            {match.liveScore.note && (
              <p className="mt-2 text-center text-sm text-muted-foreground">
                {match.liveScore.note}
              </p>
            )}
          </div>
        )}

        {match.verifiedResult && (
          <div className="mx-auto mt-8 max-w-md rounded-2xl bg-card-elevated px-6 py-4 text-center">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("verifiedResult")}
            </p>
            <p className="mt-1 text-3xl font-extrabold text-gold-500">
              {scoreText(match.verifiedResult.score)}
            </p>
            {winnerName && (
              <p className="mt-1 text-sm text-muted-foreground">
                {t("winner")}: <span className="font-semibold text-foreground">{winnerName}</span>
              </p>
            )}
            {match.verifiedResult.resultSummary && (
              <p className="mt-1 text-sm">{match.verifiedResult.resultSummary}</p>
            )}
            {match.verifiedResult.manOfTheMatch && (
              <p className="mt-1 text-sm text-muted-foreground">
                {t("manOfTheMatch")}: {match.verifiedResult.manOfTheMatch}
              </p>
            )}
          </div>
        )}

        <dl className="mx-auto mt-8 grid max-w-lg gap-3 text-sm sm:grid-cols-3">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-crimson-500" aria-hidden />
            <span>
              <span className="block font-semibold">{t("date")}</span>
              {formatDate(match.date, lang)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-crimson-500" aria-hidden />
            <span>
              <span className="block font-semibold">{t("time")}</span>
              {match.time ?? "—"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-crimson-500" aria-hidden />
            <span>
              <span className="block font-semibold">{t("venue")}</span>
              {match.venue ?? "—"}
            </span>
          </div>
        </dl>

        {match.tournamentId && (
          <p className="mt-8 text-center">
            <Link
              href={`/tournaments/${match.tournamentId}`}
              className="text-sm font-semibold text-crimson-500 hover:underline"
            >
              {t("tournament")}: {match.tournamentName} →
            </Link>
          </p>
        )}
      </div>

      <SectionShell title={tx("scorecard")}>
        <ScorecardView
          scorecard={
            match.status === "completed"
              ? (match.verifiedResult?.scorecard ?? match.scorecard)
              : match.scorecard
          }
          teamNameOf={(teamId) =>
            teamId === match.teamA?.id
              ? (match.teamA?.name ?? "—")
              : teamId === match.teamB?.id
                ? (match.teamB?.name ?? "—")
                : "—"
          }
        />
      </SectionShell>

      <div className="mt-10">
        <MatchChat matchId={match.id} />
      </div>
    </>
  );
}

function ParamsContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <MatchDetailsContent id={id} />;
}

export default function MatchDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <PublicShell>
      <Suspense fallback={<DetailSkeleton />}>
        <ParamsContent params={params} />
      </Suspense>
    </PublicShell>
  );
}

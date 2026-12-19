"use client";

import { Suspense, use, useEffect, useState } from "react";
import Link from "next/link";
import RplIcon from "@/components/icons/RplIcon";
import { Reveal } from "@/components/motion/Reveal";
import { BackLink } from "@/components/public/PublicUi";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import PublicShell from "@/components/public/PublicShell";
import ScorecardView from "@/components/public/ScorecardView";
import MatchChat from "@/components/public/MatchChat";
import MatchLiveVideo from "@/components/public/MatchLiveVideo";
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
  const [streamsTick, setStreamsTick] = useState(0);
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
      onMatchStreams: () => setStreamsTick((tick) => tick + 1),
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
<BackLink href="/matches" label={t("backToMatches")} />

      <Reveal>
        <div className="rpl-hero mt-2 p-5 sm:p-8 lg:p-10">
        <div className="rpl-accent-rule absolute inset-x-0 top-0" aria-hidden />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="min-w-0 text-sm font-bold wrap-break-word text-white/75">
            {match.tournamentName ?? ""}
            {match.round ? ` · ${roundLabel(t, match.round)}` : ""}
            {match.format ? ` · ${match.format}` : ""}
          </p>
          <StatusBadge status={match.status} className="shrink-0 bg-card/95 shadow-sm" />
        </div>

        <div className="relative mt-8 flex flex-col items-center gap-5 sm:flex-row sm:justify-center sm:gap-8">
          {[match.teamA, match.teamB].map((team, i) => (
            <div key={i} className="flex items-center gap-6">
              {i === 1 && (
                <span className="hidden shrink-0 rounded-full bg-crimson-600 px-3.5 py-1.5 text-sm font-black tracking-widest text-white sm:block">
                  VS
                </span>
              )}
              <Link
                href={`/teams/${team?.id}`}
                className="flex min-h-11 min-w-0 flex-col items-center gap-2.5 text-center"
              >
                {team?.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={team.logoUrl}
                    alt={team.name ?? ""}
                    className="h-20 w-20 rounded-3xl border border-white/20 object-cover sm:h-24 sm:w-24"
                  />
                ) : (
                  <span className="flex h-20 w-20 items-center justify-center rounded-3xl border border-gold-400/40 bg-navy-950/60 text-lg font-black text-gold-400 sm:h-24 sm:w-24">
                    {(team?.name ?? "?").slice(0, 2).toUpperCase()}
                  </span>
                )}
                <span className="max-w-44 text-lg leading-snug font-extrabold wrap-break-word text-white sm:text-xl">
                  {team?.name ?? "—"}
                </span>
              </Link>
            </div>
          ))}
        </div>

        {match.status === "live" && match.liveScore && (
          <div className="relative mx-auto mt-8 max-w-md rounded-2xl border border-crimson-500/50 bg-crimson-600/15 px-5 py-4 sm:px-6">
            <p className="flex flex-wrap items-center justify-center gap-2 text-xs font-extrabold text-white">
              <span className="rpl-badge rpl-badge-live">
                <span className="rpl-live-dot" aria-hidden />
                LIVE
              </span>
              {t("liveScore")} · {t("innings")}{" "}
              <span className="tabular-nums">{match.liveScore.currentInnings}</span>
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
                <span className="min-w-0 truncate font-bold text-white">
                  {team?.name ?? "—"}
                  {match.liveScore?.battingTeamId === team?.id && (
                    <span className="ml-2 rounded-full bg-gold-400 px-2 py-0.5 text-[11px] font-extrabold text-navy-950">
                      {t("batting")}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-xl font-black tabular-nums text-gold-400">
                  {ts.runs}/{ts.wickets}{" "}
                  <span className="text-sm font-semibold text-white/70">
                    ({ts.overs.toFixed(1)} {t("overs")})
                  </span>
                </span>
              </div>
            ))}
            {match.liveScore.note && (
              <p className="mt-2 text-center text-sm text-white/75">
                {match.liveScore.note}
              </p>
            )}
          </div>
        )}

        {match.verifiedResult && (
          <div className="relative mx-auto mt-8 max-w-md rounded-2xl border border-white/15 bg-white/5 px-5 py-5 text-center sm:px-6">
            <p className="text-xs font-extrabold text-white/70">
              {t("verifiedResult")}
            </p>
            <p className="mt-1 text-3xl font-black tabular-nums text-gold-400 sm:text-4xl">
              {scoreText(match.verifiedResult.score)}
            </p>
            {winnerName && (
              <p className="mt-1.5 text-sm text-white/75">
                {t("winner")}: <span className="font-bold text-white">{winnerName}</span>
              </p>
            )}
            {match.verifiedResult.resultSummary && (
              <p className="mt-1.5 text-sm leading-relaxed text-white/90">{match.verifiedResult.resultSummary}</p>
            )}
            {match.verifiedResult.manOfTheMatch && (
              <p className="mt-1.5 text-sm text-white/75">
                {t("manOfTheMatch")}: <span className="font-semibold text-white">{match.verifiedResult.manOfTheMatch}</span>
              </p>
            )}
          </div>
        )}

        <dl className="relative mx-auto mt-8 grid max-w-2xl gap-3 text-sm sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
            <span className="shrink-0 text-gold-400"><RplIcon name="calendar" size={18} /></span>
            <span>
              <span className="block text-xs font-bold text-white/65">{t("date")}</span>
              <span className="font-semibold tabular-nums text-white">{formatDate(match.date, lang)}</span>
            </span>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
            <span className="shrink-0 text-gold-400"><RplIcon name="timer" size={18} /></span>
            <span>
              <span className="block text-xs font-bold text-white/65">{t("time")}</span>
              <span className="font-semibold tabular-nums text-white">{match.time ?? "—"}</span>
            </span>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
            <span className="shrink-0 text-gold-400"><RplIcon name="mapPin" size={18} /></span>
            <span>
              <span className="block text-xs font-bold text-white/65">{t("venue")}</span>
              <span className="font-semibold wrap-break-word text-white">{match.venue ?? "—"}</span>
            </span>
          </div>
        </dl>

        {match.tournamentId && (
          <p className="relative mt-8 text-center">
            <Link
              href={`/tournaments/${match.tournamentId}`}
              className="inline-flex min-h-11 max-w-full flex-wrap items-center justify-center gap-2 rounded-full border border-white/30 px-5 py-2 text-sm font-bold wrapbreak-word text-white transition-colors hover:border-gold-400 hover:bg-white/10"
            >
              {t("tournament")}: {match.tournamentName}
              <RplIcon name="arrowRight" size={16} />
            </Link>
          </p>
        )}
        </div>
      </Reveal>

      {match.status === "live" && (
        <MatchLiveVideo match={match} refreshKey={streamsTick} />
      )}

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

      <div className="rpl-section">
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

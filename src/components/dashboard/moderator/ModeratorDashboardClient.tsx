"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { fetchMe } from "@/lib/api";
import {
  getModeratorDashboard,
  type AuthMatch,
  type MatchResult,
} from "@/lib/match-api";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { formatDate } from "@/components/public/public-utils";
import { useLanguage } from "@/components/language/LanguageProvider";
import { PageTitle, QueryState, Section, StatCard } from "../shared";
import { ReportStatusBadge } from "../report-ui";

/**
 * Moderator dashboard (Phase 10) — one aggregate call
 * (GET /moderator/dashboard): my assigned upcoming matches, every
 * live match with scorer state, my result pipeline counts, my open
 * reports and the latest announcements, plus quick actions into the
 * console, match management and the report form.
 */
export default function ModeratorDashboardClient() {
  const { t } = useLanguage();
  const { data, isPending, error } = useQuery({
    queryKey: ["moderator-dashboard"],
    queryFn: getModeratorDashboard,
    refetchInterval: 30_000,
  });

  return (
    <>
      <PageTitle>{t("dashboard")}</PageTitle>
      <p className="mt-2 text-sm text-muted-foreground">
        {t("moderatorDashboardNote")}
      </p>

      <QueryState isPending={isPending} error={error}>
        {data && (
          <>
            <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Link
                href="/moderator/matches/manage"
                className="block rounded-2xl transition hover:scale-[1.01] [&>div]:transition [&>div]:hover:border-gold-400"
              >
                <StatCard
                  label={t("assignedUpcoming")}
                  value={data.counts.assignedUpcoming}
                />
              </Link>

              <Link
                href="/moderator/live"
                className="block rounded-2xl transition hover:scale-[1.01] [&>div]:transition [&>div]:hover:border-gold-400"
              >
                <StatCard label={t("liveNow")} value={data.counts.liveNow} />
              </Link>

              <Link
                href="/moderator/results"
                className="block rounded-2xl transition hover:scale-[1.01] [&>div]:transition [&>div]:hover:border-gold-400"
              >
                <StatCard
                  label={t("pendingResults")}
                  value={data.myResults.pending}
                />
              </Link>

              <Link
                href="/moderator/reports"
                className="block rounded-2xl transition hover:scale-[1.01] [&>div]:transition [&>div]:hover:border-gold-400"
              >
                <StatCard
                  label={t("myOpenReports")}
                  value={data.myReports.open}
                />
              </Link>
            </div>

            {/* <Section title={t("quickActions")}>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/moderator/live"
                  className="rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500"
                >
                  {t("startLiveScoring")}
                </Link>
                <Link
                  href="/moderator/matches/manage"
                  className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold transition hover:border-gold-400"
                >
                  {t("createMatch")}
                </Link>
                <Link
                  href="/moderator/reports"
                  className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold transition hover:border-gold-400"
                >
                  {t("submitReport")}
                </Link>
              </div>
            </Section> */}

            <Section title={t("assignedMatchList")}>
              {data.assignedMatches.length ? (
                <div className="space-y-3">
                  {data.assignedMatches.map((m) => (
                    <DashboardMatchRow key={m.id} match={m} />
                  ))}
                </div>
              ) : (
                <EmptyState message={t("noMatches")} />
              )}
            </Section>

            <Section title={t("liveMatches")}>
              {data.liveMatches.length ? (
                <div className="space-y-3">
                  {data.liveMatches.map((m) => (
                    <DashboardMatchRow key={m.id} match={m} />
                  ))}
                </div>
              ) : (
                <EmptyState message={t("noMatches")} />
              )}
            </Section>

            <Section title={t("latestResults")}>
              {data.myResults.latest.length ? (
                <div className="space-y-2">
                  {data.myResults.latest.map((r) => (
                    <ResultRow key={r.id} result={r} />
                  ))}
                </div>
              ) : (
                <EmptyState message={t("emptyResults")} />
              )}
              <p className="mt-3 text-sm text-muted-foreground">
                {t("status_verified")}: {data.myResults.verified} ·{" "}
                {t("status_rejected")}: {data.myResults.rejected}
              </p>
            </Section>

            <Section title={t("myReports")}>
              {data.myReports.latest.length ? (
                <div className="space-y-2">
                  {data.myReports.latest.map((r) => (
                    <div
                      key={r.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3"
                    >
                      <p className="min-w-0 truncate font-semibold">
                        {r.title ?? "—"}
                      </p>
                      <ReportStatusBadge status={r.status} />
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState message={t("noReports")} />
              )}
              <Link
                href="/moderator/reports"
                className="mt-3 inline-block text-sm font-semibold text-gold-500 hover:text-gold-400"
              >
                {t("viewReports")} →
              </Link>
            </Section>

            <Section title={t("latestAnnouncements")}>
              {data.announcements.length ? (
                <div className="space-y-3">
                  {data.announcements.map((a) => (
                    <article
                      key={a.id}
                      className="rounded-2xl border border-border bg-card p-5 shadow"
                    >
                      {a.category && (
                        <span className="rounded-full bg-crimson-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                          {a.category}
                        </span>
                      )}
                      <h3 className="mt-2 font-bold">{a.title}</h3>
                      {a.content && (
                        <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">
                          {a.content}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <EmptyState message={t("emptyAnnouncements")} />
              )}
            </Section>
          </>
        )}
      </QueryState>
    </>
  );
}

function DashboardMatchRow({ match }: { match: AuthMatch }) {
  const { t, lang } = useLanguage();
  const { data: me } = useQuery({ queryKey: ["auth-me"], queryFn: fetchMe });
  const scorable = match.status === "scheduled" || match.status === "live";
  const mine = match.scorer && me && match.scorer.scorerId === me.id;
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {match.tournamentName ?? ""}
          {match.round ? ` · ${match.round}` : ""}
        </p>
        <StatusBadge status={match.status} />
      </div>
      <p className="mt-2 font-bold">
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
        <span className="font-medium text-muted-foreground">
          {t("scorer")}:{" "}
        </span>
        {match.scorer
          ? mine
            ? t("lockActiveYou")
            : `${t("scoringLockedBy")} ${match.scorer.scorerName ?? ""}`
          : match.scorerStale
            ? t("lockStale")
            : t("noScorer")}
      </p>
      {scorable && (
        <Link
          href={`/moderator/live/${match.id}`}
          className="mt-3 inline-block rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500"
        >
          {t("openConsole")}
        </Link>
      )}
    </div>
  );
}

function ResultRow({ result }: { result: MatchResult }) {
  const { t } = useLanguage();
  const winnerName =
    result.winnerTeamId && result.winnerTeamId === result.teamA?.id
      ? result.teamA?.name
      : result.winnerTeamId && result.winnerTeamId === result.teamB?.id
        ? result.teamB?.name
        : null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3">
      <div className="min-w-0">
        <p className="truncate font-semibold">
          {result.teamA?.name ?? "—"}{" "}
          <span className="text-crimson-500">vs</span>{" "}
          {result.teamB?.name ?? "—"}
        </p>
        <p className="text-xs text-muted-foreground">
          {result.tournamentName ?? ""}
          {winnerName ? ` · ${t("winner")}: ${winnerName}` : ""}
        </p>
      </div>
      <StatusBadge status={result.status} />
    </div>
  );
}

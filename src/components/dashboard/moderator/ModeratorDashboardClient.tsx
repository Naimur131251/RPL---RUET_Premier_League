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
import { QueryState } from "../shared";
import { roleLabel } from "@/lib/roles";
import RplIcon from "@/components/icons/RplIcon";
import { Stagger, StaggerItem } from "@/components/motion/Reveal";
import { OpsHeader, OpsSection, OpsStat } from "../admin/ops-ui";
import { ReportStatusBadge } from "../report-ui";

/**
 * Moderator dashboard (Phase 10) — one aggregate call
 * (GET /moderator/dashboard): my assigned upcoming matches, every
 * live match with scorer state, my result pipeline counts, my open
 * reports and the latest announcements, plus quick actions into the
 * console, match management and the report form.
 */
export default function ModeratorDashboardClient() {
  const { t, lang } = useLanguage();
  const { data, isPending, error } = useQuery({
    queryKey: ["moderator-dashboard"],
    queryFn: getModeratorDashboard,
    refetchInterval: 30_000,
  });

  return (
    <>
      <OpsHeader
        icon="dashboard"
        eyebrow={roleLabel("moderator", lang)}
        title={t("dashboard")}
        subtitle={t("moderatorDashboardNote")}
      />

      <QueryState isPending={isPending} error={error}>
        {data && (
          <>
            <Stagger className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <StaggerItem>
                <OpsStat
                  icon="calendar"
                  href="/moderator/matches/manage"
                  label={t("assignedUpcoming")}
                  value={data.counts.assignedUpcoming}
                />
              </StaggerItem>
              <StaggerItem>
                <OpsStat
                  icon="radio"
                  href="/moderator/live"
                  label={t("liveNow")}
                  value={data.counts.liveNow}
                  alert={data.counts.liveNow > 0}
                />
              </StaggerItem>
              <StaggerItem>
                <OpsStat
                  icon="results"
                  href="/moderator/results"
                  label={t("pendingResults")}
                  value={data.myResults.pending}
                />
              </StaggerItem>
              <StaggerItem>
                <OpsStat
                  icon="flag"
                  href="/moderator/reports"
                  label={t("myOpenReports")}
                  value={data.myReports.open}
                />
              </StaggerItem>
            </Stagger>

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

            <OpsSection
              title={t("assignedMatchList")}
              icon="calendar"
              count={data.assignedMatches.length}
            >
              {data.assignedMatches.length ? (
                <div className="space-y-3">
                  {data.assignedMatches.map((m) => (
                    <DashboardMatchRow key={m.id} match={m} />
                  ))}
                </div>
              ) : (
                <EmptyState message={t("noMatches")} />
              )}
            </OpsSection>

            <OpsSection
              title={t("liveMatches")}
              icon="radio"
              count={data.liveMatches.length}
            >
              {data.liveMatches.length ? (
                <div className="space-y-3">
                  {data.liveMatches.map((m) => (
                    <DashboardMatchRow key={m.id} match={m} />
                  ))}
                </div>
              ) : (
                <EmptyState message={t("noMatches")} />
              )}
            </OpsSection>

            <OpsSection title={t("latestResults")} icon="results">
              {data.myResults.latest.length ? (
                <div className="space-y-2">
                  {data.myResults.latest.map((r) => (
                    <ResultRow key={r.id} result={r} />
                  ))}
                </div>
              ) : (
                <EmptyState message={t("emptyResults")} />
              )}
              <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span>
                  <span className="rpl-badge rpl-badge-green mr-1.5">
                    {t("status_verified")}
                  </span>
                  <span className="tabular-nums font-semibold text-foreground">
                    {data.myResults.verified}
                  </span>
                </span>
                <span>
                  <span className="rpl-badge rpl-badge-crimson mr-1.5">
                    {t("status_rejected")}
                  </span>
                  <span className="tabular-nums font-semibold text-foreground">
                    {data.myResults.rejected}
                  </span>
                </span>
              </p>
            </OpsSection>

            <OpsSection
              title={t("myReports")}
              icon="flag"
              count={data.myReports.open}
            >
              {data.myReports.latest.length ? (
                <div className="space-y-2">
                  {data.myReports.latest.map((r) => (
                    <div
                      key={r.id}
                      className="rpl-card flex flex-wrap items-center justify-between gap-2 px-4 py-3.5"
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
                className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-crimson-600 transition hover:text-crimson-500 dark:text-gold-400 dark:hover:text-gold-500"
              >
                {t("viewReports")}
                <RplIcon name="arrowRight" size={16} />
              </Link>
            </OpsSection>

            <OpsSection title={t("latestAnnouncements")} icon="megaphone">
              {data.announcements.length ? (
                <div className="space-y-3">
                  {data.announcements.map((a) => (
                    <article key={a.id} className="rpl-card rpl-card-pad">
                      {a.category && (
                        <span className="rpl-badge rpl-badge-crimson">
                          {a.category}
                        </span>
                      )}
                      <h3 className="mt-2 font-bold leading-tight">{a.title}</h3>
                      {a.content && (
                        <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                          {a.content}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <EmptyState message={t("emptyAnnouncements")} />
              )}
            </OpsSection>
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
    <div className="rpl-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="rpl-stat-label">
          {match.tournamentName ?? ""}
          {match.round ? ` · ${match.round}` : ""}
        </p>
        <StatusBadge status={match.status} />
      </div>
      <p className="mt-2 text-base font-bold leading-tight sm:text-lg">
        {match.teamA?.name ?? "—"}{" "}
        <span className="text-sm font-black tracking-wide text-crimson-600 dark:text-crimson-500">
          VS
        </span>{" "}
        {match.teamB?.name ?? "—"}
      </p>
      {match.status === "live" && match.liveScore && (
        <p className="mt-1.5 inline-flex flex-wrap items-center gap-2 rounded-xl bg-muted px-3 py-1.5 text-sm font-bold tabular-nums text-crimson-600 dark:text-gold-400">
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
          className="rpl-btn rpl-btn-primary mt-3"
        >
          <RplIcon name="radio" size={18} />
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
    <div className="rpl-card flex flex-wrap items-center justify-between gap-2 px-4 py-3.5">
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

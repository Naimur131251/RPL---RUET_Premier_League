"use client";

import Link from "next/link";
import RplIcon from "@/components/icons/RplIcon";
import { Reveal } from "@/components/motion/Reveal";
import { useQuery } from "@tanstack/react-query";
import { getMyApplication } from "@/lib/core-api";
import { fetchTournament } from "@/lib/public-api";
import MatchCard from "@/components/public/MatchCard";
import StandingsTable from "@/components/public/StandingsTable";
import { StatusBadge } from "@/components/public/TournamentCard";
import {
  EmptyState,
  NotFoundState,
} from "@/components/public/EmptyState";
import { DetailSkeleton } from "@/components/public/LoadingSkeleton";
import { PublicResultNotice } from "@/components/public/PublicResultNotice";
import { formatDate, scoreText } from "@/components/public/public-utils";
import { useLanguage } from "@/components/language/LanguageProvider";
import { Section } from "../shared";
import { ApplicationPanel } from "./CaptainTournamentsClient";

/**
 * Captain tournament details: the public details data (overview,
 * rules, participating teams, matches, verified results, standings)
 * plus the captain's own application status and the one-click Apply
 * action for their team (Modification Round 3).
 */
export default function CaptainTournamentDetailsClient({
  id,
}: {
  id: string;
}) {
  const { t, lang } = useLanguage();
  const { data: result, isPending } = useQuery({
    queryKey: ["public", "tournament", id],
    queryFn: () => fetchTournament(id),
  });
  const applicationQuery = useQuery({
    queryKey: ["my-application", id],
    queryFn: () => getMyApplication(id),
  });

  if (isPending) return <DetailSkeleton />;
  if (result?.kind === "not_found") return <NotFoundState />;
  if (!result || result.kind !== "ok") {
    return <PublicResultNotice result={result} />;
  }

  const { tournament, participatingTeams, matches, results, standings } =
    result.data;
  const application = applicationQuery.data?.application ?? null;

  return (
    <>
      <Link
        href="/captain/tournaments"
        className="rpl-btn rpl-btn-ghost -ml-3 px-3 text-crimson-500 hover:text-crimson-500"
      >
        <span className="inline-flex rotate-180">
          <RplIcon name="arrowRight" size={18} />
        </span>
        {t("backToTournaments")}
      </Link>
      <Reveal className="rpl-hero mt-3 p-5 sm:p-7">
        <div aria-hidden className="rpl-accent-rule absolute inset-x-0 top-0" />
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gold-400/15 text-gold-400 ring-1 ring-gold-400/30">
              <RplIcon name="trophy" size={22} />
            </span>
            <div className="min-w-0">
              <h1 className="text-2xl font-extrabold leading-snug text-white sm:text-3xl">
                {tournament.name}
              </h1>
              {tournament.category && (
                <p className="mt-1 text-sm font-semibold text-gold-400">
                  {tournament.category}
                </p>
              )}
            </div>
          </div>
          <StatusBadge status={tournament.status} />
        </div>
      </Reveal>

      <section className="rpl-card relative mt-5 overflow-hidden p-5 sm:p-6">
        <span
          aria-hidden
          className="absolute inset-x-0 top-0 h-[3px] bg-linear-to-r from-crimson-600 via-crimson-500 to-gold-400"
        />
        <h2 className="flex items-center gap-2.5 text-lg font-bold">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-crimson-600/10 text-crimson-500 dark:bg-gold-400/10 dark:text-gold-400">
            <RplIcon name="clipboard" size={18} />
          </span>
          {t("applicationStatus")}
        </h2>
        <div className="mt-2">
          <ApplicationPanel
            tournamentId={id}
            applicationsOpen={tournament.applicationsOpen}
            application={application}
          />
        </div>
      </section>

      <Section title={t("overview")} icon="info">
        <div className="rpl-card rpl-card-pad space-y-4 text-sm leading-relaxed">
          {tournament.description && <p>{tournament.description}</p>}
          <dl className="grid gap-2.5 min-[400px]:grid-cols-2">
            <div className="rounded-2xl border border-border bg-muted/40 px-4 py-3">
              <dt className="text-xs font-bold text-muted-foreground">{t("starts")}</dt>
              <dd className="mt-0.5 font-bold tabular-nums">
                {formatDate(tournament.startDate, lang)}
              </dd>
            </div>
            <div className="rounded-2xl border border-border bg-muted/40 px-4 py-3">
              <dt className="text-xs font-bold text-muted-foreground">{t("ends")}</dt>
              <dd className="mt-0.5 font-bold tabular-nums">
                {formatDate(tournament.endDate, lang)}
              </dd>
            </div>
            {tournament.format && (
              <div>
                <dt className="text-muted-foreground">{t("format")}</dt>
                <dd className="mt-0.5 font-bold tabular-nums">{tournament.format}</dd>
              </div>
            )}
            {tournament.maxTeams != null && (
              <div>
                <dt className="text-muted-foreground">{t("maxTeams")}</dt>
                <dd className="mt-0.5 font-bold tabular-nums">{tournament.maxTeams}</dd>
              </div>
            )}
            {tournament.registrationDeadline && (
              <div>
                <dt className="text-muted-foreground">
                  {t("registrationDeadline")}
                </dt>
                <dd className="mt-0.5 font-bold tabular-nums">
                  {formatDate(tournament.registrationDeadline, lang)}
                </dd>
              </div>
            )}
          </dl>
          {tournament.rules && (
            <div>
              <h3 className="font-semibold">{t("rules")}</h3>
              <p className="mt-1 whitespace-pre-line text-muted-foreground">
                {tournament.rules}
              </p>
            </div>
          )}
          {tournament.entryRequirements && (
            <div>
              <h3 className="font-semibold">{t("entryRequirements")}</h3>
              <p className="mt-1 whitespace-pre-line text-muted-foreground">
                {tournament.entryRequirements}
              </p>
            </div>
          )}
        </div>
      </Section>

      <Section title={`${t("participatingTeams")} (${participatingTeams.length})`} icon="shield">
        {participatingTeams.length ? (
          <div className="flex flex-wrap gap-2">
            {participatingTeams.map((team) => (
              <span
                key={team.id}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold shadow-[var(--shadow-card)]"
              >
                <span className="text-crimson-500 dark:text-gold-400">
                  <RplIcon name="shield" size={16} />
                </span>
                {team.name}
              </span>
            ))}
          </div>
        ) : (
          <EmptyState message={t("emptyTeams")} />
        )}
      </Section>

      <Section title={t("matches")} icon="calendar">
        {matches.length ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {matches.map((m) => (
              <MatchCard key={m.id} match={m} />
            ))}
          </div>
        ) : (
          <EmptyState message={t("emptyMatches")} />
        )}
      </Section>

      <Section title={t("results")} icon="results">
        {results.length ? (
          <div className="space-y-2">
            {results.map((r) => (
              <div
                key={r.matchId}
                className="rpl-card flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-3.5 sm:px-5"
              >
                <p className="flex min-w-0 items-center gap-2.5 font-bold leading-snug">
                  <span className="shrink-0 text-crimson-500 dark:text-gold-400">
                    <RplIcon name="results" size={18} />
                  </span>
                  <span className="min-w-0">
                    {r.teamA?.name ?? "—"}{" "}
                    <span className="text-crimson-500">vs</span>{" "}
                    {r.teamB?.name ?? "—"}
                  </span>
                </p>
                <p className="text-base font-black tabular-nums text-navy-950 dark:text-gold-400">
                  {scoreText(r.score)}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState message={t("emptyResults")} />
        )}
      </Section>

      <Section title={t("standings")} icon="standings">
        {standings.length ? (
          <StandingsTable rows={standings} />
        ) : (
          <EmptyState message={t("emptyStandings")} />
        )}
      </Section>
    </>
  );
}

"use client";

import Link from "next/link";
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
        className="text-sm font-semibold text-crimson-500 hover:underline"
      >
        ← {t("backToTournaments")}
      </Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-3xl font-extrabold">{tournament.name}</h1>
        <StatusBadge status={tournament.status} />
      </div>
      {tournament.category && (
        <p className="mt-1 font-medium text-crimson-500">
          {tournament.category}
        </p>
      )}

      <section className="mt-6 rounded-2xl border border-border bg-card p-6 shadow">
        <h2 className="text-lg font-bold">{t("applicationStatus")}</h2>
        <div className="mt-2">
          <ApplicationPanel
            tournamentId={id}
            applicationsOpen={tournament.applicationsOpen}
            application={application}
          />
        </div>
      </section>

      <Section title={t("overview")}>
        <div className="space-y-3 rounded-2xl border border-border bg-card p-6 text-sm shadow">
          {tournament.description && <p>{tournament.description}</p>}
          <dl className="grid gap-2 sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">{t("starts")}</dt>
              <dd className="font-medium">
                {formatDate(tournament.startDate, lang)}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t("ends")}</dt>
              <dd className="font-medium">
                {formatDate(tournament.endDate, lang)}
              </dd>
            </div>
            {tournament.format && (
              <div>
                <dt className="text-muted-foreground">{t("format")}</dt>
                <dd className="font-medium">{tournament.format}</dd>
              </div>
            )}
            {tournament.maxTeams != null && (
              <div>
                <dt className="text-muted-foreground">{t("maxTeams")}</dt>
                <dd className="font-medium">{tournament.maxTeams}</dd>
              </div>
            )}
            {tournament.registrationDeadline && (
              <div>
                <dt className="text-muted-foreground">
                  {t("registrationDeadline")}
                </dt>
                <dd className="font-medium">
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

      <Section title={`${t("participatingTeams")} (${participatingTeams.length})`}>
        {participatingTeams.length ? (
          <div className="flex flex-wrap gap-2">
            {participatingTeams.map((team) => (
              <span
                key={team.id}
                className="rounded-full border border-border bg-card px-3.5 py-1.5 text-sm font-medium"
              >
                {team.name}
              </span>
            ))}
          </div>
        ) : (
          <EmptyState message={t("emptyTeams")} />
        )}
      </Section>

      <Section title={t("matches")}>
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

      <Section title={t("results")}>
        {results.length ? (
          <div className="space-y-2">
            {results.map((r) => (
              <div
                key={r.matchId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3"
              >
                <p className="font-semibold">
                  {r.teamA?.name ?? "—"} <span className="text-crimson-500">vs</span>{" "}
                  {r.teamB?.name ?? "—"}
                </p>
                <p className="font-bold text-gold-500">{scoreText(r.score)}</p>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState message={t("emptyResults")} />
        )}
      </Section>

      <Section title={t("standings")}>
        {standings.length ? (
          <StandingsTable rows={standings} />
        ) : (
          <EmptyState message={t("emptyStandings")} />
        )}
      </Section>
    </>
  );
}

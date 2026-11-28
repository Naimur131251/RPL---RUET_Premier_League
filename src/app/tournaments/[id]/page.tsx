"use client";

import { Suspense, use } from "react";
import Link from "next/link";
import { ArrowLeft, Trophy, User } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import PublicShell from "@/components/public/PublicShell";
import MatchCard from "@/components/public/MatchCard";
import StandingsTable from "@/components/public/StandingsTable";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState, NotFoundState } from "@/components/public/EmptyState";
import { DetailSkeleton } from "@/components/public/LoadingSkeleton";
import {
  PublicResultNotice,
  SectionShell,
} from "@/components/public/PublicResultNotice";
import { fetchTournament } from "@/lib/public-api";
import { useLanguage } from "@/components/language/LanguageProvider";
import { formatDate, scoreText } from "@/components/public/public-utils";

function TournamentDetailsContent({ id }: { id: string }) {
  const { t, lang } = useLanguage();
  const { data: result, isPending } = useQuery({
    queryKey: ["public", "tournament", id],
    queryFn: () => fetchTournament(id),
  });

  if (isPending) return <DetailSkeleton />;
  if (result?.kind === "not_found") return <NotFoundState />;
  if (!result || result.kind !== "ok") {
    return <PublicResultNotice result={result} />;
  }

  const { tournament, registeredTeams, matches, results, standings } = result.data;

  return (
    <>
      <Link
        href="/tournaments"
        className="flex items-center gap-2 text-sm font-semibold text-crimson-500 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> {t("backToTournaments")}
      </Link>

      {tournament.bannerUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={tournament.bannerUrl}
          alt={tournament.name ?? ""}
          className="mt-4 h-52 w-full rounded-3xl object-cover"
        />
      ) : (
        <div className="mt-4 flex h-40 items-center justify-center rounded-3xl bg-gradient-to-br from-navy-950 via-navy-900 to-crimson-600">
          <Trophy className="h-14 w-14 text-gold-400" aria-hidden />
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">{tournament.name}</h1>
          {tournament.category && (
            <p className="mt-1 font-medium text-crimson-500">{tournament.category}</p>
          )}
        </div>
        <StatusBadge status={tournament.status} />
      </div>

      <SectionShell title={t("overview")}>
        <div className="rounded-2xl border border-border bg-card p-6 shadow">
          {tournament.description && (
            <p className="whitespace-pre-line text-sm leading-relaxed">
              {tournament.description}
            </p>
          )}
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-semibold text-muted-foreground">{t("starts")}</dt>
              <dd>{formatDate(tournament.startDate, lang)}</dd>
            </div>
            <div>
              <dt className="font-semibold text-muted-foreground">{t("ends")}</dt>
              <dd>{formatDate(tournament.endDate, lang)}</dd>
            </div>
            <div>
              <dt className="font-semibold text-muted-foreground">
                {t("registrationDeadline")}
              </dt>
              <dd>{formatDate(tournament.registrationDeadline, lang)}</dd>
            </div>
            <div>
              <dt className="font-semibold text-muted-foreground">{t("maxTeams")}</dt>
              <dd>{tournament.maxTeams ?? "—"}</dd>
            </div>
            {tournament.format && (
              <div>
                <dt className="font-semibold text-muted-foreground">{t("format")}</dt>
                <dd>{tournament.format}</dd>
              </div>
            )}
            <div>
              <dt className="font-semibold text-muted-foreground">
                {t("registrationStatus")}
              </dt>
              <dd>
                <StatusBadge status={tournament.registrationStatus} />
              </dd>
            </div>
          </dl>
          {tournament.rules && (
            <div className="mt-5">
              <h3 className="font-bold">{t("rules")}</h3>
              <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">
                {tournament.rules}
              </p>
            </div>
          )}
          {tournament.entryRequirements && (
            <div className="mt-5">
              <h3 className="font-bold">{t("entryRequirements")}</h3>
              <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">
                {tournament.entryRequirements}
              </p>
            </div>
          )}
        </div>
      </SectionShell>

      <SectionShell title={`${t("registeredTeams")} (${registeredTeams.length})`}>
        {registeredTeams.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {registeredTeams.map((team) => (
              <Link
                key={team.id}
                href={`/teams/${team.id}`}
                className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow transition hover:border-gold-400"
              >
                {team.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={team.logoUrl}
                    alt={team.name ?? ""}
                    className="h-11 w-11 rounded-lg object-cover"
                  />
                ) : (
                  <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-navy-900 text-xs font-bold text-gold-400">
                    {(team.name ?? "?").slice(0, 2).toUpperCase()}
                  </span>
                )}
                <span>
                  <span className="block font-semibold">{team.name}</span>
                  {team.captainName && (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <User className="h-3 w-3" aria-hidden /> {t("captain")}:{" "}
                      {team.captainName}
                    </span>
                  )}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState message={t("emptyTeams")} />
        )}
      </SectionShell>

      <SectionShell title={t("matches")}>
        {matches.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2">
            {matches.map((match) => (
              <MatchCard key={match.id} match={match} />
            ))}
          </div>
        ) : (
          <EmptyState message={t("emptyMatches")} />
        )}
      </SectionShell>

      <SectionShell title={t("results")}>
        {results.length > 0 ? (
          <div className="space-y-3">
            {results.map((r) => (
              <Link
                key={r.matchId}
                href={`/matches/${r.matchId}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-4 shadow transition hover:border-gold-400"
              >
                <span className="font-semibold">
                  {r.teamA?.name ?? "—"} vs {r.teamB?.name ?? "—"}
                </span>
                <span className="font-bold text-gold-500">{scoreText(r.score)}</span>
                <span className="text-xs text-muted-foreground">
                  {formatDate(r.date, lang)}
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState message={t("emptyResults")} />
        )}
      </SectionShell>

      <SectionShell title={t("standings")}>
        {standings.length > 0 ? (
          <StandingsTable rows={standings} />
        ) : (
          <EmptyState message={t("emptyStandings")} />
        )}
      </SectionShell>
    </>
  );
}

function ParamsContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <TournamentDetailsContent id={id} />;
}

export default function TournamentDetailsPage({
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

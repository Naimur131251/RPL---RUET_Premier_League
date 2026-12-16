"use client";

import { Suspense, use } from "react";
import Link from "next/link";
import RplIcon from "@/components/icons/RplIcon";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/Reveal";
import { BackLink } from "@/components/public/PublicUi";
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

  const { tournament, participatingTeams, matches, results, standings } = result.data;

  return (
    <>
<BackLink href="/tournaments" label={t("backToTournaments")} />

      {tournament.bannerUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={tournament.bannerUrl}
          alt={tournament.name ?? ""}
          className="mt-2 h-52 w-full rounded-(--radius-card) border border-border object-cover sm:h-64 lg:h-80"
        />
      ) : (
        <div className="rpl-hero mt-2 flex h-44 items-center justify-center sm:h-56">
          <div className="rpl-accent-rule absolute inset-x-0 top-0" aria-hidden />
          <span className="flex h-20 w-20 items-center justify-center rounded-3xl border border-gold-400/40 bg-navy-950/60 text-gold-400">
            <RplIcon name="trophy" size={40} />
          </span>
        </div>
      )}

      <Reveal>
        <div className="mt-6 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="rpl-title wrap-break-words">{tournament.name}</h1>
            {tournament.category && (
              <p className="mt-2">
                <span className="rpl-badge rpl-badge-gold">
                  <RplIcon name="star" size={16} />
                  {tournament.category}
                </span>
              </p>
            )}
          </div>
          <StatusBadge status={tournament.status} className="shrink-0" />
        </div>
        <div className="rpl-accent-rule mt-4 w-24 rounded-full" aria-hidden />
      </Reveal>

      <SectionShell title={t("overview")}>
        <div className="rpl-card rpl-card-pad">
          {tournament.description && (
            <p className="whitespace-pre-line text-sm leading-relaxed">
              {tournament.description}
            </p>
          )}
          <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-2xl border border-border bg-muted/60 px-4 py-3">
              <dt className="text-xs font-bold text-muted-foreground">{t("starts")}</dt>
              <dd className="mt-1 font-bold tabular-nums">{formatDate(tournament.startDate, lang)}</dd>
            </div>
            <div className="rounded-2xl border border-border bg-muted/60 px-4 py-3">
              <dt className="text-xs font-bold text-muted-foreground">{t("ends")}</dt>
              <dd className="mt-1 font-bold tabular-nums">{formatDate(tournament.endDate, lang)}</dd>
            </div>
            <div className="rounded-2xl border border-border bg-muted/60 px-4 py-3">
              <dt className="text-xs font-bold text-muted-foreground">
                {t("registrationDeadline")}
              </dt>
              <dd className="mt-1 font-bold tabular-nums">{formatDate(tournament.registrationDeadline, lang)}</dd>
            </div>
            <div className="rounded-2xl border border-border bg-muted/60 px-4 py-3">
              <dt className="text-xs font-bold text-muted-foreground">{t("maxTeams")}</dt>
              <dd className="mt-1 font-bold tabular-nums">{tournament.maxTeams ?? "—"}</dd>
            </div>
            {tournament.format && (
              <div className="rounded-2xl border border-border bg-muted/60 px-4 py-3">
                <dt className="text-xs font-bold text-muted-foreground">{t("format")}</dt>
                <dd className="mt-1 font-bold">{tournament.format}</dd>
              </div>
            )}
            <div className="rounded-2xl border border-border bg-muted/60 px-4 py-3">
              <dt className="text-xs font-bold text-muted-foreground">
                {t("registrationStatus")}
              </dt>
              <dd className="mt-1.5">
                <StatusBadge status={tournament.registrationStatus} />
              </dd>
            </div>
          </dl>
          {tournament.rules && (
            <div className="mt-5">
              <h3 className="text-base font-bold">{t("rules")}</h3>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                {tournament.rules}
              </p>
            </div>
          )}
          {tournament.entryRequirements && (
            <div className="mt-5">
              <h3 className="text-base font-bold">{t("entryRequirements")}</h3>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                {tournament.entryRequirements}
              </p>
            </div>
          )}
        </div>
      </SectionShell>

      <SectionShell title={`${t("participatingTeams")} (${participatingTeams.length})`}>
        {participatingTeams.length > 0 ? (
          <Stagger className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {participatingTeams.map((team, i) => {
              const card = (
              <Link
                href={`/teams/${team.id}`}
                className="rpl-card rpl-card-hover flex h-full min-h-11 items-center gap-3 p-4"
              >
                {team.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={team.logoUrl}
                    alt={team.name ?? ""}
                    className="h-11 w-11 shrink-0 rounded-xl border border-border object-cover"
                  />
                ) : (
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-xs font-extrabold text-gold-400 ring-1 ring-navy-700">
                    {(team.name ?? "?").slice(0, 2).toUpperCase()}
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block truncate font-bold">{team.name}</span>
                </span>
                <span className="ml-auto shrink-0 text-muted-foreground">
                  <RplIcon name="chevronRight" size={18} />
                </span>
              </Link>
              );
              return i < 12 ? (
                <StaggerItem key={team.id} className="h-full">{card}</StaggerItem>
              ) : (
                <div key={team.id} className="h-full">{card}</div>
              );
            })}
          </Stagger>
        ) : (
          <EmptyState message={t("emptyTeams")} />
        )}
      </SectionShell>

      <SectionShell title={t("matches")}>
        {matches.length > 0 ? (
          <Stagger className="grid gap-4 sm:gap-5 md:grid-cols-2">
            {matches.map((match, i) =>
              i < 12 ? (
                <StaggerItem key={match.id} className="h-full">
                  <MatchCard match={match} />
                </StaggerItem>
              ) : (
                <div key={match.id} className="h-full">
                  <MatchCard match={match} />
                </div>
              ),
            )}
          </Stagger>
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
                className="rpl-card rpl-card-hover flex min-h-11 flex-wrap items-center justify-between gap-2 px-4 py-3.5 sm:px-5"
              >
                <span className="min-w-0 font-bold wrap-break-words">
                  {r.teamA?.name ?? "—"} <span className="font-normal text-muted-foreground">vs</span> {r.teamB?.name ?? "—"}
                </span>
                <span className="font-black tabular-nums text-crimson-600 dark:text-gold-400">{scoreText(r.score)}</span>
                <span className="text-xs text-muted-foreground tabular-nums">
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

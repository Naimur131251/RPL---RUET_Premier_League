"use client";

import { Suspense, use, useState } from "react";
import Link from "next/link";
import RplIcon from "@/components/icons/RplIcon";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/Reveal";
import { BackLink, CaptainBadge } from "@/components/public/PublicUi";
import { useQuery } from "@tanstack/react-query";
import PublicShell from "@/components/public/PublicShell";
import MatchCard from "@/components/public/MatchCard";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState, NotFoundState } from "@/components/public/EmptyState";
import { DetailSkeleton } from "@/components/public/LoadingSkeleton";
import {
  PublicResultNotice,
  SectionShell,
} from "@/components/public/PublicResultNotice";
import { fetchTeam } from "@/lib/public-api";
import PlayerCard, {
  PlayerSortControl,
  sortPlayers,
  type PlayerSort,
} from "@/components/team/PlayerCard";
import { useLanguage } from "@/components/language/LanguageProvider";

function TeamDetailsContent({ id }: { id: string }) {
  const { t } = useLanguage();
  const [rosterSort, setRosterSort] = useState<PlayerSort>("name");
  const { data: result, isPending } = useQuery({
    queryKey: ["public", "team", id],
    queryFn: () => fetchTeam(id),
  });

  if (isPending) return <DetailSkeleton />;
  if (result?.kind === "not_found") return <NotFoundState />;
  if (!result || result.kind !== "ok") {
    return <PublicResultNotice result={result} />;
  }

  const { team, roster, participation, matchHistory, stats } = result.data;

  // Captain pinning/badge: match by captainId. Older server builds
  // did not send captainId on the public team response, so fall
  // back to the captain name only when the id is absent.
  const isCaptainPlayer = (player: (typeof roster)[number]) =>
    team.captainId
      ? Boolean(player.id) && player.id === team.captainId
      : Boolean(team.captainName) && player.name === team.captainName;

  return (
    <>
<BackLink href="/teams" label={t("backToTeams")} />

      <Reveal>
        <div className="rpl-card mt-2 flex flex-wrap items-center gap-5 p-5 sm:p-6 lg:p-8">
        {team.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={team.logoUrl}
            alt={team.name ?? ""}
            className="h-20 w-20 shrink-0 rounded-3xl border border-border object-cover sm:h-24 sm:w-24"
          />
        ) : (
          <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl bg-navy-900 text-gold-400 ring-1 ring-navy-700 sm:h-24 sm:w-24">
            <RplIcon name="shield" size={40} />
          </span>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="rpl-title wrap-break-word">{team.name}</h1>
            <StatusBadge status={team.status} />
          </div>
          {team.captainName && (
            <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-muted-foreground">
              <RplIcon name="user" size={16} /> {t("captain")}:{" "}
              <span className="font-semibold text-foreground">{team.captainName}</span>
              <CaptainBadge />
            </p>
          )}
          {team.description && (
            <p className="mt-2 max-w-2xl whitespace-pre-line text-sm text-muted-foreground">
              {team.description}
            </p>
          )}
        </div>
        <dl className="grid w-full grid-cols-3 gap-3 text-center sm:ml-auto sm:w-auto sm:gap-4">
          {[
            { label: t("played"), value: stats.played },
            { label: t("wins"), value: stats.wins },
            { label: t("losses"), value: stats.losses },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl border border-border bg-muted/60 px-3 py-3 sm:px-5">
              <dd className="text-2xl font-black tabular-nums text-crimson-600 dark:text-gold-400">{s.value}</dd>
              <dt className="mt-0.5 text-xs leading-snug font-semibold text-muted-foreground">{s.label}</dt>
            </div>
          ))}
        </dl>
        </div>
      </Reveal>

      <SectionShell
        title={`${t("roster")} (${roster.length})`}
        action={
          roster.length > 1 ? (
            <PlayerSortControl
              id="public-roster-sort"
              value={rosterSort}
              onChange={setRosterSort}
            />
          ) : undefined
        }
      >
        {roster.length > 0 ? (
          <Stagger className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {sortPlayers(roster, rosterSort, isCaptainPlayer).map(
              (player, i) => {
                const card = (
                  <PlayerCard
                    player={player}
                    isCaptain={isCaptainPlayer(player)}
                    href={player.id ? `/players/${player.id}` : undefined}
                  />
                );
                return i < 12 ? (
                  <StaggerItem
                    key={player.id ?? `${player.name}-${i}`}
                    className="h-full"
                  >
                    {card}
                  </StaggerItem>
                ) : (
                  <div key={player.id ?? `${player.name}-${i}`} className="h-full">
                    {card}
                  </div>
                );
              },
            )}
          </Stagger>
        ) : (
          <EmptyState message={t("emptyRoster")} />
        )}
      </SectionShell>

      <SectionShell title={t("tournamentParticipation")}>
        {participation.length > 0 ? (
          <div className="space-y-3">
            {participation.map((p, i) => (
              <Link
                key={`${p.tournamentId}-${i}`}
                href={`/tournaments/${p.tournamentId}`}
                className="rpl-card rpl-card-hover flex min-h-11 flex-wrap items-center justify-between gap-2 px-4 py-3.5 sm:px-5"
              >
                <span className="min-w-0 font-bold wrap-break-word">{p.tournamentName ?? "—"}</span>
                <StatusBadge status={p.tournamentStatus} />
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState message={t("emptyTournaments")} />
        )}
      </SectionShell>

      <SectionShell title={t("matchHistory")}>
        {matchHistory.length > 0 ? (
          <Stagger className="grid gap-4 sm:gap-5 md:grid-cols-2">
            {matchHistory.map((match, i) =>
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
    </>
  );
}

function ParamsContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <TeamDetailsContent id={id} />;
}

export default function TeamDetailsPage({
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

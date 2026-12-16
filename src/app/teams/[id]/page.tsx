"use client";

import { Suspense, use } from "react";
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
import { useLanguage } from "@/components/language/LanguageProvider";

function TeamDetailsContent({ id }: { id: string }) {
  const { t } = useLanguage();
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
            <h1 className="rpl-title wrap-break-words">{team.name}</h1>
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

      <SectionShell title={`${t("roster")} (${roster.length})`}>
        {roster.length > 0 ? (
          <Stagger className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {roster.map((player, i) => {
              const isCaptain =
                Boolean(player.id) && player.id === team.captainId;
              const inner = (
                <>
                  {player.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={player.image}
                      alt={player.name ?? ""}
                      className="h-11 w-11 shrink-0 rounded-full border border-border object-cover"
                    />
                  ) : (
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-extrabold text-gold-400 ring-1 ring-navy-700">
                      {(player.name ?? "?").slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <span>
                    <span className="flex flex-wrap items-center gap-2 font-bold">
                      <span className="min-w-0 wrap-break-words">{player.name}</span>
                      {isCaptain && <CaptainBadge />}
                    </span>
                    {player.position && (
                      <span className="block text-xs text-muted-foreground">
                        {t("position")}: {player.position}
                      </span>
                    )}
                  </span>
                </>
              );
              const cardClass =
                "rpl-card flex h-full min-h-11 items-center gap-3 p-4";
              const card = player.id ? (
                <Link
                  href={`/players/${player.id}`}
                  className={`${cardClass} rpl-card-hover`}
                >
                  {inner}
                </Link>
              ) : (
                <div className={cardClass}>{inner}</div>
              );
              return i < 12 ? (
                <StaggerItem key={player.id ?? `${player.name}-${i}`} className="h-full">
                  {card}
                </StaggerItem>
              ) : (
                <div key={player.id ?? `${player.name}-${i}`} className="h-full">
                  {card}
                </div>
              );
            })}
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
                <span className="min-w-0 font-bold wrap-break-words">{p.tournamentName ?? "—"}</span>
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

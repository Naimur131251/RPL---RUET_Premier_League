"use client";

import { Suspense, use } from "react";
import Link from "next/link";
import { ArrowLeft, Shield, User } from "lucide-react";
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
      <Link
        href="/teams"
        className="flex items-center gap-2 text-sm font-semibold text-crimson-500 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> {t("backToTeams")}
      </Link>

      <div className="mt-6 flex flex-wrap items-center gap-5 rounded-3xl border border-border bg-card p-6 shadow">
        {team.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={team.logoUrl}
            alt={team.name ?? ""}
            className="h-20 w-20 rounded-2xl object-cover"
          />
        ) : (
          <span className="flex h-20 w-20 items-center justify-center rounded-2xl bg-navy-900 text-gold-400">
            <Shield className="h-10 w-10" aria-hidden />
          </span>
        )}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-extrabold">{team.name}</h1>
            <StatusBadge status={team.status} />
          </div>
          {team.captainName && (
            <p className="mt-1 flex items-center gap-1.5 text-muted-foreground">
              <User className="h-4 w-4" aria-hidden /> {t("captain")}:{" "}
              {team.captainName}
            </p>
          )}
          {team.description && (
            <p className="mt-2 max-w-2xl whitespace-pre-line text-sm text-muted-foreground">
              {team.description}
            </p>
          )}
        </div>
        <dl className="ml-auto grid grid-cols-3 gap-4 text-center">
          {[
            { label: t("played"), value: stats.played },
            { label: t("wins"), value: stats.wins },
            { label: t("losses"), value: stats.losses },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl bg-card-elevated px-4 py-3">
              <dd className="text-2xl font-extrabold text-gold-500">{s.value}</dd>
              <dt className="text-xs font-medium text-muted-foreground">{s.label}</dt>
            </div>
          ))}
        </dl>
      </div>

      <SectionShell title={`${t("roster")} (${roster.length})`}>
        {roster.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
                      className="h-11 w-11 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-gold-400">
                      {(player.name ?? "?").slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <span>
                    <span className="flex items-center gap-2 font-semibold">
                      {player.name}
                      {isCaptain && (
                        <span className="rounded-full bg-gold-400 px-1.5 py-0.5 text-[10px] font-bold text-navy-950">
                          (C)
                        </span>
                      )}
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
                "flex items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow";
              return player.id ? (
                <Link
                  key={player.id}
                  href={`/players/${player.id}`}
                  className={`${cardClass} transition hover:border-gold-400`}
                >
                  {inner}
                </Link>
              ) : (
                <div key={`${player.name}-${i}`} className={cardClass}>
                  {inner}
                </div>
              );
            })}
          </div>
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
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-4 shadow transition hover:border-gold-400"
              >
                <span className="font-semibold">{p.tournamentName ?? "—"}</span>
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
          <div className="grid gap-4 md:grid-cols-2">
            {matchHistory.map((match) => (
              <MatchCard key={match.id} match={match} />
            ))}
          </div>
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

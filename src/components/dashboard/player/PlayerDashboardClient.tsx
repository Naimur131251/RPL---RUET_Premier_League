"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { getPlayerDashboard } from "@/lib/core-api";
import MatchCard from "@/components/public/MatchCard";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { useLanguage } from "@/components/language/LanguageProvider";
import {
  PageTitle,
  QueryState,
  ResultsList,
  Section,
  StatCard,
} from "../shared";

/**
 * Player home (Phase 7) — one GET /player/dashboard aggregate:
 * identity card, own team card, current tournament, ranking row,
 * upcoming matches, recent verified results, announcements. A
 * player without a team sees the Bangla empty state; the player
 * cannot pick a team themselves (a captain or admin adds them).
 */
export default function PlayerDashboardClient() {
  const { t } = useLanguage();
  const { data, isPending, error } = useQuery({
    queryKey: ["player-dashboard"],
    queryFn: getPlayerDashboard,
  });

  return (
    <>
      <PageTitle>{t("playerDashboard")}</PageTitle>
      <QueryState isPending={isPending} error={error}>
        {data && (
          <>
            {/* Identity + team card */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
              <div className="flex items-center gap-4">
                {data.player.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={data.player.image}
                    alt={data.player.name ?? ""}
                    className="h-20 w-20 shrink-0 rounded-2xl border-2 border-border/80 object-cover shadow-sm"
                  />
                ) : (
                  <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-2 border-gold-400/30 bg-navy-900 text-xl font-bold text-gold-400 shadow-sm">
                    {(data.player.name ?? "?").slice(0, 2).toUpperCase()}
                  </span>
                )}

                <div className="min-w-0">
                  <p className="text-xl font-extrabold">{data.player.name}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {data.player.position ?? "—"} ·{" "}
                    {data.player.roles.join(", ")}
                  </p>
                </div>
              </div>

              {data.team && (
                <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-card-elevated px-4 py-2.5">
                  {data.team.logoUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={data.team.logoUrl}
                      alt={data.team.name ?? ""}
                      className="h-10 w-10 shrink-0 rounded-xl object-cover"
                    />
                  )}
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {t("myTeam")}
                    </p>
                    <p className="font-bold">{data.team.name}</p>
                  </div>
                  <div className="ml-2">
                    <StatusBadge status={data.team.status} />
                  </div>
                </div>
              )}
            </div>

            {data.team === null && (
              <div className="mt-5">
                <EmptyState message={t("noTeamText")} />
              </div>
            )}

            <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Link
                href="/player/tournaments"
                className="block rounded-2xl transition hover:scale-[1.01] [&>div]:transition [&>div]:hover:border-gold-400"
              >
                <StatCard
                  label={t("currentTournament")}
                  value={
                    <span className="text-base">
                      {data.currentTournament?.name ?? "—"}
                    </span>
                  }
                />
              </Link>

              <Link
                href="/player/standings"
                className="block rounded-2xl transition hover:scale-[1.01] [&>div]:transition [&>div]:hover:border-gold-400"
              >
                <StatCard
                  label={t("teamRanking")}
                  value={
                    data.teamStanding
                      ? `${data.teamStanding.row.points} ${t("points")}`
                      : "—"
                  }
                />
              </Link>

              <Link
                href="/player/matches"
                className="block rounded-2xl transition hover:scale-[1.01] [&>div]:transition [&>div]:hover:border-gold-400"
              >
                <StatCard
                  label={t("upcomingMatches")}
                  value={data.upcomingMatches.length}
                />
              </Link>

              <Link
                href="/player/matches"
                className="block rounded-2xl transition hover:scale-[1.01] [&>div]:transition [&>div]:hover:border-gold-400"
              >
                <StatCard
                  label={t("latestResults")}
                  value={data.recentResults.length}
                />
              </Link>
            </div>

            {/* <Section title={t("quickActions")}>
              <div className="flex flex-wrap gap-2">
                {[
                  ["/player/team", t("myTeam")],
                  ["/player/tournaments", t("tournaments")],
                  ["/player/matches", t("viewMatches")],
                  ["/player/standings", t("viewStandings")],
                  ["/player/profile", t("profile")],
                ].map(([href, label]) => (
                  <Link
                    key={href}
                    href={href}
                    className="rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold transition hover:border-gold-400"
                  >
                    {label}
                  </Link>
                ))}
              </div>
            </Section> */}

            <Section title={t("upcomingMatches")}>
              {data.upcomingMatches.length ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {data.upcomingMatches.map((m) => (
                    <MatchCard key={m.id} match={m} />
                  ))}
                </div>
              ) : (
                <EmptyState message={t("emptyMatches")} />
              )}
            </Section>

            <Section title={t("latestResults")}>
              <ResultsList results={data.recentResults} />
            </Section>

            <Section title={t("latestAnnouncements")}>
              {data.announcements.length ? (
                <div className="space-y-2">
                  {data.announcements.map((a) => (
                    <div
                      key={a.id}
                      className="rounded-xl border border-border bg-card px-4 py-3"
                    >
                      <p className="font-semibold">{a.title}</p>
                      {a.content && (
                        <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
                          {a.content}
                        </p>
                      )}
                    </div>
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

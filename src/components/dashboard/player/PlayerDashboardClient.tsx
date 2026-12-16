"use client";

import Link from "next/link";
import RplIcon from "@/components/icons/RplIcon";
import { Stagger, StaggerItem } from "@/components/motion/Reveal";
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
            {/* Light banner bg self-contained here; dark: exact navy. */}
            <div className="rpl-hero mt-6 flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6 border-[#dbe4ef] dark:border-navy-700 bg-[radial-gradient(120%_160%_at_100%_0%,rgb(225_29_72/0.14)_0%,transparent_55%),radial-gradient(90%_140%_at_0%_100%,rgb(250_204_21/0.28)_0%,transparent_50%),radial-gradient(80%_120%_at_85%_110%,rgb(15_37_71/0.1)_0%,transparent_55%),linear-gradient(135deg,#ffffff_0%,#eef3fa_55%,#e3ebf6_100%)] dark:bg-[radial-gradient(120%_160%_at_100%_0%,rgb(225_29_72/0.28)_0%,transparent_55%),radial-gradient(90%_140%_at_0%_100%,rgb(250_204_21/0.14)_0%,transparent_50%),linear-gradient(135deg,#0f2547_0%,#0a1931_70%)]">
              <div aria-hidden className="rpl-accent-rule absolute inset-x-0 top-0" />
              <div className="flex items-center gap-4">
                {data.player.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={data.player.image}
                    alt={data.player.name ?? ""}
                    className="h-16 w-16 shrink-0 rounded-2xl border-2 border-gold-400/50 object-cover shadow-(--shadow-card) min-[400px]:h-20 min-[400px]:w-20"
                  />
                ) : (
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-gold-400/40 bg-navy-900 text-xl font-black text-gold-400 min-[400px]:h-20 min-[400px]:w-20">
                    {(data.player.name ?? "?").slice(0, 2).toUpperCase()}
                  </span>
                )}

                <div className="min-w-0">
                  <p className="text-xl font-extrabold leading-snug text-navy-950 sm:text-2xl dark:text-white">
                    {data.player.name}
                  </p>
                  <p className="mt-0.5 text-sm text-muted-foreground dark:text-white/70">
                    {data.player.position ?? "—"} ·{" "}
                    {data.player.roles.join(", ")}
                  </p>
                </div>
              </div>

              {data.team && (
                <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-navy-950/10 bg-white/60 px-4 py-3 dark:border-white/15 dark:bg-white/10">
                  {data.team.logoUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={data.team.logoUrl}
                      alt={data.team.name ?? ""}
                      className="h-11 w-11 shrink-0 rounded-xl object-cover ring-1 ring-navy-950/10 dark:ring-white/20"
                    />
                  )}
                  <div>
                    <p className="flex items-center gap-1 text-xs font-bold text-[#b45309] dark:text-gold-400">
                      <RplIcon name="shield" size={16} />
                      {t("myTeam")}
                    </p>
                    <p className="font-bold leading-snug text-navy-950 dark:text-white">
                      {data.team.name}
                    </p>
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

            <Stagger className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <StaggerItem className="min-w-0">
              <Link href="/player/tournaments" className="block h-full rounded-[20px]">
                <StatCard
                  icon="trophy"
                  interactive
                  label={t("currentTournament")}
                  value={
                    <span className="text-base">
                      {data.currentTournament?.name ?? "—"}
                    </span>
                  }
                />
              </Link>
              </StaggerItem>

              <StaggerItem className="min-w-0">
              <Link href="/player/standings" className="block h-full rounded-[20px]">
                <StatCard
                  icon="standings"
                  interactive
                  label={t("teamRanking")}
                  value={
                    data.teamStanding
                      ? `${data.teamStanding.row.points} ${t("points")}`
                      : "—"
                  }
                />
              </Link>
              </StaggerItem>

              <StaggerItem className="min-w-0">
              <Link href="/player/matches" className="block h-full rounded-[20px]">
                <StatCard
                  icon="calendar"
                  interactive
                  label={t("upcomingMatches")}
                  value={data.upcomingMatches.length}
                />
              </Link>
              </StaggerItem>

              <StaggerItem className="min-w-0">
              <Link href="/player/matches" className="block h-full rounded-[20px]">
                <StatCard
                  icon="results"
                  interactive
                  label={t("latestResults")}
                  value={data.recentResults.length}
                />
              </Link>
              </StaggerItem>
            </Stagger>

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

            <Section title={t("upcomingMatches")} icon="calendar">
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

            <Section title={t("latestResults")} icon="results">
              <ResultsList results={data.recentResults} />
            </Section>

            <Section title={t("latestAnnouncements")} icon="megaphone">
              {data.announcements.length ? (
                <div className="space-y-2">
                  {data.announcements.map((a) => (
                    <div key={a.id} className="rpl-card px-4 py-3.5 sm:px-5">
                      <p className="flex items-start gap-2.5 font-bold leading-snug">
                        <span className="mt-0.5 shrink-0 text-crimson-500 dark:text-gold-400">
                          <RplIcon name="megaphone" size={16} />
                        </span>
                        <span className="min-w-0">{a.title}</span>
                      </p>
                      {a.content && (
                        <p className="mt-1 line-clamp-2 pl-6.5 text-sm leading-relaxed text-muted-foreground">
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

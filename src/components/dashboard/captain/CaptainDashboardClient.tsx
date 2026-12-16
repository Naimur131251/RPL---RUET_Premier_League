"use client";

import Link from "next/link";
import RplIcon from "@/components/icons/RplIcon";
import { Stagger, StaggerItem } from "@/components/motion/Reveal";
import { useQuery } from "@tanstack/react-query";
import { getCaptainDashboard } from "@/lib/core-api";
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
 * Captain home (Phase 7) — one GET /captain/dashboard aggregate:
 * team card, squad/pending stats, upcoming matches, recent verified
 * results, announcements, quick actions. A captain with no team yet
 * sees the dedicated Bangla state (an admin assigns captains to
 * teams; nothing is faked in the meantime).
 */
export default function CaptainDashboardClient() {
  const { t } = useLanguage();
  const { data, isPending, error } = useQuery({
    queryKey: ["captain-dashboard"],
    queryFn: getCaptainDashboard,
    // Pack 18: counts must match squad/team pages — never serve a
    // stale cached aggregate on mount.
    staleTime: 0,
  });

  return (
    <>
      <PageTitle>{t("captainDashboard")}</PageTitle>
      <QueryState isPending={isPending} error={error}>
        {data &&
          (data.team === null ? (
            <div className="rpl-empty mt-6">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-crimson-600/10 text-crimson-500 dark:bg-gold-400/10 dark:text-gold-400">
                <RplIcon name="shield" size={28} />
              </span>
              <p className="text-lg font-bold text-foreground">
                {t("noTeamAssignedTitle")}
              </p>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                {t("noTeamAssignedText")}
              </p>
            </div>
          ) : (
            <>
              {/* Team card */}
              {/* Light banner bg self-contained here; dark: exact navy. */}
              <div className="rpl-hero mt-6 flex flex-wrap items-center gap-4 p-5 sm:p-6 border-[#dbe4ef] dark:border-navy-700 bg-[radial-gradient(120%_160%_at_100%_0%,rgb(225_29_72/0.14)_0%,transparent_55%),radial-gradient(90%_140%_at_0%_100%,rgb(250_204_21/0.28)_0%,transparent_50%),radial-gradient(80%_120%_at_85%_110%,rgb(15_37_71/0.1)_0%,transparent_55%),linear-gradient(135deg,#ffffff_0%,#eef3fa_55%,#e3ebf6_100%)] dark:bg-[radial-gradient(120%_160%_at_100%_0%,rgb(225_29_72/0.28)_0%,transparent_55%),radial-gradient(90%_140%_at_0%_100%,rgb(250_204_21/0.14)_0%,transparent_50%),linear-gradient(135deg,#0f2547_0%,#0a1931_70%)]">
                <div aria-hidden className="rpl-accent-rule absolute inset-x-0 top-0" />
                {data.team.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={data.team.logoUrl}
                    alt={data.team.name ?? ""}
                    className="h-16 w-16 shrink-0 rounded-2xl border-2 border-gold-400/50 object-cover min-[400px]:h-20 min-[400px]:w-20"
                  />
                ) : (
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-gold-400/40 bg-navy-900 text-xl font-black text-gold-400 min-[400px]:h-20 min-[400px]:w-20">
                    {(data.team.name ?? "?").slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-extrabold leading-snug text-navy-950 sm:text-2xl dark:text-white">
                      {data.team.name}
                    </h2>
                    <StatusBadge status={data.team.status} />
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground dark:text-white/70">
                    <span className="text-[#b45309] dark:text-gold-400">
                      <RplIcon name="award" size={16} />
                    </span>
                    {t("captain")}:{" "}
                    <span className="font-semibold text-navy-950 dark:text-white">
                      {data.team.captainName ?? "—"}
                    </span>
                  </p>
                </div>
              </div>

              <Stagger className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                <StaggerItem className="min-w-0">
                <Link href="/captain/squad" className="block h-full rounded-[20px]">
                  <StatCard
                    icon="users"
                    interactive
                    label={t("squadCount")}
                    value={data.squadCount}
                  />
                </Link>
                </StaggerItem>

                <StaggerItem className="min-w-0">
                <Link href="/captain/tournaments" className="block h-full rounded-[20px]">
                  <StatCard
                    icon="clipboard"
                    interactive
                    label={t("pendingApplications")}
                    value={
                      data.applications.filter((a) => a.status === "pending")
                        .length
                    }
                  />
                </Link>
                </StaggerItem>

                <StaggerItem className="min-w-0">
                <Link href="/captain/matches" className="block h-full rounded-[20px]">
                  <StatCard
                    icon="calendar"
                    interactive
                    label={t("upcomingMatches")}
                    value={data.upcomingMatches.length}
                  />
                </Link>
                </StaggerItem>

                <StaggerItem className="min-w-0">
                <Link href="/captain/standings" className="block h-full rounded-[20px]">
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
              </Stagger>

              {/* <Section title={t("quickActions")}>
                <div className="flex flex-wrap gap-2">
                  {[
                    ["/captain/team", t("editTeam")],
                    ["/captain/squad", t("manageSquad")],
                    ["/captain/tournaments", t("applyToTournament")],
                    ["/captain/matches", t("viewMatches")],
                    ["/captain/standings", t("viewStandings")],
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

              <Section title={t("applications")} icon="clipboard">
                {data.applications.length ? (
                  <div className="space-y-2">
                    {data.applications.map((a) => (
                      <div
                        key={a.id}
                        className="rpl-card flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2 sm:px-5"
                      >
                        <Link
                          href={`/captain/tournaments/${a.tournamentId}`}
                          className="inline-flex min-h-11 min-w-0 items-center gap-2 font-bold leading-snug transition hover:text-crimson-500 dark:hover:text-gold-400"
                        >
                          <span className="shrink-0 text-crimson-500 dark:text-gold-400">
                            <RplIcon name="trophy" size={18} />
                          </span>
                          <span className="min-w-0">
                            {a.tournamentName ?? "—"}
                          </span>
                        </Link>
                        <StatusBadge status={a.status} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState message={t("noApplications")} />
                )}
              </Section>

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
          ))}
      </QueryState>
    </>
  );
}

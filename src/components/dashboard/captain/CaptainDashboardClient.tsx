"use client";

import Link from "next/link";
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
  });

  return (
    <>
      <PageTitle>{t("captainDashboard")}</PageTitle>
      <QueryState isPending={isPending} error={error}>
        {data &&
          (data.team === null ? (
            <div className="mt-6 rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center">
              <p className="text-lg font-bold">{t("noTeamAssignedTitle")}</p>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                {t("noTeamAssignedText")}
              </p>
            </div>
          ) : (
            <>
              {/* Team card */}
              <div className="mt-6 flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-card p-6 shadow">
                {data.team.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={data.team.logoUrl}
                    alt={data.team.name ?? ""}
                    className="h-16 w-16 rounded-2xl object-cover"
                  />
                ) : (
                  <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-navy-900 text-lg font-bold text-gold-400">
                    {(data.team.name ?? "?").slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-extrabold">{data.team.name}</h2>
                    <StatusBadge status={data.team.status} />
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t("captain")}: {data.team.captainName ?? "—"}
                  </p>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
                <Link
                  href="/captain/squad"
                  className="block rounded-2xl transition hover:scale-[1.01] [&>div]:transition [&>div]:hover:border-gold-400"
                >
                  <StatCard label={t("squadCount")} value={data.squadCount} />
                </Link>

                <Link
                  href="/captain/tournaments"
                  className="block rounded-2xl transition hover:scale-[1.01] [&>div]:transition [&>div]:hover:border-gold-400"
                >
                  <StatCard
                    label={t("pendingApplications")}
                    value={
                      data.applications.filter((a) => a.status === "pending")
                        .length
                    }
                  />
                </Link>

                <Link
                  href="/captain/matches"
                  className="block rounded-2xl transition hover:scale-[1.01] [&>div]:transition [&>div]:hover:border-gold-400"
                >
                  <StatCard
                    label={t("upcomingMatches")}
                    value={data.upcomingMatches.length}
                  />
                </Link>

                <Link
                  href="/captain/standings"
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
              </div>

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

              <Section title={t("applications")}>
                {data.applications.length ? (
                  <div className="space-y-2">
                    {data.applications.map((a) => (
                      <div
                        key={a.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3"
                      >
                        <Link
                          href={`/captain/tournaments/${a.tournamentId}`}
                          className="font-semibold hover:text-gold-500"
                        >
                          {a.tournamentName ?? "—"}
                        </Link>
                        <StatusBadge status={a.status} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState message={t("noApplications")} />
                )}
              </Section>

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
          ))}
      </QueryState>
    </>
  );
}

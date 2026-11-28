"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  getTournament,
  listRegistrations,
  type Registration,
} from "@/lib/core-api";
import {
  fetchMatches,
  fetchStandings,
  fetchTournament,
} from "@/lib/public-api";
import MatchCard from "@/components/public/MatchCard";
import StandingsTable from "@/components/public/StandingsTable";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { PublicResultNotice } from "@/components/public/PublicResultNotice";
import { formatDate } from "@/components/public/public-utils";
import { useLanguage } from "@/components/language/LanguageProvider";
import { PageTitle, QueryState, ResultsList, StatCard } from "../shared";
import type { DashboardResult } from "@/lib/core-api";

type Tab = "overview" | "teams" | "matches" | "results" | "standings";

const REG_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "correction_requested",
  "cancelled",
] as const;

/**
 * Admin tournament details (Phase 8): tabbed sections — Overview
 * (all fields + registration status counts), Registered Teams (the
 * admin registrations read), Matches, Results and Standings (the
 * public reads; matches/results are managed in Phase 9, so they may
 * legitimately be empty until then).
 */
export default function AdminTournamentDetailsClient({ id }: { id: string }) {
  const { t, lang } = useLanguage();
  const [tab, setTab] = useState<Tab>("overview");

  const { data, isPending, error } = useQuery({
    queryKey: ["tournament", id],
    queryFn: () => getTournament(id),
  });
  const tournament = data?.tournament;

  const { data: regsData } = useQuery({
    queryKey: ["registrations", { tournamentId: id }],
    queryFn: () => listRegistrations({ tournamentId: id }),
  });
  const registrations: Registration[] = regsData?.registrations ?? [];

  const { data: matchesResult } = useQuery({
    queryKey: ["public", "matches", "tournament", id],
    queryFn: () => fetchMatches({ tournamentId: id }),
  });
  const matches =
    matchesResult?.kind === "ok" ? matchesResult.data.matches : [];

  const { data: publicDetails } = useQuery({
    queryKey: ["public", "tournament", id],
    queryFn: () => fetchTournament(id),
  });
  const results: DashboardResult[] =
    publicDetails?.kind === "ok"
      ? publicDetails.data.results.map((r) => ({
          matchId: r.matchId,
          teamA: r.teamA,
          teamB: r.teamB,
          tournamentName: tournament?.name ?? null,
          date: r.date,
          verifiedResult: {
            score: r.score,
            teamAScore: null,
            teamBScore: null,
            resultSummary: null,
            manOfTheMatch: null,
            isTie: r.winnerTeamId == null,
            winnerTeamId: r.winnerTeamId,
          },
        }))
      : [];

  const { data: standingsResult } = useQuery({
    queryKey: ["public", "standings", id],
    queryFn: () => fetchStandings(id),
  });
  const standings =
    standingsResult?.kind === "ok" ? standingsResult.data.standings : [];

  const tabs: { key: Tab; label: string }[] = [
    { key: "overview", label: t("overview") },
    { key: "teams", label: t("registeredTeams") },
    { key: "matches", label: t("matches") },
    { key: "results", label: t("results") },
    { key: "standings", label: t("standings") },
  ];

  return (
    <>
      <Link
        href="/admin/tournaments"
        className="text-sm font-semibold text-muted-foreground transition hover:text-gold-500"
      >
        ← {t("backToTournaments")}
      </Link>
      <div className="mt-3">
        <PageTitle>{t("tournamentManagement")}</PageTitle>
      </div>
      <QueryState isPending={isPending} error={error}>
        {tournament && (
          <>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-extrabold">{tournament.name}</h2>
              <StatusBadge status={tournament.status} />
            </div>

            <div
              className="mt-5 flex flex-wrap gap-2"
              role="tablist"
              aria-label={tournament.name ?? ""}
            >
              {tabs.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.key}
                  onClick={() => setTab(item.key)}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                    tab === item.key
                      ? "bg-gold-400 text-navy-950"
                      : "border border-border bg-card hover:border-gold-400"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {tab === "overview" && (
              <div className="mt-6 space-y-6">
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <StatCard
                    label={t("registeredTeams")}
                    value={tournament.registeredTeamsCount}
                  />
                  <StatCard
                    label={t("matchesCount")}
                    value={tournament.matchesCount}
                  />
                  <StatCard
                    label={t("maxTeams")}
                    value={tournament.maxTeams ?? "—"}
                  />
                  <StatCard
                    label={t("category")}
                    value={tournament.category ?? "—"}
                  />
                </div>
                <section className="rounded-2xl border border-border bg-card p-6 shadow">
                  <dl className="grid gap-x-8 gap-y-2.5 text-sm sm:grid-cols-2">
                    {[
                      [t("startDate"), formatDate(tournament.startDate, lang)],
                      [t("endDate"), formatDate(tournament.endDate, lang)],
                      [
                        t("registrationStart"),
                        formatDate(tournament.registrationStart, lang),
                      ],
                      [
                        t("registrationDeadline"),
                        formatDate(tournament.registrationDeadline, lang),
                      ],
                      [t("format"), tournament.format],
                      [t("description"), tournament.description],
                      [t("entryRequirements"), tournament.entryRequirements],
                      [t("rules"), tournament.rules],
                    ].map(([label, value]) => (
                      <div
                        key={label}
                        className="flex items-start justify-between gap-4 border-b border-border pb-2"
                      >
                        <dt className="shrink-0 text-muted-foreground">
                          {label}
                        </dt>
                        <dd className="whitespace-pre-line text-right font-medium">
                          {value ?? "—"}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
                <section className="rounded-2xl border border-border bg-card p-6 shadow">
                  <h3 className="font-bold">{t("registrationCounts")}</h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {REG_STATUSES.map((s) => (
                      <span
                        key={s}
                        className="inline-flex items-center gap-2 rounded-full bg-card-elevated px-3 py-1.5 text-sm"
                      >
                        <StatusBadge status={s} />
                        <strong>
                          {
                            registrations.filter((r) => r.status === s)
                              .length
                          }
                        </strong>
                      </span>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {tab === "teams" &&
              (registrations.length ? (
                <div className="mt-6 space-y-2">
                  {registrations.map((reg) => (
                    <div
                      key={reg.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3"
                    >
                      <div>
                        <p className="font-semibold">{reg.teamName ?? "—"}</p>
                        <p className="text-xs text-muted-foreground">
                          {t("captain")}: {reg.captainId ?? "—"} ·{" "}
                          {t("submittedAt")}:{" "}
                          {formatDate(reg.submittedAt, lang)}
                        </p>
                      </div>
                      <StatusBadge status={reg.status} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mt-6">
                  <EmptyState message={t("noRegistrations")} />
                </div>
              ))}

            {tab === "matches" && (
              <div className="mt-6">
                <PublicResultNotice result={matchesResult} />
                {matches.length ? (
                  <div className="mt-3 grid gap-4 sm:grid-cols-2">
                    {matches.map((m) => (
                      <MatchCard key={m.id} match={m} />
                    ))}
                  </div>
                ) : matchesResult?.kind === "ok" ? (
                  <div className="mt-3">
                    <EmptyState message={t("emptyMatches")} />
                  </div>
                ) : null}
              </div>
            )}

            {tab === "results" && (
              <div className="mt-6">
                <ResultsList results={results} />
              </div>
            )}

            {tab === "standings" && (
              <div className="mt-6">
                <PublicResultNotice result={standingsResult} />
                {standings.length ? (
                  <div className="mt-3">
                    <StandingsTable rows={standings} />
                  </div>
                ) : standingsResult?.kind === "ok" ? (
                  <div className="mt-3">
                    <EmptyState message={t("emptyStandings")} />
                  </div>
                ) : null}
              </div>
            )}
          </>
        )}
      </QueryState>
    </>
  );
}

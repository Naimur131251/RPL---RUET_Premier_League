"use client";

import { useQuery } from "@tanstack/react-query";
import { getPlayerDashboard, getTeam } from "@/lib/core-api";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { useLanguage } from "@/components/language/LanguageProvider";
import { PageTitle, QueryState, Section } from "../shared";

/**
 * Player "My Team" (Phase 7) — strictly read-only: team facts,
 * captain, and the full squad. A player cannot change their own
 * team (note shown); only a captain of that team or an admin can.
 */
export default function PlayerTeamClient() {
  const { t } = useLanguage();
  const dashboard = useQuery({
    queryKey: ["player-dashboard"],
    queryFn: getPlayerDashboard,
  });
  const teamId = dashboard.data?.team?.id ?? null;

  const teamQuery = useQuery({
    queryKey: ["team", teamId],
    queryFn: () => getTeam(teamId as string),
    enabled: teamId !== null,
  });

  return (
    <>
      <PageTitle>{t("myTeam")}</PageTitle>
      <QueryState
        isPending={dashboard.isPending || (teamId !== null && teamQuery.isPending)}
        error={dashboard.error ?? teamQuery.error}
      >
        {teamId === null ? (
          <div className="mt-6">
            <EmptyState message={t("noTeamText")} />
          </div>
        ) : teamQuery.data ? (
          <div className="mt-6 space-y-5">
            <section className="rounded-2xl border border-border bg-card p-6 shadow">
              <div className="flex flex-wrap items-center gap-4">
                {teamQuery.data.team.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={teamQuery.data.team.logoUrl}
                    alt={teamQuery.data.team.name ?? ""}
                    className="h-16 w-16 rounded-2xl object-cover"
                  />
                ) : (
                  <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-navy-900 text-lg font-bold text-gold-400">
                    {(teamQuery.data.team.name ?? "?").slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-extrabold">
                      {teamQuery.data.team.name}
                    </h2>
                    <StatusBadge status={teamQuery.data.team.status} />
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t("captain")}: {teamQuery.data.team.captainName ?? "—"}
                  </p>
                </div>
              </div>
              {teamQuery.data.team.description && (
                <p className="mt-4 text-sm text-muted-foreground">
                  {teamQuery.data.team.description}
                </p>
              )}
              <p className="mt-4 rounded-xl bg-card-elevated px-4 py-3 text-xs text-muted-foreground">
                {t("teamCannotChange")}
              </p>
            </section>

            <Section title={`${t("roster")} (${teamQuery.data.squad.length})`}>
              {teamQuery.data.squad.length ? (
                <div className="space-y-2">
                  {teamQuery.data.squad.map((member) => (
                    <div
                      key={member.id}
                      className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3"
                    >
                      {member.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={member.image}
                          alt={member.name ?? ""}
                          className="h-9 w-9 rounded-full object-cover"
                        />
                      ) : (
                        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-gold-400">
                          {(member.name ?? "?").slice(0, 2).toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{member.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {member.position ?? "—"} · {member.roles.join(", ")}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState message={t("emptyRoster")} />
              )}
            </Section>
          </div>
        ) : null}
      </QueryState>
    </>
  );
}

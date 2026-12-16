"use client";

import { useQuery } from "@tanstack/react-query";
import { getAdminStats } from "@/lib/admin-api";
import MatchCard from "@/components/public/MatchCard";
import { EmptyState } from "@/components/public/EmptyState";
import {
  activityActionLabel,
  activityTargetLabel,
  formatDate,
} from "@/components/public/public-utils";
import { roleLabel, type Role } from "@/lib/roles";
import { useLanguage } from "@/components/language/LanguageProvider";
import { QueryState } from "../shared";
import RplIcon from "@/components/icons/RplIcon";
import { Stagger, StaggerItem } from "@/components/motion/Reveal";
import { OpsHeader, OpsSection, OpsStat } from "./ops-ui";

/**
 * Admin home (Phase 8) — one GET /admin/stats aggregate: totals,
 * the "needs attention" counts, upcoming matches, recent activity
 * and quick actions. All numbers are real database counts; nothing
 * is estimated or faked.
 */
export default function AdminDashboardClient() {
  const { t, lang } = useLanguage();
  const { data, isPending, error } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: getAdminStats,
    // Pack 18: totals must match the players/teams lists — never
    // serve a stale cached aggregate on mount.
    staleTime: 0,
  });

  const attentionTotal = data
    ? data.attention.pendingApplications +
      data.attention.pendingResults +
      data.attention.pendingTeams +
      data.attention.pendingSquadRequests +
      data.attention.openReports
    : 0;

  return (
    <>
      <OpsHeader
        icon="dashboard"
        eyebrow={roleLabel("admin", lang)}
        title={t("adminDashboard")}
      />
      <QueryState isPending={isPending} error={error}>
        {data && (
          <>
            <Stagger className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <StaggerItem>
                <OpsStat
                  icon="users"
                  href="/admin/players"
                  label={t("totalPlayers")}
                  value={data.totals.players}
                />
              </StaggerItem>
              <StaggerItem>
                <OpsStat
                  icon="shield"
                  href="/admin/teams"
                  label={t("totalTeams")}
                  value={data.totals.teams}
                />
              </StaggerItem>
              <StaggerItem>
                <OpsStat
                  icon="trophy"
                  href="/admin/tournaments"
                  label={t("totalTournaments")}
                  value={data.totals.tournaments}
                />
              </StaggerItem>
              <StaggerItem>
                <OpsStat
                  icon="calendar"
                  href="/admin/matches"
                  label={t("totalMatches")}
                  value={data.totals.matches}
                />
              </StaggerItem>
            </Stagger>

            <OpsSection
              title={t("needsAttention")}
              icon="alert"
              count={attentionTotal}
            >
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5">
                {[
                  {
                    href: "/admin/tournaments",
                    icon: "clipboard" as const,
                    label: t("pendingApplications"),
                    value: data.attention.pendingApplications,
                  },
                  {
                    href: "/admin/results",
                    icon: "results" as const,
                    label: t("pendingResults"),
                    value: data.attention.pendingResults,
                  },
                  {
                    href: "/admin/approvals",
                    icon: "shield" as const,
                    label: t("pendingTeams"),
                    value: data.attention.pendingTeams,
                  },
                  {
                    href: "/admin/approvals",
                    icon: "users" as const,
                    label: t("pendingSquadRequests"),
                    value: data.attention.pendingSquadRequests,
                  },
                  {
                    href: "/admin/moderation",
                    icon: "flag" as const,
                    label: t("openReports"),
                    value: data.attention.openReports,
                  },
                ].map((item) => (
                  <OpsStat
                    key={item.label}
                    icon={item.icon}
                    href={item.href}
                    label={item.label}
                    value={item.value}
                    alert={item.value > 0}
                  />
                ))}
              </div>
            </OpsSection>

            {/* <Section title={t("quickActions")}>
              <div className="flex flex-wrap gap-2">
                {[
                  ["/admin/tournaments", t("createTournament")],
                  ["/admin/teams", t("addTeam")],
                  ["/admin/players", t("viewUsers")],
                  ["/admin/matches", t("manageMatches")],
                  ["/admin/tournaments", t("reviewApplications")],
                ].map(([href, label]) => (
                  <Link
                    key={`${href}-${label}`}
                    href={href}
                    className="rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold transition hover:border-gold-400"
                  >
                    {label}
                  </Link>
                ))}
              </div>
            </Section> */}

            <OpsSection title={t("upcomingMatches")} icon="calendar">
              {data.upcomingMatches.length ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {data.upcomingMatches.map((m) => (
                    <MatchCard key={m.id} match={m} />
                  ))}
                </div>
              ) : (
                <EmptyState message={t("emptyMatches")} />
              )}
            </OpsSection>

            <OpsSection title={t("recentActivity")} icon="history">
              {data.recentActivities.length ? (
                <div className="rpl-card divide-y divide-border overflow-hidden">
                  {data.recentActivities.map((log) => (
                    <div
                      key={log.id ?? `${log.action}-${log.createdAt}`}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3.5 text-sm transition hover:bg-muted sm:px-5"
                    >
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted text-crimson-600 dark:text-gold-400"
                        aria-hidden
                      >
                        <RplIcon name="history" size={16} />
                      </span>
                      <p className="min-w-0 flex-1">
                        <span className="font-semibold">
                          {activityActionLabel(t, log.action)}
                        </span>{" "}
                        <span className="text-muted-foreground">
                          ·{" "}
                          {log.actorRole
                            ? roleLabel(log.actorRole as Role, lang)
                            : ""}{" "}
                          · {activityTargetLabel(t, log.targetType)}
                        </span>
                      </p>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {formatDate(log.createdAt, lang)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState message={t("noActivity")} />
              )}
            </OpsSection>
          </>
        )}
      </QueryState>
    </>
  );
}

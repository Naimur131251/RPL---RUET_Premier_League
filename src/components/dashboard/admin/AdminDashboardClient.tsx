"use client";

import Link from "next/link";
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
import { PageTitle, QueryState, Section, StatCard } from "../shared";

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
  });

  return (
    <>
      <PageTitle>{t("adminDashboard")}</PageTitle>
      <QueryState isPending={isPending} error={error}>
        {data && (
          <>
            <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Link
                href="/admin/players"
                className="block rounded-2xl transition hover:scale-[1.01] [&>div]:transition [&>div]:hover:border-gold-400"
              >
                <StatCard
                  label={t("totalPlayers")}
                  value={data.totals.players}
                />
              </Link>

              <Link
                href="/admin/teams"
                className="block rounded-2xl transition hover:scale-[1.01] [&>div]:transition [&>div]:hover:border-gold-400"
              >
                <StatCard label={t("totalTeams")} value={data.totals.teams} />
              </Link>

              <Link
                href="/admin/tournaments"
                className="block rounded-2xl transition hover:scale-[1.01] [&>div]:transition [&>div]:hover:border-gold-400"
              >
                <StatCard
                  label={t("totalTournaments")}
                  value={data.totals.tournaments}
                />
              </Link>

              <Link
                href="/admin/matches"
                className="block rounded-2xl transition hover:scale-[1.01] [&>div]:transition [&>div]:hover:border-gold-400"
              >
                <StatCard
                  label={t("totalMatches")}
                  value={data.totals.matches}
                />
              </Link>
            </div>

            <Section title={t("needsAttention")}>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                  {
                    href: "/admin/tournaments",
                    label: t("pendingApplications"),
                    value: data.attention.pendingApplications,
                  },
                  {
                    href: "/admin/results",
                    label: t("pendingResults"),
                    value: data.attention.pendingResults,
                  },
                  {
                    href: "/admin/approvals",
                    label: t("pendingTeams"),
                    value: data.attention.pendingTeams,
                  },
                  {
                    href: "/admin/approvals",
                    label: t("pendingSquadRequests"),
                    value: data.attention.pendingSquadRequests,
                  },
                  {
                    href: "/admin/moderation",
                    label: t("openReports"),
                    value: data.attention.openReports,
                  },
                ].map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    className="rounded-2xl border border-border bg-card p-5 shadow transition hover:border-gold-400"
                  >
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {item.label}
                    </p>
                    <p className="mt-1.5 text-2xl font-extrabold text-crimson-500">
                      {item.value}
                    </p>
                  </Link>
                ))}
              </div>
            </Section>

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

            <Section title={t("recentActivity")}>
              {data.recentActivities.length ? (
                <div className="space-y-2">
                  {data.recentActivities.map((log) => (
                    <div
                      key={log.id ?? `${log.action}-${log.createdAt}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm"
                    >
                      <p className="min-w-0">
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
                      <span className="text-xs text-muted-foreground">
                        {formatDate(log.createdAt, lang)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState message={t("noActivity")} />
              )}
            </Section>
          </>
        )}
      </QueryState>
    </>
  );
}

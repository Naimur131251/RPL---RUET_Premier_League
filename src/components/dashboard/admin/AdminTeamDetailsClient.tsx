"use client";

import { useState } from "react";
import Link from "next/link";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  getTeam,
  listTeams,
  setTeamStatus,
  type TeamStatus,
} from "@/lib/core-api";
import { listAdminApplications, setUserTeam } from "@/lib/admin-api";
import { fetchTeam } from "@/lib/public-api";
import MatchCard from "@/components/public/MatchCard";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { PublicResultNotice } from "@/components/public/PublicResultNotice";
import { formatDate } from "@/components/public/public-utils";
import { useLanguage } from "@/components/language/LanguageProvider";
import { ConfirmDialog, QueryState, errorMessage } from "../shared";
import { roleLabel } from "@/lib/roles";
import RplIcon from "@/components/icons/RplIcon";
import { Stagger, StaggerItem } from "@/components/motion/Reveal";
import { OpsHeader, OpsSection, OpsStat } from "./ops-ui";
import { FeedbackBanner, inputClass, type Feedback } from "./dialogs";

/**
 * Admin team details (Phase 8): logo/name/description/captain,
 * status actions, the squad with per-player Switch (another team)
 * and Remove — both go through PATCH /admin/users/:id/team, the
 * same membership mechanics as the Phase 6 squad endpoints — plus
 * the team's tournament applications and its public match history
 * and statistics.
 */
export default function AdminTeamDetailsClient({ id }: { id: string }) {
  const { t, lang } = useLanguage();
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [switchTargets, setSwitchTargets] = useState<Record<string, string>>({});
  const [removePlayerId, setRemovePlayerId] = useState<string | null>(null);
  const [statusConfirm, setStatusConfirm] = useState<{
    status: TeamStatus;
    message: string;
  } | null>(null);

  const { data, isPending, error } = useQuery({
    queryKey: ["team-details", id],
    queryFn: () => getTeam(id),
  });
  const team = data?.team;

  const { data: teamsData } = useQuery({
    queryKey: ["teams", "for-switch"],
    queryFn: () => listTeams({}),
  });
  const otherTeams = (teamsData?.teams ?? []).filter((x) => x.id !== id);

  const { data: appsData } = useQuery({
    queryKey: ["applications", { teamId: id }],
    queryFn: () => listAdminApplications({ teamId: id }),
  });
  const teamApplications = appsData?.applications ?? [];

  const { data: publicResult } = useQuery({
    queryKey: ["public", "team", id],
    queryFn: () => fetchTeam(id),
  });
  const publicTeam = publicResult?.kind === "ok" ? publicResult.data : null;

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["team-details", id] });
    void queryClient.invalidateQueries({ queryKey: ["teams"] });
    void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
  };

  const statusMutation = useMutation({
    mutationFn: (status: TeamStatus) => setTeamStatus(id, status),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("teamStatusUpdated") });
      setStatusConfirm(null);
      invalidate();
    },
    onError: (err) => {
      setFeedback({ kind: "error", text: errorMessage(t, err) });
      setStatusConfirm(null);
    },
  });

  const switchMutation = useMutation({
    mutationFn: (input: { playerId: string; teamId: string | null }) =>
      setUserTeam(input.playerId, input.teamId),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("userTeamUpdated") });
      setRemovePlayerId(null);
      invalidate();
    },
    onError: (err) => {
      setFeedback({ kind: "error", text: errorMessage(t, err) });
      setRemovePlayerId(null);
    },
  });

  return (
    <>
      <Link
        href="/admin/teams"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted-foreground transition hover:text-crimson-600 dark:hover:text-gold-400"
      >
        <span className="rotate-180" aria-hidden>
          <RplIcon name="arrowRight" size={16} />
        </span>
        {t("backToTeams")}
      </Link>
      <div className="mt-2">
        <OpsHeader
          icon="shield"
          eyebrow={roleLabel("admin", lang)}
          title={t("teamManagement")}
        />
      </div>
      <QueryState isPending={isPending} error={error}>
        {team && data && (
          <>
            <div className="mt-4">
              <FeedbackBanner feedback={feedback} />
            </div>

            <section className="rpl-card rpl-card-pad relative mt-5 overflow-hidden">
              <div
                className="rpl-accent-rule absolute inset-x-0 top-0"
                aria-hidden
              />
              <div className="flex flex-wrap items-center gap-4">
                {team.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={team.logoUrl}
                    alt={team.name ?? ""}
                    className="h-16 w-16 shrink-0 rounded-2xl object-cover ring-2 ring-gold-400/60"
                  />
                ) : (
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-navy-900 text-lg font-bold text-gold-400 ring-2 ring-gold-400/60">
                    {(team.name ?? "?").slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-extrabold">{team.name}</h2>
                    <StatusBadge status={team.status} />
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t("captain")}: {team.captainName ?? "—"}
                  </p>
                </div>
              </div>
              {team.description && (
                <p className="mt-4 whitespace-pre-line text-sm text-muted-foreground">
                  {team.description}
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {team.status === "pending" && (
                  <>
                    <button
                      type="button"
                      onClick={() => statusMutation.mutate("approved")}
                      className="rpl-btn border border-status-green/50 px-4 text-[#15803d] hover:bg-status-green hover:text-white dark:text-[#4ade80] dark:hover:text-white"
                    >
                      {t("approve")}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setStatusConfirm({
                          status: "rejected",
                          message: t("rejectTeamConfirm"),
                        })
                      }
                      className="rpl-btn border border-status-red/50 px-4 text-status-red hover:bg-status-red hover:text-white dark:text-[#fb7185] dark:hover:text-white"
                    >
                      {t("reject")}
                    </button>
                  </>
                )}
                {(team.status === "approved" || team.status === "active") && (
                  <button
                    type="button"
                    onClick={() =>
                      setStatusConfirm({
                        status: "suspended",
                        message: t("suspendTeamConfirm"),
                      })
                    }
                    className="rpl-btn border border-status-amber/60 px-4 text-[#b45309] hover:bg-status-amber hover:text-white dark:text-[#fbbf24] dark:hover:text-white"
                  >
                    {t("suspend")}
                  </button>
                )}
                {team.status === "suspended" && (
                  <button
                    type="button"
                    onClick={() => statusMutation.mutate("active")}
                    className="rpl-btn border border-status-green/50 px-4 text-[#15803d] hover:bg-status-green hover:text-white dark:text-[#4ade80] dark:hover:text-white"
                  >
                    {t("activate")}
                  </button>
                )}
                {team.status === "rejected" && (
                  <button
                    type="button"
                    onClick={() => statusMutation.mutate("approved")}
                    className="rpl-btn border border-status-green/50 px-4 text-[#15803d] hover:bg-status-green hover:text-white dark:text-[#4ade80] dark:hover:text-white"
                  >
                    {t("approve")}
                  </button>
                )}
              </div>
            </section>

            {publicTeam && (
              <Stagger className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                <StaggerItem>
                  <OpsStat icon="users" label={t("squadCount")} value={team.playerCount} />
                </StaggerItem>
                <StaggerItem>
                  <OpsStat icon="calendar" label={t("played")} value={publicTeam.stats.played} />
                </StaggerItem>
                <StaggerItem>
                  <OpsStat icon="trophy" label={t("wins")} value={publicTeam.stats.wins} />
                </StaggerItem>
                <StaggerItem>
                  <OpsStat icon="flag" label={t("losses")} value={publicTeam.stats.losses} />
                </StaggerItem>
              </Stagger>
            )}

            <OpsSection title={t("squad")} icon="users" count={data.squad.length}>
              {data.squad.length ? (
                <div className="space-y-2">
                  {data.squad.map((player) => (
                    <div
                      key={player.id}
                      className="rpl-card px-4 py-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold">{player.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {player.position ?? ""}
                            {player.email ? ` · ${player.email}` : ""}
                            {player.phoneNumber ? ` · ${player.phoneNumber}` : ""}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setRemovePlayerId(player.id)}
                          className="rpl-btn border border-status-red/50 px-4 text-status-red hover:bg-status-red hover:text-white dark:text-[#fb7185] dark:hover:text-white"
                        >
                          {t("remove")}
                        </button>
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <select
                          value={switchTargets[player.id] ?? ""}
                          onChange={(e) =>
                            setSwitchTargets((prev) => ({
                              ...prev,
                              [player.id]: e.target.value,
                            }))
                          }
                          aria-label={t("switchTo")}
                          className={`${inputClass} w-full max-w-xs flex-1 basis-48`}
                        >
                          <option value="">{t("switchTo")}</option>
                          {otherTeams.map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={
                            !switchTargets[player.id] || switchMutation.isPending
                          }
                          onClick={() =>
                            switchMutation.mutate({
                              playerId: player.id,
                              teamId: switchTargets[player.id],
                            })
                          }
                          className="rpl-btn rpl-btn-outline px-4"
                        >
                          {t("switchTeam")}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState message={t("noSquad")} />
              )}
            </OpsSection>

            <OpsSection title={t("applications")} icon="clipboard" count={teamApplications.length}>
              {teamApplications.length ? (
                <div className="space-y-2">
                  {teamApplications.map((reg) => (
                    <div
                      key={reg.id}
                      className="flex flex-wrap items-center justify-between gap-2 rpl-card px-4 py-3.5"
                    >
                      <p className="font-semibold">
                        {reg.tournamentName ?? "—"}
                      </p>
                      <span className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">
                          {formatDate(reg.submittedAt, lang)}
                        </span>
                        <StatusBadge status={reg.status} />
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState message={t("noApplications")} />
              )}
            </OpsSection>

            <OpsSection title={t("matchHistory")} icon="history">
              <PublicResultNotice result={publicResult} />
              {publicTeam &&
                (publicTeam.matchHistory.length ? (
                  <div className="mt-3 grid gap-4 sm:grid-cols-2">
                    {publicTeam.matchHistory.map((m) => (
                      <MatchCard key={m.id} match={m} />
                    ))}
                  </div>
                ) : (
                  <div className="mt-3">
                    <EmptyState message={t("emptyMatches")} />
                  </div>
                ))}
            </OpsSection>

            <ConfirmDialog
              open={removePlayerId !== null}
              message={t("removeConfirm")}
              busy={switchMutation.isPending}
              onCancel={() => setRemovePlayerId(null)}
              onConfirm={() =>
                removePlayerId &&
                switchMutation.mutate({ playerId: removePlayerId, teamId: null })
              }
            />
            <ConfirmDialog
              open={statusConfirm !== null}
              message={statusConfirm?.message ?? ""}
              busy={statusMutation.isPending}
              onCancel={() => setStatusConfirm(null)}
              onConfirm={() =>
                statusConfirm && statusMutation.mutate(statusConfirm.status)
              }
            />
          </>
        )}
      </QueryState>
    </>
  );
}

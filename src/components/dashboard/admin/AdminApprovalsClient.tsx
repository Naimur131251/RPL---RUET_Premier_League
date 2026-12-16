"use client";

import { useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  listTeams,
  setTeamStatus,
  type Team,
} from "@/lib/core-api";
import {
  decideSquadRequest,
  listAdminSquadRequests,
  type AdminSquadRequest,
} from "@/lib/admin-api";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { formatDate } from "@/components/public/public-utils";
import { useLanguage } from "@/components/language/LanguageProvider";
import { ConfirmDialog, QueryState, errorMessage } from "../shared";
import { roleLabel } from "@/lib/roles";
import RplIcon from "@/components/icons/RplIcon";
import { OpsHeader, OpsSection } from "./ops-ui";
import { FeedbackBanner, type Feedback } from "./dialogs";

/**
 * Admin Approvals (Modification Round 2) — the two-step approval
 * flow's decision desk:
 *
 *  1. Pending teams: captains create their own teams (status
 *     "pending"); Approve/Reject runs the existing team status
 *     endpoint (the captain is notified of the decision).
 *  2. Pending squad requests: a captain's request to add a player;
 *     Approve performs the membership add server-side and notifies
 *     both the captain and the player ("team_joined"); Reject just
 *     closes the request. Approving is direct; both rejects ask for
 *     confirmation — the same pattern as Admin Teams / Applications.
 */
export default function AdminApprovalsClient() {
  const { t, lang } = useLanguage();
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [confirm, setConfirm] = useState<
    | { kind: "team"; team: Team }
    | { kind: "squad"; request: AdminSquadRequest }
    | null
  >(null);

  const teamsQuery = useQuery({
    queryKey: ["teams", { status: "pending" }],
    queryFn: () => listTeams({ status: "pending" }),
  });
  const requestsQuery = useQuery({
    queryKey: ["admin-squad-requests", "pending"],
    queryFn: () => listAdminSquadRequests("pending"),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["teams"] });
    void queryClient.invalidateQueries({
      queryKey: ["admin-squad-requests"],
    });
    void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
  };

  const teamStatusMutation = useMutation({
    mutationFn: (action: { team: Team; status: "approved" | "rejected" }) =>
      setTeamStatus(action.team.id, action.status),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("teamStatusUpdated") });
      setConfirm(null);
      invalidate();
    },
    onError: (err) => {
      setFeedback({ kind: "error", text: errorMessage(t, err) });
      setConfirm(null);
    },
  });

  const squadDecisionMutation = useMutation({
    mutationFn: (action: {
      request: AdminSquadRequest;
      decision: "approved" | "rejected";
    }) => decideSquadRequest(action.request.id, action.decision),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("squadRequestDecisionDone") });
      setConfirm(null);
      invalidate();
    },
    onError: (err) => {
      setFeedback({ kind: "error", text: errorMessage(t, err) });
      setConfirm(null);
    },
  });

  const pendingTeams = teamsQuery.data?.teams ?? [];
  const pendingRequests = requestsQuery.data?.requests ?? [];
  const busy =
    teamStatusMutation.isPending || squadDecisionMutation.isPending;

  return (
    <>
      <OpsHeader
        icon="inbox"
        eyebrow={roleLabel("admin", lang)}
        title={t("approvals")}
      />

      <div className="mt-4">
        <FeedbackBanner feedback={feedback} />
      </div>

      <OpsSection title={t("approvalsTeamsTitle")} icon="shield" count={pendingTeams.length}>
        <QueryState isPending={teamsQuery.isPending} error={teamsQuery.error}>
          {pendingTeams.length ? (
            <div className="space-y-3">
              {pendingTeams.map((team) => (
                <article
                  key={team.id}
                  className="flex flex-wrap items-center justify-between gap-3 rpl-card rpl-card-pad"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {team.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={team.logoUrl}
                        alt={team.name ?? ""}
                        className="h-12 w-12 shrink-0 rounded-2xl object-cover ring-1 ring-border"
                      />
                    ) : (
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-navy-900 text-sm font-bold text-gold-400 ring-1 ring-navy-700">
                        {(team.name ?? "?").slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate font-bold">{team.name}</h3>
                        <StatusBadge status={team.status} />
                        {team.origin === "captain" && (
                          <span className="rpl-badge rpl-badge-gold">
                            {t("captainCreated")}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {t("captain")}: {team.captainName ?? "—"} ·{" "}
                        {formatDate(team.createdAt, lang)}
                      </p>
                      {team.description && (
                        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                          {team.description}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setFeedback(null);
                        teamStatusMutation.mutate({
                          team,
                          status: "approved",
                        });
                      }}
                      className="rpl-btn border border-status-green/50 px-4 text-[#15803d] hover:bg-status-green hover:text-white dark:text-[#4ade80] dark:hover:text-white"
                    >
                      <RplIcon name="check" size={16} />
                      {t("approve")}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setFeedback(null);
                        setConfirm({ kind: "team", team });
                      }}
                      className="rpl-btn border border-status-red/50 px-4 text-status-red hover:bg-status-red hover:text-white dark:text-[#fb7185] dark:hover:text-white"
                    >
                      <RplIcon name="close" size={16} />
                      {t("reject")}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState message={t("emptyPendingTeams")} />
          )}
        </QueryState>
      </OpsSection>

      <OpsSection title={t("approvalsSquadTitle")} icon="users" count={pendingRequests.length}>
        <QueryState
          isPending={requestsQuery.isPending}
          error={requestsQuery.error}
        >
          {pendingRequests.length ? (
            <div className="space-y-3">
              {pendingRequests.map((request) => (
                <article
                  key={request.id}
                  className="flex flex-wrap items-center justify-between gap-3 rpl-card rpl-card-pad"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {request.player?.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={request.player.image}
                        alt={request.player.name ?? ""}
                        className="h-12 w-12 shrink-0 rounded-2xl object-cover ring-1 ring-border"
                      />
                    ) : (
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-navy-900 text-sm font-bold text-gold-400 ring-1 ring-navy-700">
                        {(request.player?.name ?? "?")
                          .slice(0, 2)
                          .toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate font-bold">
                          {request.player?.name ?? "—"}
                        </h3>
                        <StatusBadge status={request.status} />
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {request.player?.position ?? "—"} · {t("team")}:{" "}
                        {request.teamName ?? "—"} · {t("captain")}:{" "}
                        {request.captainName ?? "—"} ·{" "}
                        {formatDate(request.createdAt, lang)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setFeedback(null);
                        squadDecisionMutation.mutate({
                          request,
                          decision: "approved",
                        });
                      }}
                      className="rpl-btn border border-status-green/50 px-4 text-[#15803d] hover:bg-status-green hover:text-white dark:text-[#4ade80] dark:hover:text-white"
                    >
                      <RplIcon name="check" size={16} />
                      {t("approve")}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setFeedback(null);
                        setConfirm({ kind: "squad", request });
                      }}
                      className="rpl-btn border border-status-red/50 px-4 text-status-red hover:bg-status-red hover:text-white dark:text-[#fb7185] dark:hover:text-white"
                    >
                      <RplIcon name="close" size={16} />
                      {t("reject")}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState message={t("emptyPendingSquadRequests")} />
          )}
        </QueryState>
      </OpsSection>

      <ConfirmDialog
        open={confirm !== null}
        message={
          confirm?.kind === "team"
            ? t("rejectTeamConfirm")
            : t("rejectSquadRequestConfirm")
        }
        busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm?.kind === "team") {
            teamStatusMutation.mutate({
              team: confirm.team,
              status: "rejected",
            });
          } else if (confirm?.kind === "squad") {
            squadDecisionMutation.mutate({
              request: confirm.request,
              decision: "rejected",
            });
          }
        }}
      />
    </>
  );
}

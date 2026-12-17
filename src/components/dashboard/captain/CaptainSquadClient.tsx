"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import RplIcon from "@/components/icons/RplIcon";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  cancelSquadRequest,
  createSquadRequest,
  decidePaymentRequest,
  getCaptainDashboard,
  getSquadRules,
  getTeam,
  listPlayers,
  listSquadRequests,
  removePlayerFromTeam,
  setMemberPayment,
  type Player,
  type SquadRequest,
  type SquadUser,
  type TeamDetails,
} from "@/lib/core-api";
import PlayerCard, {
  CategoryChip,
  PlayStyleBadge,
  PlayerSortControl,
  categoryOf,
  formatTaka,
  sortPlayers,
  type PlayerSort,
} from "@/components/team/PlayerCard";
import { AmountForm } from "@/components/team/PaymentControls";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { TableSkeleton } from "@/components/public/LoadingSkeleton";
import { useLanguage } from "@/components/language/LanguageProvider";
import {
  ConfirmDialog,
  PageTitle,
  QueryState,
  Section,
  errorMessage,
} from "../shared";

/**
 * Captain "Team Squad" (Phase 7 + Modification Round 2).
 *
 * Round 2 changed ADDING from instant to request-based: clicking
 * "Send request" on a free player creates a squad REQUEST; the
 * player appears in the Pending section below — greyed/disabled,
 * NOT a squad member — until an admin approves it from
 * /admin/approvals. On approval the player simply shows up in the
 * roster as a normal member on the next refetch. The captain can
 * cancel a pending request; removing a CONFIRMED member works
 * exactly as before.
 *
 * The picker still searches ALL players so the captain can SEE who
 * is taken:
 *  - free player          -> badge "free" + Send request button
 *  - free, already asked  -> Pending badge + button disabled
 *  - player in a team     -> badge with that team's name + disabled
 *  - player already in    -> badge "already in your team"
 *    the captain's team
 * The server is the real boundary (409 PLAYER_IN_OTHER_TEAM /
 * PLAYER_REQUEST_PENDING / ALREADY_REQUESTED), surfaced here via
 * the shared error mapping.
 */
const CATEGORY_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];

export default function CaptainSquadClient() {
  const { t } = useLanguage();
  const { data, isPending, error } = useQuery({
    queryKey: ["captain-dashboard"],
    queryFn: getCaptainDashboard,
    staleTime: 0,
  });

  const team = data?.team ?? null;
  const teamApproved =
    team !== null && ["approved", "active"].includes(team.status ?? "");

  return (
    <>
      <PageTitle>{t("teamSquad")}</PageTitle>
      <QueryState isPending={isPending} error={error}>
        {data &&
          (team === null ? (
            <div className="mt-6">
              <EmptyState message={t("noTeamAssignedText")} />
            </div>
          ) : !teamApproved ? (
            <div className="mt-6">
              <EmptyState
                message={
                  team.status === "pending"
                    ? t("teamPendingApprovalText")
                    : t("teamNotApprovedSquadText")
                }
              />
            </div>
          ) : (
            <SquadManager teamId={team.id} />
          ))}
      </QueryState>
    </>
  );
}

function SquadManager({ teamId }: { teamId: string }) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);
  const [pendingRemove, setPendingRemove] = useState<SquadUser | null>(null);
  const [rosterSort, setRosterSort] = useState<PlayerSort>("name");
  const [editingPaymentId, setEditingPaymentId] = useState<string | null>(
    null,
  );
  const [paymentFeedback, setPaymentFeedback] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);

  const squadQuery = useQuery({
    queryKey: ["team", teamId],
    queryFn: () => getTeam(teamId),
    staleTime: 0,
  });
  const playersQuery = useQuery({
    queryKey: ["players", search],
    queryFn: () => listPlayers({ q: search || undefined }),
  });
  const requestsQuery = useQuery({
    queryKey: ["squad-requests", teamId],
    queryFn: () => listSquadRequests(teamId),
  });
  const rulesQuery = useQuery({
    queryKey: ["squad-rules"],
    queryFn: getSquadRules,
  });
  const categoryLimit = rulesQuery.data?.categoryPickLimit ?? 2;

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["team", teamId] });
    void queryClient.invalidateQueries({ queryKey: ["players"] });
    void queryClient.invalidateQueries({
      queryKey: ["squad-requests", teamId],
    });
    void queryClient.invalidateQueries({ queryKey: ["captain-dashboard"] });
  };

  const requestMutation = useMutation({
    mutationFn: (playerId: string) => createSquadRequest(teamId, playerId),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("squadRequestSent") });
      invalidate();
    },
    onError: (err) =>
      setFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

  const cancelMutation = useMutation({
    mutationFn: (requestId: string) => cancelSquadRequest(teamId, requestId),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("squadRequestCancelled") });
      invalidate();
    },
    onError: (err) =>
      setFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

  const removeMutation = useMutation({
    mutationFn: (playerId: string) => removePlayerFromTeam(teamId, playerId),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("playerRemoved") });
      setPendingRemove(null);
      invalidate();
    },
    onError: (err) => {
      setFeedback({ kind: "error", text: errorMessage(t, err) });
      setPendingRemove(null);
    },
  });

  const paymentMutation = useMutation({
    mutationFn: ({
      playerId,
      amount,
    }: {
      playerId: string;
      amount: number;
    }) => setMemberPayment(teamId, playerId, amount),
    // Optimistic: the card shows the new amount at once; rolled back
    // on error, then the team query refetches the server truth.
    onMutate: async ({ playerId, amount }) => {
      await queryClient.cancelQueries({ queryKey: ["team", teamId] });
      const previous = queryClient.getQueryData<TeamDetails>([
        "team",
        teamId,
      ]);
      if (previous) {
        queryClient.setQueryData<TeamDetails>(["team", teamId], {
          ...previous,
          squad: previous.squad.map((m) =>
            m.id === playerId ? { ...m, amountPaid: amount } : m,
          ),
        });
      }
      return { previous };
    },
    onSuccess: () => {
      setPaymentFeedback({ kind: "ok", text: t("paymentSaved") });
      setEditingPaymentId(null);
    },
    onError: (err, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["team", teamId], context.previous);
      }
      setPaymentFeedback({ kind: "error", text: errorMessage(t, err) });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["team", teamId] });
    },
  });

  const paymentDecisionMutation = useMutation({
    mutationFn: ({
      requestId,
      decision,
    }: {
      requestId: string;
      decision: "approve" | "reject";
    }) => decidePaymentRequest(requestId, decision),
    onSuccess: (_data, { decision }) => {
      setPaymentFeedback({
        kind: "ok",
        text:
          decision === "approve"
            ? t("paymentApprovedMsg")
            : t("paymentRejectedMsg"),
      });
      void queryClient.invalidateQueries({ queryKey: ["team", teamId] });
    },
    onError: (err) =>
      setPaymentFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

  const squad = squadQuery.data?.squad ?? [];
  const captainId = squadQuery.data?.team.captainId ?? null;
  const isSquadCaptain = (member: SquadUser) =>
    captainId !== null && member.id === captainId;
  // Amounts (and the amount sort) only when the server sent an
  // amount for every member — i.e. this viewer may see them all.
  const canSeeAmounts =
    squad.length > 0 &&
    squad.every((m) => typeof m.amountPaid === "number");
  const sortedSquad = sortPlayers(squad, rosterSort, isSquadCaptain);
  const pendingPaymentRequests =
    squadQuery.data?.pendingPaymentRequests ?? null;
  const allPlayers = playersQuery.data?.players ?? [];
  const pendingRequests = (requestsQuery.data?.requests ?? []).filter(
    (r) => r.status === "pending",
  );
  const requestedPlayerIds = new Set(
    pendingRequests
      .map((r) => r.playerId)
      .filter((id): id is string => id !== null),
  );
  // The picker always shows the full category-grouped list. Search
  // only filters that list; it must not be required to reveal the
  // groups, quota lines, or players who are already in a team.
  const pickerPlayers = allPlayers;

  const relation = (p: Player): "free" | "requested" | "own" | "other" =>
    !p.teamId
      ? requestedPlayerIds.has(p.id)
        ? "requested"
        : "free"
      : p.teamId === teamId
        ? "own"
        : "other";

  // Category Pick: my usage per category counts confirmed members
  // plus my pending requests — the same numbers the server enforces
  // when a request is created. A category at the limit renders full:
  // its request buttons disable (the server also answers 409).
  const usageByCategory = new Map<string, number>();
  for (const member of squad) {
    const c = categoryOf(member.category);
    if (c) usageByCategory.set(c, (usageByCategory.get(c) ?? 0) + 1);
  }
  for (const request of pendingRequests) {
    const c = request.player ? categoryOf(request.player.category) : null;
    if (c) usageByCategory.set(c, (usageByCategory.get(c) ?? 0) + 1);
  }
  const pickerGroups: { letter: string | null; players: Player[] }[] = [];
  for (const letter of CATEGORY_LETTERS) {
    const inCategory = pickerPlayers.filter(
      (p) => categoryOf(p.category) === letter,
    );
    if (inCategory.length) pickerGroups.push({ letter, players: inCategory });
  }
  const uncategorized = pickerPlayers.filter((p) => !categoryOf(p.category));
  if (uncategorized.length)
    pickerGroups.push({ letter: null, players: uncategorized });

  const playerRow = (p: Player, sectionFull: boolean) => {
    const rel = relation(p);
    return (
      <div
        key={p.id}
        className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-2xl border border-border bg-card-elevated px-3.5 py-2.5 sm:px-4 ${
          rel === "requested" ? "opacity-60" : ""
        }`}
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-black text-gold-400 ring-1 ring-gold-400/30">
            {(p.name ?? "?").slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 font-bold leading-snug">
              <span className="truncate">{p.name}</span>
              <CategoryChip value={p.category} />
              <PlayStyleBadge value={p.playStyle} />
            </p>
            <p className="text-xs text-muted-foreground">{p.position ?? "—"}</p>
          </div>
        </div>
        {rel === "free" &&
          (sectionFull ? (
            <span className="flex flex-wrap items-center gap-2">
              <span className="rpl-badge rpl-badge-green">
                {t("freePlayer")}
              </span>
              <button
                type="button"
                disabled
                title={t("categoryFull")}
                className="rpl-btn rpl-btn-outline cursor-not-allowed px-4 opacity-50"
              >
                {t("requestAdd")}
              </button>
            </span>
          ) : (
            <span className="flex flex-wrap items-center gap-2">
              <span className="rpl-badge rpl-badge-green">
                {t("freePlayer")}
              </span>
              <button
                type="button"
                disabled={requestMutation.isPending}
                onClick={() => {
                  setFeedback(null);
                  requestMutation.mutate(p.id);
                }}
                className="rpl-btn rpl-btn-primary px-4"
              >
                <RplIcon name="plus" size={16} />
                {t("requestAdd")}
              </button>
            </span>
          ))}
        {rel === "requested" && (
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status="pending" />
            <button
              type="button"
              disabled
              className="rpl-btn rpl-btn-outline cursor-not-allowed px-4 opacity-50"
            >
              {t("requested")}
            </button>
          </span>
        )}
        {rel === "own" && (
          <span className="rpl-badge rpl-badge-gold">
            <RplIcon name="check" size={16} />
            {t("inYourTeam")}
          </span>
        )}
        {rel === "other" && (
          <span className="flex flex-wrap items-center gap-2">
            <span className="rpl-badge rpl-badge-amber max-w-full">
              <span className="truncate">
                {t("inAnotherTeam")}: {p.teamName ?? "—"}
              </span>
            </span>
            <button
              type="button"
              disabled
              title={t("onlyAdminCanSwitch")}
              className="rpl-btn rpl-btn-outline cursor-not-allowed px-4 opacity-50"
            >
              {t("requestAdd")}
            </button>
          </span>
        )}
      </div>
    );
  };

  return (
    <>
      <Section title={`${t("roster")} (${squad.length})`} icon="users">
        {paymentFeedback && (
          <p
            className={`mb-3 flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium leading-relaxed ${
              paymentFeedback.kind === "ok"
                ? "border-status-green/40 bg-status-green/10 text-status-green"
                : "border-status-red/40 bg-status-red/10 text-status-red"
            }`}
            role="status"
          >
            <span className="mt-0.5 shrink-0">
              <RplIcon
                name={paymentFeedback.kind === "ok" ? "check" : "alert"}
                size={16}
              />
            </span>
            <span className="min-w-0">{paymentFeedback.text}</span>
          </p>
        )}
        {squadQuery.isPending ? (
          <TableSkeleton rows={4} />
        ) : squad.length ? (
          <>
            <div className="mb-3 flex justify-end">
              <PlayerSortControl
                id="captain-roster-sort"
                value={rosterSort}
                onChange={setRosterSort}
                showAmountSort={canSeeAmounts}
              />
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2">
              {sortedSquad.map((member) => (
                <PlayerCard
                  key={member.id}
                  player={member}
                  isCaptain={isSquadCaptain(member)}
                  subtitle={`${member.position ?? "—"} · ${member.roles.join(", ")}`}
                  amountPaid={
                    typeof member.amountPaid === "number"
                      ? member.amountPaid
                      : undefined
                  }
                  actions={
                    <>
                      {typeof member.amountPaid === "number" && (
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentFeedback(null);
                            setEditingPaymentId(
                              editingPaymentId === member.id
                                ? null
                                : member.id,
                            );
                          }}
                          aria-expanded={editingPaymentId === member.id}
                          className="rpl-btn rpl-btn-outline px-4"
                        >
                          <RplIcon name="pencil" size={16} />
                          {t("editAmount")}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPendingRemove(member)}
                        className="rpl-btn rpl-btn-danger px-4"
                      >
                        <RplIcon name="trash" size={16} />
                        {t("remove")}
                      </button>
                    </>
                  }
                  footer={
                    editingPaymentId === member.id &&
                    typeof member.amountPaid === "number" ? (
                      <div className="rounded-2xl border border-border bg-muted/40 p-4">
                        <AmountForm
                          key={member.id}
                          idPrefix={`payment-${member.id}`}
                          initialAmount={member.amountPaid}
                          submitLabel={t("save")}
                          busy={paymentMutation.isPending}
                          onSubmit={(amount) => {
                            setPaymentFeedback(null);
                            paymentMutation.mutate({
                              playerId: member.id,
                              amount,
                            });
                          }}
                          onCancel={() => setEditingPaymentId(null)}
                        />
                      </div>
                    ) : undefined
                  }
                />
              ))}
            </div>
          </>
        ) : (
          <EmptyState message={t("emptyRoster")} />
        )}
      </Section>

      {pendingPaymentRequests !== null && (
        <Section
          title={`${t("paymentRequestsTitle")} (${pendingPaymentRequests.length})`}
          icon="inbox"
        >
          {pendingPaymentRequests.length ? (
            <div className="space-y-2">
              {pendingPaymentRequests.map((request) => {
                const busy =
                  paymentDecisionMutation.isPending &&
                  paymentDecisionMutation.variables?.requestId ===
                    request.id;
                return (
                  <div
                    key={request.id}
                    className="rpl-card flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 sm:px-5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {request.playerImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={request.playerImage}
                          alt={request.playerName ?? ""}
                          className="h-11 w-11 shrink-0 rounded-full border-2 border-border object-cover"
                        />
                      ) : (
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-black text-gold-400 ring-1 ring-gold-400/30">
                          {(request.playerName ?? "?")
                            .slice(0, 2)
                            .toUpperCase()}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 font-semibold">
                          <span className="truncate">
                            {request.playerName ?? "—"}
                          </span>
                          <CategoryChip value={request.category} />
                          <PlayStyleBadge value={request.playStyle} />
                        </p>
                        <p className="text-xs tabular-nums text-muted-foreground">
                          {t("requestedAmount")}:{" "}
                          <span className="font-bold text-foreground">
                            {formatTaka(request.amount)}
                          </span>
                          {typeof request.currentAmountPaid === "number" && (
                            <>
                              {" · "}
                              {t("currentAmount")}:{" "}
                              {request.currentAmountPaid > 0
                                ? formatTaka(request.currentAmountPaid)
                                : t("amountNotSet")}
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                    <span className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setPaymentFeedback(null);
                          paymentDecisionMutation.mutate({
                            requestId: request.id,
                            decision: "approve",
                          });
                        }}
                        className="rpl-btn rpl-btn-primary px-4"
                      >
                        <RplIcon name="check" size={16} />
                        {t("approve")}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setPaymentFeedback(null);
                          paymentDecisionMutation.mutate({
                            requestId: request.id,
                            decision: "reject",
                          });
                        }}
                        className="rpl-btn rpl-btn-outline px-4 hover:border-status-red/60 hover:text-status-red"
                      >
                        <RplIcon name="close" size={16} />
                        {t("reject")}
                      </button>
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState message={t("paymentRequestsEmpty")} />
          )}
        </Section>
      )}

      <Section
        title={`${t("pendingRequestsTitle")} (${pendingRequests.length})`}
        icon="timer"
      >
        {requestsQuery.isPending ? (
          <TableSkeleton rows={2} />
        ) : pendingRequests.length ? (
          <div className="space-y-2">
            {pendingRequests.map((request) => (
              <PendingRequestRow
                key={request.id}
                request={request}
                busy={cancelMutation.isPending}
                onCancel={() => cancelMutation.mutate(request.id)}
              />
            ))}
          </div>
        ) : (
          <EmptyState message={t("emptyPendingRequests")} />
        )}
      </Section>

      <Section title={t("addPlayer")} icon="search">
        <div className="relative max-w-md">
          <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground">
            <RplIcon name="search" size={18} />
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchPlayers")}
            aria-label={t("searchPlayers")}
            className="rpl-input pl-11"
          />
        </div>
        {feedback && (
          <p
            className={`mt-3 flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium leading-relaxed ${
              feedback.kind === "ok"
                ? "border-status-green/40 bg-status-green/10 text-status-green"
                : "border-status-red/40 bg-status-red/10 text-status-red"
            }`}
            role="status"
          >
            <span className="mt-0.5 shrink-0">
              <RplIcon
                name={feedback.kind === "ok" ? "check" : "alert"}
                size={16}
              />
            </span>
            <span className="min-w-0">{feedback.text}</span>
          </p>
        )}
        <div className="mt-4 space-y-5">
          {playersQuery.isPending ? (
            <TableSkeleton rows={3} />
          ) : pickerGroups.length ? (
            pickerGroups.map((group) => {
              const used = group.letter
                ? (usageByCategory.get(group.letter) ?? 0)
                : 0;
              const full = group.letter !== null && used >= categoryLimit;
              return (
                <motion.div
                  key={group.letter ?? "others"}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                  className={`rpl-card p-4 sm:p-5 ${full ? "border-status-red/40" : ""}`}
                >
                  <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                    {group.letter ? (
                      <span
                        aria-hidden
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-base font-black ${
                          full
                            ? "bg-status-red/10 text-status-red"
                            : "bg-gold-400 text-navy-950"
                        }`}
                      >
                        {group.letter}
                      </span>
                    ) : (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                        <RplIcon name="users" size={18} />
                      </span>
                    )}
                    <h4 className="text-base font-bold">
                      {group.letter
                        ? `${t("category")} ${group.letter}`
                        : t("others")}
                    </h4>
                    {group.letter && (
                      <>
                        {/* Quota pips: filled = used (members + pending) */}
                        <span aria-hidden className="flex items-center gap-1.5">
                          {Array.from({ length: categoryLimit }).map(
                            (_, i) => (
                              <span
                                key={i}
                                className={`h-2.5 w-2.5 rounded-full ${
                                  i < used
                                    ? full
                                      ? "bg-status-red"
                                      : "bg-gold-400 ring-1 ring-gold-500/50"
                                    : "bg-muted ring-1 ring-border"
                                }`}
                              />
                            ),
                          )}
                        </span>
                        <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                          {t("categoryQuota")
                            .replace("{count}", String(used))
                            .replace("{limit}", String(categoryLimit))}
                        </span>
                      </>
                    )}
                    {full && (
                      <span className="rpl-badge rpl-badge-crimson">
                        {t("categoryFull")}
                      </span>
                    )}
                  </div>
                  {group.letter && (
                    <div
                      aria-hidden
                      className="mb-3 h-1.5 overflow-hidden rounded-full bg-muted"
                    >
                      <div
                        className={`h-full rounded-full ${
                          full ? "bg-status-red" : "bg-gold-400"
                        }`}
                        style={{
                          width: `${Math.min(100, (used / Math.max(1, categoryLimit)) * 100)}%`,
                        }}
                      />
                    </div>
                  )}
                  <div className={`space-y-2 ${full ? "opacity-60" : ""}`}>
                    {group.players.map((p) => playerRow(p, full))}
                  </div>
                </motion.div>
              );
            })
          ) : (
            <EmptyState message={t("noPlayersFoundText")} />
          )}
        </div>
        <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
          <span className="mt-0.5 shrink-0 text-crimson-500 dark:text-gold-400">
            <RplIcon name="info" size={16} />
          </span>
          <span className="min-w-0">{t("squadApprovalNote")}</span>
        </p>
      </Section>

      <ConfirmDialog
        open={pendingRemove !== null}
        message={t("removeConfirm")}
        busy={removeMutation.isPending}
        onCancel={() => setPendingRemove(null)}
        onConfirm={() =>
          pendingRemove && removeMutation.mutate(pendingRemove.id)
        }
      />
    </>
  );
}

/**
 * One pending request — deliberately greyed/disabled looking: the
 * player is NOT in the squad yet, only waiting on an admin.
 */
function PendingRequestRow({
  request,
  busy,
  onCancel,
}: {
  request: SquadRequest;
  busy: boolean;
  onCancel: () => void;
}) {
  const { t } = useLanguage();
  const player = request.player;
  return (
    <div className="rpl-card flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-dashed px-4 py-3 opacity-75 sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        {player?.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={player.image}
            alt={player.name ?? ""}
            className="h-11 w-11 shrink-0 rounded-full border-2 border-border object-cover grayscale"
          />
        ) : (
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-black text-muted-foreground">
            {(player?.name ?? "?").slice(0, 2).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            <span className="truncate">{player?.name ?? "—"}</span>
            <CategoryChip value={player?.category} />
            <PlayStyleBadge value={player?.playStyle} />
          </p>
          <p className="text-xs text-muted-foreground">
            {player?.position ?? "—"}
          </p>
        </div>
      </div>
      <span className="flex flex-wrap items-center gap-2">
        <StatusBadge status={request.status} />
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="rpl-btn rpl-btn-outline px-4 hover:border-status-red/60 hover:text-status-red"
        >
          {t("cancelRequest")}
        </button>
      </span>
    </div>
  );
}

"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  cancelSquadRequest,
  createSquadRequest,
  getCaptainDashboard,
  getSquadRules,
  getTeam,
  listPlayers,
  listSquadRequests,
  removePlayerFromTeam,
  type Player,
  type SquadRequest,
  type SquadUser,
} from "@/lib/core-api";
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

/** A stored category value → its letter, or null (uncategorized). */
function categoryOf(value: string | null | undefined): string | null {
  const c = (value ?? "").trim().toUpperCase();
  return CATEGORY_LETTERS.includes(c) ? c : null;
}

/** Small gold letter chip shown next to a categorized player's name. */
function CategoryChip({ value }: { value: string | null | undefined }) {
  const letter = categoryOf(value);
  if (!letter) return null;
  return (
    <span className="shrink-0 rounded-md bg-gold-400 px-1.5 py-0.5 text-[11px] font-black text-navy-950">
      {letter}
    </span>
  );
}

export default function CaptainSquadClient() {
  const { t } = useLanguage();
  const { data, isPending, error } = useQuery({
    queryKey: ["captain-dashboard"],
    queryFn: getCaptainDashboard,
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

  const squadQuery = useQuery({
    queryKey: ["team", teamId],
    queryFn: () => getTeam(teamId),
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

  const squad = squadQuery.data?.squad ?? [];
  const allPlayers = playersQuery.data?.players ?? [];
  const pendingRequests = (requestsQuery.data?.requests ?? []).filter(
    (r) => r.status === "pending",
  );
  const requestedPlayerIds = new Set(
    pendingRequests
      .map((r) => r.playerId)
      .filter((id): id is string => id !== null),
  );
  // Without a search term the picker lists free players; while
  // searching it shows every match so taken players are visible too.
  const pickerPlayers = search
    ? allPlayers
    : allPlayers.filter((p) => !p.teamId);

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
        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 ${
          rel === "requested" ? "opacity-60" : ""
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <div className="min-w-0">
            <p className="truncate font-semibold">{p.name}</p>
            <p className="text-xs text-muted-foreground">{p.position ?? "—"}</p>
          </div>
          <CategoryChip value={p.category} />
        </div>
        {rel === "free" &&
          (sectionFull ? (
            <span className="flex items-center gap-2">
              <span className="rounded-full bg-status-green px-2.5 py-0.5 text-xs font-semibold text-white">
                {t("freePlayer")}
              </span>
              <button
                type="button"
                disabled
                title={t("categoryFull")}
                className="cursor-not-allowed rounded-full border border-border px-3.5 py-1.5 text-xs font-semibold opacity-50"
              >
                {t("requestAdd")}
              </button>
            </span>
          ) : (
            <span className="flex items-center gap-2">
              <span className="rounded-full bg-status-green px-2.5 py-0.5 text-xs font-semibold text-white">
                {t("freePlayer")}
              </span>
              <button
                type="button"
                disabled={requestMutation.isPending}
                onClick={() => {
                  setFeedback(null);
                  requestMutation.mutate(p.id);
                }}
                className="rounded-full bg-crimson-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
              >
                {t("requestAdd")}
              </button>
            </span>
          ))}
        {rel === "requested" && (
          <span className="flex items-center gap-2">
            <StatusBadge status="pending" />
            <button
              type="button"
              disabled
              className="cursor-not-allowed rounded-full border border-border px-3.5 py-1.5 text-xs font-semibold opacity-50"
            >
              {t("requested")}
            </button>
          </span>
        )}
        {rel === "own" && (
          <span className="rounded-full bg-card-elevated px-2.5 py-0.5 text-xs font-semibold">
            {t("inYourTeam")}
          </span>
        )}
        {rel === "other" && (
          <span className="flex items-center gap-2">
            <span className="rounded-full bg-status-amber px-2.5 py-0.5 text-xs font-semibold text-white">
              {t("inAnotherTeam")}: {p.teamName ?? "—"}
            </span>
            <button
              type="button"
              disabled
              title={t("onlyAdminCanSwitch")}
              className="cursor-not-allowed rounded-full border border-border px-3.5 py-1.5 text-xs font-semibold opacity-50"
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
      <Section title={`${t("roster")} (${squad.length})`}>
        {squadQuery.isPending ? (
          <TableSkeleton rows={4} />
        ) : squad.length ? (
          <div className="space-y-2">
            {squad.map((member) => (
              <div
                key={member.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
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
                    <p className="flex items-center gap-2 font-semibold">
                      <span className="truncate">{member.name}</span>
                      <CategoryChip value={member.category} />
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {member.position ?? "—"} · {member.roles.join(", ")}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingRemove(member)}
                  className="rounded-full border border-status-red/50 px-3.5 py-1.5 text-xs font-semibold text-status-red transition hover:bg-status-red hover:text-white"
                >
                  {t("remove")}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState message={t("emptyRoster")} />
        )}
      </Section>

      <Section
        title={`${t("pendingRequestsTitle")} (${pendingRequests.length})`}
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

      <Section title={t("addPlayer")}>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("searchPlayers")}
          aria-label={t("searchPlayers")}
          className="w-full max-w-md rounded-xl border border-border bg-card px-4 py-2.5 text-sm outline-none transition focus:border-gold-400"
        />
        {feedback && (
          <p
            className={`mt-3 rounded-xl px-4 py-3 text-sm ${
              feedback.kind === "ok"
                ? "bg-status-green/10 text-status-green"
                : "bg-status-red/10 text-status-red"
            }`}
            role="status"
          >
            {feedback.text}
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
                <div key={group.letter ?? "others"}>
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-bold">
                      {group.letter
                        ? `${t("category")} ${group.letter}`
                        : t("others")}
                    </h4>
                    {group.letter && (
                      <span className="text-xs text-muted-foreground">
                        {t("categoryQuota")
                          .replace("{count}", String(used))
                          .replace("{limit}", String(categoryLimit))}
                      </span>
                    )}
                    {full && (
                      <span className="rounded-full bg-status-red px-2.5 py-0.5 text-xs font-semibold text-white">
                        {t("categoryFull")}
                      </span>
                    )}
                  </div>
                  <div className={`space-y-2 ${full ? "opacity-60" : ""}`}>
                    {group.players.map((p) => playerRow(p, full))}
                  </div>
                </div>
              );
            })
          ) : (
            <EmptyState message={t("emptyRoster")} />
          )}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          {t("squadApprovalNote")}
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
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-border bg-card px-4 py-3 opacity-70">
      <div className="flex min-w-0 items-center gap-3">
        {player?.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={player.image}
            alt={player.name ?? ""}
            className="h-9 w-9 rounded-full object-cover grayscale"
          />
        ) : (
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-card-elevated text-xs font-bold text-muted-foreground">
            {(player?.name ?? "?").slice(0, 2).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-semibold">
            <span className="truncate">{player?.name ?? "—"}</span>
            <CategoryChip value={player?.category} />
          </p>
          <p className="text-xs text-muted-foreground">
            {player?.position ?? "—"}
          </p>
        </div>
      </div>
      <span className="flex items-center gap-2">
        <StatusBadge status={request.status} />
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="rounded-full border border-border px-3.5 py-1.5 text-xs font-semibold transition hover:border-status-red hover:text-status-red disabled:opacity-60"
        >
          {t("cancelRequest")}
        </button>
      </span>
    </div>
  );
}

"use client";

import { useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  addPlayerToTeam,
  getCaptainDashboard,
  getTeam,
  listPlayers,
  removePlayerFromTeam,
  type Player,
  type SquadUser,
} from "@/lib/core-api";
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
 * Captain "Team Squad" (Phase 7).
 *
 * UI choice (reported in the README): the player picker searches ALL
 * players, not only free ones, so the captain can SEE who is taken:
 *  - free player        -> badge "free" + working Add button
 *  - player in a team   -> badge with that team's name + Add DISABLED
 *    with the reason ("only an admin can switch") — the button is
 *    never offered, so the common path cannot even attempt it
 *  - player already in  -> badge "already in your team"
 *    the captain's team
 * The server rule is still the real boundary: if an add is attempted
 * for a taken player (stale list, direct API call), Express answers
 * 409 PLAYER_IN_OTHER_TEAM and that error is surfaced here as the
 * dedicated Bangla message (errPlayerInOtherTeam).
 */
export default function CaptainSquadClient() {
  const { t } = useLanguage();
  const { data, isPending, error } = useQuery({
    queryKey: ["captain-dashboard"],
    queryFn: getCaptainDashboard,
  });

  return (
    <>
      <PageTitle>{t("teamSquad")}</PageTitle>
      <QueryState isPending={isPending} error={error}>
        {data &&
          (data.team === null ? (
            <div className="mt-6">
              <EmptyState message={t("noTeamAssignedText")} />
            </div>
          ) : (
            <SquadManager teamId={data.team.id} />
          ))}
      </QueryState>
    </>
  );
}

function SquadManager({ teamId }: { teamId: string }) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState<
    { kind: "ok" | "error"; text: string } | null
  >(null);
  const [pendingRemove, setPendingRemove] = useState<SquadUser | null>(null);

  const squadQuery = useQuery({
    queryKey: ["team", teamId],
    queryFn: () => getTeam(teamId),
  });
  const playersQuery = useQuery({
    queryKey: ["players", search],
    queryFn: () => listPlayers({ q: search || undefined }),
  });

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["team", teamId] });
    void queryClient.invalidateQueries({ queryKey: ["players"] });
    void queryClient.invalidateQueries({ queryKey: ["captain-dashboard"] });
  };

  const addMutation = useMutation({
    mutationFn: (playerId: string) => addPlayerToTeam(teamId, playerId),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("playerAdded") });
      invalidate();
    },
    onError: (err) => setFeedback({ kind: "error", text: errorMessage(t, err) }),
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
  // Without a search term the picker lists free players; while
  // searching it shows every match so taken players are visible too.
  const pickerPlayers = search
    ? allPlayers
    : allPlayers.filter((p) => !p.teamId);

  const relation = (p: Player): "free" | "own" | "other" =>
    !p.teamId ? "free" : p.teamId === teamId ? "own" : "other";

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
                    <p className="truncate font-semibold">{member.name}</p>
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
        <div className="mt-4 space-y-2">
          {playersQuery.isPending ? (
            <TableSkeleton rows={3} />
          ) : pickerPlayers.length ? (
            pickerPlayers.map((p) => {
              const rel = relation(p);
              return (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{p.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {p.position ?? "—"}
                    </p>
                  </div>
                  {rel === "free" && (
                    <span className="flex items-center gap-2">
                      <span className="rounded-full bg-status-green px-2.5 py-0.5 text-xs font-semibold text-white">
                        {t("freePlayer")}
                      </span>
                      <button
                        type="button"
                        disabled={addMutation.isPending}
                        onClick={() => {
                          setFeedback(null);
                          addMutation.mutate(p.id);
                        }}
                        className="rounded-full bg-crimson-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
                      >
                        {t("add")}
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
                        {t("add")}
                      </button>
                    </span>
                  )}
                </div>
              );
            })
          ) : (
            <EmptyState message={t("emptyRoster")} />
          )}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          {t("onlyAdminCanSwitch")} — {t("errPlayerInOtherTeam")}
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

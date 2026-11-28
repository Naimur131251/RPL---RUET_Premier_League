"use client";

import { useState } from "react";
import Link from "next/link";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  createTeam,
  getTeam,
  listPlayers,
  listTeams,
  setTeamStatus,
  updateTeam,
  type Team,
  type TeamStatus,
} from "@/lib/core-api";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import {
  ConfirmDialog,
  PageTitle,
  QueryState,
  errorMessage,
} from "../shared";
import { FeedbackBanner, inputClass, type Feedback } from "./dialogs";

/**
 * Admin Team Management (Phase 8) on the Phase 6 team endpoints:
 * search + status + captain filters, an expandable squad view per
 * team (captain name as the header), Create/Edit forms and the
 * status actions (Approve / Reject / Suspend / Activate — Reject
 * and Suspend ask for confirmation). Player switching lives on the
 * team details page and in Player Management.
 */
export default function AdminTeamsClient() {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [captainId, setCaptainId] = useState("");
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [editTeam, setEditTeam] = useState<Team | null>(null);
  const [statusAction, setStatusAction] = useState<{
    team: Team;
    status: TeamStatus;
    message: string;
  } | null>(null);

  const { data, isPending, error } = useQuery({
    queryKey: ["teams", { q, status, captainId }],
    queryFn: () =>
      listTeams({
        q: q || undefined,
        status: status || undefined,
        captainId: captainId || undefined,
      }),
  });
  const teams = data?.teams ?? [];

  const { data: playersData } = useQuery({
    queryKey: ["players", "all"],
    queryFn: () => listPlayers({}),
  });
  const allPlayers = playersData?.players ?? [];

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["teams"] });

  const statusMutation = useMutation({
    mutationFn: (action: { team: Team; status: TeamStatus }) =>
      setTeamStatus(action.team.id, action.status),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("teamStatusUpdated") });
      setStatusAction(null);
      void invalidate();
    },
    onError: (err) => {
      setFeedback({ kind: "error", text: errorMessage(t, err) });
      setStatusAction(null);
    },
  });

  const askStatus = (team: Team, next: TeamStatus, confirm = false) => {
    setFeedback(null);
    if (confirm) {
      setStatusAction({
        team,
        status: next,
        message:
          next === "rejected"
            ? t("rejectTeamConfirm")
            : t("suspendTeamConfirm"),
      });
    } else {
      statusMutation.mutate({ team, status: next });
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageTitle>{t("teamManagement")}</PageTitle>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500"
        >
          {t("createTeam")}
        </button>
      </div>

      {showCreate && (
        <TeamForm
          players={allPlayers}
          onDone={() => {
            setShowCreate(false);
            setFeedback({ kind: "ok", text: t("teamSaved") });
            void invalidate();
          }}
        />
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("searchTeams")}
          aria-label={t("search")}
          className={inputClass}
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label={t("status")}
          className={inputClass}
        >
          <option value="">{t("allStatuses")}</option>
          {(["pending", "approved", "active", "suspended", "rejected"] as const).map(
            (s) => (
              <option key={s} value={s}>
                {t(`status_${s}` as MessageKey)}
              </option>
            )
          )}
        </select>
        <select
          value={captainId}
          onChange={(e) => setCaptainId(e.target.value)}
          aria-label={t("captainFilter")}
          className={inputClass}
        >
          <option value="">{t("allCaptains")}</option>
          {allPlayers.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-4">
        <FeedbackBanner feedback={feedback} />
      </div>

      <QueryState isPending={isPending} error={error}>
        {teams.length ? (
          <div className="mt-5 space-y-3">
            {teams.map((team) => (
              <article
                key={team.id}
                className="rounded-2xl border border-border bg-card p-5 shadow"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {team.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={team.logoUrl}
                        alt={team.name ?? ""}
                        className="h-12 w-12 rounded-xl object-cover"
                      />
                    ) : (
                      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy-900 text-sm font-bold text-gold-400">
                        {(team.name ?? "?").slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate font-bold">{team.name}</h2>
                        <StatusBadge status={team.status} />
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {t("captain")}: {team.captainName ?? "—"} ·{" "}
                        {t("squadCount")}: {team.playerCount}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(expandedId === team.id ? null : team.id)
                      }
                      className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold transition hover:border-gold-400"
                    >
                      {t("squad")}
                    </button>
                    <Link
                      href={`/admin/teams/${team.id}`}
                      className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold transition hover:border-gold-400"
                    >
                      {t("viewDetails")}
                    </Link>
                    <button
                      type="button"
                      onClick={() => setEditTeam(team)}
                      className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold transition hover:border-gold-400"
                    >
                      {t("edit")}
                    </button>
                    {team.status === "pending" && (
                      <>
                        <button
                          type="button"
                          onClick={() => askStatus(team, "approved")}
                          className="rounded-full border border-status-green/50 px-3 py-1.5 text-xs font-semibold text-status-green transition hover:bg-status-green hover:text-white"
                        >
                          {t("approve")}
                        </button>
                        <button
                          type="button"
                          onClick={() => askStatus(team, "rejected", true)}
                          className="rounded-full border border-status-red/50 px-3 py-1.5 text-xs font-semibold text-status-red transition hover:bg-status-red hover:text-white"
                        >
                          {t("reject")}
                        </button>
                      </>
                    )}
                    {(team.status === "approved" || team.status === "active") && (
                      <button
                        type="button"
                        onClick={() => askStatus(team, "suspended", true)}
                        className="rounded-full border border-status-amber/60 px-3 py-1.5 text-xs font-semibold text-status-amber transition hover:bg-status-amber hover:text-white"
                      >
                        {t("suspend")}
                      </button>
                    )}
                    {team.status === "suspended" && (
                      <button
                        type="button"
                        onClick={() => askStatus(team, "active")}
                        className="rounded-full border border-status-green/50 px-3 py-1.5 text-xs font-semibold text-status-green transition hover:bg-status-green hover:text-white"
                      >
                        {t("activate")}
                      </button>
                    )}
                    {team.status === "rejected" && (
                      <button
                        type="button"
                        onClick={() => askStatus(team, "approved")}
                        className="rounded-full border border-status-green/50 px-3 py-1.5 text-xs font-semibold text-status-green transition hover:bg-status-green hover:text-white"
                      >
                        {t("approve")}
                      </button>
                    )}
                  </div>
                </div>

                {expandedId === team.id && <SquadView teamId={team.id} />}
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-5">
            <EmptyState message={t("emptyTeams")} />
          </div>
        )}
      </QueryState>

      {editTeam && (
        <TeamForm
          team={editTeam}
          players={allPlayers}
          onDone={() => {
            setEditTeam(null);
            setFeedback({ kind: "ok", text: t("teamSaved") });
            void invalidate();
          }}
          onCancel={() => setEditTeam(null)}
        />
      )}

      <ConfirmDialog
        open={statusAction !== null}
        message={statusAction?.message ?? ""}
        busy={statusMutation.isPending}
        onCancel={() => setStatusAction(null)}
        onConfirm={() => statusAction && statusMutation.mutate(statusAction)}
      />
    </>
  );
}

/** Expandable squad list (captain name heads the parent card). */
function SquadView({ teamId }: { teamId: string }) {
  const { t } = useLanguage();
  const { data, isPending, error } = useQuery({
    queryKey: ["team-details", teamId],
    queryFn: () => getTeam(teamId),
  });
  return (
    <div className="mt-4 border-t border-border pt-3">
      <QueryState isPending={isPending} error={error}>
        {data &&
          (data.squad.length ? (
            <ul className="divide-y divide-border">
              {data.squad.map((player) => (
                <li
                  key={player.id}
                  className="flex items-center justify-between gap-3 py-2 text-sm"
                >
                  <span className="font-medium">{player.name}</span>
                  <span className="text-muted-foreground">
                    {player.position ?? ""}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t("noSquad")}</p>
          ))}
      </QueryState>
    </div>
  );
}

/** Create (no `team` prop) or Edit (admin fields) team form. */
function TeamForm({
  team,
  players,
  onDone,
  onCancel,
}: {
  team?: Team;
  players: { id: string; name: string | null }[];
  onDone: () => void;
  onCancel?: () => void;
}) {
  const { t } = useLanguage();
  const [name, setName] = useState(team?.name ?? "");
  const [logoUrl, setLogoUrl] = useState(team?.logoUrl ?? "");
  const [description, setDescription] = useState(team?.description ?? "");
  const [captainId, setCaptainId] = useState(team?.captainId ?? "");
  const [status, setStatus] = useState<"pending" | "approved">("pending");
  const [feedback, setFeedback] = useState<Feedback>(null);

  const mutation = useMutation({
    mutationFn: () =>
      team
        ? updateTeam(team.id, {
            name: name.trim(),
            description: description.trim(),
            logoUrl: logoUrl.trim(),
            captainId,
          })
        : createTeam({
            name: name.trim(),
            logoUrl: logoUrl.trim() || undefined,
            description: description.trim() || undefined,
            captainId,
            status,
          }),
    onSuccess: onDone,
    onError: (err) =>
      setFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

  const form = (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setFeedback(null);
        mutation.mutate();
      }}
    >
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">{t("name")}</span>
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={inputClass}
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">
          {t("logoUrl")}
        </span>
        <input
          type="url"
          value={logoUrl}
          onChange={(e) => setLogoUrl(e.target.value)}
          placeholder="https://…"
          className={inputClass}
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">
          {t("description")}
        </span>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          className={inputClass}
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">
          {t("captain")}
        </span>
        <select
          required
          value={captainId}
          onChange={(e) => setCaptainId(e.target.value)}
          className={inputClass}
        >
          <option value="">{t("selectCaptain")}</option>
          {players.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      {!team && (
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">
            {t("status")}
          </span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as "pending" | "approved")}
            className={inputClass}
          >
            <option value="pending">{t("status_pending")}</option>
            <option value="approved">{t("status_approved")}</option>
          </select>
        </label>
      )}
      <FeedbackBanner feedback={feedback} />
      <div className="flex justify-end gap-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full border border-border px-4 py-2 text-sm font-semibold transition hover:border-gold-400"
          >
            {t("cancel")}
          </button>
        )}
        <button
          type="submit"
          disabled={mutation.isPending || !name.trim() || !captainId}
          className="rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
        >
          {t("save")}
        </button>
      </div>
    </form>
  );

  if (!team) {
    return (
      <section className="mt-5 rounded-2xl border border-border bg-card p-6 shadow">
        <h2 className="mb-4 text-lg font-bold">{t("createTeam")}</h2>
        {form}
      </section>
    );
  }
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl">
        <h2 className="mb-4 text-lg font-bold">{t("editTeam")}</h2>
        {form}
      </div>
    </div>
  );
}

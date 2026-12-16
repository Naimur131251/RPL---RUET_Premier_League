"use client";

import { useState } from "react";
import Link from "next/link";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  listApprovedApplicants,
  listTeams,
  listTournaments,
} from "@/lib/core-api";
import { listAdminUsers } from "@/lib/admin-api";
import {
  createMatch,
  deleteMatch,
  listMatchesAuth,
  setMatchStatus,
  updateMatch,
  type AuthMatch,
  type MatchStatus,
} from "@/lib/match-api";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import {
  formatDate,
  roundLabel,
  statusLabel,
} from "@/components/public/public-utils";
import { useLanguage } from "@/components/language/LanguageProvider";
import {
  ConfirmDialog,
  MatchKindBadge,
  QueryState,
  errorMessage,
} from "../shared";
import { roleLabel } from "@/lib/roles";
import RplIcon from "@/components/icons/RplIcon";
import { OpsHeader } from "./ops-ui";
import { FeedbackBanner, inputClass, type Feedback } from "./dialogs";

/**
 * Admin Match Management (Phase 9) — fixture create/edit, restricted
 * status actions and delete.
 *
 * Round 3: the tournament is OPTIONAL. With one chosen, the match is
 * a TOURNAMENT match and the Team A / Team B selects list ONLY that
 * tournament's approved applicants (the server re-checks the same
 * rule, 409 TEAM_NOT_APPROVED_FOR_TOURNAMENT). With none, it is a
 * NORMAL match between any approved teams. A same-date + same-time
 * clash comes back as a warning in the save feedback.
 * Status buttons mirror the server's transition map (scheduled ->
 * postponed/cancelled, postponed -> scheduled, live ->
 * postponed/cancelled); going live happens only from the scorer
 * console, completion only via result verification.
 */

const STATUS_FILTERS = [
  "scheduled",
  "live",
  "completed",
  "postponed",
  "cancelled",
] as const;

const TRANSITIONS: Record<string, { to: MatchStatus; labelKey: "postpone" | "cancelMatch" | "reschedule" }[]> = {
  scheduled: [
    { to: "postponed", labelKey: "postpone" },
    { to: "cancelled", labelKey: "cancelMatch" },
  ],
  postponed: [{ to: "scheduled", labelKey: "reschedule" }],
  live: [
    { to: "postponed", labelKey: "postpone" },
    { to: "cancelled", labelKey: "cancelMatch" },
  ],
};

export default function AdminMatchesClient() {
  const { t, lang } = useLanguage();
  const [tournamentFilter, setTournamentFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [creating, setCreating] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const { data: tournamentsData } = useQuery({
    queryKey: ["tournaments", {}],
    queryFn: () => listTournaments({}),
  });
  const tournaments = tournamentsData?.tournaments ?? [];

  const { data, isPending, error } = useQuery({
    queryKey: [
      "matches",
      { tournamentFilter, statusFilter, dateFilter },
    ],
    queryFn: () =>
      listMatchesAuth({
        tournamentId: tournamentFilter || undefined,
        status: statusFilter || undefined,
        date: dateFilter || undefined,
      }),
  });
  const matches = data?.matches ?? [];

  return (
    <>
      <OpsHeader
        icon="calendar"
        eyebrow={roleLabel("admin", lang)}
        title={t("matchManagement")}
        actions={
          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            aria-expanded={creating}
            className="rpl-btn rpl-btn-primary"
          >
            <RplIcon name="plus" size={18} />
            {t("createMatch")}
          </button>
        }
      />
      <div className="mt-4">
        <FeedbackBanner feedback={feedback} />
      </div>

      <div className="rpl-card mt-5 grid gap-3 p-4 sm:grid-cols-3 sm:p-5">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("tournament")}
          <select
            value={tournamentFilter}
            onChange={(e) => setTournamentFilter(e.target.value)}
            className={inputClass}
          >
            <option value="">{t("all")}</option>
            {tournaments.map((tn) => (
              <option key={tn.id} value={tn.id}>
                {tn.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("status")}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={inputClass}
          >
            <option value="">{t("allStatuses")}</option>
            {STATUS_FILTERS.map((s) => (
              <option key={s} value={s}>
                {statusLabel(t, s)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("date")}
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className={inputClass}
          />
        </label>
      </div>

      {creating && (
        <MatchForm
          key="create"
          onDone={(fb) => {
            setCreating(false);
            setFeedback(fb);
          }}
        />
      )}

      <QueryState isPending={isPending} error={error}>
        {matches.length ? (
          <div className="mt-6 space-y-3">
            {matches.map((match) => (
              <MatchRow
                key={match.id}
                match={match}
                onFeedback={setFeedback}
              />
            ))}
          </div>
        ) : (
          <div className="mt-6">
            <EmptyState message={t("noMatches")} />
          </div>
        )}
      </QueryState>
    </>
  );
}

function MatchRow({
  match,
  onFeedback,
}: {
  match: AuthMatch;
  onFeedback: (fb: Feedback) => void;
}) {
  const { t, lang } = useLanguage();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["matches"] });

  const statusMutation = useMutation({
    mutationFn: (status: MatchStatus) => setMatchStatus(match.id, status),
    onSuccess: () => {
      onFeedback({ kind: "ok", text: t("statusUpdated") });
      invalidate();
    },
    onError: (err) =>
      onFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteMatch(match.id),
    onSuccess: () => {
      setConfirmDelete(false);
      onFeedback({ kind: "ok", text: t("matchDeleted") });
      invalidate();
    },
    onError: (err) => {
      setConfirmDelete(false);
      onFeedback({ kind: "error", text: errorMessage(t, err) });
    },
  });

  const transitions = TRANSITIONS[match.status ?? ""] ?? [];

  return (
    <div
      className={`rpl-card p-4 sm:p-5 ${
        match.status === "live" ? "border-l-4 border-l-crimson-600" : ""
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="rpl-stat-label">
          {match.tournamentName ?? ""}
          {match.round ? ` · ${roundLabel(t, match.round)}` : ""}
          {match.matchNumber ? ` · #${match.matchNumber}` : ""}
        </p>
        <div className="flex items-center gap-2">
          <MatchKindBadge kind={match.kind} />
          <StatusBadge status={match.status} />
          <span className="rpl-badge rpl-badge-muted">
            {t("resultStatus")}: {statusLabel(t, match.resultStatus)}
          </span>
        </div>
      </div>

      <p className="mt-2 text-base font-bold leading-tight sm:text-lg">
        {match.teamA?.name ?? "—"}{" "}
        <span className="text-sm font-black tracking-wide text-crimson-600 dark:text-crimson-500">
          VS
        </span>{" "}
        {match.teamB?.name ?? "—"}
      </p>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-sm tabular-nums text-muted-foreground">
        <RplIcon name="calendar" size={16} />
        {formatDate(match.date, lang)}
        {match.time ? ` · ${match.time}` : ""}
        {match.venue ? ` · ${match.venue}` : ""}
        {match.assignedModeratorName
          ? ` · ${t("assignedModerator")}: ${match.assignedModeratorName}`
          : ""}
      </p>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-sm">
        <span className="text-muted-foreground" aria-hidden>
          <RplIcon name="lock" size={16} />
        </span>
        <span className="font-medium text-muted-foreground">{t("scorer")}: </span>
        {match.scorer
          ? match.scorer.scorerName ?? "—"
          : match.scorerStale
            ? t("lockStale")
            : t("noScorer")}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        {(match.status === "scheduled" || match.status === "live") && (
          <Link
            href={`/moderator/live/${match.id}`}
            className="rpl-btn rpl-btn-gold px-4"
          >
            <RplIcon name="radio" size={18} />
            {t("liveConsole")}
          </Link>
        )}
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          aria-expanded={editing}
          className="rpl-btn rpl-btn-outline px-4"
        >
          <RplIcon name="pencil" size={16} />
          {t("editMatch")}
        </button>
        {transitions.map((tr) => (
          <button
            key={tr.to}
            type="button"
            disabled={statusMutation.isPending}
            onClick={() => statusMutation.mutate(tr.to)}
            className="rpl-btn rpl-btn-outline px-4"
          >
            {t(tr.labelKey)}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="rpl-btn rpl-btn-danger px-4"
        >
          <RplIcon name="trash" size={16} />
          {t("deleteMatch")}
        </button>
      </div>

      {editing && (
        <MatchForm
          key={match.id}
          initial={match}
          onDone={(fb) => {
            setEditing(false);
            onFeedback(fb);
          }}
        />
      )}

      <ConfirmDialog
        open={confirmDelete}
        message={t("deleteMatchConfirm")}
        busy={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}

/**
 * Create/edit fixture form. With a tournament chosen, team selects
 * list only its APPROVED applicants; without one (a normal match)
 * they list all approved/active teams.
 */
function MatchForm({
  initial,
  onDone,
}: {
  initial?: AuthMatch;
  onDone: (fb: Feedback) => void;
}) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const editing = Boolean(initial);
  const fixtureFrozen =
    initial?.status === "live" || initial?.status === "completed";

  const [tournamentId, setTournamentId] = useState(initial?.tournamentId ?? "");
  const [teamAId, setTeamAId] = useState(initial?.teamA?.id ?? "");
  const [teamBId, setTeamBId] = useState(initial?.teamB?.id ?? "");
  const [date, setDate] = useState(initial?.date ?? "");
  const [time, setTime] = useState(initial?.time ?? "");
  const [venue, setVenue] = useState(initial?.venue ?? "");
  const [round, setRound] = useState(initial?.round ?? "");
  const [matchNumber, setMatchNumber] = useState(
    initial?.matchNumber != null ? String(initial.matchNumber) : ""
  );
  const [format, setFormat] = useState(initial?.format ?? "");
  const [moderatorId, setModeratorId] = useState(
    initial?.assignedModeratorId ?? ""
  );
  const [localError, setLocalError] = useState<string | null>(null);

  const { data: tournamentsData } = useQuery({
    queryKey: ["tournaments", {}],
    queryFn: () => listTournaments({}),
  });
  const tournaments = tournamentsData?.tournaments ?? [];

  const { data: applicantsData } = useQuery({
    queryKey: ["approved-applicants", tournamentId],
    queryFn: () => listApprovedApplicants(tournamentId),
    enabled: Boolean(tournamentId),
  });
  const { data: allTeamsData } = useQuery({
    queryKey: ["teams", "match-form"],
    queryFn: () => listTeams({}),
    enabled: !tournamentId,
  });
  const teamOptions = tournamentId
    ? (applicantsData?.teams ?? []).map((tm) => ({
        id: tm.teamId,
        name: tm.teamName ?? tm.teamId,
      }))
    : (allTeamsData?.teams ?? [])
        .filter((tm) => tm.status === "approved" || tm.status === "active")
        .map((tm) => ({ id: tm.id, name: tm.name ?? tm.id }));

  const { data: moderatorsData } = useQuery({
    queryKey: ["admin-users", { role: "moderator" }],
    queryFn: () => listAdminUsers({ role: "moderator", limit: 100 }),
  });
  const moderators = moderatorsData?.users ?? [];

  const mutation = useMutation({
    mutationFn: async () => {
      const payload = {
        date,
        time: time || undefined,
        venue: venue || undefined,
        round: round || undefined,
        matchNumber: matchNumber ? Number(matchNumber) : undefined,
        format: format || undefined,
        assignedModeratorId: moderatorId || null,
      };
      if (initial) {
        return updateMatch(initial.id, {
          ...payload,
          ...(fixtureFrozen
            ? {}
            : { tournamentId: tournamentId || null, teamAId, teamBId }),
        });
      }
      return createMatch({
        tournamentId: tournamentId || null,
        teamAId,
        teamBId,
        ...payload,
      });
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["matches"] });
      const clash = result.warnings?.includes("TEAM_SCHEDULE_CLASH");
      onDone({
        kind: "ok",
        text:
          (editing ? t("matchUpdated") : t("matchCreated")) +
          (clash ? ` ${t("scheduleClashWarning")}` : ""),
      });
    },
    onError: (err) =>
      onDone({ kind: "error", text: errorMessage(t, err) }),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fixtureFrozen && teamAId && teamAId === teamBId) {
      setLocalError(t("errSameTeam"));
      return;
    }
    setLocalError(null);
    mutation.mutate();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rpl-card rpl-card-pad mt-5 space-y-4"
    >
      <h2 className="flex items-center gap-2.5 text-lg font-bold">
        <span
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted text-crimson-600 dark:text-gold-400"
          aria-hidden
        >
          <RplIcon name="calendar" size={18} />
        </span>
        {editing ? t("editMatch") : t("createMatch")}
      </h2>
      {!fixtureFrozen && tournamentId && (
        <p className="text-sm text-muted-foreground">{t("approvedTeamsOnly")}</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("tournament")}
          <select
            disabled={fixtureFrozen}
            value={tournamentId}
            onChange={(e) => {
              setTournamentId(e.target.value);
              setTeamAId("");
              setTeamBId("");
            }}
            className={inputClass}
          >
            <option value="">{t("normalMatchOption")}</option>
            {tournaments.map((tn) => (
              <option key={tn.id} value={tn.id}>
                {tn.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("assignedModerator")}
          <select
            value={moderatorId}
            onChange={(e) => setModeratorId(e.target.value)}
            className={inputClass}
          >
            <option value="">{t("none")}</option>
            {moderators.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name ?? u.email ?? u.id}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("teamA")}
          <select
            required
            disabled={fixtureFrozen}
            value={teamAId}
            onChange={(e) => setTeamAId(e.target.value)}
            className={inputClass}
          >
            <option value="">{t("selectTeam")}</option>
            {teamOptions.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("teamB")}
          <select
            required
            disabled={fixtureFrozen}
            value={teamBId}
            onChange={(e) => setTeamBId(e.target.value)}
            className={inputClass}
          >
            <option value="">{t("selectTeam")}</option>
            {teamOptions.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("date")}
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("time")}
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("venue")}
          <input
            type="text"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("round")}
          <input
            type="text"
            value={round}
            onChange={(e) => setRound(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("matchNumber")}
          <input
            type="number"
            min={0}
            value={matchNumber}
            onChange={(e) => setMatchNumber(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("format")}
          <input
            type="text"
            value={format}
            onChange={(e) => setFormat(e.target.value)}
            className={inputClass}
          />
        </label>
      </div>
      {localError && (
        <p className="rpl-error-text flex items-center gap-1.5"><RplIcon name="alert" size={16} />{localError}</p>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={mutation.isPending}
          className="rpl-btn rpl-btn-primary"
        >
          <RplIcon name="save" size={18} />
          {t("save")}
        </button>
      </div>
    </form>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { fetchMe } from "@/lib/api";
import {
  listApprovedApplicants,
  listTeams,
  listTournaments,
} from "@/lib/core-api";
import {
  createMatch,
  listMatchesAuth,
  updateMatch,
  type AuthMatch,
} from "@/lib/match-api";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { formatDate } from "@/components/public/public-utils";
import { useLanguage } from "@/components/language/LanguageProvider";
import {
  MatchKindBadge,
  PageTitle,
  QueryState,
  errorMessage,
} from "../shared";
import { FeedbackBanner, inputClass, type Feedback } from "../admin/dialogs";

/**
 * Moderator Match Management (Phase 10).
 *
 * Create: the same fixture fields as the admin form. Round 3: the
 * tournament is optional — with one chosen, teams come ONLY from
 * its approved applicants (the server re-checks: 409
 * TEAM_NOT_APPROVED_FOR_TOURNAMENT); without one the match is a
 * standalone NORMAL match between approved teams. One deliberate
 * difference from admin: a moderator's fixture is assigned to
 * THEMSELVES — the assigned-moderator field is locked to self,
 * because a moderator must never hand scoring duty to someone else;
 * reassignment is an admin action.
 *
 * Edit: only date/time/venue, matching the server rule for
 * moderators (PATCH /matches/:id allows moderators exactly those
 * fields on their own assigned matches). Teams, status and the
 * scorer lock are NOT editable here — status flows through the
 * console/admin, scoring through the live console.
 */
export default function ModeratorManageClient() {
  const { t } = useLanguage();
  const [creating, setCreating] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const { data: me } = useQuery({ queryKey: ["auth-me"], queryFn: fetchMe });

  const { data, isPending, error } = useQuery({
    queryKey: ["matches", { scope: "moderator-manage" }],
    queryFn: () => listMatchesAuth({}),
  });
  const mine = (data?.matches ?? []).filter(
    (m) => me && m.assignedModeratorId === me.id
  );

  return (
    <>
      <PageTitle>{t("matchManagement")}</PageTitle>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        {t("moderatorMatchManageNote")}
      </p>
      <div className="mt-4">
        <FeedbackBanner feedback={feedback} />
      </div>

      <button
        type="button"
        onClick={() => setCreating((v) => !v)}
        className="mt-5 rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500"
      >
        {t("createMatch")}
      </button>

      {creating && me && (
        <CreateMatchForm
          key="create"
          myId={me.id}
          myName={me.name ?? ""}
          onDone={(fb) => {
            setCreating(false);
            setFeedback(fb);
          }}
        />
      )}

      <QueryState isPending={isPending} error={error}>
        {mine.length ? (
          <div className="mt-6 space-y-3">
            {mine.map((match) => (
              <ManageRow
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

function ManageRow({
  match,
  onFeedback,
}: {
  match: AuthMatch;
  onFeedback: (fb: Feedback) => void;
}) {
  const { t, lang } = useLanguage();
  const [editing, setEditing] = useState(false);
  const scorable = match.status === "scheduled" || match.status === "live";

  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {match.tournamentName ?? ""}
          {match.round ? ` · ${match.round}` : ""}
          {match.matchNumber ? ` · #${match.matchNumber}` : ""}
        </p>
        <span className="flex items-center gap-2">
          <MatchKindBadge kind={match.kind} />
          <StatusBadge status={match.status} />
        </span>
      </div>
      <p className="mt-2 font-bold">
        {match.teamA?.name ?? "—"} <span className="text-crimson-500">VS</span>{" "}
        {match.teamB?.name ?? "—"}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {formatDate(match.date, lang)}
        {match.time ? ` · ${match.time}` : ""}
        {match.venue ? ` · ${match.venue}` : ""}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {scorable && (
          <Link
            href={`/moderator/live/${match.id}`}
            className="rounded-full bg-gold-400 px-4 py-2 text-sm font-semibold text-navy-950 transition hover:bg-gold-500"
          >
            {t("liveConsole")}
          </Link>
        )}
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className="rounded-full border border-border px-4 py-2 text-sm font-semibold transition hover:border-gold-400"
        >
          {t("editScheduleOnly")}
        </button>
      </div>
      {editing && (
        <ScheduleForm
          key={match.id}
          match={match}
          onDone={(fb) => {
            setEditing(false);
            onFeedback(fb);
          }}
        />
      )}
    </div>
  );
}

/** Date/time/venue only — the exact fields the server lets a moderator change. */
function ScheduleForm({
  match,
  onDone,
}: {
  match: AuthMatch;
  onDone: (fb: Feedback) => void;
}) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [date, setDate] = useState(match.date ?? "");
  const [time, setTime] = useState(match.time ?? "");
  const [venue, setVenue] = useState(match.venue ?? "");

  const mutation = useMutation({
    mutationFn: () =>
      updateMatch(match.id, {
        date,
        time: time || undefined,
        venue: venue || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["matches"] });
      onDone({ kind: "ok", text: t("matchUpdated") });
    },
    onError: (err) => onDone({ kind: "error", text: errorMessage(t, err) }),
  });

  return (
    <form
      className="mt-4 grid gap-4 border-t border-border pt-4 sm:grid-cols-3"
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
    >
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("date")}
        <input
          type="date"
          required
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("time")}
        <input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("venue")}
        <input
          type="text"
          value={venue}
          onChange={(e) => setVenue(e.target.value)}
          className={inputClass}
        />
      </label>
      <div className="sm:col-span-3">
        <button
          type="submit"
          disabled={mutation.isPending}
          className="rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
        >
          {t("save")}
        </button>
      </div>
    </form>
  );
}

function CreateMatchForm({
  myId,
  myName,
  onDone,
}: {
  myId: string;
  myName: string;
  onDone: (fb: Feedback) => void;
}) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [tournamentId, setTournamentId] = useState("");
  const [teamAId, setTeamAId] = useState("");
  const [teamBId, setTeamBId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [venue, setVenue] = useState("");
  const [round, setRound] = useState("");
  const [matchNumber, setMatchNumber] = useState("");
  const [format, setFormat] = useState("");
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

  const mutation = useMutation({
    mutationFn: () =>
      createMatch({
        tournamentId: tournamentId || null,
        teamAId,
        teamBId,
        date,
        time: time || undefined,
        venue: venue || undefined,
        round: round || undefined,
        matchNumber: matchNumber ? Number(matchNumber) : undefined,
        format: format || undefined,
        // Locked to self — see the component doc comment.
        assignedModeratorId: myId,
      }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["matches"] });
      const clash = result.warnings?.includes("TEAM_SCHEDULE_CLASH");
      onDone({
        kind: "ok",
        text:
          t("matchCreated") +
          (clash ? ` ${t("scheduleClashWarning")}` : ""),
      });
    },
    onError: (err) => onDone({ kind: "error", text: errorMessage(t, err) }),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (teamAId && teamAId === teamBId) {
      setLocalError(t("errSameTeam"));
      return;
    }
    setLocalError(null);
    mutation.mutate();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-5 space-y-4 rounded-2xl border border-border bg-card p-5 shadow"
    >
      <h2 className="text-lg font-bold">{t("createMatch")}</h2>
      {tournamentId && (
        <p className="text-sm text-muted-foreground">{t("approvedTeamsOnly")}</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("tournament")}
          <select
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
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("assignedModerator")}
          <input
            type="text"
            value={myName}
            disabled
            className={`${inputClass} opacity-70`}
          />
          <span className="text-xs font-normal text-muted-foreground">
            {t("assignedToSelfLocked")}
          </span>
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("teamA")}
          <select
            required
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
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("teamB")}
          <select
            required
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
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("date")}
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("time")}
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("venue")}
          <input
            type="text"
            value={venue}
            onChange={(e) => setVenue(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("round")}
          <input
            type="text"
            value={round}
            onChange={(e) => setRound(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t("matchNumber")}
          <input
            type="number"
            min={1}
            value={matchNumber}
            onChange={(e) => setMatchNumber(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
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
        <p className="rounded-xl bg-status-red/10 px-4 py-3 text-sm text-status-red" role="alert">
          {localError}
        </p>
      )}
      <button
        type="submit"
        disabled={mutation.isPending}
        className="rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
      >
        {t("createMatch")}
      </button>
    </form>
  );
}

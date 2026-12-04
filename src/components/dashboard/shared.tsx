"use client";

import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CoreApiError,
  getCaptainDashboard,
  getPlayerDashboard,
  type DashboardResult,
} from "@/lib/core-api";
import {
  fetchAnnouncements,
  fetchMatches,
  fetchStandings,
  fetchTournaments,
} from "@/lib/public-api";
import {
  DbNotConfiguredNotice,
  EmptyState,
  ErrorState,
} from "@/components/public/EmptyState";
import NotificationList from "./NotificationList";
import { TableSkeleton } from "@/components/public/LoadingSkeleton";
import MatchCard from "@/components/public/MatchCard";
import StandingsTable from "@/components/public/StandingsTable";
import { PublicResultNotice } from "@/components/public/PublicResultNotice";
import { scoreText } from "@/components/public/public-utils";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";

/**
 * Shared building blocks for the Phase 7 Captain/Player pages:
 * uniform loading / 503 / error handling for core-API queries, the
 * server-error-code -> Bangla/English message mapping, and the
 * read-only views both roles share (matches, results, standings,
 * announcements, notifications placeholder).
 */

// --- error mapping -----------------------------------------------------------

const ERROR_KEYS: Record<string, MessageKey> = {
  PLAYER_IN_OTHER_TEAM: "errPlayerInOtherTeam",
  ALREADY_IN_TEAM: "errAlreadyInTeam",
  PLAYER_NOT_ACTIVE: "errPlayerNotActive",
  // Modification Round 3 (tournament applications).
  APPLICATIONS_CLOSED: "errApplicationsClosed",
  ALREADY_APPLIED: "errAlreadyApplied",
  TEAM_NOT_APPROVED: "errTeamNotApproved",
  NO_TEAM: "errNoTeam",
  TEAM_REQUIRED: "errNoTeam",
  // Phase 8 (admin) codes.
  LAST_ADMIN: "errLastAdmin",
  CANNOT_MODIFY_SELF: "errCannotModifySelf",
  ALREADY_DECIDED: "errAlreadyDecided",
  TOURNAMENT_IN_USE: "errTournamentInUse",
  INVALID_TRANSITION: "errInvalidTransition",
  TEAM_NAME_TAKEN: "errTeamNameTaken",
  // Phase 9 (matches / live scoring / results) codes.
  SCORER_LOCKED: "errScorerLocked",
  NOT_SCORER: "errNotScorer",
  LOCK_EXPIRED: "errLockExpired",
  MATCH_NOT_LIVE: "errMatchNotLive",
  MATCH_NOT_SCORABLE: "errMatchNotScorable",
  TEAM_NOT_APPROVED_FOR_TOURNAMENT: "errTeamNotApprovedForTournament",
  RESULT_EXISTS: "errResultExists",
  MATCH_HAS_RESULT: "errMatchHasResult",
  MATCH_ALREADY_STARTED: "errMatchAlreadyStarted",
  SAME_TEAM: "errSameTeam",
  INVALID_MODERATOR: "errInvalidModerator",
  INVALID_WINNER_TEAM: "errInvalidWinnerTeam",
  RESULT_NOT_EDITABLE: "errResultNotEditable",
  // Phase 10 (reports / moderation) codes.
  REPORT_NOT_EDITABLE: "errReportNotEditable",
  REPORT_NOT_DELETABLE: "errReportNotDeletable",
  RELATED_NOT_FOUND: "errRelatedNotFound",
  STATUS_UNCHANGED: "errStatusUnchanged",
  CAPTAIN_NOT_FOUND: "errCaptainNotFound",
  TOURNAMENT_NOT_FOUND: "errTournamentNotFound",
  // Modification Round 2 (captain team creation + squad requests).
  CAPTAIN_HAS_TEAM: "errCaptainHasTeam",
  CATEGORY_LIMIT_REACHED: "errCategoryLimitReached",
  PLAYER_REQUEST_PENDING: "errPlayerRequestPending",
  ALREADY_REQUESTED: "errAlreadyRequested",
  REQUEST_NOT_PENDING: "errRequestNotPending",
  SQUAD_APPROVAL_REQUIRED: "errSquadApprovalRequired",
  NOT_FOUND: "notFoundText",
  VALIDATION_ERROR: "errValidation",
  FORBIDDEN: "errForbidden",
  ACCOUNT_NOT_ACTIVE: "errForbidden",
};

/** Map any thrown error (usually CoreApiError) to a localized message. */
export function errorMessage(
  t: (key: MessageKey) => string,
  error: unknown,
): string {
  if (error instanceof CoreApiError) {
    if (error.code && ERROR_KEYS[error.code]) return t(ERROR_KEYS[error.code]);
    if (error.code === "DB_NOT_CONFIGURED") return t("dbNotConfiguredText");
    if (error.message) return error.message;
  }
  return t("errorText");
}

export function isDbNotConfigured(error: unknown): boolean {
  return error instanceof CoreApiError && error.code === "DB_NOT_CONFIGURED";
}

// --- generic query state wrapper ----------------------------------------------

export function QueryState({
  isPending,
  error,
  children,
}: {
  isPending: boolean;
  error: unknown;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  if (isPending) return <TableSkeleton rows={4} />;
  if (error) {
    if (isDbNotConfigured(error)) return <DbNotConfiguredNotice />;
    return <ErrorState>{errorMessage(t, error)}</ErrorState>;
  }
  return <>{children}</>;
}

export function Section({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-lg font-bold">{title}</h2>
      {children}
    </section>
  );
}

export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="text-2xl font-extrabold sm:text-3xl">{children}</h1>;
}

export function StatCard({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </p>
      <p className="mt-1.5 text-2xl font-extrabold text-gold-500">{value}</p>
    </div>
  );
}

/**
 * Round 3: match kind badge — tournament matches are gold, normal
 * (standalone) matches are muted. Shown on admin/moderator match rows.
 */
export function MatchKindBadge({ kind }: { kind: string | null | undefined }) {
  const { t } = useLanguage();
  const isTournament = kind === "tournament";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold ${
        isTournament
          ? "bg-gold-500/15 text-gold-500"
          : "bg-muted text-muted-foreground"
      }`}
    >
      {t(isTournament ? "matchKindTournament" : "matchKindNormal")}
    </span>
  );
}

// --- team-id hooks (share the dashboard query cache) ---------------------------

export function useCaptainTeamId(): {
  teamId: string | null;
  isPending: boolean;
  error: unknown;
} {
  const query = useQuery({
    queryKey: ["captain-dashboard"],
    queryFn: getCaptainDashboard,
  });
  return {
    teamId: query.data?.team?.id ?? null,
    isPending: query.isPending,
    error: query.error,
  };
}

export function usePlayerTeamId(): {
  teamId: string | null;
  isPending: boolean;
  error: unknown;
} {
  const query = useQuery({
    queryKey: ["player-dashboard"],
    queryFn: getPlayerDashboard,
  });
  return {
    teamId: query.data?.team?.id ?? null,
    isPending: query.isPending,
    error: query.error,
  };
}

// --- confirmation dialog -------------------------------------------------------

export function ConfirmDialog({
  open,
  message,
  busy,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  message: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useLanguage();
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4"
      role="alertdialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-xl">
        <p className="text-sm leading-relaxed">{message}</p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-full border border-border px-4 py-2 text-sm font-semibold transition hover:border-gold-400 disabled:opacity-60"
          >
            {t("cancel")}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="rounded-full bg-crimson-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
          >
            {t("confirm")}
          </button>
        </div>
      </div>
    </div>
  );
}

// --- verified results list -------------------------------------------------------

export function ResultsList({ results }: { results: DashboardResult[] }) {
  const { t } = useLanguage();
  if (!results.length) return <EmptyState message={t("emptyResults")} />;
  return (
    <div className="space-y-2">
      {results.map((r) => {
        const winnerId = r.verifiedResult?.winnerTeamId;
        const winnerName =
          winnerId && winnerId === r.teamA?.id
            ? r.teamA?.name
            : winnerId && winnerId === r.teamB?.id
              ? r.teamB?.name
              : null;
        return (
          <div
            key={r.matchId}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3"
          >
            <div className="min-w-0">
              <p className="truncate font-semibold">
                {r.teamA?.name ?? "—"}{" "}
                <span className="text-crimson-500">vs</span>{" "}
                {r.teamB?.name ?? "—"}
              </p>
              <p className="text-xs text-muted-foreground">
                {r.tournamentName ?? ""}
                {r.date ? ` · ${r.date}` : ""}
              </p>
            </div>
            <div className="text-right">
              <p className="font-bold text-gold-500">
                {scoreText(r.verifiedResult?.score)}
              </p>
              {winnerName && (
                <p className="text-xs text-muted-foreground">
                  {t("winner")}: {winnerName}
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// --- shared read-only page views ---------------------------------------------------

export function AnnouncementsPageView() {
  const { t } = useLanguage();
  const { data: result, isPending } = useQuery({
    queryKey: ["public", "announcements"],
    queryFn: fetchAnnouncements,
  });
  const announcements = result?.kind === "ok" ? result.data.announcements : [];
  return (
    <>
      <PageTitle>{t("announcements")}</PageTitle>
      <div className="mt-5">
        <PublicResultNotice result={result} />
      </div>
      <div className="mt-5 space-y-3">
        {isPending ? (
          <TableSkeleton rows={3} />
        ) : announcements.length ? (
          announcements.map((a) => (
            <article
              key={a.id}
              className="rounded-2xl border border-border bg-card p-5 shadow"
            >
              <div className="flex flex-wrap items-center gap-2">
                {a.category && (
                  <span className="rounded-full bg-crimson-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                    {a.category}
                  </span>
                )}
                <span className="text-xs text-muted-foreground">
                  {a.publishDate ?? a.createdAt ?? ""}
                </span>
              </div>
              <h2 className="mt-2 font-bold">{a.title}</h2>
              {a.content && (
                <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">
                  {a.content}
                </p>
              )}
            </article>
          ))
        ) : result?.kind === "ok" ? (
          <EmptyState message={t("emptyAnnouncements")} />
        ) : null}
      </div>
    </>
  );
}

/**
 * Phase 11 — the real notifications page body, shared by all four
 * roles' /notifications pages (the Phase 7–10 placeholder note is
 * gone). The list itself lives in NotificationList.tsx.
 */
export function NotificationsPageView() {
  const { t } = useLanguage();
  return (
    <>
      <PageTitle>{t("notifications")}</PageTitle>
      <div className="mt-5">
        <NotificationList />
      </div>
    </>
  );
}

export function MatchesPageView({ teamId }: { teamId: string | null }) {
  const { t } = useLanguage();
  const { data: result, isPending } = useQuery({
    queryKey: ["public", "matches", "team", teamId],
    queryFn: () => fetchMatches({ teamId: teamId ?? undefined }),
    enabled: teamId !== null,
  });
  const matches = result?.kind === "ok" ? result.data.matches : [];
  return (
    <>
      <PageTitle>{t("matches")}</PageTitle>
      {teamId === null ? (
        <div className="mt-5">
          <EmptyState message={t("noTeamText")} />
        </div>
      ) : (
        <>
          <div className="mt-5">
            <PublicResultNotice result={result} />
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {isPending ? (
              <TableSkeleton rows={3} />
            ) : matches.length ? (
              matches.map((m) => <MatchCard key={m.id} match={m} />)
            ) : result?.kind === "ok" ? (
              <EmptyState message={t("emptyMatches")} />
            ) : null}
          </div>
        </>
      )}
    </>
  );
}

export function ResultsPageView({ teamId }: { teamId: string | null }) {
  const { t } = useLanguage();
  const { data: result, isPending } = useQuery({
    queryKey: ["public", "matches", "team-results", teamId],
    queryFn: () => fetchMatches({ teamId: teamId ?? undefined }),
    enabled: teamId !== null,
  });
  const results: DashboardResult[] =
    result?.kind === "ok"
      ? result.data.matches
          .filter((m) => m.verifiedResult)
          .map((m) => ({
            matchId: m.id,
            teamA: m.teamA,
            teamB: m.teamB,
            tournamentName: m.tournamentName,
            date: m.date,
            verifiedResult: m.verifiedResult,
          }))
      : [];
  return (
    <>
      <PageTitle>{t("results")}</PageTitle>
      {teamId === null ? (
        <div className="mt-5">
          <EmptyState message={t("noTeamText")} />
        </div>
      ) : (
        <>
          <div className="mt-5">
            <PublicResultNotice result={result} />
          </div>
          <div className="mt-5">
            {isPending ? (
              <TableSkeleton rows={3} />
            ) : result?.kind === "ok" ? (
              <ResultsList results={results} />
            ) : null}
          </div>
        </>
      )}
    </>
  );
}

export function StandingsPageView({
  highlightTeamId,
}: {
  highlightTeamId: string | null;
}) {
  const { t } = useLanguage();
  const [tournamentId, setTournamentId] = useState("");
  const { data: tournamentsResult } = useQuery({
    queryKey: ["public", "tournaments", "for-standings"],
    queryFn: () => fetchTournaments({}),
  });
  const tournaments =
    tournamentsResult?.kind === "ok" ? tournamentsResult.data.tournaments : [];
  const { data: result, isPending } = useQuery({
    queryKey: ["public", "standings", tournamentId],
    queryFn: () => fetchStandings(tournamentId || undefined),
  });
  const standings = result?.kind === "ok" ? result.data.standings : [];
  const selectedId =
    tournamentId ||
    (result?.kind === "ok" ? (result.data.tournamentId ?? "") : "");

  return (
    <>
      <PageTitle>{t("standings")}</PageTitle>
      <label className="mt-6 block max-w-md">
        <span className="mb-2 block text-sm font-semibold">
          {t("selectTournament")}
        </span>
        <select
          value={selectedId}
          onChange={(e) => setTournamentId(e.target.value)}
          className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm outline-none transition focus:border-gold-400"
          aria-label={t("tournament")}
        >
          <option value="">{t("selectTournament")}</option>
          {tournaments.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </label>
      <div className="mt-5">
        <PublicResultNotice result={result} />
      </div>
      <div className="mt-5">
        {isPending ? (
          <TableSkeleton rows={6} />
        ) : standings.length ? (
          <StandingsTable
            rows={standings}
            highlightTeamId={highlightTeamId ?? undefined}
          />
        ) : result?.kind === "ok" ? (
          <EmptyState message={t("emptyStandings")} />
        ) : null}
      </div>
    </>
  );
}

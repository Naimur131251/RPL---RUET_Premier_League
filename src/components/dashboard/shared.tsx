"use client";

import { useEffect, useState, type ReactNode } from "react";
import { animate, motion, useReducedMotion } from "framer-motion";
import RplIcon, { type RplIconName } from "@/components/icons/RplIcon";
import { Reveal } from "@/components/motion/Reveal";
import { overlayFade, popIn } from "@/components/motion/motion";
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
  FIXED_ADMIN_PROTECTED: "errFixedAdminProtected",
  SHEET_NOT_CONFIGURED: "errSheetNotConfigured",
  SHEET_SYNC_FAILED: "errSheetSyncFailed",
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
  // Pack 19 (team payments).
  PAYMENT_REQUEST_PENDING: "errPaymentRequestPending",
  INVALID_AMOUNT: "errInvalidAmount",
  NOT_IN_TEAM: "errNotInTeam",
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
  icon,
  children,
}: {
  title: string;
  icon?: RplIconName;
  children: ReactNode;
}) {
  return (
    <Reveal className="rpl-section">
      <div className="rpl-section-head">
        <h2 className="rpl-section-title flex min-w-0 items-center gap-2.5">
          {icon && (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-crimson-600/10 text-crimson-500 dark:bg-gold-400/10 dark:text-gold-400">
              <RplIcon name={icon} size={18} />
            </span>
          )}
          <span className="min-w-0">{title}</span>
        </h2>
      </div>
      {children}
    </Reveal>
  );
}

export function PageTitle({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden
        className="h-9 w-1.5 shrink-0 rounded-full bg-linear-to-b from-crimson-600 via-crimson-500 to-gold-400 sm:h-10"
      />
      <h1 className="rpl-title min-w-0">{children}</h1>
    </div>
  );
}

/** Animated counter for numeric stat values (transform/opacity-safe:
 *  only the text content ticks; reduced-motion shows the value at once). */
function AnimatedValue({ value }: { value: number }) {
  const reduceMotion = useReducedMotion();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (reduceMotion) return;
    const controls = animate(0, value, {
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setShown(Math.round(v)),
    });
    return () => controls.stop();
  }, [value, reduceMotion]);
  return <>{reduceMotion ? value : shown}</>;
}

export function StatCard({
  label,
  value,
  icon,
  interactive = false,
}: {
  label: string;
  value: ReactNode;
  icon?: RplIconName;
  /** True when the card is wrapped in a link (hover lift). */
  interactive?: boolean;
}) {
  return (
    <div
      className={`rpl-card relative h-full overflow-hidden p-4 sm:p-5 ${
        interactive ? "rpl-card-hover" : ""
      }`}
    >
      <span
        aria-hidden
        className="absolute inset-x-0 top-0 h-0.75 bg-linear-to-r from-crimson-600 via-crimson-500 to-gold-400"
      />
      <div className="flex items-start justify-between gap-2">
        <p className="rpl-stat-label min-w-0">{label}</p>
        {icon && (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-crimson-600/10 text-crimson-500 dark:bg-gold-400/10 dark:text-gold-400">
            <RplIcon name={icon} size={18} />
          </span>
        )}
      </div>
      <p className="mt-2 text-2xl font-black tabular-nums text-navy-950 dark:text-gold-400 sm:text-[1.7rem]">
        {typeof value === "number" ? <AnimatedValue value={value} /> : value}
      </p>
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
      className={`rpl-badge ${isTournament ? "rpl-badge-gold" : "rpl-badge-muted"}`}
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
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onCancel]);
  if (!open) return null;
  return (
    <motion.div
      variants={overlayFade}
      initial="hidden"
      animate="visible"
      className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/70 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur-sm sm:items-center"
      role="alertdialog"
      aria-modal="true"
      onClick={() => !busy && onCancel()}
    >
      <motion.div
        variants={popIn}
        initial="hidden"
        animate="visible"
        className="rpl-card w-full max-w-sm p-5 sm:p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-status-red/10 text-status-red">
            <RplIcon name="alert" size={20} />
          </span>
          <p className="min-w-0 pt-1 text-sm leading-relaxed">{message}</p>
        </div>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rpl-btn rpl-btn-outline"
          >
            {t("cancel")}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="rpl-btn rpl-btn-primary"
          >
            {t("confirm")}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

// --- verified results list -------------------------------------------------------

export function ResultsList({ results }: { results: DashboardResult[] }) {
  const { t } = useLanguage();
  if (!results.length) return <EmptyState message={t("emptyResults")} />;
  return (
    <div className="space-y-2.5">
      {results.map((r, index) => {
        const winnerId = r.verifiedResult?.winnerTeamId;
        const winnerName =
          winnerId && winnerId === r.teamA?.id
            ? r.teamA?.name
            : winnerId && winnerId === r.teamB?.id
              ? r.teamB?.name
              : null;
        return (
          <motion.div
            key={r.matchId}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.25,
              delay: Math.min(index, 11) * 0.04,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="rpl-card flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3.5 sm:px-5"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-crimson-600/10 text-crimson-500 dark:bg-gold-400/10 dark:text-gold-400 min-[400px]:flex">
                <RplIcon name="results" size={18} />
              </span>
              <div className="min-w-0">
                <p className="font-bold leading-snug">
                  {r.teamA?.name ?? "—"}{" "}
                  <span className="text-crimson-500">vs</span>{" "}
                  {r.teamB?.name ?? "—"}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {r.tournamentName ?? ""}
                  {r.date ? ` · ${r.date}` : ""}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-base font-black tabular-nums text-navy-950 dark:text-gold-400">
                {scoreText(r.verifiedResult?.score)}
              </p>
              {winnerName && (
                <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                  <span className="text-crimson-500 dark:text-gold-400">
                    <RplIcon name="trophy" size={16} />
                  </span>
                  {t("winner")}: {winnerName}
                </p>
              )}
            </div>
          </motion.div>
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
          announcements.map((a, index) => (
            <motion.article
              key={a.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.25,
                delay: Math.min(index, 11) * 0.04,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="rpl-card p-4 sm:p-5"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-crimson-600/10 text-crimson-500 dark:bg-gold-400/10 dark:text-gold-400">
                  <RplIcon name="megaphone" size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {a.category && (
                      <span className="rpl-badge rpl-badge-crimson">
                        {a.category}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <RplIcon name="calendar" size={16} />
                      {a.publishDate ?? a.createdAt ?? ""}
                    </span>
                  </div>
                  <h2 className="mt-1.5 font-bold leading-snug">{a.title}</h2>
                  {a.content && (
                    <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                      {a.content}
                    </p>
                  )}
                </div>
              </div>
            </motion.article>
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
              matches.map((m, index) => (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.25,
                    delay: Math.min(index, 11) * 0.04,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="min-w-0"
                >
                  <MatchCard match={m} />
                </motion.div>
              ))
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
        <span className="rpl-label">{t("selectTournament")}</span>
        <select
          value={selectedId}
          onChange={(e) => setTournamentId(e.target.value)}
          className="rpl-select"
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

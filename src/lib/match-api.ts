import { authFetch } from "./api";
import { CoreApiError } from "./core-api";
import type { PublicMatch, TeamBrief } from "./public-api";
import type {
  BattingEntry,
  BowlingEntry,
  CurrentBatters,
  Dismissal,
  DismissalHow,
  Delivery,
  ScorecardInnings,
} from "./public-api";

export type {
  BattingEntry,
  BowlingEntry,
  CurrentBatters,
  Dismissal,
  DismissalHow,
  Delivery,
  ScorecardInnings,
};

/**
 * Phase 9 API client — Matches, the single-scorer lock + live score,
 * and Results, against the Express server.
 *
 * Built on lib/api.ts's authFetch (stored JWT + one refresh/retry on
 * 401) with the same error contract as lib/core-api.ts: helpers
 * resolve with the parsed success body and throw CoreApiError
 * (server `code`, HTTP status, zod `issues`) on error responses.
 */

// --- types (mirror the server shapes in server/index.js) ----------------------

export interface TeamScore {
  runs: number;
  wickets: number;
  overs: number;
}

export interface LiveScore {
  teamA: TeamScore;
  teamB: TeamScore;
  currentInnings: 1 | 2;
  battingTeamId: string;
  note: string;
  updatedAt?: string | null;
  updatedBy?: string | null;
}

export type MatchStatus =
  | "scheduled"
  | "live"
  | "completed"
  | "postponed"
  | "cancelled";

export interface MatchScorer {
  scorerId: string;
  scorerName: string | null;
  lockedAt: string | null;
  heartbeatAt: string | null;
}

/** The authenticated match shape: public shape + management fields. */
export interface AuthMatch extends PublicMatch {
  liveScore: LiveScore | null;
  /** Ball-by-ball scorecard (in-progress innings is the last entry). */
  scorecard: ScorecardInnings[] | null;
  currentBatters: CurrentBatters | null;
  matchNumber: number | null;
  assignedModeratorId: string | null;
  assignedModeratorName: string | null;
  resultStatus: "none" | "pending" | "verified" | "rejected" | string;
  scorer: MatchScorer | null;
  scorerStale: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface ScorerState {
  scorerId: string | null;
  scorerName: string | null;
  lockedAt: string | null;
  heartbeatAt: string | null;
  isStale: boolean;
  isMine: boolean;
}

export type ResultStatus = "pending" | "verified" | "rejected";

export interface MatchResult {
  id: string;
  matchId: string | null;
  tournamentId: string | null;
  tournamentName: string | null;
  teamA: TeamBrief | null;
  teamB: TeamBrief | null;
  matchDate: string | null;
  matchStatus: string | null;
  teamAScore: TeamScore | null;
  teamBScore: TeamScore | null;
  winnerTeamId: string | null;
  isTie: boolean;
  resultSummary: string | null;
  manOfTheMatch: string | null;
  submittedBy: string | null;
  submittedByName: string | null;
  /** Scorecard snapshot taken from the live match at submission. */
  scorecard: ScorecardInnings[] | null;
  status: ResultStatus | string | null;
  rejectionReason: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface CreateMatchInput {
  /** Round 3: omit or null for a NORMAL (standalone) match. */
  tournamentId?: string | null;
  teamAId: string;
  teamBId: string;
  date: string;
  time?: string;
  venue?: string;
  round?: string;
  matchNumber?: number;
  format?: string;
  assignedModeratorId?: string | null;
}

export type UpdateMatchInput = Partial<
  Omit<CreateMatchInput, "tournamentId" | "teamAId" | "teamBId">
> & {
  /** null detaches the tournament (the match becomes a normal match). */
  tournamentId?: string | null;
  teamAId?: string;
  teamBId?: string;
};

/** Round 3: create/update responses may carry fixture-clash warnings. */
export interface MatchMutationResult {
  match: AuthMatch;
  warnings: string[];
}

export interface SubmitResultInput {
  matchId: string;
  teamAScore: TeamScore;
  teamBScore: TeamScore;
  winnerTeamId?: string | null;
  resultSummary: string;
  manOfTheMatch?: string;
}

export type UpdateResultInput = Partial<
  Omit<SubmitResultInput, "matchId">
>;

// --- request plumbing (same pattern as lib/core-api.ts) -----------------------

function buildQuery(
  params: Record<string, string | undefined>
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    search.set(key, value);
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await authFetch(path, {
    ...init,
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers ?? {}),
    },
  });
  if (!response) {
    throw new CoreApiError(
      "No API session available (not signed in or API unreachable).",
      0,
      "NO_SESSION"
    );
  }
  const data = (await response.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  if (!response.ok) {
    throw new CoreApiError(
      (data.message as string) ?? `API error (HTTP ${response.status})`,
      response.status,
      (data.code as string) ?? null,
      data.issues
    );
  }
  return data as T;
}

// --- matches --------------------------------------------------------------------

export function createMatch(
  input: CreateMatchInput
): Promise<MatchMutationResult> {
  return request("/matches", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function listMatchesAuth(params?: {
  tournamentId?: string;
  teamId?: string;
  status?: string;
  date?: string;
  kind?: "tournament" | "normal";
}): Promise<{ matches: AuthMatch[] }> {
  return request(`/matches${buildQuery(params ?? {})}`);
}

export function getMatch(id: string): Promise<{ match: AuthMatch }> {
  return request(`/matches/${encodeURIComponent(id)}`);
}

export function updateMatch(
  id: string,
  patch: UpdateMatchInput
): Promise<MatchMutationResult> {
  return request(`/matches/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export function setMatchStatus(
  id: string,
  status: MatchStatus
): Promise<{ match: AuthMatch }> {
  return request(`/matches/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function deleteMatch(id: string): Promise<{ ok: boolean }> {
  return request(`/matches/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

// --- scorer lock + live score ---------------------------------------------------

export interface ClaimScorerResult {
  scorerId: string;
  scorerName: string | null;
  isScorer: boolean;
  liveScore: LiveScore | null;
  status: string;
}

export function claimScorer(id: string): Promise<ClaimScorerResult> {
  return request(`/matches/${encodeURIComponent(id)}/scorer/claim`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function scorerHeartbeat(
  id: string
): Promise<{ ok: boolean; heartbeatAt: string }> {
  return request(`/matches/${encodeURIComponent(id)}/scorer/heartbeat`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function releaseScorer(id: string): Promise<{ ok: boolean }> {
  return request(`/matches/${encodeURIComponent(id)}/scorer/release`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function startMatch(id: string): Promise<{ match: AuthMatch }> {
  return request(`/matches/${encodeURIComponent(id)}/start`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

/** PATCH /score payload: the team totals PLUS the full scorecard and
 *  who is at the crease / bowling (striker/non-striker/bowler ids). */
export type ScoreUpdatePayload = LiveScore & {
  scorecard: ScorecardInnings[] | null;
  strikerId: string | null;
  nonStrikerId: string | null;
  bowlerId: string | null;
};

export interface ScoreUpdateResult {
  liveScore: LiveScore;
  scorecard?: ScorecardInnings[] | null;
  currentBatters?: CurrentBatters | null;
}

export function updateScore(
  id: string,
  payload: ScoreUpdatePayload
): Promise<ScoreUpdateResult> {
  return request(`/matches/${encodeURIComponent(id)}/score`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function getScorer(id: string): Promise<ScorerState> {
  return request(`/matches/${encodeURIComponent(id)}/scorer`);
}

// --- results ----------------------------------------------------------------------

export function submitResult(
  input: SubmitResultInput
): Promise<{ result: MatchResult }> {
  return request("/results", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function listResults(params?: {
  tournamentId?: string;
  status?: string;
  teamId?: string;
  /** "me" = the caller's own submissions; a raw user id is honored
   *  for admins only (the server scopes everyone else to their own). */
  submittedBy?: string;
}): Promise<{ results: MatchResult[] }> {
  return request(`/results${buildQuery(params ?? {})}`);
}

export function getResult(id: string): Promise<{ result: MatchResult }> {
  return request(`/results/${encodeURIComponent(id)}`);
}

export function updateResult(
  id: string,
  patch: UpdateResultInput
): Promise<{ result: MatchResult }> {
  return request(`/results/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

// --- moderator dashboard (Phase 10) ---------------------------------------------

export interface ModeratorDashboard {
  assignedMatches: AuthMatch[];
  liveMatches: AuthMatch[];
  myResults: {
    pending: number;
    verified: number;
    rejected: number;
    latest: MatchResult[];
  };
  myReports: {
    open: number;
    latest: import("./report-api").Report[];
  };
  announcements: {
    id: string;
    title: string | null;
    content: string | null;
    category: string | null;
    publishDate: string | null;
    createdAt: string | null;
  }[];
  counts: { assignedUpcoming: number; liveNow: number };
}

export function getModeratorDashboard(): Promise<ModeratorDashboard> {
  return request("/moderator/dashboard");
}

export function verifyResult(id: string): Promise<{ result: MatchResult }> {
  return request(`/results/${encodeURIComponent(id)}/verify`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export function rejectResult(
  id: string,
  reason: string
): Promise<{ result: MatchResult }> {
  return request(`/results/${encodeURIComponent(id)}/reject`, {
    method: "POST",
    body: JSON.stringify({ reason }),
  });
}

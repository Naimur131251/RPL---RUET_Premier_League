import { authFetch } from "./api";
import type {
  PlayStyle,
  PublicAnnouncement,
  PublicMatch,
  PublicTournament,
  StandingRow,
  TeamBrief,
  VerifiedResult,
} from "./public-api";

export type { PlayStyle };

/**
 * Phase 6 core API client — typed helpers for the authenticated
 * Teams / Players / Tournaments endpoints on the Express server.
 *
 * Built on lib/api.ts's authFetch, which attaches the stored JWT
 * access token and performs one refresh + retry on a 401. Every
 * helper resolves with the parsed success body and throws a
 * CoreApiError (carrying the server's `code`, HTTP status and, for
 * validation failures, the zod `issues`) on any error response.
 * No UI lives here — Phases 7–8 build the pages on top of these.
 */

// --- types (mirror the server shapes in server/index.js) --------------------

export type TeamStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "suspended"
  | "active";

export interface Team {
  id: string;
  name: string | null;
  logoUrl: string | null;
  description: string | null;
  captainId: string | null;
  captainName: string | null;
  /** "captain" | "admin" — who created the team (Round 2); null on older rows. */
  origin?: string | null;
  status: TeamStatus | string | null;
  playerCount: number;
  createdAt: string | null;
  updatedAt?: string | null;
}

export interface SquadUser {
  id: string;
  name: string | null;
  image: string | null;
  position: string | null;
  nickname?: string | null;
  battingStyle?: string | null;
  bowlingStyle?: string | null;
  jerseyNumber?: number | string | null;
  /** Pack 19: public playing style, null when unset. */
  playStyle?: PlayStyle | null;
  /** Category Pick letter ("A"–"J") or null when uncategorized. */
  category: string | null;
  roles: string[];
  status: string;
  /**
   * Pack 19 — amount given to the captain. Present ONLY when the
   * viewer is an admin, this team's captain, or the member
   * themself; omitted entirely otherwise (never render when absent).
   */
  amountPaid?: number;
  /** Present only when the requester is an admin. */
  email?: string | null;
  /** Present only when the requester is an admin. */
  phoneNumber?: string | null;
}

export interface TeamDetails {
  team: Team;
  squad: SquadUser[];
  captain: SquadUser | null;
  membershipHistoryCount: number;
  /** Pack 19: the viewer's own payment — team members only. */
  myPayment?: MyPayment;
  /** Pack 19: pending payment requests — captain/admin only. */
  pendingPaymentRequests?: PaymentRequest[];
  pendingPaymentRequestCount?: number;
}

/** Pack 19: a member's own payment state on their team. */
export interface MyPayment {
  amountPaid: number;
  pendingRequest: {
    id: string;
    amount: number;
    createdAt: string | null;
  } | null;
}

/** Pack 19: a player's "I have paid" request awaiting the captain. */
export interface PaymentRequest {
  id: string;
  teamId: string | null;
  playerId: string | null;
  playerName: string | null;
  playerImage: string | null;
  category: string | null;
  playStyle: PlayStyle | null;
  amount: number;
  /** Amount currently recorded for the player (captain/admin views). */
  currentAmountPaid?: number;
  status: string;
  createdAt: string | null;
}

export interface Membership {
  id: string | null;
  playerId: string | null;
  playerName: string | null;
  teamId: string;
  joinedAt: string | null;
  leftAt: string | null;
  removedBy: string | null;
  reason: string | null;
}

export interface Player {
  id: string;
  name: string | null;
  image: string | null;
  position: string | null;
  nickname?: string | null;
  battingStyle?: string | null;
  bowlingStyle?: string | null;
  jerseyNumber?: number | string | null;
  /** Pack 19: public playing style, null when unset. */
  playStyle?: PlayStyle | null;
  /** Category Pick letter ("A"–"J") or null when uncategorized. */
  category: string | null;
  roles: string[];
  teamId: string | null;
  teamName: string | null;
  status: string;
  /** Present only when the requester is an admin. Never a phone number. */
  email?: string | null;
}

export interface PlayerDetails extends Player {
  team: {
    id: string;
    name: string | null;
    logoUrl: string | null;
    status: string | null;
  } | null;
}

export type TournamentStatus =
  | "draft"
  | "published"
  | "unpublished"
  | "registration_open"
  | "registration_closed"
  | "cancelled"
  | "completed";

export interface Tournament {
  id: string;
  name: string | null;
  bannerUrl: string | null;
  category: string | null;
  description: string | null;
  startDate: string | null;
  endDate: string | null;
  registrationStart: string | null;
  registrationDeadline: string | null;
  maxTeams: number | null;
  format: string | null;
  status: TournamentStatus | string | null;
  rules: string | null;
  entryRequirements: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  /** Round 3: admin-controlled flag — captains may apply while true. */
  applicationsOpen: boolean;
}

export interface TournamentDetails extends Tournament {
  approvedTeamsCount: number;
  matchesCount: number;
}

// --- inputs -------------------------------------------------------------------

export interface CreateTeamInput {
  name: string;
  logoUrl?: string;
  description?: string;
  captainId: string;
  status?: "pending" | "approved";
}

export interface UpdateTeamInput {
  name?: string;
  description?: string;
  logoUrl?: string;
  captainId?: string;
}

export interface CreateTournamentInput {
  name: string;
  bannerUrl?: string;
  category: string;
  description?: string;
  startDate: string;
  endDate: string;
  registrationStart?: string;
  registrationDeadline?: string;
  maxTeams: number;
  format?: string;
  entryRequirements?: string;
  rules?: string;
  status?: "draft" | "published";
  applicationsOpen?: boolean;
}

export type UpdateTournamentInput = Partial<
  Omit<CreateTournamentInput, "status">
>;

export type TournamentStatusTarget =
  | "published"
  | "unpublished"
  | "registration_open"
  | "registration_closed"
  | "cancelled"
  | "completed";

// --- error + request plumbing -------------------------------------------------

export class CoreApiError extends Error {
  status: number;
  code: string | null;
  issues: unknown;

  constructor(
    message: string,
    status: number,
    code: string | null,
    issues?: unknown,
  ) {
    super(message);
    this.name = "CoreApiError";
    this.status = status;
    this.code = code;
    this.issues = issues;
  }
}

function buildQuery(
  params: Record<string, string | boolean | undefined>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    search.set(key, String(value));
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
      "NO_SESSION",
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
      data.issues,
    );
  }
  return data as T;
}

// --- teams --------------------------------------------------------------------

export function listTeams(params?: {
  q?: string;
  status?: string;
  captainId?: string;
}): Promise<{ teams: Team[] }> {
  return request(`/teams${buildQuery(params ?? {})}`);
}

export function getTeam(id: string): Promise<TeamDetails> {
  return request(`/teams/${encodeURIComponent(id)}`);
}

export function createTeam(input: CreateTeamInput): Promise<{ team: Team }> {
  return request("/teams", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateTeam(
  id: string,
  patch: UpdateTeamInput,
): Promise<{ team: Team }> {
  return request(`/teams/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export function setTeamStatus(
  id: string,
  status: TeamStatus,
): Promise<{ team: Team }> {
  return request(`/teams/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

/**
 * Direct add — ADMIN ONLY since Modification Round 2 (the server
 * answers captains 403 SQUAD_APPROVAL_REQUIRED; captains use
 * createSquadRequest instead).
 */
export function addPlayerToTeam(
  teamId: string,
  playerId: string,
): Promise<{ player: SquadUser; teamId: string }> {
  return request(`/teams/${encodeURIComponent(teamId)}/players`, {
    method: "POST",
    body: JSON.stringify({ playerId }),
  });
}

export function removePlayerFromTeam(
  teamId: string,
  playerId: string,
): Promise<{ ok: boolean }> {
  return request(
    `/teams/${encodeURIComponent(teamId)}/players/${encodeURIComponent(playerId)}`,
    { method: "DELETE" },
  );
}

export function getTeamMemberships(
  teamId: string,
): Promise<{ memberships: Membership[] }> {
  return request(`/teams/${encodeURIComponent(teamId)}/memberships`);
}

// --- captain team creation + squad requests (Modification Round 2) -----------
//
// A captain creates his OWN team (captainId/status are forced
// server-side: himself + "pending") and adds players by REQUEST:
// the player stays out of the squad until an admin approves the
// request from /admin/approvals.

export interface CaptainCreateTeamInput {
  name: string;
  logoUrl?: string;
  description?: string;
}

/** Captain self-service team creation — the team starts "pending". */
export function createTeamAsCaptain(
  input: CaptainCreateTeamInput,
): Promise<{ team: Team }> {
  return request("/teams", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export type SquadRequestStatus = "pending" | "approved" | "rejected";

export interface SquadRequest {
  id: string;
  teamId: string | null;
  playerId: string | null;
  player: SquadUser | null;
  status: SquadRequestStatus | string;
  requestedBy: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  createdAt: string | null;
}

/** Ask an admin to add this (free) player to the captain's team. */
export function createSquadRequest(
  teamId: string,
  playerId: string,
): Promise<{ request: SquadRequest }> {
  return request(`/teams/${encodeURIComponent(teamId)}/squad-requests`, {
    method: "POST",
    body: JSON.stringify({ playerId }),
  });
}

export function listSquadRequests(
  teamId: string,
): Promise<{ requests: SquadRequest[] }> {
  return request(`/teams/${encodeURIComponent(teamId)}/squad-requests`);
}

/**
 * Category Pick rules, readable by any signed-in role: how many
 * players a captain may take from one category (1 or 2).
 */
export function getSquadRules(): Promise<{ categoryPickLimit: number }> {
  return request("/squad-rules");
}

/** Cancel one of the captain's own PENDING requests. */
export function cancelSquadRequest(
  teamId: string,
  requestId: string,
): Promise<{ ok: boolean }> {
  return request(
    `/teams/${encodeURIComponent(teamId)}/squad-requests/${encodeURIComponent(requestId)}`,
    { method: "DELETE" },
  );
}

// --- players ------------------------------------------------------------------

export function listPlayers(params?: {
  q?: string;
  teamId?: string;
  freeOnly?: boolean;
  status?: string;
}): Promise<{ players: Player[] }> {
  return request(`/players${buildQuery(params ?? {})}`);
}

export function getPlayer(id: string): Promise<{ player: PlayerDetails }> {
  return request(`/players/${encodeURIComponent(id)}`);
}

// --- tournaments ---------------------------------------------------------------

export function listTournaments(params?: {
  status?: string;
  category?: string;
  q?: string;
}): Promise<{ tournaments: Tournament[] }> {
  return request(`/tournaments${buildQuery(params ?? {})}`);
}

export function getTournament(
  id: string,
): Promise<{ tournament: TournamentDetails }> {
  return request(`/tournaments/${encodeURIComponent(id)}`);
}

export function createTournament(
  input: CreateTournamentInput,
): Promise<{ tournament: Tournament }> {
  return request("/tournaments", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateTournament(
  id: string,
  patch: UpdateTournamentInput,
): Promise<{ tournament: Tournament }> {
  return request(`/tournaments/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export function setTournamentStatus(
  id: string,
  status: TournamentStatusTarget,
): Promise<{ tournament: Tournament }> {
  return request(`/tournaments/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function deleteTournament(id: string): Promise<{ ok: boolean }> {
  return request(`/tournaments/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

// --- tournament applications (Modification Round 3) ---------------------------
//
// The light APPLY flow that replaced the Phase 7 registration
// machinery: the captain applies his OWN team with one click (the
// server resolves the team from the caller's captainId); admins
// decide in the admin tournament page's Applications tab (see
// admin-api). The Mongo collection is still named `registrations`
// server-side — the rename is API/UI level only.

export type ApplicationStatus = "pending" | "approved" | "rejected";

export interface Application {
  id: string;
  tournamentId: string | null;
  tournamentName: string | null;
  teamId: string | null;
  teamName: string | null;
  captainId: string | null;
  status: ApplicationStatus | string | null;
  createdAt: string | null;
  /** Legacy alias of createdAt kept by the server shape. */
  submittedAt: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionReason: string | null;
}

/** Apply the captain's own team to a tournament (one click). */
export function applyToTournament(
  tournamentId: string,
  teamId?: string,
): Promise<{ application: Application }> {
  return request(`/tournaments/${encodeURIComponent(tournamentId)}/apply`, {
    method: "POST",
    body: JSON.stringify(teamId ? { teamId } : {}),
  });
}

/** The captain's team's latest application for a tournament, or null. */
export function getMyApplication(
  tournamentId: string,
): Promise<{ application: Application | null }> {
  return request(
    `/tournaments/${encodeURIComponent(tournamentId)}/my-application`,
  );
}

/**
 * Teams holding an APPROVED application for a tournament — the only
 * teams fixtures may be built from (admin/moderator match forms).
 */
export function listApprovedApplicants(tournamentId: string): Promise<{
  teams: { teamId: string; teamName: string | null; logoUrl: string | null }[];
}> {
  return request(
    `/tournaments/${encodeURIComponent(tournamentId)}/approved-applicants`,
  );
}

// --- dashboard aggregates (Phase 7) -------------------------------------------

/** One verified result row in the dashboard aggregates (public shape). */
export interface DashboardResult {
  matchId: string;
  teamA: TeamBrief | null;
  teamB: TeamBrief | null;
  tournamentName: string | null;
  date: string | null;
  verifiedResult: VerifiedResult | null;
}

/** The team's own standings row in its most recent approved tournament. */
export interface TeamStandingInfo {
  tournamentId: string;
  tournamentName: string | null;
  row: StandingRow;
}

export interface CaptainDashboard {
  team: Team | null;
  squadCount: number;
  upcomingMatches: PublicMatch[];
  /** Round 3: all of the team's tournament applications, newest first. */
  applications: Application[];
  recentResults: DashboardResult[];
  announcements: PublicAnnouncement[];
  teamStanding: TeamStandingInfo | null;
}

export interface PlayerDashboard {
  player: Player;
  team: Team | null;
  upcomingMatches: PublicMatch[];
  recentResults: DashboardResult[];
  currentTournament: PublicTournament | null;
  teamStanding: TeamStandingInfo | null;
  announcements: PublicAnnouncement[];
}

export function getCaptainDashboard(): Promise<CaptainDashboard> {
  return request("/captain/dashboard");
}

export function getPlayerDashboard(): Promise<PlayerDashboard> {
  return request("/player/dashboard");
}

// --- Pack 19: playStyle + team payments --------------------------------------
//
// A player sets their own playStyle through PATCH /profile (NOT
// Better Auth, which has no such field); an admin sets anyone's via
// PATCH /admin/users/:id (lib/admin-api). Team payments: the captain
// records how much each member gave him; a member can ask the
// captain to record an amount (payment request) and the captain
// approves/rejects it. Amounts are whole taka, 0..100000, and are
// visible only to an admin, the team's captain, or the player
// themself — the server omits amountPaid for everyone else.

/** Set (or clear, with null) your own playStyle. */
export function updateMyPlayStyle(
  playStyle: PlayStyle | null,
): Promise<{ user: { id: string; playStyle: PlayStyle | null } }> {
  return request("/profile", {
    method: "PATCH",
    body: JSON.stringify({ playStyle }),
  });
}

/** Captain/admin: record a member's paid amount. */
export function setMemberPayment(
  teamId: string,
  playerId: string,
  amount: number,
): Promise<{
  payment: {
    teamId: string;
    playerId: string;
    amountPaid: number;
    updatedAt: string | null;
  };
}> {
  return request(
    `/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(playerId)}/payment`,
    { method: "PATCH", body: JSON.stringify({ amount }) },
  );
}

/**
 * Member: ask the captain to record an amount as paid.
 * 409 PAYMENT_REQUEST_PENDING when one is already waiting.
 */
export function createPaymentRequest(
  teamId: string,
  amount: number,
): Promise<{ request: PaymentRequest }> {
  return request(`/teams/${encodeURIComponent(teamId)}/payment-requests`, {
    method: "POST",
    body: JSON.stringify({ amount }),
  });
}

/** Captain/admin: the team's pending payment requests. */
export function listPaymentRequests(
  teamId: string,
): Promise<{ paymentRequests: PaymentRequest[] }> {
  return request(`/teams/${encodeURIComponent(teamId)}/payment-requests`);
}

/** Captain/admin: approve (records the amount) or reject a request. */
export function decidePaymentRequest(
  requestId: string,
  decision: "approve" | "reject",
): Promise<{ request: PaymentRequest; amountPaid: number }> {
  return request(
    `/payment-requests/${encodeURIComponent(requestId)}/${decision}`,
    { method: "POST", body: JSON.stringify({}) },
  );
}

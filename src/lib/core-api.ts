import { authFetch } from "./api";
import type {
  PublicAnnouncement,
  PublicMatch,
  PublicTournament,
  StandingRow,
  TeamBrief,
  VerifiedResult,
} from "./public-api";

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
  roles: string[];
  status: string;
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
}

export interface TournamentDetails extends Tournament {
  registeredTeamsCount: number;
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
    issues?: unknown
  ) {
    super(message);
    this.name = "CoreApiError";
    this.status = status;
    this.code = code;
    this.issues = issues;
  }
}

function buildQuery(
  params: Record<string, string | boolean | undefined>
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

export function createTeam(
  input: CreateTeamInput
): Promise<{ team: Team }> {
  return request("/teams", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateTeam(
  id: string,
  patch: UpdateTeamInput
): Promise<{ team: Team }> {
  return request(`/teams/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export function setTeamStatus(
  id: string,
  status: TeamStatus
): Promise<{ team: Team }> {
  return request(`/teams/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export function addPlayerToTeam(
  teamId: string,
  playerId: string
): Promise<{ player: SquadUser; teamId: string }> {
  return request(`/teams/${encodeURIComponent(teamId)}/players`, {
    method: "POST",
    body: JSON.stringify({ playerId }),
  });
}

export function removePlayerFromTeam(
  teamId: string,
  playerId: string
): Promise<{ ok: boolean }> {
  return request(
    `/teams/${encodeURIComponent(teamId)}/players/${encodeURIComponent(playerId)}`,
    { method: "DELETE" }
  );
}

export function getTeamMemberships(
  teamId: string
): Promise<{ memberships: Membership[] }> {
  return request(`/teams/${encodeURIComponent(teamId)}/memberships`);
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

export function getPlayer(
  id: string
): Promise<{ player: PlayerDetails }> {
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
  id: string
): Promise<{ tournament: TournamentDetails }> {
  return request(`/tournaments/${encodeURIComponent(id)}`);
}

export function createTournament(
  input: CreateTournamentInput
): Promise<{ tournament: Tournament }> {
  return request("/tournaments", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateTournament(
  id: string,
  patch: UpdateTournamentInput
): Promise<{ tournament: Tournament }> {
  return request(`/tournaments/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch),
  });
}

export function setTournamentStatus(
  id: string,
  status: TournamentStatusTarget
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

// --- registrations (Phase 7 — captain submission side) ------------------------
//
// The captain submits their OWN team; the server resolves the team
// from the caller's captainId. Decision endpoints (approve / reject /
// request correction) are the Admin panel's (Phase 8) and do not
// exist here — a captain can never decide on a registration.

export type RegistrationStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "correction_requested"
  | "cancelled";

export interface Registration {
  id: string;
  tournamentId: string | null;
  tournamentName: string | null;
  teamId: string | null;
  teamName: string | null;
  captainId: string | null;
  status: RegistrationStatus | string | null;
  submittedInfo: { note: string | null };
  submittedAt: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  decisionReason: string | null;
}

export function submitRegistration(input: {
  tournamentId: string;
  teamId?: string;
  note?: string;
}): Promise<{ registration: Registration }> {
  return request("/registrations", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function listRegistrations(params?: {
  status?: string;
  tournamentId?: string;
  teamId?: string;
}): Promise<{ registrations: Registration[] }> {
  return request(`/registrations${buildQuery(params ?? {})}`);
}

export function getRegistration(
  id: string
): Promise<{ registration: Registration }> {
  return request(`/registrations/${encodeURIComponent(id)}`);
}

/** Cancel own pending registration (the row is kept as "cancelled"). */
export function cancelRegistration(
  id: string
): Promise<{ registration: Registration }> {
  return request(`/registrations/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

/** Correct a submission the admin sent back (correction_requested). */
export function correctRegistration(
  id: string,
  note: string
): Promise<{ registration: Registration }> {
  return request(`/registrations/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ note }),
  });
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
  pendingRegistrations: Registration[];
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

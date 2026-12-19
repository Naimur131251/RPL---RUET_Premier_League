/**
 * Public API client (Phase 5).
 *
 * Talks to the Express server's read-only /public/* endpoints. Every
 * helper returns a discriminated PublicResult so pages can render the
 * four states uniformly: data, empty (data === [] handled by pages),
 * db_not_configured (the API answered 503 DB_NOT_CONFIGURED — the
 * expected state until a real MONGODB_URI is set), not_found, error.
 *
 * Data rule: these endpoints return real database documents only.
 * Nothing here (or on the server) invents or seeds sample data.
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export interface TeamBrief {
  id: string;
  name: string | null;
  logoUrl: string | null;
}

export interface TeamScoreView {
  runs: number;
  wickets: number;
  overs: number;
}

/** The in-progress score of a live match (public while live). */
export interface LiveScoreView {
  teamA: TeamScoreView;
  teamB: TeamScoreView;
  currentInnings: 1 | 2;
  battingTeamId: string;
  note: string;
}

export interface VerifiedResult {
  score: unknown;
  teamAScore: TeamScoreView | null;
  teamBScore: TeamScoreView | null;
  resultSummary: string | null;
  manOfTheMatch: string | null;
  isTie: boolean;
  winnerTeamId: string | null;
  /** Full ball-by-ball scorecard captured by the scorer (null for old
   *  results). Optional in the type because some dashboard-side shapes
   *  construct VerifiedResult literals without it. */
  scorecard?: ScorecardInnings[] | null;
}

// --- scorecard shapes (shared with lib/match-api.ts) --------------------------

export type DismissalHow =
  | "bowled"
  | "caught"
  | "lbw"
  | "run_out"
  | "stumped"
  | "hit_wicket"
  | "retired";

export interface Dismissal {
  how: DismissalHow;
  bowlerId: string | null;
  fielderId: string | null;
  text: string;
}

export interface BattingEntry {
  playerId: string;
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  dismissal: Dismissal | null;
}

export interface BowlingEntry {
  playerId: string;
  name: string;
  balls: number;
  runs: number;
  wickets: number;
  maidens: number;
}

/** One delivery, recorded by the live console for ball-by-ball history
 *  (Google Sheet BallByBall tab). Names are snapshotted so the record
 *  survives account deletion. Older scorecards have no deliveries. */
export interface Delivery {
  seq: number;
  /** Completed overs before this ball (cricket notation: over.ball). */
  over: number;
  /** Legal-ball number within the over this delivery belongs to (1-6). */
  ball: number;
  legal: boolean;
  bowlerId: string | null;
  bowlerName: string;
  strikerId: string | null;
  strikerName: string;
  nonStrikerId: string | null;
  nonStrikerName: string;
  /** Runs off the bat. */
  runs: number;
  extra: "wide" | "noBall" | null;
  extraRuns: number;
  wicket: boolean;
  dismissedId: string | null;
  dismissedName: string;
  dismissalHow: DismissalHow | null;
  fielderId: string | null;
  fielderName: string;
  /** Team score after this ball, e.g. "123/4". */
  scoreAfter: string;
}

export interface ScorecardInnings {
  inningsNo: number;
  battingTeamId: string;
  maxOvers: number;
  batting: BattingEntry[];
  bowling: BowlingEntry[];
  extras: { wides: number; noBalls: number; byes: number; legByes: number };
  deliveries?: Delivery[];
}

export interface CurrentBatters {
  strikerId: string | null;
  nonStrikerId: string | null;
  bowlerId: string | null;
}

export interface PublicTournament {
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
  status: string | null;
  /** Round 3: whether captains may currently apply to this tournament. */
  applicationsOpen: boolean;
}

export type MatchKind = "tournament" | "normal";

export interface PublicMatch {
  id: string;
  /** Round 3: "tournament" (official) or "normal" (standalone). */
  kind: MatchKind;
  tournamentId: string | null;
  tournamentName: string | null;
  teamA: TeamBrief | null;
  teamB: TeamBrief | null;
  date: string | null;
  time: string | null;
  venue: string | null;
  format: string | null;
  round: string | null;
  status: string | null;
  /** Present (non-null) only while the match is live. */
  liveScore: LiveScoreView | null;
  verifiedResult: VerifiedResult | null;
  /** Ball-by-ball scorecard while live (null until the scorer picks an opening pair). */
  scorecard: ScorecardInnings[] | null;
  /** Who is at the crease / bowling right now (live matches). */
  currentBatters: CurrentBatters | null;
}

export interface PublicTeamListItem {
  id: string;
  name: string | null;
  logoUrl: string | null;
  description: string | null;
  captainName: string | null;
  playerCount: number;
}

export interface StandingRow {
  team: TeamBrief;
  played: number;
  wins: number;
  losses: number;
  points: number;
  /** Net run rate; null when it cannot be computed yet. */
  nrr: number | null;
  tied: number;
  noResult: number;
}

export interface PublicAnnouncement {
  id: string;
  title: string | null;
  content: string | null;
  category: string | null;
  tournamentId: string | null;
  publishDate: string | null;
  createdAt: string | null;
}

export interface TournamentDetails {
  tournament: PublicTournament & {
    rules: string | null;
    entryRequirements: string | null;
    registrationStatus: string | null;
  };
  /** Round 3: teams whose application was approved (name + logo only). */
  participatingTeams: TeamBrief[];
  matches: PublicMatch[];
  results: {
    matchId: string;
    teamA: TeamBrief | null;
    teamB: TeamBrief | null;
    date: string | null;
    score: unknown;
    winnerTeamId: string | null;
  }[];
  standings: StandingRow[];
}

export interface TeamDetails {
  team: {
    id: string;
    name: string | null;
    logoUrl: string | null;
    description: string | null;
    status: string | null;
    captainName: string | null;
    captainId: string | null;
  };
  roster: {
    id: string | null;
    name: string | null;
    position: string | null;
    image: string | null;
    nickname?: string | null;
    battingStyle?: string | null;
    bowlingStyle?: string | null;
    jerseyNumber?: number | string | null;
    /** Category letter when the server sends it (public roster may omit). */
    category?: string | null;
  }[];
  participation: {
    tournamentId: string | null;
    tournamentName: string | null;
    tournamentStatus: string | null;
    applicationStatus: string | null;
  }[];
  matchHistory: PublicMatch[];
  stats: { played: number; wins: number; losses: number };
}

export interface HomeData {
  featuredTournament: PublicTournament | null;
  upcomingMatches: PublicMatch[];
  latestResults: {
    matchId: string;
    teamA: TeamBrief | null;
    teamB: TeamBrief | null;
    tournamentName: string | null;
    date: string | null;
    verifiedResult: VerifiedResult | null;
  }[];
  topTeams: StandingRow[];
  standingsPreview: StandingRow[];
  latestAnnouncements: PublicAnnouncement[];
}

export type PublicResult<T> =
  | { kind: "ok"; data: T }
  | { kind: "db_not_configured" }
  | { kind: "not_found" }
  | { kind: "error"; message: string };

async function publicFetch<T>(path: string): Promise<PublicResult<T>> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { cache: "no-store" });
  } catch {
    return { kind: "error", message: "Network error — is the API server running?" };
  }
  if (response.status === 503) {
    const body = await response.json().catch(() => null);
    if (body?.code === "DB_NOT_CONFIGURED") return { kind: "db_not_configured" };
    return { kind: "error", message: "Service unavailable (503)." };
  }
  if (response.status === 404) return { kind: "not_found" };
  if (!response.ok) {
    return { kind: "error", message: `Request failed (${response.status}).` };
  }
  const data = (await response.json()) as T;
  return { kind: "ok", data };
}

function withQuery(
  base: string,
  params: Record<string, string | undefined>
): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value);
  }
  const qs = query.toString();
  return qs ? `${base}?${qs}` : base;
}

export function fetchHome() {
  return publicFetch<HomeData>("/public/home");
}

export function fetchTournaments(params: {
  q?: string;
  status?: string;
  category?: string;
}) {
  return publicFetch<{ tournaments: PublicTournament[] }>(
    withQuery("/public/tournaments", params)
  );
}

export function fetchTournament(id: string) {
  return publicFetch<TournamentDetails>(`/public/tournaments/${id}`);
}

export function fetchTeams(params: { q?: string }) {
  return publicFetch<{ teams: PublicTeamListItem[] }>(
    withQuery("/public/teams", params)
  );
}

export function fetchTeam(id: string) {
  return publicFetch<TeamDetails>(`/public/teams/${id}`);
}

export function fetchMatches(params: {
  tournamentId?: string;
  teamId?: string;
  status?: string;
  kind?: MatchKind;
}) {
  return publicFetch<{ matches: PublicMatch[] }>(
    withQuery("/public/matches", params)
  );
}

export function fetchMatch(id: string) {
  return publicFetch<{ match: PublicMatch }>(`/public/matches/${id}`);
}

export function fetchStandings(tournamentId?: string) {
  return publicFetch<{ tournamentId: string | null; standings: StandingRow[] }>(
    withQuery("/public/standings", { tournamentId })
  );
}

export function fetchAnnouncements() {
  return publicFetch<{ announcements: PublicAnnouncement[] }>(
    "/public/announcements"
  );
}

// --- player stats + leaderboards ------------------------------------------------

export interface PlayerProfileInfo {
  id: string;
  name: string | null;
  image: string | null;
  nickname: string | null;
  position: string | null;
  battingStyle: string | null;
  bowlingStyle: string | null;
  jerseyNumber: number | string | null;
  teamId: string | null;
  teamName: string | null;
  teamLogoUrl: string | null;
  isCaptain: boolean;
}

export interface PlayerStats {
  player: PlayerProfileInfo;
  batting: {
    matches: number;
    innings: number;
    notOuts: number;
    runs: number;
    balls: number;
    highest: { runs: number; notOut: boolean };
    average: number | null;
    strikeRate: number | null;
    fifties: number;
    hundreds: number;
    thirties: number;
    fours: number;
    sixes: number;
  };
  bowling: {
    matches: number;
    wickets: number;
    balls: number;
    overs: number;
    runsConceded: number;
    economy: number | null;
    average: number | null;
    bestBowling: { wickets: number; runs: number };
    threeWicketHauls: number;
    fiveWicketHauls: number;
    maidens: number;
  };
  fielding: { catches: number; runOuts: number; stumpings: number };
  motmAwards: number;
  recentForm: {
    matchId: string;
    date: string | null;
    opponent: string | null;
    batting: string | null;
    bowling: string | null;
  }[];
  badges: {
    key: "motm_x" | "six_machine" | "five_wicket_haul" | "century" | "fifty_club";
    count?: number;
  }[];
}

export interface LeaderboardEntry {
  playerId: string;
  name: string | null;
  image: string | null;
  teamId: string | null;
  teamName: string | null;
  isCaptain: boolean;
}

export interface Leaderboards {
  mostRuns: (LeaderboardEntry & {
    runs: number;
    innings: number;
    strikeRate: number | null;
  })[];
  mostWickets: (LeaderboardEntry & {
    wickets: number;
    economy: number | null;
  })[];
  mostSixes: (LeaderboardEntry & { sixes: number; runs: number })[];
  mostMotm: (LeaderboardEntry & { motmAwards: number })[];
}

export function fetchPlayerStats(id: string) {
  return publicFetch<PlayerStats>(`/public/players/${id}/stats`);
}

export function fetchLeaderboards() {
  return publicFetch<Leaderboards>("/public/leaderboards");
}

// --- match chat -------------------------------------------------------------------

export interface MatchMessage {
  id: string;
  matchId: string;
  userId: string;
  userName: string | null;
  text: string;
  createdAt: string | null;
}

export function fetchMatchMessages(matchId: string) {
  return publicFetch<{ messages: MatchMessage[] }>(
    `/public/matches/${encodeURIComponent(matchId)}/messages`
  );
}

/**
 * POST /matches/:id/messages — needs the Express JWT. The token only
 * exists in localStorage after the user has visited a dashboard (the
 * /auth/exchange flow); a public-page visitor who never did has no
 * token, so this throws a NO_SESSION error and the chat stays
 * read-only with a login hint. Uses lib/api.ts's authFetch (stored
 * JWT + one refresh/retry on 401).
 */
export async function postMatchMessage(
  matchId: string,
  text: string
): Promise<MatchMessage> {
  const { authFetch } = await import("./api");
  const response = await authFetch(
    `/matches/${encodeURIComponent(matchId)}/messages`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    }
  );
  if (!response) {
    throw new Error("NO_SESSION");
  }
  const data = (await response.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  if (!response.ok) {
    throw new Error(
      typeof data.message === "string"
        ? data.message
        : `Request failed (${response.status}).`
    );
  }
  // Success body is { message: MatchMessage } — note error bodies use
  // the same key for a plain string, handled above.
  return data.message as MatchMessage;
}

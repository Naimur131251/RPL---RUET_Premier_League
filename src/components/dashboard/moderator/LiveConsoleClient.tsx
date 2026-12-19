"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CoreApiError } from "@/lib/core-api";
import { getTeam, type SquadUser } from "@/lib/core-api";
import { fetchMe } from "@/lib/api";
import {
  claimScorer,
  getMatch,
  getScorer,
  releaseScorer,
  scorerHeartbeat,
  startMatch,
  submitResult,
  updateScore,
  type AuthMatch,
  type DismissalHow,
  type Delivery,
  type LiveScore,
  type ScoreUpdatePayload,
  type ScorecardInnings,
  type TeamScore,
} from "@/lib/match-api";
import { joinMatch } from "@/lib/live-socket";
import { StatusBadge } from "@/components/public/TournamentCard";
import { formatDate } from "@/components/public/public-utils";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import { QueryState, errorMessage } from "../shared";
import { roleLabel } from "@/lib/roles";
import RplIcon from "@/components/icons/RplIcon";
import { OpsHeader, OpsModal, OpsModalHead } from "../admin/ops-ui";
import { FeedbackBanner, type Feedback } from "../admin/dialogs";

/**
 * The Live Scoring Console (Phase 9) — /moderator/live/[matchId].
 *
 * Single-scorer rule: the server holds the lock on the match doc.
 *  - Another moderator's FRESH lock -> banner + all controls disabled
 *    (scorer state auto-refreshes every 8s).
 *  - Free/stale lock -> "Start Scoring" claims it (and starts the
 *    match when it is still scheduled).
 *  - Mine -> big touch-friendly ball-by-ball controls. Every change
 *    PATCHes the FULL snapshot (team totals + full scorecard +
 *    striker/non-striker/bowler ids); a client-side history stack
 *    powers Undo (also a full-snapshot PATCH). A heartbeat every 20s
 *    keeps the lock fresh; a 409 LOCK_EXPIRED sends the scorer back
 *    to the claim state.
 * Overs are cricket notation (overs.balls): a legal ball advances the
 * balls digit 0..5, then rolls into the next over; wides and no-balls
 * add a run without consuming a ball.
 *
 * Scorecard model: `completed` holds finished innings; `current` is
 * the innings being built. The scorer picks an opening pair + bowler
 * when an innings starts, a dismissal picker handles wickets (with a
 * new-batsman picker after), and at each over end a bowler picker
 * opens for the next over (maidens are computed from the runs the
 * bowler conceded that over). Snapshots include the scorecard and the
 * crease state, so Undo restores everything.
 */

const LOCK_POLL_MS = 8_000;
const HEARTBEAT_MS = 20_000;

function totalBalls(overs: number): number {
  const whole = Math.floor(overs);
  const balls = Math.round((overs - whole) * 10);
  return whole * 6 + balls;
}

function oversFromBalls(balls: number): number {
  return Math.round((Math.floor(balls / 6) + (balls % 6) / 10) * 10) / 10;
}

function zeroScore(): TeamScore {
  return { runs: 0, wickets: 0, overs: 0 };
}

// --- scorecard state -----------------------------------------------------------

interface CardState {
  completed: ScorecardInnings[];
  current: ScorecardInnings | null;
  strikerId: string | null;
  nonStrikerId: string | null;
  bowlerId: string | null;
  /** Runs the current bowler has conceded in the current over (maiden check). */
  bowlerOverRuns: number;
  prevBowlerId: string | null;
  awaitingBowler: boolean;
  awaitingBatsman: "striker" | "nonStriker" | null;
}

interface Snapshot {
  score: LiveScore;
  card: CardState;
}

function emptyCard(): CardState {
  return {
    completed: [],
    current: null,
    strikerId: null,
    nonStrikerId: null,
    bowlerId: null,
    bowlerOverRuns: 0,
    prevBowlerId: null,
    awaitingBowler: false,
    awaitingBatsman: null,
  };
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function cardFromServer(match: AuthMatch): CardState {
  const card = emptyCard();
  const scorecard = match.scorecard ?? [];
  const inningsNo = match.liveScore?.currentInnings ?? 1;
  card.current =
    scorecard.find((inn) => inn.inningsNo === inningsNo) ?? null;
  card.completed = scorecard.filter((inn) => inn !== card.current);
  card.strikerId = match.currentBatters?.strikerId ?? null;
  card.nonStrikerId = match.currentBatters?.nonStrikerId ?? null;
  card.bowlerId = match.currentBatters?.bowlerId ?? null;
  // A crease slot left empty server-side means a batsman is still to come in.
  if (card.current && !card.strikerId && card.nonStrikerId) {
    card.awaitingBatsman = "striker";
  } else if (card.current && card.strikerId && !card.nonStrikerId) {
    card.awaitingBatsman = "nonStriker";
  }
  return card;
}

function payloadOf(snap: Snapshot): ScoreUpdatePayload {
  const { score, card } = snap;
  return {
    ...score,
    scorecard: [
      ...card.completed,
      ...(card.current ? [card.current] : []),
    ],
    strikerId: card.strikerId,
    nonStrikerId: card.nonStrikerId,
    bowlerId: card.bowlerId,
  };
}

const DISMISSAL_KEYS: Record<DismissalHow, string> = {
  bowled: "dismissalBowled",
  caught: "dismissalCaught",
  lbw: "dismissalLbw",
  run_out: "dismissalRunOut",
  stumped: "dismissalStumped",
  hit_wicket: "dismissalHitWicket",
  retired: "dismissalRetired",
};

type PickerKind =
  | "setupStriker"
  | "setupNonStriker"
  | "setupBowler"
  | "striker"
  | "nonStriker"
  | "bowler"
  | "newBatsman"
  | "nextBowler";

interface MatchOutcome {
  winnerId: string | null;
  winnerName: string;
  marginType: "runs" | "wickets" | "tie";
  margin: number;
  summary: string;
}

function initialsOf(name: string | null | undefined): string {
  return (name ?? "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "?";
}

/** Overs notation from a ball count: 15 balls -> "2.3". */
function oversText(balls: number): string {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

function PlayerAvatar({
  player,
  size = "md",
  badge,
}: {
  player: SquadUser | null | undefined;
  size?: "sm" | "md" | "lg";
  /** Corner badge over the photo, e.g. overs bowled "2.3 ov". */
  badge?: string;
}) {
  const dims =
    size === "lg"
      ? "h-16 w-16 text-xl"
      : size === "sm"
        ? "h-10 w-10 text-xs"
        : "h-12 w-12 text-sm";
  return (
    <span className="relative shrink-0">
      {player?.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={player.image}
          alt=""
          className={`${dims} rounded-2xl object-cover ring-1 ring-border`}
        />
      ) : (
        <span
          className={`${dims} flex items-center justify-center rounded-2xl bg-navy-900 font-black text-gold-400 ring-1 ring-navy-700 dark:bg-card-elevated`}
          aria-hidden
        >
          {initialsOf(player?.name)}
        </span>
      )}
      {badge ? (
        <span className="absolute -right-1.5 -top-1.5 rounded-full bg-gold-400 px-1.5 py-0.5 text-[10px] font-black tabular-nums leading-none text-navy-950 shadow">
          {badge}
        </span>
      ) : null}
    </span>
  );
}

export default function LiveConsoleClient({ matchId }: { matchId: string }) {
  const { t, lang } = useLanguage();
  // Keys added with the scorecard feature; pending merge into messages/*.json.
  const tx = (key: string) => t(key as MessageKey);
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [busy, setBusy] = useState(false);
  const [score, setScore] = useState<LiveScore | null>(null);
  const [card, setCard] = useState<CardState>(emptyCard);
  const [history, setHistory] = useState<Snapshot[]>([]);

  // Innings-setup + picker drafts.
  const [setup, setSetup] = useState({ striker: "", nonStriker: "", bowler: "" });
  const [dismissal, setDismissal] = useState<{
    how: DismissalHow;
    fielderId: string;
    outSlot: "striker" | "nonStriker";
  } | null>(null);
  // Player-picker popup (striker / non-striker / bowler / new batsman /
  // next bowler / innings setup) and the auto-result winner popup.
  const [picker, setPicker] = useState<PickerKind | null>(null);
  const [confirmEndInnings, setConfirmEndInnings] = useState(false);
  const [winner, setWinner] = useState<MatchOutcome | null>(null);
  const [resultState, setResultState] = useState<
    "idle" | "sending" | "sent" | "error"
  >("idle");
  const autoSubmitRef = useRef(false);
  const autoOpenRef = useRef<string | null>(null);

  const { data: me } = useQuery({ queryKey: ["auth-me"], queryFn: fetchMe });
  const matchQuery = useQuery({
    queryKey: ["match", matchId],
    queryFn: () => getMatch(matchId),
    refetchInterval: 15_000,
  });
  const scorerQuery = useQuery({
    queryKey: ["scorer", matchId],
    queryFn: () => getScorer(matchId),
    refetchInterval: LOCK_POLL_MS,
  });

  const match = matchQuery.data?.match ?? null;
  const scorer = scorerQuery.data ?? null;
  const isAdmin = (me?.roles ?? []).includes("admin");
  const isMine = Boolean(scorer?.isMine && !scorer?.isStale);
  const lockedByOther = Boolean(
    scorer?.scorerId && !scorer.isMine && !scorer.isStale
  );

  // Squads for the pickers (team details endpoint returns the squad).
  const teamAQuery = useQuery({
    queryKey: ["team", match?.teamA?.id],
    queryFn: () => getTeam(match?.teamA?.id as string),
    enabled: Boolean(match?.teamA?.id),
  });
  const teamBQuery = useQuery({
    queryKey: ["team", match?.teamB?.id],
    queryFn: () => getTeam(match?.teamB?.id as string),
    enabled: Boolean(match?.teamB?.id),
  });
  const squadA = teamAQuery.data?.squad ?? [];
  const squadB = teamBQuery.data?.squad ?? [];

  const isMineRef = useRef(isMine);
  useEffect(() => {
    isMineRef.current = isMine;
  }, [isMine]);

  // Hydration: viewers always mirror the server; the scorer hydrates
  // ONCE (resume an in-progress scorecard) and is then the source of
  // truth locally.
  const hydratedRef = useRef(false);
  useEffect(() => {
    if (!match?.liveScore) return;
    if (isMineRef.current && hydratedRef.current) return;
    if (isMineRef.current) hydratedRef.current = true;
    setScore(match.liveScore);
    setCard(cardFromServer(match));
  }, [match]);

  // Heartbeat while holding the lock.
  useEffect(() => {
    if (!isMine) return;
    const interval = setInterval(() => {
      scorerHeartbeat(matchId).catch((err) => {
        if (err instanceof CoreApiError && err.code === "NOT_SCORER") {
          queryClient.invalidateQueries({ queryKey: ["scorer", matchId] });
        }
      });
    }, HEARTBEAT_MS);
    return () => clearInterval(interval);
  }, [isMine, matchId, queryClient]);

  // Live socket: score/match changes refresh the queries (viewers see
  // the scoreboard move without polling alone).
  useEffect(() => {
    const cleanup = joinMatch(matchId, {
      onScoreUpdated: () =>
        queryClient.invalidateQueries({ queryKey: ["match", matchId] }),
      onMatchUpdated: () => {
        queryClient.invalidateQueries({ queryKey: ["match", matchId] });
        queryClient.invalidateQueries({ queryKey: ["scorer", matchId] });
      },
    });
    return cleanup;
  }, [matchId, queryClient]);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["match", matchId] });
    queryClient.invalidateQueries({ queryKey: ["scorer", matchId] });
    queryClient.invalidateQueries({ queryKey: ["matches"] });
  };

  /** Claim the lock; when the match is still scheduled, start it too. */
  const handleStartScoring = async () => {
    setBusy(true);
    try {
      const claim = await claimScorer(matchId);
      if (claim.liveScore) setScore(claim.liveScore);
      if (match?.status === "scheduled") {
        const started = await startMatch(matchId);
        if (started.match.liveScore) setScore(started.match.liveScore);
      }
      setFeedback(null);
      invalidateAll();
    } catch (err) {
      setFeedback({ kind: "error", text: errorMessage(t, err) });
      invalidateAll();
    } finally {
      setBusy(false);
    }
  };

  const handleRelease = async () => {
    setBusy(true);
    try {
      await releaseScorer(matchId);
      setFeedback(null);
      invalidateAll();
    } catch (err) {
      setFeedback({ kind: "error", text: errorMessage(t, err) });
    } finally {
      setBusy(false);
    }
  };

  /** Match-end detection on a snapshot (second innings only):
   *  target reached -> chasing team wins by wickets left; innings
   *  ends short (all out / overs done) -> defending team wins by
   *  runs; level scores -> tie. */
  const detectOutcome = (nextScore: LiveScore): MatchOutcome | null => {
    if (!match || nextScore.currentInnings !== 2) return null;
    const bk: "teamA" | "teamB" =
      nextScore.battingTeamId === match.teamB?.id ? "teamB" : "teamA";
    const bat = nextScore[bk];
    const first = nextScore[bk === "teamA" ? "teamB" : "teamA"].runs;
    const batTeam = bk === "teamA" ? match.teamA : match.teamB;
    const otherTeam = bk === "teamA" ? match.teamB : match.teamA;
    if (bat.runs > first) {
      const margin = Math.max(0, 10 - bat.wickets);
      return {
        winnerId: batTeam?.id ?? null,
        winnerName: batTeam?.name ?? "—",
        marginType: "wickets",
        margin,
        summary: `${batTeam?.name ?? "Team"} won by ${margin} wicket${margin === 1 ? "" : "s"}`,
      };
    }
    if (bat.wickets >= 10 || totalBalls(bat.overs) >= maxOvers * 6) {
      if (bat.runs < first) {
        const margin = first - bat.runs;
        return {
          winnerId: otherTeam?.id ?? null,
          winnerName: otherTeam?.name ?? "—",
          marginType: "runs",
          margin,
          summary: `${otherTeam?.name ?? "Team"} won by ${margin} run${margin === 1 ? "" : "s"}`,
        };
      }
      return {
        winnerId: null,
        winnerName: "",
        marginType: "tie",
        margin: 0,
        summary: "Match tied",
      };
    }
    return null;
  };

  /** Winner popup + auto-submit the result for admin verification
   *  (existing pending-verification flow; standings update on verify). */
  const submitOutcome = (nextScore: LiveScore, outcome: MatchOutcome) => {
    setWinner(outcome);
    if (autoSubmitRef.current) return;
    if (
      match?.resultStatus === "pending" ||
      match?.resultStatus === "verified"
    ) {
      setResultState("sent");
      return;
    }
    autoSubmitRef.current = true;
    setResultState("sending");
    submitResult({
      matchId,
      teamAScore: nextScore.teamA,
      teamBScore: nextScore.teamB,
      winnerTeamId: outcome.winnerId,
      resultSummary: outcome.summary,
    })
      .then(() => {
        setResultState("sent");
        invalidateAll();
      })
      .catch((err) => {
        autoSubmitRef.current = false;
        setResultState("error");
        setFeedback({ kind: "error", text: errorMessage(t, err) });
      });
  };

  /** Push a new full snapshot (records history for Undo). A finished
   *  first innings rolls into the second automatically; a finished
   *  match shows the winner popup and auto-submits the result once
   *  the score snapshot is saved (so the copied scorecard is final).
   *  Every push is a score PATCH, which the server mirrors to the
   *  Google Sheet — Undo included, so an undone ball leaves the sheet. */
  const pushState = (next: Snapshot, recordHistory = true) => {
    let snap = next;
    if (snap.score.currentInnings === 1 && snap.card.current && match) {
      const bk: "teamA" | "teamB" =
        snap.score.battingTeamId === match.teamB?.id ? "teamB" : "teamA";
      const ts = snap.score[bk];
      if (ts.wickets >= 10 || totalBalls(ts.overs) >= maxOvers * 6) {
        const otherId = bk === "teamA" ? match.teamB?.id : match.teamA?.id;
        if (otherId) {
          const c = clone(snap.card);
          c.completed = [...c.completed, c.current as ScorecardInnings];
          c.current = null;
          c.strikerId = null;
          c.nonStrikerId = null;
          c.bowlerId = null;
          c.bowlerOverRuns = 0;
          c.prevBowlerId = null;
          c.awaitingBowler = false;
          c.awaitingBatsman = null;
          snap = {
            score: { ...snap.score, currentInnings: 2, battingTeamId: otherId },
            card: c,
          };
        }
      }
    }
    if (score && recordHistory) {
      setHistory((h) => [...h.slice(-49), { score, card }]);
    }
    setScore(snap.score);
    setCard(snap.card);
    const outcome = detectOutcome(snap.score);
    return updateScore(matchId, payloadOf(snap))
      .then((saved) => {
        setScore(saved.liveScore);
        if (outcome) submitOutcome(snap.score, outcome);
      })
      .catch((err) => {
        setFeedback({ kind: "error", text: errorMessage(t, err) });
        if (err instanceof CoreApiError && err.code === "LOCK_EXPIRED") {
          queryClient.invalidateQueries({ queryKey: ["scorer", matchId] });
        }
      });
  };

  const handleUndo = () => {
    const prev = history[history.length - 1];
    if (!prev) return;
    setHistory((h) => h.slice(0, -1));
    setDismissal(null);
    setPicker(null);
    setWinner(null);
    setResultState("idle");
    autoSubmitRef.current = false;
    setScore(prev.score);
    setCard(prev.card);
    updateScore(matchId, payloadOf(prev))
      .then((saved) => setScore(saved.liveScore))
      .catch((err) =>
        setFeedback({ kind: "error", text: errorMessage(t, err) })
      );
  };

  // --- derived batting/fielding context ---------------------------------------

  const battingKey: "teamA" | "teamB" =
    score && match && score.battingTeamId === match.teamB?.id
      ? "teamB"
      : "teamA";
  const battingSquad = battingKey === "teamA" ? squadA : squadB;
  const fieldingSquad = battingKey === "teamA" ? squadB : squadA;

  const nameOf = (playerId: string | null | undefined): string => {
    if (!playerId) return "—";
    const fromSquad = [...squadA, ...squadB].find((p) => p.id === playerId);
    if (fromSquad?.name) return fromSquad.name;
    for (const inn of [...card.completed, ...(card.current ? [card.current] : [])]) {
      const entry =
        inn.batting.find((b) => b.playerId === playerId) ??
        inn.bowling.find((b) => b.playerId === playerId);
      if (entry) return entry.name;
    }
    return "—";
  };

  const maxOvers = (() => {
    const parsed = parseInt((match?.format ?? "").match(/\d+/)?.[0] ?? "", 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 20;
  })();

  const ensureBat = (inn: ScorecardInnings, playerId: string) => {
    let entry = inn.batting.find((b) => b.playerId === playerId);
    if (!entry) {
      entry = {
        playerId,
        name: nameOf(playerId),
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        dismissal: null,
      };
      inn.batting.push(entry);
    }
    return entry;
  };

  const ensureBowl = (inn: ScorecardInnings, playerId: string) => {
    let entry = inn.bowling.find((b) => b.playerId === playerId);
    if (!entry) {
      entry = {
        playerId,
        name: nameOf(playerId),
        balls: 0,
        runs: 0,
        wickets: 0,
        maidens: 0,
      };
      inn.bowling.push(entry);
    }
    return entry;
  };

  /** After a legal ball: over completion -> maiden check, strike swap,
   *  and the next-over bowler picker (unless the innings is over). */
  const afterLegalBall = (nextScore: LiveScore, nextCard: CardState) => {
    const balls = totalBalls(nextScore[battingKey].overs);
    if (balls === 0 || balls % 6 !== 0 || !nextCard.current) return;
    const bowler = nextCard.current.bowling.find(
      (b) => b.playerId === nextCard.bowlerId
    );
    if (bowler && nextCard.bowlerOverRuns === 0) bowler.maidens += 1;
    // Batsmen cross at the end of the over.
    const striker = nextCard.strikerId;
    nextCard.strikerId = nextCard.nonStrikerId;
    nextCard.nonStrikerId = striker;
    // If a wicket fell on the last ball, the empty crease slot swaps
    // ends together with the batsmen.
    if (nextCard.awaitingBatsman === "striker") {
      nextCard.awaitingBatsman = "nonStriker";
    } else if (nextCard.awaitingBatsman === "nonStriker") {
      nextCard.awaitingBatsman = "striker";
    }
    const inningsDone =
      balls >= maxOvers * 6 || nextScore[battingKey].wickets >= 10;
    if (!inningsDone) {
      nextCard.prevBowlerId = nextCard.bowlerId;
      nextCard.awaitingBowler = true;
    }
  };

  const legalBallScore = (ts: TeamScore): TeamScore => ({
    ...ts,
    overs: oversFromBalls(totalBalls(ts.overs) + 1),
  });

  /** Append one delivery to the innings ball-by-ball log (synced to
   *  the Google Sheet BallByBall tab). Reads the PRE-delivery crease
   *  state from `card`/`score`; Undo restores it via the snapshot. */
  const recordDelivery = (
    nextCard: CardState,
    nextScore: LiveScore,
    partial: Partial<Delivery> & { legal: boolean }
  ) => {
    const inn = nextCard.current as ScorecardInnings;
    if (!inn || !score) return;
    const legalBefore = totalBalls(score[battingKey].overs);
    const deliveries = inn.deliveries ?? [];
    deliveries.push({
      seq: deliveries.length + 1,
      over: Math.floor(legalBefore / 6),
      ball: (legalBefore % 6) + 1,
      legal: partial.legal,
      bowlerId: card.bowlerId,
      bowlerName: nameOf(card.bowlerId),
      strikerId: card.strikerId,
      strikerName: nameOf(card.strikerId),
      nonStrikerId: card.nonStrikerId,
      nonStrikerName: nameOf(card.nonStrikerId),
      runs: partial.runs ?? 0,
      extra: partial.extra ?? null,
      extraRuns: partial.extraRuns ?? 0,
      wicket: partial.wicket ?? false,
      dismissedId: partial.dismissedId ?? null,
      dismissedName: partial.dismissedName ?? "",
      dismissalHow: partial.dismissalHow ?? null,
      fielderId: partial.fielderId ?? null,
      fielderName: partial.fielderName ?? "",
      scoreAfter: `${nextScore[battingKey].runs}/${nextScore[battingKey].wickets}`,
    });
    inn.deliveries = deliveries;
  };

  // --- deliveries ---------------------------------------------------------------

  const applyRuns = (n: number) => {
    if (!score || !card.current || !card.strikerId || !card.bowlerId) return;
    const nextScore: LiveScore = {
      ...score,
      [battingKey]: legalBallScore({ ...score[battingKey], runs: score[battingKey].runs + n }),
    };
    const nextCard = clone(card);
    const inn = nextCard.current as ScorecardInnings;
    const striker = ensureBat(inn, nextCard.strikerId as string);
    striker.runs += n;
    striker.balls += 1;
    if (n === 4) striker.fours += 1;
    if (n === 6) striker.sixes += 1;
    const bowler = ensureBowl(inn, nextCard.bowlerId as string);
    bowler.balls += 1;
    bowler.runs += n;
    nextCard.bowlerOverRuns += n;
    if (n % 2 === 1) {
      const strikerId = nextCard.strikerId;
      nextCard.strikerId = nextCard.nonStrikerId;
      nextCard.nonStrikerId = strikerId;
    }
    recordDelivery(nextCard, nextScore, { legal: true, runs: n });
    afterLegalBall(nextScore, nextCard);
    pushState({ score: nextScore, card: nextCard });
  };

  const applyWide = () => {
    if (!score || !card.current || !card.bowlerId) return;
    const nextScore: LiveScore = {
      ...score,
      [battingKey]: { ...score[battingKey], runs: score[battingKey].runs + 1 },
    };
    const nextCard = clone(card);
    const inn = nextCard.current as ScorecardInnings;
    inn.extras.wides += 1;
    const bowler = ensureBowl(inn, nextCard.bowlerId as string);
    bowler.runs += 1;
    nextCard.bowlerOverRuns += 1;
    recordDelivery(nextCard, nextScore, {
      legal: false,
      extra: "wide",
      extraRuns: 1,
    });
    pushState({ score: nextScore, card: nextCard });
  };

  const applyNoBall = () => {
    if (!score || !card.current || !card.strikerId || !card.bowlerId) return;
    const nextScore: LiveScore = {
      ...score,
      [battingKey]: { ...score[battingKey], runs: score[battingKey].runs + 1 },
    };
    const nextCard = clone(card);
    const inn = nextCard.current as ScorecardInnings;
    inn.extras.noBalls += 1;
    const striker = ensureBat(inn, nextCard.strikerId as string);
    striker.balls += 1;
    const bowler = ensureBowl(inn, nextCard.bowlerId as string);
    bowler.runs += 1;
    nextCard.bowlerOverRuns += 1;
    recordDelivery(nextCard, nextScore, {
      legal: false,
      extra: "noBall",
      extraRuns: 1,
    });
    pushState({ score: nextScore, card: nextCard });
  };

  const buildDismissalText = (
    how: DismissalHow,
    bowlerId: string | null,
    fielderId: string | null
  ): string => {
    const bowlerName = nameOf(bowlerId);
    const fielderName = nameOf(fielderId);
    switch (how) {
      case "bowled":
        return `b ${bowlerName}`;
      case "caught":
        return `c ${fielderName} b ${bowlerName}`;
      case "lbw":
        return `lbw b ${bowlerName}`;
      case "run_out":
        return fielderId ? `run out (${fielderName})` : "run out";
      case "stumped":
        return `st ${fielderName} b ${bowlerName}`;
      case "hit_wicket":
        return `hit wicket b ${bowlerName}`;
      case "retired":
        return "retired hurt";
    }
  };

  const confirmDismissal = () => {
    if (!score || !card.current || !dismissal || !card.bowlerId) return;
    const { how, fielderId, outSlot } = dismissal;
    const outId =
      outSlot === "striker" ? card.strikerId : card.nonStrikerId;
    if (!outId) return;
    const countsAsWicket = how !== "retired";
    const bowlerCredited =
      how !== "run_out" && how !== "retired" ? card.bowlerId : null;
    const fielderCredited =
      how === "caught" || how === "run_out" || how === "stumped"
        ? fielderId || null
        : null;

    const nextScore: LiveScore = {
      ...score,
      [battingKey]: legalBallScore({
        ...score[battingKey],
        wickets: Math.min(
          10,
          score[battingKey].wickets + (countsAsWicket ? 1 : 0)
        ),
      }),
    };
    const nextCard = clone(card);
    const inn = nextCard.current as ScorecardInnings;
    if (nextCard.strikerId) {
      // The striker faced this ball, whoever was dismissed.
      ensureBat(inn, nextCard.strikerId).balls += 1;
    }
    const bowler = ensureBowl(inn, nextCard.bowlerId as string);
    bowler.balls += 1;
    if (bowlerCredited) bowler.wickets += 1;
    const outEntry = ensureBat(inn, outId);
    outEntry.dismissal = {
      how,
      bowlerId: bowlerCredited,
      fielderId: fielderCredited,
      text: buildDismissalText(how, bowlerCredited, fielderCredited),
    };
    if (outSlot === "striker") nextCard.strikerId = null;
    else nextCard.nonStrikerId = null;
    const allOut = nextScore[battingKey].wickets >= 10;
    if (!allOut) nextCard.awaitingBatsman = outSlot;
    recordDelivery(nextCard, nextScore, {
      legal: true,
      wicket: countsAsWicket,
      dismissedId: outId,
      dismissedName: nameOf(outId),
      dismissalHow: how,
      fielderId: fielderCredited,
      fielderName: fielderCredited ? nameOf(fielderCredited) : "",
    });
    afterLegalBall(nextScore, nextCard);
    setDismissal(null);
    pushState({ score: nextScore, card: nextCard });
  };

  // --- pickers --------------------------------------------------------------------

  const confirmSetup = () => {
    if (!score || !setup.striker || !setup.nonStriker || !setup.bowler) return;
    if (setup.striker === setup.nonStriker) return;
    const nextCard = clone(card);
    const inn: ScorecardInnings = {
      inningsNo: score.currentInnings,
      battingTeamId: score.battingTeamId,
      maxOvers,
      batting: [],
      bowling: [],
      extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0 },
      deliveries: [],
    };
    nextCard.current = inn;
    ensureBat(inn, setup.striker);
    ensureBat(inn, setup.nonStriker);
    ensureBowl(inn, setup.bowler);
    nextCard.strikerId = setup.striker;
    nextCard.nonStrikerId = setup.nonStriker;
    nextCard.bowlerId = setup.bowler;
    nextCard.bowlerOverRuns = 0;
    nextCard.prevBowlerId = null;
    nextCard.awaitingBowler = false;
    nextCard.awaitingBatsman = null;
    setSetup({ striker: "", nonStriker: "", bowler: "" });
    pushState({ score, card: nextCard });
  };

  const confirmNewBatsman = (playerId: string) => {
    if (!score || !card.awaitingBatsman || !playerId) return;
    const nextCard = clone(card);
    const inn = nextCard.current as ScorecardInnings;
    ensureBat(inn, playerId);
    if (nextCard.awaitingBatsman === "striker") {
      nextCard.strikerId = playerId;
    } else {
      nextCard.nonStrikerId = playerId;
    }
    nextCard.awaitingBatsman = null;
    pushState({ score, card: nextCard });
  };

  const confirmNextBowler = (playerId: string) => {
    if (!score || !playerId) return;
    const nextCard = clone(card);
    const inn = nextCard.current as ScorecardInnings;
    ensureBowl(inn, playerId);
    nextCard.bowlerId = playerId;
    nextCard.bowlerOverRuns = 0;
    nextCard.awaitingBowler = false;
    pushState({ score, card: nextCard });
  };

  /** Popup selection: setup slots, crease/bowler correction, new
   *  batsman after a wicket, next bowler after an over. */
  const selectFromPicker = (playerId: string) => {
    if (!picker) return;
    const kind = picker;
    setPicker(null);
    if (kind === "setupStriker") {
      setSetup((st) => ({ ...st, striker: playerId }));
    } else if (kind === "setupNonStriker") {
      setSetup((st) => ({ ...st, nonStriker: playerId }));
    } else if (kind === "setupBowler") {
      setSetup((st) => ({ ...st, bowler: playerId }));
    } else if (kind === "newBatsman") {
      confirmNewBatsman(playerId);
    } else if (kind === "nextBowler") {
      confirmNextBowler(playerId);
    } else if (score && card.current) {
      const nextCard = clone(card);
      const inn = nextCard.current as ScorecardInnings;
      if (kind === "striker") {
        ensureBat(inn, playerId);
        nextCard.strikerId = playerId;
      } else if (kind === "nonStriker") {
        ensureBat(inn, playerId);
        nextCard.nonStrikerId = playerId;
      } else {
        ensureBowl(inn, playerId);
        nextCard.bowlerId = playerId;
      }
      pushState({ score, card: nextCard });
    }
  };

  const handleEndInnings = () => {
    setConfirmEndInnings(false);
    if (!score || !match || score.currentInnings !== 1) return;
    const otherId =
      battingKey === "teamA" ? match.teamB?.id : match.teamA?.id;
    if (!otherId) return;
    const nextCard = clone(card);
    if (nextCard.current) {
      nextCard.completed = [...nextCard.completed, nextCard.current];
      nextCard.current = null;
    }
    nextCard.strikerId = null;
    nextCard.nonStrikerId = null;
    nextCard.bowlerId = null;
    nextCard.bowlerOverRuns = 0;
    nextCard.prevBowlerId = null;
    nextCard.awaitingBowler = false;
    nextCard.awaitingBatsman = null;
    setDismissal(null);
    pushState({
      score: { ...score, currentInnings: 2, battingTeamId: otherId },
      card: nextCard,
    });
  };

  const canScore = isMine && match?.status === "live" && Boolean(score);
  const controlsReady =
    canScore &&
    Boolean(card.current) &&
    !card.awaitingBatsman &&
    !card.awaitingBowler &&
    !dismissal &&
    !picker &&
    !confirmEndInnings &&
    !winner;
  const displayScore: LiveScore =
    score ??
    (match
      ? {
          teamA: zeroScore(),
          teamB: zeroScore(),
          currentInnings: 1,
          battingTeamId: match.teamA?.id ?? "",
          note: "",
        }
      : {
          teamA: zeroScore(),
          teamB: zeroScore(),
          currentInnings: 1,
          battingTeamId: "",
          note: "",
        });

  // Target math for the second innings.
  const chasing = displayScore.currentInnings === 2;
  const firstInningsRuns = chasing
    ? displayScore[battingKey === "teamA" ? "teamB" : "teamA"].runs
    : null;
  const target = firstInningsRuns != null ? firstInningsRuns + 1 : null;
  const runsNeeded =
    target != null ? target - displayScore[battingKey].runs : null;


  // --- player picker popup ---------------------------------------------------
  const squadPlayer = (id: string | null | undefined): SquadUser | null =>
    [...squadA, ...squadB].find((pl) => pl.id === id) ?? null;
  const batEntry = (id: string | null | undefined) =>
    card.current?.batting.find((b) => b.playerId === id) ?? null;
  const bowlEntry = (id: string | null | undefined) =>
    card.current?.bowling.find((b) => b.playerId === id) ?? null;
  const batSub = (id: string | null | undefined): string => {
    const e = batEntry(id);
    return e ? `${e.runs} (${e.balls})` : "";
  };
  const bowlSub = (id: string | null | undefined): string => {
    const e = bowlEntry(id);
    return e
      ? `${oversText(e.balls)}-${e.maidens}-${e.runs}-${e.wickets}`
      : "";
  };

  // Over finished / wicket fell: the next-bowler / new-batsman popup
  // opens by itself (once per state; closing it does not reopen).
  useEffect(() => {
    if (!canScore || dismissal || winner) return;
    const key = card.awaitingBatsman
      ? `bat-${card.awaitingBatsman}-${displayScore[battingKey].wickets}`
      : card.awaitingBowler
        ? `bowl-${displayScore[battingKey].overs}`
        : null;
    if (!key) {
      autoOpenRef.current = null;
      return;
    }
    if (autoOpenRef.current === key) return;
    autoOpenRef.current = key;
    const kind = card.awaitingBatsman ? "newBatsman" : "nextBowler";
    const timer = setTimeout(() => setPicker(kind), 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canScore, card.awaitingBatsman, card.awaitingBowler, dismissal, winner]);

  // Resuming a console whose match already ended (e.g. page reload
  // after the winning ball): show the winner popup + auto-submit.
  useEffect(() => {
    if (!isMine || !score || winner || autoSubmitRef.current) return;
    if (match?.resultStatus === "pending" || match?.resultStatus === "verified")
      return;
    const outcome = detectOutcome(score);
    if (!outcome) return;
    const timer = setTimeout(() => submitOutcome(score, outcome), 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMine, score, match?.resultStatus]);

  const pickerTitle = (kind: PickerKind): string =>
    kind === "setupStriker" || kind === "striker"
      ? tx("selectStriker")
      : kind === "setupNonStriker" || kind === "nonStriker"
        ? tx("selectNonStriker")
        : kind === "newBatsman"
          ? tx("selectNewBatsman")
          : kind === "nextBowler"
            ? tx("selectNextBowler")
            : tx("selectBowler");

  interface PickerOption {
    player: SquadUser;
    disabled: boolean;
    reason: string;
    sub: string;
    badge?: string;
    selected: boolean;
  }

  const pickerOptions = (kind: PickerKind): PickerOption[] => {
    const bowlerKind =
      kind === "setupBowler" || kind === "bowler" || kind === "nextBowler";
    const squad = bowlerKind ? fieldingSquad : battingSquad;
    const partnerId =
      kind === "setupStriker"
        ? setup.nonStriker
        : kind === "setupNonStriker"
          ? setup.striker
          : kind === "striker"
            ? card.nonStrikerId
            : kind === "nonStriker"
              ? card.strikerId
              : kind === "newBatsman"
                ? card.awaitingBatsman === "striker"
                  ? card.nonStrikerId
                  : card.strikerId
                : null;
    const selectedId =
      kind === "setupStriker"
        ? setup.striker
        : kind === "setupNonStriker"
          ? setup.nonStriker
          : kind === "setupBowler"
            ? setup.bowler
            : kind === "striker"
              ? card.strikerId
              : kind === "nonStriker"
                ? card.nonStrikerId
                : kind === "bowler"
                  ? card.bowlerId
                  : null;
    return squad.map((player) => {
      const bat = batEntry(player.id);
      const bowl = bowlEntry(player.id);
      let disabled = false;
      let reason = "";
      if (bowlerKind) {
        if (kind === "nextBowler" && player.id === card.prevBowlerId) {
          disabled = true;
          reason = tx("bowledPreviousOver");
        }
      } else if (bat?.dismissal && bat.dismissal.how !== "retired") {
        disabled = true;
        reason = `${tx("playerOut")} · ${tx(DISMISSAL_KEYS[bat.dismissal.how])}`;
      } else if (partnerId && player.id === partnerId) {
        disabled = true;
        reason = tx("battingNow");
      }
      const sub = bowlerKind
        ? bowl
          ? `${bowl.wickets} ${t("wickets")} · ${bowl.runs} ${t("runs")}`
          : [player.position, player.category].filter(Boolean).join(" · ")
        : bat?.dismissal
          ? bat.dismissal.text
          : bat
            ? `${bat.runs} (${bat.balls})`
            : [player.position, player.category].filter(Boolean).join(" · ");
      return {
        player,
        disabled,
        reason,
        sub,
        badge: bowlerKind
          ? `${oversText(bowl?.balls ?? 0)} ${t("overs")}`
          : undefined,
        selected: Boolean(selectedId && player.id === selectedId),
      };
    });
  };

  /** Tappable crease/setup row: photo, label, name, stats, select chevron. */
  const playerRow = (
    kind: PickerKind,
    label: string,
    playerId: string | null | undefined,
    sub: string,
    badge?: string
  ) => {
    const player = squadPlayer(playerId);
    return (
      <button
        type="button"
        disabled={!canScore || Boolean(winner)}
        onClick={() => setPicker(kind)}
        className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-border bg-card px-3 py-2 text-left transition hover:border-gold-500 active:scale-[0.99] disabled:opacity-60 dark:hover:border-gold-400"
      >
        <PlayerAvatar player={player} badge={badge} />
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {label}
          </span>
          <span className="block truncate font-bold">
            {player?.name ?? nameOf(playerId)}
            {kind === "striker" && playerId ? " *" : ""}
          </span>
          <span className="block truncate text-xs tabular-nums text-muted-foreground">
            {sub || (playerId ? "" : tx("tapToSelect"))}
          </span>
        </span>
        <span className="shrink-0 text-muted-foreground" aria-hidden>
          <RplIcon name="chevronDown" size={18} />
        </span>
      </button>
    );
  };


  return (
    <>
      <Link
        href="/moderator/matches"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted-foreground transition hover:text-crimson-600 dark:hover:text-gold-400"
      >
        <span className="rotate-180" aria-hidden>
          <RplIcon name="arrowRight" size={16} />
        </span>
        {t("backToMatches")}
      </Link>
      <div className="mt-2">
        <OpsHeader
          icon="radio"
          eyebrow={roleLabel(isAdmin ? "admin" : "moderator", lang)}
          title={t("liveScoring")}
          actions={
            match?.status === "live" ? (
              <span className="rpl-badge rpl-badge-live px-3 py-1 text-xs">
                <span className="rpl-live-dot" aria-hidden />
                LIVE
              </span>
            ) : undefined
          }
        />
      </div>
      <div className="mt-4">
        <FeedbackBanner feedback={feedback} />
      </div>

      <QueryState
        isPending={matchQuery.isPending || scorerQuery.isPending}
        error={matchQuery.error ?? scorerQuery.error}
      >
        {match && (
          <div className="mt-5 space-y-5">
            {/* Match header */}
            <div className="rpl-hero px-5 py-5 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-gold-400">
                  {match.tournamentName ?? ""}
                  {match.round ? ` · ${match.round}` : ""}
                </p>
                <StatusBadge status={match.status} />
              </div>
              <p className="mt-2.5 text-xl font-extrabold leading-tight sm:text-2xl">
                {match.teamA?.name ?? "—"}{" "}
                <span className="text-base font-black tracking-wide text-crimson-500">
                  VS
                </span>{" "}
                {match.teamB?.name ?? "—"}
              </p>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-sm tabular-nums text-white/70">
                <RplIcon name="calendar" size={16} />
                {formatDate(match.date, lang)}
                {match.time ? ` · ${match.time}` : ""}
                {match.venue ? ` · ${match.venue}` : ""}
              </p>
            </div>

            {/* Lock panel */}
            <div
              className={`rounded-(--radius-card) border p-5 shadow-(--shadow-card) ${
                lockedByOther
                  ? "border-status-amber/60 bg-status-amber/10"
                  : isMine
                    ? "border-status-green/60 bg-status-green/10"
                    : "border-border bg-card"
              }`}
              role="status"
            >
              {lockedByOther ? (
                <p className="flex items-center gap-2.5 font-semibold">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-status-amber/20 text-[#b45309] dark:text-[#fbbf24]" aria-hidden>
                    <RplIcon name="lock" size={18} />
                  </span>
                  {t("scoringLockedBy")} {scorer?.scorerName ?? "—"}
                </p>
              ) : isMine ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="flex items-center gap-2.5 font-semibold text-[#15803d] dark:text-[#4ade80]">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-status-green/15" aria-hidden>
                      <RplIcon name="check" size={18} />
                    </span>
                    {t("lockActiveYou")}
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleRelease}
                    className="rpl-btn rpl-btn-outline px-4"
                  >
                    {t("releaseLock")}
                  </button>
                </div>
              ) : match.status === "scheduled" || match.status === "live" ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="flex items-center gap-2.5 font-medium">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-crimson-600 dark:text-gold-400" aria-hidden>
                      <RplIcon name="radio" size={18} />
                    </span>
                    {scorer?.isStale ? t("lockStale") : t("lockFree")}
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleStartScoring}
                    className="rpl-btn rpl-btn-primary"
                  >
                    <RplIcon name="radio" size={18} />
                    {t("startScoring")}
                  </button>
                </div>
              ) : (
                <p className="font-medium">{t("resultVerifiedNote")}</p>
              )}
              {isMine && match.status === "scheduled" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleStartScoring}
                  className="rpl-btn rpl-btn-gold mt-3"
                >
                  {t("startMatch")}
                </button>
              )}
            </div>

            {/* Scoreboard */}
            <div className="rpl-card rpl-card-pad">
              <h2 className="flex items-center gap-2.5 text-base font-bold">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted text-crimson-600 dark:text-gold-400" aria-hidden>
                  <RplIcon name="standings" size={18} />
                </span>
                {t("scoreboard")}
                <span className="rpl-badge rpl-badge-gold">
                  {t("innings")} {displayScore.currentInnings}
                </span>
              </h2>
              {(["teamA", "teamB"] as const).map((key) => {
                const team = key === "teamA" ? match.teamA : match.teamB;
                const ts = displayScore[key];
                const isBatting =
                  match.status === "live" &&
                  displayScore.battingTeamId === team?.id;
                return (
                  <div
                    key={key}
                    className={`mt-3 flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 ${
                      isBatting
                        ? "border-gold-500/50 bg-gold-400/10 dark:border-gold-400/40"
                        : "border-transparent bg-muted/60"
                    }`}
                  >
                    <p className="min-w-0 truncate font-bold">
                      {team?.name ?? "—"}
                      {isBatting && (
                        <span className="rpl-badge rpl-badge-live ml-2 align-middle">
                          <span className="rpl-live-dot" aria-hidden />
                          {t("batting")}
                        </span>
                      )}
                    </p>
                    <p className="shrink-0 text-2xl font-black tabular-nums text-crimson-600 dark:text-gold-400 sm:text-3xl">
                      {ts.runs}/{ts.wickets}{" "}
                      <span className="text-sm font-semibold tabular-nums text-muted-foreground">
                        ({ts.overs.toFixed(1)} {t("overs")})
                      </span>
                    </p>
                  </div>
                );
              })}
              {match.status === "live" && card.current && (
                <div className="mt-3 space-y-2 border-t border-border pt-3">
                  {playerRow(
                    "striker",
                    tx("striker"),
                    card.strikerId,
                    batSub(card.strikerId)
                  )}
                  {playerRow(
                    "nonStriker",
                    tx("nonStriker"),
                    card.nonStrikerId,
                    batSub(card.nonStrikerId)
                  )}
                  {playerRow(
                    "bowler",
                    tx("bowler"),
                    card.bowlerId,
                    bowlSub(card.bowlerId),
                    `${oversText(bowlEntry(card.bowlerId)?.balls ?? 0)} ${t("overs")}`
                  )}
                </div>
              )}
              {chasing && target != null && (
                <p className="mt-3 inline-flex flex-wrap items-center gap-1.5 rounded-full bg-gold-400 px-3.5 py-1.5 text-sm font-bold tabular-nums text-navy-950">
                  <RplIcon name="target" size={16} />
                  {t("target")}: {target}
                  {runsNeeded != null && runsNeeded > 0
                    ? ` · ${runsNeeded} ${t("runsNeeded")}`
                    : ""}
                </p>
              )}
              {displayScore.note && (
                <p className="mt-2 text-sm text-muted-foreground">
                  {displayScore.note}
                </p>
              )}
            </div>

            {/* Innings setup: opening pair + opening bowler */}
            {canScore && !card.current && (
              <div className="rpl-card rpl-card-pad border-gold-400/60">
                <h2 className="text-lg font-bold">{tx("inningsSetupTitle")}</h2>
                <div className="mt-4 space-y-2">
                  {playerRow("setupStriker", tx("striker"), setup.striker || null, "")}
                  {playerRow("setupNonStriker", tx("nonStriker"), setup.nonStriker || null, "")}
                  {playerRow("setupBowler", tx("bowler"), setup.bowler || null, "")}
                </div>
                <button
                  type="button"
                  disabled={
                    !setup.striker ||
                    !setup.nonStriker ||
                    !setup.bowler ||
                    setup.striker === setup.nonStriker
                  }
                  onClick={confirmSetup}
                  className="mt-4 rpl-btn rpl-btn-primary"
                >
                  {tx("startInnings")}
                </button>
              </div>
            )}

            {/* New batsman / next bowler prompts (popup auto-opens) */}
            {canScore && card.awaitingBatsman && !picker && (
              <div className="rpl-card rpl-card-pad border-gold-400/60">
                <h2 className="text-lg font-bold">{tx("selectNewBatsman")}</h2>
                <button
                  type="button"
                  onClick={() => setPicker("newBatsman")}
                  className="mt-3 rpl-btn rpl-btn-primary"
                >
                  {tx("selectPlayer")}
                </button>
              </div>
            )}
            {canScore && !card.awaitingBatsman && card.awaitingBowler && !picker && (
              <div className="rpl-card rpl-card-pad border-gold-400/60">
                <h2 className="text-lg font-bold">{tx("selectNextBowler")}</h2>
                <button
                  type="button"
                  onClick={() => setPicker("nextBowler")}
                  className="mt-3 rpl-btn rpl-btn-primary"
                >
                  {tx("selectPlayer")}
                </button>
              </div>
            )}

            {/* Dismissal popup: type grid + fielder + who is out */}
            {canScore && dismissal && (
              <OpsModal labelledBy="dismissal-title" wide>
                <OpsModalHead
                  titleId="dismissal-title"
                  title={tx("wicketDetails")}
                  subtitle={`${nameOf(dismissal.outSlot === "striker" ? card.strikerId : card.nonStrikerId)} · ${tx("dismissalHow")}`}
                  onClose={() => setDismissal(null)}
                  closeLabel={t("cancel")}
                />
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label={tx("dismissalHow")}>
                  {(Object.keys(DISMISSAL_KEYS) as DismissalHow[]).map((how) => {
                    const active = dismissal.how === how;
                    return (
                      <button
                        key={how}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() =>
                          setDismissal((d) => (d ? { ...d, how } : d))
                        }
                        className={`flex min-h-12 items-center justify-center rounded-2xl border px-2 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 ${
                          active
                            ? "border-crimson-600 bg-crimson-600 text-white"
                            : "border-transparent bg-muted hover:border-crimson-600/50"
                        }`}
                      >
                        {tx(DISMISSAL_KEYS[how])}
                      </button>
                    );
                  })}
                </div>
                {dismissal.how === "run_out" && (
                  <div className="mt-4">
                    <p className="text-sm font-semibold">{tx("whoIsOut")}</p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {(["striker", "nonStriker"] as const).map((slot) => {
                        const pid =
                          slot === "striker" ? card.strikerId : card.nonStrikerId;
                        const active = dismissal.outSlot === slot;
                        return (
                          <button
                            key={slot}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              setDismissal((d) =>
                                d ? { ...d, outSlot: slot } : d
                              )
                            }
                            className={`flex min-h-12 items-center gap-2 rounded-2xl border px-3 text-left text-sm font-bold transition ${
                              active
                                ? "border-gold-500 bg-gold-400/15 ring-2 ring-gold-500/40"
                                : "border-transparent bg-muted"
                            }`}
                          >
                            <PlayerAvatar player={squadPlayer(pid)} size="sm" />
                            <span className="min-w-0 truncate">
                              {nameOf(pid)}
                              <span className="block text-xs font-medium text-muted-foreground">
                                {tx(slot)}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                {(dismissal.how === "caught" ||
                  dismissal.how === "run_out" ||
                  dismissal.how === "stumped") && (
                  <div className="mt-4">
                    <p className="text-sm font-semibold">{tx("fielder")}</p>
                    <div className="mt-2 grid max-h-56 grid-cols-2 gap-2 overflow-y-auto pr-0.5 sm:grid-cols-3">
                      {fieldingSquad.map((player) => {
                        const active = dismissal.fielderId === player.id;
                        return (
                          <button
                            key={player.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              setDismissal((d) =>
                                d ? { ...d, fielderId: player.id } : d
                              )
                            }
                            className={`flex min-h-12 items-center gap-2 rounded-2xl border px-2.5 text-left text-sm font-semibold transition ${
                              active
                                ? "border-gold-500 bg-gold-400/15 ring-2 ring-gold-500/40"
                                : "border-transparent bg-muted"
                            }`}
                          >
                            <PlayerAvatar player={player} size="sm" />
                            <span className="min-w-0 truncate">
                              {player.name ?? "—"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDismissal(null)}
                    className="rpl-btn rpl-btn-outline px-4"
                  >
                    {t("cancel")}
                  </button>
                  <button
                    type="button"
                    onClick={confirmDismissal}
                    className="rpl-btn rpl-btn-primary"
                  >
                    {t("confirm")}
                  </button>
                </div>
              </OpsModal>
            )}

            {/* Scoring controls */}
            {match.status === "live" && (
              <div className="rpl-card rpl-card-pad">
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {[0, 1, 2, 3, 4, 6].map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={!controlsReady}
                      onClick={() => applyRuns(n)}
                      className={`min-h-16 rounded-2xl text-3xl font-black tabular-nums transition hover:brightness-110 active:scale-95 disabled:opacity-40 ${
                        n === 4 || n === 6
                          ? "bg-gold-400 text-navy-950 hover:bg-gold-500"
                          : "bg-navy-900 text-white ring-1 ring-navy-700 hover:bg-navy-800 dark:bg-card-elevated"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={!controlsReady}
                    onClick={() =>
                      setDismissal({
                        how: "bowled",
                        fielderId: "",
                        outSlot: "striker",
                      })
                    }
                    className="min-h-14 rounded-2xl bg-crimson-600 px-2 text-base font-bold text-white shadow-[0_8px_20px_rgb(217_30_42/0.28)] transition hover:bg-crimson-500 active:scale-95 disabled:opacity-40"
                  >
                    {t("wicketBtn")}
                  </button>
                  <button
                    type="button"
                    disabled={!controlsReady}
                    onClick={applyWide}
                    className="min-h-14 rounded-2xl border border-border bg-card px-2 text-base font-bold transition hover:border-gold-500 active:scale-95 disabled:opacity-40 dark:hover:border-gold-400"
                  >
                    {t("wideBtn")} +1
                  </button>
                  <button
                    type="button"
                    disabled={!controlsReady}
                    onClick={applyNoBall}
                    className="min-h-14 rounded-2xl border border-border bg-card px-2 text-base font-bold transition hover:border-gold-500 active:scale-95 disabled:opacity-40 dark:hover:border-gold-400"
                  >
                    {t("noBallBtn")} +1
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={!canScore || history.length === 0}
                    onClick={handleUndo}
                    className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-border bg-card px-3 text-sm font-semibold transition hover:border-gold-500 active:scale-95 disabled:opacity-40 dark:hover:border-gold-400"
                  >
                    <RplIcon name="history" size={16} />
                    {t("undo")}
                  </button>
                  <button
                    type="button"
                    disabled={!canScore || displayScore.currentInnings !== 1}
                    onClick={() => setConfirmEndInnings(true)}
                    className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-border bg-card px-3 text-sm font-semibold transition hover:border-gold-500 active:scale-95 disabled:opacity-40 dark:hover:border-gold-400"
                  >
                    <RplIcon name="flag" size={16} />
                    {t("endInnings")}
                  </button>
                </div>
              </div>
            )}

            {/* Result status (auto-submitted at match end) */}
            {match.status === "live" && match.resultStatus === "pending" && (
              <div
                className="rounded-(--radius-card) border border-status-amber/60 bg-status-amber/10 p-5"
                role="status"
              >
                <p className="flex items-center gap-2.5 font-semibold">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-status-amber/20 text-[#b45309] dark:text-[#fbbf24]" aria-hidden>
                    <RplIcon name="timer" size={18} />
                  </span>
                  {t("resultPendingNote")}
                </p>
              </div>
            )}
            {match.status === "live" && match.resultStatus === "verified" && (
              <div
                className="rounded-(--radius-card) border border-status-green/60 bg-status-green/10 p-5"
                role="status"
              >
                <p className="flex items-center gap-2.5 font-semibold">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-status-green/15 text-[#15803d] dark:text-[#4ade80]" aria-hidden>
                    <RplIcon name="check" size={18} />
                  </span>
                  {t("resultVerifiedNote")}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Player picker popup */}
        {picker && match && (
          <OpsModal labelledBy="player-picker-title" wide>
            <OpsModalHead
              titleId="player-picker-title"
              title={pickerTitle(picker)}
              subtitle={
                picker === "setupBowler" ||
                picker === "bowler" ||
                picker === "nextBowler"
                  ? (battingKey === "teamA" ? match.teamB?.name : match.teamA?.name) ?? ""
                  : (battingKey === "teamA" ? match.teamA?.name : match.teamB?.name) ?? ""
              }
              onClose={() => setPicker(null)}
              closeLabel={t("cancel")}
            />
            <div className="mt-4 grid max-h-[62dvh] grid-cols-2 gap-2 overflow-y-auto pr-0.5 sm:grid-cols-3">
              {pickerOptions(picker).map((opt) => (
                <button
                  key={opt.player.id}
                  type="button"
                  disabled={opt.disabled}
                  onClick={() => selectFromPicker(opt.player.id)}
                  className={`flex min-h-24 flex-col items-center gap-1.5 rounded-2xl border px-2 py-3 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 ${
                    opt.selected
                      ? "border-gold-500 bg-gold-400/15 ring-2 ring-gold-500/40"
                      : "border-transparent bg-muted hover:border-gold-500/50"
                  } ${opt.disabled ? "cursor-not-allowed opacity-55 grayscale" : "active:scale-[0.98]"}`}
                >
                  <PlayerAvatar player={opt.player} size="lg" badge={opt.badge} />
                  <span className="w-full truncate text-sm font-bold leading-tight">
                    {opt.player.name ?? "—"}
                  </span>
                  {opt.reason ? (
                    <span className="rounded-full bg-crimson-600/15 px-2 py-0.5 text-[11px] font-bold leading-tight text-crimson-600 dark:text-crimson-500">
                      {opt.reason}
                    </span>
                  ) : null}
                  {opt.sub ? (
                    <span className="w-full truncate text-xs tabular-nums text-muted-foreground">
                      {opt.sub}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          </OpsModal>
        )}

        {/* End Innings confirm popup (guards against accidental taps) */}
        {confirmEndInnings && match && (
          <OpsModal labelledBy="end-innings-title">
            <OpsModalHead
              titleId="end-innings-title"
              title={tx("endInningsConfirmTitle")}
              onClose={() => setConfirmEndInnings(false)}
              closeLabel={t("cancel")}
            />
            <div className="mt-4 rounded-2xl bg-muted px-4 py-3 text-center">
              <p className="truncate text-sm font-semibold">
                {(battingKey === "teamA" ? match.teamA : match.teamB)?.name ??
                  "—"}
              </p>
              <p className="text-2xl font-black tabular-nums text-crimson-600 dark:text-gold-400">
                {displayScore[battingKey].runs}/{displayScore[battingKey].wickets}
                <span className="text-sm font-semibold text-muted-foreground">
                  {" "}
                  ({displayScore[battingKey].overs.toFixed(1)})
                </span>
              </p>
            </div>
            <p className="mt-4 text-sm font-medium text-muted-foreground">
              {tx("endInningsConfirmBody")}
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmEndInnings(false)}
                className="rpl-btn rpl-btn-outline min-h-12 px-4"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={handleEndInnings}
                className="rpl-btn rpl-btn-primary min-h-12 px-4"
              >
                <RplIcon name="flag" size={16} />
                {t("endInnings")}
              </button>
            </div>
          </OpsModal>
        )}

        {/* Winner popup (auto result) */}
        {winner && match && (
          <OpsModal labelledBy="winner-title">
            <div className="flex flex-col items-center text-center">
              <span className="flex h-20 w-20 items-center justify-center rounded-full bg-gold-400 text-navy-950 shadow-[0_12px_32px_rgb(250_204_21/0.35)]" aria-hidden>
                <RplIcon name="trophy" size={40} />
              </span>
              <h2 id="winner-title" className="mt-4 text-2xl font-black leading-tight">
                {winner.marginType === "tie"
                  ? tx("matchTiedTitle")
                  : tx(winner.marginType === "runs" ? "wonByRuns" : "wonByWickets")
                      .replace("{team}", winner.winnerName)
                      .replace("{n}", String(winner.margin))}
              </h2>
              <div className="mt-4 grid w-full grid-cols-2 gap-2">
                {(["teamA", "teamB"] as const).map((key) => {
                  const team = key === "teamA" ? match.teamA : match.teamB;
                  const ts = displayScore[key];
                  return (
                    <div
                      key={key}
                      className={`rounded-2xl px-3 py-3 ${
                        winner.winnerId && team?.id === winner.winnerId
                          ? "bg-gold-400/15 ring-2 ring-gold-500/50"
                          : "bg-muted"
                      }`}
                    >
                      <p className="truncate text-sm font-semibold">{team?.name ?? "—"}</p>
                      <p className="text-xl font-black tabular-nums text-crimson-600 dark:text-gold-400">
                        {ts.runs}/{ts.wickets}
                        <span className="text-xs font-semibold text-muted-foreground">
                          {" "}({ts.overs.toFixed(1)})
                        </span>
                      </p>
                    </div>
                  );
                })}
              </div>
              <p className="mt-4 text-sm font-medium text-muted-foreground" role="status">
                {resultState === "sending"
                  ? tx("resultSending")
                  : resultState === "sent"
                    ? tx("resultAutoSent")
                    : resultState === "error"
                      ? tx("resultSendFailed")
                      : ""}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {resultState === "error" && (
                  <>
                    <button
                      type="button"
                      disabled={history.length === 0}
                      onClick={handleUndo}
                      className="rpl-btn rpl-btn-outline px-4"
                    >
                      <RplIcon name="history" size={16} />
                      {t("undo")}
                    </button>
                    <button
                      type="button"
                      onClick={() => score && submitOutcome(score, winner)}
                      className="rpl-btn rpl-btn-primary"
                    >
                      {tx("retry")}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setWinner(null)}
                  className="rpl-btn rpl-btn-gold px-6"
                >
                  {t("close")}
                </button>
              </div>
            </div>
          </OpsModal>
        )}
      </QueryState>
    </>
  );
}

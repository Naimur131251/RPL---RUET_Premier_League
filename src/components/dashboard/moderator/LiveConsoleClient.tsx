"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { CoreApiError } from "@/lib/core-api";
import { getTeam } from "@/lib/core-api";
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
import { OpsHeader } from "../admin/ops-ui";
import { FeedbackBanner, inputClass, type Feedback } from "../admin/dialogs";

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
  const [newBatsmanId, setNewBatsmanId] = useState("");
  const [nextBowlerId, setNextBowlerId] = useState("");

  // Result form state.
  const [showResultForm, setShowResultForm] = useState(false);
  const [winnerId, setWinnerId] = useState("");
  const [summary, setSummary] = useState("");
  const [motm, setMotm] = useState("");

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

  /** Push a new full snapshot (records history for Undo). */
  const pushState = (next: Snapshot, recordHistory = true) => {
    if (score && recordHistory) {
      setHistory((h) => [...h.slice(-49), { score, card }]);
    }
    setScore(next.score);
    setCard(next.card);
    updateScore(matchId, payloadOf(next))
      .then((saved) => setScore(saved.liveScore))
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
    afterLegalBall(nextScore, nextCard);
    setDismissal(null);
    setNewBatsmanId("");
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

  const confirmNewBatsman = () => {
    if (!score || !card.awaitingBatsman || !newBatsmanId) return;
    const nextCard = clone(card);
    const inn = nextCard.current as ScorecardInnings;
    ensureBat(inn, newBatsmanId);
    if (nextCard.awaitingBatsman === "striker") {
      nextCard.strikerId = newBatsmanId;
    } else {
      nextCard.nonStrikerId = newBatsmanId;
    }
    nextCard.awaitingBatsman = null;
    setNewBatsmanId("");
    pushState({ score, card: nextCard });
  };

  const confirmNextBowler = () => {
    if (!score || !nextBowlerId) return;
    const nextCard = clone(card);
    const inn = nextCard.current as ScorecardInnings;
    ensureBowl(inn, nextBowlerId);
    nextCard.bowlerId = nextBowlerId;
    nextCard.bowlerOverRuns = 0;
    nextCard.awaitingBowler = false;
    setNextBowlerId("");
    pushState({ score, card: nextCard });
  };

  const handleEndInnings = () => {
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

  const resultMutation = useMutation({
    mutationFn: () => {
      const source = score ?? match?.liveScore;
      if (!source) throw new Error("No live score yet.");
      return submitResult({
        matchId,
        teamAScore: source.teamA,
        teamBScore: source.teamB,
        winnerTeamId: winnerId || null,
        resultSummary: summary.trim(),
        manOfTheMatch: motm.trim() || undefined,
      });
    },
    onSuccess: () => {
      setShowResultForm(false);
      setFeedback({ kind: "ok", text: t("resultSubmittedPending") });
      invalidateAll();
    },
    onError: (err) =>
      setFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

  const openResultForm = () => {
    const source = score ?? match?.liveScore;
    if (source && match) {
      setWinnerId(
        source.teamA.runs > source.teamB.runs
          ? (match.teamA?.id ?? "")
          : source.teamB.runs > source.teamA.runs
            ? (match.teamB?.id ?? "")
            : ""
      );
    }
    setShowResultForm(true);
  };

  const canScore = isMine && match?.status === "live" && Boolean(score);
  const controlsReady =
    canScore &&
    Boolean(card.current) &&
    !card.awaitingBatsman &&
    !card.awaitingBowler &&
    !dismissal;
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

  // Players who can still come in to bat.
  const yetToBat = battingSquad.filter((player) => {
    if (!card.current) return true;
    if (
      player.id === card.strikerId ||
      player.id === card.nonStrikerId
    ) {
      return false;
    }
    return !card.current.batting.some((b) => b.playerId === player.id);
  });

  const pickerSelectClass = inputClass;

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
              className={`rounded-[var(--radius-card)] border p-5 shadow-[var(--shadow-card)] ${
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
                <div className="mt-3 space-y-1 border-t border-border pt-3 text-sm">
                  <p className="flex flex-wrap items-center gap-x-1.5">
                    <span className="text-crimson-600 dark:text-gold-400" aria-hidden><RplIcon name="target" size={16} /></span>
                    <span className="text-muted-foreground">{tx("striker")}: </span>
                    <span className="font-semibold">
                      {nameOf(card.strikerId)} *
                    </span>
                  </p>
                  <p className="flex flex-wrap items-center gap-x-1.5">
                    <span className="text-muted-foreground" aria-hidden><RplIcon name="user" size={16} /></span>
                    <span className="text-muted-foreground">
                      {tx("nonStriker")}:{" "}
                    </span>
                    <span className="font-semibold">
                      {nameOf(card.nonStrikerId)}
                    </span>
                  </p>
                  <p className="flex flex-wrap items-center gap-x-1.5">
                    <span className="text-muted-foreground" aria-hidden><RplIcon name="zap" size={16} /></span>
                    <span className="text-muted-foreground">{tx("bowler")}: </span>
                    <span className="font-semibold">{nameOf(card.bowlerId)}</span>
                  </p>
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
                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <label className="flex flex-col gap-1.5 text-sm font-semibold">
                    {tx("striker")}
                    <select
                      value={setup.striker}
                      onChange={(e) =>
                        setSetup((s) => ({ ...s, striker: e.target.value }))
                      }
                      className={pickerSelectClass}
                    >
                      <option value="">{tx("selectPlayer")}</option>
                      {battingSquad.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm font-semibold">
                    {tx("nonStriker")}
                    <select
                      value={setup.nonStriker}
                      onChange={(e) =>
                        setSetup((s) => ({ ...s, nonStriker: e.target.value }))
                      }
                      className={pickerSelectClass}
                    >
                      <option value="">{tx("selectPlayer")}</option>
                      {battingSquad
                        .filter((p) => p.id !== setup.striker)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1.5 text-sm font-semibold">
                    {tx("bowler")}
                    <select
                      value={setup.bowler}
                      onChange={(e) =>
                        setSetup((s) => ({ ...s, bowler: e.target.value }))
                      }
                      className={pickerSelectClass}
                    >
                      <option value="">{tx("selectPlayer")}</option>
                      {fieldingSquad.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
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

            {/* New batsman picker */}
            {canScore && card.awaitingBatsman && (
              <div className="rpl-card rpl-card-pad border-gold-400/60">
                <h2 className="text-lg font-bold">{tx("selectNewBatsman")}</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  <select
                    value={newBatsmanId}
                    onChange={(e) => setNewBatsmanId(e.target.value)}
                    className={`${pickerSelectClass} min-w-0 flex-1 basis-52`}
                    aria-label={tx("selectNewBatsman")}
                  >
                    <option value="">{tx("selectPlayer")}</option>
                    {yetToBat.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!newBatsmanId}
                    onClick={confirmNewBatsman}
                    className="rpl-btn rpl-btn-primary"
                  >
                    {t("confirm")}
                  </button>
                </div>
              </div>
            )}

            {/* Next-over bowler picker */}
            {canScore && !card.awaitingBatsman && card.awaitingBowler && (
              <div className="rpl-card rpl-card-pad border-gold-400/60">
                <h2 className="text-lg font-bold">{tx("selectNextBowler")}</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  <select
                    value={nextBowlerId}
                    onChange={(e) => setNextBowlerId(e.target.value)}
                    className={`${pickerSelectClass} min-w-0 flex-1 basis-52`}
                    aria-label={tx("selectNextBowler")}
                  >
                    <option value="">{tx("selectPlayer")}</option>
                    {fieldingSquad.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!nextBowlerId}
                    onClick={confirmNextBowler}
                    className="rpl-btn rpl-btn-primary"
                  >
                    {t("confirm")}
                  </button>
                </div>
                {nextBowlerId && nextBowlerId === card.prevBowlerId && (
                  <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-[#b45309] dark:text-[#fbbf24]" role="status"><RplIcon name="alert" size={16} />
                    {tx("sameBowlerWarning")}
                  </p>
                )}
              </div>
            )}

            {/* Dismissal picker */}
            {canScore && dismissal && (
              <div className="rpl-card rpl-card-pad border-crimson-600/60">
                <h2 className="text-lg font-bold">{tx("wicketDetails")}</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <label className="flex flex-col gap-1.5 text-sm font-semibold">
                    {tx("dismissalHow")}
                    <select
                      value={dismissal.how}
                      onChange={(e) =>
                        setDismissal((d) =>
                          d
                            ? { ...d, how: e.target.value as DismissalHow }
                            : d
                        )
                      }
                      className={pickerSelectClass}
                    >
                      {(Object.keys(DISMISSAL_KEYS) as DismissalHow[]).map(
                        (how) => (
                          <option key={how} value={how}>
                            {tx(DISMISSAL_KEYS[how])}
                          </option>
                        )
                      )}
                    </select>
                  </label>
                  {(dismissal.how === "caught" ||
                    dismissal.how === "run_out" ||
                    dismissal.how === "stumped") && (
                    <label className="flex flex-col gap-1.5 text-sm font-semibold">
                      {tx("fielder")}
                      <select
                        value={dismissal.fielderId}
                        onChange={(e) =>
                          setDismissal((d) =>
                            d ? { ...d, fielderId: e.target.value } : d
                          )
                        }
                        className={pickerSelectClass}
                      >
                        <option value="">{tx("selectPlayer")}</option>
                        {fieldingSquad.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {dismissal.how === "run_out" && (
                    <label className="flex flex-col gap-1.5 text-sm font-semibold">
                      {tx("whoIsOut")}
                      <select
                        value={dismissal.outSlot}
                        onChange={(e) =>
                          setDismissal((d) =>
                            d
                              ? {
                                  ...d,
                                  outSlot: e.target.value as
                                    | "striker"
                                    | "nonStriker",
                                }
                              : d
                          )
                        }
                        className={pickerSelectClass}
                      >
                        <option value="striker">
                          {nameOf(card.strikerId)} ({tx("striker")})
                        </option>
                        <option value="nonStriker">
                          {nameOf(card.nonStrikerId)} ({tx("nonStriker")})
                        </option>
                      </select>
                    </label>
                  )}
                </div>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={confirmDismissal}
                    className="rpl-btn rpl-btn-primary"
                  >
                    {t("confirm")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDismissal(null)}
                    className="rpl-btn rpl-btn-outline"
                  >
                    {t("cancel")}
                  </button>
                </div>
              </div>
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
                    onClick={handleEndInnings}
                    className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-border bg-card px-3 text-sm font-semibold transition hover:border-gold-500 active:scale-95 disabled:opacity-40 dark:hover:border-gold-400"
                  >
                    <RplIcon name="flag" size={16} />
                    {t("endInnings")}
                  </button>
                </div>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={score?.note ?? ""}
                    disabled={!canScore}
                    onChange={(e) =>
                      score && setScore({ ...score, note: e.target.value })
                    }
                    placeholder={t("note")}
                    aria-label={t("note")}
                    className={inputClass}
                  />
                  <button
                    type="button"
                    disabled={!canScore || !score}
                    onClick={() => score && pushState({ score, card }, false)}
                    className="rpl-btn rpl-btn-outline shrink-0 px-4"
                  >
                    {t("saveNote")}
                  </button>
                </div>
              </div>
            )}

            {/* Result submission */}
            {match.status === "live" &&
              (match.resultStatus === "pending" ? (
                <div
                  className="rounded-[var(--radius-card)] border border-status-amber/60 bg-status-amber/10 p-5"
                  role="status"
                >
                  <p className="flex items-center gap-2.5 font-semibold">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-status-amber/20 text-[#b45309] dark:text-[#fbbf24]" aria-hidden>
                      <RplIcon name="timer" size={18} />
                    </span>
                    {t("resultPendingNote")}
                  </p>
                </div>
              ) : match.resultStatus === "verified" ? (
                <div
                  className="rounded-[var(--radius-card)] border border-status-green/60 bg-status-green/10 p-5"
                  role="status"
                >
                  <p className="flex items-center gap-2.5 font-semibold">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-status-green/15 text-[#15803d] dark:text-[#4ade80]" aria-hidden>
                      <RplIcon name="check" size={18} />
                    </span>
                    {t("resultVerifiedNote")}
                  </p>
                </div>
              ) : (
                (isMine || isAdmin) && (
                  <div className="rpl-card rpl-card-pad">
                    {!showResultForm ? (
                      <button
                        type="button"
                        onClick={openResultForm}
                        className="rpl-btn rpl-btn-gold"
                      >
                        <RplIcon name="trophy" size={18} />
                        {t("submitResult")}
                      </button>
                    ) : (
                      <form
                        className="space-y-4"
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (summary.trim()) resultMutation.mutate();
                        }}
                      >
                        <h2 className="text-lg font-bold">
                          {t("submitResult")}
                        </h2>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div className="rounded-2xl bg-muted px-4 py-3.5">
                            <p className="text-sm font-semibold">
                              {match.teamA?.name ?? "—"}
                            </p>
                            <p className="text-xl font-black tabular-nums text-crimson-600 dark:text-gold-400">
                              {displayScore.teamA.runs}/
                              {displayScore.teamA.wickets} (
                              {displayScore.teamA.overs.toFixed(1)})
                            </p>
                          </div>
                          <div className="rounded-2xl bg-muted px-4 py-3.5">
                            <p className="text-sm font-semibold">
                              {match.teamB?.name ?? "—"}
                            </p>
                            <p className="text-xl font-black tabular-nums text-crimson-600 dark:text-gold-400">
                              {displayScore.teamB.runs}/
                              {displayScore.teamB.wickets} (
                              {displayScore.teamB.overs.toFixed(1)})
                            </p>
                          </div>
                        </div>
                        <label className="flex flex-col gap-1.5 text-sm font-semibold">
                          {t("winnerTeam")}
                          <select
                            value={winnerId}
                            onChange={(e) => setWinnerId(e.target.value)}
                            className={inputClass}
                          >
                            <option value="">{t("tieNoResult")}</option>
                            {match.teamA && (
                              <option value={match.teamA.id}>
                                {match.teamA.name}
                              </option>
                            )}
                            {match.teamB && (
                              <option value={match.teamB.id}>
                                {match.teamB.name}
                              </option>
                            )}
                          </select>
                        </label>
                        <label className="flex flex-col gap-1.5 text-sm font-semibold">
                          {t("resultSummary")}
                          <textarea
                            required
                            value={summary}
                            onChange={(e) => setSummary(e.target.value)}
                            rows={3}
                            className="rpl-textarea"
                          />
                        </label>
                        <label className="flex flex-col gap-1.5 text-sm font-semibold">
                          {t("manOfTheMatch")}
                          <input
                            type="text"
                            value={motm}
                            onChange={(e) => setMotm(e.target.value)}
                            className={inputClass}
                          />
                        </label>
                        <button
                          type="submit"
                          disabled={resultMutation.isPending || !summary.trim()}
                          className="rpl-btn rpl-btn-primary"
                        >
                          {t("submitResult")}
                        </button>
                      </form>
                    )}
                  </div>
                )
              ))}
          </div>
        )}
      </QueryState>
    </>
  );
}

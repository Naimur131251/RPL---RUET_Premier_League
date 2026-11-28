import type { Dismissal, ScorecardInnings } from "./public-api";

/**
 * Scorecard display helpers shared by the public match page and the
 * moderator live console: cricket overs notation and dismissal text
 * ("c Rahim b Shakib", "run out (Karim)", "not out", …).
 */

/** Legal balls -> overs text, e.g. 14 balls -> "2.2". */
export function oversTextFromBalls(balls: number): string {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

export function strikeRate(runs: number, balls: number): string {
  if (balls === 0) return "—";
  return ((runs / balls) * 100).toFixed(2);
}

export function economy(runs: number, balls: number): string {
  if (balls === 0) return "—";
  return (runs / (balls / 6)).toFixed(2);
}

/** Resolve a player id to a display name from an innings' entries. */
export function nameInInnings(
  innings: ScorecardInnings,
  playerId: string | null | undefined
): string | null {
  if (!playerId) return null;
  const bat = innings.batting.find((b) => b.playerId === playerId);
  if (bat) return bat.name;
  const bowl = innings.bowling.find((b) => b.playerId === playerId);
  if (bowl) return bowl.name;
  return null;
}

/**
 * Build the standard scorecard dismissal text. Names are resolved
 * from the innings' entries when possible; when the server stored a
 * ready-made `dismissal.text`, it wins over a reconstruction that
 * would contain unresolved ids.
 */
export function dismissalText(
  dismissal: Dismissal | null,
  innings: ScorecardInnings,
  notOutLabel: string
): string {
  if (!dismissal) return notOutLabel;
  const bowler = nameInInnings(innings, dismissal.bowlerId);
  const fielder = nameInInnings(innings, dismissal.fielderId);
  const unresolved =
    (dismissal.bowlerId && !bowler) || (dismissal.fielderId && !fielder);
  if (unresolved && dismissal.text) return dismissal.text;
  switch (dismissal.how) {
    case "bowled":
      return bowler ? `b ${bowler}` : dismissal.text || "bowled";
    case "caught":
      return fielder && bowler
        ? `c ${fielder} b ${bowler}`
        : dismissal.text || "caught";
    case "lbw":
      return bowler ? `lbw b ${bowler}` : dismissal.text || "lbw";
    case "run_out":
      return fielder ? `run out (${fielder})` : dismissal.text || "run out";
    case "stumped":
      return fielder && bowler
        ? `st ${fielder} b ${bowler}`
        : dismissal.text || "stumped";
    case "hit_wicket":
      return bowler
        ? `hit wicket b ${bowler}`
        : dismissal.text || "hit wicket";
    case "retired":
      return "retired hurt";
    default:
      return dismissal.text || dismissal.how;
  }
}

export function inningsExtrasTotal(innings: ScorecardInnings): number {
  const e = innings.extras;
  return e.wides + e.noBalls + e.byes + e.legByes;
}

export function inningsTotalRuns(innings: ScorecardInnings): number {
  return (
    innings.batting.reduce((sum, b) => sum + b.runs, 0) +
    inningsExtrasTotal(innings)
  );
}

export function inningsWickets(innings: ScorecardInnings): number {
  return innings.batting.filter(
    (b) => b.dismissal && b.dismissal.how !== "retired"
  ).length;
}

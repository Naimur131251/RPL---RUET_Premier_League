"use client";

import Link from "next/link";
import type { ScorecardInnings } from "@/lib/public-api";
import {
  dismissalText,
  economy,
  inningsExtrasTotal,
  inningsTotalRuns,
  inningsWickets,
  oversTextFromBalls,
  strikeRate,
} from "@/lib/scorecard";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import { EmptyState } from "./EmptyState";

/**
 * Full scorecard rendering (batting + bowling per innings) for the
 * public match page. Used with the live match scorecard and with the
 * verified result's scorecard once the match is completed.
 */
export default function ScorecardView({
  scorecard,
  teamNameOf,
}: {
  scorecard: ScorecardInnings[] | null | undefined;
  teamNameOf: (teamId: string) => string;
}) {
  const { t } = useLanguage();
  // Keys added with the scorecard feature; pending merge into messages/*.json.
  const tx = (key: string) => t(key as MessageKey);

  if (!scorecard || scorecard.length === 0) {
    return <EmptyState message={tx("noScorecard")} />;
  }

  return (
    <div className="space-y-8">
      {scorecard.map((innings) => {
        const extras = inningsExtrasTotal(innings);
        const total = inningsTotalRuns(innings);
        const wkts = inningsWickets(innings);
        const totalBalls = innings.bowling.reduce((s, b) => s + b.balls, 0);
        return (
          <div key={innings.inningsNo}>
            <h3 className="rpl-card flex flex-wrap items-center justify-between gap-2 px-5 py-4 text-base font-bold">
              <span>
                {teamNameOf(innings.battingTeamId)} · {t("innings")}{" "}
                {innings.inningsNo}
              </span>
              <span className="text-lg font-black tabular-nums text-crimson-600 dark:text-gold-400">
                {total}/{wkts} ({oversTextFromBalls(totalBalls)} {t("overs")})
              </span>
            </h3>

            {/* Batting */}
            <div className="rpl-table-wrap rpl-table-sticky-first mt-3">
              <table className="rpl-table min-w-[520px]">
                <thead>
                  <tr>
                    <th scope="col">{tx("batsman")}</th>
                    <th scope="col" className="rpl-num">{t("runs")}</th>
                    <th scope="col" className="rpl-num">{tx("balls")}</th>
                    <th scope="col" className="rpl-num">{tx("fours")}</th>
                    <th scope="col" className="rpl-num">{tx("sixes")}</th>
                    <th scope="col" className="rpl-num">{tx("strikeRate")}</th>
                  </tr>
                </thead>
                <tbody>
                  {innings.batting.map((entry) => (
                    <tr
                      key={entry.playerId}
                      className="align-top"
                    >
                      <td>
                        <Link
                          href={`/players/${entry.playerId}`}
                          className="inline-flex min-h-11 items-center font-semibold hover:text-crimson-600 dark:hover:text-gold-400"
                        >
                          {entry.name}
                          {!entry.dismissal && (
                            <span className="text-crimson-500"> *</span>
                          )}
                        </Link>
                        <span className="block text-xs text-muted-foreground">
                          {dismissalText(entry.dismissal, innings, tx("notOut"))}
                        </span>
                      </td>
                      <td className="rpl-num font-black">
                        {entry.runs}
                      </td>
                      <td className="rpl-num">{entry.balls}</td>
                      <td className="rpl-num">{entry.fours}</td>
                      <td className="rpl-num">{entry.sixes}</td>
                      <td className="rpl-num">
                        {strikeRate(entry.runs, entry.balls)}
                      </td>
                    </tr>
                  ))}
                  <tr className="text-muted-foreground">
                    <td colSpan={5}>
                      {tx("extras")} (wd {innings.extras.wides}, nb{" "}
                      {innings.extras.noBalls}, b {innings.extras.byes}, lb{" "}
                      {innings.extras.legByes})
                    </td>
                    <td className="rpl-num font-bold">
                      {extras}
                    </td>
                  </tr>
                  <tr className="rpl-row-highlight font-bold">
                    <td colSpan={5}>
                      {t("total")}
                    </td>
                    <td className="rpl-num">
                      {total}/{wkts}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Bowling */}
            <div className="rpl-table-wrap rpl-table-sticky-first mt-3">
              <table className="rpl-table min-w-[420px]">
                <thead>
                  <tr>
                    <th scope="col">{tx("bowler")}</th>
                    <th scope="col" className="rpl-num">{t("overs")}</th>
                    <th scope="col" className="rpl-num">{tx("maidens")}</th>
                    <th scope="col" className="rpl-num">{t("runs")}</th>
                    <th scope="col" className="rpl-num">{t("wickets")}</th>
                    <th scope="col" className="rpl-num">{tx("economy")}</th>
                  </tr>
                </thead>
                <tbody>
                  {innings.bowling.map((entry) => (
                    <tr
                      key={entry.playerId}
                      
                    >
                      <td>
                        <Link
                          href={`/players/${entry.playerId}`}
                          className="inline-flex min-h-11 items-center font-semibold hover:text-crimson-600 dark:hover:text-gold-400"
                        >
                          {entry.name}
                        </Link>
                      </td>
                      <td className="rpl-num">
                        {oversTextFromBalls(entry.balls)}
                      </td>
                      <td className="rpl-num">{entry.maidens}</td>
                      <td className="rpl-num">{entry.runs}</td>
                      <td className="rpl-num font-black">
                        {entry.wickets}
                      </td>
                      <td className="rpl-num">
                        {economy(entry.runs, entry.balls)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
    </div>
  );
}

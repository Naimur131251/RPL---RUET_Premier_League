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
            <h3 className="flex flex-wrap items-baseline justify-between gap-2 text-base font-bold">
              <span>
                {teamNameOf(innings.battingTeamId)} · {t("innings")}{" "}
                {innings.inningsNo}
              </span>
              <span className="text-gold-500">
                {total}/{wkts} ({oversTextFromBalls(totalBalls)} {t("overs")})
              </span>
            </h3>

            {/* Batting */}
            <div className="mt-3 overflow-x-auto rounded-2xl border border-border">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="bg-navy-950 text-white">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">{tx("batsman")}</th>
                    <th className="px-3 py-2.5 text-center font-semibold">{t("runs")}</th>
                    <th className="px-3 py-2.5 text-center font-semibold">{tx("balls")}</th>
                    <th className="px-3 py-2.5 text-center font-semibold">{tx("fours")}</th>
                    <th className="px-3 py-2.5 text-center font-semibold">{tx("sixes")}</th>
                    <th className="px-3 py-2.5 text-center font-semibold">{tx("strikeRate")}</th>
                  </tr>
                </thead>
                <tbody>
                  {innings.batting.map((entry) => (
                    <tr
                      key={entry.playerId}
                      className="border-t border-border bg-card align-top"
                    >
                      <td className="px-4 py-2.5">
                        <Link
                          href={`/players/${entry.playerId}`}
                          className="font-medium hover:text-gold-500"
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
                      <td className="px-3 py-2.5 text-center font-bold">
                        {entry.runs}
                      </td>
                      <td className="px-3 py-2.5 text-center">{entry.balls}</td>
                      <td className="px-3 py-2.5 text-center">{entry.fours}</td>
                      <td className="px-3 py-2.5 text-center">{entry.sixes}</td>
                      <td className="px-3 py-2.5 text-center">
                        {strikeRate(entry.runs, entry.balls)}
                      </td>
                    </tr>
                  ))}
                  <tr className="border-t border-border bg-card text-muted-foreground">
                    <td className="px-4 py-2.5" colSpan={5}>
                      {tx("extras")} (wd {innings.extras.wides}, nb{" "}
                      {innings.extras.noBalls}, b {innings.extras.byes}, lb{" "}
                      {innings.extras.legByes})
                    </td>
                    <td className="px-3 py-2.5 text-center font-semibold">
                      {extras}
                    </td>
                  </tr>
                  <tr className="border-t border-border bg-card-elevated font-bold">
                    <td className="px-4 py-2.5" colSpan={5}>
                      {t("total")}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {total}/{wkts}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Bowling */}
            <div className="mt-3 overflow-x-auto rounded-2xl border border-border">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead className="bg-navy-950 text-white">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">{tx("bowler")}</th>
                    <th className="px-3 py-2.5 text-center font-semibold">{t("overs")}</th>
                    <th className="px-3 py-2.5 text-center font-semibold">{tx("maidens")}</th>
                    <th className="px-3 py-2.5 text-center font-semibold">{t("runs")}</th>
                    <th className="px-3 py-2.5 text-center font-semibold">{t("wickets")}</th>
                    <th className="px-3 py-2.5 text-center font-semibold">{tx("economy")}</th>
                  </tr>
                </thead>
                <tbody>
                  {innings.bowling.map((entry) => (
                    <tr
                      key={entry.playerId}
                      className="border-t border-border bg-card"
                    >
                      <td className="px-4 py-2.5">
                        <Link
                          href={`/players/${entry.playerId}`}
                          className="font-medium hover:text-gold-500"
                        >
                          {entry.name}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {oversTextFromBalls(entry.balls)}
                      </td>
                      <td className="px-3 py-2.5 text-center">{entry.maidens}</td>
                      <td className="px-3 py-2.5 text-center">{entry.runs}</td>
                      <td className="px-3 py-2.5 text-center font-bold">
                        {entry.wickets}
                      </td>
                      <td className="px-3 py-2.5 text-center">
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

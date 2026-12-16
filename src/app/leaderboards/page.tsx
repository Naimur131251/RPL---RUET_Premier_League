"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import PublicShell from "@/components/public/PublicShell";
import { EmptyState } from "@/components/public/EmptyState";
import { TableSkeleton } from "@/components/public/LoadingSkeleton";
import {
  PublicResultNotice,
  SectionShell,
} from "@/components/public/PublicResultNotice";
import {
  fetchLeaderboards,
  type LeaderboardEntry,
} from "@/lib/public-api";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";

/**
 * Leaderboards (public): most runs / wickets / sixes / MOTM awards,
 * computed server-side from verified scorecards. Rows link to the
 * public player profile; captains carry a "(C)" badge.
 */

function LeaderboardTable<T extends LeaderboardEntry>({
  rows,
  statLabel,
  statOf,
  rankLabel,
  playerLabel,
  teamLabel,
  deletedTeamLabel,
}: {
  rows: T[];
  statLabel: string;
  statOf: (row: T) => string;
  rankLabel: string;
  playerLabel: string;
  teamLabel: string;
  deletedTeamLabel: string;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border">
      <table className="w-full text-left text-sm">
        <thead className="bg-navy-950 text-white">
          <tr>
            <th className="px-4 py-3 font-semibold">{rankLabel}</th>
            <th className="px-4 py-3 font-semibold">{playerLabel}</th>
            <th className="px-4 py-3 font-semibold">{teamLabel}</th>
            <th className="px-4 py-3 text-right font-semibold">{statLabel}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.playerId} className="border-t border-border bg-card">
              <td className="px-4 py-3 font-bold text-gold-500">{i + 1}</td>
              <td className="px-4 py-3">
                <Link
                  href={`/players/${row.playerId}`}
                  className="flex items-center gap-2.5 font-medium hover:text-gold-500"
                >
                  {row.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={row.image}
                      alt={row.name ?? ""}
                      className="h-8 w-8 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-900 text-[10px] font-bold text-gold-400">
                      {(row.name ?? "?").slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  {row.name}
                  {row.isCaptain && (
                    <span className="rounded-full bg-gold-400 px-1.5 py-0.5 text-[10px] font-bold text-navy-950">
                      (C)
                    </span>
                  )}
                </Link>
              </td>
              <td className="px-4 py-3 text-muted-foreground">
                {row.teamName ?? (row.teamId ? deletedTeamLabel : "—")}
              </td>
              <td className="px-4 py-3 text-right font-semibold">
                {statOf(row)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LeaderboardsContent() {
  const { t } = useLanguage();
  const tx = (key: string) => t(key as MessageKey);

  const { data: result, isPending } = useQuery({
    queryKey: ["public", "leaderboards"],
    queryFn: fetchLeaderboards,
  });
  const boards = result?.kind === "ok" ? result.data : null;

  const tableLabels = {
    rankLabel: t("rank"),
    playerLabel: t("players"),
    teamLabel: t("team"),
    deletedTeamLabel: t("deletedTeam"),
  };

  const sections = boards
    ? [
        {
          title: tx("mostRuns"),
          body: (
            <LeaderboardTable
              rows={boards.mostRuns}
              statLabel={t("runs")}
              statOf={(row) =>
                `${row.runs} · SR ${row.strikeRate == null ? "—" : Number(row.strikeRate).toFixed(1)}`
              }
              {...tableLabels}
            />
          ),
          empty: boards.mostRuns.length === 0,
        },
        {
          title: tx("mostWickets"),
          body: (
            <LeaderboardTable
              rows={boards.mostWickets}
              statLabel={t("wickets")}
              statOf={(row) =>
                `${row.wickets} · Econ ${row.economy == null ? "—" : Number(row.economy).toFixed(2)}`
              }
              {...tableLabels}
            />
          ),
          empty: boards.mostWickets.length === 0,
        },
        {
          title: tx("mostSixes"),
          body: (
            <LeaderboardTable
              rows={boards.mostSixes}
              statLabel={tx("sixes")}
              statOf={(row) => `${row.sixes} · ${row.runs} ${t("runs")}`}
              {...tableLabels}
            />
          ),
          empty: boards.mostSixes.length === 0,
        },
        {
          title: tx("mostMotm"),
          body: (
            <LeaderboardTable
              rows={boards.mostMotm}
              statLabel={tx("motmAwards")}
              statOf={(row) => `${row.motmAwards}`}
              {...tableLabels}
            />
          ),
          empty: boards.mostMotm.length === 0,
        },
      ]
    : [];

  return (
    <>
      <h1 className="text-3xl font-extrabold">{tx("leaderboards")}</h1>

      <div className="mt-6">
        <PublicResultNotice result={result} />
      </div>

      {isPending ? (
        <div className="mt-6">
          <TableSkeleton rows={6} />
        </div>
      ) : (
        sections.map((section) => (
          <SectionShell key={section.title} title={section.title}>
            {section.empty ? (
              <EmptyState message={tx("emptyLeaderboards")} />
            ) : (
              section.body
            )}
          </SectionShell>
        ))
      )}
    </>
  );
}

export default function LeaderboardsPage() {
  return (
    <PublicShell>
      <LeaderboardsContent />
    </PublicShell>
  );
}

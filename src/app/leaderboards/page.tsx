"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import PublicShell from "@/components/public/PublicShell";
import { PageHeader, CaptainBadge } from "@/components/public/PublicUi";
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
    <div className="rpl-table-wrap rpl-table-sticky-first">
      <table className="rpl-table min-w-[560px]">
        <thead>
          <tr>
            <th scope="col">{rankLabel}</th>
            <th scope="col">{playerLabel}</th>
            <th scope="col">{teamLabel}</th>
            <th scope="col" className="rpl-num">{statLabel}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.playerId} className={i === 0 ? "rpl-row-highlight" : ""}>
              <td>
              <span
                className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-xs font-black tabular-nums ${
                  i < 3
                    ? "bg-gold-400 text-navy-950"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {i + 1}
              </span>
            </td>
              <td>
                <Link
                  href={`/players/${row.playerId}`}
                  className="flex min-h-11 items-center gap-2.5 font-semibold hover:text-crimson-600 dark:hover:text-gold-400"
                >
                  {row.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={row.image}
                      alt={row.name ?? ""}
                      className="h-9 w-9 shrink-0 rounded-full border border-border object-cover"
                    />
                  ) : (
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy-900 text-[10px] font-extrabold text-gold-400 ring-1 ring-navy-700">
                      {(row.name ?? "?").slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <span className="min-w-0 truncate">{row.name}</span>
                  {row.isCaptain && <CaptainBadge />}
                </Link>
              </td>
              <td className="max-w-44 truncate text-muted-foreground">
                {row.teamName ?? (row.teamId ? deletedTeamLabel : "—")}
              </td>
              <td className="rpl-num font-black whitespace-nowrap text-crimson-600 dark:text-gold-400">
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
      <PageHeader icon="medal" title={tx("leaderboards")} />

      <div className="mt-6 empty:hidden">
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

"use client";

import Link from "next/link";
import type { StandingRow } from "@/lib/public-api";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";

/** +0.850 / −0.320 / 0.000 — ASCII hyphen is normalized to a minus sign. */
export function formatNrr(nrr: number | null | undefined): string {
  if (nrr == null || Number.isNaN(nrr)) return "—";
  const fixed = nrr.toFixed(3);
  if (nrr > 0) return `+${fixed}`;
  if (nrr < 0) return `−${fixed.slice(1)}`;
  return fixed;
}

function RankChip({ rank }: { rank: number }) {
  return (
    <span
      className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-xs font-black tabular-nums ${
        rank <= 3
          ? "bg-gold-400 text-navy-950"
          : "bg-muted text-muted-foreground"
      }`}
    >
      {rank}
    </span>
  );
}

export default function StandingsTable({
  rows,
  highlightTeamId,
  compact = false,
}: {
  rows: StandingRow[];
  highlightTeamId?: string;
  /** Home preview (half-width card): fewer columns, tighter cells. */
  compact?: boolean;
}) {
  const { t } = useLanguage();
  // Keys added with the NRR feature; pending merge into messages/*.json.
  const tx = (key: string) => t(key as MessageKey);

  const rowClass = (teamId: string) =>
    teamId === highlightTeamId ? "rpl-row-highlight font-semibold" : "";

  return (
    <div className="min-w-0">
      {/* Desktop / tablet table (scrolls inside its wrap, sticky head) */}
      <div className="rpl-table-wrap hidden sm:block">
        <table className={`rpl-table ${compact ? "min-w-[430px]" : "min-w-[640px]"}`}>
          <thead>
            <tr>
              <th scope="col">{t("rank")}</th>
              <th scope="col">{t("team")}</th>
              <th scope="col" className="rpl-num">{t("played")}</th>
              <th scope="col" className="rpl-num">{t("wins")}</th>
              <th scope="col" className="rpl-num">{t("losses")}</th>
              {!compact && (
                <th scope="col" className="rpl-num">{tx("tied")}</th>
              )}
              {!compact && (
                <th scope="col" className="rpl-num">{tx("noResult")}</th>
              )}
              <th scope="col" className="rpl-num">{tx("nrr")}</th>
              <th scope="col" className="rpl-num">{t("points")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={row.team.id ?? i} className={rowClass(row.team.id)}>
                <td>
                  <RankChip rank={i + 1} />
                </td>
                <td>
                  <Link
                    href={`/teams/${row.team.id}`}
                    className="flex min-h-11 min-w-0 items-center gap-2.5 font-semibold hover:text-crimson-600 dark:hover:text-gold-400"
                  >
                    {row.team.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={row.team.logoUrl}
                        alt={row.team.name ?? ""}
                        className="h-9 w-9 shrink-0 rounded-lg border border-border object-cover"
                      />
                    ) : (
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-[10px] font-extrabold text-gold-400 ring-1 ring-navy-700">
                        {(row.team.name ?? "?").slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    <span className="max-w-44 truncate">
                      {row.team.name ?? t("deletedTeam")}
                    </span>
                  </Link>
                </td>
                <td className="rpl-num">{row.played}</td>
                <td className="rpl-num">{row.wins}</td>
                <td className="rpl-num">{row.losses}</td>
                {!compact && <td className="rpl-num">{row.tied ?? 0}</td>}
                {!compact && <td className="rpl-num">{row.noResult ?? 0}</td>}
                <td className="rpl-num font-semibold">{formatNrr(row.nrr)}</td>
                <td className="rpl-num text-base font-black text-crimson-600 dark:text-gold-400">
                  {row.points}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="space-y-2.5 sm:hidden">
        {rows.map((row, i) => (
          <Link
            key={row.team.id ?? i}
            href={`/teams/${row.team.id}`}
            className={`rpl-card rpl-card-hover flex min-h-11 items-center gap-3 p-4 ${rowClass(row.team.id)}`}
          >
            <RankChip rank={i + 1} />
            {row.team.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={row.team.logoUrl}
                alt={row.team.name ?? ""}
                className="h-10 w-10 shrink-0 rounded-xl border border-border object-cover"
              />
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-[10px] font-extrabold text-gold-400 ring-1 ring-navy-700">
                {(row.team.name ?? "?").slice(0, 2).toUpperCase()}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">
                {row.team.name ?? t("deletedTeam")}
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground tabular-nums">
                {t("played")} {row.played} · {t("wins")} {row.wins} ·{" "}
                {t("losses")} {row.losses} · {tx("nrr")} {formatNrr(row.nrr)}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-lg leading-tight font-black tabular-nums text-crimson-600 dark:text-gold-400">
                {row.points}
              </span>
              <span className="block text-[11px] font-semibold text-muted-foreground">
                {t("points")}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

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
    teamId === highlightTeamId ? "bg-gold-400/10 font-semibold" : "";

  return (
    <div>
      {/* Desktop / tablet table */}
      <div className="hidden overflow-x-auto rounded-2xl border border-border sm:block">
        <table className={`w-full text-left text-sm ${compact ? "min-w-[430px]" : "min-w-[640px]"}`}>
          <thead className="bg-navy-950 text-white">
            <tr>
              <th className="px-3 py-3 font-semibold">{t("rank")}</th>
              <th className="px-3 py-3 font-semibold">{t("team")}</th>
              <th className="px-3 py-3 text-center font-semibold">{t("played")}</th>
              <th className="px-3 py-3 text-center font-semibold">{t("wins")}</th>
              <th className="px-3 py-3 text-center font-semibold">{t("losses")}</th>
              {!compact && (
                <th className="px-3 py-3 text-center font-semibold">{tx("tied")}</th>
              )}
              {!compact && (
                <th className="px-3 py-3 text-center font-semibold">
                  {tx("noResult")}
                </th>
              )}
              <th className="px-3 py-3 text-center font-semibold">{tx("nrr")}</th>
              <th className="px-3 py-3 text-center font-semibold">{t("points")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr
                key={row.team.id ?? i}
                className={`border-t border-border bg-card ${rowClass(row.team.id)}`}
              >
                <td className="px-3 py-3 font-bold text-gold-500">{i + 1}</td>
                <td className="px-3 py-3">
                  <Link
                    href={`/teams/${row.team.id}`}
                    className="flex min-w-0 items-center gap-2 font-medium hover:text-gold-500"
                  >
                    {row.team.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={row.team.logoUrl}
                        alt={row.team.name ?? ""}
                        className="h-7 w-7 rounded-md object-cover"
                      />
                    ) : (
                      <span className="flex h-7 w-7 items-center justify-center rounded-md bg-navy-900 text-[10px] font-bold text-gold-400">
                        {(row.team.name ?? "?").slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    <span className="max-w-[150px] truncate">
                      {row.team.name ?? t("deletedTeam")}
                    </span>
                  </Link>
                </td>
                <td className="px-3 py-3 text-center">{row.played}</td>
                <td className="px-3 py-3 text-center">{row.wins}</td>
                <td className="px-3 py-3 text-center">{row.losses}</td>
                {!compact && (
                  <td className="px-3 py-3 text-center">{row.tied ?? 0}</td>
                )}
                {!compact && (
                  <td className="px-3 py-3 text-center">{row.noResult ?? 0}</td>
                )}
                <td className="px-3 py-3 text-center font-medium">
                  {formatNrr(row.nrr)}
                </td>
                <td className="px-3 py-3 text-center font-bold">{row.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="space-y-2 sm:hidden">
        {rows.map((row, i) => (
          <Link
            key={row.team.id ?? i}
            href={`/teams/${row.team.id}`}
            className={`flex items-center justify-between rounded-xl border border-border bg-card px-3 py-3 ${rowClass(row.team.id)}`}
          >
            <span className="flex items-center gap-3">
              <span className="font-bold text-gold-500">{i + 1}</span>
              <span className="font-medium">{row.team.name}</span>
            </span>
            <span className="text-xs text-muted-foreground">
              {t("played")} {row.played} · {t("wins")} {row.wins} · {t("losses")}{" "}
              {row.losses} · {tx("nrr")} {formatNrr(row.nrr)} ·{" "}
              <span className="text-sm font-bold text-foreground">
                {row.points} {t("points")}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

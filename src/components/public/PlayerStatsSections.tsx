"use client";

import Link from "next/link";
import type { PlayerStats } from "@/lib/public-api";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import { formatDate } from "./public-utils";
import { EmptyState } from "./EmptyState";
import RplIcon from "@/components/icons/RplIcon";
import { Stagger, StaggerItem } from "@/components/motion/Reveal";

/**
 * Shared player-stats rendering: recent form + badges (Overview tab)
 * and the batting/bowling/fielding tables (Stats tab). Used by the
 * public player page and by the dashboard player profile.
 */

// Keys added with the player-stats feature; pending merge into messages/*.json.
function useTx() {
  const { t } = useLanguage();
  return (key: string) => t(key as MessageKey);
}

const BADGE_KEYS: Record<PlayerStats["badges"][number]["key"], string> = {
  motm_x: "badgeMotm",
  six_machine: "badgeSixMachine",
  five_wicket_haul: "badgeFiveWicketHaul",
  century: "badgeCentury",
  fifty_club: "badgeFiftyClub",
};

export function PlayerBadges({ stats }: { stats: PlayerStats }) {
  const tx = useTx();
  if (stats.badges.length === 0) {
    return <EmptyState message={tx("noBadges")} />;
  }
  return (
    <div className="flex flex-wrap gap-2">
      {stats.badges.map((badge) => (
        <span
          key={badge.key}
          className="inline-flex items-center gap-1.5 rounded-full border border-gold-500/50 bg-gold-400/15 px-3.5 py-2 text-sm font-bold text-navy-950 dark:border-gold-400/50 dark:text-gold-400"
        >
          <RplIcon name="medal" size={16} />
          {tx(BADGE_KEYS[badge.key])}
          {badge.count != null && badge.count > 1 ? ` ×${badge.count}` : ""}
        </span>
      ))}
      {stats.motmAwards > 0 && (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted px-3.5 py-2 text-sm font-bold tabular-nums">
          {tx("motmAwards")}: {stats.motmAwards}
        </span>
      )}
    </div>
  );
}

export function RecentFormList({ stats }: { stats: PlayerStats }) {
  const { t, lang } = useLanguage();
  const tx = useTx();
  if (stats.recentForm.length === 0) {
    return <EmptyState message={tx("noRecentForm")} />;
  }
  return (
    <Stagger className="space-y-2.5">
      {stats.recentForm.map((entry, i) => {
        const card = (
        <Link
          href={`/matches/${entry.matchId}`}
          className="rpl-card rpl-card-hover flex min-h-11 flex-wrap items-center justify-between gap-2 px-4 py-3.5 sm:px-5"
        >
          <span className="min-w-0">
            <span className="block truncate font-semibold">
              {t("opponent")}: {entry.opponent ?? "—"}
            </span>
            <span className="mt-0.5 block text-xs text-muted-foreground tabular-nums">
              {formatDate(entry.date, lang)}
            </span>
          </span>
          <span className="text-right text-sm tabular-nums">
            {entry.batting && (
              <span className="block">
                {tx("batsman")}: <strong>{entry.batting}</strong>
              </span>
            )}
            {entry.bowling && (
              <span className="block">
                {tx("bowler")}: <strong>{entry.bowling}</strong>
              </span>
            )}
          </span>
        </Link>
        );
        return i < 12 ? (
          <StaggerItem key={entry.matchId}>{card}</StaggerItem>
        ) : (
          <div key={entry.matchId}>{card}</div>
        );
      })}
    </Stagger>
  );
}

function StatGrid({
  items,
}: {
  items: { label: string; value: string | number }[];
}) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {items.map((item) => (
        <div
          key={item.label}
          className="rpl-card rpl-card-elevated px-3 py-4 text-center sm:px-4"
        >
          <dd className="text-xl font-black tabular-nums text-crimson-600 sm:text-2xl dark:text-gold-400">{item.value}</dd>
          <dt className="mt-1 text-xs leading-snug font-semibold text-muted-foreground">
            {item.label}
          </dt>
        </div>
      ))}
    </dl>
  );
}

function fmt(value: number | null | undefined): string {
  return value == null ? "—" : Number(value).toFixed(2);
}

export function PlayerStatsTables({ stats }: { stats: PlayerStats }) {
  const { t } = useLanguage();
  const tx = useTx();
  const b = stats.batting;
  const bw = stats.bowling;
  const f = stats.fielding;
  return (
    <div className="space-y-8">
      <section>
        <h3 className="rpl-section-title mb-3 flex items-center gap-2.5">
          <span className="h-6 w-1 shrink-0 rounded-full bg-linear-to-b from-crimson-600 to-gold-400" aria-hidden />
          {t("batting")}
        </h3>
        <StatGrid
          items={[
            { label: t("matches"), value: b.matches },
            { label: t("innings"), value: b.innings },
            { label: tx("notOuts"), value: b.notOuts },
            { label: t("runs"), value: b.runs },
            {
              label: tx("highestScore"),
              value: `${b.highest.runs}${b.highest.notOut ? "*" : ""}`,
            },
            { label: tx("average"), value: fmt(b.average) },
            { label: tx("strikeRate"), value: fmt(b.strikeRate) },
            { label: tx("thirties"), value: b.thirties },
            { label: tx("fifties"), value: b.fifties },
            { label: tx("hundreds"), value: b.hundreds },
            { label: tx("fours"), value: b.fours },
            { label: tx("sixes"), value: b.sixes },
          ]}
        />
      </section>
      <section>
        <h3 className="rpl-section-title mb-3 flex items-center gap-2.5">
          <span className="h-6 w-1 shrink-0 rounded-full bg-linear-to-b from-crimson-600 to-gold-400" aria-hidden />
          {tx("bowling")}
        </h3>
        <StatGrid
          items={[
            { label: t("matches"), value: bw.matches },
            { label: t("wickets"), value: bw.wickets },
            { label: t("overs"), value: bw.overs },
            { label: tx("runsConceded"), value: bw.runsConceded },
            { label: tx("economy"), value: fmt(bw.economy) },
            { label: tx("average"), value: fmt(bw.average) },
            {
              label: tx("bestBowling"),
              value: `${bw.bestBowling.wickets}/${bw.bestBowling.runs}`,
            },
            { label: tx("threeWicketHauls"), value: bw.threeWicketHauls },
            { label: tx("fiveWicketHauls"), value: bw.fiveWicketHauls },
            { label: tx("maidens"), value: bw.maidens },
          ]}
        />
      </section>
      <section>
        <h3 className="rpl-section-title mb-3 flex items-center gap-2.5">
          <span className="h-6 w-1 shrink-0 rounded-full bg-linear-to-b from-crimson-600 to-gold-400" aria-hidden />
          {tx("fielding")}
        </h3>
        <StatGrid
          items={[
            { label: tx("catches"), value: f.catches },
            { label: tx("runOuts"), value: f.runOuts },
            { label: tx("stumpings"), value: f.stumpings },
            { label: tx("motmAwards"), value: stats.motmAwards },
          ]}
        />
      </section>
    </div>
  );
}

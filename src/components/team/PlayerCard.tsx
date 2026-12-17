"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import RplIcon from "@/components/icons/RplIcon";
import { CaptainBadge } from "@/components/public/PublicUi";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import type { PlayStyle } from "@/lib/public-api";

/**
 * Pack 19 — the shared team player card + sorting, used on the
 * public team page, the captain squad page and the player My Team
 * page. Presentation only: callers pass the player facts they are
 * allowed to show (amountPaid stays undefined wherever the viewer
 * may not see amounts, so nothing renders) plus their own actions.
 *
 * All styling is self-contained utility classes on the card itself
 * (no globals.css dependency beyond the long-standing rpl-card /
 * rpl-badge / rpl-select primitives).
 */

export interface PlayerCardPlayer {
  id?: string | null;
  name?: string | null;
  image?: string | null;
  category?: string | null;
  playStyle?: PlayStyle | string | null;
  jerseyNumber?: number | string | null;
  position?: string | null;
}

export const PLAY_STYLE_ORDER: PlayStyle[] = [
  "all_rounder",
  "batter",
  "bowler",
  "wicket_keeper",
];

export const PLAY_STYLE_LABEL_KEYS: Record<PlayStyle, MessageKey> = {
  all_rounder: "playStyleAllRounder",
  batter: "playStyleBatter",
  bowler: "playStyleBowler",
  wicket_keeper: "playStyleWicketKeeper",
};

/** A stored playStyle value → a valid PlayStyle or null. */
export function normalizePlayStyle(
  value: string | null | undefined,
): PlayStyle | null {
  return PLAY_STYLE_ORDER.includes(value as PlayStyle)
    ? (value as PlayStyle)
    : null;
}

const CATEGORY_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];

/** A stored category value → its letter, or null (uncategorized). */
export function categoryOf(value: string | null | undefined): string | null {
  const c = (value ?? "").trim().toUpperCase();
  return CATEGORY_LETTERS.includes(c) ? c : null;
}

/** Small gold letter chip shown next to a categorized player's name. */
export function CategoryChip({
  value,
}: {
  value: string | null | undefined;
}) {
  const letter = categoryOf(value);
  if (!letter) return null;
  return (
    <span
      title={letter}
      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-gold-400 text-xs font-black text-navy-950 shadow-(--shadow-card)"
    >
      {letter}
    </span>
  );
}

/** Play-style badge (All-rounder / Batter / Bowler / Wicket-keeper). */
export function PlayStyleBadge({
  value,
}: {
  value: string | null | undefined;
}) {
  const { t } = useLanguage();
  const style = normalizePlayStyle(value);
  if (!style) return null;
  return (
    <span className="inline-flex min-h-6 shrink-0 items-center gap-1 rounded-full border border-crimson-500/40 bg-crimson-600/10 px-2.5 text-[11px] font-bold text-crimson-600 dark:border-gold-400/40 dark:bg-gold-400/10 dark:text-gold-400">
      <RplIcon name="zap" size={12} />
      {t(PLAY_STYLE_LABEL_KEYS[style])}
    </span>
  );
}

/**
 * The play-style select shared by profile edit, complete-profile and
 * the admin player details. Value "" means None (clears server-side).
 */
export function PlayStyleSelect({
  id,
  value,
  onChange,
  disabled,
  className,
}: {
  id: string;
  value: PlayStyle | "";
  onChange: (value: PlayStyle | "") => void;
  disabled?: boolean;
  className?: string;
}) {
  const { t } = useLanguage();
  return (
    <select
      id={id}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value as PlayStyle | "")}
      className={className ?? "rpl-select"}
    >
      <option value="">{t("playStyleNone")}</option>
      {PLAY_STYLE_ORDER.map((style) => (
        <option key={style} value={style}>
          {t(PLAY_STYLE_LABEL_KEYS[style])}
        </option>
      ))}
    </select>
  );
}

// --- sorting ------------------------------------------------------------------

export type PlayerSort = "name" | "playStyle" | "category" | "amountPaid";

interface SortablePlayer extends PlayerCardPlayer {
  amountPaid?: number;
}

function byName(a: SortablePlayer, b: SortablePlayer): number {
  return String(a.name ?? "").localeCompare(String(b.name ?? ""));
}

function comparePlayers(
  a: SortablePlayer,
  b: SortablePlayer,
  sort: PlayerSort,
): number {
  if (sort === "playStyle") {
    const rank = (p: SortablePlayer) => {
      const style = normalizePlayStyle(p.playStyle);
      return style ? PLAY_STYLE_ORDER.indexOf(style) : PLAY_STYLE_ORDER.length;
    };
    return rank(a) - rank(b) || byName(a, b);
  }
  if (sort === "category") {
    const rank = (p: SortablePlayer) => {
      const letter = categoryOf(p.category);
      return letter ? CATEGORY_LETTERS.indexOf(letter) : CATEGORY_LETTERS.length;
    };
    return rank(a) - rank(b) || byName(a, b);
  }
  if (sort === "amountPaid") {
    // Highest first; a missing amount (should not be offered then)
    // sorts last.
    const amount = (p: SortablePlayer) =>
      typeof p.amountPaid === "number" ? p.amountPaid : -1;
    return amount(b) - amount(a) || byName(a, b);
  }
  return byName(a, b);
}

/**
 * Sort a squad for display. The captain is ALWAYS first, whatever
 * the chosen sort; everyone else follows the sort with a name
 * tiebreak. Returns a new array.
 */
export function sortPlayers<T extends SortablePlayer>(
  players: T[],
  sort: PlayerSort,
  isCaptain: (player: T) => boolean,
): T[] {
  const captains = players
    .filter(isCaptain)
    .sort((a, b) => comparePlayers(a, b, sort));
  const rest = players
    .filter((p) => !isCaptain(p))
    .sort((a, b) => comparePlayers(a, b, sort));
  return [...captains, ...rest];
}

/**
 * The sort select. The amount option is rendered ONLY when
 * showAmountSort is true (the viewer may see every amount).
 */
export function PlayerSortControl({
  id,
  value,
  onChange,
  showAmountSort = false,
}: {
  id: string;
  value: PlayerSort;
  onChange: (value: PlayerSort) => void;
  showAmountSort?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <span className="inline-flex items-center gap-2">
      <label
        htmlFor={id}
        className="text-xs font-bold whitespace-nowrap text-muted-foreground"
      >
        {t("sortBy")}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as PlayerSort)}
        className="rpl-select w-auto min-w-36 font-semibold"
      >
        <option value="name">{t("sortName")}</option>
        <option value="playStyle">{t("sortPlayStyle")}</option>
        <option value="category">{t("sortCategory")}</option>
        {showAmountSort && (
          <option value="amountPaid">{t("sortAmountPaid")}</option>
        )}
      </select>
    </span>
  );
}

// --- the card -----------------------------------------------------------------

export function formatTaka(amount: number): string {
  return `৳${amount.toLocaleString("en-US")}`;
}

export default function PlayerCard({
  player,
  isCaptain = false,
  subtitle,
  amountPaid,
  href,
  onClick,
  actions,
  footer,
}: {
  player: PlayerCardPlayer;
  isCaptain?: boolean;
  /** Extra line under the name (position / roles). */
  subtitle?: string | null;
  /**
   * Amount given to the captain. Pass ONLY when the viewer may see
   * it; undefined hides the amount row entirely (privacy).
   */
  amountPaid?: number;
  href?: string;
  onClick?: () => void;
  /** Buttons row under the card body (edit amount, remove, …). */
  actions?: ReactNode;
  /** Expanded area under the actions (e.g. the amount editor). */
  footer?: ReactNode;
}) {
  const { t } = useLanguage();
  const jersey =
    player.jerseyNumber != null && String(player.jerseyNumber).trim() !== ""
      ? String(player.jerseyNumber)
      : null;

  const body = (
    <>
      {/* Left vertical accent strip */}
      <span
        aria-hidden
        className={`absolute top-0 bottom-0 left-0 w-1 ${
          isCaptain ? "bg-gold-400" : "bg-crimson-600/70"
        }`}
      />
      <div className="relative shrink-0 pl-1">
        {player.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={player.image}
            alt={player.name ?? ""}
            className="h-14 w-14 rounded-2xl border-2 border-border object-cover"
          />
        ) : (
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-900 text-base font-black text-gold-400 ring-1 ring-gold-400/30">
            {(player.name ?? "?").slice(0, 2).toUpperCase()}
          </span>
        )}
        {isCaptain && (
          <span
            title={t("captain")}
            className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-gold-400 text-navy-950 shadow"
          >
            <RplIcon name="crown" size={12} />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2">
          <span className="min-w-0 truncate text-base leading-snug font-bold text-foreground">
            {player.name ?? "—"}
          </span>
          <CategoryChip value={player.category} />
          {isCaptain && <CaptainBadge />}
        </p>
        {subtitle ? (
          <p className="mt-0.5 truncate text-xs font-medium text-muted-foreground">
            {subtitle}
          </p>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <PlayStyleBadge value={player.playStyle} />
          {jersey && (
            <span className="inline-flex min-h-6 shrink-0 items-center gap-1 rounded-full border border-border bg-muted/60 px-2.5 text-[11px] font-bold tabular-nums text-muted-foreground">
              <RplIcon name="hash" size={12} />
              {jersey}
            </span>
          )}
          {amountPaid !== undefined &&
            (amountPaid > 0 ? (
              <span className="inline-flex min-h-6 shrink-0 items-center rounded-full border border-status-green/40 bg-status-green/10 px-2.5 text-[11px] font-bold tabular-nums text-status-green">
                {t("amountPaidLabel")}: {formatTaka(amountPaid)}
              </span>
            ) : (
              <span className="inline-flex min-h-6 shrink-0 items-center rounded-full border border-border bg-muted/60 px-2.5 text-[11px] font-semibold text-muted-foreground">
                {t("amountPaidLabel")}: {t("amountNotSet")}
              </span>
            ))}
        </div>
      </div>
    </>
  );

  const bodyClass =
    "relative flex w-full items-center gap-4 p-4 text-left";
  const clickable = href ? (
    <Link href={href} className={`${bodyClass} min-h-11`}>
      {body}
    </Link>
  ) : onClick ? (
    <button type="button" onClick={onClick} className={bodyClass}>
      {body}
    </button>
  ) : (
    <div className={bodyClass}>{body}</div>
  );

  return (
    <div
      className={`rpl-card relative h-full overflow-hidden ${
        href || onClick ? "rpl-card-hover" : ""
      } ${
        isCaptain
          ? "border-gold-400/60 bg-linear-to-r from-gold-400/10 via-card to-card"
          : ""
      }`}
    >
      {clickable}
      {actions ? (
        <div className="flex flex-wrap items-center gap-2 px-4 pb-4 pl-5">
          {actions}
        </div>
      ) : null}
      {footer ? <div className="px-4 pb-4 pl-5">{footer}</div> : null}
    </div>
  );
}

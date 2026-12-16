"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { animate, motion, useReducedMotion } from "framer-motion";
import RplIcon, { type RplIconName } from "@/components/icons/RplIcon";
import { Reveal } from "@/components/motion/Reveal";
import { fadeRise, overlayFade, popIn } from "@/components/motion/motion";

/**
 * Shared presentation primitives for the Admin + Moderator
 * operations area (DESIGN-SPEC.md §5/§7/§10). Presentation only:
 * these wrap the same titles, labels, values and handlers the
 * pages already had — no data, routing or logic lives here.
 * Moderator clients import from here the same way they already
 * import FeedbackBanner/inputClass from ./dialogs.
 */

/** Status action buttons (approve / reject / warn) — rpl-btn base
 *  (44px pill) with status colours tuned for both themes, mirroring
 *  the rpl-badge-green/crimson/amber recipe colours. */
export const opsBtnApprove =
  "rpl-btn border border-status-green/50 px-4 text-[#15803d] hover:bg-status-green hover:text-white dark:text-[#4ade80] dark:hover:text-white";
export const opsBtnReject =
  "rpl-btn border border-status-red/50 px-4 text-status-red hover:bg-status-red hover:text-white dark:text-[#fb7185] dark:hover:text-white";
export const opsBtnWarn =
  "rpl-btn border border-status-amber/60 px-4 text-[#b45309] hover:bg-status-amber hover:text-white dark:text-[#fbbf24] dark:hover:text-white";
/** Quiet row action (View / Edit / Squad …). */
export const opsBtnAction = "rpl-btn rpl-btn-outline px-4";

/** Navy icon tile used by headers and stat cards (gold glyph on
 *  navy reads correctly in both themes). */
export function OpsIconTile({
  icon,
  tone = "navy",
  size = "md",
}: {
  icon: RplIconName;
  tone?: "navy" | "crimson" | "gold";
  size?: "md" | "lg";
}) {
  const toneClass =
    tone === "crimson"
      ? "bg-crimson-600 text-white"
      : tone === "gold"
        ? "bg-gold-400 text-navy-950"
        : "bg-navy-900 text-gold-400 ring-1 ring-navy-700";
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-2xl ${toneClass} ${
        size === "lg" ? "h-14 w-14" : "h-11 w-11"
      }`}
      aria-hidden
    >
      <RplIcon name={icon} size={size === "lg" ? 28 : 20} />
    </span>
  );
}

/**
 * Page header for operations screens: role eyebrow, title,
 * optional subtitle and right-side actions (create buttons etc.).
 * Fades/rises once on mount (transform+opacity, reduced-motion
 * safe via MotionProvider).
 */
export function OpsHeader({
  icon,
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  icon: RplIconName;
  eyebrow: string;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <motion.div
      variants={fadeRise}
      initial="hidden"
      animate="visible"
      className="flex flex-wrap items-center gap-x-4 gap-y-3"
    >
      <OpsIconTile icon={icon} size="lg" />
      <div className="min-w-0 flex-1">
        <p className="rpl-eyebrow">{eyebrow}</p>
        <h1 className="rpl-title wrap-break-words">{title}</h1>
        {subtitle ? <p className="rpl-subtitle">{subtitle}</p> : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </motion.div>
  );
}

/** Section with the spec rhythm + head row (icon, title, optional
 *  count pill and right-side action). */
export function OpsSection({
  title,
  icon,
  count,
  action,
  children,
}: {
  title: ReactNode;
  icon?: RplIconName;
  count?: number;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Reveal>
      <section className="rpl-section">
        <div className="rpl-section-head">
          <h2 className="rpl-section-title flex min-w-0 items-center gap-2.5">
            {icon ? (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted text-crimson-600 dark:text-gold-400">
                <RplIcon name={icon} size={18} />
              </span>
            ) : null}
            <span className="min-w-0">{title}</span>
            {typeof count === "number" && count > 0 ? (
              <span className="rpl-count-badge shrink-0">{count}</span>
            ) : null}
          </h2>
          {action}
        </div>
        {children}
      </section>
    </Reveal>
  );
}

/** Animated integer counter (transform-free, 600ms, skipped under
 *  reduced motion; final value is what renders without JS motion). */
function AnimatedValue({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);
  const fromRef = useRef(0);

  useEffect(() => {
    if (reduce) {
      fromRef.current = value;
      return;
    }
    const controls = animate(fromRef.current, value, {
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setShown(Math.round(v)),
    });
    fromRef.current = value;
    return () => controls.stop();
  }, [value, reduce]);

  return <span className="tabular-nums">{reduce ? value : shown}</span>;
}

/**
 * Operations stat card: icon tile, label, big tabular value.
 * Renders as a link card when `href` is given (hover lift),
 * plain card otherwise. `alert` paints the value crimson for
 * needs-attention counts.
 */
export function OpsStat({
  label,
  value,
  icon,
  href,
  alert = false,
}: {
  label: string;
  value: number | string;
  icon: RplIconName;
  href?: string;
  alert?: boolean;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <OpsIconTile icon={icon} tone={alert ? "crimson" : "navy"} />
        {href ? (
          <span className="text-muted-foreground" aria-hidden>
            <RplIcon name="arrowRight" size={16} />
          </span>
        ) : null}
      </div>
      <p className="rpl-stat-label mt-3">{label}</p>
      <p
        className={`rpl-stat-value text-3xl ${
          alert ? "text-crimson-600 dark:text-crimson-500" : ""
        }`}
      >
        {typeof value === "number" ? <AnimatedValue value={value} /> : value}
      </p>
    </>
  );
  const className = `rpl-card block h-full p-4 sm:p-5 ${href ? "rpl-card-hover" : ""}`;
  return href ? (
    <Link href={href} className={className}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

/**
 * Modal shell for operations dialogs: overlay fade + panel pop
 * (150–350ms, transform/opacity). On phones the panel anchors to
 * the bottom like a sheet with safe-area padding; from sm up it
 * centres. Callers keep their own close handlers and content —
 * this only replaces the fixed overlay/panel divs they had.
 */
export function OpsModal({
  children,
  wide = false,
  labelledBy,
}: {
  children: ReactNode;
  wide?: boolean;
  labelledBy?: string;
}) {
  return (
    <motion.div
      variants={overlayFade}
      initial="hidden"
      animate="visible"
      className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/60 px-3 pt-6 backdrop-blur-[2px] sm:items-center sm:px-4 sm:py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
    >
      <motion.div
        variants={popIn}
        initial="hidden"
        animate="visible"
        className={`rpl-card max-h-[92dvh] w-full overflow-y-auto rounded-b-none p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-[var(--shadow-pop)] sm:rounded-b-[var(--radius-card)] sm:p-6 ${
          wide ? "max-w-lg" : "max-w-md"
        }`}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

/** Dialog header row: title (+ optional subtitle) and 44px close. */
export function OpsModalHead({
  title,
  subtitle,
  onClose,
  closeLabel,
  titleId,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  onClose: () => void;
  closeLabel: string;
  titleId?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 id={titleId} className="text-lg font-bold leading-tight">
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={onClose}
        className="rpl-icon-btn border border-border hover:bg-muted"
        aria-label={closeLabel}
      >
        <RplIcon name="close" size={18} />
      </button>
    </div>
  );
}

/** Prev/next pagination row shared by the paginated lists. Labels
 *  and handlers stay with the caller (same dictionary keys). */
export function OpsPagination({
  totalLabel,
  pageLabel,
  previousLabel,
  nextLabel,
  total,
  page,
  totalPages,
  onPrevious,
  onNext,
}: {
  totalLabel: string;
  pageLabel: string;
  previousLabel: string;
  nextLabel: string;
  total: number;
  page: number;
  totalPages: number;
  onPrevious: () => void;
  onNext: () => void;
}) {
  return (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="text-muted-foreground">
        {totalLabel}: <span className="tabular-nums">{total}</span> ·{" "}
        {pageLabel} <span className="tabular-nums">{page}</span> /{" "}
        <span className="tabular-nums">{totalPages}</span>
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={onPrevious}
          className="rpl-btn rpl-btn-outline px-4"
        >
          {previousLabel}
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={onNext}
          className="rpl-btn rpl-btn-outline px-4"
        >
          {nextLabel}
        </button>
      </div>
    </div>
  );
}

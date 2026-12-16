"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import RplIcon, { type RplIconName } from "@/components/icons/RplIcon";
import { Reveal } from "@/components/motion/Reveal";

/**
 * Shared public-page scaffolding (DESIGN-SPEC.md §5): page header with
 * an icon chip, "view all" section action and back link. Presentation
 * only — labels always come from the existing dictionary at call sites.
 */

export function PageHeader({
  icon,
  title,
  subtitle,
  action,
}: {
  icon: RplIconName;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <Reveal>
      <div className="flex flex-wrap items-center gap-3 sm:gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-navy-900 text-gold-400 ring-1 ring-navy-700 sm:h-14 sm:w-14">
          <RplIcon name={icon} size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="rpl-title wrap-break-words">{title}</h1>
          {subtitle ? <p className="rpl-subtitle">{subtitle}</p> : null}
        </div>
        {action}
      </div>
      <div className="rpl-accent-rule mt-4 w-24 rounded-full" aria-hidden />
    </Reveal>
  );
}

export function ViewAllLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="-mr-2 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-2 text-sm font-bold whitespace-nowrap text-crimson-600 transition-colors hover:text-crimson-500 dark:text-gold-400 dark:hover:text-gold-500"
    >
      <span>{label}</span>
      <RplIcon name="arrowRight" size={16} />
    </Link>
  );
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-sm font-bold whitespace-nowrap text-crimson-600 transition-colors hover:text-crimson-500 dark:text-gold-400 dark:hover:text-gold-500"
    >
      <span className="inline-flex rotate-180">
        <RplIcon name="arrowRight" size={16} />
      </span>
      <span>{label}</span>
    </Link>
  );
}

/** Captain "(C)" pill — gold background, navy text (both themes). */
export function CaptainBadge({ label }: { label?: string }) {
  return (
    <span className="rpl-badge rpl-badge-gold shrink-0">
      (C){label ? ` ${label}` : ""}
    </span>
  );
}

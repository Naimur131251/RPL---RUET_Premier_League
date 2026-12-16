"use client";

import type { ReactNode } from "react";
import type { PublicResult } from "@/lib/public-api";
import { Reveal } from "@/components/motion/Reveal";
import { DbNotConfiguredNotice, ErrorState } from "./EmptyState";

/**
 * Renders the non-data states of a PublicResult uniformly:
 * db_not_configured → the discreet database notice; error → error box.
 * Returns null when the result is ok (the caller renders the data).
 */
export function PublicResultNotice<T>({
  result,
}: {
  result: PublicResult<T> | undefined;
}) {
  if (!result || result.kind === "ok" || result.kind === "not_found") return null;
  if (result.kind === "db_not_configured") return <DbNotConfiguredNotice />;
  return <ErrorState>{result.message}</ErrorState>;
}

export function SectionShell({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Reveal className="rpl-section min-w-0">
      <section>
        <div className="rpl-section-head">
          <h2 className="flex min-w-0 items-center gap-2.5">
            <span
              className="h-6 w-1 shrink-0 rounded-full bg-linear-to-b from-crimson-600 to-gold-400"
              aria-hidden
            />
            <span className="rpl-section-title wrap-break-words">{title}</span>
          </h2>
          {action}
        </div>
        {children}
      </section>
    </Reveal>
  );
}

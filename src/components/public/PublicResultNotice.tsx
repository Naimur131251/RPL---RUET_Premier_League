"use client";

import type { ReactNode } from "react";
import type { PublicResult } from "@/lib/public-api";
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
    <section className="mt-10">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

"use client";

import type { ReactNode } from "react";
import { useLanguage } from "@/components/language/LanguageProvider";
import RplIcon from "@/components/icons/RplIcon";

export function EmptyState({ message }: { message: string }) {
  const { t } = useLanguage();
  return (
    <div className="rpl-empty">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <RplIcon name="inbox" size={28} />
      </span>
      <p className="max-w-md font-medium leading-relaxed">{message ?? t("loading")}</p>
    </div>
  );
}

export function DbNotConfiguredNotice() {
  const { t } = useLanguage();
  return (
    <div role="status" className="rpl-card flex items-start gap-3 border-status-amber/60 px-5 py-4">
      <span className="mt-0.5 shrink-0 text-status-amber">
        <RplIcon name="database" size={20} />
      </span>
      <div>
        <p className="font-semibold">{t("dbNotConfiguredTitle")}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("dbNotConfiguredText")}
        </p>
      </div>
    </div>
  );
}

export function ErrorState({ children }: { children?: ReactNode }) {
  const { t } = useLanguage();
  return (
    <div role="alert" className="rpl-card flex items-start gap-3 border-status-red/60 px-5 py-4">
      <span className="mt-0.5 shrink-0 text-status-red">
        <RplIcon name="alert" size={20} />
      </span>
      <div>
        <p className="font-semibold">{t("errorTitle")}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {children ?? t("errorText")}
        </p>
      </div>
    </div>
  );
}

export function NotFoundState() {
  const { t } = useLanguage();
  return (
    <div className="rpl-empty">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <RplIcon name="search" size={28} />
      </span>
      <p className="text-lg font-semibold text-foreground">
        {t("notFoundTitle")}
      </p>
      <p className="max-w-md leading-relaxed">{t("notFoundText")}</p>
    </div>
  );
}

export function ListSkeleton({
  rows = 3,
  className = "grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3",
}: {
  rows?: number;
  /** Match the final grid so content lands without layout shift. */
  className?: string;
}) {
  return (
    <div className={className} aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="rpl-card overflow-hidden">
          <div className="rpl-skeleton h-36 rounded-none sm:h-44" />
          <div className="p-5 sm:p-6">
            <div className="rpl-skeleton h-5 w-3/4" />
            <div className="rpl-skeleton mt-3 h-4 w-full" />
            <div className="rpl-skeleton mt-2 h-4 w-1/2" />
            <div className="rpl-skeleton mt-5 h-11 w-full rounded-2xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <div className="rpl-skeleton h-52 rounded-[var(--radius-card)] sm:h-64" />
      <div className="rpl-skeleton h-6 w-1/2" />
      <div className="rpl-skeleton h-4 w-3/4" />
      <div className="rpl-skeleton h-4 w-2/3" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rpl-skeleton h-32 rounded-[var(--radius-card)]" />
        <div className="rpl-skeleton h-32 rounded-[var(--radius-card)]" />
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2" aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="rpl-skeleton h-12" />
      ))}
    </div>
  );
}

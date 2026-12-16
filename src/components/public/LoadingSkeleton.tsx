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
        <div
          key={i}
          className="rpl-card overflow-hidden"
        >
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

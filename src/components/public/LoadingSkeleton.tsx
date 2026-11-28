export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="animate-pulse rounded-2xl border border-border bg-card p-5"
        >
          <div className="h-28 rounded-xl bg-card-elevated" />
          <div className="mt-4 h-4 w-3/4 rounded bg-card-elevated" />
          <div className="mt-2 h-3 w-1/2 rounded bg-card-elevated" />
          <div className="mt-4 h-8 w-24 rounded-full bg-card-elevated" />
        </div>
      ))}
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="animate-pulse space-y-4" aria-hidden>
      <div className="h-44 rounded-2xl bg-card" />
      <div className="h-6 w-1/2 rounded bg-card" />
      <div className="h-4 w-3/4 rounded bg-card" />
      <div className="h-4 w-2/3 rounded bg-card" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="h-32 rounded-2xl bg-card" />
        <div className="h-32 rounded-2xl bg-card" />
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="animate-pulse space-y-2" aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-12 rounded-xl bg-card" />
      ))}
    </div>
  );
}

"use client";

import Link from "next/link";
import type { PublicTournament } from "@/lib/public-api";
import { useLanguage } from "@/components/language/LanguageProvider";
import RplIcon from "@/components/icons/RplIcon";
import { formatDate, statusLabel } from "./public-utils";

const STATUS_BADGE: Record<string, string> = {
  live: "rpl-badge-live",
  registration_open: "rpl-badge-green",
  published: "rpl-badge-green",
  scheduled: "rpl-badge-amber",
  registration_closed: "rpl-badge-amber",
  cancelled: "rpl-badge-crimson",
  completed: "rpl-badge-gold",
};

export function StatusBadge({
  status,
  className = "",
}: {
  status: string | null;
  className?: string;
}) {
  const { t } = useLanguage();
  if (!status) return null;
  const variant = STATUS_BADGE[status] ?? "rpl-badge-muted";
  return (
    <span className={`rpl-badge ${variant} ${className}`}>
      {status === "live" ? <span className="rpl-live-dot" aria-hidden /> : null}
      {statusLabel(t, status)}
    </span>
  );
}

export default function TournamentCard({
  tournament,
}: {
  tournament: PublicTournament;
}) {
  const { t, lang } = useLanguage();

  return (
    <Link
      href={`/tournaments/${tournament.id}`}
      className="rpl-card rpl-card-hover group flex h-full flex-col overflow-hidden"
    >
      {/* Banner header */}
      <div className="relative h-40 w-full shrink-0 overflow-hidden bg-navy-950 sm:h-44">
        {tournament.bannerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={tournament.bannerUrl}
            alt={tournament.name ?? ""}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="rpl-hero flex h-full w-full items-center justify-center rounded-none border-0">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-gold-400/40 bg-navy-950/60 text-gold-400 transition-transform duration-300 group-hover:scale-105">
              <RplIcon name="trophy" size={32} />
            </span>
          </div>
        )}

        <div
          className="pointer-events-none absolute inset-0 bg-linear-to-t from-navy-950/70 via-transparent to-navy-950/20"
          aria-hidden
        />

        {/* Top badges: category (left) & status (right) */}
        <div className="absolute inset-x-3.5 top-3.5 flex items-start justify-between gap-2">
          {tournament.category ? (
            <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-gold-400/40 bg-navy-950/80 px-3 py-1 text-[11px] font-bold text-gold-400">
              <RplIcon name="star" size={16} />
              <span className="truncate">{tournament.category}</span>
            </span>
          ) : (
            <span />
          )}
          <StatusBadge
            status={tournament.status}
            className="shrink-0 bg-card/95 shadow-sm"
          />
        </div>
      </div>

      {/* Card body */}
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 text-lg leading-snug font-extrabold wrap-break-words text-foreground transition-colors group-hover:text-crimson-600 sm:text-xl dark:group-hover:text-gold-400">
            {tournament.name}
          </h3>
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground transition-colors group-hover:border-gold-400 group-hover:bg-gold-400 group-hover:text-navy-950">
            <RplIcon name="arrowRight" size={16} />
          </span>
        </div>

        {tournament.description && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
            {tournament.description}
          </p>
        )}

        {/* Metadata */}
        <div className="mt-5 grid grid-cols-1 gap-2 rounded-2xl border border-border bg-muted/60 p-3.5 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-crimson-600/10 text-crimson-600 dark:text-crimson-500">
              <RplIcon name="calendar" size={16} />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] leading-snug font-bold text-muted-foreground">
                {t("periodLabel")}
              </p>
              <p className="truncate font-semibold tabular-nums">
                {formatDate(tournament.startDate, lang)} —{" "}
                {formatDate(tournament.endDate, lang)}
              </p>
            </div>
          </div>

          {(tournament.maxTeams != null || tournament.registrationDeadline) && (
            <div className="mt-1 grid grid-cols-2 gap-2 border-t border-border pt-2.5">
              {tournament.maxTeams != null && (
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gold-400 text-navy-950">
                    <RplIcon name="users" size={16} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[11px] leading-snug font-bold text-muted-foreground">
                      {t("maxTeams")}
                    </p>
                    <p className="truncate font-bold text-foreground tabular-nums">
                      {t("teamsCount").replace(
                        "{count}",
                        String(tournament.maxTeams),
                      )}
                    </p>
                  </div>
                </div>
              )}

              {tournament.registrationDeadline && (
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-crimson-600/10 text-crimson-600 dark:text-crimson-500">
                    <RplIcon name="timer" size={16} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[11px] leading-snug font-bold text-muted-foreground">
                      {t("registrationDeadline")}
                    </p>
                    <p className="truncate font-bold text-foreground tabular-nums">
                      {formatDate(tournament.registrationDeadline, lang)}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}

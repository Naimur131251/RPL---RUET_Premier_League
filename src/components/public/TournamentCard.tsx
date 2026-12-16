"use client";

import Link from "next/link";
import {
  CalendarDays,
  Trophy,
  Users,
  Clock,
  ArrowUpRight,
  Sparkles,
} from "lucide-react";
import type { PublicTournament } from "@/lib/public-api";
import { useLanguage } from "@/components/language/LanguageProvider";
import { formatDate, statusBadgeClass, statusLabel } from "./public-utils";

export function StatusBadge({ status }: { status: string | null }) {
  const { t } = useLanguage();
  if (!status) return null;
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] font-bold tracking-wide shadow-sm backdrop-blur-md ${statusBadgeClass(status)}`}
    >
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
      className="group flex flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-md transition-all duration-300 hover:-translate-y-1 hover:border-gold-400/70 hover:shadow-xl hover:shadow-navy-950/30"
    >
      {/* Banner Header */}
      <div className="relative h-44 w-full overflow-hidden bg-navy-950">
        {tournament.bannerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={tournament.bannerUrl}
            alt={tournament.name ?? ""}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-linear-to-br from-navy-950 via-navy-900 to-crimson-600/90">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-gold-400/30 bg-navy-950/50 shadow-inner backdrop-blur-sm transition-transform duration-300 group-hover:scale-110">
              <Trophy className="h-8 w-8 text-gold-400" aria-hidden />
            </div>
          </div>
        )}

        {/* Subtle Dark linear Overlay for Readability */}
        <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-navy-950/80 via-navy-950/20 to-transparent" />

        {/* Top Badges: Category (Left) & Status (Right) */}
        <div className="absolute top-3.5 right-3.5 left-3.5 flex items-center justify-between gap-2">
          {tournament.category ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-navy-950/75 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-gold-400 backdrop-blur-md">
              <Sparkles className="h-3 w-3" aria-hidden />
              {tournament.category}
            </span>
          ) : (
            <span />
          )}
          <StatusBadge status={tournament.status} />
        </div>
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-lg font-extrabold leading-snug tracking-tight text-foreground transition-colors group-hover:text-gold-400 sm:text-xl">
            {tournament.name}
          </h3>
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-background/60 text-muted-foreground transition-all group-hover:border-gold-400 group-hover:bg-gold-400 group-hover:text-navy-950">
            <ArrowUpRight className="h-4 w-4" aria-hidden />
          </span>
        </div>

        {tournament.description && (
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
            {tournament.description}
          </p>
        )}

        {/* Metadata Pills */}
        <div className="mt-5 grid grid-cols-1 gap-2 rounded-2xl border border-border/70 bg-background/40 p-3.5 text-xs">
          <div className="flex items-center gap-2.5 text-foreground/90">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-crimson-600/15 text-crimson-500">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {t("periodLabel")}
              </p>
              <p className="truncate font-semibold">
                {formatDate(tournament.startDate, lang)} —{" "}
                {formatDate(tournament.endDate, lang)}
              </p>
            </div>
          </div>

          <div className="mt-1 grid grid-cols-2 gap-2 border-t border-border/60 pt-2.5">
            {tournament.maxTeams != null && (
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gold-400/15 text-gold-400">
                  <Users className="h-3.5 w-3.5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {t("maxTeams")}
                  </p>
                  <p className="font-bold text-foreground">
                    {t("teamsCount").replace("{count}", String(tournament.maxTeams))}
                  </p>
                </div>
              </div>
            )}

            {tournament.registrationDeadline && (
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-crimson-600/15 text-crimson-500">
                  <Clock className="h-3.5 w-3.5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {t("registrationDeadline")}
                  </p>
                  <p className="truncate font-bold text-foreground">
                    {formatDate(tournament.registrationDeadline, lang)}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}

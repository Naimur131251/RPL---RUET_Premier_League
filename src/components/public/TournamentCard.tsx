"use client";

import Link from "next/link";
import { CalendarDays, Trophy, Users } from "lucide-react";
import type { PublicTournament } from "@/lib/public-api";
import { useLanguage } from "@/components/language/LanguageProvider";
import { formatDate, statusBadgeClass, statusLabel } from "./public-utils";

export function StatusBadge({ status }: { status: string | null }) {
  const { t } = useLanguage();
  if (!status) return null;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass(status)}`}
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
      className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow transition hover:border-gold-400"
    >
      {tournament.bannerUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={tournament.bannerUrl}
          alt={tournament.name ?? ""}
          className="h-36 w-full object-cover"
        />
      ) : (
        <div className="flex h-36 items-center justify-center bg-gradient-to-br from-navy-950 via-navy-900 to-crimson-600">
          <Trophy className="h-12 w-12 text-gold-400" aria-hidden />
        </div>
      )}
      <div className="flex flex-1 flex-col gap-2 p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-lg font-bold leading-snug group-hover:text-gold-500">
            {tournament.name}
          </h3>
          <StatusBadge status={tournament.status} />
        </div>
        {tournament.category && (
          <p className="text-sm font-medium text-crimson-500">
            {tournament.category}
          </p>
        )}
        {tournament.description && (
          <p className="line-clamp-2 text-sm text-muted-foreground">
            {tournament.description}
          </p>
        )}
        <div className="mt-auto space-y-1 pt-2 text-sm text-muted-foreground">
          <p className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4" aria-hidden />
            {formatDate(tournament.startDate, lang)} —{" "}
            {formatDate(tournament.endDate, lang)}
          </p>
          {tournament.maxTeams != null && (
            <p className="flex items-center gap-2">
              <Users className="h-4 w-4" aria-hidden />
              {t("maxTeams")}: {tournament.maxTeams}
            </p>
          )}
          {tournament.registrationDeadline && (
            <p>
              {t("registrationDeadline")}:{" "}
              {formatDate(tournament.registrationDeadline, lang)}
            </p>
          )}
        </div>
      </div>
    </Link>
  );
}

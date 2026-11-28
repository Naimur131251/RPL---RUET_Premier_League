"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchTournaments } from "@/lib/public-api";
import TournamentCard from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { ListSkeleton } from "@/components/public/LoadingSkeleton";
import { PublicResultNotice } from "@/components/public/PublicResultNotice";
import { useLanguage } from "@/components/language/LanguageProvider";
import { PageTitle } from "../shared";

/**
 * Player tournaments (Phase 7) — read-only public list. Players do
 * not register teams (that is the captain's job); cards link to the
 * public tournament details page.
 */
export default function PlayerTournamentsClient() {
  const { t } = useLanguage();
  const { data: result, isPending } = useQuery({
    queryKey: ["public", "tournaments", "player-list"],
    queryFn: () => fetchTournaments({}),
  });
  const tournaments = result?.kind === "ok" ? result.data.tournaments : [];

  return (
    <>
      <PageTitle>{t("tournaments")}</PageTitle>
      <div className="mt-5">
        <PublicResultNotice result={result} />
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {isPending ? (
          <ListSkeleton rows={3} />
        ) : tournaments.length ? (
          tournaments.map((tournament) => (
            <TournamentCard key={tournament.id} tournament={tournament} />
          ))
        ) : result?.kind === "ok" ? (
          <EmptyState message={t("emptyTournaments")} />
        ) : null}
      </div>
    </>
  );
}

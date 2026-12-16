"use client";

import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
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
      <div className="mt-5 grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
        {isPending ? (
          <ListSkeleton rows={3} />
        ) : tournaments.length ? (
          tournaments.map((tournament, index) => (
            <motion.div
              key={tournament.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.25,
                delay: Math.min(index, 11) * 0.04,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="min-w-0"
            >
              <TournamentCard tournament={tournament} />
            </motion.div>
          ))
        ) : result?.kind === "ok" ? (
          <div className="sm:col-span-2 lg:col-span-3">
            <EmptyState message={t("emptyTournaments")} />
          </div>
        ) : null}
      </div>
    </>
  );
}

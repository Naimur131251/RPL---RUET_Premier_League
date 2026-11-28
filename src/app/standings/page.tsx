"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import PublicShell from "@/components/public/PublicShell";
import StandingsTable from "@/components/public/StandingsTable";
import { EmptyState } from "@/components/public/EmptyState";
import { TableSkeleton } from "@/components/public/LoadingSkeleton";
import { PublicResultNotice } from "@/components/public/PublicResultNotice";
import { fetchStandings, fetchTournaments } from "@/lib/public-api";
import { useLanguage } from "@/components/language/LanguageProvider";

function StandingsContent() {
  const { t } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [tournamentId, setTournamentId] = useState(
    searchParams.get("tournamentId") ?? ""
  );

  const { data: tournamentsResult } = useQuery({
    queryKey: ["public", "tournaments", "for-standings"],
    queryFn: () => fetchTournaments({}),
  });
  const tournaments =
    tournamentsResult?.kind === "ok" ? tournamentsResult.data.tournaments : [];

  const { data: result, isPending } = useQuery({
    queryKey: ["public", "standings", tournamentId],
    queryFn: () => fetchStandings(tournamentId || undefined),
  });
  const standings = result?.kind === "ok" ? result.data.standings : [];
  const effectiveTournamentId =
    result?.kind === "ok" ? result.data.tournamentId : null;

  // When the server picked the default tournament, the selector
  // reflects it (derived value — no state sync needed).
  const selectedId = tournamentId || effectiveTournamentId || "";

  return (
    <>
      <h1 className="text-3xl font-extrabold">{t("standings")}</h1>

      <label className="mt-6 block max-w-md">
        <span className="mb-2 block text-sm font-semibold">
          {t("selectTournament")}
        </span>
        <select
          value={selectedId}
          onChange={(e) => {
            setTournamentId(e.target.value);
            router.replace(
              e.target.value
                ? `/standings?tournamentId=${e.target.value}`
                : "/standings"
            );
          }}
          className="w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm outline-none transition focus:border-gold-400"
          aria-label={t("tournament")}
        >
          <option value="">{t("selectTournament")}</option>
          {tournaments.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      </label>

      <div className="mt-6">
        <PublicResultNotice result={result} />
      </div>

      <div className="mt-6">
        {isPending ? (
          <TableSkeleton rows={6} />
        ) : standings.length > 0 ? (
          <StandingsTable rows={standings} />
        ) : result?.kind === "ok" ? (
          <EmptyState message={t("emptyStandings")} />
        ) : null}
      </div>
    </>
  );
}

export default function StandingsPage() {
  return (
    <PublicShell>
      <Suspense>
        <StandingsContent />
      </Suspense>
    </PublicShell>
  );
}

"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import PublicShell from "@/components/public/PublicShell";
import MatchCard from "@/components/public/MatchCard";
import { EmptyState } from "@/components/public/EmptyState";
import { ListSkeleton } from "@/components/public/LoadingSkeleton";
import { PublicResultNotice } from "@/components/public/PublicResultNotice";
import {
  fetchMatches,
  fetchTournaments,
  type MatchKind,
} from "@/lib/public-api";
import { useLanguage, type MessageKey } from "@/components/language/LanguageProvider";

const STATUS_OPTIONS = ["scheduled", "live", "completed", "cancelled"];

/**
 * Public matches (Round 3): exactly two tabs — Tournament matches
 * (default) and Normal (standalone) matches — filtering by the
 * server-side `kind`. The tournament/status selects narrow the
 * active tab further.
 */
function MatchesContent() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const [kind, setKind] = useState<MatchKind>("tournament");
  const [tournamentId, setTournamentId] = useState(
    searchParams.get("tournamentId") ?? ""
  );
  const [status, setStatus] = useState(searchParams.get("status") ?? "");

  const { data: tournamentsResult } = useQuery({
    queryKey: ["public", "tournaments", "for-filter"],
    queryFn: () => fetchTournaments({}),
  });
  const tournaments =
    tournamentsResult?.kind === "ok" ? tournamentsResult.data.tournaments : [];

  const { data: result, isPending } = useQuery({
    queryKey: ["public", "matches", kind, tournamentId, status],
    queryFn: () =>
      fetchMatches({
        kind,
        tournamentId: tournamentId || undefined,
        status: status || undefined,
      }),
  });
  const matches = result?.kind === "ok" ? result.data.matches : [];

  const selectClass =
    "w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm outline-none transition focus:border-gold-400";

  const kindTabs: { key: MatchKind; label: string }[] = [
    { key: "tournament", label: t("matchesTabTournament") },
    { key: "normal", label: t("matchesTabNormal") },
  ];

  return (
    <>
      <h1 className="text-3xl font-extrabold">{t("matches")}</h1>

      <div className="mt-6 flex flex-wrap gap-2" role="tablist">
        {kindTabs.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={kind === item.key}
            onClick={() => setKind(item.key)}
            className={`rounded-full px-5 py-2.5 text-sm font-semibold transition ${
              kind === item.key
                ? "bg-gold-400 text-navy-950"
                : "border border-border bg-card hover:border-gold-400"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <select
          value={tournamentId}
          onChange={(e) => setTournamentId(e.target.value)}
          className={selectClass}
          aria-label={t("tournament")}
        >
          <option value="">
            {t("tournaments")} — {t("allStatuses")}
          </option>
          {tournaments.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className={selectClass}
          aria-label={t("status")}
        >
          <option value="">{t("allStatuses")}</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {t(`status_${s}` as MessageKey)}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-6">
        <PublicResultNotice result={result} />
      </div>

      <div className="mt-6">
        {isPending ? (
          <ListSkeleton rows={4} />
        ) : matches.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2">
            {matches.map((match) => (
              <MatchCard key={match.id} match={match} />
            ))}
          </div>
        ) : result?.kind === "ok" ? (
          <EmptyState message={t("emptyMatches")} />
        ) : null}
      </div>
    </>
  );
}

export default function MatchesPage() {
  return (
    <PublicShell>
      <Suspense>
        <MatchesContent />
      </Suspense>
    </PublicShell>
  );
}

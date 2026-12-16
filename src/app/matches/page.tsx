"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import PublicShell from "@/components/public/PublicShell";
import { Stagger, StaggerItem } from "@/components/motion/Reveal";
import { PageHeader } from "@/components/public/PublicUi";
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


  const kindTabs: { key: MatchKind; label: string }[] = [
    { key: "tournament", label: t("matchesTabTournament") },
    { key: "normal", label: t("matchesTabNormal") },
  ];

  return (
    <>
      <PageHeader icon="calendar" title={t("matches")} />

      <div className="mt-6 flex flex-wrap gap-2" role="tablist">
        {kindTabs.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={kind === item.key}
            onClick={() => setKind(item.key)}
            className={`rpl-chip ${kind === item.key ? "rpl-chip-active" : ""}`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="rpl-card mt-4 grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
        <select
          value={tournamentId}
          onChange={(e) => setTournamentId(e.target.value)}
          className="rpl-select"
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
          className="rpl-select"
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

      <div className="mt-6 empty:hidden">
        <PublicResultNotice result={result} />
      </div>

      <div className="mt-6">
        {isPending ? (
          <ListSkeleton rows={4} className="grid gap-4 sm:gap-5 md:grid-cols-2" />
        ) : matches.length > 0 ? (
          <Stagger className="grid gap-4 sm:gap-5 md:grid-cols-2">
            {matches.map((match, i) =>
              i < 12 ? (
                <StaggerItem key={match.id} className="h-full">
                  <MatchCard match={match} />
                </StaggerItem>
              ) : (
                <div key={match.id} className="h-full">
                  <MatchCard match={match} />
                </div>
              ),
            )}
          </Stagger>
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

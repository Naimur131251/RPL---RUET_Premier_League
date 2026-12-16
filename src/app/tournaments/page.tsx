"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import RplIcon from "@/components/icons/RplIcon";
import { Stagger, StaggerItem } from "@/components/motion/Reveal";
import { PageHeader } from "@/components/public/PublicUi";
import PublicShell from "@/components/public/PublicShell";
import TournamentCard from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { ListSkeleton } from "@/components/public/LoadingSkeleton";
import { PublicResultNotice } from "@/components/public/PublicResultNotice";
import { fetchTournaments } from "@/lib/public-api";
import { useLanguage, type MessageKey } from "@/components/language/LanguageProvider";

const STATUS_OPTIONS = [
  "published",
  "registration_open",
  "registration_closed",
  "completed",
];

function TournamentsContent() {
  const { t } = useLanguage();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");

  const { data: allResult } = useQuery({
    queryKey: ["public", "tournaments", "all"],
    queryFn: () => fetchTournaments({}),
    staleTime: 0,
  });
  const categories = useMemo(() => {
    if (allResult?.kind !== "ok") return [];
    return [
      ...new Set(
        allResult.data.tournaments
          .map((x) => x.category)
          .filter((c): c is string => Boolean(c))
      ),
    ];
  }, [allResult]);

  const { data: result, isPending } = useQuery({
    queryKey: ["public", "tournaments", q, status, category],
    queryFn: () =>
      fetchTournaments({
        q: q || undefined,
        status: status || undefined,
        category: category || undefined,
      }),
    staleTime: 0,
  });
  const tournaments = result?.kind === "ok" ? result.data.tournaments : [];


  return (
    <>
      <PageHeader icon="trophy" title={t("tournaments")} />

      <div className="rpl-card mt-6 grid gap-3 p-4 sm:grid-cols-3 sm:p-5">
        <label className="relative block">
          <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground">
            <RplIcon name="search" size={18} />
          </span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("searchTournaments")}
            className="rpl-input pl-11"
            aria-label={t("search")}
          />
        </label>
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
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rpl-select"
          aria-label={t("category")}
        >
          <option value="">{t("allCategories")}</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-6 empty:hidden">
        <PublicResultNotice result={result} />
      </div>

      <div className="mt-6">
        {isPending ? (
          <ListSkeleton rows={6} />
        ) : tournaments.length > 0 ? (
          <Stagger className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {tournaments.map((tournament, i) =>
              i < 12 ? (
                <StaggerItem key={tournament.id} className="h-full">
                  <TournamentCard tournament={tournament} />
                </StaggerItem>
              ) : (
                <div key={tournament.id} className="h-full">
                  <TournamentCard tournament={tournament} />
                </div>
              ),
            )}
          </Stagger>
        ) : result?.kind === "ok" ? (
          <EmptyState message={t("emptyTournaments")} />
        ) : null}
      </div>
    </>
  );
}

export default function TournamentsPage() {
  return (
    <PublicShell>
      <TournamentsContent />
    </PublicShell>
  );
}

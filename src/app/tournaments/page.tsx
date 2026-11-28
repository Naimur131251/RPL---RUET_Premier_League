"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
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
  });
  const tournaments = result?.kind === "ok" ? result.data.tournaments : [];

  const inputClass =
    "w-full rounded-xl border border-border bg-card px-4 py-2.5 text-sm outline-none transition focus:border-gold-400";

  return (
    <>
      <h1 className="text-3xl font-extrabold">{t("tournaments")}</h1>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <label className="relative block">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("searchTournaments")}
            className={`${inputClass} pl-10`}
            aria-label={t("search")}
          />
        </label>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className={inputClass}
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
          className={inputClass}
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

      <div className="mt-6">
        <PublicResultNotice result={result} />
      </div>

      <div className="mt-6">
        {isPending ? (
          <ListSkeleton rows={6} />
        ) : tournaments.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tournaments.map((tournament) => (
              <TournamentCard key={tournament.id} tournament={tournament} />
            ))}
          </div>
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

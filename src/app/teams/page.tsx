"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import PublicShell from "@/components/public/PublicShell";
import TeamCard from "@/components/public/TeamCard";
import { EmptyState } from "@/components/public/EmptyState";
import { ListSkeleton } from "@/components/public/LoadingSkeleton";
import { PublicResultNotice } from "@/components/public/PublicResultNotice";
import { fetchTeams } from "@/lib/public-api";
import { useLanguage } from "@/components/language/LanguageProvider";

function TeamsContent() {
  const { t } = useLanguage();
  const [q, setQ] = useState("");

  const { data: result, isPending } = useQuery({
    queryKey: ["public", "teams", q],
    queryFn: () => fetchTeams({ q: q || undefined }),
  });
  const teams = result?.kind === "ok" ? result.data.teams : [];

  return (
    <>
      <h1 className="text-3xl font-extrabold">{t("teams")}</h1>

      <label className="relative mt-6 block max-w-md">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("searchTeams")}
          aria-label={t("search")}
          className="w-full rounded-xl border border-border bg-card py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-gold-400"
        />
      </label>

      <div className="mt-6">
        <PublicResultNotice result={result} />
      </div>

      <div className="mt-6">
        {isPending ? (
          <ListSkeleton rows={6} />
        ) : teams.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {teams.map((team) => (
              <TeamCard key={team.id} team={team} />
            ))}
          </div>
        ) : result?.kind === "ok" ? (
          <EmptyState message={t("emptyTeams")} />
        ) : null}
      </div>
    </>
  );
}

export default function TeamsPage() {
  return (
    <PublicShell>
      <TeamsContent />
    </PublicShell>
  );
}

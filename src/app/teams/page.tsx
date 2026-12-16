"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import RplIcon from "@/components/icons/RplIcon";
import { Stagger, StaggerItem } from "@/components/motion/Reveal";
import { PageHeader } from "@/components/public/PublicUi";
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
    staleTime: 0,
  });
  const teams = result?.kind === "ok" ? result.data.teams : [];

  return (
    <>
      <PageHeader icon="shield" title={t("teams")} />

      <label className="rpl-card relative mt-6 block max-w-xl p-4 sm:p-5">
        <span className="pointer-events-none absolute top-1/2 left-7 -translate-y-1/2 text-muted-foreground sm:left-8">
          <RplIcon name="search" size={18} />
        </span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("searchTeams")}
          aria-label={t("search")}
          className="rpl-input pl-11"
        />
      </label>

      <div className="mt-6 empty:hidden">
        <PublicResultNotice result={result} />
      </div>

      <div className="mt-6">
        {isPending ? (
          <ListSkeleton rows={6} />
        ) : teams.length > 0 ? (
          <Stagger className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {teams.map((team, i) =>
              i < 12 ? (
                <StaggerItem key={team.id} className="h-full">
                  <TeamCard team={team} />
                </StaggerItem>
              ) : (
                <div key={team.id} className="h-full">
                  <TeamCard team={team} />
                </div>
              ),
            )}
          </Stagger>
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

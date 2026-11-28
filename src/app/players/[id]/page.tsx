"use client";

import { Suspense, use, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import PublicShell from "@/components/public/PublicShell";
import { NotFoundState } from "@/components/public/EmptyState";
import { DetailSkeleton } from "@/components/public/LoadingSkeleton";
import {
  PublicResultNotice,
  SectionShell,
} from "@/components/public/PublicResultNotice";
import {
  PlayerBadges,
  PlayerStatsTables,
  RecentFormList,
} from "@/components/public/PlayerStatsSections";
import { fetchPlayerStats } from "@/lib/public-api";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";

/**
 * Public player profile: header (photo, nickname, styles, jersey,
 * team, captain badge) + Overview (badges + recent form) and Stats
 * (batting / bowling / fielding) tabs, all from verified scorecards.
 */
function PlayerProfileContent({ id }: { id: string }) {
  const { t } = useLanguage();
  // Keys added with the player-profile feature; pending merge into messages/*.json.
  const tx = (key: string) => t(key as MessageKey);
  const [tab, setTab] = useState<"overview" | "stats">("overview");

  const { data: result, isPending } = useQuery({
    queryKey: ["public", "player-stats", id],
    queryFn: () => fetchPlayerStats(id),
  });

  if (isPending) return <DetailSkeleton />;
  if (result?.kind === "not_found") return <NotFoundState />;
  if (!result || result.kind !== "ok") {
    return <PublicResultNotice result={result} />;
  }

  const stats = result.data;
  const player = stats.player;

  const facts: { label: string; value: string }[] = [
    ...(player.nickname
      ? [{ label: tx("nickname"), value: player.nickname }]
      : []),
    ...(player.position
      ? [{ label: t("position"), value: player.position }]
      : []),
    ...(player.battingStyle
      ? [{ label: tx("battingStyle"), value: player.battingStyle }]
      : []),
    ...(player.bowlingStyle
      ? [{ label: tx("bowlingStyle"), value: player.bowlingStyle }]
      : []),
    ...(player.jerseyNumber != null && player.jerseyNumber !== ""
      ? [{ label: tx("jerseyNumber"), value: `#${player.jerseyNumber}` }]
      : []),
  ];

  const tabClass = (active: boolean) =>
    `rounded-full px-5 py-2 text-sm font-semibold transition ${
      active
        ? "bg-crimson-600 text-white"
        : "border border-border hover:border-gold-400"
    }`;

  return (
    <>
      <div className="flex flex-wrap items-center gap-5 rounded-3xl border border-border bg-card p-6 shadow">
        {player.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={player.image}
            alt={player.name ?? ""}
            className="h-24 w-24 rounded-full object-cover"
          />
        ) : (
          <span className="flex h-24 w-24 items-center justify-center rounded-full bg-navy-900 text-2xl font-bold text-gold-400">
            {(player.name ?? "?").slice(0, 2).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-2.5 text-3xl font-extrabold">
            {player.name ?? "—"}
            {player.isCaptain && (
              <span className="rounded-full bg-gold-400 px-2 py-0.5 text-xs font-bold text-navy-950">
                (C) {t("captain")}
              </span>
            )}
          </h1>
          {player.teamId && (
            <Link
              href={`/teams/${player.teamId}`}
              className="mt-1.5 flex items-center gap-2 font-medium text-muted-foreground hover:text-gold-500"
            >
              {player.teamLogoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={player.teamLogoUrl}
                  alt={player.teamName ?? ""}
                  className="h-6 w-6 rounded-md object-cover"
                />
              ) : null}
              {player.teamName ?? "—"}
            </Link>
          )}
          {facts.length > 0 && (
            <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 text-sm">
              {facts.map((fact) => (
                <div key={fact.label} className="flex gap-1.5">
                  <dt className="text-muted-foreground">{fact.label}:</dt>
                  <dd className="font-semibold">{fact.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </div>

      <div className="mt-6 flex gap-2" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "overview"}
          onClick={() => setTab("overview")}
          className={tabClass(tab === "overview")}
        >
          {t("overview")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "stats"}
          onClick={() => setTab("stats")}
          className={tabClass(tab === "stats")}
        >
          {tx("statsTab")}
        </button>
      </div>

      {tab === "overview" ? (
        <>
          <SectionShell title={tx("badges")}>
            <PlayerBadges stats={stats} />
          </SectionShell>
          <SectionShell title={tx("recentForm")}>
            <RecentFormList stats={stats} />
          </SectionShell>
        </>
      ) : (
        <div className="mt-8">
          <PlayerStatsTables stats={stats} />
        </div>
      )}
    </>
  );
}

function ParamsContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <PlayerProfileContent id={id} />;
}

export default function PlayerProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <PublicShell>
      <Suspense fallback={<DetailSkeleton />}>
        <ParamsContent params={params} />
      </Suspense>
    </PublicShell>
  );
}

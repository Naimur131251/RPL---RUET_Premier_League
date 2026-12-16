"use client";

import { Suspense, use, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import PublicShell from "@/components/public/PublicShell";
import RplIcon from "@/components/icons/RplIcon";
import { Reveal } from "@/components/motion/Reveal";
import { CaptainBadge } from "@/components/public/PublicUi";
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
    `rpl-chip ${active ? "rpl-chip-active" : ""}`;

  return (
    <>
      <Reveal>
        <div className="rpl-card flex flex-wrap items-center gap-5 p-5 sm:p-6 lg:p-8">
        {player.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={player.image}
            alt={player.name ?? ""}
            className="h-24 w-24 shrink-0 rounded-3xl border border-border object-cover sm:h-28 sm:w-28"
          />
        ) : (
          <span className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-navy-900 text-2xl font-black text-gold-400 ring-1 ring-navy-700 sm:h-28 sm:w-28">
            {(player.name ?? "?").slice(0, 2).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-2.5">
            <span className="rpl-title wrap-break-words">
              {player.name ?? "—"}
            </span>
            {player.isCaptain && <CaptainBadge label={t("captain")} />}
          </h1>
          {player.teamId && (
            <Link
              href={`/teams/${player.teamId}`}
              className="mt-1 inline-flex min-h-11 items-center gap-2 font-semibold text-muted-foreground hover:text-crimson-600 dark:hover:text-gold-400"
            >
              {player.teamLogoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={player.teamLogoUrl}
                  alt={player.teamName ?? ""}
                  className="h-7 w-7 shrink-0 rounded-lg border border-border object-cover"
                />
              ) : (
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-gold-400 ring-1 ring-navy-700">
                  <RplIcon name="shield" size={16} />
                </span>
              )}
              {player.teamName ?? "—"}
            </Link>
          )}
          {facts.length > 0 && (
            <dl className="mt-2 flex flex-wrap gap-2 text-sm">
              {facts.map((fact) => (
                <div key={fact.label} className="flex items-center gap-1.5 rounded-full border border-border bg-muted/60 px-3 py-1.5">
                  <dt className="text-xs font-semibold text-muted-foreground">{fact.label}:</dt>
                  <dd className="font-bold">{fact.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        </div>
      </Reveal>

      <div className="mt-6 flex flex-wrap gap-2" role="tablist">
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
        <div className="rpl-section">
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

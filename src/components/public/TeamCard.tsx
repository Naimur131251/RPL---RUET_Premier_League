"use client";

import Link from "next/link";
import type { PublicTeamListItem } from "@/lib/public-api";
import { useLanguage } from "@/components/language/LanguageProvider";
import RplIcon from "@/components/icons/RplIcon";

export default function TeamCard({ team }: { team: PublicTeamListItem }) {
  const { t } = useLanguage();

  return (
    <Link
      href={`/teams/${team.id}`}
      className="rpl-card rpl-card-hover group flex h-full flex-col p-5 sm:p-6"
    >
      <div className="flex min-w-0 items-center gap-4">
        {team.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={team.logoUrl}
            alt={team.name ?? ""}
            className="h-14 w-14 shrink-0 rounded-2xl border border-border object-cover"
          />
        ) : (
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-navy-900 text-gold-400 ring-1 ring-navy-700">
            <RplIcon name="shield" size={22} />
          </span>
        )}
        <div className="min-w-0">
          <h3 className="text-lg leading-snug font-extrabold wrap-break-words transition-colors group-hover:text-crimson-600 dark:group-hover:text-gold-400">
            {team.name}
          </h3>
          {team.captainName && (
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
              <span className="shrink-0">
                <RplIcon name="user" size={16} />
              </span>
              <span className="min-w-0 truncate">
                {t("captain")}: {team.captainName}
              </span>
            </p>
          )}
        </div>
        <span className="ml-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground transition-colors group-hover:border-gold-400 group-hover:bg-gold-400 group-hover:text-navy-950">
          <RplIcon name="arrowRight" size={16} />
        </span>
      </div>
      {team.description && (
        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          {team.description}
        </p>
      )}
      <p className="mt-auto flex items-center gap-2 pt-4 text-sm font-semibold">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-crimson-600/10 text-crimson-600 dark:text-crimson-500">
          <RplIcon name="users" size={16} />
        </span>
        <span className="tabular-nums">
          {t("players")}: {team.playerCount}
        </span>
      </p>
    </Link>
  );
}

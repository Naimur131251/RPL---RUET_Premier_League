"use client";

import Link from "next/link";
import { Shield, User, Users } from "lucide-react";
import type { PublicTeamListItem } from "@/lib/public-api";
import { useLanguage } from "@/components/language/LanguageProvider";

export default function TeamCard({ team }: { team: PublicTeamListItem }) {
  const { t } = useLanguage();

  return (
    <Link
      href={`/teams/${team.id}`}
      className="group flex flex-col rounded-2xl border border-border bg-card p-5 shadow transition hover:border-gold-400"
    >
      <div className="flex items-center gap-4">
        {team.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={team.logoUrl}
            alt={team.name ?? ""}
            className="h-14 w-14 rounded-xl object-cover"
          />
        ) : (
          <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-navy-900 text-gold-400">
            <Shield className="h-7 w-7" aria-hidden />
          </span>
        )}
        <div>
          <h3 className="text-lg font-bold leading-snug group-hover:text-gold-500">
            {team.name}
          </h3>
          {team.captainName && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <User className="h-4 w-4" aria-hidden />
              {t("captain")}: {team.captainName}
            </p>
          )}
        </div>
      </div>
      {team.description && (
        <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">
          {team.description}
        </p>
      )}
      <p className="mt-4 flex items-center gap-2 text-sm font-medium">
        <Users className="h-4 w-4 text-crimson-500" aria-hidden />
        {t("players")}: {team.playerCount}
      </p>
    </Link>
  );
}

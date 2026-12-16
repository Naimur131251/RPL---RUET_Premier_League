"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import RplIcon from "@/components/icons/RplIcon";
import { Stagger, StaggerItem } from "@/components/motion/Reveal";
import { PageHeader } from "@/components/public/PublicUi";
import PublicShell from "@/components/public/PublicShell";
import { EmptyState } from "@/components/public/EmptyState";
import { TableSkeleton } from "@/components/public/LoadingSkeleton";
import { PublicResultNotice } from "@/components/public/PublicResultNotice";
import { fetchAnnouncements } from "@/lib/public-api";
import { useLanguage } from "@/components/language/LanguageProvider";
import { formatDate } from "@/components/public/public-utils";

function AnnouncementsContent() {
  const { t, lang } = useLanguage();
  const [openId, setOpenId] = useState<string | null>(null);

  const { data: result, isPending } = useQuery({
    queryKey: ["public", "announcements"],
    queryFn: fetchAnnouncements,
  });
  const announcements = result?.kind === "ok" ? result.data.announcements : [];

  return (
    <>
      <PageHeader icon="news" title={t("news")} />

      <div className="mt-6 empty:hidden">
        <PublicResultNotice result={result} />
      </div>

      <div className="mt-6">
        {isPending ? (
          <TableSkeleton rows={4} />
        ) : announcements.length > 0 ? (
          <Stagger className="space-y-3">
          {announcements.map((a, i) => {
            const open = openId === a.id;
            const card = (
              <article
                className={`rpl-card overflow-hidden ${open ? "border-gold-400/60" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : a.id)}
                  aria-expanded={open}
                  className="flex min-h-11 w-full items-start justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-muted/60 sm:px-6 sm:py-5"
                >
                  <span>
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="rpl-badge rpl-badge-crimson">
                        <RplIcon name="megaphone" size={16} />
                        {a.category ?? t("announcements")}
                      </span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {formatDate(a.publishDate, lang)}
                      </span>
                    </span>
                    <span className="mt-2.5 block text-lg leading-snug font-extrabold wrap-break-word">
                      {a.title}
                    </span>
                    {!open && (
                      <span className="mt-1.5 line-clamp-2 block text-sm leading-relaxed text-muted-foreground">
                        {a.content}
                      </span>
                    )}
                  </span>
                  <span
                    className={`mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground transition-transform duration-200 ${open ? "rotate-180" : ""}`}
                    aria-hidden
                  >
                    <RplIcon name="chevronDown" size={18} />
                  </span>
                </button>
                {open && (
                  <div className="border-t border-border bg-muted/40 px-5 py-4 sm:px-6 sm:py-5">
                    <p className="whitespace-pre-line text-sm leading-relaxed">
                      {a.content}
                    </p>
                  </div>
                )}
              </article>
            );
            return i < 12 ? (
              <StaggerItem key={a.id}>{card}</StaggerItem>
            ) : (
              <div key={a.id}>{card}</div>
            );
          })}
          </Stagger>
        ) : result?.kind === "ok" ? (
          <EmptyState message={t("emptyAnnouncements")} />
        ) : null}
      </div>
    </>
  );
}

export default function AnnouncementsPage() {
  return (
    <PublicShell>
      <AnnouncementsContent />
    </PublicShell>
  );
}

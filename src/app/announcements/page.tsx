"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Megaphone } from "lucide-react";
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
      <h1 className="text-3xl font-extrabold">{t("news")}</h1>

      <div className="mt-6">
        <PublicResultNotice result={result} />
      </div>

      <div className="mt-6 space-y-3">
        {isPending ? (
          <TableSkeleton rows={4} />
        ) : announcements.length > 0 ? (
          announcements.map((a) => {
            const open = openId === a.id;
            return (
              <article
                key={a.id}
                className="rounded-2xl border border-border bg-card shadow"
              >
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : a.id)}
                  aria-expanded={open}
                  className="flex w-full items-start justify-between gap-3 px-5 py-4 text-left"
                >
                  <span>
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="flex items-center gap-1.5 rounded-full bg-crimson-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                        <Megaphone className="h-3.5 w-3.5" aria-hidden />
                        {a.category ?? t("announcements")}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatDate(a.publishDate, lang)}
                      </span>
                    </span>
                    <span className="mt-2 block text-lg font-bold leading-snug">
                      {a.title}
                    </span>
                    {!open && (
                      <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">
                        {a.content}
                      </span>
                    )}
                  </span>
                  <ChevronDown
                    className={`mt-1 h-5 w-5 shrink-0 transition ${open ? "rotate-180" : ""}`}
                    aria-hidden
                  />
                </button>
                {open && (
                  <div className="border-t border-border px-5 py-4">
                    <p className="whitespace-pre-line text-sm leading-relaxed">
                      {a.content}
                    </p>
                  </div>
                )}
              </article>
            );
          })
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

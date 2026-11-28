"use client";

import { WifiOff } from "lucide-react";
import { useLanguage } from "@/components/language/LanguageProvider";

/**
 * Phase 11 — the offline fallback page. The service worker
 * precaches /offline and serves it when a navigation fails with no
 * cached page available. Branded navy, bilingual via the dictionary
 * (the LanguageProvider still runs offline — the choice is local).
 */
export default function OfflinePage() {
  const { t } = useLanguage();
  return (
    <main className="flex flex-1 items-center justify-center bg-navy-950 px-6 py-16 text-white">
      <div className="flex max-w-sm flex-col items-center text-center">
        <p className="text-4xl font-extrabold tracking-tight text-gold-400">
          RPL
        </p>
        <WifiOff className="mt-8 h-10 w-10 text-slate-300" aria-hidden />
        <h1 className="mt-4 text-xl font-bold">{t("offlineTitle")}</h1>
        <p className="mt-2 text-sm text-slate-300">{t("offlineBody")}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500"
        >
          {t("offlineRetry")}
        </button>
      </div>
    </main>
  );
}

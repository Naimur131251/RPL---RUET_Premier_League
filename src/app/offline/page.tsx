"use client";

import RplIcon from "@/components/icons/RplIcon";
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
    <main className="flex flex-1 items-center justify-center bg-navy-950 px-4 pt-16 pb-[calc(4rem+env(safe-area-inset-bottom))] text-white">
      <div className="rpl-hero flex w-full max-w-md flex-col items-center px-6 py-10 text-center sm:px-10">
        <div className="rpl-accent-rule absolute inset-x-0 top-0" aria-hidden />
        <p className="text-4xl font-extrabold tracking-tight text-gold-400">
          RPL
        </p>
        <span className="mt-8 flex h-16 w-16 items-center justify-center rounded-3xl border border-white/15 bg-white/5 text-gold-400">
          <RplIcon name="wifiOff" size={32} />
        </span>
        <h1 className="mt-5 text-xl leading-snug font-extrabold sm:text-2xl">{t("offlineTitle")}</h1>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-white/75 sm:text-base">{t("offlineBody")}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rpl-btn rpl-btn-primary rpl-btn-lg mt-7"
        >
          {t("offlineRetry")}
        </button>
      </div>
    </main>
  );
}

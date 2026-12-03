"use client";

import { Languages } from "lucide-react";
import { useLanguage, type Language } from "./LanguageProvider";

/**
 * Compact BN/EN switch. Local state always updates immediately; an
 * optional onToggle callback lets containers (e.g. SettingsPanel)
 * also persist the choice to the server.
 */
export default function LanguageToggle({
  onToggle,
}: {
  onToggle?: (lang: Language) => void;
}) {
  const { lang, setLang, t } = useLanguage();

  function choose(next: Language) {
    setLang(next);
    onToggle?.(next);
  }

  return (
    <div
      className="flex items-center gap-1 rounded-full border border-border p-1"
      role="group"
      aria-label={t("language")}
    >
      <Languages className="ml-1.5 h-4 w-4 text-muted-foreground" aria-hidden />
      <button
        type="button"
        onClick={() => choose("bn")}
        aria-pressed={lang === "bn"}
        className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
          lang === "bn"
            ? "bg-gold-400 text-navy-950"
            : "text-muted-foreground hover:bg-navy-900 hover:text-white"
        }`}
      >
        {t("bangla")}
      </button>
      <button
        type="button"
        onClick={() => choose("en")}
        aria-pressed={lang === "en"}
        className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
          lang === "en"
            ? "bg-gold-400 text-navy-950"
            : "text-muted-foreground hover:bg-navy-900 hover:text-white"
        }`}
      >
        {t("english")}
      </button>
    </div>
  );
}

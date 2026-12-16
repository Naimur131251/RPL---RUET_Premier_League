"use client";

import RplIcon from "@/components/icons/RplIcon";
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
      className="flex shrink-0 items-center gap-1 rounded-full border border-chrome-border p-1"
      role="group"
      aria-label={t("language")}
    >
      <span className="ml-1.5 shrink-0 text-chrome-muted"><RplIcon name="languages" size={16} /></span>
      <button
        type="button"
        onClick={() => choose("bn")}
        aria-pressed={lang === "bn"}
        className={`min-h-9 shrink-0 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold transition active:scale-95 ${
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
        className={`min-h-9 shrink-0 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold transition active:scale-95 ${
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

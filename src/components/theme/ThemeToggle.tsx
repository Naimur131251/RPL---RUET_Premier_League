"use client";

import RplIcon from "@/components/icons/RplIcon";
import { useTheme, type Theme } from "./ThemeProvider";
import { useLanguage } from "@/components/language/LanguageProvider";

/**
 * Compact dark/light toggle for page headers. Local state always
 * updates immediately; an optional onToggle callback lets containers
 * (e.g. SettingsPanel) also persist the choice to the server.
 */
export default function ThemeToggle({
  onToggle,
}: {
  onToggle?: (theme: Theme) => void;
}) {
  const { theme, toggleTheme } = useTheme();
  const { t } = useLanguage();

  function handleClick() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    toggleTheme();
    onToggle?.(next);
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-chrome-border px-4 text-sm font-semibold text-chrome-foreground transition hover:border-crimson-500 hover:bg-crimson-500 hover:text-white active:scale-95"
      aria-label={t("theme")}
    >
      {theme === "dark" ? (
        <>
          <RplIcon name="sun" size={18} />
          {t("light")}
        </>
      ) : (
        <>
          <RplIcon name="moon" size={18} />
          {t("dark")}
        </>
      )}
    </button>
  );
}

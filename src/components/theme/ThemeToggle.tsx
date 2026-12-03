"use client";

import { Moon, Sun } from "lucide-react";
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
      className="flex items-center gap-2 rounded-full px-7 py-2 text-sm font-semibold text-foreground transition hover:bg-crimson-500 hover:text-white"
      aria-label={t("theme")}
    >
      {theme === "dark" ? (
        <>
          <Sun className="h-4 w-4" aria-hidden />
          {t("light")}
        </>
      ) : (
        <>
          <Moon className="h-4 w-4" aria-hidden />
          {t("dark")}
        </>
      )}
    </button>
  );
}

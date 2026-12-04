"use client";

import { Download } from "lucide-react";
import { useLanguage } from "@/components/language/LanguageProvider";
import { useInstallPrompt } from "./useInstallPrompt";

/**
 * Always-visible Install button for the public header. It renders only
 * while the browser actually offers an install (the shared
 * useInstallPrompt store holds a captured beforeinstallprompt event);
 * once the app is installed — or on browsers that never offer one,
 * like iOS Safari — it stays hidden instead of showing a dead button.
 * On small screens it collapses to the download icon alone.
 */
export default function InstallAppButton() {
  const { t } = useLanguage();
  const { canInstall, install } = useInstallPrompt();

  if (!canInstall) return null;

  return (
    <button
      type="button"
      onClick={() => void install()}
      aria-label={t("installButton")}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-crimson-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-crimson-500"
    >
      <Download className="h-4 w-4" aria-hidden />
      <span className="hidden sm:inline">{t("installButton")}</span>
    </button>
  );
}

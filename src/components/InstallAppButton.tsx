"use client";

import RplIcon from "@/components/icons/RplIcon";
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
      className="rpl-btn rpl-btn-primary px-3.5"
    >
      <RplIcon name="download" size={18} />
      <span className="install-label hidden sm:inline">{t("installButton")}</span>
    </button>
  );
}

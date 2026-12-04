"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Download, X } from "lucide-react";
import { useLanguage } from "@/components/language/LanguageProvider";
import { useInstallPrompt } from "./useInstallPrompt";

/**
 * Phase 11 — PWA install banner (mounted in the dashboard shell and
 * on public pages via the public shell).
 *
 * Shows a dismissible banner with an Install button while the browser
 * offers an install — the captured `beforeinstallprompt` event lives
 * in the shared useInstallPrompt store, which the header's install
 * button uses too. Dismissal is remembered in localStorage
 * ("rpl-install-dismissed") — a plain UI preference, like the
 * theme/language choices; it also hides permanently once the
 * `appinstalled` event fires. Browsers that never fire
 * beforeinstallprompt (e.g. iOS Safari) simply never see the banner.
 * Dismissing hides only this banner — the prompt itself stays
 * available to the header install button.
 */

const DISMISS_KEY = "rpl-install-dismissed";
const DISMISS_EVENT = "rpl-install-dismissed-changed";

/**
 * The dismissal flag lives in localStorage; it is read through
 * useSyncExternalStore (the codebase idiom — see ThemeProvider) so
 * there is no hydration mismatch: the server snapshot is "dismissed"
 * and the banner only appears once the client snapshot, the prompt
 * event and a non-dismissed flag all line up.
 */
function subscribeDismissed(onChange: () => void) {
  window.addEventListener(DISMISS_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(DISMISS_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function markDismissed() {
  try {
    window.localStorage.setItem(DISMISS_KEY, "1");
  } catch {
    // Storage unavailable — the banner simply stays available.
  }
  window.dispatchEvent(new Event(DISMISS_EVENT));
}

export default function InstallPrompt() {
  const { t } = useLanguage();
  const { canInstall, install: promptInstall } = useInstallPrompt();
  const dismissed = useSyncExternalStore(
    subscribeDismissed,
    () => window.localStorage.getItem(DISMISS_KEY) === "1",
    () => true,
  );

  useEffect(() => {
    const onInstalled = () => markDismissed();
    window.addEventListener("appinstalled", onInstalled);
    return () => window.removeEventListener("appinstalled", onInstalled);
  }, []);

  if (!canInstall || dismissed) return null;

  const dismiss = () => {
    markDismissed();
  };

  const install = async () => {
    const outcome = await promptInstall();
    if (outcome === "dismissed") {
      dismiss();
    }
  };

  return (
    <div className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-md rounded-2xl border border-white/10 bg-navy-950 p-4 text-white shadow-2xl md:bottom-6">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-400 font-extrabold text-navy-950">
          R
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">{t("installTitle")}</p>
          <p className="mt-0.5 text-sm text-slate-300">{t("installBody")}</p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => void install()}
              className="inline-flex items-center gap-2 rounded-full bg-crimson-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-crimson-500"
            >
              <Download className="h-4 w-4" aria-hidden />
              {t("installButton")}
            </button>
            <button
              type="button"
              onClick={dismiss}
              className="rounded-full border border-white/20 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-navy-900"
            >
              {t("installDismiss")}
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label={t("installDismiss")}
          className="shrink-0 rounded-full p-1 text-slate-300 transition hover:bg-navy-900 hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

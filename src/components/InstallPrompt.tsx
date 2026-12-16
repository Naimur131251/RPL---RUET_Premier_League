"use client";

import { useEffect, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import RplIcon from "@/components/icons/RplIcon";
import { popIn } from "@/components/motion/motion";
import { useLanguage } from "@/components/language/LanguageProvider";
import { useInstallPrompt } from "./useInstallPrompt";
import Icon from "../../public/icons/apple-touch-icon.png";
import Image from "next/image";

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

  const visible = canInstall && !dismissed;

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
    <AnimatePresence>
      {visible && (
    <motion.div
      key="install-prompt"
      variants={popIn}
      initial="hidden"
      animate="visible"
      exit="exit"
      className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-md origin-bottom rounded-[24px] border border-navy-700 bg-navy-950 p-4 text-white shadow-[var(--shadow-pop)] sm:inset-x-4 xl:bottom-6"
    >
      <div className="flex items-start gap-3">
        <Image
          src={Icon}
          alt="Logo"
          width={50}
          height={50}
          className="shrink-0 rounded-2xl ring-1 ring-white/15"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold leading-snug">{t("installTitle")}</p>
          <p className="mt-1 text-sm leading-relaxed text-white/70">{t("installBody")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void install()}
              className="rpl-btn rpl-btn-primary px-4"
            >
              <RplIcon name="download" size={18} />
              {t("installButton")}
            </button>
            <button
              type="button"
              onClick={dismiss}
              className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border border-white/25 px-4 text-sm font-semibold text-white/85 transition hover:bg-navy-800 hover:text-white active:scale-95"
            >
              {t("installDismiss")}
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label={t("installDismiss")}
          className="rpl-icon-btn -mr-1 -mt-1 shrink-0 text-white/70 transition hover:bg-navy-800 hover:text-white"
        >
          <RplIcon name="close" size={18} />
        </button>
      </div>
    </motion.div>
      )}
    </AnimatePresence>
  );
}

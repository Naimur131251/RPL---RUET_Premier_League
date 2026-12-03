"use client";

import { useEffect, useState } from "react";
import ThemeToggle from "@/components/theme/ThemeToggle";
import LanguageToggle from "@/components/language/LanguageToggle";
import AccountSettings from "@/components/settings/AccountSettings";
import { useLanguage } from "@/components/language/LanguageProvider";
import { patchPreferences } from "@/lib/api";
import { setChatIconLocal, useChatIconVisible } from "@/lib/chat-icon-pref";
import {
  getPushState,
  subscribeToPush,
  unsubscribeFromPush,
  type PushState,
} from "@/lib/push-api";
import type { Theme } from "@/components/theme/ThemeProvider";
import type { Language } from "@/components/language/LanguageProvider";

/**
 * Shared settings panel (Phase 4) — used by /settings and every
 * role's settings page. Toggles apply locally at once; when API
 * tokens exist the choice is also PATCHed to the server
 * (best-effort — a failure never breaks the toggle, e.g. in dev
 * without a configured database).
 */
export default function SettingsPanel() {
  const { t } = useLanguage();
  const chatIconOn = useChatIconVisible();
  const [pushState, setPushState] = useState<PushState | null>(null);
  const [pushBusy, setPushBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void getPushState().then((state) => {
      if (!cancelled) setPushState(state);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const pushOn = pushState === "on";

  async function togglePush() {
    if (pushBusy || pushState === null || pushState === "unsupported") return;
    setPushBusy(true);
    try {
      setPushState(
        pushOn ? await unsubscribeFromPush() : await subscribeToPush(),
      );
    } finally {
      setPushBusy(false);
    }
  }

  function persistTheme(theme: Theme) {
    void patchPreferences({ theme });
  }

  function persistLanguage(language: Language) {
    void patchPreferences({ language });
  }

  function toggleChatIcon() {
    const next = !chatIconOn;
    setChatIconLocal(next);
    void patchPreferences({ chatIcon: next });
  }

  return (
    <>
      <section className="mb-5 rounded-2xl border border-border bg-card p-6 text-foreground shadow-sm">
        <h2 className="text-lg font-semibold text-foreground">
          {t("settings")}
        </h2>

        <div className="mt-4 flex flex-col gap-3.5">
          {/* Language */}
          <div className="flex items-center justify-between gap-4 rounded-xl border border-border/60 bg-card-elevated px-4 py-3">
            <span className="text-sm font-medium text-foreground">
              {t("language")}
            </span>
            <span className="[&_div]:border-border">
              <LanguageToggle onToggle={persistLanguage} />
            </span>
          </div>

          {/* Theme */}
          <div className="flex items-center justify-between gap-4 rounded-xl border border-border/60 bg-card-elevated px-4 py-3">
            <span className="text-sm font-medium text-foreground">
              {t("theme")}
            </span>
            <span className="[&_button]:text-foreground [&_div]:border-border [&_div]:bg-slate-200/70 dark:[&_div]:bg-slate-800">
              <ThemeToggle onToggle={persistTheme} />
            </span>
          </div>

          {/* Chat Icon Toggle */}
          <div className="flex items-center justify-between gap-4 rounded-xl border border-border/60 bg-card-elevated px-4 py-3">
            <span className="text-sm font-medium text-foreground">
              {t("chatIcon")}
            </span>
            <span className="flex items-center gap-2.5">
              <span className="text-xs font-medium text-muted-foreground">
                {chatIconOn ? t("on") : t("off")}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={chatIconOn}
                aria-label={t("chatIcon")}
                onClick={toggleChatIcon}
                className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full border border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson-600/50 ${
                  chatIconOn
                    ? "bg-crimson-600"
                    : "bg-slate-300 dark:bg-slate-600/60"
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm ring-1 ring-black/5 transition-all ${
                    chatIconOn ? "left-6" : "left-0.5"
                  }`}
                />
              </button>
            </span>
          </div>

          {/* Push Notifications */}
          <div className="rounded-xl border border-border/60 bg-card-elevated px-4 py-3">
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm font-medium text-foreground">
                {t("pushNotifications")}
              </span>
              <span className="flex items-center gap-2.5">
                <span className="text-xs font-medium text-muted-foreground">
                  {pushOn ? t("on") : t("off")}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={pushOn}
                  aria-label={t("pushNotifications")}
                  onClick={() => void togglePush()}
                  disabled={
                    pushBusy ||
                    pushState === null ||
                    pushState === "unsupported"
                  }
                  className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full border border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson-600/50 disabled:cursor-not-allowed disabled:opacity-50 ${
                    pushOn
                      ? "bg-crimson-600"
                      : "bg-slate-300 dark:bg-slate-600/60"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm ring-1 ring-black/5 transition-all ${
                      pushOn ? "left-6" : "left-0.5"
                    }`}
                  />
                </button>
              </span>
            </div>

            <p className="mt-1.5 text-xs text-muted-foreground">
              {t("pushNotificationsHint")}
            </p>

            {pushState === "unsupported" && (
              <p className="mt-1.5 text-xs font-medium text-amber-600 dark:text-status-amber">
                {t("pushUnsupported")}
              </p>
            )}
            {pushState === "denied" && (
              <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-status-red">
                {t("pushPermissionDenied")}
              </p>
            )}
            {pushState === "not_configured" && (
              <p className="mt-1.5 text-xs font-medium text-amber-600 dark:text-status-amber">
                {t("pushNotConfigured")}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Pack 10 — Account section (change email / phone / PIN). */}
      <AccountSettings />
    </>
  );
}

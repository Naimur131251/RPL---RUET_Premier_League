"use client";

import ThemeToggle from "@/components/theme/ThemeToggle";
import LanguageToggle from "@/components/language/LanguageToggle";
import { useLanguage } from "@/components/language/LanguageProvider";
import { patchPreferences } from "@/lib/api";
import { setChatIconLocal, useChatIconVisible } from "@/lib/chat-icon-pref";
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

  function persistTheme(theme: Theme) {
    void patchPreferences({ theme });
  }

  function persistLanguage(language: Language) {
    void patchPreferences({ language });
  }

  // Chat bubble toggle: applies on this device at once (the bubble
  // listens to the same store) and is PATCHed to the server
  // best-effort, like theme/language. Default is ON.
  function toggleChatIcon() {
    const next = !chatIconOn;
    setChatIconLocal(next);
    void patchPreferences({ chatIcon: next });
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow">
      <h2 className="text-lg font-semibold">{t("settings")}</h2>
      <div className="mt-4 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4 rounded-xl bg-card-elevated px-4 py-3">
          <span className="text-sm font-medium">{t("theme")}</span>
          <ThemeToggle onToggle={persistTheme} />
        </div>
        <div className="flex items-center justify-between gap-4 rounded-xl bg-card-elevated px-4 py-3">
          <span className="text-sm font-medium">{t("language")}</span>
          <span className="[&_div]:border-border">
            <LanguageToggle onToggle={persistLanguage} />
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 rounded-xl bg-card-elevated px-4 py-3">
          <span className="text-sm font-medium">{t("chatIcon")}</span>
          <span className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              {chatIconOn ? t("on") : t("off")}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={chatIconOn}
              aria-label={t("chatIcon")}
              onClick={toggleChatIcon}
              className={`relative h-7 w-12 shrink-0 rounded-full transition ${
                chatIconOn ? "bg-crimson-600" : "bg-slate-500/40"
              }`}
            >
              <span
                className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
                  chatIconOn ? "left-6" : "left-1"
                }`}
              />
            </button>
          </span>
        </div>
      </div>
    </section>
  );
}

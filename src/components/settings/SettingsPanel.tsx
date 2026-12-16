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
import { motion } from "framer-motion";
import RplIcon, { type RplIconName } from "@/components/icons/RplIcon";
import { Reveal } from "@/components/motion/Reveal";
import { springIndicator } from "@/components/motion/motion";
import type { Theme } from "@/components/theme/ThemeProvider";
import type { Language } from "@/components/language/LanguageProvider";

/**
 * Shared settings panel (Phase 4) — used by /settings and every
 * role's settings page. Toggles apply locally at once; when API
 * tokens exist the choice is also PATCHed to the server
 * (best-effort — a failure never breaks the toggle, e.g. in dev
 * without a configured database).
 */
/** 44px-tall switch: the hit area is the button, the pill is centred. */
function SettingsSwitch({
  on,
  label,
  onClick,
  disabled = false,
}: {
  on: boolean;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <span className="flex shrink-0 items-center gap-1">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        onClick={onClick}
        disabled={disabled}
        className="relative h-11 w-14 shrink-0 cursor-pointer rounded-full disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span
          aria-hidden
          className={`absolute inset-x-0 top-1/2 h-7 -translate-y-1/2 rounded-full transition-colors duration-200 ${
            on ? "bg-crimson-600" : "bg-muted-foreground/35"
          }`}
        />
        <motion.span
          aria-hidden
          initial={false}
          animate={{ x: on ? 24 : 0 }}
          transition={springIndicator}
          className="absolute left-1 top-1/2 -mt-3 h-6 w-6 rounded-full bg-white shadow-md ring-1 ring-navy-950/10"
        />
      </button>
    </span>
  );
}

function RowLabel({ icon, children }: { icon: RplIconName; children: string }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-crimson-600/10 text-crimson-600 dark:text-gold-400">
        <RplIcon name={icon} size={18} />
      </span>
      <span className="min-w-0 text-sm font-semibold leading-snug text-foreground">
        {children}
      </span>
    </span>
  );
}

const rowClass =
  "flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border border-border/70 bg-muted/50 px-4 py-3";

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
      <Reveal className="mb-5">
      <section className="rpl-card rpl-card-pad text-foreground">
        <h2 className="rpl-section-title flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-navy-900 text-gold-400 ring-1 ring-inset ring-navy-700">
            <RplIcon name="settings" size={20} />
          </span>
          {t("settings")}
        </h2>

        <div className="mt-5 flex flex-col gap-3">
          {/* Language */}
          <div className={rowClass}>
            <RowLabel icon="languages">{t("language")}</RowLabel>
            <span className="ml-auto shrink-0 [&_div]:border-border">
              <LanguageToggle onToggle={persistLanguage} />
            </span>
          </div>

          {/* Theme */}
          <div className={rowClass}>
            <RowLabel icon="moon">{t("theme")}</RowLabel>
            <span className="ml-auto shrink-0 [&_button]:text-foreground [&_div]:border-border [&_div]:bg-muted">
              <ThemeToggle onToggle={persistTheme} />
            </span>
          </div>

          {/* Chat Icon Toggle */}
          <div className={rowClass}>
            <RowLabel icon="chat">{t("chatIcon")}</RowLabel>
            <span className="ml-auto flex shrink-0 items-center gap-2">
              <span
                className={`text-xs font-bold leading-snug ${
                  chatIconOn
                    ? "text-crimson-600 dark:text-gold-400"
                    : "text-muted-foreground"
                }`}
              >
                {chatIconOn ? t("on") : t("off")}
              </span>
              <SettingsSwitch
                on={chatIconOn}
                label={t("chatIcon")}
                onClick={toggleChatIcon}
              />
            </span>
          </div>

          {/* Push Notifications */}
          <div className="rounded-2xl border border-border/70 bg-muted/50 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
              <RowLabel icon="bell">{t("pushNotifications")}</RowLabel>
              <span className="ml-auto flex shrink-0 items-center gap-2">
                <span
                  className={`text-xs font-bold leading-snug ${
                    pushOn
                      ? "text-crimson-600 dark:text-gold-400"
                      : "text-muted-foreground"
                  }`}
                >
                  {pushOn ? t("on") : t("off")}
                </span>
                <SettingsSwitch
                  on={pushOn}
                  label={t("pushNotifications")}
                  onClick={() => void togglePush()}
                  disabled={
                    pushBusy ||
                    pushState === null ||
                    pushState === "unsupported"
                  }
                />
              </span>
            </div>

            <p className="mt-1 pl-[3.25rem] text-xs leading-relaxed text-muted-foreground max-sm:pl-0">
              {t("pushNotificationsHint")}
            </p>

            {pushState === "unsupported" && (
              <p className="rpl-badge rpl-badge-amber mt-2.5 whitespace-normal text-left leading-snug">
                <RplIcon name="alert" size={16} />
              {t("pushUnsupported")}
              </p>
            )}
            {pushState === "denied" && (
              <p className="rpl-badge rpl-badge-crimson mt-2.5 whitespace-normal text-left leading-snug">
                <RplIcon name="alert" size={16} />
              {t("pushPermissionDenied")}
              </p>
            )}
            {pushState === "not_configured" && (
              <p className="rpl-badge rpl-badge-amber mt-2.5 whitespace-normal text-left leading-snug">
                <RplIcon name="alert" size={16} />
              {t("pushNotConfigured")}
              </p>
            )}
          </div>
        </div>
      </section>
      </Reveal>

      {/* Pack 10 — Account section (change email / phone / PIN). */}
      <AccountSettings />
    </>
  );
}

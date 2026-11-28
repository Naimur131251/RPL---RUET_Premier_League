"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "@/components/theme/ThemeProvider";
import { useLanguage } from "@/components/language/LanguageProvider";
import { fetchPreferences, getAccessToken } from "@/lib/api";

/**
 * Preference sync (Phase 4). Mounted once in the root layout.
 *
 * When API tokens exist (the user completed the Phase 3 exchange),
 * it fetches the server's saved preferences once and applies them —
 * the server value wins over the local one, so a user gets their own
 * theme/language on any device. Without tokens (or without a
 * configured database) it does nothing and local state stays.
 */
export default function PreferencesSync() {
  const { setTheme } = useTheme();
  const { setLang } = useLanguage();
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;
    if (!getAccessToken()) return;
    let cancelled = false;
    fetchPreferences()
      .then((prefs) => {
        if (cancelled || !prefs) return;
        setTheme(prefs.theme);
        setLang(prefs.language);
      })
      .catch(() => {
        // Best-effort: local theme/language remain in effect.
      });
    return () => {
      cancelled = true;
    };
  }, [setTheme, setLang]);

  return null;
}

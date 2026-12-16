"use client";

import { useEffect, useRef } from "react";
import { useTheme, type Theme } from "@/components/theme/ThemeProvider";
import {
  useLanguage,
  type Language,
} from "@/components/language/LanguageProvider";
import { fetchPreferences, getAccessToken, patchPreferences } from "@/lib/api";

const THEME_KEY = "rpl-theme";
const LANGUAGE_KEY = "rpl-language";

function localTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(THEME_KEY);
    return value === "dark" || value === "light" ? value : null;
  } catch {
    return null;
  }
}

function localLanguage(): Language | null {
  try {
    const value = window.localStorage.getItem(LANGUAGE_KEY);
    return value === "bn" || value === "en" ? value : null;
  } catch {
    return null;
  }
}

/**
 * Preference sync. Mounted once in the root layout.
 *
 * A choice already made on THIS device (localStorage) always wins:
 * header/dashboard toggles write localStorage immediately and PATCH
 * the server, so a stale server value must never flip the theme or
 * language back on navigation/reload (Pack 18 fix — previously the
 * server value was applied unconditionally on every full load, and
 * header toggles never reached the server, so the saved light
 * preference kept overriding a dark toggle).
 *
 * The server value is applied only when this device has no saved
 * choice yet (first login on a new device). When the local choice
 * differs from the server's, the local choice is PATCHed up so the
 * server converges on the user's latest explicit choice.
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
        // Read local choices at resolution time, not mount time, so
        // a toggle made while the fetch was in flight still wins.
        const theme = localTheme();
        const language = localLanguage();
        const patch: { theme?: Theme; language?: Language } = {};

        if (theme) {
          if (theme !== prefs.theme) patch.theme = theme;
        } else {
          setTheme(prefs.theme);
        }

        if (language) {
          if (language !== prefs.language) patch.language = language;
        } else {
          setLang(prefs.language);
        }

        if (patch.theme || patch.language) {
          void patchPreferences(patch);
        }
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

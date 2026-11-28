"use client";

import {
  createContext,
  useCallback,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import bnMessages from "../../../messages/bn.json";
import enMessages from "../../../messages/en.json";

/**
 * Language system (Phase 4) — dictionary-based, per the approved plan.
 *
 * UI strings live in client/messages/bn.json and en.json; components
 * read them through useLanguage().t(key). This is intentionally NOT
 * next-intl's routing-based i18n (no /bn /en URL prefixes): the plan
 * asks for a per-user language toggle with Bangla as the default, and
 * a simple typed dictionary lookup does exactly that. The next-intl
 * package stays installed for possible future use.
 */

export type Language = "bn" | "en";

const STORAGE_KEY = "rpl-language";
const LANGUAGE_EVENT = "rpl-language-change";
export const DEFAULT_LANGUAGE: Language = "bn";

export type MessageKey = keyof typeof bnMessages;

const dictionaries: Record<Language, Record<MessageKey, string>> = {
  bn: bnMessages,
  en: enMessages as Record<MessageKey, string>,
};

interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: (key: MessageKey) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: DEFAULT_LANGUAGE,
  setLang: () => {},
  t: (key) => key,
});

export function useLanguage() {
  return useContext(LanguageContext);
}

function applyLanguage(lang: Language) {
  const root = document.documentElement;
  root.lang = lang;
  root.dataset.language = lang;
}

/** The <html data-language> attribute (set pre-paint by the init script) is the store. */
function subscribe(onStoreChange: () => void) {
  window.addEventListener(LANGUAGE_EVENT, onStoreChange);
  return () => window.removeEventListener(LANGUAGE_EVENT, onStoreChange);
}

function getSnapshot(): Language {
  return document.documentElement.dataset.language === "en" ? "en" : "bn";
}

function getServerSnapshot(): Language {
  return DEFAULT_LANGUAGE;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot
  );

  const setLang = useCallback((next: Language) => {
    applyLanguage(next);
    window.localStorage.setItem(STORAGE_KEY, next);
    window.dispatchEvent(new Event(LANGUAGE_EVENT));
  }, []);

  const t = useCallback(
    (key: MessageKey) => dictionaries[lang][key] ?? dictionaries.bn[key] ?? key,
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

/** Inline script string used by the root layout to set the language pre-paint. */
export const languageInitScript = `(function(){try{var l=localStorage.getItem("${STORAGE_KEY}");if(l!=="bn"&&l!=="en"){l="${DEFAULT_LANGUAGE}";}var r=document.documentElement;r.lang=l;r.dataset.language=l;}catch(e){document.documentElement.lang="bn";document.documentElement.dataset.language="bn";}})();`;

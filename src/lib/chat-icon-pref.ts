import { useSyncExternalStore } from "react";

/**
 * Chat-icon visibility preference (Round 4 follow-up) — the
 * settings toggle for the floating chat bubble.
 *
 * Local-first, mirroring how the theme works: localStorage is the
 * instant source of truth on this device, and the server
 * preference (user_preferences.chatIcon, default ON) is applied
 * over it when fetched — see FloatingChat, which performs that
 * one-time fetch like PreferencesSync does for theme/language.
 * The settings toggle and the bubble share this tiny store, so
 * flipping the toggle hides/shows the bubble immediately.
 */

const STORAGE_KEY = "rpl:chat-icon";
const EVENT_NAME = "rpl:chat-icon-changed";

/** In-tab value — also the fallback when localStorage is unusable. */
let memoryValue: boolean | null = null;

/** The device-local value; default ON when nothing was stored. */
export function getChatIconLocal(): boolean {
  if (memoryValue !== null) return memoryValue;
  try {
    return localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

/** Store the device-local value and notify every listener. */
export function setChatIconLocal(on: boolean): void {
  memoryValue = on;
  try {
    localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
  } catch {
    // Private mode etc. — the in-tab value above still applies.
  }
  window.dispatchEvent(new Event(EVENT_NAME));
}

function subscribe(callback: () => void): () => void {
  window.addEventListener(EVENT_NAME, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT_NAME, callback);
    window.removeEventListener("storage", callback);
  };
}

const getServerSnapshot = (): boolean => true;

/** Reactive chat-icon visibility; true (ON) until a choice exists. */
export function useChatIconVisible(): boolean {
  return useSyncExternalStore(subscribe, getChatIconLocal, getServerSnapshot);
}

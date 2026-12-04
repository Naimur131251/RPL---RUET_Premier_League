"use client";

import { useSyncExternalStore } from "react";

/**
 * Shared PWA install-prompt store.
 *
 * The browser fires `beforeinstallprompt` once per page load, but two
 * components need the captured event: the dismissible banner
 * (InstallPrompt) and the always-visible header button
 * (InstallAppButton). The event therefore lives in a module-level
 * store, read through useSyncExternalStore — the same idiom the
 * codebase uses for the banner's dismissal flag. A captured prompt can
 * be spent only once: after any prompt() attempt the store clears, and
 * `appinstalled` clears it too.
 */

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type InstallOutcome = "accepted" | "dismissed" | "error";

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let listenersAttached = false;
const subscribers = new Set<() => void>();

function notify() {
  subscribers.forEach((fn) => fn());
}

function attachListeners() {
  if (listenersAttached || typeof window === "undefined") return;
  listenersAttached = true;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    notify();
  });
}

function subscribe(onChange: () => void) {
  attachListeners();
  subscribers.add(onChange);
  return () => {
    subscribers.delete(onChange);
  };
}

function getSnapshot() {
  return deferredPrompt;
}

function getServerSnapshot() {
  return null;
}

export function useInstallPrompt() {
  const deferred = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  const install = async (): Promise<InstallOutcome> => {
    if (!deferredPrompt) return "error";
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      deferredPrompt = null;
      notify();
      return choice.outcome;
    } catch {
      deferredPrompt = null;
      notify();
      return "error";
    }
  };

  return { canInstall: deferred !== null, install };
}

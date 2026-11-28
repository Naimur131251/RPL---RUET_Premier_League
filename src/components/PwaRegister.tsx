"use client";

import { useEffect } from "react";

/**
 * Phase 11 — registers the service worker (public/sw.js).
 *
 * Production only: in development the SW would cache dev bundles and
 * fight the dev server's HMR, so registration is skipped unless
 * NODE_ENV is "production". Registration failure is silent — the app
 * works identically without the SW, just without offline support.
 */
export default function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Offline support is an enhancement, never a requirement.
    });
  }, []);
  return null;
}

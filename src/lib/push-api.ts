import { authFetch } from "./api";

/**
 * Web Push client (Pack 9) — the browser half of phone notifications.
 *
 * Server half: Express /push/* endpoints + the notifyUsers hook in
 * server/index.js (section 8l). This module wraps both the server
 * calls (via authFetch, like lib/notification-api.ts) and the
 * browser subscription plumbing used by the Settings "Phone
 * notifications" toggle and the dashboards' silent re-subscribe.
 *
 * Everything here is best-effort and never throws: push is an
 * enhancement layered over the in-app notifications, so a failure at
 * any step simply leaves the toggle off.
 */

export type PushState =
  | "unsupported"
  | "not_configured"
  | "denied"
  | "off"
  | "on";

/** Push needs a service worker + PushManager + Notification —
 *  notably absent in an iOS Safari tab (home-screen PWA only). */
export function isPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function urlBase64ToUint8Array(
  base64String: string
): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function getRegistration(): Promise<
  ServiceWorkerRegistration | undefined
> {
  const existing = await navigator.serviceWorker.getRegistration();
  if (existing) return existing;
  try {
    return await navigator.serviceWorker.register("/sw.js");
  } catch {
    return undefined;
  }
}

// --- server calls -----------------------------------------------------------

/** GET /push/vapid-public-key — null when push is not configured
 *  on the server (503) or the API is unreachable. */
export async function fetchVapidPublicKey(): Promise<string | null> {
  try {
    const response = await authFetch("/push/vapid-public-key");
    if (!response || !response.ok) return null;
    const data = (await response.json().catch(() => null)) as {
      publicKey?: string;
    } | null;
    return data?.publicKey ?? null;
  } catch {
    return null;
  }
}

/** POST /push/subscribe — store this browser's subscription. */
export async function pushSubscribe(
  subscription: PushSubscription
): Promise<boolean> {
  try {
    const response = await authFetch("/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        userAgent: navigator.userAgent,
      }),
    });
    return Boolean(response?.ok);
  } catch {
    return false;
  }
}

/** POST /push/unsubscribe — forget this browser's subscription. */
export async function pushUnsubscribe(endpoint: string): Promise<boolean> {
  try {
    const response = await authFetch("/push/unsubscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint }),
    });
    return Boolean(response?.ok);
  } catch {
    return false;
  }
}

// --- browser subscription state ---------------------------------------------

/** The toggle's current state, derived from the browser itself. */
export async function getPushState(): Promise<PushState> {
  if (!isPushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration) return "off";
    const subscription = await registration.pushManager.getSubscription();
    return subscription ? "on" : "off";
  } catch {
    return "off";
  }
}

/**
 * Turn push ON. MUST be called from a user gesture (the settings
 * toggle's click) because it may trigger the permission prompt.
 * Returns the resulting state for the toggle to display.
 */
export async function subscribeToPush(): Promise<PushState> {
  if (!isPushSupported()) return "unsupported";
  try {
    const publicKey = await fetchVapidPublicKey();
    if (!publicKey) return "not_configured";
    const permission = await Notification.requestPermission();
    if (permission === "denied") return "denied";
    if (permission !== "granted") return "off";
    const registration = await getRegistration();
    if (!registration) return "off";
    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    }
    const saved = await pushSubscribe(subscription);
    return saved ? "on" : "off";
  } catch {
    return "off";
  }
}

/** Turn push OFF: drop the browser subscription and its server copy. */
export async function unsubscribeFromPush(): Promise<PushState> {
  if (!isPushSupported()) return "unsupported";
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription =
      await registration?.pushManager.getSubscription();
    if (subscription) {
      const endpoint = subscription.endpoint;
      await subscription.unsubscribe();
      await pushUnsubscribe(endpoint);
    }
    return "off";
  } catch {
    return "off";
  }
}

/**
 * Silent post-login maintenance (called from DashboardShell):
 * permission was granted before but this browser has no live
 * subscription (fresh install, cleared data, rotated endpoint) —
 * re-subscribe quietly and re-store it on the server. When a
 * subscription already exists it is re-POSTed, which also re-binds
 * it to whoever is logged in now. Never prompts, never throws.
 */
export async function ensurePushSubscription(): Promise<void> {
  try {
    if (!isPushSupported()) return;
    if (Notification.permission !== "granted") return;
    const registration = await getRegistration();
    if (!registration) return;
    const existing = await registration.pushManager.getSubscription();
    if (existing) {
      await pushSubscribe(existing);
      return;
    }
    await subscribeToPush();
  } catch {
    // Push is an enhancement — silence is the correct failure mode.
  }
}

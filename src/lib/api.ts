import { getDeviceId, getDeviceInfo } from "./device";
import { authClient } from "./auth-client";

/**
 * Express API client for the Phase 3 JWT + device-limit flow.
 *
 * After Better Auth creates a session (phone + OTP), the raw session
 * token is exchanged with the Express server for a JWT pair. The
 * tokens live in localStorage and are stored ONLY after a successful
 * exchange/swap — a 409 DEVICE_LIMIT response stores nothing.
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

const ACCESS_TOKEN_KEY = "rpl-access-token";
const REFRESH_TOKEN_KEY = "rpl-refresh-token";

export interface ApiUser {
  id: string;
  name: string | null;
  phoneNumber: string | null;
  roles: string[];
  teamId: string | null;
  /** Pack 19: own playing style, null when unset. */
  playStyle?: "all_rounder" | "batter" | "bowler" | "wicket_keeper" | null;
}

export interface ApiMe extends ApiUser {
  email: string | null;
  status: string;
}

export interface ExistingDevice {
  deviceName: string;
  deviceType: "windows_web" | "phone";
  lastActiveAt: string;
}

export type ExchangeOutcome =
  | { status: "ok"; user: ApiUser }
  | { status: "device_limit"; existingDevice: ExistingDevice }
  | { status: "db_not_configured" }
  | { status: "error"; message: string; code?: "SERVER_UNAVAILABLE" };

// --- token storage ---------------------------------------------------------

export function getAccessToken(): string | null {
  return window.localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  return window.localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function storeTokens(accessToken: string, refreshToken: string) {
  window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function clearTokens() {
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
}

// --- helpers ---------------------------------------------------------------

async function postJson(
  path: string,
  body: unknown,
): Promise<{ response: Response; data: Record<string, unknown> }> {
  const response = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25_000),
  });
  const data = (await response.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  return { response, data };
}

async function handleExchangeResponse(
  response: Response,
  data: Record<string, unknown>,
): Promise<ExchangeOutcome> {
  if (response.ok) {
    storeTokens(data.accessToken as string, data.refreshToken as string);
    return { status: "ok", user: data.user as ApiUser };
  }
  if (response.status === 409 && data.code === "DEVICE_LIMIT") {
    return {
      status: "device_limit",
      existingDevice: data.existingDevice as ExistingDevice,
    };
  }
  if (response.status === 503 && data.code === "DB_NOT_CONFIGURED") {
    return { status: "db_not_configured" };
  }
  return {
    status: "error",
    message:
      (data.message as string) ?? `সার্ভার ত্রুটি (HTTP ${response.status})`,
    ...(response.status >= 500
      ? { code: "SERVER_UNAVAILABLE" as const }
      : {}),
  };
}

// --- endpoints -------------------------------------------------------------

/** Exchange a Better Auth session token for a JWT pair (device check). */
export async function exchangeSession(
  sessionToken: string,
): Promise<ExchangeOutcome> {
  try {
    const { response, data } = await postJson("/auth/exchange", {
      sessionToken,
      ...getDeviceInfo(),
    });
    return handleExchangeResponse(response, data);
  } catch {
    return {
      status: "error",
      message: "API সার্ভারের সাথে যোগাযোগ করা যায়নি",
      code: "SERVER_UNAVAILABLE",
    };
  }
}

/** Force-login on this device: the conflicting device is logged out. */
export async function swapDevice(
  sessionToken: string,
): Promise<ExchangeOutcome> {
  try {
    const { response, data } = await postJson("/auth/swap-device", {
      sessionToken,
      ...getDeviceInfo(),
    });
    return handleExchangeResponse(response, data);
  } catch {
    return {
      status: "error",
      message: "API সার্ভারের সাথে যোগাযোগ করা যায়নি",
      code: "SERVER_UNAVAILABLE",
    };
  }
}

// --- session self-heal -------------------------------------------------------

let healInFlight: Promise<boolean> | null = null;

/**
 * Self-heal (2026-12-03, the occasional-NO_SESSION fix): the JWT pair
 * can vanish while the Better Auth session is still alive — a lost
 * refresh race wipes it, or a renew attempt hits an unreachable
 * server. Instead of surfacing "No API session available", quietly
 * redo the login page's exchange against the live session and store
 * the fresh pair. Concurrent callers share one in-flight heal.
 *
 * A 409 DEVICE_LIMIT is NEVER auto-resolved (no silent swap): the
 * heal simply fails and callers keep their signed-out behavior until
 * the user logs in and chooses. Exchange success also re-checks the
 * account status server-side, exactly like a fresh login.
 */
async function healSession(): Promise<boolean> {
  if (!healInFlight) {
    healInFlight = (async () => {
      try {
        const { data } = await authClient.getSession();
        const sessionToken = data?.session?.token;
        if (!sessionToken) return false;
        const outcome = await exchangeSession(sessionToken);
        return outcome.status === "ok";
      } catch {
        return false;
      } finally {
        healInFlight = null;
      }
    })();
  }
  return healInFlight;
}

/** Rotate the token pair. Returns false when the refresh is rejected. */
export async function refreshTokens(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;
  try {
    const { response, data } = await postJson("/auth/refresh", {
      refreshToken,
      deviceId: getDeviceId(),
    });
    if (!response.ok) {
      clearTokens();
      return false;
    }
    storeTokens(data.accessToken as string, data.refreshToken as string);
    return true;
  } catch {
    return false;
  }
}

/**
 * Tell the Express server this device logged out (deletes its device
 * record). Never throws — local cleanup happens regardless.
 */
export async function logoutApi(): Promise<void> {
  const refreshToken = getRefreshToken();
  const accessToken = getAccessToken();
  try {
    await fetch(`${API_URL}/auth/logout`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify({ refreshToken, deviceId: getDeviceId() }),
    });
  } catch {
    // The server may be unreachable; local logout must still proceed.
  } finally {
    clearTokens();
  }
}

/**
 * GET /auth/me — the fresh, Express-verified user (roles/status are
 * read from the database server-side, not from the JWT). On a 401 it
 * tries one token refresh and retries once. Returns null when there
 * is no valid session with the API.
 */
export async function fetchMe(): Promise<ApiMe | null> {
  let accessToken = getAccessToken();
  if (!accessToken) {
    // No stored pair — heal from the live Better Auth session first.
    if (await healSession()) accessToken = getAccessToken();
    if (!accessToken) return null;
  }
  try {
    let response = await fetch(`${API_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (response.status === 401) {
      // Refresh first; if the refresh itself was rejected (the pair
      // is gone), fall back to a session heal before giving up.
      if (!(await refreshTokens())) await healSession();
      const recovered = getAccessToken();
      if (recovered && recovered !== accessToken) {
        response = await fetch(`${API_URL}/auth/me`, {
          headers: { Authorization: `Bearer ${recovered}` },
        });
      }
    }
    if (!response.ok) return null;
    const data = (await response.json()) as { user: ApiMe };
    return data.user;
  } catch {
    return null;
  }
}

// --- preferences (Phase 4) ---------------------------------------------------

export interface UserPreferences {
  theme: "dark" | "light";
  language: "bn" | "en";
  /** Floating chat bubble visibility (settings toggle; default ON). */
  chatIcon: boolean;
}

/** Authenticated fetch with the stored access token; on a 401 it
 *  tries one token refresh and retries once (same pattern as fetchMe). */
async function authorizedFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response | null> {
  let accessToken = getAccessToken();
  if (!accessToken) {
    // No stored pair — heal from the live Better Auth session first.
    if (await healSession()) accessToken = getAccessToken();
    if (!accessToken) return null;
  }
  const withAuth = (token: string): RequestInit => ({
    ...init,
    headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}` },
  });
  try {
    let response = await fetch(`${API_URL}${path}`, withAuth(accessToken));
    if (response.status === 401) {
      // Refresh first; if the refresh itself was rejected (the pair
      // is gone), fall back to a session heal before giving up.
      if (!(await refreshTokens())) await healSession();
      const recovered = getAccessToken();
      if (recovered && recovered !== accessToken) {
        response = await fetch(`${API_URL}${path}`, withAuth(recovered));
      }
    }
    return response;
  } catch {
    return null;
  }
}

/**
 * GET /preferences — the user's saved theme/language on the server,
 * or the server's defaults (dark + bn). Null when unavailable
 * (no tokens, API down, DB not configured) — callers keep local state.
 */
export async function fetchPreferences(): Promise<UserPreferences | null> {
  const response = await authorizedFetch("/preferences");
  if (!response || !response.ok) return null;
  const data = (await response.json().catch(() => null)) as {
    preferences?: UserPreferences;
  } | null;
  return data?.preferences ?? null;
}

/** Generic authenticated fetch (Phase 6): the same helper the
 *  preferences calls use, exported for lib/core-api.ts. Returns the
 *  raw Response (after at most one refresh + retry on 401), or null
 *  when there is no stored access token or the API is unreachable. */
export { authorizedFetch as authFetch };

/**
 * PATCH /preferences — persist theme and/or language for the user.
 * Best-effort by design: returns null on any failure and never throws,
 * so toggles keep working locally in dev without a database.
 */
export async function patchPreferences(
  patch: Partial<UserPreferences>,
): Promise<UserPreferences | null> {
  const response = await authorizedFetch("/preferences", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!response || !response.ok) return null;
  const data = (await response.json().catch(() => null)) as {
    preferences?: UserPreferences;
  } | null;
  return data?.preferences ?? null;
}

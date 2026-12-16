"use client";

import {
  useEffect,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, Phone } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { loginPinSchema } from "@/lib/validations/auth";
import {
  clearTokens,
  exchangeSession,
  swapDevice,
  type ExistingDevice,
} from "@/lib/api";
import { useLanguage } from "@/components/language/LanguageProvider";
import DeviceLimitDialog from "@/components/auth/DeviceLimitDialog";
import {
  LOGIN_MESSAGE_KEY,
  useStoredLoginMessage,
} from "@/components/auth/ExpressSessionPanel";
import SuccessTick from "@/components/auth/SuccessTick";

/**
 * Login — phone number + 4-digit PIN (user decision 2026-11-28,
 * replacing the earlier phone-OTP login).
 *
 * The form POSTs to /api/pin-login, which resolves the phone number
 * to the account email and signs in with the PIN as the credential
 * (registration stored the PIN as the Better Auth credential hash),
 * forwarding the session cookie onto its response.
 *
 * Phase 3: once the Better Auth session exists, its raw session token
 * (session.token from authClient.getSession() — the value stored in
 * the shared `session` collection) is exchanged with the Express
 * server for a JWT pair. If the device slot for this browser's type
 * is taken by another device, the server answers 409 DEVICE_LIMIT and
 * the DeviceLimitDialog offers Cancel (abandon this login) or Swap
 * (force-logout the other device and take over the slot).
 *
 * On success (2026-12-02, Coder's request): a full-screen tick
 * animation plays before the dashboard — the SuccessTick component,
 * a coded recreation of the animation video he uploaded (it replaced
 * a Pinterest iframe embed, then the video file itself, the same
 * night). The redirect waits ~4.6s — the video's full length — so
 * the sequence, fade-out included, can finish first.
 */
/** sessionStorage key for an in-progress PIN lock countdown. */
const PIN_LOCK_KEY = "rpl:pin-lock-until";

// The lock deadline lives in sessionStorage (it must survive a
// refresh); useSyncExternalStore reads it without setState-in-effect.
const lockListeners = new Set<() => void>();

function subscribeLock(onChange: () => void) {
  lockListeners.add(onChange);
  return () => {
    lockListeners.delete(onChange);
  };
}

function readLockUntil(): number {
  const stored = Number(window.sessionStorage.getItem(PIN_LOCK_KEY) ?? 0);
  return stored > Date.now() ? stored : 0;
}

function writeLockUntil(until: number) {
  if (until > 0) {
    window.sessionStorage.setItem(PIN_LOCK_KEY, String(until));
  } else {
    window.sessionStorage.removeItem(PIN_LOCK_KEY);
  }
  lockListeners.forEach((listener) => listener());
}

function formatLockClock(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export default function LoginPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [conflict, setConflict] = useState<ExistingDevice | null>(null);
  const [pendingSessionToken, setPendingSessionToken] = useState<string | null>(
    null,
  );
  const [swapping, setSwapping] = useState(false);
  const [success, setSuccess] = useState(false);
  // PIN brute-force lock countdown (the server enforces the lock in
  // /api/pin-login; this only displays the remaining time).
  const lockUntil = useSyncExternalStore(subscribeLock, readLockUntil, () => 0);
  const [nowMs, setNowMs] = useState(0);

  // While a lock is running, re-render twice a second so the
  // countdown ticks (setState inside timer callbacks is fine).
  useEffect(() => {
    if (!lockUntil) return;
    const kick = window.setTimeout(() => setNowMs(Date.now()), 0);
    const timer = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => {
      window.clearTimeout(kick);
      window.clearInterval(timer);
    };
  }, [lockUntil]);

  const lockSecondsLeft =
    lockUntil && nowMs ? Math.max(0, Math.ceil((lockUntil - nowMs) / 1000)) : 0;

  function startLock(retryAfterSeconds: number) {
    setNowMs(Date.now());
    writeLockUntil(Date.now() + retryAfterSeconds * 1000);
  }

  // Login success: show the coded tick animation (a frame-by-frame
  // copy of Coder's video — 4.56s including the end fade-out), then
  // continue to the dashboard.
  function goToDashboard() {
    setSuccess(true);
    setTimeout(() => {
      router.push("/player");
      router.refresh();
    }, 4600);
  }

  // One-off notice left by another page (e.g. a force-logout after a
  // swap on another device) — shown once, then discarded. A locally
  // set info message (e.g. after cancelling a swap) takes precedence.
  const storedInfo = useStoredLoginMessage();
  useEffect(() => {
    if (storedInfo) window.sessionStorage.removeItem(LOGIN_MESSAGE_KEY);
  }, [storedInfo]);
  const displayInfo = info ?? storedInfo;

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    if (lockUntil > Date.now()) return;
    setError(null);
    const parsed = loginPinSchema.safeParse({ phoneNumber, pin });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t("invalidInfo"));
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/pin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
        // A sleeping server can hang for a minute; surface a clear
        // "server waking up" message instead of spinning forever.
        signal: AbortSignal.timeout(25_000),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        code?: string;
        retryAfterSeconds?: number;
      };
      if (!response.ok) {
        setLoading(false);
        if (data.code === "PIN_LOCKED" && data.retryAfterSeconds) {
          // Locked out — the countdown box takes over from the
          // generic error line.
          startLock(data.retryAfterSeconds);
          return;
        }
        if (data.code === "INVALID_CREDENTIALS") {
          // Deliberately generic — never reveals which part was wrong.
          setError(t("invalidPhoneOrPin"));
        } else if (
          data.code === "SERVER_UNAVAILABLE" ||
          response.status >= 500
        ) {
          setError(t("serverWakingUp"));
        } else {
          setError(data.error ?? t("signInFailedRetry"));
        }
        return;
      }
      writeLockUntil(0);
    } catch {
      setLoading(false);
      setError(t("serverWakingUp"));
      return;
    }

    // Phase 3 — exchange the Better Auth session for a JWT pair.
    // getSession() returns the session object whose `token` is the raw
    // session token stored in the shared `session` collection, which
    // is exactly what the Express server verifies.
    const { data: sessionData } = await authClient.getSession();
    const sessionToken = sessionData?.session?.token;
    if (!sessionToken) {
      setLoading(false);
      setError(t("sessionTokenMissing"));
      return;
    }

    const outcome = await exchangeSession(sessionToken);
    setLoading(false);
    if (outcome.status === "device_limit") {
      // Nothing was issued. Keep the session token for a possible
      // swap; the dialog decides what happens next.
      setPendingSessionToken(sessionToken);
      setConflict(outcome.existingDevice);
      return;
    }
    if (outcome.status === "db_not_configured") {
      // Dev-only situation: Better Auth login itself succeeded, only
      // the Express/JWT side is not wired to a database yet. Keep the
      // Phase 2 behaviour (land on /player) and say so once there.
      window.sessionStorage.setItem(LOGIN_MESSAGE_KEY, t("devDbNotConfigured"));
    } else if (outcome.status === "error") {
      if (outcome.code === "SERVER_UNAVAILABLE") {
        // PIN was right but the API server is asleep/unreachable —
        // say so here instead of landing on a broken dashboard.
        await authClient.signOut().catch(() => {});
        setError(t("serverWakingUp"));
        return;
      }
      window.sessionStorage.setItem(
        LOGIN_MESSAGE_KEY,
        t("devExchangeFailed").replace("{message}", outcome.message),
      );
    }
    goToDashboard();
  }

  async function handleCancelSwap() {
    // Cancel: abandon this login completely — sign the just-created
    // Better Auth session out again and clear anything local. The
    // other device was never touched and stays logged in.
    setSwapping(true);
    try {
      clearTokens();
      await authClient.signOut();
    } finally {
      setSwapping(false);
      setConflict(null);
      setPendingSessionToken(null);
      setPin("");
      setInfo(t("loginCancelled"));
    }
  }

  async function handleSwap() {
    if (!pendingSessionToken) return;
    setSwapping(true);
    const outcome = await swapDevice(pendingSessionToken);
    setSwapping(false);
    if (outcome.status === "ok") {
      setConflict(null);
      setPendingSessionToken(null);
      goToDashboard();
      return;
    }
    if (outcome.status === "db_not_configured" || outcome.status === "error") {
      // The swap could not be completed on the API side; keep the
      // dialog open with an explanation instead of stranding the user.
      setError(
        outcome.status === "db_not_configured"
          ? t("swapDbNotConfigured")
          : outcome.code === "SERVER_UNAVAILABLE"
            ? t("serverWakingUp")
            : t("swapFailed").replace("{message}", outcome.message),
      );
      return;
    }
    // device_limit again (should not happen after a swap) — refresh
    // the dialog with the new conflict info.
    setConflict(outcome.existingDevice);
  }

  const inputClass =
    "w-full rounded-xl border border-border bg-background px-4 py-2.5 text-foreground outline-none transition focus:border-crimson-500";
  const labelClass = "mb-1.5 block text-sm font-medium";

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12">
      <section className="rounded-2xl border border-border bg-card p-6 shadow sm:p-8">
        <h1 className="text-2xl font-bold">{t("signIn")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("loginSubtitle")}
        </p>

        {displayInfo && (
          <p className="mt-4 rounded-xl bg-status-amber/10 px-4 py-3 text-sm text-muted-foreground">
            {displayInfo}
          </p>
        )}

        <form onSubmit={handleLogin} className="mt-6 flex flex-col gap-4">
          <div>
            <label htmlFor="phone" className={labelClass}>
              {t("phone")}
            </label>
            <div className="relative">
              <Phone
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <input
                id="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                placeholder="01XXXXXXXXX"
                value={phoneNumber}
                onChange={(event) => setPhoneNumber(event.target.value)}
                className={`${inputClass} pl-10`}
              />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("forgotPinPhoneHint")}
            </p>
          </div>

          <div>
            <label htmlFor="pin" className={labelClass}>
              {t("pinLabel")}
            </label>
            <div className="relative">
              <KeyRound
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <input
                id="pin"
                type="password"
                inputMode="numeric"
                autoComplete="current-password"
                placeholder={t("pinPlaceholder")}
                maxLength={4}
                value={pin}
                onChange={(event) => setPin(event.target.value)}
                className={`${inputClass} pl-10`}
              />
            </div>
            <p className="mt-2 text-right">
              <Link
                href="/forgot-pin"
                className="text-sm font-medium text-crimson-500 underline-offset-4 hover:underline"
              >
                {t("forgotPin")}
              </Link>
            </p>
          </div>

          {lockSecondsLeft > 0 ? (
            <div className="rounded-xl bg-status-red/15 px-4 py-3 text-center text-status-red">
              <p className="text-sm font-semibold">{t("pinLockedTitle")}</p>
              <p className="mt-1 font-mono text-3xl font-bold tabular-nums tracking-widest">
                {formatLockClock(lockSecondsLeft)}
              </p>
              <p className="mt-1 text-xs">{t("pinLockedWait")}</p>
            </div>
          ) : (
            error && (
              <p className="rounded-xl bg-status-red/15 px-4 py-2.5 text-sm text-status-red">
                {error}
              </p>
            )
          )}

          <button
            type="submit"
            disabled={loading || lockSecondsLeft > 0}
            className="rounded-full bg-crimson-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
          >
            {loading ? t("signingIn") : t("signInNow")}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          {t("noAccount")}{" "}
          <Link
            href="/register"
            className="font-semibold text-crimson-500 underline-offset-4 hover:underline"
          >
            {t("register")}
          </Link>
        </p>
      </section>

      {conflict && (
        <DeviceLimitDialog
          existingDevice={conflict}
          onCancel={handleCancelSwap}
          onSwap={handleSwap}
          swapping={swapping}
        />
      )}

      {/* Login-success animation: the SuccessTick component (coded
          version of Coder's uploaded video, 2026-12-02). Mounted
          only on success, so it always plays from the beginning. */}
      {success && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background px-4">
          <SuccessTick className="h-28 w-28" />
          <p className="mt-5 text-center text-sm font-semibold text-foreground">
            {t("loginSuccessRedirect")}
          </p>
        </div>
      )}
    </main>
  );
}

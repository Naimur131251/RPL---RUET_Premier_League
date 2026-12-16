"use client";

import {
  useEffect,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import RplIcon from "@/components/icons/RplIcon";
import { fadeRise } from "@/components/motion/motion";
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

  const inputClass = "rpl-input pl-11";
  const labelClass = "rpl-label";

  return (
    <main className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center overflow-hidden px-4 py-10 pb-[calc(2.5rem+env(safe-area-inset-bottom))] sm:px-6">
      {/* Hero ambience (decorative, both themes) */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgb(225_29_72/0.22),transparent_65%)]" />
        <div className="absolute -bottom-28 -left-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgb(250_204_21/0.16),transparent_65%)]" />
        <div className="absolute top-16 -left-20 h-44 w-44 rounded-full border border-border/50" />
      </div>
      <motion.section
        variants={fadeRise}
        initial="hidden"
        animate="visible"
        className="rpl-card relative overflow-hidden"
      >
        <div aria-hidden className="rpl-accent-rule" />
        <div className="p-5 min-[400px]:p-6 sm:p-8">
        <div className="flex items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-navy-800 to-navy-950 text-gold-400 shadow-[var(--shadow-card)] ring-1 ring-gold-400/30">
            <RplIcon name="shield" size={22} />
          </span>
          <div className="min-w-0">
            <h1 className="rpl-title">{t("signIn")}</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {t("loginSubtitle")}
            </p>
          </div>
        </div>

        {displayInfo && (
          <p
            role="status"
            className="mt-5 flex items-start gap-2.5 rounded-2xl border border-status-amber/40 bg-status-amber/10 px-4 py-3 text-sm leading-relaxed text-muted-foreground"
          >
            <span className="mt-0.5 shrink-0 text-status-amber">
              <RplIcon name="info" size={16} />
            </span>
            <span className="min-w-0">{displayInfo}</span>
          </p>
        )}

        <form onSubmit={handleLogin} className="mt-6 flex flex-col gap-4">
          <div>
            <label htmlFor="phone" className={labelClass}>
              {t("phone")}
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground">
                <RplIcon name="phone" size={18} />
              </span>
              <input
                id="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                placeholder="01XXXXXXXXX"
                value={phoneNumber}
                onChange={(event) => setPhoneNumber(event.target.value)}
                className={inputClass}
              />
            </div>
            <p className="rpl-hint">{t("forgotPinPhoneHint")}</p>
          </div>

          <div>
            <label htmlFor="pin" className={labelClass}>
              {t("pinLabel")}
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground">
                <RplIcon name="lock" size={18} />
              </span>
              <input
                id="pin"
                type="password"
                inputMode="numeric"
                autoComplete="current-password"
                placeholder={t("pinPlaceholder")}
                maxLength={4}
                value={pin}
                onChange={(event) => setPin(event.target.value)}
                className={inputClass}
              />
            </div>
            <p className="mt-1 text-right">
              <Link
                href="/forgot-pin"
                className="inline-flex min-h-11 items-center px-1 text-sm font-semibold text-crimson-500 underline-offset-4 hover:underline"
              >
                {t("forgotPin")}
              </Link>
            </p>
          </div>

          {lockSecondsLeft > 0 ? (
            <div
              role="alert"
              className="rounded-2xl border border-status-red/40 bg-status-red/10 px-4 py-4 text-center text-status-red"
            >
              <p className="flex items-center justify-center gap-2 text-sm font-bold">
                <RplIcon name="timer" size={18} />
                {t("pinLockedTitle")}
              </p>
              <p className="mt-1.5 text-4xl font-black tabular-nums tracking-widest">
                {formatLockClock(lockSecondsLeft)}
              </p>
              <p className="mt-1 text-xs font-medium">{t("pinLockedWait")}</p>
            </div>
          ) : (
            error && (
              <p
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-status-red/40 bg-status-red/10 px-4 py-3 text-sm font-medium leading-relaxed text-status-red"
              >
                <span className="mt-0.5 shrink-0">
                  <RplIcon name="alert" size={16} />
                </span>
                <span className="min-w-0">{error}</span>
              </p>
            )
          )}

          <button
            type="submit"
            disabled={loading || lockSecondsLeft > 0}
            className="rpl-btn rpl-btn-primary rpl-btn-lg rpl-btn-block"
          >
            {loading ? t("signingIn") : t("signInNow")}
            {!loading && <RplIcon name="arrowRight" size={18} />}
          </button>
        </form>

        <p className="mt-5 border-t border-border pt-4 text-center text-sm text-muted-foreground">
          {t("noAccount")}{" "}
          <Link
            href="/register"
            className="inline-flex min-h-11 items-center px-1 font-bold text-crimson-500 underline-offset-4 hover:underline"
          >
            {t("register")}
          </Link>
        </p>
        </div>
      </motion.section>

      <AnimatePresence>
        {conflict && (
          <DeviceLimitDialog
            key="device-limit-dialog"
            existingDevice={conflict}
            onCancel={handleCancelSwap}
            onSwap={handleSwap}
            swapping={swapping}
          />
        )}
      </AnimatePresence>

      {/* Login-success animation: the SuccessTick component (coded
          version of Coder's uploaded video, 2026-12-02). Mounted
          only on success, so it always plays from the beginning. */}
      {success && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-background px-4 pb-[env(safe-area-inset-bottom)]">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_50%_at_50%_40%,rgb(250_204_21/0.14),transparent_70%)]"
          />
          <SuccessTick className="relative h-28 w-28" />
          <p className="relative mt-5 text-center text-base font-bold text-foreground">
            {t("loginSuccessRedirect")}
          </p>
        </div>
      )}
    </main>
  );
}

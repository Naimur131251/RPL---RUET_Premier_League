"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { io } from "socket.io-client";
import { authClient } from "@/lib/auth-client";
import {
  clearTokens,
  fetchMe,
  getAccessToken,
  type ApiMe,
} from "@/lib/api";
import { getDeviceId } from "@/lib/device";

const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:5000";

/** sessionStorage key the login page reads on mount for a one-off notice. */
export const LOGIN_MESSAGE_KEY = "rpl-login-message";

/**
 * Read the one-off login message (if any) without a hydration
 * mismatch: the server snapshot is always null, the client snapshot
 * reads sessionStorage. The consuming page removes the key in an
 * effect once the message is displayed (see below), so it shows once.
 */
export function useStoredLoginMessage(): string | null {
  return useSyncExternalStore(
    () => () => {},
    () => window.sessionStorage.getItem(LOGIN_MESSAGE_KEY),
    () => null
  );
}

/**
 * Phase 3 panel for the /player placeholder: proves the JWT side of
 * the login works end to end.
 *
 * - If JWT tokens exist, it loads GET /auth/me from Express — the
 *   roles/status shown here come from a FRESH database read on the
 *   server, not from the Better Auth session above.
 * - It connects to Socket.io, joins the personal room `user:<userId>`,
 *   and if a "force-logout" event arrives carrying THIS browser's
 *   deviceId (a swap happened on another device), it clears the
 *   tokens, signs out of Better Auth and returns to /login.
 */
export default function ExpressSessionPanel() {
  const router = useRouter();
  const [me, setMe] = useState<ApiMe | null>(null);
  const [state, setState] = useState<"loading" | "loaded" | "none">(
    "loading"
  );
  // A one-off notice left by the login page (e.g. the dev-mode
  // DB_NOT_CONFIGURED message after a 503 exchange) is shown here,
  // on the page the user actually lands on. The force-logout flow
  // below stores its message under the same key but lands on /login,
  // whose page reads it instead — whichever page renders first wins.
  const notice = useStoredLoginMessage();
  useEffect(() => {
    if (notice) window.sessionStorage.removeItem(LOGIN_MESSAGE_KEY);
  }, [notice]);

  useEffect(() => {
    let cancelled = false;
    let socket: ReturnType<typeof io> | null = null;

    async function init() {
      if (!getAccessToken()) {
        if (!cancelled) setState("none");
        return;
      }
      const user = await fetchMe();
      if (cancelled) return;
      if (!user) {
        setState("none");
        return;
      }
      setMe(user);
      setState("loaded");

      socket = io(SOCKET_URL, { transports: ["websocket", "polling"] });
      socket.on("connect", () => {
        socket?.emit("join", { userId: user.id });
      });
      socket.on(
        "force-logout",
        async (payload: { deviceId?: string }) => {
          if (!payload?.deviceId || payload.deviceId !== getDeviceId()) {
            return; // The event targets another device of this user.
          }
          clearTokens();
          try {
            await authClient.signOut();
          } catch {
            // Local cleanup below still applies.
          }
          window.sessionStorage.setItem(
            LOGIN_MESSAGE_KEY,
            "অন্য একটি ডিভাইসে Swap করে লগ ইন করা হয়েছে — তাই এই ডিভাইস থেকে আপনাকে লগ আউট করা হয়েছে।"
          );
          router.push("/login");
          router.refresh();
        }
      );
    }

    void init();
    return () => {
      cancelled = true;
      socket?.disconnect();
    };
  }, [router]);

  if (state === "loading") {
    return (
      <section className="rpl-card rpl-card-pad">
        <h2 className="rpl-section-title">
          Express সার্ভার থেকে যাচাই করা তথ্য (JWT)
        </h2>
        <p className="mt-3 text-sm text-muted-foreground">লোড হচ্ছে…</p>
      </section>
    );
  }

  if (state === "none" || !me) {
    return (
      <section className="rpl-card rpl-card-pad">
        <h2 className="rpl-section-title">
          Express সার্ভার থেকে যাচাই করা তথ্য (JWT)
        </h2>
        {notice && (
          <p className="mt-3 rounded-2xl border border-status-amber/40 bg-status-amber/10 px-4 py-3 text-sm leading-relaxed text-muted-foreground">
            {notice}
          </p>
        )}
        <p className="mt-3 rounded-2xl border border-border bg-card-elevated px-4 py-3 text-xs leading-relaxed text-muted-foreground">
          এই ব্রাউজারে কোনো JWT টোকেন নেই — তাই Express-এর তথ্য দেখানো
          যাচ্ছে না। Dev-এ API সার্ভারের database configure করা না থাকলে
          (503) এমনটাই স্বাভাবিক: Better Auth লগ ইন সফল হলেও JWT exchange
          হয় না।
        </p>
      </section>
    );
  }

  const rows: Array<[string, string]> = [
    ["নাম", me.name ?? "—"],
    ["Gmail", me.email ?? "—"],
    ["ফোন নম্বর", me.phoneNumber ?? "—"],
    ["রোল", me.roles.join(", ")],
    ["অবস্থা", me.status],
    ["টিম", me.teamId ?? "কোনো টিমে নেই (free player)"],
  ];

  return (
    <section className="rpl-card rpl-card-pad">
      <h2 className="rpl-section-title">
        Express সার্ভার থেকে যাচাই করা তথ্য (JWT)
      </h2>
      {notice && (
        <p className="mt-3 rounded-2xl border border-status-amber/40 bg-status-amber/10 px-4 py-3 text-sm leading-relaxed text-muted-foreground">
          {notice}
        </p>
      )}
      <dl className="mt-4 divide-y divide-border">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 text-sm"
          >
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 rounded-2xl border border-border bg-card-elevated px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        এই তথ্য <span className="font-mono">GET /auth/me</span> থেকে এসেছে
        — JWT শুধু পরিচয় নিশ্চিত করেছে, রোল ও অবস্থা Express database
        থেকে নতুন করে পড়ে দিয়েছে। এই ডিভাইসটি Swap হয়ে গেলে এই
        পেজ থেকেই স্বয়ংক্রিয়ভাবে লগ আউট হয়ে যাবেন।
      </p>
    </section>
  );
}

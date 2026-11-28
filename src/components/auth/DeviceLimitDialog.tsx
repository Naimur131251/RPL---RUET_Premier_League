"use client";

import { MonitorSmartphone } from "lucide-react";
import type { ExistingDevice } from "@/lib/api";

/**
 * Device-limit popup (Phase 3). Shown when POST /auth/exchange answers
 * 409 DEVICE_LIMIT: the account is already logged in on another device
 * of the same type (windows_web or phone).
 *
 * - বাতিল (Cancel): the login is abandoned; nothing was issued and
 *   the other device stays logged in.
 * - Swap: the other device is forcibly logged out server-side and
 *   this device takes over the slot.
 */
export default function DeviceLimitDialog({
  existingDevice,
  onCancel,
  onSwap,
  swapping,
}: {
  existingDevice: ExistingDevice;
  onCancel: () => void;
  onSwap: () => void;
  swapping: boolean;
}) {
  const deviceTypeLabel =
    existingDevice.deviceType === "phone" ? "ফোন" : "Windows ওয়েব";
  const lastActive = existingDevice.lastActiveAt
    ? new Date(existingDevice.lastActiveAt).toLocaleString("bn-BD", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="device-limit-title"
    >
      <section className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-2xl sm:p-8">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-status-amber/15 text-status-amber">
            <MonitorSmartphone className="h-5 w-5" aria-hidden />
          </span>
          <h2 id="device-limit-title" className="text-lg font-bold">
            ইতিমধ্যে অন্য ডিভাইসে লগ ইন আছে
          </h2>
        </div>

        <p className="mt-4 text-sm text-muted-foreground">
          এই অ্যাকাউন্টটি ইতিমধ্যে একটি {deviceTypeLabel} ডিভাইসে লগ ইন
          আছে:
        </p>
        <div className="mt-3 rounded-xl bg-card-elevated px-4 py-3 text-sm">
          <p className="font-semibold">{existingDevice.deviceName}</p>
          {lastActive && (
            <p className="mt-0.5 text-xs text-muted-foreground">
              শেষ সক্রিয়: {lastActive}
            </p>
          )}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          একটি অ্যাকাউন্টে একই ধরনের সর্বোচ্চ একটি ডিভাইসেই লগ ইন থাকা
          যায়। Swap করলে আগের ডিভাইসটি লগ আউট হয়ে যাবে এবং এই
          ডিভাইসে লগ ইন সম্পন্ন হবে।
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onCancel}
            disabled={swapping}
            className="flex-1 rounded-full border border-border px-4 py-2.5 text-sm font-semibold transition hover:bg-card-elevated disabled:opacity-60"
          >
            বাতিল
          </button>
          <button
            type="button"
            onClick={onSwap}
            disabled={swapping}
            className="flex-1 rounded-full bg-crimson-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
          >
            {swapping ? "Swap হচ্ছে…" : "Swap — এই ডিভাইসে লগ ইন করুন"}
          </button>
        </div>
      </section>
    </div>
  );
}

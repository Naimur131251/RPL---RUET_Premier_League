"use client";

import { MonitorSmartphone } from "lucide-react";
import type { ExistingDevice } from "@/lib/api";
import { useLanguage } from "@/components/language/LanguageProvider";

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
  const { t, lang } = useLanguage();
  const deviceTypeLabel =
    existingDevice.deviceType === "phone"
      ? t("deviceTypePhone")
      : t("deviceTypeWindows");
  const lastActive = existingDevice.lastActiveAt
    ? new Date(existingDevice.lastActiveAt).toLocaleString(
        lang === "bn" ? "bn-BD" : "en-GB",
        {
          dateStyle: "medium",
          timeStyle: "short",
        },
      )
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
            {t("deviceLimitTitle")}
          </h2>
        </div>

        <p className="mt-4 text-sm text-muted-foreground">
          {t("deviceLimitBody").replace("{deviceType}", deviceTypeLabel)}
        </p>
        <div className="mt-3 rounded-xl bg-card-elevated px-4 py-3 text-sm">
          <p className="font-semibold">{existingDevice.deviceName}</p>
          {lastActive && (
            <p className="mt-0.5 text-xs text-muted-foreground">
              {t("lastActiveLabel")} {lastActive}
            </p>
          )}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          {t("deviceLimitExplain")}
        </p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onCancel}
            disabled={swapping}
            className="flex-1 rounded-full border border-border px-4 py-2.5 text-sm font-semibold transition hover:bg-card-elevated disabled:opacity-60"
          >
            {t("cancel")}
          </button>
          <button
            type="button"
            onClick={onSwap}
            disabled={swapping}
            className="flex-1 rounded-full bg-crimson-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
          >
            {swapping ? t("swappingLabel") : t("swapLoginHere")}
          </button>
        </div>
      </section>
    </div>
  );
}

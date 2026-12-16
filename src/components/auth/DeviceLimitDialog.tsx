"use client";

import { motion } from "framer-motion";
import RplIcon from "@/components/icons/RplIcon";
import { overlayFade, sheetUp } from "@/components/motion/motion";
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
    <motion.div
      variants={overlayFade}
      initial="hidden"
      animate="visible"
      exit="exit"
      className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/70 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="device-limit-title"
    >
      <motion.section
        variants={sheetUp}
        initial="hidden"
        animate="visible"
        exit="exit"
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-[24px] border border-border bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[var(--shadow-pop)] sm:rounded-[24px] sm:p-7"
      >
        <div
          aria-hidden
          className="mx-auto mb-4 h-1.5 w-11 rounded-full bg-muted-foreground/35 sm:hidden"
        />
        <div className="flex items-center gap-3.5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-status-amber/15 text-status-amber ring-1 ring-inset ring-status-amber/30">
            <RplIcon name="smartphone" size={22} />
          </span>
          <h2
            id="device-limit-title"
            className="min-w-0 text-lg font-extrabold leading-snug text-foreground sm:text-xl"
          >
            {t("deviceLimitTitle")}
          </h2>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          {t("deviceLimitBody").replace("{deviceType}", deviceTypeLabel)}
        </p>
        <div className="mt-3.5 flex items-center gap-3 rounded-2xl border border-border/70 bg-muted/60 px-4 py-3.5 text-sm">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-gold-400 ring-1 ring-inset ring-navy-700">
            <RplIcon
              name={existingDevice.deviceType === "phone" ? "smartphone" : "monitor"}
              size={18}
            />
          </span>
          <span className="min-w-0">
            <span className="block truncate font-bold leading-snug text-foreground">
              {existingDevice.deviceName}
            </span>
            {lastActive && (
              <span className="mt-0.5 block text-xs leading-snug tabular-nums text-muted-foreground">
                {t("lastActiveLabel")} {lastActive}
              </span>
            )}
          </span>
        </div>
        <p className="mt-3.5 text-sm leading-relaxed text-muted-foreground">
          {t("deviceLimitExplain")}
        </p>

        <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={swapping}
            className="rpl-btn rpl-btn-outline flex-1"
          >
            {t("cancel")}
          </button>
          <button
            type="button"
            onClick={onSwap}
            disabled={swapping}
            className="rpl-btn rpl-btn-primary flex-1"
          >
            {swapping ? t("swappingLabel") : t("swapLoginHere")}
          </button>
        </div>
      </motion.section>
    </motion.div>
  );
}

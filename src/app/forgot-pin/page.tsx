"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import RplIcon from "@/components/icons/RplIcon";
import { crossfade, fadeRise } from "@/components/motion/motion";
import { useLanguage } from "@/components/language/LanguageProvider";
import {
  forgotPinRequestSchema,
  forgotPinResetSchema,
} from "@/lib/validations/auth";

/**
 * Forgot PIN (Pack 9) — phone + 4-digit PIN login means a forgotten
 * PIN needs an out-of-band proof of ownership: the account's
 * registered Gmail.
 *
 * Step 1 collects the phone number and POSTs /api/forgot-pin/request,
 * which mails a 6-digit email-OTP code (the plugin's
 * "forget-password" type) without ever revealing whether the number
 * has an account. Step 2 collects the code plus the new PIN and
 * POSTs /api/forgot-pin/reset, which swaps the credential hash.
 * The card, fields and 6-box code input mirror the login/register
 * pages so the flow feels native.
 *
 * Pack 10: step 2 opens with a highlighted line (Mail icon) naming
 * the MASKED email the code went to — the full address is never
 * shown, so knowing someone's phone number cannot reveal it.
 * Step 1 shows the same masked destination live, as soon as a full
 * number is typed (POST /api/forgot-pin/lookup — display only, it
 * sends nothing).
 */

/** {placeholder} substitution, same helper shape as NotificationList. */
function fill(
  template: string,
  data: Record<string, string | number | boolean | null>,
): string {
  return template.replace(/\{(\w+)\}/g, (_m, key: string) => {
    const value = data[key];
    return value == null || value === "" ? "—" : String(value);
  });
}
export default function ForgotPinPage() {
  const { t } = useLanguage();
  const [step, setStep] = useState<"phone" | "reset" | "done">("phone");
  const [phone, setPhone] = useState("");
  const [maskedEmail, setMaskedEmail] = useState<string | null>(null);
  // Step 1 live lookup: the masked email the code WILL go to.
  const [lookupEmail, setLookupEmail] = useState<string | null>(null);

  // Debounced by 600ms; every setState happens inside a timer/fetch
  // callback. An invalid or unknown number simply keeps it hidden.
  useEffect(() => {
    if (step !== "phone") return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (!forgotPinRequestSchema.safeParse({ phone }).success) {
        setLookupEmail(null);
        return;
      }
      void fetch("/api/forgot-pin/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      })
        .then((response) => response.json())
        .then((data: { maskedEmail?: string | null }) => {
          if (!cancelled) setLookupEmail(data.maskedEmail ?? null);
        })
        .catch(() => {
          if (!cancelled) setLookupEmail(null);
        });
    }, 600);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [phone, step]);
  const [code, setCode] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // Guards auto-submit so a complete code + PIN submits exactly once.
  const resettingRef = useRef(false);

  async function handleRequest(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const parsed = forgotPinRequestSchema.safeParse({ phone });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t("forgotPinRequestFailed"));
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/forgot-pin/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        maskedEmail?: string | null;
      };
      if (!response.ok) {
        setError(data.error ?? t("forgotPinRequestFailed"));
        return;
      }
      setMaskedEmail(data.maskedEmail ?? null);
      setStep("reset");
    } catch {
      setError(t("forgotPinRequestFailed"));
    } finally {
      setLoading(false);
    }
  }

  async function handleReset(event: FormEvent) {
    event.preventDefault();
    await resetPin(code, newPin, confirmPin);
  }

  // Runs on the button AND automatically once the 6-digit code and a
  // matching new PIN are both complete (Coder, 2026-12-19).
  async function resetPin(codeValue: string, pinValue: string, confirmValue: string) {
    if (resettingRef.current) return;
    setError(null);
    const parsed = forgotPinResetSchema.safeParse({ phone, otp: codeValue, newPin: pinValue });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t("forgotPinResetFailed"));
      return;
    }
    if (pinValue !== confirmValue) {
      setError(t("forgotPinPinMismatch"));
      return;
    }
    resettingRef.current = true;
    setLoading(true);
    try {
      const response = await fetch("/api/forgot-pin/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        setError(data.error ?? t("forgotPinResetFailed"));
        // Wrong code: clear only the code boxes, keep the PINs.
        setCode("");
        document.getElementById("reset-code-0")?.focus();
        return;
      }
      setStep("done");
    } catch {
      setError(t("forgotPinResetFailed"));
    } finally {
      resettingRef.current = false;
      setLoading(false);
    }
  }

  // Auto-submit check shared by code + PIN inputs.
  function maybeAutoReset(codeValue: string, pinValue: string, confirmValue: string) {
    if (
      /^\d{6}$/.test(codeValue) &&
      /^\d{4}$/.test(pinValue) &&
      pinValue === confirmValue
    ) {
      void resetPin(codeValue, pinValue, confirmValue);
    }
  }

  function restart() {
    setStep("phone");
    setCode("");
    setNewPin("");
    setConfirmPin("");
    setMaskedEmail(null);
    setError(null);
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
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-navy-800 to-navy-950 text-gold-400 shadow-(--shadow-card) ring-1 ring-gold-400/30">
            <RplIcon name="lock" size={22} />
          </span>
          <div className="min-w-0">
            <h1 className="rpl-title">{t("forgotPinTitle")}</h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {t("forgotPinSubtitle")}
            </p>
          </div>
        </div>
        {/* Step dots: phone -> code/new PIN -> done (existing steps only) */}
        <div aria-hidden className="mt-5 flex items-center gap-2">
          <span className="h-1.5 flex-1 rounded-full bg-crimson-600" />
          <span
            className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
              step !== "phone" ? "bg-gold-400" : "bg-muted"
            }`}
          />
          <span
            className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
              step === "done" ? "bg-status-green" : "bg-muted"
            }`}
          />
        </div>
        <AnimatePresence mode="wait" initial={false}>

        {step === "phone" && (
          <motion.form
            key="phone"
            variants={crossfade}
            initial="hidden"
            animate="visible"
            exit="exit"
            onSubmit={handleRequest}
            className="mt-6 flex flex-col gap-4"
          >
            <div>
              <label htmlFor="fp-phone" className={labelClass}>
                {t("forgotPinPhoneLabel")}
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground">
                  <RplIcon name="phone" size={18} />
                </span>
                <input
                  id="fp-phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  placeholder="01XXXXXXXXX"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  className={inputClass}
                />
              </div>
              <p className="rpl-hint">
                {t("forgotPinPhoneHint")}
              </p>
            </div>

            {lookupEmail && (
              <div className="flex items-start gap-3 rounded-2xl border border-gold-400/40 bg-gold-400/10 px-4 py-3">
                <span className="mt-0.5 shrink-0 text-crimson-500 dark:text-gold-400">
                  <RplIcon name="mail" size={18} />
                </span>
                <p className="min-w-0 wrap-break-word text-sm font-medium leading-relaxed">
                  {fill(t("codeWillGoToEmail"), { email: lookupEmail })}
                </p>
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-status-red/40 bg-status-red/10 px-4 py-3 text-sm font-medium leading-relaxed text-status-red"
              >
                <span className="mt-0.5 shrink-0">
                  <RplIcon name="alert" size={16} />
                </span>
                <span className="min-w-0">{error}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="rpl-btn rpl-btn-primary rpl-btn-lg rpl-btn-block"
            >
              {loading ? t("forgotPinSending") : t("forgotPinSendCode")}
              {!loading && <RplIcon name="mail" size={18} />}
            </button>
          </motion.form>
        )}

        {step === "reset" && (
          <motion.form
            key="reset"
            variants={crossfade}
            initial="hidden"
            animate="visible"
            exit="exit"
            onSubmit={handleReset}
            className="mt-6 flex flex-col gap-4"
          >
            <div className="flex items-start gap-3 rounded-2xl border border-gold-400/40 bg-gold-400/10 px-4 py-3">
              <span className="mt-0.5 shrink-0 text-crimson-500 dark:text-gold-400">
                <RplIcon name="mail" size={18} />
              </span>
              <p className="min-w-0 wrap-break-word text-sm font-medium leading-relaxed">
                {maskedEmail
                  ? fill(t("codeSentToEmail"), { email: maskedEmail })
                  : t("forgotPinCodeSentGeneric")}
              </p>
            </div>

            <div>
              <label htmlFor="reset-code-0" className={labelClass}>
                {t("forgotPinCodeLabel")}
              </label>
              <div
                className="mt-2 grid grid-cols-6 gap-1.5 min-[400px]:gap-2 sm:gap-3"
                onPaste={(e) => {
                  e.preventDefault();
                  const pasted = e.clipboardData
                    .getData("text")
                    .replace(/\D/g, "")
                    .slice(0, 6);
                  if (pasted) {
                    setCode(pasted);
                    const focusIdx = Math.min(pasted.length, 5);
                    document.getElementById(`reset-code-${focusIdx}`)?.focus();
                    maybeAutoReset(pasted, newPin, confirmPin);
                  }
                }}
              >
                {Array.from({ length: 6 }).map((_, idx) => {
                  const digit = code[idx] ?? "";
                  return (
                    <input
                      key={idx}
                      id={`reset-code-${idx}`}
                      type="text"
                      inputMode="numeric"
                      autoComplete={idx === 0 ? "one-time-code" : "off"}
                      maxLength={1}
                      aria-label={`${t("forgotPinCodeLabel")} ${idx + 1}`}
                      value={digit}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\D/g, "").slice(-1);
                        const chars = code.padEnd(6, " ").split("");
                        chars[idx] = val || " ";
                        const nextCode = chars.join("").trimEnd();
                        setCode(nextCode);
                        maybeAutoReset(nextCode, newPin, confirmPin);
                        if (val && idx < 5) {
                          document
                            .getElementById(`reset-code-${idx + 1}`)
                            ?.focus();
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Backspace") {
                          if (digit) {
                            const chars = code.padEnd(6, " ").split("");
                            chars[idx] = " ";
                            setCode(chars.join("").trimEnd());
                          } else if (idx > 0) {
                            document
                              .getElementById(`reset-code-${idx - 1}`)
                              ?.focus();
                          }
                        } else if (e.key === "ArrowLeft" && idx > 0) {
                          document
                            .getElementById(`reset-code-${idx - 1}`)
                            ?.focus();
                        } else if (e.key === "ArrowRight" && idx < 5) {
                          document
                            .getElementById(`reset-code-${idx + 1}`)
                            ?.focus();
                        }
                      }}
                      className={`h-14 w-full min-w-0 rounded-2xl border-2 text-center text-xl font-black tabular-nums text-foreground outline-none transition-colors duration-200 min-[400px]:h-16 min-[400px]:text-2xl sm:h-18 sm:text-3xl ${
                        digit
                          ? "border-gold-400 bg-gold-400/10"
                          : "border-border bg-card focus:border-crimson-500 focus:ring-4 focus:ring-crimson-500/15"
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="fp-new-pin" className={labelClass}>
                {t("forgotPinNewPin")}
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground">
                  <RplIcon name="lock" size={18} />
                </span>
                <input
                  id="fp-new-pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="new-password"
                  placeholder={t("pinPlaceholder")}
                  maxLength={4}
                  value={newPin}
                  onChange={(event) => setNewPin(event.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label htmlFor="fp-confirm-pin" className={labelClass}>
                {t("forgotPinConfirmPin")}
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground">
                  <RplIcon name="lock" size={18} />
                </span>
                <input
                  id="fp-confirm-pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="new-password"
                  placeholder={t("pinPlaceholder")}
                  maxLength={4}
                  value={confirmPin}
                  onChange={(event) => {
                    setConfirmPin(event.target.value);
                    maybeAutoReset(code, newPin, event.target.value);
                  }}
                  className={inputClass}
                />
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-status-red/40 bg-status-red/10 px-4 py-3 text-sm font-medium leading-relaxed text-status-red"
              >
                <span className="mt-0.5 shrink-0">
                  <RplIcon name="alert" size={16} />
                </span>
                <span className="min-w-0">{error}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="rpl-btn rpl-btn-primary rpl-btn-lg rpl-btn-block"
            >
              {loading ? t("forgotPinResetting") : t("forgotPinResetButton")}
              {!loading && <RplIcon name="check" size={18} />}
            </button>

            <button
              type="button"
              onClick={restart}
              className="rpl-btn rpl-btn-ghost"
            >
              <RplIcon name="phone" size={18} />
              {t("forgotPinDifferentPhone")}
            </button>
          </motion.form>
        )}

        {step === "done" && (
          <motion.div
            key="done"
            variants={crossfade}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="mt-6 flex flex-col items-center gap-3 text-center"
          >
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-status-green/10 text-status-green ring-1 ring-status-green/30">
              <RplIcon name="check" size={32} />
            </span>
            <p className="text-lg font-semibold">
              {t("forgotPinSuccessTitle")}
            </p>
            <p className="text-sm text-muted-foreground">
              {t("forgotPinSuccessText")}
            </p>
            <Link
              href="/login"
              className="rpl-btn rpl-btn-primary rpl-btn-lg mt-2"
            >
              {t("forgotPinBackToLogin")}
              <RplIcon name="arrowRight" size={18} />
            </Link>
          </motion.div>
        )}
        </AnimatePresence>

        {step !== "done" && (
          <p className="mt-5 border-t border-border pt-4 text-center text-sm text-muted-foreground">
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center px-1 font-bold text-crimson-500 underline-offset-4 hover:underline"
            >
              {t("forgotPinBackToLogin")}
            </Link>
          </p>
        )}
        </div>
      </motion.section>
    </main>
  );
}

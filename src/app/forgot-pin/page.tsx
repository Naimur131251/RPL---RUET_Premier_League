"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { CheckCircle2, KeyRound, Mail, Phone } from "lucide-react";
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
 */
export default function ForgotPinPage() {
  const { t } = useLanguage();
  const [step, setStep] = useState<"phone" | "reset" | "done">("phone");
  const [phone, setPhone] = useState("");
  const [maskedEmail, setMaskedEmail] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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
    setError(null);
    const parsed = forgotPinResetSchema.safeParse({ phone, otp: code, newPin });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t("forgotPinResetFailed"));
      return;
    }
    if (newPin !== confirmPin) {
      setError(t("forgotPinPinMismatch"));
      return;
    }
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
        return;
      }
      setStep("done");
    } catch {
      setError(t("forgotPinResetFailed"));
    } finally {
      setLoading(false);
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

  const inputClass =
    "w-full rounded-xl border border-border bg-background px-4 py-2.5 text-foreground outline-none transition focus:border-crimson-500";
  const labelClass = "mb-1.5 block text-sm font-medium";

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12">
      <section className="rounded-2xl border border-border bg-card p-6 shadow sm:p-8">
        <h1 className="text-2xl font-bold">{t("forgotPinTitle")}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("forgotPinSubtitle")}
        </p>

        {step === "phone" && (
          <form onSubmit={handleRequest} className="mt-6 flex flex-col gap-4">
            <div>
              <label htmlFor="fp-phone" className={labelClass}>
                {t("forgotPinPhoneLabel")}
              </label>
              <div className="relative">
                <Phone
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <input
                  id="fp-phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  placeholder="01XXXXXXXXX"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  className={`${inputClass} pl-10`}
                />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("forgotPinPhoneHint")}
              </p>
            </div>

            {error && (
              <p className="rounded-xl bg-status-red/15 px-4 py-2.5 text-sm text-status-red">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="rounded-full bg-crimson-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
            >
              {loading ? t("forgotPinSending") : t("forgotPinSendCode")}
            </button>
          </form>
        )}

        {step === "reset" && (
          <form onSubmit={handleReset} className="mt-6 flex flex-col gap-4">
            <p className="rounded-xl border border-status-green/30 bg-status-green/10 px-4 py-3 text-sm text-status-green">
              {maskedEmail
                ? t("forgotPinCodeSent").replace("{email}", maskedEmail)
                : t("forgotPinCodeSentGeneric")}
            </p>

            <div>
              <label htmlFor="reset-code-0" className={labelClass}>
                {t("forgotPinCodeLabel")}
              </label>
              <div
                className="mt-2 grid grid-cols-6 gap-2 sm:gap-3"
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
                        const val = e.target.value
                          .replace(/\D/g, "")
                          .slice(-1);
                        const chars = code.padEnd(6, " ").split("");
                        chars[idx] = val || " ";
                        setCode(chars.join("").trimEnd());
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
                      className={`h-14 w-full rounded-2xl border-2 bg-background/80 text-center font-mono text-2xl font-extrabold text-foreground outline-none transition-all ${
                        digit
                          ? "border-gold-400 bg-card shadow-sm shadow-gold-400/10"
                          : "border-border focus:border-crimson-500 focus:bg-card focus:ring-2 focus:ring-crimson-500/20"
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
                <KeyRound
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <input
                  id="fp-new-pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="new-password"
                  placeholder="৪ ডিজিটের পিন"
                  maxLength={4}
                  value={newPin}
                  onChange={(event) => setNewPin(event.target.value)}
                  className={`${inputClass} pl-10`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="fp-confirm-pin" className={labelClass}>
                {t("forgotPinConfirmPin")}
              </label>
              <div className="relative">
                <KeyRound
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <input
                  id="fp-confirm-pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="new-password"
                  placeholder="৪ ডিজিটের পিন"
                  maxLength={4}
                  value={confirmPin}
                  onChange={(event) => setConfirmPin(event.target.value)}
                  className={`${inputClass} pl-10`}
                />
              </div>
            </div>

            {error && (
              <p className="rounded-xl bg-status-red/15 px-4 py-2.5 text-sm text-status-red">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="rounded-full bg-crimson-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
            >
              {loading ? t("forgotPinResetting") : t("forgotPinResetButton")}
            </button>

            <button
              type="button"
              onClick={restart}
              className="inline-flex items-center justify-center gap-2 text-sm font-medium text-muted-foreground transition hover:text-foreground"
            >
              <Mail className="h-4 w-4" aria-hidden />
              {t("forgotPinDifferentPhone")}
            </button>
          </form>
        )}

        {step === "done" && (
          <div className="mt-6 flex flex-col items-center gap-3 text-center">
            <CheckCircle2 className="h-12 w-12 text-status-green" aria-hidden />
            <p className="text-lg font-semibold">
              {t("forgotPinSuccessTitle")}
            </p>
            <p className="text-sm text-muted-foreground">
              {t("forgotPinSuccessText")}
            </p>
            <Link
              href="/login"
              className="mt-2 rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500"
            >
              {t("forgotPinBackToLogin")}
            </Link>
          </div>
        )}

        {step !== "done" && (
          <p className="mt-6 text-center text-sm text-muted-foreground">
            <Link
              href="/login"
              className="font-semibold text-crimson-500 underline-offset-4 hover:underline"
            >
              {t("forgotPinBackToLogin")}
            </Link>
          </p>
        )}
      </section>
    </main>
  );
}

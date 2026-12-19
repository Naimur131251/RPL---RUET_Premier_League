"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import RplIcon from "@/components/icons/RplIcon";
import { crossfade, fadeRise } from "@/components/motion/motion";
import { authClient } from "@/lib/auth-client";
import { emailCodeSchema, registerStep1Schema } from "@/lib/validations/auth";
import { useLanguage } from "@/components/language/LanguageProvider";

type Stage = "details" | "email-code";

export default function RegisterPage() {
  const router = useRouter();
  const { t } = useLanguage();

  const [stage, setStage] = useState<Stage>("details");
  const [name, setName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // Guards auto-verify so a complete code submits exactly once.
  const verifyingRef = useRef(false);

  async function handleDetails(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setInfo(null);
    const parsed = registerStep1Schema.safeParse({
      name,
      phoneNumber,
      email,
      pin,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t("invalidInfo"));
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/register/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        setError(data.error ?? t("accountCreateFailed"));
        return;
      }
      setEmail(parsed.data.email);
      setStage("email-code");
      setInfo(t("codeSentToGmail"));
    } catch {
      setError(t("serverUnreachable"));
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyEmail(event: FormEvent) {
    event.preventDefault();
    await verifyEmailCode(code);
  }

  // Runs on Verify button AND automatically the moment the 6th digit
  // is typed/pasted — no button press needed (Coder, 2026-12-19).
  async function verifyEmailCode(codeValue: string) {
    if (verifyingRef.current) return;
    setError(null);
    setInfo(null);
    const parsed = emailCodeSchema.safeParse({ email, code: codeValue });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t("invalidCode"));
      return;
    }
    verifyingRef.current = true;
    setLoading(true);
    const { error: verifyError } = await authClient.emailOtp.verifyEmail({
      email: parsed.data.email,
      otp: parsed.data.code,
    });
    if (verifyError) {
      verifyingRef.current = false;
      setLoading(false);
      setError(verifyError.message ?? t("codeMismatchRetry"));
      // Wrong code: clear the boxes so it can be retyped straight away.
      setCode("");
      document.getElementById("email-code-0")?.focus();
      return;
    }

    // যাচাই সফল — PIN দিয়ে সাইন ইন করে সরাসরি /complete-profile-এ
    // পাঠানো হচ্ছে। Tick-spark success animation-টা এখন ওই পেজে
    // Save করার পর দেখায়, তারপর dashboard (2026-12-01-এ Coder-এর
    // সিদ্ধান্ত) — তাই এখানে আর কোনো animation রাখা হয়নি।
    setInfo(t("emailVerifiedRedirect"));
    try {
      await fetch("/api/pin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber, pin }),
      });
    } catch {
      // Ignore — the user can still sign in from /login.
    }
    window.sessionStorage.setItem("rpl:register-email", email);
    router.push("/complete-profile");
    router.refresh();
  }

  async function handleResendCode() {
    setError(null);
    setInfo(null);
    setLoading(true);
    const { error: resendError } =
      await authClient.emailOtp.sendVerificationOtp({
        email,
        type: "email-verification",
      });
    setLoading(false);
    if (resendError) {
      setError(resendError.message ?? t("resendCodeFailed"));
      return;
    }
    setInfo(t("newCodeSent"));
  }

  const inputClass = "rpl-input pl-11";
  const labelClass = "rpl-label";
  const primaryButtonClass = "rpl-btn rpl-btn-primary rpl-btn-lg rpl-btn-block";

  return (
    <main className="relative mx-auto flex w-full max-w-lg flex-1 flex-col justify-center overflow-hidden px-4 py-10 pb-[calc(2.5rem+env(safe-area-inset-bottom))] sm:px-6">
      {/* Hero ambience (decorative, both themes) */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgb(225_29_72/0.22),transparent_65%)]" />
        <div className="absolute -bottom-28 -left-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgb(250_204_21/0.16),transparent_65%)]" />
        <div className="absolute top-20 -left-20 h-44 w-44 rounded-full border border-border/50" />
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
              <RplIcon name="trophy" size={22} />
            </span>
            <h1 className="rpl-title min-w-0">{t("registerTitle")}</h1>
          </div>
          {/* Step dots: details -> email code (existing stages only) */}
          <div aria-hidden className="mt-5 flex items-center gap-2">
            <span className="h-1.5 flex-1 rounded-full bg-crimson-600" />
            <span
              className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                stage === "email-code" ? "bg-gold-400" : "bg-muted"
              }`}
            />
          </div>

          {/* STAGE 1: DETAILS */}
          <AnimatePresence mode="wait" initial={false}>
          {stage === "details" && (
            <motion.form
              key="details"
              variants={crossfade}
              initial="hidden"
              animate="visible"
              exit="exit"
              onSubmit={handleDetails}
              className="mt-6 space-y-4"
            >
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t("registerSubtitle")}
              </p>

              <div>
                <label htmlFor="name" className={labelClass}>
                  {t("fullName")}
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground">
                    <RplIcon name="user" size={18} />
                  </span>
                  <input
                    id="name"
                    type="text"
                    autoComplete="name"
                    placeholder={t("fullNamePlaceholder")}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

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
                <p className="rpl-hint">
                  {t("registerPhoneHint")}
                </p>
              </div>

              <div>
                <label htmlFor="email" className={labelClass}>
                  {t("gmailAddress")}
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground">
                    <RplIcon name="mail" size={18} />
                  </span>
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@gmail.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="pin" className={labelClass}>
                  {t("pinWithDigits")}
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground">
                    <RplIcon name="lock" size={18} />
                  </span>
                  <input
                    id="pin"
                    type={showPin ? "text" : "password"}
                    inputMode="numeric"
                    autoComplete="new-password"
                    placeholder="••••"
                    maxLength={4}
                    value={pin}
                    onChange={(event) => setPin(event.target.value)}
                    className={`${inputClass} pr-14 tracking-widest`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((prev) => !prev)}
                    aria-label={showPin ? t("hidePin") : t("showPin")}
                    className="rpl-icon-btn absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                  >
                    {showPin ? (
                      <RplIcon name="eyeOff" size={18} />
                    ) : (
                      <RplIcon name="eye" size={18} />
                    )}
                  </button>
                </div>
                <p className="rpl-hint">
                  {t("pinRememberHint")}
                </p>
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
                className={primaryButtonClass}
              >
                {loading ? t("sendingCode") : t("sendVerificationCode")}
                {!loading && <RplIcon name="mail" size={18} />}
              </button>
            </motion.form>
          )}

          {/* STAGE 1.5: EMAIL OTP VERIFICATION */}
          {stage === "email-code" && (
            <motion.form
              key="email-code"
              variants={crossfade}
              initial="hidden"
              animate="visible"
              exit="exit"
              onSubmit={handleVerifyEmail}
              className="mt-6 space-y-4"
            >
              <div className="flex items-start gap-3 rounded-2xl border border-gold-400/40 bg-gold-400/10 px-4 py-3.5 text-sm leading-relaxed">
                <span className="mt-0.5 shrink-0 text-crimson-500 dark:text-gold-400">
                  <RplIcon name="mail" size={18} />
                </span>
                <p className="min-w-0 wrap-break-word">
                  <span className="font-bold text-foreground">{email}</span>{" "}
                  {t("regCodeSentBody")}
                </p>
              </div>

              <div>
                <label htmlFor="email-code-0" className={labelClass}>
                  {t("emailVerificationCode")}
                </label>

                <div
                  className="mt-2.5 grid grid-cols-6 gap-1.5 min-[400px]:gap-2 sm:gap-3"
                  onPaste={(e) => {
                    e.preventDefault();
                    const pasted = e.clipboardData
                      .getData("text")
                      .replace(/\D/g, "")
                      .slice(0, 6);
                    if (pasted) {
                      setCode(pasted);
                      const focusIdx = Math.min(pasted.length, 5);
                      document
                        .getElementById(`email-code-${focusIdx}`)
                        ?.focus();
                      if (/^\d{6}$/.test(pasted)) {
                        void verifyEmailCode(pasted);
                      }
                    }
                  }}
                >
                  {Array.from({ length: 6 }).map((_, idx) => {
                    const digit = code[idx] ?? "";
                    return (
                      <input
                        key={idx}
                        id={`email-code-${idx}`}
                        type="text"
                        inputMode="numeric"
                        autoComplete={idx === 0 ? "one-time-code" : "off"}
                        maxLength={1}
                        aria-label={t("codeDigitAria").replace(
                          "{n}",
                          String(idx + 1),
                        )}
                        value={digit}
                        onChange={(e) => {
                          const val = e.target.value
                            .replace(/\D/g, "")
                            .slice(-1);
                          const chars = code.padEnd(6, " ").split("");
                          chars[idx] = val || " ";
                          const nextCode = chars.join("").trimEnd();
                          setCode(nextCode);
                          if (/^\d{6}$/.test(nextCode)) {
                            void verifyEmailCode(nextCode);
                          }
                          if (val && idx < 5) {
                            document
                              .getElementById(`email-code-${idx + 1}`)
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
                                .getElementById(`email-code-${idx - 1}`)
                                ?.focus();
                            }
                          } else if (e.key === "ArrowLeft" && idx > 0) {
                            document
                              .getElementById(`email-code-${idx - 1}`)
                              ?.focus();
                          } else if (e.key === "ArrowRight" && idx < 5) {
                            document
                              .getElementById(`email-code-${idx + 1}`)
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

              {info && (
                <p
                  role="status"
                  className="flex items-start gap-2.5 rounded-2xl border border-status-green/40 bg-status-green/10 px-4 py-3 text-sm font-medium leading-relaxed text-status-green"
                >
                  <span className="mt-0.5 shrink-0">
                    <RplIcon name="check" size={16} />
                  </span>
                  <span className="min-w-0">{info}</span>
                </p>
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
                className={primaryButtonClass}
              >
                {loading ? t("verifying") : t("verifyCodeButton")}
                {!loading && <RplIcon name="check" size={18} />}
              </button>

              <div className="text-center">
                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={loading}
                  className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-muted-foreground underline-offset-4 transition hover:text-crimson-500 hover:underline disabled:opacity-60"
                >
                  {t("resendCode")}
                </button>
              </div>

              <div className="rounded-2xl border border-status-amber/40 bg-status-amber/10 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                <span className="font-semibold text-status-amber">
                  {t("devModeLabel")}
                </span>{" "}
                {t("regDevMailNote")}
              </div>
            </motion.form>
          )}
          </AnimatePresence>

          <p className="mt-5 border-t border-border pt-4 text-center text-sm text-muted-foreground">
            {t("alreadyHaveAccount")}{" "}
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center px-1 font-bold text-crimson-500 underline-offset-4 hover:underline"
            >
              {t("signInNow")}
            </Link>
          </p>
        </div>
      </motion.section>
    </main>
  );
}

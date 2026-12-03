"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, Mail, Phone, User, Eye, EyeOff } from "lucide-react";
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
    setError(null);
    setInfo(null);
    const parsed = emailCodeSchema.safeParse({ email, code });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t("invalidCode"));
      return;
    }
    setLoading(true);
    const { error: verifyError } = await authClient.emailOtp.verifyEmail({
      email: parsed.data.email,
      otp: parsed.data.code,
    });
    if (verifyError) {
      setLoading(false);
      setError(verifyError.message ?? t("codeMismatchRetry"));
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

  const inputClass =
    "w-full rounded-xl border border-border bg-background/80 px-4 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-crimson-500 focus:ring-2 focus:ring-crimson-500/20";
  const labelClass =
    "mb-1.5 block text-xs font-semibold uppercase tracking-wider text-foreground/80";
  const primaryButtonClass =
    "w-full rounded-xl bg-crimson-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-crimson-600/20 transition hover:bg-crimson-500 disabled:pointer-events-none disabled:opacity-60";

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-10 sm:px-6">
      <section className="overflow-hidden rounded-3xl border border-border bg-card shadow-xl">
        <div className="p-6 sm:p-8">
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
            {t("registerTitle")}
          </h1>

          {/* STAGE 1: DETAILS */}
          {stage === "details" && (
            <form onSubmit={handleDetails} className="mt-6 space-y-4">
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t("registerSubtitle")}
              </p>

              <div>
                <label htmlFor="name" className={labelClass}>
                  {t("fullName")}
                </label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden
                  />
                  <input
                    id="name"
                    type="text"
                    autoComplete="name"
                    placeholder={t("fullNamePlaceholder")}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="phone" className={labelClass}>
                  {t("phone")}
                </label>
                <div className="relative">
                  <Phone
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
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
                  {t("registerPhoneHint")}
                </p>
              </div>

              <div>
                <label htmlFor="email" className={labelClass}>
                  {t("gmailAddress")}
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden
                  />
                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@gmail.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="pin" className={labelClass}>
                  {t("pinWithDigits")}
                </label>
                <div className="relative">
                  <KeyRound
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden
                  />
                  <input
                    id="pin"
                    type={showPin ? "text" : "password"}
                    inputMode="numeric"
                    autoComplete="new-password"
                    placeholder="••••"
                    maxLength={4}
                    value={pin}
                    onChange={(event) => setPin(event.target.value)}
                    className={`${inputClass} pr-10 pl-10 tracking-widest`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((prev) => !prev)}
                    aria-label={showPin ? t("hidePin") : t("showPin")}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground transition hover:text-foreground"
                  >
                    {showPin ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("pinRememberHint")}
                </p>
              </div>

              {error && (
                <p className="rounded-xl border border-status-red/30 bg-status-red/10 px-4 py-3 text-sm text-status-red">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className={primaryButtonClass}
              >
                {loading ? t("sendingCode") : t("sendVerificationCode")}
              </button>
            </form>
          )}

          {/* STAGE 1.5: EMAIL OTP VERIFICATION */}
          {stage === "email-code" && (
            <form onSubmit={handleVerifyEmail} className="mt-6 space-y-4">
              <div className="rounded-2xl border border-border bg-background/50 px-4 py-3.5 text-sm leading-relaxed">
                <span className="font-bold text-foreground">{email}</span>{" "}
                {t("regCodeSentBody")}
              </div>

              <div>
                <label htmlFor="email-code-0" className={labelClass}>
                  {t("emailVerificationCode")}
                </label>

                <div
                  className="mt-2.5 grid grid-cols-6 gap-2 sm:gap-3"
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
                        className={`h-16 w-full rounded-2xl border-2 bg-background/80 text-center font-mono text-2xl font-extrabold text-foreground outline-none transition-all sm:h-20 sm:text-3xl ${
                          digit
                            ? "border-gold-400 bg-card shadow-sm shadow-gold-400/10"
                            : "border-border focus:border-crimson-500 focus:bg-card focus:ring-2 focus:ring-crimson-500/20"
                        }`}
                      />
                    );
                  })}
                </div>
              </div>

              {info && (
                <p className="rounded-xl border border-status-green/30 bg-status-green/10 px-4 py-3 text-sm text-status-green">
                  {info}
                </p>
              )}
              {error && (
                <p className="rounded-xl border border-status-red/30 bg-status-red/10 px-4 py-3 text-sm text-status-red">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className={primaryButtonClass}
              >
                {loading ? t("verifying") : t("verifyCodeButton")}
              </button>

              <div className="text-center">
                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={loading}
                  className="text-xs font-semibold text-muted-foreground underline-offset-4 transition hover:text-crimson-500 hover:underline disabled:opacity-60"
                >
                  {t("resendCode")}
                </button>
              </div>

              <div className="rounded-xl border border-status-amber/40 bg-status-amber/10 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                <span className="font-semibold text-status-amber">
                  {t("devModeLabel")}
                </span>{" "}
                {t("regDevMailNote")}
              </div>
            </form>
          )}

          <p className="mt-6 border-t border-border/60 pt-5 text-center text-sm text-muted-foreground">
            {t("alreadyHaveAccount")}{" "}
            <Link
              href="/login"
              className="font-semibold text-crimson-500 underline-offset-4 hover:underline"
            >
              {t("signInNow")}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}

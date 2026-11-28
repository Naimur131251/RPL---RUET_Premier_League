"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  KeyRound,
  Mail,
  Phone,
  User,
  Sparkles,
  ArrowRight,
  RotateCcw,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { emailCodeSchema, registerStep1Schema } from "@/lib/validations/auth";

type Stage = "details" | "email-code";

export default function RegisterPage() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("details");
  const [name, setName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState("");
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
      setError(parsed.error.issues[0]?.message ?? "তথ্য সঠিক নয়");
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
        setError(data.error ?? "অ্যাকাউন্ট তৈরি করা যায়নি");
        return;
      }
      setEmail(parsed.data.email);
      setStage("email-code");
      setInfo("আপনার Gmail-এ ৬ ডিজিটের যাচাইকরণ কোড পাঠানো হয়েছে।");
    } catch {
      setError("সার্ভারের সাথে যোগাযোগ করা যাচ্ছে না, আবার চেষ্টা করুন");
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
      setError(parsed.error.issues[0]?.message ?? "কোড সঠিক নয়");
      return;
    }
    setLoading(true);
    const { error: verifyError } = await authClient.emailOtp.verifyEmail({
      email: parsed.data.email,
      otp: parsed.data.code,
    });
    if (verifyError) {
      setLoading(false);
      setError(verifyError.message ?? "কোড মেলেনি, আবার চেষ্টা করুন");
      return;
    }

    // Best-effort sign-in with phone + PIN before going to /complete-profile
    try {
      await fetch("/api/pin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber, pin }),
      });
    } catch {
      // Ignore — /complete-profile or /login handles fallback
    }

    setLoading(false);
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
      setError(resendError.message ?? "কোড আবার পাঠানো যায়নি");
      return;
    }
    setInfo("নতুন কোড পাঠানো হয়েছে।");
  }

  const inputClass =
    "w-full rounded-xl border border-border bg-background/80 px-4 py-2.5 text-sm text-foreground outline-none transition-all placeholder:text-muted-foreground/60 focus:border-crimson-500 focus:ring-2 focus:ring-crimson-500/20";
  const labelClass =
    "mb-1.5 block text-xs font-semibold uppercase tracking-wider text-foreground/80";
  const primaryButtonClass =
    "flex w-full items-center justify-center gap-2 rounded-xl bg-crimson-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-crimson-600/20 transition-all hover:bg-crimson-500 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-60";

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-10 sm:px-6">
      <section className="overflow-hidden rounded-3xl border border-border bg-card shadow-xl">
        <div className="h-1.5 w-full bg-linear-to-r from-crimson-600 via-crimson-500 to-gold-400" />

        <div className="p-6 sm:p-8">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-crimson-500">
              <Sparkles className="h-3.5 w-3.5" />
              নিবন্ধন পোর্টাল
            </span>

            {stage === "details" ? (
              <>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
                  অ্যাকাউন্ট তৈরি করুন
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  আপনার নাম, ফোন নম্বর, Gmail ও ৪ ডিজিটের পিন দিন
                </p>
              </>
            ) : (
              <>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
                  Gmail যাচাই করুন
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  আপনার Gmail ইনবক্সে পাঠানো ৬ ডিজিটের কোডটি দিন
                </p>
              </>
            )}
          </div>

          {stage === "details" && (
            <form onSubmit={handleDetails} className="mt-6 space-y-4">
              <div>
                <label htmlFor="name" className={labelClass}>
                  পুরো নাম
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
                    placeholder="আপনার পুরো নাম লিখুন"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="phone" className={labelClass}>
                  ফোন নম্বর (১১ ডিজিট)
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
                  এই মোবাইল নম্বরটিই আপনার লগইন আইডি হিসেবে ব্যবহৃত হবে
                </p>
              </div>

              <div>
                <label htmlFor="email" className={labelClass}>
                  Gmail ঠিকানা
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
                  গোপন পিন (৪ ডিজিট)
                </label>
                <div className="relative">
                  <KeyRound
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden
                  />
                  <input
                    id="pin"
                    type="password"
                    inputMode="numeric"
                    autoComplete="new-password"
                    placeholder="••••"
                    maxLength={4}
                    value={pin}
                    onChange={(event) => setPin(event.target.value)}
                    className={`${inputClass} pl-10 tracking-[0.35em]`}
                  />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  সাইন ইন করার জন্য এই ৪ ডিজিটের পিনটি মনে রাখুন
                </p>
              </div>

              {error && (
                <div className="rounded-xl border border-status-red/30 bg-status-red/10 px-4 py-3 text-sm text-status-red">
                  {error}
                </div>
              )}

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className={primaryButtonClass}
                >
                  {loading ? (
                    "কোড পাঠানো হচ্ছে…"
                  ) : (
                    <>
                      <span>যাচাইকরণ কোড পাঠান</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {stage === "email-code" && (
            <form onSubmit={handleVerifyEmail} className="mt-6 space-y-5">
              <div className="flex items-center gap-3 rounded-2xl border border-border bg-background/60 p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-crimson-600/15 text-crimson-500">
                  <Mail className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-semibold text-foreground">
                    {email}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    কোডটি আগামী ৫ মিনিট পর্যন্ত কার্যকর থাকবে
                  </p>
                </div>
              </div>

              <div>
                <label htmlFor="email-code" className={labelClass}>
                  ৬ ডিজিটের যাচাইকরণ কোড
                </label>
                <input
                  id="email-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="000000"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  className={`${inputClass} py-3 text-center font-mono text-xl font-bold tracking-[0.5em]`}
                />
              </div>

              {info && (
                <div className="rounded-xl border border-status-green/30 bg-status-green/10 px-4 py-3 text-sm text-status-green">
                  {info}
                </div>
              )}
              {error && (
                <div className="rounded-xl border border-status-red/30 bg-status-red/10 px-4 py-3 text-sm text-status-red">
                  {error}
                </div>
              )}

              <div className="space-y-3">
                <button
                  type="submit"
                  disabled={loading}
                  className={primaryButtonClass}
                >
                  {loading ? "যাচাই করা হচ্ছে…" : "যাচাই ও প্রোফাইলে যান"}
                </button>

                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-1.5 py-1.5 text-xs font-semibold text-muted-foreground transition hover:text-foreground disabled:opacity-60"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  কোড পাননি? আবার পাঠান
                </button>
              </div>

              <div className="rounded-xl border border-status-amber/40 bg-status-amber/10 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                <span className="font-semibold text-status-amber">
                  ডেভ মোড:
                </span>{" "}
                Gmail mail setup করা না থাকলে কোডটি ইমেইলে যাবে না — Next.js
                server console-এ{" "}
                <span className="font-mono font-semibold">[DEV MAIL]</span> লেখা
                দিয়ে কোডটি দেখা যাবে।
              </div>
            </form>
          )}

          <div className="mt-6 border-t border-border pt-5 text-center">
            <p className="text-sm text-muted-foreground">
              ইতিমধ্যে অ্যাকাউন্ট আছে?{" "}
              <Link
                href="/login"
                className="font-semibold text-crimson-500 underline-offset-4 transition hover:text-crimson-400 hover:underline"
              >
                সাইন ইন করুন
              </Link>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, Mail, Phone, User } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import {
  emailCodeSchema,
  registerStep1Schema,
  registerStep2Schema,
} from "@/lib/validations/auth";

/**
 * Registration (approved spec) — two steps, login is phone + PIN:
 *
 * Step 1/2: Full name, phone (11-digit BD), Gmail, and a 4-digit PIN.
 *   The server route /api/register/start creates the account (Better
 *   Auth's email-OTP verification only works for an existing user),
 *   stores the PIN as the account's credential hash, and sends a code
 *   to the Gmail address; the user confirms the code here, which marks
 *   the email verified.
 * Step 2/2: Remaining profile info (position, avatar URL, nickname,
 *   batting/bowling style, jersey number — all optional), saved via
 *   /api/register/complete. The account then has roles ["player"],
 *   teamId null, status "active". Afterwards the page signs the user
 *   in with phone + PIN (POST /api/pin-login, best effort) and sends
 *   them to /complete-profile to finish or skip the richer profile.
 */
type Stage = "details" | "email-code" | "profile";

const STAGE_STEP: Record<Stage, string> = {
  details: "ধাপ ১/২",
  "email-code": "ধাপ ১/২",
  profile: "ধাপ ২/২",
};

const BATTING_STYLE_SUGGESTIONS = ["Right-hand Bat", "Left-hand Bat"];
const BOWLING_STYLE_SUGGESTIONS = [
  "Right-arm Fast",
  "Right-arm Medium",
  "Right-arm Spin",
  "Left-arm Fast",
  "Left-arm Medium",
  "Left-arm Orthodox",
  "Left-arm Chinaman",
  "None",
];

export default function RegisterPage() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("details");
  const [name, setName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState("");
  const [code, setCode] = useState("");
  const [position, setPosition] = useState("");
  const [image, setImage] = useState("");
  const [nickname, setNickname] = useState("");
  const [battingStyle, setBattingStyle] = useState("");
  const [bowlingStyle, setBowlingStyle] = useState("");
  const [jerseyNumber, setJerseyNumber] = useState("");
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
    setLoading(false);
    if (verifyError) {
      setError(verifyError.message ?? "কোড মেলেনি, আবার চেষ্টা করুন");
      return;
    }
    setStage("profile");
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

  async function handleProfile(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const parsed = registerStep2Schema.safeParse({
      position,
      image,
      nickname,
      battingStyle,
      bowlingStyle,
      jerseyNumber: jerseyNumber.trim() === "" ? undefined : jerseyNumber,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "তথ্য সঠিক নয়");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/register/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          position: parsed.data.position || undefined,
          image: parsed.data.image || undefined,
          nickname: parsed.data.nickname || undefined,
          battingStyle: parsed.data.battingStyle || undefined,
          bowlingStyle: parsed.data.bowlingStyle || undefined,
          jerseyNumber: parsed.data.jerseyNumber,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        setError(data.error ?? "প্রোফাইল সংরক্ষণ করা যায়নি");
        return;
      }
    } catch {
      setError("সার্ভারের সাথে যোগাযোগ করা যাচ্ছে না, আবার চেষ্টা করুন");
      setLoading(false);
      return;
    }
    setLoading(false);

    // Registration is complete. Sign in right away with phone + PIN
    // (best effort — the complete-profile page works either way, and
    // /login is the fallback) and continue to /complete-profile.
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

  const inputClass =
    "w-full rounded-xl border border-border bg-background px-4 py-2.5 text-foreground outline-none transition focus:border-crimson-500";
  const labelClass = "mb-1.5 block text-sm font-medium";
  const primaryButtonClass =
    "rounded-full bg-crimson-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60";

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12">
      <section className="rounded-2xl border border-border bg-card p-6 shadow sm:p-8">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">নিবন্ধন</h1>
          <span className="rounded-full bg-gold-400 px-3 py-1 text-xs font-bold text-navy-950">
            {STAGE_STEP[stage]}
          </span>
        </div>

        {/* Step indicator */}
        <div className="mt-4 flex items-center gap-2" aria-hidden>
          <span className="h-2 flex-1 rounded-full bg-crimson-600" />
          <span
            className={`h-2 flex-1 rounded-full ${
              stage === "profile" ? "bg-crimson-600" : "bg-border"
            }`}
          />
        </div>

        {stage === "details" && (
          <form onSubmit={handleDetails} className="mt-6 flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">
              আপনার নাম, ফোন নম্বর, Gmail ঠিকানা ও একটি ৪ ডিজিটের পিন
              দিন। Gmail-এ একটি যাচাইকরণ কোড পাঠানো হবে।
            </p>
            <div>
              <label htmlFor="name" className={labelClass}>
                পুরো নাম
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <input
                  id="name"
                  type="text"
                  autoComplete="name"
                  placeholder="আপনার পুরো নাম"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className={`${inputClass} pl-10`}
                />
              </div>
            </div>
            <div>
              <label htmlFor="phone" className={labelClass}>
                ফোন নম্বর
              </label>
              <div className="relative">
                <Phone
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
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
                ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর — সাইন ইন এই নম্বর দিয়েই
                হবে
              </p>
            </div>
            <div>
              <label htmlFor="email" className={labelClass}>
                Gmail ঠিকানা
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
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
                পিন (৪ ডিজিট)
              </label>
              <div className="relative">
                <KeyRound
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <input
                  id="pin"
                  type="password"
                  inputMode="numeric"
                  autoComplete="new-password"
                  placeholder="৪ ডিজিটের পিন"
                  maxLength={4}
                  value={pin}
                  onChange={(event) => setPin(event.target.value)}
                  className={`${inputClass} pl-10`}
                />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                পরে ফোন নম্বর ও এই পিন দিয়েই সাইন ইন করবেন — পিনটি মনে
                রাখুন
              </p>
            </div>

            {error && (
              <p className="rounded-xl bg-status-red/15 px-4 py-2.5 text-sm text-status-red">
                {error}
              </p>
            )}

            <button type="submit" disabled={loading} className={primaryButtonClass}>
              {loading ? "কোড পাঠানো হচ্ছে…" : "যাচাইকরণ কোড পাঠান"}
            </button>
          </form>
        )}

        {stage === "email-code" && (
          <form onSubmit={handleVerifyEmail} className="mt-6 flex flex-col gap-4">
            <p className="rounded-xl bg-card-elevated px-4 py-3 text-sm">
              <span className="font-medium">{email}</span> ঠিকানায় কোড
              পাঠানো হয়েছে। কোডটি ৫ মিনিট পর্যন্ত কার্যকর থাকবে।
            </p>
            <div>
              <label htmlFor="email-code" className={labelClass}>
                ইমেইল যাচাইকরণ কোড
              </label>
              <input
                id="email-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="৬ ডিজিটের কোড"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                className={inputClass}
              />
            </div>

            {info && (
              <p className="rounded-xl bg-status-green/15 px-4 py-2.5 text-sm text-status-green">
                {info}
              </p>
            )}
            {error && (
              <p className="rounded-xl bg-status-red/15 px-4 py-2.5 text-sm text-status-red">
                {error}
              </p>
            )}

            <button type="submit" disabled={loading} className={primaryButtonClass}>
              {loading ? "যাচাই করা হচ্ছে…" : "কোড যাচাই করুন"}
            </button>
            <button
              type="button"
              onClick={handleResendCode}
              disabled={loading}
              className="text-sm font-medium text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline disabled:opacity-60"
            >
              কোড আবার পাঠান
            </button>

            <div className="rounded-xl border border-status-amber/40 bg-status-amber/10 px-4 py-3 text-xs text-muted-foreground">
              <span className="font-semibold text-status-amber">ডেভ মোড:</span>{" "}
              Gmail mail setup করা না থাকলে যাচাইকরণ কোডটি ইমেইলে যাবে না —
              Next.js server console-এ{" "}
              <span className="font-mono">[DEV MAIL]</span> লেখা দিয়ে কোডটি
              দেখা যাবে।
            </div>
          </form>
        )}

        {stage === "profile" && (
          <form onSubmit={handleProfile} className="mt-6 flex flex-col gap-4">
            <p className="rounded-xl bg-status-green/15 px-4 py-2.5 text-sm text-status-green">
              Gmail যাচাই সম্পন্ন হয়েছে। এবার বাকি তথ্য দিন — সবই
              ঐচ্ছিক, চাইলে খালি রেখেও শেষ করা যাবে।
            </p>
            <div>
              <label htmlFor="position" className={labelClass}>
                পজিশন (ঐচ্ছিক)
              </label>
              <input
                id="position"
                type="text"
                placeholder="যেমন: Batsman, Bowler, All-rounder"
                value={position}
                onChange={(event) => setPosition(event.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="image" className={labelClass}>
                প্রোফাইল ছবির URL (ঐচ্ছিক)
              </label>
              <input
                id="image"
                type="url"
                placeholder="https://…"
                value={image}
                onChange={(event) => setImage(event.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="nickname" className={labelClass}>
                ডাকনাম (ঐচ্ছিক)
              </label>
              <input
                id="nickname"
                type="text"
                placeholder="যেমন: Tiger, Rocket"
                value={nickname}
                onChange={(event) => setNickname(event.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="jerseyNumber" className={labelClass}>
                জার্সি নম্বর (ঐচ্ছিক)
              </label>
              <input
                id="jerseyNumber"
                type="number"
                inputMode="numeric"
                min={0}
                max={999}
                placeholder="যেমন: 7"
                value={jerseyNumber}
                onChange={(event) => setJerseyNumber(event.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="battingStyle" className={labelClass}>
                ব্যাটিং স্টাইল (ঐচ্ছিক)
              </label>
              <input
                id="battingStyle"
                type="text"
                list="batting-style-suggestions"
                placeholder="যেমন: Right-hand Bat"
                value={battingStyle}
                onChange={(event) => setBattingStyle(event.target.value)}
                className={inputClass}
              />
              <datalist id="batting-style-suggestions">
                {BATTING_STYLE_SUGGESTIONS.map((suggestion) => (
                  <option key={suggestion} value={suggestion} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="bowlingStyle" className={labelClass}>
                বোলিং স্টাইল (ঐচ্ছিক)
              </label>
              <input
                id="bowlingStyle"
                type="text"
                list="bowling-style-suggestions"
                placeholder="যেমন: Right-arm Fast"
                value={bowlingStyle}
                onChange={(event) => setBowlingStyle(event.target.value)}
                className={inputClass}
              />
              <datalist id="bowling-style-suggestions">
                {BOWLING_STYLE_SUGGESTIONS.map((suggestion) => (
                  <option key={suggestion} value={suggestion} />
                ))}
              </datalist>
            </div>

            {error && (
              <p className="rounded-xl bg-status-red/15 px-4 py-2.5 text-sm text-status-red">
                {error}
              </p>
            )}

            <button type="submit" disabled={loading} className={primaryButtonClass}>
              {loading ? "সংরক্ষণ করা হচ্ছে…" : "নিবন্ধন সম্পন্ন করুন"}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-muted-foreground">
          ইতিমধ্যে অ্যাকাউন্ট আছে?{" "}
          <Link
            href="/login"
            className="font-semibold text-crimson-500 underline-offset-4 hover:underline"
          >
            সাইন ইন করুন
          </Link>
        </p>
      </section>
    </main>
  );
}

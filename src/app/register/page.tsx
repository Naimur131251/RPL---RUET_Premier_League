"use client";

import { useState, useRef, type FormEvent, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  KeyRound,
  Mail,
  Phone,
  User,
  Eye,
  EyeOff,
  Check,
  Upload,
  Link2,
  X,
  Shield,
  Hash,
  // Sparkles,
  CheckCircle2,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { uploadImage } from "@/lib/upload";
import {
  emailCodeSchema,
  registerStep1Schema,
  registerStep2Schema,
} from "@/lib/validations/auth";

type Stage = "details" | "email-code" | "profile";

const STAGE_STEP: Record<Stage, string> = {
  details: "ধাপ ১/২",
  "email-code": "ধাপ ১/২",
  profile: "ধাপ ২/২",
};

const POSITION_OPTIONS = [
  { value: "Batsman", label: "Batsman", bn: "ব্যাটসম্যান" },
  { value: "Bowler", label: "Bowler", bn: "বোলার" },
  { value: "All-rounder", label: "All-rounder", bn: "অলরাউন্ডার" },
  { value: "Wicket-keeper", label: "Wicket-keeper", bn: "উইকেট-কিপার" },
];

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
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [stage, setStage] = useState<Stage>("details");
  const [name, setName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [code, setCode] = useState("");
  const [emailVerifiedAnim, setEmailVerifiedAnim] = useState(false);

  // Step 2 profile fields
  const [position, setPosition] = useState("");
  const [image, setImage] = useState("");
  const [imageMode, setImageMode] = useState<"upload" | "url">("upload");
  const [uploading, setUploading] = useState(false);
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

    // ভেরিফিকেশন সফল হলে অ্যানিমেশন দেখিয়ে পরের ধাপে যাবে
    setEmailVerifiedAnim(true);
    setTimeout(() => {
      setEmailVerifiedAnim(false);
      setStage("profile");
    }, 1500);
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

  function clearImage() {
    setImage("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleImageFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const url = await uploadImage(file);
      setImage(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ছবি আপলোড করা যায়নি");
      setImageMode("url");
    } finally {
      setUploading(false);
    }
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
    "w-full rounded-xl border border-border bg-background/80 px-4 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-crimson-500 focus:ring-2 focus:ring-crimson-500/20";
  const labelClass =
    "mb-1.5 block text-xs font-semibold uppercase tracking-wider text-foreground/80";
  const primaryButtonClass =
    "w-full rounded-xl bg-crimson-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-crimson-600/20 transition hover:bg-crimson-500 disabled:pointer-events-none disabled:opacity-60";

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-10 sm:px-6">
      <section className="overflow-hidden rounded-3xl border border-border bg-card shadow-xl">
        <div className="p-6 sm:p-8">
          {/* Header & Step Badge */}
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
              নিবন্ধন
            </h1>
            <span className="rounded-full bg-gold-400 px-3.5 py-1 text-xs font-black text-navy-950 shadow-sm">
              {STAGE_STEP[stage]}
            </span>
          </div>

          {/* Step Indicator */}
          <div className="mt-4 flex items-center gap-2" aria-hidden>
            <span className="h-2 flex-1 rounded-full bg-crimson-600 transition-all" />
            <span
              className={`h-2 flex-1 rounded-full transition-all ${
                stage === "profile" ? "bg-crimson-600" : "bg-border"
              }`}
            />
          </div>

          {/* STAGE 1: DETAILS */}
          {stage === "details" && (
            <form onSubmit={handleDetails} className="mt-6 space-y-4">
              <p className="text-sm leading-relaxed text-muted-foreground">
                আপনার নাম, ফোন নম্বর, Gmail ঠিকানা ও একটি ৪ ডিজিটের পিন দিন।
                Gmail-এ একটি যাচাইকরণ কোড পাঠানো হবে।
              </p>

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
                  পিন (৪ ডিজিট)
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
                    aria-label={showPin ? "পিন লুকান" : "পিন দেখুন"}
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
                  পরে ফোন নম্বর ও এই পিন দিয়েই সাইন ইন করবেন — পিনটি মনে রাখুন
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
                {loading ? "কোড পাঠানো হচ্ছে…" : "যাচাইকরণ কোড পাঠান"}
              </button>
            </form>
          )}

          {/* STAGE 1.5: EMAIL OTP VERIFICATION */}
          {/* STAGE 1.5: EMAIL OTP VERIFICATION */}
          {stage === "email-code" &&
            (emailVerifiedAnim ? (
              <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-status-green/30 bg-status-green/5 px-6 py-10 text-center">
                {/* Animated Verified Icon */}
                <div className="relative flex h-20 w-20 items-center justify-center">
                  <span className="absolute inset-0 animate-ping rounded-full bg-status-green/25" />
                  <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-status-green text-white shadow-lg shadow-status-green/30">
                    <Check className="h-9 w-9 stroke-3 animate-bounce" />
                  </span>
                </div>

                <h2 className="mt-5 text-xl font-extrabold text-foreground">
                  ইমেইল যাচাই সম্পন্ন হয়েছে!
                </h2>
                <p className="mt-1.5 text-sm text-muted-foreground">
                  <span className="font-semibold text-status-green">
                    {email}
                  </span>{" "}
                  সফলভাবে যাচাই হয়েছে। পরবর্তী ধাপে নেওয়া হচ্ছে…
                </p>

                {/* Smooth loading bar */}
                <div className="mt-5 h-1.5 w-44 overflow-hidden rounded-full bg-border">
                  <div className="h-full w-full origin-left animate-pulse rounded-full bg-linear-to-r from-status-green to-gold-400" />
                </div>
              </div>
            ) : (
              <form onSubmit={handleVerifyEmail} className="mt-6 space-y-4">
                <div className="rounded-2xl border border-border bg-background/50 px-4 py-3.5 text-sm leading-relaxed">
                  <span className="font-bold text-foreground">{email}</span>{" "}
                  ঠিকানায় কোড পাঠানো হয়েছে। কোডটি ৫ মিনিট পর্যন্ত কার্যকর
                  থাকবে।
                </div>

                <div>
                  <label htmlFor="email-code-0" className={labelClass}>
                    ইমেইল যাচাইকরণ কোড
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
                          aria-label={`কোডের ${idx + 1} নম্বর ডিজিট`}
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
                  {loading ? "যাচাই করা হচ্ছে…" : "কোড যাচাই করুন"}
                </button>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={handleResendCode}
                    disabled={loading}
                    className="text-xs font-semibold text-muted-foreground underline-offset-4 transition hover:text-crimson-500 hover:underline disabled:opacity-60"
                  >
                    কোড আবার পাঠান
                  </button>
                </div>

                <div className="rounded-xl border border-status-amber/40 bg-status-amber/10 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                  <span className="font-semibold text-status-amber">
                    ডেভ মোড:
                  </span>{" "}
                  Gmail mail setup করা না থাকলে যাচাইকরণ কোডটি ইমেইলে যাবে না —
                  Next.js server console-এ{" "}
                  <span className="font-mono">[DEV MAIL]</span> লেখা দিয়ে কোডটি
                  দেখা যাবে।
                </div>
              </form>
            ))}

          {/* STAGE 2: PLAYER PROFILE */}
          {stage === "profile" && (
            <form onSubmit={handleProfile} className="mt-6 space-y-5">
              <div className="flex items-start gap-2.5 rounded-2xl border border-status-green/30 bg-status-green/10 px-4 py-3 text-sm text-status-green">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Gmail যাচাই সম্পন্ন হয়েছে। এবার বাকি তথ্য দিন — সবই ঐচ্ছিক,
                  চাইলে খালি রেখেও শেষ করা যাবে।
                </span>
              </div>

              {/* Photo Upload or URL */}
              <div className="rounded-2xl border border-border bg-background/40 p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className={labelClass}>প্রোফাইল ছবি (ঐচ্ছিক)</span>
                  <div className="inline-flex rounded-lg border border-border bg-card p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setImageMode("upload");
                        clearImage();
                      }}
                      className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                        imageMode === "upload"
                          ? "bg-crimson-600 text-white"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Upload className="h-3 w-3" />
                      আপলোড
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setImageMode("url");
                        clearImage();
                      }}
                      className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                        imageMode === "url"
                          ? "bg-crimson-600 text-white"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Link2 className="h-3 w-3" />
                      URL
                    </button>
                  </div>
                </div>

                {imageMode === "upload" ? (
                  <div>
                    {image ? (
                      <div className="flex items-center gap-4">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={image}
                          alt="Profile preview"
                          className="h-16 w-16 rounded-2xl border border-border object-cover shadow-sm"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium text-status-green">
                            {image}
                          </p>
                          <button
                            type="button"
                            onClick={clearImage}
                            className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-status-red/15 px-2.5 py-1 text-xs font-medium text-status-red transition hover:bg-status-red/25"
                          >
                            <X className="h-3 w-3" />
                            মুছে ফেলুন
                          </button>
                        </div>
                      </div>
                    ) : (
                      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 px-4 py-4 text-center transition hover:border-crimson-500/60 hover:bg-crimson-600/5">
                        <Upload className="h-5 w-5 text-crimson-500" />
                        <span className="mt-1.5 text-xs font-semibold text-foreground">
                          {uploading
                            ? "ছবি আপলোড হচ্ছে…"
                            : "ছবি নির্বাচন করতে ক্লিক করুন"}
                        </span>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          disabled={uploading}
                          onChange={handleImageFile}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                ) : (
                  <input
                    id="image"
                    type="url"
                    placeholder="https://…"
                    value={image}
                    onChange={(event) => setImage(event.target.value)}
                    className={inputClass}
                  />
                )}
              </div>

              {/* Position Radio Cards */}
              <div>
                <span className={labelClass}>পজিশন (ঐচ্ছিক)</span>
                <div className="grid grid-cols-2 gap-2.5">
                  {POSITION_OPTIONS.map((opt) => {
                    const isSelected =
                      position.toLowerCase() === opt.value.toLowerCase();
                    return (
                      <label
                        key={opt.value}
                        className={`cursor-pointer rounded-xl border p-3 transition-all ${
                          isSelected
                            ? "border-crimson-500 bg-crimson-600/10 ring-1 ring-crimson-500"
                            : "border-border bg-background/60 hover:border-crimson-500/40"
                        }`}
                      >
                        <input
                          type="radio"
                          name="reg-position"
                          value={opt.value}
                          checked={isSelected}
                          onChange={() => setPosition(opt.value)}
                          onClick={() => {
                            if (isSelected) setPosition("");
                          }}
                          className="sr-only"
                        />
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-semibold text-foreground">
                              {opt.label}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {opt.bn}
                            </p>
                          </div>
                          <span
                            className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                              isSelected
                                ? "border-crimson-500 bg-crimson-600"
                                : "border-muted-foreground/40"
                            }`}
                          >
                            {isSelected && (
                              <span className="h-1.5 w-1.5 rounded-full bg-white" />
                            )}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Nickname & Jersey Number */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="nickname" className={labelClass}>
                    ডাকনাম (ঐচ্ছিক)
                  </label>
                  <div className="relative">
                    <Shield className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      id="nickname"
                      type="text"
                      placeholder="যেমন: Tiger, Rocket"
                      value={nickname}
                      onChange={(event) => setNickname(event.target.value)}
                      className={`${inputClass} pl-10`}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="jerseyNumber" className={labelClass}>
                    জার্সি নম্বর (ঐচ্ছিক)
                  </label>
                  <div className="relative">
                    <Hash className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      id="jerseyNumber"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={999}
                      placeholder="যেমন: 7"
                      value={jerseyNumber}
                      onChange={(event) => setJerseyNumber(event.target.value)}
                      className={`${inputClass} pl-10`}
                    />
                  </div>
                </div>
              </div>

              {/* Batting Style Chips */}
              <div>
                <span className={labelClass}>ব্যাটিং স্টাইল (ঐচ্ছিক)</span>
                <div className="flex flex-wrap gap-2">
                  {BATTING_STYLE_SUGGESTIONS.map((style) => {
                    const active =
                      battingStyle.toLowerCase() === style.toLowerCase();
                    return (
                      <button
                        key={style}
                        type="button"
                        onClick={() => setBattingStyle(active ? "" : style)}
                        className={`inline-flex items-center gap-1 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                          active
                            ? "border-crimson-500 bg-crimson-600 text-white"
                            : "border-border bg-background/70 text-muted-foreground hover:border-crimson-500/40 hover:text-foreground"
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                        {style}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Bowling Style Chips */}
              <div>
                <span className={labelClass}>বোলিং স্টাইল (ঐচ্ছিক)</span>
                <div className="flex flex-wrap gap-2">
                  {BOWLING_STYLE_SUGGESTIONS.map((style) => {
                    const active =
                      bowlingStyle.toLowerCase() === style.toLowerCase();
                    return (
                      <button
                        key={style}
                        type="button"
                        onClick={() => setBowlingStyle(active ? "" : style)}
                        className={`inline-flex items-center gap-1 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                          active
                            ? "border-crimson-500 bg-crimson-600 text-white"
                            : "border-border bg-background/70 text-muted-foreground hover:border-crimson-500/40 hover:text-foreground"
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                        {style}
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && (
                <p className="rounded-xl border border-status-red/30 bg-status-red/10 px-4 py-3 text-sm text-status-red">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading || uploading}
                className={primaryButtonClass}
              >
                {loading ? "সংরক্ষণ করা হচ্ছে…" : "নিবন্ধন সম্পন্ন করুন"}
              </button>
            </form>
          )}

          <p className="mt-6 border-t border-border/60 pt-5 text-center text-sm text-muted-foreground">
            ইতিমধ্যে অ্যাকাউন্ট আছে?{" "}
            <Link
              href="/login"
              className="font-semibold text-crimson-500 underline-offset-4 hover:underline"
            >
              সাইন ইন করুন
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}

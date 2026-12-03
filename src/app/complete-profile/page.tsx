"use client";

import {
  useState,
  useRef,
  useSyncExternalStore,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Upload,
  Link2,
  X,
  Check,
  Shield,
  Hash,
  Sparkles,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import { uploadImage } from "@/lib/upload";
import { registerStep2Schema } from "@/lib/validations/auth";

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

export default function CompleteProfilePage() {
  const router = useRouter();
  const { t, lang } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const storedEmail = useSyncExternalStore(
    () => () => {},
    () => window.sessionStorage.getItem("rpl:register-email"),
    () => "__unchecked__",
  );
  const emailChecked = storedEmail !== "__unchecked__";
  const email = emailChecked ? storedEmail : null;

  const [image, setImage] = useState("");
  const [imageMode, setImageMode] = useState<"upload" | "url">("upload");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [nickname, setNickname] = useState("");
  const [jerseyNumber, setJerseyNumber] = useState("");
  const [battingStyle, setBattingStyle] = useState("");
  const [bowlingStyle, setBowlingStyle] = useState("");
  const [position, setPosition] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  function clearImage() {
    setImage("");
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleImageFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      const url = await uploadImage(file);
      setImage(url);
    } catch (uploadFailure) {
      setUploadError(
        uploadFailure instanceof Error
          ? uploadFailure.message
          : t("imageUploadFailed"),
      );
      setImageMode("url");
    } finally {
      setUploading(false);
    }
  }

  /** Validate the form fields; returns the parsed data or null
   *  (with the error already shown). Shared by every save path. */
  function validateForm() {
    const parsed = registerStep2Schema.safeParse({
      position,
      image,
      nickname,
      battingStyle,
      bowlingStyle,
      jerseyNumber: jerseyNumber.trim() === "" ? undefined : jerseyNumber,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? t("invalidInfo"));
      return null;
    }
    return parsed.data;
  }

  /** The original save (POST /api/register/complete), unchanged.
   *  Returns true when the profile was saved. */
  async function performSave(): Promise<boolean> {
    if (!email) return false;
    const data = validateForm();
    if (!data) return false;
    setSaving(true);
    try {
      const response = await fetch("/api/register/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          position: data.position || undefined,
          image: data.image || undefined,
          nickname: data.nickname || undefined,
          battingStyle: data.battingStyle || undefined,
          bowlingStyle: data.bowlingStyle || undefined,
          jerseyNumber: data.jerseyNumber,
        }),
      });
      const body = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        setError(body.error ?? t("profileSaveFailed"));
        return false;
      }
      return true;
    } catch {
      setError(t("profileSaveFailed"));
      return false;
    } finally {
      setSaving(false);
    }
  }

  /** The tick-spark success animation, then the dashboard
   *  (Coder's choice, 2026-12-01). Every finishing path ends here. */
  function finishWithTick() {
    window.sessionStorage.removeItem("rpl:register-email");
    setSaved(true);
    setTimeout(() => {
      router.push("/player");
      router.refresh();
    }, 1800);
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!email) return;
    if (await performSave()) finishWithTick();
  }

  function handleSkip() {
    router.push("/player");
  }

  const inputClass =
    "w-full rounded-xl border border-border bg-background/80 px-4 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-crimson-500 focus:ring-2 focus:ring-crimson-500/20";
  const labelClass =
    "mb-1.5 block text-xs font-semibold uppercase tracking-wider text-foreground/80";
  // const optionalSuffix = ` (${t("optional")})`;

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-10 sm:px-6">
      <section className="overflow-hidden rounded-3xl border border-border bg-card shadow-xl">
        <div className="p-6 sm:p-8">
          {saved ? (
            <div className="flex flex-col items-center justify-center px-2 py-10 text-center">
              {/* Tick-spark success animation (CSS in globals.css): the
                  green circle pops in, the white tick draws itself, then
                  a ring of sparks bursts outward. Shown after Save,
                  before the dashboard redirect. */}
              <svg
                viewBox="0 0 100 100"
                className="h-24 w-24 overflow-visible text-status-green"
                fill="none"
                aria-hidden
              >
                <g
                  className="tick-sparks"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                >
                  {Array.from({ length: 12 }).map((_, i) => {
                    const angle = (i * Math.PI) / 6;
                    const cos = Math.cos(angle);
                    const sin = Math.sin(angle);
                    return (
                      <line
                        key={i}
                        x1={50 + 35 * cos}
                        y1={50 + 35 * sin}
                        x2={50 + 43 * cos}
                        y2={50 + 43 * sin}
                      />
                    );
                  })}
                  {Array.from({ length: 8 }).map((_, i) => {
                    const angle = ((i * 45 + 22.5) * Math.PI) / 180;
                    return (
                      <circle
                        key={`dot-${i}`}
                        cx={50 + 45 * Math.cos(angle)}
                        cy={50 + 45 * Math.sin(angle)}
                        r="1.8"
                        fill="currentColor"
                        stroke="none"
                      />
                    );
                  })}
                </g>
                <circle
                  cx="50"
                  cy="50"
                  r="26"
                  fill="currentColor"
                  className="tick-circle"
                />
                <path
                  d="M38 51 L46 59 L63 41"
                  stroke="white"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="tick-check"
                />
              </svg>
              <h2 className="mt-5 text-xl font-extrabold text-foreground">
                {t("profileSaved")}
              </h2>
              <div className="mt-5 h-1.5 w-44 overflow-hidden rounded-full bg-border">
                <div className="h-full w-full origin-left animate-pulse rounded-full bg-linear-to-r from-status-green to-gold-400" />
              </div>
            </div>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-crimson-500 mb-5">
                <Sparkles className="h-3.5 w-3.5" />
                {t("playerProfileEyebrow" as MessageKey)}
              </span>
              {/* Top Skip Action Bar Above Card */}
              <div className="-mt-10 -mr-3 flex justify-end">
                <button
                  type="button"
                  onClick={handleSkip}
                  disabled={saving}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-card/80 px-3.5 py-1 text-xs font-semibold text-muted-foreground transition hover:border-gold-400 hover:text-gold-400 disabled:opacity-60"
                >
                  <span>{t("skipForNow" as MessageKey)}</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-foreground">
                {t("completeProfileTitle" as MessageKey)}
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {t("completeProfileSubtitle" as MessageKey)}
              </p>

              {emailChecked && !email && (
                <div className="mt-6 flex flex-col gap-4">
                  <p className="rounded-2xl border border-status-amber/40 bg-status-amber/10 px-4 py-3.5 text-sm text-muted-foreground">
                    {t("completeProfileNoEmail" as MessageKey)}
                  </p>
                  <Link
                    href="/login"
                    className="rounded-xl bg-crimson-600 px-5 py-3 text-center text-sm font-semibold text-white shadow-md shadow-crimson-600/20 transition hover:bg-crimson-500"
                  >
                    {t("signIn")}
                  </Link>
                  <button
                    type="button"
                    onClick={handleSkip}
                    className="text-sm font-medium text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline"
                  >
                    {t("skipForNow" as MessageKey)}
                  </button>
                </div>
              )}

              {emailChecked && email && (
                <form onSubmit={handleSave} className="mt-6 space-y-5">
                  {/* Profile Photo Upload or URL */}
                  <div className="rounded-2xl border border-border bg-background/40 p-4">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className={labelClass}>
                        {t("profileImage" as MessageKey)}
                        {/* {optionalSuffix} */}
                      </span>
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
                          {t("upload")}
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
                              <p className="flex items-center gap-1 truncate text-xs font-medium text-status-green">
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">{image}</span>
                              </p>
                              <button
                                type="button"
                                onClick={clearImage}
                                className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-status-red/15 px-2.5 py-1 text-xs font-medium text-status-red transition hover:bg-status-red/25"
                              >
                                <X className="h-3 w-3" />
                                {t("removePhoto")}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 px-4 py-4 text-center transition hover:border-crimson-500/60 hover:bg-crimson-600/5">
                            <Upload className="h-5 w-5 text-crimson-500" />
                            <span className="mt-1.5 text-xs font-semibold text-foreground">
                              {uploading
                                ? t("uploadingImage" as MessageKey)
                                : t("selectPhotoClick")}
                            </span>
                            <input
                              ref={fileInputRef}
                              id="profile-image-file"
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
                        id="profile-image-url"
                        type="url"
                        placeholder="https://…"
                        value={image}
                        onChange={(event) => setImage(event.target.value)}
                        className={inputClass}
                      />
                    )}

                    {uploadError && (
                      <p className="mt-2 text-xs text-status-red">
                        {uploadError}
                      </p>
                    )}
                  </div>

                  {/* Position Radio Cards */}
                  <div>
                    <span className={labelClass}>
                      {t("position")}
                      {/* {optionalSuffix} */}
                    </span>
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
                              name="cp-position"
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
                                  {lang === "bn" ? opt.bn : opt.label}
                                </p>
                                <p className="text-[11px] text-muted-foreground">
                                  {lang === "bn" ? opt.label : opt.bn}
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
                        {t("nickname" as MessageKey)}
                        {/* {optionalSuffix} */}
                      </label>
                      <div className="relative">
                        <Shield className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <input
                          id="nickname"
                          type="text"
                          placeholder={t("nicknamePlaceholder" as MessageKey)}
                          value={nickname}
                          onChange={(event) => setNickname(event.target.value)}
                          className={`${inputClass} pl-10`}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="jerseyNumber" className={labelClass}>
                        {t("jerseyNumber" as MessageKey)}
                        {/* {optionalSuffix} */}
                      </label>
                      <div className="relative">
                        <Hash className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <input
                          id="jerseyNumber"
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={999}
                          placeholder="7"
                          value={jerseyNumber}
                          onChange={(event) =>
                            setJerseyNumber(event.target.value)
                          }
                          className={`${inputClass} pl-10`}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Batting Style Chips */}
                  <div>
                    <span className={labelClass}>
                      {t("battingStyle" as MessageKey)}
                      {/* {optionalSuffix} */}
                    </span>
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
                    <span className={labelClass}>
                      {t("bowlingStyle" as MessageKey)}
                      {/* {optionalSuffix} */}
                    </span>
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
                    disabled={saving || uploading}
                    className="w-full rounded-xl bg-crimson-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-crimson-600/20 transition hover:bg-crimson-500 disabled:pointer-events-none disabled:opacity-60"
                  >
                    {saving
                      ? t("completeProfileSaving" as MessageKey)
                      : t("saveAndContinue" as MessageKey)}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </section>
    </main>
  );
}

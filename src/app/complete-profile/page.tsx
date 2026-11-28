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
  Shield,
  Hash,
  Sparkles,
  SkipForward,
  Check,
} from "lucide-react";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import { uploadImage } from "@/lib/upload";
import { registerStep2Schema } from "@/lib/validations/auth";
import Image from "next/image";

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
  const { t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const storedEmail = useSyncExternalStore(
    () => () => {},
    () => window.sessionStorage.getItem("rpl:register-email"),
    () => "__unchecked__",
  );
  const emailChecked = storedEmail !== "__unchecked__";
  const email = emailChecked ? storedEmail : null;

  const [imageMode, setImageMode] = useState<"upload" | "url">("upload");
  const [image, setImage] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [nickname, setNickname] = useState("");
  const [jerseyNumber, setJerseyNumber] = useState("");
  const [battingStyle, setBattingStyle] = useState("");
  const [bowlingStyle, setBowlingStyle] = useState("");
  const [position, setPosition] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function clearImage() {
    setImage("");
    setImagePreview(null);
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
      setImagePreview(url);
    } catch (uploadFailure) {
      setUploadError(
        uploadFailure instanceof Error
          ? uploadFailure.message
          : "ছবি আপলোড করা যায়নি",
      );
      setImageMode("url");
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!email) return;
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
    setSaving(true);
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
        setError(data.error ?? t("profileSaveFailed"));
        return;
      }
      window.sessionStorage.removeItem("rpl:register-email");
      router.push("/player");
      router.refresh();
    } catch {
      setError(t("profileSaveFailed"));
    } finally {
      setSaving(false);
    }
  }

  function handleSkip() {
    router.push("/player");
  }

  const inputClass =
    "w-full rounded-xl border border-border bg-background/80 px-4 py-2.5 text-sm text-foreground outline-none transition-all placeholder:text-muted-foreground/60 focus:border-crimson-500 focus:ring-2 focus:ring-crimson-500/20";
  const labelClass =
    "mb-1.5 block text-xs font-semibold uppercase tracking-wider text-foreground/80";
  const optionalSuffix = ` ${t("optional")}`;

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-10 sm:px-6">
      <section className="overflow-hidden rounded-3xl border border-border bg-card shadow-xl">
        <div className="h-1.5 w-full bg-linear-to-r from-crimson-600 via-crimson-500 to-gold-400" />

        <div className="p-6 sm:p-8">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-crimson-500">
            <Sparkles className="h-3.5 w-3.5" />
            প্লেয়ার প্রোফাইল
          </span>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
            {t("completeProfileTitle" as MessageKey)}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("completeProfileSubtitle" as MessageKey)}
          </p>

          {emailChecked && !email && (
            <div className="mt-6 flex flex-col gap-4">
              <p className="rounded-xl border border-status-amber/40 bg-status-amber/10 px-4 py-3 text-sm text-muted-foreground">
                {t("completeProfileNoEmail" as MessageKey)}
              </p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleSkip}
                  className="flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-background/70 px-5 py-3 text-sm font-semibold text-foreground/85 transition hover:border-gold-400 hover:bg-gold-400/10 hover:text-foreground"
                >
                  <SkipForward className="h-4 w-4 text-gold-400" />
                  <span>{t("skipForNow" as MessageKey)}</span>
                </button>
                <Link
                  href="/login"
                  className="flex flex-1 items-center justify-center rounded-xl bg-crimson-600 px-5 py-3 text-center text-sm font-semibold text-white shadow-md shadow-crimson-600/20 transition hover:bg-crimson-500"
                >
                  {t("signIn")}
                </Link>
              </div>
            </div>
          )}

          {emailChecked && email && (
            <form onSubmit={handleSave} className="mt-6 space-y-5">
              {/* Profile Image Upload OR URL */}
              <div className="rounded-2xl border border-border bg-background/40 p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-foreground/80">
                    {t("profileImage" as MessageKey)}
                    {optionalSuffix}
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
                    {imagePreview ? (
                      <div className="flex items-center gap-4">
                        <Image
                          src={imagePreview}
                          alt="Profile preview"
                          className="h-16 w-16 rounded-2xl border border-border object-cover shadow-sm"
                          width={500}
                          height={500}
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
                      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 px-4 py-5 text-center transition hover:border-crimson-500/60 hover:bg-crimson-600/5">
                        <Upload className="h-6 w-6 text-crimson-500" />
                        <span className="mt-2 text-xs font-semibold text-foreground">
                          {uploading
                            ? t("uploadingImage" as MessageKey)
                            : "ছবি নির্বাচন করতে ক্লিক করুন"}
                        </span>
                        <span className="mt-0.5 text-[11px] text-muted-foreground">
                          PNG, JPG বা WebP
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
                  <div className="space-y-2.5">
                    <input
                      id="profile-image-url"
                      type="url"
                      placeholder="https://example.com/photo.jpg"
                      value={image}
                      onChange={(event) => {
                        setImage(event.target.value);
                        setImagePreview(event.target.value || null);
                      }}
                      className={inputClass}
                    />
                    {imagePreview && (
                      <div className="flex items-center gap-3 pt-1">
                        <Image
                          src={imagePreview}
                          alt="URL preview"
                          onError={() => setImagePreview(null)}
                          className="h-12 w-12 rounded-xl border border-border object-cover"
                          width={500}
                          height={500}
                        />
                        <span className="text-xs text-muted-foreground">
                          ছবির প্রিভিউ
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {uploadError && (
                  <p className="mt-2 text-xs text-status-red">{uploadError}</p>
                )}
              </div>

              {/* Nickname & Jersey Number */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="nickname" className={labelClass}>
                    {t("nickname" as MessageKey)}
                    {optionalSuffix}
                  </label>
                  <div className="relative">
                    <Shield
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden
                    />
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
                    {optionalSuffix}
                  </label>
                  <div className="relative">
                    <Hash
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden
                    />
                    <input
                      id="jerseyNumber"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={999}
                      placeholder="7"
                      value={jerseyNumber}
                      onChange={(event) => setJerseyNumber(event.target.value)}
                      className={`${inputClass} pl-10`}
                    />
                  </div>
                </div>
              </div>

              {/* Position Radio Cards */}
              <div>
                <span className={labelClass}>
                  {t("position")}
                  {optionalSuffix}
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  {POSITION_OPTIONS.map((opt) => {
                    const isSelected = position === opt.value;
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
                          name="position"
                          value={opt.value}
                          checked={isSelected}
                          onChange={() =>
                            setPosition(isSelected ? "" : opt.value)
                          }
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

              {/* Batting Style Chips */}
              <div>
                <span className={labelClass}>
                  {t("battingStyle" as MessageKey)}
                  {optionalSuffix}
                </span>
                <div className="flex flex-wrap gap-2">
                  {BATTING_STYLE_SUGGESTIONS.map((style) => {
                    const active = battingStyle === style;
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
                  {optionalSuffix}
                </span>
                <div className="flex flex-wrap gap-2">
                  {BOWLING_STYLE_SUGGESTIONS.map((style) => {
                    const active = bowlingStyle === style;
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
                <div className="rounded-xl border border-status-red/30 bg-status-red/10 px-4 py-3 text-sm text-status-red">
                  {error}
                </div>
              )}

              {/* Left: Skip | Right: Save & Continue */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleSkip}
                  disabled={saving}
                  className="flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-border bg-background/70 px-5 py-3 text-sm font-semibold text-foreground/85 transition hover:border-gold-400 hover:bg-gold-400/10 hover:text-foreground disabled:pointer-events-none disabled:opacity-60"
                >
                  <SkipForward className="h-4 w-4 text-gold-400" />
                  <span>{t("skipForNow" as MessageKey)}</span>
                </button>

                <button
                  type="submit"
                  disabled={saving || uploading}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-crimson-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-crimson-600/20 transition-all hover:bg-crimson-500 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-60"
                >
                  {saving
                    ? t("completeProfileSaving" as MessageKey)
                    : t("saveAndContinue" as MessageKey)}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}

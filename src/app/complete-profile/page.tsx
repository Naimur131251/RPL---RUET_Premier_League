"use client";

import { useState, useSyncExternalStore, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import { uploadImage } from "@/lib/upload";
import { registerStep2Schema } from "@/lib/validations/auth";

/**
 * Complete-your-profile page (2026-11-28).
 *
 * Registration sends the user here after step 2: the register page
 * stashes the account email in sessionStorage ("rpl:register-email")
 * and attempts a phone + PIN sign-in, so the user usually arrives
 * already logged in. Everything on this page is optional — "Save &
 * Continue" persists the fields through POST /api/register/complete
 * (the same endpoint registration step 2 uses), and "Skip" goes
 * straight to /player without saving anything.
 *
 * The profile photo is uploaded via /api/upload-image (ImgBB). If the
 * upload fails or the service is not configured (503), a plain
 * image-URL input appears as the fallback, matching the URL field
 * registration already had.
 *
 * If the stashed email is missing (e.g. the user opened this page
 * directly), saving is impossible — the page says so honestly and
 * links to /login instead of pretending.
 */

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

  // The stashed email exists only in the browser's sessionStorage;
  // useSyncExternalStore reads it without a setState-in-effect. The
  // server snapshot is a sentinel meaning "not checked yet".
  const storedEmail = useSyncExternalStore(
    () => () => {},
    () => window.sessionStorage.getItem("rpl:register-email"),
    () => "__unchecked__"
  );
  const emailChecked = storedEmail !== "__unchecked__";
  const email = emailChecked ? storedEmail : null;
  const [image, setImage] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showUrlFallback, setShowUrlFallback] = useState(false);
  const [nickname, setNickname] = useState("");
  const [jerseyNumber, setJerseyNumber] = useState("");
  const [battingStyle, setBattingStyle] = useState("");
  const [bowlingStyle, setBowlingStyle] = useState("");
  const [position, setPosition] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleImageFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      const url = await uploadImage(file);
      setImage(url);
    } catch (uploadFailure) {
      // Upload service unavailable/failed — offer the URL fallback
      // instead of blocking the profile.
      setUploadError(
        uploadFailure instanceof Error
          ? uploadFailure.message
          : "ছবি আপলোড করা যায়নি"
      );
      setShowUrlFallback(true);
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
    "w-full rounded-xl border border-border bg-background px-4 py-2.5 text-foreground outline-none transition focus:border-crimson-500";
  const labelClass = "mb-1.5 block text-sm font-medium";
  const optionalSuffix = ` ${t("optional")}`;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-12">
      <section className="rounded-2xl border border-border bg-card p-6 shadow sm:p-8">
        <h1 className="text-2xl font-bold">
          {t("completeProfileTitle" as MessageKey)}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("completeProfileSubtitle" as MessageKey)}
        </p>

        {emailChecked && !email && (
          <div className="mt-6 flex flex-col gap-4">
            <p className="rounded-xl bg-status-amber/10 px-4 py-3 text-sm text-muted-foreground">
              {t("completeProfileNoEmail" as MessageKey)}
            </p>
            <Link
              href="/login"
              className="rounded-full bg-crimson-600 px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-crimson-500"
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
          <form onSubmit={handleSave} className="mt-6 flex flex-col gap-4">
            <div>
              <label htmlFor="profile-image-file" className={labelClass}>
                {t("profileImage" as MessageKey)}
                {optionalSuffix}
              </label>
              <input
                id="profile-image-file"
                type="file"
                accept="image/*"
                disabled={uploading}
                onChange={handleImageFile}
                className="w-full text-sm text-muted-foreground file:mr-3 file:rounded-full file:border-0 file:bg-crimson-600 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-crimson-500 disabled:opacity-60"
              />
              {uploading && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("uploadingImage" as MessageKey)}
                </p>
              )}
              {image && !uploadError && (
                <p className="mt-1 truncate text-xs text-status-green">
                  {image}
                </p>
              )}
              {uploadError && (
                <p className="mt-1 text-xs text-status-red">{uploadError}</p>
              )}
            </div>

            {showUrlFallback && (
              <div>
                <label htmlFor="profile-image-url" className={labelClass}>
                  {t("imageUrlFallbackLabel" as MessageKey)}
                </label>
                <input
                  id="profile-image-url"
                  type="url"
                  placeholder="https://…"
                  value={image}
                  onChange={(event) => setImage(event.target.value)}
                  className={inputClass}
                />
              </div>
            )}

            <div>
              <label htmlFor="nickname" className={labelClass}>
                {t("nickname" as MessageKey)}
                {optionalSuffix}
              </label>
              <input
                id="nickname"
                type="text"
                placeholder={t("nicknamePlaceholder" as MessageKey)}
                value={nickname}
                onChange={(event) => setNickname(event.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="jerseyNumber" className={labelClass}>
                {t("jerseyNumber" as MessageKey)}
                {optionalSuffix}
              </label>
              <input
                id="jerseyNumber"
                type="number"
                inputMode="numeric"
                min={0}
                max={999}
                placeholder="7"
                value={jerseyNumber}
                onChange={(event) => setJerseyNumber(event.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="battingStyle" className={labelClass}>
                {t("battingStyle" as MessageKey)}
                {optionalSuffix}
              </label>
              <input
                id="battingStyle"
                type="text"
                list="cp-batting-style-suggestions"
                placeholder="Right-hand Bat"
                value={battingStyle}
                onChange={(event) => setBattingStyle(event.target.value)}
                className={inputClass}
              />
              <datalist id="cp-batting-style-suggestions">
                {BATTING_STYLE_SUGGESTIONS.map((suggestion) => (
                  <option key={suggestion} value={suggestion} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="bowlingStyle" className={labelClass}>
                {t("bowlingStyle" as MessageKey)}
                {optionalSuffix}
              </label>
              <input
                id="bowlingStyle"
                type="text"
                list="cp-bowling-style-suggestions"
                placeholder="Right-arm Fast"
                value={bowlingStyle}
                onChange={(event) => setBowlingStyle(event.target.value)}
                className={inputClass}
              />
              <datalist id="cp-bowling-style-suggestions">
                {BOWLING_STYLE_SUGGESTIONS.map((suggestion) => (
                  <option key={suggestion} value={suggestion} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="position" className={labelClass}>
                {t("position")}
                {optionalSuffix}
              </label>
              <input
                id="position"
                type="text"
                placeholder={t("positionHint")}
                value={position}
                onChange={(event) => setPosition(event.target.value)}
                className={inputClass}
              />
            </div>

            {error && (
              <p className="rounded-xl bg-status-red/15 px-4 py-2.5 text-sm text-status-red">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={saving || uploading}
              className="rounded-full bg-crimson-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
            >
              {saving
                ? t("completeProfileSaving" as MessageKey)
                : t("saveAndContinue" as MessageKey)}
            </button>
            <button
              type="button"
              onClick={handleSkip}
              disabled={saving}
              className="text-sm font-medium text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline disabled:opacity-60"
            >
              {t("skipForNow" as MessageKey)}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}

"use client";

import { useState, useRef, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Pencil,
  X,
  Check,
  Upload,
  Link2,
  Phone,
  Mail,
  Shield,
  Hash,
  Users,
  Award,
  Info,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { uploadImage } from "@/lib/upload";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import { fetchPlayerStats } from "@/lib/public-api";
import {
  PlayerBadges,
  PlayerStatsTables,
  RecentFormList,
} from "@/components/public/PlayerStatsSections";
import { EmptyState } from "@/components/public/EmptyState";
// import ExpressSessionPanel from "@/components/auth/ExpressSessionPanel";
import { PageTitle, QueryState } from "./shared";

type SessionUser = {
  id?: string | null;
  name?: string | null;
  email?: string | null;
  image?: string | null;
  phoneNumber?: string | null;
  position?: string | null;
  nickname?: string | null;
  battingStyle?: string | null;
  bowlingStyle?: string | null;
  jerseyNumber?: string | number | null;
  roles?: string[] | null;
  teamId?: string | null;
};

const POSITION_OPTIONS = [
  { value: "Batsman", label: "Batsman", bn: "ব্যাটসম্যান" },
  { value: "Bowler", label: "Bowler", bn: "বোলার" },
  { value: "All-rounder", label: "All-rounder", bn: "অলরাউন্ডার" },
  { value: "Wicket-keeper", label: "Wicket-keeper", bn: "উইকেট-কিপার" },
];

const BATTING_STYLES = ["Right-hand Bat", "Left-hand Bat"];
const BOWLING_STYLES = [
  "Right-arm Fast",
  "Right-arm Medium",
  "Right-arm Spin",
  "Left-arm Fast",
  "Left-arm Medium",
  "Left-arm Orthodox",
  "Left-arm Chinaman",
  "None",
];

export default function ProfileClient({
  user,
  showNameEdit,
  showStats = false,
}: {
  user: SessionUser;
  showNameEdit: boolean;
  /** Player profile only: adds the Overview / Stats tab structure. */
  showStats?: boolean;
}) {
  const router = useRouter();
  const { t } = useLanguage();
  const tx = (key: string) => t(key as MessageKey);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<"overview" | "stats">("overview");
  const [isEditing, setIsEditing] = useState(false);

  // Editable form states
  const [name, setName] = useState(user.name ?? "");
  const [position, setPosition] = useState(user.position ?? "");
  const [nickname, setNickname] = useState(user.nickname ?? "");
  const [battingStyle, setBattingStyle] = useState(user.battingStyle ?? "");
  const [bowlingStyle, setBowlingStyle] = useState(user.bowlingStyle ?? "");
  const [jerseyNumber, setJerseyNumber] = useState(
    user.jerseyNumber != null ? String(user.jerseyNumber) : "",
  );
  const [image, setImage] = useState(user.image ?? "");
  const [imageMode, setImageMode] = useState<"upload" | "url">("upload");
  const [uploading, setUploading] = useState(false);

  const [feedback, setFeedback] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  function startEditing() {
    setName(user.name ?? "");
    setPosition(user.position ?? "");
    setNickname(user.nickname ?? "");
    setBattingStyle(user.battingStyle ?? "");
    setBowlingStyle(user.bowlingStyle ?? "");
    setJerseyNumber(user.jerseyNumber != null ? String(user.jerseyNumber) : "");
    setImage(user.image ?? "");
    setFeedback(null);
    setIsEditing(true);
  }

  function cancelEditing() {
    setIsEditing(false);
    setFeedback(null);
  }

  async function handleImageFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    setUploading(true);
    try {
      const url = await uploadImage(file);
      setImage(url);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "ছবি আপলোড করা যায়নি",
      });
      setImageMode("url");
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      const payload: {
        name?: string;
        position?: string;
        image?: string;
        nickname?: string;
        battingStyle?: string;
        bowlingStyle?: string;
        jerseyNumber?: string;
      } = {
        position: position.trim(),
        image: image.trim(),
        nickname: nickname.trim(),
        battingStyle: battingStyle.trim(),
        bowlingStyle: bowlingStyle.trim(),
        jerseyNumber: jerseyNumber.trim(),
      };
      if (showNameEdit) payload.name = name.trim();

      const { error } = await authClient.updateUser(
        payload as unknown as Parameters<typeof authClient.updateUser>[0],
      );
      if (error) {
        setFeedback({
          kind: "error",
          text: error.message ?? t("profileSaveFailed"),
        });
      } else {
        setFeedback({ kind: "ok", text: t("profileSaved") });
        setIsEditing(false);
        router.refresh();
      }
    } catch {
      setFeedback({ kind: "error", text: t("profileSaveFailed") });
    } finally {
      setBusy(false);
    }
  }

  const tabClass = (active: boolean) =>
    `rounded-full px-5 py-2 text-sm font-semibold transition ${
      active
        ? "bg-crimson-600 text-white shadow-sm shadow-crimson-600/20"
        : "border border-border bg-card hover:border-gold-400"
    }`;

  const inputClass =
    "w-full rounded-xl border border-border bg-background/80 px-4 py-2.5 text-sm text-foreground outline-none transition focus:border-crimson-500 focus:ring-2 focus:ring-crimson-500/20";
  const labelClass =
    "mb-1.5 block text-xs font-semibold uppercase tracking-wider text-foreground/80";

  return (
    <>
      <PageTitle>{t("profile")}</PageTitle>

      {showStats && (
        <div className="mt-5 flex gap-2" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "overview"}
            onClick={() => setTab("overview")}
            className={tabClass(tab === "overview")}
          >
            {t("overview")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "stats"}
            onClick={() => setTab("stats")}
            className={tabClass(tab === "stats")}
          >
            {tx("statsTab")}
          </button>
        </div>
      )}

      {showStats && tab === "stats" ? (
        <ProfileStatsTab userId={user.id ?? null} />
      ) : (
        <>
          {/* Global Feedback Banner (after saving) */}
          {!isEditing && feedback && (
            <div
              className={`mt-5 flex items-center justify-between rounded-2xl border px-4 py-3 text-sm ${
                feedback.kind === "ok"
                  ? "border-status-green/30 bg-status-green/10 text-status-green"
                  : "border-status-red/30 bg-status-red/10 text-status-red"
              }`}
              role="status"
            >
              <span>{feedback.text}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="opacity-70 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Main Profile Card */}
          <section className="mt-6 overflow-hidden rounded-3xl border border-border bg-card shadow-xl">
            {/* Top Gradient Banner */}
            {/* Top Gradient Banner */}
            <div className="relative h-28 bg-linear-to-r from-navy-950 via-crimson-600/30 to-gold-400/50 sm:h-24">
              {/* Top-right Edit / Cancel Icon Button */}
              <div className="absolute top-3 right-3 sm:top-4 sm:right-4">
                {!isEditing ? (
                  <button
                    type="button"
                    onClick={startEditing}
                    title={t("editProfile")}
                    aria-label={t("editProfile")}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-navy-950/75 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md transition hover:border-gold-400 hover:bg-navy-950 hover:text-gold-400 sm:px-3.5 sm:py-2"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>{t("editProfile")}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={cancelEditing}
                    title="Cancel"
                    aria-label="Cancel"
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-navy-950/75 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md transition hover:border-status-red hover:text-status-red sm:px-3.5 sm:py-2"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>বাতিল</span>
                  </button>
                )}
              </div>
            </div>

            {/* পুরো কন্টেন্ট র‍্যাপারে relative z-10 দেওয়া হয়েছে */}
            <div className="relative z-10 px-4 pb-6 sm:px-8 sm:pb-8">
              {/* Avatar & Identity Header */}
              <div className="-mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex items-end gap-3.5 sm:gap-4">
                  {/* Avatar */}
                  <div className="relative shrink-0">
                    {(isEditing ? image : user.image) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={(isEditing ? image : user.image) as string}
                        alt={user.name ?? ""}
                        className="h-20 w-20 rounded-2xl border-4 border-card bg-navy-900 object-cover shadow-lg sm:h-24 sm:w-24"
                      />
                    ) : (
                      <span className="flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-card bg-navy-900 text-xl font-extrabold text-gold-400 shadow-lg sm:h-24 sm:w-24 sm:text-2xl">
                        {(user.name ?? "?").slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    {user.jerseyNumber != null &&
                      user.jerseyNumber !== "" &&
                      !isEditing && (
                        <span className="absolute -right-1.5 -bottom-1.5 rounded-lg bg-gold-400 px-1.5 py-0.5 text-[11px] font-black text-navy-950 shadow sm:-right-2 sm:-bottom-2 sm:px-2 sm:text-xs">
                          #{user.jerseyNumber}
                        </span>
                      )}
                  </div>

                  {/* Name, Nickname & Position */}
                  <div className="min-w-0 flex-1 pb-2 sm:pb-4">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <h2 className="text-lg font-extrabold tracking-tight text-white sm:text-2xl">
                        {user.name ?? "—"}
                      </h2>
                      {user.nickname && !isEditing && (
                        <span className="shrink-0 rounded-full border border-crimson-500/30 bg-navy-950/75 px-2.5 py-0.5 text-[11px] font-semibold text-gold-400 backdrop-blur-sm sm:text-xs">
                          “{user.nickname}”
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-muted-foreground sm:text-sm">
                      {user.position || "Player"}
                    </p>
                  </div>
                </div>

                {/* Roles Pills */}
                {(user.roles ?? []).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 sm:pb-1">
                    {(user.roles ?? []).map((role) => (
                      <span
                        key={role}
                        className="inline-flex items-center gap-1 rounded-full border border-border bg-background/80 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-foreground/80"
                      >
                        <Award className="h-3 w-3 text-gold-400" />
                        {role}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* VIEW MODE vs EDIT MODE */}
              {!isEditing ? (
                <div className="mt-6 space-y-5">
                  {/* Cricket Attributes Cards */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-2xl border border-border bg-background/50 p-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {t("position")}
                      </p>
                      <p className="mt-1 text-sm font-bold text-foreground">
                        {user.position || "—"}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-border bg-background/50 p-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {tx("jerseyNumber")}
                      </p>
                      <p className="mt-1 text-sm font-bold text-gold-400">
                        {user.jerseyNumber != null && user.jerseyNumber !== ""
                          ? `#${user.jerseyNumber}`
                          : "—"}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-border bg-background/50 p-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {tx("battingStyle")}
                      </p>
                      <p className="mt-1 text-sm font-bold text-foreground">
                        {user.battingStyle || "—"}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-border bg-background/50 p-3.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {tx("bowlingStyle")}
                      </p>
                      <p className="mt-1 text-sm font-bold text-foreground">
                        {user.bowlingStyle || "—"}
                      </p>
                    </div>
                  </div>

                  {/* Account & Contact Info */}
                  <div className="divide-y divide-border rounded-2xl border border-border bg-background/40 px-4">
                    <div className="flex items-center justify-between gap-4 py-3 text-sm">
                      <span className="inline-flex items-center gap-2 text-muted-foreground">
                        <Shield className="h-4 w-4 text-crimson-500" />
                        {tx("nickname")}
                      </span>
                      <span className="font-semibold text-foreground">
                        {user.nickname || "—"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-3 text-sm">
                      <span className="inline-flex items-center gap-2 text-muted-foreground">
                        <Phone className="h-4 w-4 text-crimson-500" />
                        {t("phone")}
                      </span>
                      <span className="font-semibold text-foreground">
                        {user.phoneNumber ?? "—"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-3 text-sm">
                      <span className="inline-flex items-center gap-2 text-muted-foreground">
                        <Mail className="h-4 w-4 text-crimson-500" />
                        {t("email")}
                      </span>
                      <span className="break-all font-semibold text-foreground">
                        {user.email ?? "—"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4 py-3 text-sm">
                      <span className="inline-flex items-center gap-2 text-muted-foreground">
                        <Users className="h-4 w-4 text-crimson-500" />
                        {t("team")}
                      </span>
                      <span className="font-semibold text-foreground">
                        {user.teamId ?? "—"}
                      </span>
                    </div>
                  </div>

                  <p className="flex items-start gap-2 rounded-xl border border-border bg-card-elevated px-4 py-3 text-xs text-muted-foreground">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" />
                    <span>{t("teamCannotChange")}</span>
                  </p>
                </div>
              ) : (
                /* EDIT FORM (Shown only after clicking Edit icon) */
                <form className="mt-6 space-y-5" onSubmit={handleSave}>
                  {/* Profile Photo Upload or URL */}
                  <div className="rounded-2xl border border-border bg-background/40 p-4">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-foreground/80">
                        {t("avatarUrl")}
                      </span>
                      <div className="inline-flex rounded-lg border border-border bg-card p-0.5 text-xs">
                        <button
                          type="button"
                          onClick={() => setImageMode("upload")}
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
                          onClick={() => setImageMode("url")}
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
                      <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 px-4 py-4 text-center transition hover:border-crimson-500/60 hover:bg-crimson-600/5">
                        <Upload className="h-5 w-5 text-crimson-500" />
                        <span className="mt-1.5 text-xs font-semibold text-foreground">
                          {uploading
                            ? "ছবি আপলোড হচ্ছে…"
                            : "নতুন ছবি নির্বাচন করতে ক্লিক করুন"}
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
                    ) : (
                      <input
                        type="url"
                        value={image}
                        onChange={(e) => setImage(e.target.value)}
                        placeholder="https://…"
                        className={inputClass}
                      />
                    )}
                  </div>

                  {/* Name (if allowed) */}
                  {showNameEdit && (
                    <div>
                      <label htmlFor="edit-name" className={labelClass}>
                        {t("name")}
                      </label>
                      <input
                        id="edit-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  )}

                  {/* Nickname & Jersey Number */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="edit-nickname" className={labelClass}>
                        {tx("nickname")}
                      </label>
                      <div className="relative">
                        <Shield className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <input
                          id="edit-nickname"
                          type="text"
                          value={nickname}
                          onChange={(e) => setNickname(e.target.value)}
                          className={`${inputClass} pl-10`}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="edit-jersey" className={labelClass}>
                        {tx("jerseyNumber")}
                      </label>
                      <div className="relative">
                        <Hash className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <input
                          id="edit-jersey"
                          type="number"
                          min={0}
                          max={999}
                          value={jerseyNumber}
                          onChange={(e) => setJerseyNumber(e.target.value)}
                          className={`${inputClass} pl-10`}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Position Radio Cards */}
                  <div>
                    <span className={labelClass}>{t("position")}</span>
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
                              name="edit-position"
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

                  {/* Batting Style Chips */}
                  <div>
                    <span className={labelClass}>{tx("battingStyle")}</span>
                    <div className="flex flex-wrap gap-2">
                      {BATTING_STYLES.map((style) => {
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
                    <span className={labelClass}>{tx("bowlingStyle")}</span>
                    <div className="flex flex-wrap gap-2">
                      {BOWLING_STYLES.map((style) => {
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

                  {feedback && feedback.kind === "error" && (
                    <p
                      className="rounded-xl border border-status-red/30 bg-status-red/10 px-4 py-3 text-sm text-status-red"
                      role="status"
                    >
                      {feedback.text}
                    </p>
                  )}

                  {/* Left: Cancel | Right: Update */}
                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={cancelEditing}
                      disabled={busy}
                      className="flex shrink-0 items-center justify-center rounded-xl border border-border bg-background/70 px-5 py-3 text-sm font-semibold text-foreground/85 transition hover:border-status-red/50 hover:text-status-red disabled:opacity-60"
                    >
                      বাতিল
                    </button>
                    <button
                      type="submit"
                      disabled={busy || uploading}
                      className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-crimson-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-crimson-600/20 transition hover:bg-crimson-500 disabled:opacity-60"
                    >
                      {busy ? "আপডেট হচ্ছে…" : "Update"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>
          {/* <div className="mt-5">
            <ExpressSessionPanel />
          </div> */}
        </>
      )}
    </>
  );
}

/** Stats tab (player profile only): own stats from the public stats
 *  endpoint, keyed by the session user id. */
function ProfileStatsTab({ userId }: { userId: string | null }) {
  const { t } = useLanguage();
  const tx = (key: string) => t(key as MessageKey);
  const statsQuery = useQuery({
    queryKey: ["player-stats", userId],
    queryFn: () => fetchPlayerStats(userId as string),
    enabled: Boolean(userId),
  });
  const result = statsQuery.data;
  const stats = result?.kind === "ok" ? result.data : null;

  if (!userId) {
    return (
      <div className="mt-6">
        <EmptyState message={tx("statsUnavailable")} />
      </div>
    );
  }
  return (
    <div className="mt-6 space-y-8">
      <QueryState isPending={statsQuery.isPending} error={statsQuery.error}>
        {stats ? (
          <>
            <section>
              <h2 className="mb-3 text-lg font-bold">{tx("badges")}</h2>
              <PlayerBadges stats={stats} />
            </section>
            <section>
              <h2 className="mb-3 text-lg font-bold">{tx("recentForm")}</h2>
              <RecentFormList stats={stats} />
            </section>
            <PlayerStatsTables stats={stats} />
          </>
        ) : (
          <EmptyState message={tx("statsUnavailable")} />
        )}
      </QueryState>
    </div>
  );
}

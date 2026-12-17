"use client";

import { useState, useRef, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import RplIcon from "@/components/icons/RplIcon";
import { crossfade } from "@/components/motion/motion";
import { authClient } from "@/lib/auth-client";
import { uploadImage } from "@/lib/upload";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import { fetchPlayerStats } from "@/lib/public-api";
import { getTeam, updateMyPlayStyle, type PlayStyle } from "@/lib/core-api";
import { fetchMe } from "@/lib/api";
import {
  PLAY_STYLE_LABEL_KEYS,
  PlayStyleSelect,
  normalizePlayStyle,
} from "@/components/team/PlayerCard";
import {
  PlayerBadges,
  PlayerStatsTables,
  RecentFormList,
} from "@/components/public/PlayerStatsSections";
import { EmptyState } from "@/components/public/EmptyState";
// import ExpressSessionPanel from "@/components/auth/ExpressSessionPanel";
import { PageTitle, QueryState, errorMessage } from "./shared";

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
  playStyle?: PlayStyle | null;
  roles?: string[] | null;
  teamId?: string | null;
};

const POSITION_OPTIONS = [
  { value: "Batsman", label: "Batsman", bn: "ব্যাটসম্যান" },
  { value: "Bowler", label: "Bowler", bn: "বোলার" },
  { value: "All-rounder", label: "All-rounder", bn: "অলরাউন্ডার" },
  { value: "Wicket-keeper", label: "Wicket-keeper", bn: "উইকেট-কিপার" },
];

const BATTING_STYLES = ["Right-hand bat", "Left-hand bat"];
const BOWLING_STYLES = [
  "Right-arm fast",
  "Right-arm medium",
  "Right-arm spin",
  "Left-arm fast",
  "Left-arm medium",
  "Left-arm spin",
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
  const { t, lang } = useLanguage();
  const tx = (key: string) => t(key as MessageKey);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<"overview" | "stats">("overview");
  const [isEditing, setIsEditing] = useState(false);

  const [name, setName] = useState(user.name ?? "");
  const [position, setPosition] = useState(user.position ?? "");
  const [nickname, setNickname] = useState(user.nickname ?? "");
  const [battingStyle, setBattingStyle] = useState(user.battingStyle ?? "");
  const [bowlingStyle, setBowlingStyle] = useState(user.bowlingStyle ?? "");
  const [jerseyNumber, setJerseyNumber] = useState(
    user.jerseyNumber != null ? String(user.jerseyNumber) : "",
  );
  // Pack 19 playStyle: not a Better Auth field, so the current value
  // comes from GET /auth/me and saves via PATCH /profile.
  const queryClient = useQueryClient();
  const meQuery = useQuery({ queryKey: ["auth-me"], queryFn: fetchMe });
  const [savedPlayStyle, setSavedPlayStyle] = useState<
    PlayStyle | null | undefined
  >(user.playStyle === undefined ? undefined : normalizePlayStyle(user.playStyle));
  const currentPlayStyle =
    savedPlayStyle !== undefined
      ? savedPlayStyle
      : normalizePlayStyle(meQuery.data?.playStyle);
  const [playStyle, setPlayStyle] = useState<PlayStyle | "">("");
  const [image, setImage] = useState(user.image ?? "");
  const [imageMode, setImageMode] = useState<"upload" | "url">("upload");
  const [uploading, setUploading] = useState(false);
  // The profile stores only the team id — resolve the team's name for
  // display so the Team row never shows a raw database id.
  const teamQuery = useQuery({
    queryKey: ["profile-team", user.teamId],
    queryFn: () => getTeam(user.teamId as string),
    enabled: !!user.teamId,
  });
  const teamName = teamQuery.data?.team?.name ?? null;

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
    setPlayStyle(currentPlayStyle ?? "");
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
        text: err instanceof Error ? err.message : t("imageUploadFailed"),
      });
      setImageMode("url");
    } finally {
      setUploading(false);
    }
  }

  /** The original profile update (Better Auth updateUser),
   *  unchanged. Returns true when the update was saved. */
  async function performUpdate(): Promise<boolean> {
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
        return false;
      }
      // Play style lives outside Better Auth — PATCH /profile, only
      // when it actually changed.
      const nextPlayStyle = playStyle === "" ? null : playStyle;
      if (nextPlayStyle !== currentPlayStyle) {
        try {
          await updateMyPlayStyle(nextPlayStyle);
          setSavedPlayStyle(nextPlayStyle);
          void queryClient.invalidateQueries({ queryKey: ["auth-me"] });
        } catch (err) {
          setFeedback({ kind: "error", text: errorMessage(t, err) });
          return false;
        }
      }
      setFeedback({ kind: "ok", text: t("profileSaved") });
      setIsEditing(false);
      router.refresh();
      return true;
    } catch {
      setFeedback({ kind: "error", text: t("profileSaveFailed") });
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    await performUpdate();
  }

  const tabClass = (active: boolean) =>
    `rpl-chip px-5 ${active ? "rpl-chip-active" : ""}`;

  const inputClass = "rpl-input";
  const labelClass = "rpl-label";

  return (
    <>
      <PageTitle>{t("profile")}</PageTitle>

      {showStats && (
        <div className="mt-5 flex flex-wrap gap-2" role="tablist">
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
          {!isEditing && feedback && (
            <div
              className={`mt-5 flex items-start justify-between gap-2 rounded-2xl border px-4 py-3 text-sm font-medium leading-relaxed ${
                feedback.kind === "ok"
                  ? "border-status-green/30 bg-status-green/10 text-status-green"
                  : "border-status-red/30 bg-status-red/10 text-status-red"
              }`}
              role="status"
            >
              <span className="flex min-w-0 items-start gap-2.5">
                <span className="mt-0.5 shrink-0">
                  <RplIcon
                    name={feedback.kind === "ok" ? "check" : "alert"}
                    size={16}
                  />
                </span>
                <span className="min-w-0">{feedback.text}</span>
              </span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                aria-label={t("close")}
                className="rpl-icon-btn -my-2 -mr-2 shrink-0 opacity-80 transition hover:bg-muted hover:opacity-100"
              >
                <RplIcon name="close" size={18} />
              </button>
            </div>
          )}

          {/* Main Profile Card */}
          <section className="rpl-card mt-6 overflow-hidden">
            {/* Top Gradient Banner with Edit Icon */}
            <div className="relative h-24 bg-linear-to-r from-[#cfdff2] via-[#f4cdd2] to-[#f9e3a1] dark:from-navy-950 dark:via-crimson-600/50 dark:to-gold-400/50">
              <div aria-hidden className="rpl-accent-rule absolute inset-x-0 top-0" />
              <div className="absolute top-4 right-4">
                {!isEditing ? (
                  <button
                    type="button"
                    onClick={startEditing}
                    title={t("editProfile")}
                    aria-label={t("editProfile")}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-navy-950/10 bg-white/85 px-4 text-xs font-semibold text-navy-950 shadow-sm backdrop-blur-md transition hover:border-crimson-500/60 hover:bg-white hover:text-crimson-600 dark:border-white/20 dark:bg-navy-950/75 dark:text-white dark:shadow-none dark:hover:border-gold-400 dark:hover:bg-navy-950 dark:hover:text-gold-400"
                  >
                    <RplIcon name="pencil" size={16} />
                    <span>{t("editProfile")}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={cancelEditing}
                    title={t("cancel")}
                    aria-label={t("cancel")}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-navy-950/10 bg-white/85 px-4 text-xs font-semibold text-navy-950 shadow-sm backdrop-blur-md transition hover:border-status-red hover:bg-white hover:text-status-red dark:border-white/20 dark:bg-navy-950/75 dark:text-white dark:shadow-none dark:hover:border-status-red dark:hover:bg-navy-950/75 dark:hover:text-status-red"
                  >
                    <RplIcon name="close" size={16} />
                    <span>{t("cancel")}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="px-5 pb-6 min-[400px]:px-6 sm:px-8 sm:pb-8">
              {/* Avatar & Identity Header */}
              <div className="relative z-10 -mt-13 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex items-start gap-3 sm:gap-4">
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
                        <span className="absolute -right-2 -bottom-2 rounded-lg bg-gold-400 px-1.5 py-0.5 text-[11px] font-black text-navy-950 shadow sm:px-2 sm:text-xs">
                          #{user.jerseyNumber}
                        </span>
                      )}
                  </div>

                  {/* Name, Nickname & Position */}
                  <div className="min-w-0 flex-1 pt-7 sm:pt-5">
                    {/* মোবাইলে টেক্সট সাইজ একটু ছোট (text-lg) ও ফ্লেক্স র‍্যাপ */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <h2 className="text-lg font-extrabold leading-snug text-foreground sm:text-2xl">
                        {user.name ?? "—"}
                      </h2>
                      {user.nickname && !isEditing && (
                        <span className="rpl-badge rpl-badge-live shrink-0 shadow-sm">
                          “{user.nickname}”
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-muted-foreground sm:text-sm">
                      {user.position || "Player"}
                    </p>
                  </div>
                </div>

                {(user.roles ?? []).length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pb-1">
                    {(user.roles ?? []).map((role) => (
                      <span
                        key={role}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 text-xs font-bold text-foreground/85"
                      >
                        <span className="text-crimson-500 dark:text-gold-400">
                          <RplIcon name="award" size={16} />
                        </span>
                        {role}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* VIEW MODE vs EDIT MODE */}
              {!isEditing ? (
                <div className="mt-6 space-y-5">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-2xl border border-border bg-muted/40 p-3.5">
                      <p className="text-xs font-bold text-muted-foreground">
                        {t("position")}
                      </p>
                      <p className="mt-1 text-sm font-bold text-foreground">
                        {user.position || "—"}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-border bg-muted/40 p-3.5">
                      <p className="text-xs font-bold text-muted-foreground">
                        {tx("jerseyNumber")}
                      </p>
                      <p className="mt-1 text-base font-black tabular-nums text-navy-950 dark:text-gold-400">
                        {user.jerseyNumber != null && user.jerseyNumber !== ""
                          ? `#${user.jerseyNumber}`
                          : "—"}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-border bg-muted/40 p-3.5">
                      <p className="text-xs font-bold text-muted-foreground">
                        {tx("battingStyle")}
                      </p>
                      <p className="mt-1 text-sm font-bold text-foreground">
                        {user.battingStyle || "—"}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-border bg-muted/40 p-3.5">
                      <p className="text-xs font-bold text-muted-foreground">
                        {tx("bowlingStyle")}
                      </p>
                      <p className="mt-1 text-sm font-bold text-foreground">
                        {user.bowlingStyle || "—"}
                      </p>
                    </div>
                  </div>

                  <div className="divide-y divide-border rounded-2xl border border-border bg-muted/40 px-4">
                    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-sm">
                      <span className="inline-flex items-center gap-2 text-muted-foreground">
                        <span className="shrink-0 text-crimson-500"><RplIcon name="shield" size={18} /></span>
                        {tx("nickname")}
                      </span>
                      <span className="font-semibold text-foreground">
                        {user.nickname || "—"}
                      </span>
                    </div>
                    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-sm">
                      <span className="inline-flex items-center gap-2 text-muted-foreground">
                        <span className="shrink-0 text-crimson-500"><RplIcon name="zap" size={18} /></span>
                        {t("playStyle")}
                      </span>
                      <span className="font-semibold text-foreground">
                        {currentPlayStyle
                          ? t(PLAY_STYLE_LABEL_KEYS[currentPlayStyle])
                          : "—"}
                      </span>
                    </div>
                    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-sm">
                      <span className="inline-flex items-center gap-2 text-muted-foreground">
                        <span className="shrink-0 text-crimson-500"><RplIcon name="phone" size={18} /></span>
                        {t("phone")}
                      </span>
                      <span className="font-semibold text-foreground">
                        {user.phoneNumber ?? "—"}
                      </span>
                    </div>
                    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-sm">
                      <span className="inline-flex items-center gap-2 text-muted-foreground">
                        <span className="shrink-0 text-crimson-500"><RplIcon name="mail" size={18} /></span>
                        {t("email")}
                      </span>
                      <span className="break-all font-semibold text-foreground">
                        {user.email ?? "—"}
                      </span>
                    </div>
                    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-sm">
                      <span className="inline-flex items-center gap-2 text-muted-foreground">
                        <span className="shrink-0 text-crimson-500"><RplIcon name="users" size={18} /></span>
                        {t("team")}
                      </span>
                      <span className="font-semibold text-foreground">
                        {user.teamId
                          ? teamQuery.isLoading
                            ? "…"
                            : (teamName ?? "—")
                          : "—"}
                      </span>
                    </div>
                  </div>

                  <p className="flex items-start gap-2.5 rounded-2xl border border-border bg-card-elevated px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                    <span className="mt-0.5 shrink-0 text-crimson-500 dark:text-gold-400">
                      <RplIcon name="info" size={16} />
                    </span>
                    <span className="min-w-0">{t("teamCannotChange")}</span>
                  </p>
                </div>
              ) : (
                /* EDIT FORM */
                <motion.form
                  variants={crossfade}
                  initial="hidden"
                  animate="visible"
                  className="mt-6 space-y-5"
                  onSubmit={handleSave}
                >
                  {/* Photo Upload or URL */}
                  <div className="rounded-2xl border border-border bg-muted/40 p-4">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="rpl-label mb-0">{t("avatarUrl")}</span>
                      <div className="inline-flex shrink-0 rounded-full border border-border bg-muted/60 p-1 text-xs">
                        <button
                          type="button"
                          onClick={() => setImageMode("upload")}
                          className={`flex min-h-11 items-center gap-1.5 rounded-full px-3.5 font-semibold transition ${
                            imageMode === "upload"
                              ? "bg-crimson-600 text-white"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          <RplIcon name="upload" size={16} />
                          {t("upload")}
                        </button>
                        <button
                          type="button"
                          onClick={() => setImageMode("url")}
                          className={`flex min-h-11 items-center gap-1.5 rounded-full px-3.5 font-semibold transition ${
                            imageMode === "url"
                              ? "bg-crimson-600 text-white"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          <RplIcon name="link2" size={16} />
                          URL
                        </button>
                      </div>
                    </div>

                    {imageMode === "upload" ? (
                      <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/50 px-4 py-5 text-center transition hover:border-crimson-500/60 hover:bg-crimson-600/5">
                        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-crimson-600/10 text-crimson-500">
                          <RplIcon name="upload" size={20} />
                        </span>
                        <span className="mt-2 text-sm font-semibold text-foreground">
                          {uploading
                            ? t("uploadingImage")
                            : t("selectNewPhoto")}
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
                        <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground">
                        <RplIcon name="shield" size={18} />
                      </span>
                        <input
                          id="edit-nickname"
                          type="text"
                          value={nickname}
                          onChange={(e) => setNickname(e.target.value)}
                          className={`${inputClass} pl-11`}
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="edit-jersey" className={labelClass}>
                        {tx("jerseyNumber")}
                      </label>
                      <div className="relative">
                        <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground">
                        <RplIcon name="hash" size={18} />
                      </span>
                        <input
                          id="edit-jersey"
                          type="number"
                          min={0}
                          max={999}
                          value={jerseyNumber}
                          onChange={(e) => setJerseyNumber(e.target.value)}
                          className={`${inputClass} pl-11`}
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
                            className={`flex min-h-18 cursor-pointer items-center rounded-2xl border p-3.5 transition focus-within:ring-4 focus-within:ring-crimson-500/15 ${
                              isSelected
                                ? "border-crimson-500 bg-crimson-600/10 ring-1 ring-crimson-500"
                                : "border-border bg-card hover:border-crimson-500/40"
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

                  {/* Play Style (Pack 19, PATCH /profile) */}
                  <div>
                    <label htmlFor="edit-play-style" className={labelClass}>
                      {t("playStyle")}
                    </label>
                    <PlayStyleSelect
                      id="edit-play-style"
                      value={playStyle}
                      onChange={setPlayStyle}
                    />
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
                            className={`rpl-chip ${active ? "rpl-chip-active" : ""}`}
                            aria-pressed={active}
                          >
                            {active && <RplIcon name="check" size={16} />}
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
                            className={`rpl-chip ${active ? "rpl-chip-active" : ""}`}
                            aria-pressed={active}
                          >
                            {active && <RplIcon name="check" size={16} />}
                            {style}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {feedback && feedback.kind === "error" && (
                    <p
                      className="rounded-2xl border border-status-red/40 bg-status-red/10 px-4 py-3 text-sm font-medium leading-relaxed text-status-red"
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
                      className="rpl-btn rpl-btn-outline shrink-0 hover:border-status-red/50 hover:text-status-red"
                    >
                      {t("cancel")}
                    </button>
                    <button
                      type="submit"
                      disabled={busy || uploading}
                      className="rpl-btn rpl-btn-primary rpl-btn-lg flex-1"
                    >
                      {!busy && <RplIcon name="save" size={18} />}
                      {busy ? t("updating") : t("update")}
                    </button>
                  </div>
                </motion.form>
              )}
            </div>
          </section>

          <div className="mt-5">{/* <ExpressSessionPanel /> */}</div>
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
              <h2 className="rpl-section-title mb-3 flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-crimson-600/10 text-crimson-500 dark:bg-gold-400/10 dark:text-gold-400">
                  <RplIcon name="award" size={18} />
                </span>
                {tx("badges")}
              </h2>
              <PlayerBadges stats={stats} />
            </section>
            <section>
              <h2 className="rpl-section-title mb-3 flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-crimson-600/10 text-crimson-500 dark:bg-gold-400/10 dark:text-gold-400">
                  <RplIcon name="history" size={18} />
                </span>
                {tx("recentForm")}
              </h2>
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

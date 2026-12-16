"use client";

import { useState, useRef, type ChangeEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import RplIcon from "@/components/icons/RplIcon";
import { fadeRise } from "@/components/motion/motion";
import {
  createTeamAsCaptain,
  getCaptainDashboard,
  updateTeam,
  type Team,
} from "@/lib/core-api";
import { uploadImage } from "@/lib/upload";
import { StatusBadge } from "@/components/public/TournamentCard";
import { useLanguage } from "@/components/language/LanguageProvider";
import { PageTitle, QueryState, errorMessage } from "../shared";

export default function CaptainTeamClient() {
  const { t } = useLanguage();
  const [creatingNew, setCreatingNew] = useState(false);
  const { data, isPending, error } = useQuery({
    queryKey: ["captain-dashboard"],
    queryFn: getCaptainDashboard,
    staleTime: 0,
  });

  const team = data?.team ?? null;

  return (
    <div className="space-y-6">
      <PageTitle>{t("myTeam")}</PageTitle>

      <QueryState isPending={isPending} error={error}>
        {data &&
          (team === null || creatingNew ? (
            <div className="space-y-5">
              {team === null && (
                <div className="flex items-start gap-3 rounded-2xl border border-border bg-card-elevated px-4 py-3.5 text-sm leading-relaxed text-muted-foreground">
                  <span className="mt-0.5 shrink-0 text-crimson-500 dark:text-gold-400">
                    <RplIcon name="info" size={18} />
                  </span>
                  <span className="min-w-0">{t("noTeamCreateText")}</span>
                </div>
              )}
              <CreateTeamForm
                onCancel={creatingNew ? () => setCreatingNew(false) : undefined}
              />
            </div>
          ) : team.status === "pending" ? (
            <div className="space-y-5">
              <TeamInfoCard team={team} />
              <div className="flex items-start gap-3 rounded-2xl border border-status-amber/40 bg-status-amber/10 px-4 py-4 text-sm leading-relaxed">
                <span className="mt-0.5 shrink-0 text-status-amber">
                  <RplIcon name="timer" size={20} />
                </span>
                <div>
                  <p className="font-bold text-foreground">
                    {t("teamPendingApprovalTitle")}
                  </p>
                  <p className="mt-0.5 text-muted-foreground">
                    {t("teamPendingApprovalText")}
                  </p>
                </div>
              </div>
            </div>
          ) : team.status === "rejected" ? (
            <div className="space-y-5">
              <TeamInfoCard team={team} />
              <div className="rounded-2xl border border-status-red/40 bg-status-red/10 p-5 text-sm leading-relaxed">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 shrink-0 text-status-red">
                    <RplIcon name="alert" size={20} />
                  </span>
                  <div className="space-y-3">
                    <div>
                      <p className="font-bold text-foreground">
                        {t("teamRejectedTitle")}
                      </p>
                      <p className="mt-0.5 text-muted-foreground">
                        {t("teamRejectedText")}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCreatingNew(true)}
                      className="rpl-btn rpl-btn-primary"
                    >
                      <RplIcon name="plus" size={18} />
                      <span>{t("createNewTeam")}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <TeamEditor key={team.id} team={team} />
          ))}
      </QueryState>
    </div>
  );
}

/** Read-only team summary & stats card */
function TeamInfoCard({ team }: { team: Team }) {
  const { t } = useLanguage();

  return (
    <section className="rpl-hero">
      <div aria-hidden className="rpl-accent-rule absolute inset-x-0 top-0" />
      <div className="relative p-5 sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            {team.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={team.logoUrl}
                alt={team.name ?? ""}
                className="h-16 w-16 shrink-0 rounded-2xl border-2 border-gold-400/50 bg-navy-900 object-cover sm:h-20 sm:w-20"
              />
            ) : (
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-gold-400/40 bg-navy-900 text-xl font-black text-gold-400 sm:h-20 sm:w-20">
                {(team.name ?? "?").slice(0, 2).toUpperCase()}
              </span>
            )}

            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-gold-400">
                <RplIcon name="shield" size={16} />
                {t("teamInfo")}
              </span>
              <div className="mt-0.5 flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-extrabold leading-snug text-white sm:text-2xl">
                  {team.name}
                </h2>
                <StatusBadge status={team.status} />
              </div>
              <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-white/70">
                <span className="inline-flex text-gold-400"><RplIcon name="crown" size={14} /></span>
                <span>
                  {t("captain")}:{" "}
                  <strong className="font-semibold text-white">
                    {team.captainName ?? "—"}
                  </strong>
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-start rounded-2xl border border-white/15 bg-white/10 px-4 py-3 sm:self-auto">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold-400/15 text-gold-400">
              <RplIcon name="users" size={20} />
            </span>
            <div>
              <p className="text-xs font-bold text-white/70">
                {t("squadCount")}
              </p>
              <p className="text-xl font-black tabular-nums text-white">
                {team.playerCount}
              </p>
            </div>
          </div>
        </div>

        {team.description && (
          <p className="mt-4 rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-sm leading-relaxed text-white/80">
            {team.description}
          </p>
        )}
      </div>
    </section>
  );
}

/** Captain self-service team creation form */
function CreateTeamForm({ onCancel }: { onCancel?: () => void }) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [logoMode, setLogoMode] = useState<"upload" | "url">("upload");
  const [logoUrl, setLogoUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      createTeamAsCaptain({
        name: name.trim(),
        logoUrl: logoUrl.trim() || undefined,
        description: description.trim() || undefined,
      }),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("teamCreatedPending") });
      setName("");
      setDescription("");
      setLogoUrl("");
      if (onCancel) onCancel();
      void queryClient.invalidateQueries({ queryKey: ["captain-dashboard"] });
    },
    onError: (err) => {
      setFeedback({ kind: "error", text: errorMessage(t, err) });
    },
  });

  function clearLogo() {
    setLogoUrl("");
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  async function handleLogoFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      setLogoUrl(await uploadImage(file));
    } catch (uploadFailure) {
      setUploadError(
        uploadFailure instanceof Error ? uploadFailure.message : t("errorText"),
      );
      setLogoMode("url");
    } finally {
      setUploading(false);
    }
  }

  const inputClass = "rpl-input";
  const labelClass = "rpl-label";

  return (
    <motion.section
      variants={fadeRise}
      initial="hidden"
      animate="visible"
      className="rpl-card relative overflow-hidden"
    >
      <div aria-hidden className="rpl-accent-rule" />
      <div className="p-5 min-[400px]:p-6 sm:p-8">
        <p className="rpl-eyebrow inline-flex items-center gap-1.5">
          <RplIcon name="star" size={16} />
          {t("captainPortal")}
        </p>
        <h2 className="rpl-title mt-1.5">{t("createTeam")}</h2>
        <p className="rpl-subtitle">{t("teamCreateHint")}</p>

        <form
          className="mt-6 space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            setFeedback(null);
            mutation.mutate();
          }}
        >
          <div>
            <label htmlFor="team-name" className={labelClass}>
              {t("name")} *
            </label>
            <input
              id="team-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("teamNamePlaceholder")}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="team-desc" className={labelClass}>
              {t("description")}
            </label>
            <textarea
              id="team-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder={t("teamDescPlaceholder")}
              className="rpl-textarea"
            />
          </div>

          {/* Logo Upload or URL */}
          <div className="rounded-2xl border border-border bg-muted/40 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className={labelClass}>{t("logoUrl")}</span>
              <div className="inline-flex shrink-0 rounded-full border border-border bg-muted/60 p-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setLogoMode("upload");
                    clearLogo();
                  }}
                  className={`flex min-h-11 items-center gap-1.5 rounded-full px-3.5 font-semibold transition ${
                    logoMode === "upload"
                      ? "bg-crimson-600 text-white"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <RplIcon name="upload" size={16} />
                  {t("upload")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLogoMode("url");
                    clearLogo();
                  }}
                  className={`flex min-h-11 items-center gap-1.5 rounded-full px-3.5 font-semibold transition ${
                    logoMode === "url"
                      ? "bg-crimson-600 text-white"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <RplIcon name="link2" size={16} />
                  URL
                </button>
              </div>
            </div>

            {logoMode === "upload" ? (
              <div>
                {logoUrl ? (
                  <div className="flex items-center gap-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={logoUrl}
                      alt="Logo preview"
                      className="h-16 w-16 shrink-0 rounded-2xl border-2 border-gold-400/40 object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-status-green">
                        {logoUrl}
                      </p>
                      <button
                        type="button"
                        onClick={clearLogo}
                        className="rpl-btn rpl-btn-danger mt-2 px-4"
                      >
                        <RplIcon name="close" size={16} />
                        {t("removePhoto")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/50 px-4 py-5 text-center transition hover:border-crimson-500/60 hover:bg-crimson-600/5">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-crimson-600/10 text-crimson-500">
                      <RplIcon name="upload" size={20} />
                    </span>
                    <span className="mt-2 text-sm font-semibold text-foreground">
                      {uploading ? t("uploadingImage") : t("uploadLogo")}
                    </span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      disabled={uploading}
                      onChange={(e) => void handleLogoFile(e)}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            ) : (
              <input
                type="url"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://…"
                className={inputClass}
              />
            )}

            {uploadError && (
              <p className="rpl-error-text" role="status">
                {uploadError} — {t("imageUrlFallbackLabel")}
              </p>
            )}
          </div>

          {feedback && (
            <div
              className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium leading-relaxed ${
                feedback.kind === "ok"
                  ? "border-status-green/30 bg-status-green/10 text-status-green"
                  : "border-status-red/30 bg-status-red/10 text-status-red"
              }`}
              role="status"
            >
              <span className="mt-0.5 shrink-0">
                <RplIcon
                  name={feedback.kind === "ok" ? "check" : "alert"}
                  size={16}
                />
              </span>
              <span className="min-w-0">{feedback.text}</span>
            </div>
          )}

          <div className="flex items-center gap-3 pt-1">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="rpl-btn rpl-btn-outline"
              >
                {t("cancel")}
              </button>
            )}
            <button
              type="submit"
              disabled={mutation.isPending || uploading || !name.trim()}
              className="rpl-btn rpl-btn-primary rpl-btn-lg flex-1"
            >
              {!mutation.isPending && <RplIcon name="shield" size={18} />}
              {mutation.isPending ? t("creatingLabel") : t("createTeam")}
            </button>
          </div>
        </form>
      </div>
    </motion.section>
  );
}

/** Approved/active team view + toggleable Edit mode (description + logo only) */
function TeamEditor({ team }: { team: Team }) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [description, setDescription] = useState(team.description ?? "");
  const [logoMode, setLogoMode] = useState<"upload" | "url">("upload");
  const [logoUrl, setLogoUrl] = useState(team.logoUrl ?? "");
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      updateTeam(team.id, {
        description: description.trim(),
        logoUrl: logoUrl.trim(),
      }),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("saved") });
      setIsEditing(false);
      void queryClient.invalidateQueries({ queryKey: ["captain-dashboard"] });
    },
    onError: (err) => {
      setFeedback({ kind: "error", text: errorMessage(t, err) });
    },
  });

  function startEditing() {
    setDescription(team.description ?? "");
    setLogoUrl(team.logoUrl ?? "");
    setFeedback(null);
    setIsEditing(true);
  }

  function cancelEditing() {
    setDescription(team.description ?? "");
    setLogoUrl(team.logoUrl ?? "");
    setFeedback(null);
    setIsEditing(false);
  }

  async function handleLogoFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    setUploading(true);
    try {
      setLogoUrl(await uploadImage(file));
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : t("errorText"),
      });
      setLogoMode("url");
    } finally {
      setUploading(false);
    }
  }

  const inputClass = "rpl-input";
  const labelClass = "rpl-label";

  return (
    <div className="space-y-5">
      {!isEditing && feedback && (
        <div
          className={`flex items-start justify-between gap-2 rounded-2xl border px-4 py-3 text-sm font-medium leading-relaxed ${
            feedback.kind === "ok"
              ? "border-status-green/30 bg-status-green/10 text-status-green"
              : "border-status-red/30 bg-status-red/10 text-status-red"
          }`}
          role="status"
        >
          <span className="flex items-center gap-2">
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

      <section className="rpl-card overflow-hidden">
        <div className="relative h-20 bg-linear-to-r from-[#cfdff2] via-[#f4cdd2] to-[#f9e3a1] dark:from-navy-950 dark:via-crimson-600/80 dark:to-gold-400/70">
          <div aria-hidden className="rpl-accent-rule absolute inset-x-0 top-0" />
          <div className="absolute top-3.5 right-4">
            {!isEditing ? (
              <button
                type="button"
                onClick={startEditing}
                title={t("editTeam")}
                aria-label={t("editTeam")}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-navy-950/10 bg-white/85 px-4 text-xs font-semibold text-navy-950 shadow-sm backdrop-blur-md transition hover:border-crimson-500/60 hover:bg-white hover:text-crimson-600 dark:border-white/20 dark:bg-navy-950/75 dark:text-white dark:shadow-none dark:hover:border-gold-400 dark:hover:bg-navy-950 dark:hover:text-gold-400"
              >
                <RplIcon name="pencil" size={16} />
                <span>{t("editTeam")}</span>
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
          <div className="relative z-10 -mt-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-center gap-4">
              {(isEditing ? logoUrl : team.logoUrl) ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={(isEditing ? logoUrl : team.logoUrl) as string}
                  alt={team.name ?? ""}
                  className="h-20 w-20 shrink-0 rounded-2xl border-4 border-card bg-navy-900 object-cover shadow-lg"
                />
              ) : (
                <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-4 border-card bg-navy-900 text-2xl font-black text-gold-400 shadow-lg">
                  {(team.name ?? "?").slice(0, 2).toUpperCase()}
                </span>
              )}

              <div className="pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-extrabold leading-snug text-foreground sm:text-2xl">
                    {team.name}
                  </h2>
                  <StatusBadge status={team.status} />
                </div>
                <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground sm:text-sm">
                  <span className="inline-flex text-crimson-500 dark:text-gold-400"><RplIcon name="crown" size={14} /></span>
                  <span>
                    {t("captain")}:{" "}
                    <strong className="font-semibold text-foreground">
                      {team.captainName ?? "—"}
                    </strong>
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 self-start rounded-2xl border border-border bg-muted/40 px-4 py-3 sm:self-auto">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-crimson-600/10 text-crimson-500 dark:bg-gold-400/10 dark:text-gold-400">
                <RplIcon name="users" size={20} />
              </span>
              <div>
                <p className="text-xs font-bold text-muted-foreground">
                  {t("squadCount")}
                </p>
                <p className="text-xl font-black tabular-nums text-foreground">
                  {team.playerCount}
                </p>
              </div>
            </div>
          </div>

          {!isEditing ? (
            <div className="mt-5 space-y-4">
              {team.description && (
                <p className="rounded-2xl border border-border bg-muted/40 px-4 py-3 text-sm leading-relaxed text-muted-foreground">
                  {team.description}
                </p>
              )}

              <p className="flex items-start gap-2.5 rounded-2xl border border-border bg-card-elevated px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                <span className="mt-0.5 shrink-0 text-crimson-500 dark:text-gold-400">
                  <RplIcon name="info" size={16} />
                </span>
                <span className="min-w-0">{t("captainCannotChange")}</span>
              </p>
            </div>
          ) : (
            <form
              className="mt-6 space-y-5"
              onSubmit={(e) => {
                e.preventDefault();
                setFeedback(null);
                mutation.mutate();
              }}
            >
              <div>
                <label htmlFor="edit-team-desc" className={labelClass}>
                  {t("description")}
                </label>
                <textarea
                  id="edit-team-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  className="rpl-textarea"
                />
              </div>

              <div className="rounded-2xl border border-border bg-muted/40 p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className={labelClass}>{t("logoUrl")}</span>
                  <div className="inline-flex shrink-0 rounded-full border border-border bg-muted/60 p-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setLogoMode("upload")}
                      className={`flex min-h-11 items-center gap-1.5 rounded-full px-3.5 font-semibold transition ${
                        logoMode === "upload"
                          ? "bg-crimson-600 text-white"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <RplIcon name="upload" size={16} />
                      {t("upload")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setLogoMode("url")}
                      className={`flex min-h-11 items-center gap-1.5 rounded-full px-3.5 font-semibold transition ${
                        logoMode === "url"
                          ? "bg-crimson-600 text-white"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <RplIcon name="link2" size={16} />
                      URL
                    </button>
                  </div>
                </div>

                {logoMode === "upload" ? (
                  <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/50 px-4 py-5 text-center transition hover:border-crimson-500/60 hover:bg-crimson-600/5">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-crimson-600/10 text-crimson-500">
                      <RplIcon name="upload" size={20} />
                    </span>
                    <span className="mt-2 text-sm font-semibold text-foreground">
                      {uploading ? t("uploadingImage") : t("uploadLogo")}
                    </span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      disabled={uploading}
                      onChange={(e) => void handleLogoFile(e)}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <input
                    type="url"
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
                    placeholder="https://…"
                    className={inputClass}
                  />
                )}
              </div>

              {feedback && feedback.kind === "error" && (
                <p
                  className="rounded-2xl border border-status-red/40 bg-status-red/10 px-4 py-3 text-sm font-medium leading-relaxed text-status-red"
                  role="status"
                >
                  {feedback.text}
                </p>
              )}

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={cancelEditing}
                  disabled={mutation.isPending}
                  className="rpl-btn rpl-btn-outline shrink-0 hover:border-status-red/50 hover:text-status-red"
                >
                  {t("cancel")}
                </button>
                <button
                  type="submit"
                  disabled={mutation.isPending || uploading}
                  className="rpl-btn rpl-btn-primary rpl-btn-lg flex-1"
                >
                  {!mutation.isPending && <RplIcon name="save" size={18} />}
                  {mutation.isPending ? t("updating") : t("save")}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}

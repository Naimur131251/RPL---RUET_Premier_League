"use client";

import { useState, useRef, type ChangeEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Shield,
  Crown,
  Users,
  Upload,
  Link2,
  X,
  Plus,
  Pencil,
  Clock,
  AlertTriangle,
  Info,
  Sparkles,
  CheckCircle2,
} from "lucide-react";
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
                <div className="flex items-start gap-3 rounded-2xl border border-border bg-card-elevated px-4 py-3.5 text-sm text-muted-foreground">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" />
                  <span>{t("noTeamCreateText")}</span>
                </div>
              )}
              <CreateTeamForm
                onCancel={creatingNew ? () => setCreatingNew(false) : undefined}
              />
            </div>
          ) : team.status === "pending" ? (
            <div className="space-y-5">
              <TeamInfoCard team={team} />
              <div className="flex items-start gap-3 rounded-2xl border border-status-amber/40 bg-status-amber/10 px-4 py-4 text-sm">
                <Clock className="mt-0.5 h-5 w-5 shrink-0 text-status-amber" />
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
              <div className="rounded-2xl border border-status-red/40 bg-status-red/10 p-5 text-sm">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-status-red" />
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
                      className="inline-flex items-center gap-2 rounded-xl bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-crimson-600/20 transition hover:bg-crimson-500"
                    >
                      <Plus className="h-4 w-4" />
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
    <section className="overflow-hidden rounded-3xl border border-border bg-card shadow-lg">
      <div className="h-1.5 w-full bg-linear-to-r from-crimson-600 via-crimson-500 to-gold-400" />

      <div className="p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            {team.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={team.logoUrl}
                alt={team.name ?? ""}
                className="h-16 w-16 shrink-0 rounded-2xl border border-border bg-navy-900 object-cover shadow"
              />
            ) : (
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-gold-400/30 bg-navy-900 text-xl font-black text-gold-400 shadow">
                {(team.name ?? "?").slice(0, 2).toUpperCase()}
              </span>
            )}

            <div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-crimson-500">
                <Shield className="h-3 w-3" />
                {t("teamInfo")}
              </span>
              <div className="mt-0.5 flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-extrabold tracking-tight text-foreground">
                  {team.name}
                </h2>
                <StatusBadge status={team.status} />
              </div>
              <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Crown className="h-3.5 w-3.5 text-gold-400" />
                <span>
                  {t("captain")}:{" "}
                  <strong className="font-semibold text-foreground">
                    {team.captainName ?? "—"}
                  </strong>
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-start rounded-2xl border border-border bg-background/60 px-4 py-3 sm:self-auto">
            <Users className="h-5 w-5 text-gold-400" />
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {t("squadCount")}
              </p>
              <p className="text-xl font-black text-foreground">
                {team.playerCount}
              </p>
            </div>
          </div>
        </div>

        {team.description && (
          <p className="mt-4 rounded-2xl border border-border bg-background/40 px-4 py-3 text-sm leading-relaxed text-muted-foreground">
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

  const inputClass =
    "w-full rounded-xl border border-border bg-background/80 px-4 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-crimson-500 focus:ring-2 focus:ring-crimson-500/20";
  const labelClass =
    "mb-1.5 block text-xs font-semibold uppercase tracking-wider text-foreground/80";

  return (
    <section className="overflow-hidden rounded-3xl border border-border bg-card shadow-xl">
      <div className="h-1.5 w-full bg-linear-to-r from-crimson-600 via-crimson-500 to-gold-400" />

      <div className="p-6 sm:p-8">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-crimson-500">
          <Sparkles className="h-3.5 w-3.5" />
          Captain Portal
        </span>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-foreground">
          {t("createTeam")}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("teamCreateHint")}
        </p>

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
              className={inputClass}
            />
          </div>

          {/* Logo Upload or URL */}
          <div className="rounded-2xl border border-border bg-background/40 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className={labelClass}>{t("logoUrl")}</span>
              <div className="inline-flex rounded-lg border border-border bg-card p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setLogoMode("upload");
                    clearLogo();
                  }}
                  className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                    logoMode === "upload"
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
                    setLogoMode("url");
                    clearLogo();
                  }}
                  className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                    logoMode === "url"
                      ? "bg-crimson-600 text-white"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Link2 className="h-3 w-3" />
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
                      className="h-16 w-16 rounded-2xl border border-border object-cover shadow-sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-status-green">
                        {logoUrl}
                      </p>
                      <button
                        type="button"
                        onClick={clearLogo}
                        className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-status-red/15 px-2.5 py-1 text-xs font-medium text-status-red transition hover:bg-status-red/25"
                      >
                        <X className="h-3 w-3" />
                        {t("removePhoto")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 px-4 py-5 text-center transition hover:border-crimson-500/60 hover:bg-crimson-600/5">
                    <Upload className="h-6 w-6 text-crimson-500" />
                    <span className="mt-2 text-xs font-semibold text-foreground">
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
              <p className="mt-2 text-xs text-status-red" role="status">
                {uploadError} — {t("imageUrlFallbackLabel")}
              </p>
            )}
          </div>

          {feedback && (
            <div
              className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
                feedback.kind === "ok"
                  ? "border-status-green/30 bg-status-green/10 text-status-green"
                  : "border-status-red/30 bg-status-red/10 text-status-red"
              }`}
              role="status"
            >
              {feedback.kind === "ok" && (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="flex items-center gap-3 pt-1">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="rounded-xl border border-border bg-background/70 px-5 py-3 text-sm font-semibold text-foreground/85 transition hover:border-crimson-500"
              >
                {t("cancel")}
              </button>
            )}
            <button
              type="submit"
              disabled={mutation.isPending || uploading || !name.trim()}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-crimson-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-crimson-600/20 transition hover:bg-crimson-500 disabled:pointer-events-none disabled:opacity-60"
            >
              {mutation.isPending ? t("creatingLabel") : t("createTeam")}
            </button>
          </div>
        </form>
      </div>
    </section>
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

  const inputClass =
    "w-full rounded-xl border border-border bg-background/80 px-4 py-2.5 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-crimson-500 focus:ring-2 focus:ring-crimson-500/20";
  const labelClass =
    "mb-1.5 block text-xs font-semibold uppercase tracking-wider text-foreground/80";

  return (
    <div className="space-y-5">
      {!isEditing && feedback && (
        <div
          className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-sm ${
            feedback.kind === "ok"
              ? "border-status-green/30 bg-status-green/10 text-status-green"
              : "border-status-red/30 bg-status-red/10 text-status-red"
          }`}
          role="status"
        >
          <span className="flex items-center gap-2">
            {feedback.kind === "ok" && (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <section className="overflow-hidden rounded-3xl border border-border bg-card shadow-lg">
        <div className="relative h-20 bg-linear-to-r from-navy-950 via-crimson-600/80 to-gold-400/70">
          <div className="absolute top-3.5 right-4">
            {!isEditing ? (
              <button
                type="button"
                onClick={startEditing}
                title={t("editTeam")}
                aria-label={t("editTeam")}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-navy-950/75 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:border-gold-400 hover:bg-navy-950 hover:text-gold-400"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>{t("editTeam")}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={cancelEditing}
                title={t("cancel")}
                aria-label={t("cancel")}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-navy-950/75 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:border-status-red hover:text-status-red"
              >
                <X className="h-3.5 w-3.5" />
                <span>{t("cancel")}</span>
              </button>
            )}
          </div>
        </div>

        <div className="px-6 pb-6 sm:px-8 sm:pb-8">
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
                  <h2 className="text-xl font-extrabold leading-snug tracking-tight text-white sm:text-2xl">
                    {team.name}
                  </h2>
                  <StatusBadge status={team.status} />
                </div>
                <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs font-medium text-white/85 sm:text-sm">
                  <Crown className="h-3.5 w-3.5 text-gold-400" />
                  <span>
                    {t("captain")}:{" "}
                    <strong className="font-semibold text-white">
                      {team.captainName ?? "—"}
                    </strong>
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 self-start rounded-2xl border border-border bg-background/60 px-4 py-3 sm:self-auto">
              <Users className="h-5 w-5 text-gold-400" />
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t("squadCount")}
                </p>
                <p className="text-xl font-black text-foreground">
                  {team.playerCount}
                </p>
              </div>
            </div>
          </div>

          {!isEditing ? (
            <div className="mt-5 space-y-4">
              {team.description && (
                <p className="rounded-2xl border border-border bg-background/40 px-4 py-3 text-sm leading-relaxed text-muted-foreground">
                  {team.description}
                </p>
              )}

              <p className="flex items-start gap-2 rounded-xl border border-border bg-card-elevated px-4 py-3 text-xs text-muted-foreground">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" />
                <span>{t("captainCannotChange")}</span>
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
                  className={inputClass}
                />
              </div>

              <div className="rounded-2xl border border-border bg-background/40 p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className={labelClass}>{t("logoUrl")}</span>
                  <div className="inline-flex rounded-lg border border-border bg-card p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setLogoMode("upload")}
                      className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                        logoMode === "upload"
                          ? "bg-crimson-600 text-white"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Upload className="h-3 w-3" />
                      {t("upload")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setLogoMode("url")}
                      className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                        logoMode === "url"
                          ? "bg-crimson-600 text-white"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Link2 className="h-3 w-3" />
                      URL
                    </button>
                  </div>
                </div>

                {logoMode === "upload" ? (
                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 px-4 py-4 text-center transition hover:border-crimson-500/60 hover:bg-crimson-600/5">
                    <Upload className="h-5 w-5 text-crimson-500" />
                    <span className="mt-1.5 text-xs font-semibold text-foreground">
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
                  className="rounded-xl border border-status-red/30 bg-status-red/10 px-4 py-3 text-sm text-status-red"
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
                  className="flex shrink-0 items-center justify-center rounded-xl border border-border bg-background/70 px-5 py-3 text-sm font-semibold text-foreground/85 transition hover:border-status-red/50 hover:text-status-red disabled:opacity-60"
                >
                  {t("cancel")}
                </button>
                <button
                  type="submit"
                  disabled={mutation.isPending || uploading}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-crimson-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-crimson-600/20 transition hover:bg-crimson-500 disabled:pointer-events-none disabled:opacity-60"
                >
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

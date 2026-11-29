"use client";

import { useState, type ChangeEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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

/**
 * Captain "My Team" (Phase 7 + Modification Round 2).
 *
 * Round 2 states:
 *  - no team yet      -> the Create Team form (the team is created
 *    as "pending"; every admin is notified and decides on it)
 *  - team "pending"   -> read-only info + waiting-for-approval note
 *  - team "rejected"  -> rejected note + create-a-new-team action
 *  - approved/active  -> the editor below (description + logo only;
 *    the server enforces the same field rule, 403 FORBIDDEN_FIELD)
 */
export default function CaptainTeamClient() {
  const { t } = useLanguage();
  const [creatingNew, setCreatingNew] = useState(false);
  const { data, isPending, error } = useQuery({
    queryKey: ["captain-dashboard"],
    queryFn: getCaptainDashboard,
  });

  const team = data?.team ?? null;

  return (
    <>
      <PageTitle>{t("myTeam")}</PageTitle>
      <QueryState isPending={isPending} error={error}>
        {data &&
          (team === null || creatingNew ? (
            <div className="mt-6 space-y-5">
              {team === null && (
                <p className="rounded-xl bg-card-elevated px-4 py-3 text-sm text-muted-foreground">
                  {t("noTeamCreateText")}
                </p>
              )}
              <CreateTeamForm />
            </div>
          ) : team.status === "pending" ? (
            <div className="mt-6 space-y-5">
              <TeamInfoCard team={team} />
              <p className="rounded-xl border border-status-amber/50 bg-status-amber/10 px-4 py-3 text-sm">
                <span className="font-bold">{t("teamPendingApprovalTitle")}</span>
                {" — "}
                {t("teamPendingApprovalText")}
              </p>
            </div>
          ) : team.status === "rejected" ? (
            <div className="mt-6 space-y-5">
              <TeamInfoCard team={team} />
              <div className="rounded-xl border border-status-red/50 bg-status-red/10 px-4 py-3 text-sm">
                <p>
                  <span className="font-bold">{t("teamRejectedTitle")}</span>
                  {" — "}
                  {t("teamRejectedText")}
                </p>
                <button
                  type="button"
                  onClick={() => setCreatingNew(true)}
                  className="mt-3 rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500"
                >
                  {t("createNewTeam")}
                </button>
              </div>
            </div>
          ) : (
            <TeamEditor key={team.id} team={team} />
          ))}
      </QueryState>
    </>
  );
}

/** Read-only team facts (name / captain / status / squad size). */
function TeamInfoCard({ team }: { team: Team }) {
  const { t } = useLanguage();
  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow">
      <h2 className="text-lg font-bold">{t("teamInfo")}</h2>
      <dl className="mt-4 divide-y divide-border">
        <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
          <dt className="text-muted-foreground">{t("team")}</dt>
          <dd className="font-semibold">{team.name}</dd>
        </div>
        <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
          <dt className="text-muted-foreground">{t("captain")}</dt>
          <dd className="font-medium">{team.captainName ?? "—"}</dd>
        </div>
        <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
          <dt className="text-muted-foreground">{t("status")}</dt>
          <dd>
            <StatusBadge status={team.status} />
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
          <dt className="text-muted-foreground">{t("squadCount")}</dt>
          <dd className="font-medium">{team.playerCount}</dd>
        </div>
      </dl>
    </section>
  );
}

/**
 * Round 2 — captain self-service team creation. Name is required;
 * the logo can be uploaded (ImgBB via lib/upload) or pasted as a
 * URL. The server forces captainId = caller and status = "pending".
 */
function CreateTeamForm() {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<
    { kind: "ok" | "error"; text: string } | null
  >(null);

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
      void queryClient.invalidateQueries({ queryKey: ["captain-dashboard"] });
    },
    onError: (err) => {
      setFeedback({ kind: "error", text: errorMessage(t, err) });
    },
  });

  async function handleLogoFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      setLogoUrl(await uploadImage(file));
    } catch (uploadFailure) {
      // Upload unavailable — the URL field below remains as fallback.
      setUploadError(
        uploadFailure instanceof Error
          ? uploadFailure.message
          : t("errorText")
      );
    } finally {
      setUploading(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold-400";

  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow">
      <h2 className="text-lg font-bold">{t("createTeam")}</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {t("teamCreateHint")}
      </p>
      <form
        className="mt-4 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          setFeedback(null);
          mutation.mutate();
        }}
      >
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">
            {t("name")}
          </span>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">
            {t("description")}
          </span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            className={inputClass}
          />
        </label>
        <div className="block">
          <span className="mb-1.5 block text-sm font-semibold">
            {t("logoUrl")}
          </span>
          <div className="flex flex-wrap items-center gap-3">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoUrl}
                alt=""
                className="h-12 w-12 rounded-xl object-cover"
              />
            ) : null}
            <label className="cursor-pointer rounded-full border border-border px-4 py-2 text-sm font-semibold transition hover:border-gold-400">
              {uploading ? t("uploadingImage") : t("uploadLogo")}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handleLogoFile(e)}
              />
            </label>
          </div>
          <input
            type="url"
            value={logoUrl}
            onChange={(e) => setLogoUrl(e.target.value)}
            placeholder="https://…"
            className={`mt-2 ${inputClass}`}
          />
          {uploadError && (
            <p className="mt-2 text-xs text-status-red" role="status">
              {uploadError} — {t("imageUrlFallbackLabel")}
            </p>
          )}
        </div>
        {feedback && (
          <p
            className={`rounded-xl px-4 py-3 text-sm ${
              feedback.kind === "ok"
                ? "bg-status-green/10 text-status-green"
                : "bg-status-red/10 text-status-red"
            }`}
            role="status"
          >
            {feedback.text}
          </p>
        )}
        <button
          type="submit"
          disabled={mutation.isPending || !name.trim()}
          className="rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
        >
          {t("createTeam")}
        </button>
      </form>
    </section>
  );
}

function TeamEditor({ team }: { team: Team }) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [description, setDescription] = useState(team.description ?? "");
  const [logoUrl, setLogoUrl] = useState(team.logoUrl ?? "");
  const [feedback, setFeedback] = useState<
    { kind: "ok" | "error"; text: string } | null
  >(null);

  const mutation = useMutation({
    mutationFn: () =>
      updateTeam(team.id, { description, logoUrl }),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("saved") });
      void queryClient.invalidateQueries({ queryKey: ["captain-dashboard"] });
    },
    onError: (err) => {
      setFeedback({ kind: "error", text: errorMessage(t, err) });
    },
  });

  return (
    <div className="mt-6 space-y-5">
      <TeamInfoCard team={team} />
      <p className="rounded-xl bg-card-elevated px-4 py-3 text-xs text-muted-foreground">
        {t("captainCannotChange")}
      </p>

      <section className="rounded-2xl border border-border bg-card p-6 shadow">
        <h2 className="text-lg font-bold">{t("editTeam")}</h2>
        <form
          className="mt-4 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setFeedback(null);
            mutation.mutate();
          }}
        >
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">
              {t("description")}
            </span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold-400"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">
              {t("logoUrl")}
            </span>
            <input
              type="url"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://…"
              className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold-400"
            />
          </label>
          {feedback && (
            <p
              className={`rounded-xl px-4 py-3 text-sm ${
                feedback.kind === "ok"
                  ? "bg-status-green/10 text-status-green"
                  : "bg-status-red/10 text-status-red"
              }`}
              role="status"
            >
              {feedback.text}
            </p>
          )}
          <button
            type="submit"
            disabled={mutation.isPending}
            className="rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
          >
            {t("save")}
          </button>
        </form>
      </section>
    </div>
  );
}

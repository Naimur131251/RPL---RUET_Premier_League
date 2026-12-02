"use client";

import { useEffect, useRef, useState } from "react";
import { Image as ImageIcon, Sparkles, X } from "lucide-react";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import {
  chooseAiImage,
  fetchAiJob,
  keepOriginalAi,
  type AiJob,
} from "@/lib/ai-image-api";

/**
 * AI profile photo flow (2026-12-02) — the shared building blocks
 * used by /complete-profile and the profile update page:
 *
 *   AiChoiceDialog   — the popup shown when a NEW photo is about to
 *                      be saved: normal upload vs generate with AI.
 *   AiProgressView   — stage-based progress for a running job; polls
 *                      the job every 4 seconds and reports the
 *                      terminal state through callbacks.
 *   AiResultPicker   — the two finished renders side by side; the
 *                      player picks one as the profile image or
 *                      keeps the original photo.
 *
 * The ORIGINAL photo is always saved through the normal profile flow
 * before a job starts, so the profile never waits empty and every
 * failure path simply leaves the original in place.
 */

const STAGE_KEYS: Record<string, MessageKey> = {
  queued: "aiStageQueued",
  generating: "aiStageGenerating",
  uploading: "aiStageUploading",
};

// --- choice dialog -------------------------------------------------------------

export function AiChoiceDialog({
  busy = false,
  onNormal,
  onGenerate,
  onDismiss,
}: {
  busy?: boolean;
  onNormal: () => void;
  onGenerate: () => void;
  onDismiss: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 p-4"
      onClick={() => {
        if (!busy) onDismiss();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("aiChoiceTitle")}
        className="w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg font-extrabold tracking-tight text-foreground">
            {t("aiChoiceTitle")}
          </h2>
          <button
            type="button"
            onClick={onDismiss}
            disabled={busy}
            aria-label={t("cancel")}
            className="rounded-lg p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-60"
          >
            <X className="h-4.5 w-4.5" aria-hidden />
          </button>
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
          {t("aiChoiceText")}
        </p>

        <div className="mt-5 space-y-3">
          <button
            type="button"
            onClick={onNormal}
            disabled={busy}
            className="flex w-full items-center gap-3.5 rounded-2xl border border-border bg-background/60 px-4 py-3.5 text-left transition hover:border-gold-400/60 disabled:opacity-60"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-gold-400">
              <ImageIcon className="h-5 w-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold text-foreground">
                {t("aiNormalUpload")}
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {t("aiNormalUploadHint")}
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={onGenerate}
            disabled={busy}
            className="flex w-full items-center gap-3.5 rounded-2xl border border-crimson-500/50 bg-crimson-600/10 px-4 py-3.5 text-left transition hover:border-crimson-500 disabled:opacity-60"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-crimson-600 text-white shadow-md shadow-crimson-600/25">
              <Sparkles className="h-5 w-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold text-foreground">
                {t("aiGenerateOption")}
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {t("aiGenerateHint")}
              </span>
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          disabled={busy}
          className="mt-4 w-full py-1 text-center text-sm font-medium text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline disabled:opacity-60"
        >
          {t("cancel")}
        </button>
      </div>
    </div>
  );
}

// --- progress view ---------------------------------------------------------------

export function AiProgressView({
  jobId,
  initialJob = null,
  compact = false,
  onDone,
  onFailed,
}: {
  jobId: string;
  initialJob?: AiJob | null;
  compact?: boolean;
  onDone?: (job: AiJob) => void;
  onFailed?: (job: AiJob) => void;
}) {
  const { t } = useLanguage();
  const [job, setJob] = useState<AiJob | null>(initialJob);
  const doneFiredRef = useRef(false);
  const failedFiredRef = useRef(false);
  const callbacksRef = useRef({ onDone, onFailed });
  useEffect(() => {
    callbacksRef.current = { onDone, onFailed };
  });

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
    };

    const poll = async () => {
      try {
        const { job: fresh } = await fetchAiJob(jobId);
        if (cancelled) return;
        setJob(fresh);
        if (fresh.status === "done") {
          stop();
          if (!doneFiredRef.current) {
            doneFiredRef.current = true;
            callbacksRef.current.onDone?.(fresh);
          }
        } else if (fresh.status === "failed") {
          stop();
          if (!failedFiredRef.current) {
            failedFiredRef.current = true;
            callbacksRef.current.onFailed?.(fresh);
          }
        }
      } catch {
        // A missed poll is not fatal — the next one retries, and the
        // job keeps running server-side regardless.
      }
    };

    void poll();
    timer = setInterval(() => void poll(), 4000);
    return () => {
      cancelled = true;
      stop();
    };
  }, [jobId]);

  if (job?.status === "failed") {
    return (
      <div className="rounded-2xl border border-status-red/30 bg-status-red/10 px-4 py-3.5">
        <p className="text-sm font-semibold text-status-red">
          {t("aiFailedText")}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {t("aiRetryNote")}
        </p>
      </div>
    );
  }

  const progress = job?.progress ?? 5;
  const stageKey = job ? STAGE_KEYS[job.status] : undefined;

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="inline-flex items-center gap-2 text-sm font-bold text-foreground">
          <Sparkles className="h-4 w-4 text-gold-400" aria-hidden />
          {t("aiGeneratingTitle")}
        </p>
        <span className="text-sm font-extrabold text-gold-400">
          {progress}%
        </span>
      </div>
      <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-border">
        <div
          className="h-full rounded-full bg-linear-to-r from-crimson-600 to-gold-400 transition-all duration-700"
          style={{ width: `${progress}%` }}
        />
      </div>
      {stageKey && (
        <p className="mt-2 text-xs text-muted-foreground">{t(stageKey)}</p>
      )}
      {!compact && (
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          {t("aiProgressNote")}
        </p>
      )}
    </div>
  );
}

// --- result picker ---------------------------------------------------------------

export function AiResultPicker({
  job,
  onChosen,
  onKeptOriginal,
}: {
  job: AiJob;
  onChosen: (imageUrl: string) => void;
  onKeptOriginal: () => void;
}) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleChoose(imageUrl: string) {
    setError(null);
    setBusy(imageUrl);
    try {
      await chooseAiImage(job.id, imageUrl);
      onChosen(imageUrl);
    } catch {
      setError(t("aiActionFailed"));
    } finally {
      setBusy(null);
    }
  }

  async function handleKeepOriginal() {
    setError(null);
    setBusy("original");
    try {
      await keepOriginalAi(job.id);
      onKeptOriginal();
    } catch {
      setError(t("aiActionFailed"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <p className="inline-flex items-center gap-2 text-sm font-bold text-foreground">
        <Sparkles className="h-4 w-4 text-gold-400" aria-hidden />
        {t("aiDoneTitle")}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        {t("aiChoosePrompt")}
      </p>

      <div className="mt-3.5 grid grid-cols-2 gap-3">
        {job.results.map((url) => (
          <div key={url} className="space-y-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt=""
              className="aspect-square w-full rounded-2xl border border-border object-cover"
            />
            <button
              type="button"
              onClick={() => void handleChoose(url)}
              disabled={busy !== null}
              className="w-full rounded-xl bg-crimson-600 px-3 py-2.5 text-xs font-semibold text-white shadow-md shadow-crimson-600/20 transition hover:bg-crimson-500 disabled:opacity-60 sm:text-sm"
            >
              {busy === url ? t("completeProfileSaving") : t("aiUseThisPhoto")}
            </button>
          </div>
        ))}
      </div>

      {error && (
        <p className="mt-3 rounded-xl border border-status-red/30 bg-status-red/10 px-3.5 py-2.5 text-xs text-status-red">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={() => void handleKeepOriginal()}
        disabled={busy !== null}
        className="mt-3.5 w-full rounded-xl border border-border bg-background/70 px-4 py-2.5 text-sm font-semibold text-foreground/85 transition hover:border-gold-400/60 disabled:opacity-60"
      >
        {t("aiKeepOriginal")}
      </button>
    </div>
  );
}

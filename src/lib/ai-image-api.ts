import { authFetch, exchangeSession } from "./api";
import { authClient } from "./auth-client";
import { CoreApiError } from "./core-api";

/**
 * AI profile photo API (2026-12-02) — client for the Express
 * /profile/ai-* endpoints (see server/index.js section 8l).
 *
 * The flow: the ORIGINAL photo is saved as the profile image through
 * the normal profile flow first; startAiGenerate then queues a
 * background job that renders two images of the one fixed RPL design.
 * The job is polled with fetchAiJob; fetchAiStatus drives the
 * profile-page banner; chooseAiImage / keepOriginalAi record the
 * player's decision.
 */

export type AiJobStatus =
  | "queued"
  | "generating"
  | "uploading"
  | "done"
  | "failed";

export interface AiJob {
  id: string;
  sourceImageUrl: string | null;
  status: AiJobStatus;
  stage: string | null;
  /** Stage-based estimate (5–100); null when the job failed. */
  progress: number | null;
  results: string[];
  chosenUrl: string | null;
  error: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface AiStatus {
  enabled: boolean;
  limit: number;
  usedCount: number;
  activeJob: AiJob | null;
  latestDoneJob: AiJob | null;
}

/**
 * CoreApiError plus the job the server attached to a 409
 * AI_JOB_ACTIVE response, so callers can jump straight into tracking
 * the already-running job instead of failing.
 */
export class AiApiError extends CoreApiError {
  job: AiJob | null;

  constructor(
    message: string,
    status: number,
    code: string | null,
    job: AiJob | null = null,
  ) {
    super(message, status, code);
    this.name = "AiApiError";
    this.job = job;
  }
}

/**
 * One self-heal attempt when no API token is stored. A browser can
 * hold a live Better Auth session (cookie) without any JWT pair —
 * tokens are minted only at login, and a device Swap elsewhere or a
 * rejected refresh clears them. Re-runs the login page's exchange
 * with the current session; a device limit is reported, never
 * auto-swapped (that stays the user's choice at login).
 */
async function tryReExchange(): Promise<"ok" | "device_limit" | "failed"> {
  try {
    const { data: sessionData } = await authClient.getSession();
    const sessionToken = sessionData?.session?.token;
    if (!sessionToken) return "failed";
    const outcome = await exchangeSession(sessionToken);
    if (outcome.status === "ok") return "ok";
    if (outcome.status === "device_limit") return "device_limit";
    return "failed";
  } catch {
    return "failed";
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const call = () =>
    authFetch(path, {
      ...init,
      headers: {
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(init.headers ?? {}),
      },
    });
  let response = await call();
  if (!response) {
    const healed = await tryReExchange();
    if (healed === "device_limit") {
      throw new AiApiError(
        "Device limit reached for this device type.",
        409,
        "DEVICE_LIMIT",
      );
    }
    if (healed === "ok") response = await call();
  }
  if (!response) {
    throw new AiApiError(
      "No API session available (not signed in or API unreachable).",
      0,
      "NO_SESSION",
    );
  }
  const data = (await response.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  if (!response.ok) {
    throw new AiApiError(
      (data.message as string) ?? `API error (HTTP ${response.status})`,
      response.status,
      (data.code as string) ?? null,
      (data.job as AiJob) ?? null,
    );
  }
  return data as T;
}

/** POST /profile/ai-generate — queue a job for a saved photo URL. */
export function startAiGenerate(
  sourceImageUrl: string,
): Promise<{ job: AiJob }> {
  return request("/profile/ai-generate", {
    method: "POST",
    body: JSON.stringify({ sourceImageUrl }),
  });
}

/** GET /profile/ai-jobs/:id — poll one of the caller's jobs. */
export function fetchAiJob(id: string): Promise<{ job: AiJob }> {
  return request(`/profile/ai-jobs/${encodeURIComponent(id)}`);
}

/** GET /profile/ai-status — switch, quota, active + undecided jobs. */
export function fetchAiStatus(): Promise<AiStatus> {
  return request("/profile/ai-status");
}

/** POST /profile/ai-jobs/:id/choose — make a render the profile image. */
export function chooseAiImage(
  jobId: string,
  imageUrl: string,
): Promise<{ image: string }> {
  return request(`/profile/ai-jobs/${encodeURIComponent(jobId)}/choose`, {
    method: "POST",
    body: JSON.stringify({ imageUrl }),
  });
}

/** POST /profile/ai-jobs/:id/keep-original — keep the original photo. */
export function keepOriginalAi(jobId: string): Promise<{ job: AiJob }> {
  return request(
    `/profile/ai-jobs/${encodeURIComponent(jobId)}/keep-original`,
    {
      method: "POST",
    },
  );
}

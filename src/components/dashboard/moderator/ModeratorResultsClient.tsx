"use client";

import { useState } from "react";
import Link from "next/link";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  listResults,
  updateResult,
  type MatchResult,
  type TeamScore,
} from "@/lib/match-api";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { formatDate, statusLabel } from "@/components/public/public-utils";
import { useLanguage } from "@/components/language/LanguageProvider";
import { PageTitle, QueryState, errorMessage } from "../shared";
import { FeedbackBanner, inputClass, type Feedback } from "../admin/dialogs";

/**
 * Moderator Results (Phase 10).
 *
 * Mine: results I submitted (GET /results?submittedBy=me). PENDING
 * ones are editable in place (PATCH /results/:id — the server
 * restricts edits to the submitter while pending). REJECTED ones
 * show the admin's reason plus the resubmission path: a corrected
 * result is a NEW submission from the still-live match's console
 * (the server keeps the match live on rejection).
 *
 * All: the read-only results list for context.
 */

const STATUS_FILTERS = ["pending", "verified", "rejected"] as const;

export default function ModeratorResultsClient() {
  const { t } = useLanguage();
  const [tab, setTab] = useState<"mine" | "all">("mine");
  const [statusFilter, setStatusFilter] = useState("");
  const [feedback, setFeedback] = useState<Feedback>(null);

  const { data, isPending, error } = useQuery({
    queryKey: ["results", { tab, statusFilter }],
    queryFn: () =>
      listResults({
        status: statusFilter || undefined,
        ...(tab === "mine" ? { submittedBy: "me" } : {}),
      }),
  });
  const results = data?.results ?? [];

  return (
    <>
      <PageTitle>{t("results")}</PageTitle>
      <div className="mt-4">
        <FeedbackBanner feedback={feedback} />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2" role="tablist">
        {(
          [
            { key: "mine", label: t("mySubmittedResults") },
            { key: "all", label: t("allResults") },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            onClick={() => setTab(item.key)}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
              tab === item.key
                ? "bg-gold-400 text-navy-950"
                : "border border-border bg-card hover:border-gold-400"
            }`}
          >
            {item.label}
          </button>
        ))}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={`${inputClass} ml-auto w-auto`}
          aria-label={t("status")}
        >
          <option value="">{t("allStatuses")}</option>
          {STATUS_FILTERS.map((s) => (
            <option key={s} value={s}>
              {statusLabel(t, s)}
            </option>
          ))}
        </select>
      </div>

      <QueryState isPending={isPending} error={error}>
        {results.length ? (
          <div className="mt-6 space-y-3">
            {results.map((result) => (
              <ResultCard
                key={result.id}
                result={result}
                editable={tab === "mine"}
                onFeedback={setFeedback}
              />
            ))}
          </div>
        ) : (
          <div className="mt-6">
            <EmptyState message={t("emptyResults")} />
          </div>
        )}
      </QueryState>
    </>
  );
}

function scoreLine(score: TeamScore | null): string {
  if (!score) return "—";
  return `${score.runs}/${score.wickets} (${score.overs})`;
}

function ResultCard({
  result,
  editable,
  onFeedback,
}: {
  result: MatchResult;
  editable: boolean;
  onFeedback: (fb: Feedback) => void;
}) {
  const { t, lang } = useLanguage();
  const [editing, setEditing] = useState(false);
  const winnerName =
    result.winnerTeamId && result.winnerTeamId === result.teamA?.id
      ? result.teamA?.name
      : result.winnerTeamId && result.winnerTeamId === result.teamB?.id
        ? result.teamB?.name
        : null;

  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {result.tournamentName ?? ""}
          {result.matchDate ? ` · ${formatDate(result.matchDate, lang)}` : ""}
        </p>
        <StatusBadge status={result.status} />
      </div>
      <p className="mt-2 font-bold">
        {result.teamA?.name ?? "—"}{" "}
        <span className="font-semibold text-gold-500">
          {scoreLine(result.teamAScore)}
        </span>{" "}
        <span className="text-crimson-500">VS</span>{" "}
        {result.teamB?.name ?? "—"}{" "}
        <span className="font-semibold text-gold-500">
          {scoreLine(result.teamBScore)}
        </span>
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {result.isTie
          ? t("tie")
          : winnerName
            ? `${t("winner")}: ${winnerName}`
            : ""}
        {result.manOfTheMatch
          ? ` · ${t("manOfTheMatch")}: ${result.manOfTheMatch}`
          : ""}
      </p>
      {result.resultSummary && (
        <p className="mt-1 text-sm">{result.resultSummary}</p>
      )}
      <p className="mt-1 text-xs text-muted-foreground">
        {t("submittedBy")}: {result.submittedByName ?? "—"}
      </p>

      {result.status === "rejected" && (
        <div className="mt-3 rounded-xl bg-status-red/10 px-4 py-3 text-sm text-status-red">
          <p>
            <strong>{t("rejectionReason")}:</strong>{" "}
            {result.rejectionReason ?? "—"}
          </p>
          {editable && (
            <>
              <p className="mt-1">{t("resubmitGuidance")}</p>
              {result.matchId && (
                <Link
                  href={`/moderator/live/${result.matchId}`}
                  className="mt-2 inline-block rounded-full bg-crimson-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-crimson-500"
                >
                  {t("openConsole")}
                </Link>
              )}
            </>
          )}
        </div>
      )}

      {editable && result.status === "pending" && (
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className="mt-3 rounded-full border border-border px-4 py-2 text-sm font-semibold transition hover:border-gold-400"
        >
          {t("editResult")}
        </button>
      )}

      {editing && (
        <ResultEditForm
          key={result.id}
          result={result}
          onDone={(fb) => {
            setEditing(false);
            onFeedback(fb);
          }}
        />
      )}
    </div>
  );
}

function ScoreInputs({
  label,
  value,
  onChange,
}: {
  label: string;
  value: TeamScore;
  onChange: (next: TeamScore) => void;
}) {
  const { t } = useLanguage();
  const field = (
    key: keyof TeamScore,
    labelText: string,
    step?: string
  ) => (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {labelText}
      <input
        type="number"
        min={0}
        step={step}
        value={value[key]}
        onChange={(e) =>
          onChange({ ...value, [key]: Number(e.target.value) || 0 })
        }
        className={inputClass}
      />
    </label>
  );
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">{label}</legend>
      <div className="grid grid-cols-3 gap-3">
        {field("runs", t("runs"))}
        {field("wickets", t("wickets"))}
        {field("overs", t("overs"), "0.1")}
      </div>
    </fieldset>
  );
}

function ResultEditForm({
  result,
  onDone,
}: {
  result: MatchResult;
  onDone: (fb: Feedback) => void;
}) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const empty: TeamScore = { runs: 0, wickets: 0, overs: 0 };
  const [teamAScore, setTeamAScore] = useState<TeamScore>(
    result.teamAScore ?? empty
  );
  const [teamBScore, setTeamBScore] = useState<TeamScore>(
    result.teamBScore ?? empty
  );
  const [winnerTeamId, setWinnerTeamId] = useState<string>(
    result.winnerTeamId ?? ""
  );
  const [summary, setSummary] = useState(result.resultSummary ?? "");
  const [motm, setMotm] = useState(result.manOfTheMatch ?? "");

  const mutation = useMutation({
    mutationFn: () =>
      updateResult(result.id, {
        teamAScore,
        teamBScore,
        winnerTeamId: winnerTeamId || null,
        resultSummary: summary,
        manOfTheMatch: motm || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["results"] });
      onDone({ kind: "ok", text: t("resultUpdated") });
    },
    onError: (err) => onDone({ kind: "error", text: errorMessage(t, err) }),
  });

  return (
    <form
      className="mt-4 space-y-4 border-t border-border pt-4"
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
    >
      <ScoreInputs
        label={result.teamA?.name ?? "A"}
        value={teamAScore}
        onChange={setTeamAScore}
      />
      <ScoreInputs
        label={result.teamB?.name ?? "B"}
        value={teamBScore}
        onChange={setTeamBScore}
      />
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("winner")}
        <select
          value={winnerTeamId}
          onChange={(e) => setWinnerTeamId(e.target.value)}
          className={inputClass}
        >
          <option value="">{t("tie")}</option>
          {result.teamA && (
            <option value={result.teamA.id}>{result.teamA.name}</option>
          )}
          {result.teamB && (
            <option value={result.teamB.id}>{result.teamB.name}</option>
          )}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("resultSummary")}
        <textarea
          required
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          rows={2}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {t("manOfTheMatch")} {t("optional")}
        <input
          type="text"
          value={motm}
          onChange={(e) => setMotm(e.target.value)}
          className={inputClass}
        />
      </label>
      <button
        type="submit"
        disabled={mutation.isPending}
        className="rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
      >
        {t("save")}
      </button>
    </form>
  );
}

"use client";

import { useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { listTournaments } from "@/lib/core-api";
import {
  listResults,
  rejectResult,
  verifyResult,
  type MatchResult,
} from "@/lib/match-api";
import { fetchStandings } from "@/lib/public-api";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import StandingsTable from "@/components/public/StandingsTable";
import { PublicResultNotice } from "@/components/public/PublicResultNotice";
import { formatDate } from "@/components/public/public-utils";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import { ConfirmDialog, PageTitle, QueryState, Section, errorMessage } from "../shared";
import { FeedbackBanner, inputClass, type Feedback } from "./dialogs";

/**
 * Admin Results & Standings (Phase 9) — the verification side of the
 * result lifecycle. Pending results can be verified (match ->
 * completed, standings recomputed from verified results) or rejected
 * with a required reason (match stays live, resultStatus -> none, the
 * scorer may resubmit). Verified/rejected rows are read-only records.
 * The standings section below reads the public standings, which the
 * server computes from verified results only.
 */

const TABS = ["pending", "verified", "rejected", "all"] as const;
type TabKey = (typeof TABS)[number];

export default function AdminResultsClient() {
  const { t } = useLanguage();
  const [tab, setTab] = useState<TabKey>("pending");
  const [feedback, setFeedback] = useState<Feedback>(null);

  const { data, isPending, error } = useQuery({
    queryKey: ["results", { status: tab }],
    queryFn: () => listResults(tab === "all" ? {} : { status: tab }),
  });
  const results = data?.results ?? [];

  const tabLabel = (key: TabKey): string =>
    key === "all" ? t("all") : t(`status_${key}` as MessageKey);

  return (
    <>
      <PageTitle>{t("resultsStandings")}</PageTitle>
      <div className="mt-4">
        <FeedbackBanner feedback={feedback} />
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="tablist">
        {TABS.map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
              tab === key
                ? "bg-gold-400 text-navy-950"
                : "border border-border bg-card hover:border-gold-400"
            }`}
          >
            {tabLabel(key)}
          </button>
        ))}
      </div>

      <QueryState isPending={isPending} error={error}>
        {results.length ? (
          <div className="mt-5 space-y-3">
            {results.map((result) => (
              <ResultRow
                key={result.id}
                result={result}
                onFeedback={setFeedback}
              />
            ))}
          </div>
        ) : (
          <div className="mt-5">
            <EmptyState message={t("noResults")} />
          </div>
        )}
      </QueryState>

      <StandingsSection />
    </>
  );
}

function scoreLine(result: MatchResult): string {
  const fmt = (s: MatchResult["teamAScore"]) =>
    s ? `${s.runs}/${s.wickets} (${s.overs})` : "—";
  return `${fmt(result.teamAScore)} — ${fmt(result.teamBScore)}`;
}

function ResultRow({
  result,
  onFeedback,
}: {
  result: MatchResult;
  onFeedback: (fb: Feedback) => void;
}) {
  const { t, lang } = useLanguage();
  const queryClient = useQueryClient();
  const [confirmVerify, setConfirmVerify] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["results"] });
    queryClient.invalidateQueries({ queryKey: ["matches"] });
    queryClient.invalidateQueries({ queryKey: ["public", "standings"] });
  };

  const verifyMutation = useMutation({
    mutationFn: () => verifyResult(result.id),
    onSuccess: () => {
      setConfirmVerify(false);
      onFeedback({ kind: "ok", text: t("resultVerifiedMsg") });
      invalidate();
    },
    onError: (err) => {
      setConfirmVerify(false);
      onFeedback({ kind: "error", text: errorMessage(t, err) });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: () => rejectResult(result.id, reason.trim()),
    onSuccess: () => {
      setRejecting(false);
      setReason("");
      onFeedback({ kind: "ok", text: t("resultRejectedMsg") });
      invalidate();
    },
    onError: (err) =>
      onFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

  const winnerName =
    result.winnerTeamId === result.teamA?.id
      ? result.teamA?.name
      : result.winnerTeamId === result.teamB?.id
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
      <p className="mt-2 text-base font-bold">
        {result.teamA?.name ?? "—"} <span className="text-crimson-500">VS</span>{" "}
        {result.teamB?.name ?? "—"}
      </p>
      <p className="mt-1 text-lg font-bold text-gold-500">{scoreLine(result)}</p>
      {result.resultSummary && (
        <p className="mt-1 text-sm">{result.resultSummary}</p>
      )}
      <p className="mt-1 text-sm text-muted-foreground">
        {result.isTie || !winnerName
          ? t("tieNoResult")
          : `${t("winner")}: ${winnerName}`}
        {result.manOfTheMatch
          ? ` · ${t("manOfTheMatch")}: ${result.manOfTheMatch}`
          : ""}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("submittedBy")}: {result.submittedByName ?? "—"}
      </p>
      {result.status === "rejected" && result.rejectionReason && (
        <p className="mt-1 text-sm text-status-red">
          {t("rejectionReason")}: {result.rejectionReason}
        </p>
      )}

      {result.status === "pending" && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setConfirmVerify(true)}
            className="rounded-full bg-status-green px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
          >
            {t("verifyResult")}
          </button>
          <button
            type="button"
            onClick={() => setRejecting((v) => !v)}
            className="rounded-full border border-status-red/50 px-4 py-2 text-sm font-semibold text-status-red transition hover:bg-status-red/10"
          >
            {t("rejectResult")}
          </button>
        </div>
      )}

      {rejecting && (
        <form
          className="mt-3 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (reason.trim()) rejectMutation.mutate();
          }}
        >
          <label className="flex flex-col gap-1 text-sm font-medium">
            {t("rejectionReason")}
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={inputClass}
            />
          </label>
          <button
            type="submit"
            disabled={rejectMutation.isPending || !reason.trim()}
            className="rounded-full bg-crimson-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
          >
            {t("rejectResult")}
          </button>
        </form>
      )}

      <ConfirmDialog
        open={confirmVerify}
        message={t("resultVerifiedMsg")}
        busy={verifyMutation.isPending}
        onConfirm={() => verifyMutation.mutate()}
        onCancel={() => setConfirmVerify(false)}
      />
    </div>
  );
}

function StandingsSection() {
  const { t } = useLanguage();
  const [tournamentId, setTournamentId] = useState("");

  const { data: tournamentsData } = useQuery({
    queryKey: ["tournaments", {}],
    queryFn: () => listTournaments({}),
  });
  const tournaments = tournamentsData?.tournaments ?? [];

  const { data: standingsResult, isPending } = useQuery({
    queryKey: ["public", "standings", tournamentId],
    queryFn: () => fetchStandings(tournamentId || undefined),
  });

  return (
    <Section title={t("standings")}>
      <p className="mb-3 text-sm text-muted-foreground">
        {t("standingsAutoNote")}
      </p>
      <label className="flex max-w-md flex-col gap-1 text-sm font-medium">
        {t("tournament")}
        <select
          value={tournamentId}
          onChange={(e) => setTournamentId(e.target.value)}
          className={inputClass}
        >
          <option value="">{t("selectTournament")}</option>
          {tournaments.map((tn) => (
            <option key={tn.id} value={tn.id}>
              {tn.name}
            </option>
          ))}
        </select>
      </label>
      <div className="mt-4">
        {isPending ? (
          <p className="text-sm text-muted-foreground">{t("loading")}</p>
        ) : !standingsResult || standingsResult.kind !== "ok" ? (
          <PublicResultNotice result={standingsResult} />
        ) : standingsResult.data.standings.length ? (
          <StandingsTable rows={standingsResult.data.standings} />
        ) : (
          <EmptyState message={t("noStandings")} />
        )}
      </div>
    </Section>
  );
}

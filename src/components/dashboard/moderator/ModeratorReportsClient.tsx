"use client";

import { useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { listPlayers, listTeams } from "@/lib/core-api";
import { listMatchesAuth } from "@/lib/match-api";
import {
  createReport,
  deleteReport,
  listReports,
  updateReport,
  type Report,
  type ReportPriority,
  type ReportType,
} from "@/lib/report-api";
import { EmptyState } from "@/components/public/EmptyState";
import { formatDate, statusLabel } from "@/components/public/public-utils";
import { useLanguage } from "@/components/language/LanguageProvider";
import { ConfirmDialog, QueryState, errorMessage } from "../shared";
import { roleLabel } from "@/lib/roles";
import RplIcon from "@/components/icons/RplIcon";
import { OpsHeader } from "../admin/ops-ui";
import { FeedbackBanner, inputClass, type Feedback } from "../admin/dialogs";
import {
  REPORT_PRIORITIES,
  REPORT_TYPES,
  ReportCard,
  priorityLabel,
  reportTypeLabel,
} from "../report-ui";

/**
 * Moderator Reports (Phase 10) — my own reports: submit new ones
 * (any signed-in role can; this is the moderator's surface), and
 * edit/delete the ones still pending. Once an admin picks a report
 * up (in_review and beyond) the content freezes — the server
 * answers 409 REPORT_NOT_EDITABLE — and the admin's note shows on
 * the card.
 */
export default function ModeratorReportsClient() {
  const { t, lang } = useLanguage();
  const [creating, setCreating] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [feedback, setFeedback] = useState<Feedback>(null);

  const { data, isPending, error } = useQuery({
    queryKey: ["reports", "mine", { statusFilter }],
    queryFn: () =>
      listReports({ status: statusFilter || undefined, limit: 100 }),
  });
  const reports = data?.reports ?? [];

  return (
    <>
      <OpsHeader
        icon="flag"
        eyebrow={roleLabel("moderator", lang)}
        title={t("reports")}
        actions={
          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            aria-expanded={creating}
            className="rpl-btn rpl-btn-primary"
          >
            <RplIcon name="plus" size={18} />
            {t("submitNewReport")}
          </button>
        }
      />
      <div className="mt-4">
        <FeedbackBanner feedback={feedback} />
      </div>

      <div className="rpl-card mt-5 flex flex-wrap items-center gap-3 p-4 sm:p-5">
        <label className="flex w-full flex-col gap-1.5 text-sm font-semibold sm:w-auto sm:min-w-52">
          {t("status")}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={inputClass}
            aria-label={t("status")}
          >
          <option value="">{t("allStatuses")}</option>
            {["pending", "in_review", "resolved", "dismissed"].map((s) => (
              <option key={s} value={s}>
                {statusLabel(t, s)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {creating && (
        <ReportForm
          key="create"
          onDone={(fb) => {
            setCreating(false);
            setFeedback(fb);
          }}
        />
      )}

      <QueryState isPending={isPending} error={error}>
        {reports.length ? (
          <div className="mt-6 space-y-3">
            {reports.map((report) => (
              <MyReportCard
                key={report.id}
                report={report}
                onFeedback={setFeedback}
              />
            ))}
          </div>
        ) : (
          <div className="mt-6">
            <EmptyState message={t("noReports")} />
          </div>
        )}
      </QueryState>
    </>
  );
}

function MyReportCard({
  report,
  onFeedback,
}: {
  report: Report;
  onFeedback: (fb: Feedback) => void;
}) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const pending = report.status === "pending";

  const deleteMutation = useMutation({
    mutationFn: () => deleteReport(report.id),
    onSuccess: () => {
      setConfirmDelete(false);
      queryClient.invalidateQueries({ queryKey: ["reports"] });
      onFeedback({ kind: "ok", text: t("reportDeleted") });
    },
    onError: (err) => {
      setConfirmDelete(false);
      onFeedback({ kind: "error", text: errorMessage(t, err) });
    },
  });

  return (
    <ReportCard report={report} expanded={expanded}>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="rpl-btn rpl-btn-outline px-4"
        >
          <RplIcon name="eye" size={16} />
          {t("details")}
        </button>
        {pending ? (
          <>
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              aria-expanded={editing}
              className="rpl-btn rpl-btn-outline px-4"
            >
              <RplIcon name="pencil" size={16} />
              {t("editReport")}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="rpl-btn rpl-btn-danger px-4"
            >
              <RplIcon name="trash" size={16} />
              {t("deleteReport")}
            </button>
          </>
        ) : (
          <span className="inline-flex min-h-11 items-center gap-1.5 self-center text-xs text-muted-foreground"><RplIcon name="lock" size={16} />
            {t("reportEditPendingOnly")}
          </span>
        )}
      </div>

      {editing && (
        <ReportForm
          key={report.id}
          initial={report}
          onDone={(fb) => {
            setEditing(false);
            onFeedback(fb);
          }}
        />
      )}

      <ConfirmDialog
        open={confirmDelete}
        message={t("deleteReportConfirm")}
        busy={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
        onCancel={() => setConfirmDelete(false)}
      />
    </ReportCard>
  );
}

/** Create/edit form — related-entity selects are optional. */
export function ReportForm({
  initial,
  onDone,
}: {
  initial?: Report;
  onDone: (fb: Feedback) => void;
}) {
  const { t, lang } = useLanguage();
  const queryClient = useQueryClient();
  const [type, setType] = useState<ReportType>(
    (initial?.type as ReportType) ?? "match_issue"
  );
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [priority, setPriority] = useState<ReportPriority>(
    (initial?.priority as ReportPriority) ?? "medium"
  );
  const [relatedMatchId, setRelatedMatchId] = useState(
    initial?.relatedMatchId ?? ""
  );
  const [relatedTeamId, setRelatedTeamId] = useState(
    initial?.relatedTeamId ?? ""
  );
  const [relatedPlayerId, setRelatedPlayerId] = useState(
    initial?.relatedPlayerId ?? ""
  );

  const { data: matchesData } = useQuery({
    queryKey: ["matches", { scope: "report-form" }],
    queryFn: () => listMatchesAuth({}),
  });
  const matches = matchesData?.matches ?? [];

  const { data: teamsData } = useQuery({
    queryKey: ["teams", { scope: "report-form" }],
    queryFn: () => listTeams({}),
  });
  const teams = teamsData?.teams ?? [];

  const { data: playersData } = useQuery({
    queryKey: ["players", { scope: "report-form" }],
    queryFn: () => listPlayers({}),
  });
  const players = playersData?.players ?? [];

  const mutation = useMutation({
    mutationFn: () => {
      const payload = {
        type,
        title: title.trim(),
        description: description.trim(),
        priority,
        relatedMatchId: relatedMatchId || null,
        relatedTeamId: relatedTeamId || null,
        relatedPlayerId: relatedPlayerId || null,
      };
      return initial
        ? updateReport(initial.id, payload)
        : createReport(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["reports"] });
      queryClient.invalidateQueries({ queryKey: ["moderator-dashboard"] });
      onDone({
        kind: "ok",
        text: initial ? t("reportUpdated") : t("reportSubmitted"),
      });
    },
    onError: (err) => onDone({ kind: "error", text: errorMessage(t, err) }),
  });

  return (
    <form
      className="rpl-card rpl-card-pad mt-5 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
    >
      <h2 className="flex items-center gap-2.5 text-lg font-bold">
        <span
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted text-crimson-600 dark:text-gold-400"
          aria-hidden
        >
          <RplIcon name="flag" size={18} />
        </span>
        {initial ? t("editReport") : t("submitNewReport")}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("reportType")}
          <select
            value={type}
            onChange={(e) => setType(e.target.value as ReportType)}
            className={inputClass}
          >
            {REPORT_TYPES.map((rt) => (
              <option key={rt} value={rt}>
                {reportTypeLabel(t, rt)}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("priority")}
          <div className="flex flex-wrap gap-2">
            {REPORT_PRIORITIES.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={priority === p}
                onClick={() => setPriority(p)}
                className={`rpl-chip ${priority === p ? "rpl-chip-active" : ""}`}
              >
                {priorityLabel(t, p)}
              </button>
            ))}
          </div>
        </div>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        {t("title")}
        <input
          type="text"
          required
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        {t("description")}
        <textarea
          required
          maxLength={2000}
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="rpl-textarea"
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("relatedMatch")} {t("optional")}
          <select
            value={relatedMatchId}
            onChange={(e) => setRelatedMatchId(e.target.value)}
            className={inputClass}
          >
            <option value="">{t("none")}</option>
            {matches.map((m) => (
              <option key={m.id} value={m.id}>
                {m.teamA?.name ?? "—"} vs {m.teamB?.name ?? "—"} ·{" "}
                {formatDate(m.date, lang)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("relatedTeam")} {t("optional")}
          <select
            value={relatedTeamId}
            onChange={(e) => setRelatedTeamId(e.target.value)}
            className={inputClass}
          >
            <option value="">{t("none")}</option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t("relatedPlayer")} {t("optional")}
          <select
            value={relatedPlayerId}
            onChange={(e) => setRelatedPlayerId(e.target.value)}
            className={inputClass}
          >
            <option value="">{t("none")}</option>
            {players.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name ?? p.id}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button
        type="submit"
        disabled={mutation.isPending}
        className="rpl-btn rpl-btn-primary"
      >
        <RplIcon name="save" size={18} />
        {initial ? t("save") : t("submitReport")}
      </button>
    </form>
  );
}

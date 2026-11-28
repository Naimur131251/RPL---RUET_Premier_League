"use client";

import { useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  listReports,
  setReportStatus,
  type Report,
  type ReportStatus,
} from "@/lib/report-api";
import { EmptyState } from "@/components/public/EmptyState";
import { statusLabel } from "@/components/public/public-utils";
import { useLanguage } from "@/components/language/LanguageProvider";
import { PageTitle, QueryState, errorMessage } from "../shared";
import { FeedbackBanner, inputClass, type Feedback } from "./dialogs";
import {
  REPORT_PRIORITIES,
  REPORT_TYPES,
  ReportCard,
  priorityLabel,
  reportTypeLabel,
} from "../report-ui";

/**
 * Admin Reports & Moderation queue (Phase 10) — replaces the Phase 8
 * placeholder. Admins see EVERY report (GET /reports is role-scoped
 * on the server), filter by status tab / type / priority / search,
 * and act through PATCH /reports/:id/status with an optional admin
 * note the submitter can read. The report content itself is never
 * editable here — it belongs to the submitter.
 */

const TABS: { key: ReportStatus | ""; labelKey: "all" | null; status?: ReportStatus }[] = [
  { key: "pending", labelKey: null, status: "pending" },
  { key: "in_review", labelKey: null, status: "in_review" },
  { key: "resolved", labelKey: null, status: "resolved" },
  { key: "dismissed", labelKey: null, status: "dismissed" },
  { key: "", labelKey: "all" },
];

const PAGE_SIZE = 20;

export default function AdminModerationClient() {
  const { t } = useLanguage();
  const [tab, setTab] = useState<ReportStatus | "">("pending");
  const [typeFilter, setTypeFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const resetPage = () => setPage(1);

  const { data, isPending, error } = useQuery({
    queryKey: ["reports", "admin", { tab, typeFilter, priorityFilter, search, page }],
    queryFn: () =>
      listReports({
        status: tab || undefined,
        type: typeFilter || undefined,
        priority: priorityFilter || undefined,
        q: search || undefined,
        page,
        limit: PAGE_SIZE,
      }),
  });
  const reports = data?.reports ?? [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <>
      <PageTitle>{t("reportsModeration")}</PageTitle>
      <div className="mt-4">
        <FeedbackBanner feedback={feedback} />
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="tablist">
        {TABS.map((item) => (
          <button
            key={item.key || "all"}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            onClick={() => {
              setTab(item.key);
              resetPage();
            }}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
              tab === item.key
                ? "bg-gold-400 text-navy-950"
                : "border border-border bg-card hover:border-gold-400"
            }`}
          >
            {item.status ? statusLabel(t, item.status) : t("all")}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="flex min-w-52 flex-1 flex-col gap-1 text-sm font-medium">
          {t("search")}
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              resetPage();
            }}
            placeholder={t("searchReports")}
            className={inputClass}
          />
        </label>
        <label className="flex min-w-44 flex-col gap-1 text-sm font-medium">
          {t("reportType")}
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              resetPage();
            }}
            className={inputClass}
          >
            <option value="">{t("all")}</option>
            {REPORT_TYPES.map((rt) => (
              <option key={rt} value={rt}>
                {reportTypeLabel(t, rt)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-36 flex-col gap-1 text-sm font-medium">
          {t("priority")}
          <select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              resetPage();
            }}
            className={inputClass}
          >
            <option value="">{t("all")}</option>
            {REPORT_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {priorityLabel(t, p)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <QueryState isPending={isPending} error={error}>
        {reports.length ? (
          <div className="mt-6 space-y-3">
            {reports.map((report) => (
              <AdminReportCard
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

      {data && data.total > PAGE_SIZE && (
        <div className="mt-6 flex items-center justify-between text-sm">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-full border border-border px-4 py-2 font-semibold transition hover:border-gold-400 disabled:opacity-50"
          >
            {t("previous")}
          </button>
          <span className="text-muted-foreground">
            {t("page")} {page} / {totalPages} · {t("total")}: {data.total}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-full border border-border px-4 py-2 font-semibold transition hover:border-gold-400 disabled:opacity-50"
          >
            {t("next")}
          </button>
        </div>
      )}
    </>
  );
}

const STATUS_ACTIONS: {
  to: ReportStatus;
  labelKey: "markInReview" | "resolveReport" | "dismissReport" | "reopenReport";
}[] = [
  { to: "in_review", labelKey: "markInReview" },
  { to: "resolved", labelKey: "resolveReport" },
  { to: "dismissed", labelKey: "dismissReport" },
  { to: "pending", labelKey: "reopenReport" },
];

function AdminReportCard({
  report,
  onFeedback,
}: {
  report: Report;
  onFeedback: (fb: Feedback) => void;
}) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [expanded, setExpanded] = useState(false);
  const [acting, setActing] = useState(false);
  const [target, setTarget] = useState<ReportStatus>("in_review");
  const [note, setNote] = useState(report.adminNote ?? "");

  const mutation = useMutation({
    mutationFn: () => setReportStatus(report.id, target, note.trim() || null),
    onSuccess: () => {
      setActing(false);
      queryClient.invalidateQueries({ queryKey: ["reports"] });
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      onFeedback({ kind: "ok", text: t("reportStatusUpdated") });
    },
    onError: (err) => onFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

  const actions = STATUS_ACTIONS.filter((a) => a.to !== report.status);

  return (
    <ReportCard report={report} expanded={expanded}>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="rounded-full border border-border px-4 py-2 text-sm font-semibold transition hover:border-gold-400"
        >
          {t("details")}
        </button>
        <button
          type="button"
          onClick={() => {
            setActing((v) => !v);
            const first = actions[0];
            if (first) setTarget(first.to);
          }}
          className="rounded-full bg-gold-400 px-4 py-2 text-sm font-semibold text-navy-950 transition hover:bg-gold-500"
        >
          {t("setReportStatus")}
        </button>
      </div>

      {acting && (
        <div className="mt-4 space-y-4 border-t border-border pt-4">
          <div className="flex flex-wrap gap-2">
            {actions.map((a) => (
              <button
                key={a.to}
                type="button"
                onClick={() => setTarget(a.to)}
                className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                  target === a.to
                    ? "bg-crimson-600 text-white"
                    : "border border-border hover:border-gold-400"
                }`}
              >
                {t(a.labelKey)}
              </button>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            {t("status")}: {statusLabel(t, report.status)} →{" "}
            {statusLabel(t, target)}
          </p>
          <label className="flex flex-col gap-1 text-sm font-medium">
            {t("adminNote")} {t("optional")}
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              maxLength={2000}
              className={inputClass}
            />
            <span className="text-xs font-normal text-muted-foreground">
              {t("adminNoteHint")}
            </span>
          </label>
          <button
            type="button"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
            className="rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
          >
            {t("setReportStatus")}
          </button>
        </div>
      )}
    </ReportCard>
  );
}

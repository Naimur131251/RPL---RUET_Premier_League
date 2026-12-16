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
import { QueryState, errorMessage } from "../shared";
import { roleLabel } from "@/lib/roles";
import RplIcon from "@/components/icons/RplIcon";
import { OpsHeader, OpsPagination } from "./ops-ui";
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
  const { t, lang } = useLanguage();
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
      <OpsHeader
        icon="flag"
        eyebrow={roleLabel("admin", lang)}
        title={t("reportsModeration")}
      />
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
            className={`rpl-chip ${
              tab === item.key
                ? "border-gold-400 bg-gold-400 font-bold text-navy-950 hover:bg-gold-500"
                : ""
            }`}
          >
            {item.status ? statusLabel(t, item.status) : t("all")}
          </button>
        ))}
      </div>

      <div className="rpl-card mt-4 grid gap-3 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-[1fr_12rem_10rem]">
        <label className="flex flex-col gap-1.5 text-sm font-semibold sm:col-span-2 lg:col-span-1">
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
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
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
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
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
        <OpsPagination
          totalLabel={t("total")}
          pageLabel={t("page")}
          previousLabel={t("previous")}
          nextLabel={t("next")}
          total={data.total}
          page={page}
          totalPages={totalPages}
          onPrevious={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => p + 1)}
        />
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
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="rpl-btn rpl-btn-outline px-4"
        >
          <RplIcon name="eye" size={16} />
          {t("details")}
        </button>
        <button
          type="button"
          onClick={() => {
            setActing((v) => !v);
            const first = actions[0];
            if (first) setTarget(first.to);
          }}
          aria-expanded={acting}
          className="rpl-btn rpl-btn-gold px-4"
        >
          <RplIcon name="flag" size={16} />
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
                aria-pressed={target === a.to}
                className={`rpl-chip ${target === a.to ? "rpl-chip-active" : ""}`}
              >
                {t(a.labelKey)}
              </button>
            ))}
          </div>
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {t("status")}:
            <span className="rpl-badge rpl-badge-muted">
              {statusLabel(t, report.status)}
            </span>
            <RplIcon name="arrowRight" size={16} />
            <span className="rpl-badge rpl-badge-gold">
              {statusLabel(t, target)}
            </span>
          </p>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            {t("adminNote")} {t("optional")}
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              maxLength={2000}
              className="rpl-textarea"
            />
            <span className="rpl-hint font-normal">
              {t("adminNoteHint")}
            </span>
          </label>
          <button
            type="button"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
            className="rpl-btn rpl-btn-primary"
          >
            {t("setReportStatus")}
          </button>
        </div>
      )}
    </ReportCard>
  );
}

"use client";

import type { ReactNode } from "react";
import type { Report, ReportStatus } from "@/lib/report-api";
import { roleLabel, type Role } from "@/lib/roles";
import { formatDate, statusLabel } from "@/components/public/public-utils";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";

/**
 * Shared report presentation (Phase 10), used by the moderator's own
 * reports page and the admin moderation queue: type/priority/status
 * badges and the expandable report body. Actions differ per surface
 * and are passed in as children.
 */

export const REPORT_TYPES = [
  "match_issue",
  "player_misconduct",
  "team_issue",
  "result_dispute",
  "technical",
  "other",
] as const;

export const REPORT_PRIORITIES = ["low", "medium", "high"] as const;

export const REPORT_STATUSES: ReportStatus[] = [
  "pending",
  "in_review",
  "resolved",
  "dismissed",
];

export function reportTypeLabel(
  t: (key: MessageKey) => string,
  type: string | null | undefined
): string {
  if (!type) return "—";
  const key = `type_${type}` as MessageKey;
  const label = t(key);
  return label === key ? type : label;
}

export function priorityLabel(
  t: (key: MessageKey) => string,
  priority: string | null | undefined
): string {
  if (!priority) return "—";
  const key = `priority_${priority}` as MessageKey;
  const label = t(key);
  return label === key ? priority : label;
}

export function priorityBadgeClass(priority: string | null | undefined): string {
  switch (priority) {
    case "high":
      return "bg-status-red text-white";
    case "medium":
      return "bg-status-amber text-white";
    default:
      return "bg-card-elevated text-foreground";
  }
}

export function PriorityBadge({ priority }: { priority: string | null | undefined }) {
  const { t } = useLanguage();
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${priorityBadgeClass(priority)}`}
    >
      {t("priority")}: {priorityLabel(t, priority)}
    </span>
  );
}

export function ReportStatusBadge({ status }: { status: string | null | undefined }) {
  const { t } = useLanguage();
  const cls =
    status === "resolved"
      ? "bg-status-green text-white"
      : status === "dismissed"
        ? "bg-status-red text-white"
        : status === "in_review"
          ? "bg-navy-900 text-white dark:bg-gold-400 dark:text-navy-950"
          : "bg-status-amber text-white";
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${cls}`}>
      {statusLabel(t, status)}
    </span>
  );
}

export function ReportTypeBadge({ type }: { type: string | null | undefined }) {
  const { t } = useLanguage();
  return (
    <span className="rounded-full bg-crimson-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
      {reportTypeLabel(t, type)}
    </span>
  );
}

/** The full read view of one report (used inside expandable cards). */
export function ReportBody({ report }: { report: Report }) {
  const { t, lang } = useLanguage();
  const related: string[] = [];
  if (report.relatedMatchLabel) {
    related.push(
      `${t("relatedMatch")}: ${report.relatedMatchLabel}${
        report.relatedMatchDate ? ` · ${formatDate(report.relatedMatchDate, lang)}` : ""
      }`
    );
  }
  if (report.relatedTeamName) {
    related.push(`${t("relatedTeam")}: ${report.relatedTeamName}`);
  }
  if (report.relatedPlayerName) {
    related.push(`${t("relatedPlayer")}: ${report.relatedPlayerName}`);
  }
  return (
    <div className="space-y-3">
      <p className="whitespace-pre-line text-sm leading-relaxed">
        {report.description ?? "—"}
      </p>
      {related.length > 0 && (
        <ul className="space-y-1 text-sm text-muted-foreground">
          {related.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">
        {t("submittedBy")}: {report.submittedByName ?? "—"}
        {report.submittedByRole
          ? ` · ${roleLabel(report.submittedByRole as Role, lang)}`
          : ""}{" "}
        · {t("submittedOn")}: {formatDate(report.createdAt, lang)}
        {report.resolvedByName
          ? ` · ${report.resolvedByName} · ${formatDate(report.resolvedAt, lang)}`
          : ""}
      </p>
      {report.adminNote && (
        <div className="rounded-xl bg-card-elevated px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {t("adminNote")}
          </p>
          <p className="mt-1 whitespace-pre-line text-sm">{report.adminNote}</p>
        </div>
      )}
    </div>
  );
}

/** Card shell: badges row + title + optional expanded body + actions. */
export function ReportCard({
  report,
  expanded,
  children,
}: {
  report: Report;
  expanded?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <ReportTypeBadge type={report.type} />
        <PriorityBadge priority={report.priority} />
        <ReportStatusBadge status={report.status} />
      </div>
      <h3 className="mt-2.5 font-bold">{report.title ?? "—"}</h3>
      {expanded && (
        <div className="mt-3 border-t border-border pt-3">
          <ReportBody report={report} />
        </div>
      )}
      {children}
    </div>
  );
}

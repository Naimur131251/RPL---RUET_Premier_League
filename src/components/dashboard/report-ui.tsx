"use client";

import type { ReactNode } from "react";
import type { Report, ReportStatus } from "@/lib/report-api";
import { roleLabel, type Role } from "@/lib/roles";
import { formatDate, statusLabel } from "@/components/public/public-utils";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import RplIcon from "@/components/icons/RplIcon";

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
      return "rpl-badge rpl-badge-crimson";
    case "medium":
      return "rpl-badge rpl-badge-amber";
    default:
      return "rpl-badge rpl-badge-muted";
  }
}

export function PriorityBadge({ priority }: { priority: string | null | undefined }) {
  const { t } = useLanguage();
  return (
    <span className={priorityBadgeClass(priority)}>
      {t("priority")}: {priorityLabel(t, priority)}
    </span>
  );
}

export function ReportStatusBadge({ status }: { status: string | null | undefined }) {
  const { t } = useLanguage();
  const cls =
    status === "resolved"
      ? "rpl-badge rpl-badge-green"
      : status === "dismissed"
        ? "rpl-badge rpl-badge-crimson"
        : status === "in_review"
          ? "rpl-badge rpl-badge-gold"
          : "rpl-badge rpl-badge-amber";
  return <span className={cls}>{statusLabel(t, status)}</span>;
}

export function ReportTypeBadge({ type }: { type: string | null | undefined }) {
  const { t } = useLanguage();
  return (
    <span className="rpl-badge rpl-badge-crimson">
      <RplIcon name="flag" size={14} />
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
          <p className="text-xs font-semibold text-muted-foreground">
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
    <div className="rpl-card rpl-card-pad">
      <div className="flex flex-wrap items-center gap-2">
        <ReportTypeBadge type={report.type} />
        <PriorityBadge priority={report.priority} />
        <ReportStatusBadge status={report.status} />
      </div>
      <h3 className="mt-2.5 text-base font-bold leading-snug">{report.title ?? "—"}</h3>
      {expanded && (
        <div className="mt-3 border-t border-border pt-3">
          <ReportBody report={report} />
        </div>
      )}
      {children}
    </div>
  );
}

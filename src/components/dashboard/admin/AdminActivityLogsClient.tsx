"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { listActivityLogs } from "@/lib/admin-api";
import { EmptyState } from "@/components/public/EmptyState";
import {
  activityActionLabel,
  activityTargetLabel,
  formatDate,
} from "@/components/public/public-utils";
import { roleLabel, type Role } from "@/lib/roles";
import { useLanguage } from "@/components/language/LanguageProvider";
import { QueryState } from "../shared";
import RplIcon from "@/components/icons/RplIcon";
import { OpsHeader, OpsPagination } from "./ops-ui";
import { inputClass } from "./dialogs";

const PAGE_LIMIT = 20;

/**
 * Admin Activity Logs (Phase 8): the audit trail every mutation in
 * the system writes — actor, role, action, target, date — with a
 * free-text search (?q= matches action/targetType), an exact action
 * filter and server pagination. Details are shown exactly as
 * stored; writers never put sensitive data in them.
 */
export default function AdminActivityLogsClient() {
  const { t, lang } = useLanguage();
  const [q, setQ] = useState("");
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);

  const { data, isPending, error } = useQuery({
    queryKey: ["activity-logs", { q, action, page }],
    queryFn: () =>
      listActivityLogs({
        q: q || undefined,
        action: action || undefined,
        page,
        limit: PAGE_LIMIT,
      }),
    staleTime: 0,
  });
  const logs = data?.logs ?? [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  // Pack 18: never show raw IDs. The server resolves actor/target
  // names (Pack 17); a missing name means the user/item was deleted
  // (old demo/test data), so show a readable localized fallback and
  // keep the full ID in the title tooltip.
  const actorText = (log: (typeof logs)[number]) =>
    log.actorName ?? (log.actorId ? t("deletedUser") : "—");

  const targetText = (log: (typeof logs)[number]) =>
    [
      activityTargetLabel(t, log.targetType),
      log.targetName ?? (log.targetId ? t("deletedItem") : null),
    ]
      .filter(Boolean)
      .join(" · ");

  return (
    <>
      <OpsHeader
        icon="history"
        eyebrow={roleLabel("admin", lang)}
        title={t("activityLogs")}
      />

      <div className="rpl-card mt-5 grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
        <div className="relative">
          <span
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          >
            <RplIcon name="search" size={18} />
          </span>
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder={t("search")}
            aria-label={t("search")}
            className={`${inputClass} pl-11`}
          />
        </div>
        <div className="relative">
          <span
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          >
            <RplIcon name="clipboard" size={18} />
          </span>
          <input
            type="text"
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(1);
            }}
            placeholder={t("searchAction")}
            aria-label={t("searchAction")}
            className={`${inputClass} pl-11`}
          />
        </div>
      </div>

      <QueryState isPending={isPending} error={error}>
        {logs.length ? (
          <>
            <div className="rpl-table-wrap mt-5 hidden md:block">
              <table className="rpl-table">
                <thead>
                  <tr>
                    <th>{t("actor")}</th>
                    <th>{t("role")}</th>
                    <th>{t("action")}</th>
                    <th>{t("target")}</th>
                    <th>{t("date")}</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id ?? `${log.action}-${log.createdAt}`}>
                      <td
                        className="font-medium text-foreground"
                        title={log.actorId ?? undefined}
                      >
                        {actorText(log)}
                      </td>
                      <td>
                        {log.actorRole ? (
                          <span className="rpl-badge rpl-badge-muted">
                            {roleLabel(log.actorRole as Role, lang)}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="font-semibold">
                        {activityActionLabel(t, log.action)}
                      </td>
                      <td
                        className="text-muted-foreground"
                        title={log.targetId ?? undefined}
                      >
                        {targetText(log)}
                      </td>
                      <td className="whitespace-nowrap tabular-nums text-muted-foreground">
                        {formatDate(log.createdAt, lang)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-5 space-y-3 md:hidden">
              {logs.map((log) => (
                <article
                  key={log.id ?? `${log.action}-${log.createdAt}`}
                  className="rpl-card flex items-start gap-3 p-4"
                >
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted text-crimson-600 dark:text-gold-400"
                    aria-hidden
                  >
                    <RplIcon name="history" size={16} />
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold leading-tight">
                      {activityActionLabel(t, log.action)}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {actorText(log)}
                      {log.actorRole ? " · " : ""}
                      {log.actorRole
                        ? roleLabel(log.actorRole as Role, lang)
                        : ""}{" "}
                      · {targetText(log)} ·{" "}
                      <span className="tabular-nums">
                        {formatDate(log.createdAt, lang)}
                      </span>
                    </p>
                  </div>
                </article>
              ))}
            </div>

            <OpsPagination
              totalLabel={t("total")}
              pageLabel={t("page")}
              previousLabel={t("previous")}
              nextLabel={t("next")}
              total={data?.total ?? 0}
              page={data?.page ?? 1}
              totalPages={totalPages}
              onPrevious={() => setPage((p) => Math.max(1, p - 1))}
              onNext={() => setPage((p) => p + 1)}
            />
          </>
        ) : (
          <div className="mt-5">
            <EmptyState message={t("noLogs")} />
          </div>
        )}
      </QueryState>
    </>
  );
}

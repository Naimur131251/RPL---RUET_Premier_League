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
import { PageTitle, QueryState } from "../shared";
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
  });
  const logs = data?.logs ?? [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  const targetText = (log: (typeof logs)[number]) =>
    [
      activityTargetLabel(t, log.targetType),
      log.targetId ? String(log.targetId).slice(0, 8) : null,
    ]
      .filter(Boolean)
      .join(" · ");

  return (
    <>
      <PageTitle>{t("activityLogs")}</PageTitle>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder={t("search")}
          aria-label={t("search")}
          className={inputClass}
        />
        <input
          type="text"
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
          placeholder={t("searchAction")}
          aria-label={t("searchAction")}
          className={inputClass}
        />
      </div>

      <QueryState isPending={isPending} error={error}>
        {logs.length ? (
          <>
            <div className="mt-5 hidden overflow-x-auto rounded-2xl border border-border md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-navy-950 text-white">
                  <tr>
                    <th className="px-4 py-3 font-semibold">{t("actor")}</th>
                    <th className="px-4 py-3 font-semibold">{t("role")}</th>
                    <th className="px-4 py-3 font-semibold">{t("action")}</th>
                    <th className="px-4 py-3 font-semibold">{t("target")}</th>
                    <th className="px-4 py-3 font-semibold">{t("date")}</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr
                      key={log.id ?? `${log.action}-${log.createdAt}`}
                      className="border-t border-border bg-card"
                    >
                      <td className="px-4 py-3">
                        {log.actorId ? String(log.actorId).slice(0, 8) : "—"}
                      </td>
                      <td className="px-4 py-3">
                        {log.actorRole
                          ? roleLabel(log.actorRole as Role, lang)
                          : "—"}
                      </td>
                      <td className="px-4 py-3 font-medium">{activityActionLabel(t, log.action)}</td>
                      <td className="px-4 py-3">{targetText(log)}</td>
                      <td className="px-4 py-3">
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
                  className="rounded-2xl border border-border bg-card p-4 shadow"
                >
                  <p className="font-semibold">{activityActionLabel(t, log.action)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {log.actorRole
                      ? roleLabel(log.actorRole as Role, lang)
                      : ""}{" "}
                    · {targetText(log)} · {formatDate(log.createdAt, lang)}
                  </p>
                </article>
              ))}
            </div>

            <div className="mt-5 flex items-center justify-between gap-3 text-sm">
              <p className="text-muted-foreground">
                {t("total")}: {data?.total ?? 0} · {t("page")}{" "}
                {data?.page ?? 1} / {totalPages}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-full border border-border px-4 py-2 font-semibold transition hover:border-gold-400 disabled:opacity-50"
                >
                  {t("previous")}
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-full border border-border px-4 py-2 font-semibold transition hover:border-gold-400 disabled:opacity-50"
                >
                  {t("next")}
                </button>
              </div>
            </div>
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

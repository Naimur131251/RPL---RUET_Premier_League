"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  changeUserStatus,
  getAdminSquadRules,
  listAdminUsers,
  updateAdminSquadRules,
  type AdminUser,
  type UserStatus,
} from "@/lib/admin-api";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { formatDate } from "@/components/public/public-utils";
import { roleLabel } from "@/lib/roles";
import { useLanguage } from "@/components/language/LanguageProvider";
import { ConfirmDialog, PageTitle, QueryState, errorMessage } from "../shared";
import {
  ChangeRoleDialog,
  FeedbackBanner,
  RoleBadges,
  TeamAssignDialog,
  inputClass,
  type Feedback,
} from "./dialogs";

const PAGE_LIMIT = 20;

type StatusAction = { user: AdminUser; status: UserStatus; message: string };

/**
 * Admin Player Management (Phase 8): every user in one server-
 * paginated list — search (name/email), role and status filters,
 * and the row actions View / Change Role / Team / Block / Suspend /
 * Activate. This is the ONLY screen whose data includes phone
 * numbers (the admin users endpoint); the number itself is shown on
 * the details page, here the list keeps to identity + roles + team.
 */
export default function AdminPlayersClient() {
  const { t, lang } = useLanguage();
  const queryClient = useQueryClient();
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [roleUser, setRoleUser] = useState<AdminUser | null>(null);
  const [teamUser, setTeamUser] = useState<AdminUser | null>(null);
  const [statusAction, setStatusAction] = useState<StatusAction | null>(null);

  const { data, isPending, error } = useQuery({
    queryKey: ["admin-users", { q, role, status, page }],
    queryFn: () =>
      listAdminUsers({
        q: q || undefined,
        role: role || undefined,
        status: status || undefined,
        page,
        limit: PAGE_LIMIT,
      }),
  });
  const users = data?.users ?? [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  const statusMutation = useMutation({
    mutationFn: (action: StatusAction) =>
      changeUserStatus(action.user.id, action.status),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("statusUpdated") });
      setStatusAction(null);
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (err) => {
      setFeedback({ kind: "error", text: errorMessage(t, err) });
      setStatusAction(null);
    },
  });

  const askStatus = (user: AdminUser, next: UserStatus) => {
    setFeedback(null);
    setStatusAction({
      user,
      status: next,
      message:
        next === "blocked"
          ? t("blockConfirm")
          : next === "suspended"
            ? t("suspendConfirm")
            : `${t("activate")}: ${user.name ?? ""}?`,
    });
  };

  const actionButtons = (user: AdminUser) => (
    <div className="flex flex-wrap gap-1.5">
      <Link
        href={`/admin/players/${user.id}`}
        className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold transition hover:border-gold-400"
      >
        {t("view")}
      </Link>
      <button
        type="button"
        onClick={() => setRoleUser(user)}
        className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold transition hover:border-gold-400"
      >
        {t("changeRole")}
      </button>
      <button
        type="button"
        onClick={() => setTeamUser(user)}
        className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold transition hover:border-gold-400"
      >
        {t("team")}
      </button>
      {user.status === "active" ? (
        <>
          <button
            type="button"
            onClick={() => askStatus(user, "blocked")}
            className="rounded-full border border-status-red/50 px-3 py-1.5 text-xs font-semibold text-status-red transition hover:bg-status-red hover:text-white"
          >
            {t("block")}
          </button>
          <button
            type="button"
            onClick={() => askStatus(user, "suspended")}
            className="rounded-full border border-status-amber/60 px-3 py-1.5 text-xs font-semibold text-status-amber transition hover:bg-status-amber hover:text-white"
          >
            {t("suspend")}
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => askStatus(user, "active")}
          className="rounded-full border border-status-green/50 px-3 py-1.5 text-xs font-semibold text-status-green transition hover:bg-status-green hover:text-white"
        >
          {t("activate")}
        </button>
      )}
    </div>
  );

  return (
    <>
      <PageTitle>{t("playerManagement")}</PageTitle>

      <SquadRulesCard />

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          placeholder={t("searchPlayers")}
          aria-label={t("search")}
          className={inputClass}
        />
        <select
          value={role}
          onChange={(e) => {
            setRole(e.target.value);
            setPage(1);
          }}
          aria-label={t("role")}
          className={inputClass}
        >
          <option value="">{t("allRoles")}</option>
          <option value="player">{roleLabel("player", lang)}</option>
          <option value="captain">{roleLabel("captain", lang)}</option>
          <option value="moderator">{roleLabel("moderator", lang)}</option>
          <option value="admin">{roleLabel("admin", lang)}</option>
        </select>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          aria-label={t("status")}
          className={inputClass}
        >
          <option value="">{t("allStatuses")}</option>
          <option value="active">{t("status_active")}</option>
          <option value="blocked">{t("status_blocked")}</option>
          <option value="suspended">{t("status_suspended")}</option>
        </select>
      </div>

      <div className="mt-4">
        <FeedbackBanner feedback={feedback} />
      </div>

      <QueryState isPending={isPending} error={error}>
        {users.length ? (
          <>
            {/* Desktop table */}
            <div className="mt-5 hidden overflow-x-auto rounded-2xl border border-border md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-navy-950 text-white">
                  <tr>
                    <th className="px-4 py-3 font-semibold">{t("name")}</th>
                    <th className="px-4 py-3 font-semibold">{t("roles")}</th>
                    <th className="px-4 py-3 font-semibold">{t("category")}</th>
                    <th className="px-4 py-3 font-semibold">{t("status")}</th>
                    <th className="px-4 py-3 font-semibold">{t("team")}</th>
                    <th className="px-4 py-3 font-semibold">
                      {t("joinedDate")}
                    </th>
                    <th className="px-4 py-3 font-semibold">{t("actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr
                      key={user.id}
                      className="border-t border-border bg-card"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {user.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={user.image}
                              alt={user.name ?? ""}
                              className="h-9 w-9 rounded-full object-cover"
                            />
                          ) : (
                            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-gold-400">
                              {(user.name ?? "?").slice(0, 2).toUpperCase()}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-semibold">
                              {user.name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {user.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <RoleBadges roles={user.roles} />
                      </td>
                      <td className="px-4 py-3">
                        {user.category ? (
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-gold-400 text-xs font-black text-navy-950">
                            {user.category}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={user.status} />
                      </td>
                      <td className="px-4 py-3">{user.teamName ?? "—"}</td>
                      <td className="px-4 py-3">
                        {formatDate(user.createdAt, lang)}
                      </td>
                      <td className="px-4 py-3">{actionButtons(user)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="mt-5 space-y-3 md:hidden">
              {users.map((user) => (
                <article
                  key={user.id}
                  className="rounded-2xl border border-border bg-card p-4 shadow"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold">{user.name}</p>
                      <p className="break-all text-xs text-muted-foreground">
                        {user.email}
                      </p>
                    </div>
                    <StatusBadge status={user.status} />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <RoleBadges roles={user.roles} />
                    {user.category && (
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-gold-400 text-[11px] font-black text-navy-950">
                        {user.category}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {t("team")}: {user.teamName ?? "—"} · {t("joinedDate")}:{" "}
                    {formatDate(user.createdAt, lang)}
                  </p>
                  <div className="mt-3">{actionButtons(user)}</div>
                </article>
              ))}
            </div>

            {/* Pagination */}
            <div className="mt-5 flex items-center justify-between gap-3 text-sm">
              <p className="text-muted-foreground">
                {t("total")}: {data?.total ?? 0} · {t("page")} {data?.page ?? 1}{" "}
                / {totalPages}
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
            <EmptyState message={t("noUsers")} />
          </div>
        )}
      </QueryState>

      {roleUser && (
        <ChangeRoleDialog
          key={roleUser.id}
          user={roleUser}
          onClose={() => setRoleUser(null)}
        />
      )}
      {teamUser && (
        <TeamAssignDialog
          key={teamUser.id}
          user={teamUser}
          onClose={() => setTeamUser(null)}
        />
      )}
      <ConfirmDialog
        open={statusAction !== null}
        message={statusAction?.message ?? ""}
        busy={statusMutation.isPending}
        onCancel={() => setStatusAction(null)}
        onConfirm={() => statusAction && statusMutation.mutate(statusAction)}
      />
    </>
  );
}

/**
 * Category Pick rules (top card): how many players a captain may
 * take from ONE category — a segmented 1 / 2 control backed by
 * GET/PATCH /admin/squad-rules. Takes effect immediately for new
 * squad requests and approvals.
 */
function SquadRulesCard() {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [savedNote, setSavedNote] = useState(false);

  const rulesQuery = useQuery({
    queryKey: ["admin-squad-rules"],
    queryFn: getAdminSquadRules,
  });
  const mutation = useMutation({
    mutationFn: (limit: number) => updateAdminSquadRules(limit),
    onSuccess: () => {
      setSavedNote(true);
      void queryClient.invalidateQueries({ queryKey: ["admin-squad-rules"] });
      void queryClient.invalidateQueries({ queryKey: ["squad-rules"] });
    },
    onError: () => setSavedNote(false),
  });
  const current = rulesQuery.data?.categoryPickLimit ?? 2;

  return (
    <section className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow">
      <div className="min-w-0">
        <h3 className="text-sm font-bold">{t("squadRules")}</h3>
        <p className="text-xs text-muted-foreground">
          {t("categoryPickLimitLabel")}
        </p>
      </div>
      <div className="ml-auto flex items-center gap-2">
        {[1, 2].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={current === n}
            disabled={mutation.isPending || rulesQuery.isPending}
            onClick={() => {
              setSavedNote(false);
              mutation.mutate(n);
            }}
            className={
              current === n
                ? "rounded-full bg-gold-400 px-4 py-2 text-sm font-bold text-navy-950"
                : "rounded-full border border-border px-4 py-2 text-sm font-semibold transition hover:border-gold-400 disabled:opacity-60"
            }
          >
            {n}
          </button>
        ))}
        {savedNote && !mutation.isPending && (
          <span className="text-xs font-semibold text-status-green">
            {t("saved")}
          </span>
        )}
        {mutation.isError && (
          <span className="text-xs font-semibold text-status-red">
            {errorMessage(t, mutation.error)}
          </span>
        )}
      </div>
    </section>
  );
}

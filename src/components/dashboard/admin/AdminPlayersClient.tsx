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
import { ConfirmDialog, QueryState, errorMessage } from "../shared";
import RplIcon from "@/components/icons/RplIcon";
import { OpsHeader, OpsPagination } from "./ops-ui";
import {
  CategoryDialog,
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
  const [categoryUser, setCategoryUser] = useState<AdminUser | null>(null);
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
    staleTime: 0,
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
    if (next !== "active" && user.isFixedAdmin) {
      setFeedback({ kind: "error", text: t("errFixedAdminProtected") });
      return;
    }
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

  /**
   * Gold category badge as a button — tapping it opens the
   * category quick-edit dialog. Players without a category get a
   * dashed "+ Category" chip so it can be set the first time.
   * The button itself is a ≥44px touch target; the visible badge
   * keeps its original size.
   */
  const categoryButton = (user: AdminUser, size: "md" | "sm") =>
    user.category ? (
      <button
        type="button"
        onClick={() => {
          setFeedback(null);
          setCategoryUser(user);
        }}
        aria-label={`${t("changeCategory")}: ${user.name ?? ""} (${user.category})`}
        title={t("changeCategory")}
        className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full transition hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
      >
        <span
          className={`inline-flex items-center justify-center rounded-full bg-gold-400 font-black text-navy-950 ring-2 ring-gold-500/40 ${
            size === "md" ? "h-8 w-8 text-sm" : "h-7 w-7 text-xs"
          }`}
        >
          {user.category}
        </span>
      </button>
    ) : (
      <button
        type="button"
        onClick={() => {
          setFeedback(null);
          setCategoryUser(user);
        }}
        aria-label={`${t("changeCategory")}: ${user.name ?? ""}`}
        title={t("changeCategory")}
        className="inline-flex min-h-11 items-center gap-1 rounded-full border border-dashed border-gold-500/60 px-3 text-xs font-bold text-muted-foreground transition hover:bg-gold-400/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400"
      >
        <span aria-hidden className="text-sm leading-none">+</span>
        {t("category")}
      </button>
    );

  const actionButtons = (user: AdminUser) => (
    <div className="flex flex-wrap gap-2">
      <Link
        href={`/admin/players/${user.id}`}
        className="rpl-btn rpl-btn-outline px-4"
      >
        {t("view")}
      </Link>
      <button
        type="button"
        onClick={() => setRoleUser(user)}
        className="rpl-btn rpl-btn-outline px-4"
      >
        {t("changeRole")}
      </button>
      <button
        type="button"
        onClick={() => setTeamUser(user)}
        className="rpl-btn rpl-btn-outline px-4"
      >
        {t("team")}
      </button>
      {user.status === "active" ? (
        <>
          <button
            type="button"
            onClick={() => askStatus(user, "blocked")}
            className="rpl-btn border border-status-red/50 px-4 text-status-red hover:bg-status-red hover:text-white dark:text-[#fb7185] dark:hover:text-white"
          >
            {t("block")}
          </button>
          <button
            type="button"
            onClick={() => askStatus(user, "suspended")}
            className="rpl-btn border border-status-amber/60 px-4 text-[#b45309] hover:bg-status-amber hover:text-white dark:text-[#fbbf24] dark:hover:text-white"
          >
            {t("suspend")}
          </button>
        </>
      ) : (
        <button
          type="button"
          onClick={() => askStatus(user, "active")}
          className="rpl-btn border border-status-green/50 px-4 text-[#15803d] hover:bg-status-green hover:text-white dark:text-[#4ade80] dark:hover:text-white"
        >
          {t("activate")}
        </button>
      )}
    </div>
  );

  return (
    <>
      <OpsHeader
        icon="users"
        eyebrow={roleLabel("admin", lang)}
        title={t("playerManagement")}
      />

      <SquadRulesCard />

      <div className="rpl-card mt-5 grid gap-3 p-4 sm:grid-cols-3 sm:p-5">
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
            placeholder={t("searchPlayers")}
            aria-label={t("search")}
            className={`${inputClass} pl-11`}
          />
        </div>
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
            <div className="rpl-table-wrap rpl-table-sticky-first mt-5 hidden md:block">
              <table className="rpl-table">
                <thead>
                  <tr>
                    <th>{t("name")}</th>
                    <th>{t("roles")}</th>
                    <th>{t("category")}</th>
                    <th>{t("status")}</th>
                    <th>{t("team")}</th>
                    <th>{t("joinedDate")}</th>
                    <th>{t("actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          {user.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={user.image}
                              alt={user.name ?? ""}
                              className="h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-border"
                            />
                          ) : (
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xs font-bold text-gold-400 ring-1 ring-navy-700">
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
                      <td>
                        <RoleBadges roles={user.roles} />
                      </td>
                      <td>{categoryButton(user, "md")}</td>
                      <td>
                        <StatusBadge status={user.status} />
                      </td>
                      <td>{user.teamName ?? "—"}</td>
                      <td>
                        {formatDate(user.createdAt, lang)}
                      </td>
                      <td>{actionButtons(user)}</td>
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
                  className="rpl-card p-4"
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
                    {categoryButton(user, "sm")}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {t("team")}: {user.teamName ?? "—"} · {t("joinedDate")}:{" "}
                    {formatDate(user.createdAt, lang)}
                  </p>
                  <div className="mt-3">{actionButtons(user)}</div>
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
            <EmptyState message={t("noUsers")} />
          </div>
        )}
      </QueryState>

      {categoryUser && (
        <CategoryDialog
          key={categoryUser.id}
          user={categoryUser}
          onClose={() => setCategoryUser(null)}
          onSaved={() =>
            setFeedback({ kind: "ok", text: t("categorySaved") })
          }
        />
      )}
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
    <section className="rpl-card mt-5 flex flex-wrap items-center gap-3 p-4 sm:p-5">
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-navy-900 text-gold-400 ring-1 ring-navy-700"
        aria-hidden
      >
        <RplIcon name="target" size={20} />
      </span>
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
                ? "rpl-btn rpl-btn-gold min-w-11 px-4"
                : "rpl-btn rpl-btn-outline min-w-11 px-4"
            }
          >
            {n}
          </button>
        ))}
        {savedNote && !mutation.isPending && (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#15803d] dark:text-[#4ade80]">
            <RplIcon name="check" size={16} />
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

"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  changeUserStatus,
  getAdminUser,
  updateAdminUser,
  type UserStatus,
} from "@/lib/admin-api";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { formatDate } from "@/components/public/public-utils";
import { useLanguage } from "@/components/language/LanguageProvider";
import {
  ConfirmDialog,
  PageTitle,
  QueryState,
  Section,
  errorMessage,
} from "../shared";
import {
  ChangeRoleDialog,
  FeedbackBanner,
  RoleBadges,
  TeamAssignDialog,
  inputClass,
  type Feedback,
} from "./dialogs";

/**
 * Admin player details (Phase 8): personal info (including the
 * phone number — admin endpoint only), roles with the Change Role
 * dialog, status actions, the assigned team with assign/switch/
 * remove, a permitted-fields edit form, the current team's approved
 * tournament participation and the user's recent activity.
 */
export default function AdminPlayerDetailsClient({ id }: { id: string }) {
  const { t, lang } = useLanguage();
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [roleOpen, setRoleOpen] = useState(false);
  const [teamOpen, setTeamOpen] = useState(false);
  const [statusAction, setStatusAction] = useState<{
    status: UserStatus;
    message: string;
  } | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [position, setPosition] = useState<string | null>(null);
  const [image, setImage] = useState<string | null>(null);

  const { data, isPending, error } = useQuery({
    queryKey: ["admin-user", id],
    queryFn: () => getAdminUser(id),
  });
  const user = data?.user;

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["admin-user", id] });
    void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
  };

  const statusMutation = useMutation({
    mutationFn: (status: UserStatus) => changeUserStatus(id, status),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("statusUpdated") });
      setStatusAction(null);
      invalidate();
    },
    onError: (err) => {
      setFeedback({ kind: "error", text: errorMessage(t, err) });
      setStatusAction(null);
    },
  });

  const editMutation = useMutation({
    mutationFn: () =>
      updateAdminUser(id, {
        name: (name ?? user?.name ?? "").trim() || undefined,
        position: (position ?? user?.position ?? "").trim(),
        image: (image ?? user?.image ?? "").trim(),
      }),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("userUpdated") });
      invalidate();
    },
    onError: (err) =>
      setFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

  // Category Pick: the letter select saves on change, on its own —
  // it is not part of the profile edit form below.
  const categoryMutation = useMutation({
    mutationFn: (category: string | null) => updateAdminUser(id, { category }),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("categorySaved") });
      invalidate();
    },
    onError: (err) =>
      setFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

  return (
    <>
      <Link
        href="/admin/players"
        className="text-sm font-semibold text-muted-foreground transition hover:text-gold-500"
      >
        ← {t("backToPlayers")}
      </Link>
      <div className="mt-3">
        <PageTitle>{t("playerManagement")}</PageTitle>
      </div>
      <QueryState isPending={isPending} error={error}>
        {user && (
          <>
            <div className="mt-4">
              <FeedbackBanner feedback={feedback} />
            </div>

            {/* Header */}
            <section className="mt-5 rounded-2xl border border-border bg-card p-6 shadow">
              <div className="flex flex-wrap items-center gap-4">
                {user.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.image}
                    alt={user.name ?? ""}
                    className="h-16 w-16 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-16 w-16 items-center justify-center rounded-full bg-navy-900 text-lg font-bold text-gold-400">
                    {(user.name ?? "?").slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-extrabold">{user.name}</h2>
                    <StatusBadge status={user.status} />
                  </div>
                  <div className="mt-1.5">
                    <RoleBadges roles={user.roles} />
                  </div>
                </div>
              </div>
              <dl className="mt-5 grid gap-x-8 gap-y-2.5 text-sm sm:grid-cols-2">
                {[
                  [t("email"), user.email],
                  [t("phone"), user.phoneNumber],
                  [t("position"), user.position],
                  [t("joinedDate"), formatDate(user.createdAt, lang)],
                  [t("currentTeam"), user.teamName ?? t("noTeam")],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between gap-4 border-b border-border pb-2"
                  >
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="break-all font-medium">{value ?? "—"}</dd>
                  </div>
                ))}
              </dl>
            </section>

            {/* Actions */}
            <Section title={t("actions")}>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setRoleOpen(true)}
                  className="rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold transition hover:border-gold-400"
                >
                  {t("changeRole")}
                </button>
                <button
                  type="button"
                  onClick={() => setTeamOpen(true)}
                  className="rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold transition hover:border-gold-400"
                >
                  {t("assignTeam")}
                </button>
                {user.status === "active" ? (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setStatusAction({
                          status: "blocked",
                          message: t("blockConfirm"),
                        })
                      }
                      className="rounded-full border border-status-red/50 bg-card px-4 py-2 text-sm font-semibold text-status-red transition hover:bg-status-red hover:text-white"
                    >
                      {t("block")}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setStatusAction({
                          status: "suspended",
                          message: t("suspendConfirm"),
                        })
                      }
                      className="rounded-full border border-status-amber/60 bg-card px-4 py-2 text-sm font-semibold text-status-amber transition hover:bg-status-amber hover:text-white"
                    >
                      {t("suspend")}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setStatusAction({
                        status: "active",
                        message: `${t("activate")}: ${user.name ?? ""}?`,
                      })
                    }
                    className="rounded-full border border-status-green/50 bg-card px-4 py-2 text-sm font-semibold text-status-green transition hover:bg-status-green hover:text-white"
                  >
                    {t("activate")}
                  </button>
                )}
              </div>
            </Section>

            {/* Edit permitted fields */}
            <Section title={t("editUser")}>
              <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow">
                <label
                  htmlFor="player-category"
                  className="text-sm font-semibold"
                >
                  {t("category")}
                </label>
                <select
                  id="player-category"
                  value={user.category ?? ""}
                  disabled={categoryMutation.isPending}
                  onChange={(e) => {
                    setFeedback(null);
                    categoryMutation.mutate(e.target.value || null);
                  }}
                  className="rounded-xl border border-border bg-card px-3 py-2 text-sm font-semibold outline-none transition focus:border-gold-400 disabled:opacity-60"
                >
                  <option value="">—</option>
                  {["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"].map(
                    (letter) => (
                      <option key={letter} value={letter}>
                        {letter}
                      </option>
                    ),
                  )}
                </select>
              </div>
              <form
                className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow"
                onSubmit={(e) => {
                  e.preventDefault();
                  setFeedback(null);
                  editMutation.mutate();
                }}
              >
                <label className="block">
                  <span className="mb-1.5 block text-sm font-semibold">
                    {t("name")}
                  </span>
                  <input
                    type="text"
                    value={name ?? user.name ?? ""}
                    onChange={(e) => setName(e.target.value)}
                    className={inputClass}
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-semibold">
                    {t("position")}
                  </span>
                  <input
                    type="text"
                    value={position ?? user.position ?? ""}
                    onChange={(e) => setPosition(e.target.value)}
                    className={inputClass}
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-semibold">
                    {t("avatarUrl")}
                  </span>
                  <input
                    type="url"
                    value={image ?? user.image ?? ""}
                    onChange={(e) => setImage(e.target.value)}
                    placeholder="https://…"
                    className={inputClass}
                  />
                </label>
                <button
                  type="submit"
                  disabled={editMutation.isPending}
                  className="rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
                >
                  {t("save")}
                </button>
              </form>
            </Section>

            {/* Tournament participation */}
            <Section title={t("tournamentParticipation")}>
              {data.participation.length ? (
                <div className="space-y-2">
                  {data.participation.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3"
                    >
                      <p className="font-semibold">{p.tournamentName ?? "—"}</p>
                      <span className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">
                          {formatDate(p.submittedAt, lang)}
                        </span>
                        <StatusBadge status={p.status} />
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState message={t("noApplications")} />
              )}
            </Section>

            {/* Recent activity */}
            <Section title={t("recentActivity")}>
              {data.recentActivity.length ? (
                <div className="space-y-2">
                  {data.recentActivity.map((log) => (
                    <div
                      key={log.id ?? `${log.action}-${log.createdAt}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm"
                    >
                      <p>
                        <span className="font-semibold">{log.action}</span>{" "}
                        <span className="text-muted-foreground">
                          · {log.targetType ?? ""}
                        </span>
                      </p>
                      <span className="text-xs text-muted-foreground">
                        {formatDate(log.createdAt, lang)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState message={t("noActivity")} />
              )}
            </Section>

            {roleOpen && (
              <ChangeRoleDialog
                key={user.id}
                user={user}
                onClose={() => setRoleOpen(false)}
              />
            )}
            {teamOpen && (
              <TeamAssignDialog
                key={user.id}
                user={user}
                onClose={() => setTeamOpen(false)}
              />
            )}
            <ConfirmDialog
              open={statusAction !== null}
              message={statusAction?.message ?? ""}
              busy={statusMutation.isPending}
              onCancel={() => setStatusAction(null)}
              onConfirm={() =>
                statusAction && statusMutation.mutate(statusAction.status)
              }
            />
          </>
        )}
      </QueryState>
    </>
  );
}

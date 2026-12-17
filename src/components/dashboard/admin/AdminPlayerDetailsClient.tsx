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
import {
  activityActionLabel,
  activityTargetLabel,
  formatDate,
} from "@/components/public/public-utils";
import { useLanguage } from "@/components/language/LanguageProvider";
import { ConfirmDialog, QueryState, errorMessage } from "../shared";
import { roleLabel } from "@/lib/roles";
import type { PlayStyle } from "@/lib/core-api";
import {
  PlayStyleBadge,
  PlayStyleSelect,
  normalizePlayStyle,
} from "@/components/team/PlayerCard";
import RplIcon from "@/components/icons/RplIcon";
import { OpsHeader, OpsSection } from "./ops-ui";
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
  // Pack 19: play style select saves on change, like category.
  const playStyleMutation = useMutation({
    mutationFn: (playStyle: PlayStyle | null) =>
      updateAdminUser(id, { playStyle }),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("playStyleSaved") });
      invalidate();
    },
    onError: (err) =>
      setFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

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
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted-foreground transition hover:text-crimson-600 dark:hover:text-gold-400"
      >
        <span className="rotate-180" aria-hidden>
          <RplIcon name="arrowRight" size={16} />
        </span>
        {t("backToPlayers")}
      </Link>
      <div className="mt-2">
        <OpsHeader
          icon="user"
          eyebrow={roleLabel("admin", lang)}
          title={t("playerManagement")}
        />
      </div>
      <QueryState isPending={isPending} error={error}>
        {user && (
          <>
            <div className="mt-4">
              <FeedbackBanner feedback={feedback} />
            </div>

            {/* Header */}
            <section className="rpl-card rpl-card-pad relative mt-5 overflow-hidden">
              <div
                className="rpl-accent-rule absolute inset-x-0 top-0"
                aria-hidden
              />
              <div className="flex flex-wrap items-center gap-4">
                {user.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.image}
                    alt={user.name ?? ""}
                    className="h-16 w-16 shrink-0 rounded-full object-cover ring-2 ring-gold-400/60"
                  />
                ) : (
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-navy-900 text-lg font-bold text-gold-400 ring-2 ring-gold-400/60">
                    {(user.name ?? "?").slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-extrabold">{user.name}</h2>
                    <StatusBadge status={user.status} />
                    <PlayStyleBadge value={user.playStyle} />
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
            <OpsSection title={t("actions")} icon="zap">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setRoleOpen(true)}
                  className="rpl-btn rpl-btn-outline px-4"
                >
                  <RplIcon name="shield" size={16} />
                  {t("changeRole")}
                </button>
                <button
                  type="button"
                  onClick={() => setTeamOpen(true)}
                  className="rpl-btn rpl-btn-outline px-4"
                >
                  <RplIcon name="users" size={16} />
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
                      className="rpl-btn border border-status-red/50 px-4 text-status-red hover:bg-status-red hover:text-white dark:text-[#fb7185] dark:hover:text-white"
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
                      className="rpl-btn border border-status-amber/60 px-4 text-[#b45309] hover:bg-status-amber hover:text-white dark:text-[#fbbf24] dark:hover:text-white"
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
                    className="rpl-btn border border-status-green/50 px-4 text-[#15803d] hover:bg-status-green hover:text-white dark:text-[#4ade80] dark:hover:text-white"
                  >
                    {t("activate")}
                  </button>
                )}
              </div>
            </OpsSection>

            {/* Edit permitted fields */}
            <OpsSection title={t("editUser")} icon="pencil">
              <div className="rpl-card mb-4 flex flex-wrap items-center gap-3 p-4 sm:p-5">
                <span
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-full text-base font-black ${
                    user.category
                      ? "bg-gold-400 text-navy-950 ring-2 ring-gold-500/40"
                      : "bg-muted text-muted-foreground"
                  }`}
                  aria-hidden
                >
                  {user.category ?? "—"}
                </span>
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
                  className="rpl-select w-auto min-w-24 font-bold"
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
              <div className="rpl-card mb-4 flex flex-wrap items-center gap-3 p-4 sm:p-5">
                <label
                  htmlFor="player-play-style"
                  className="text-sm font-semibold"
                >
                  {t("playStyle")}
                </label>
                <PlayStyleSelect
                  id="player-play-style"
                  value={normalizePlayStyle(user.playStyle) ?? ""}
                  disabled={playStyleMutation.isPending}
                  onChange={(value) => {
                    setFeedback(null);
                    playStyleMutation.mutate(value === "" ? null : value);
                  }}
                  className="rpl-select w-auto min-w-44 font-bold"
                />
              </div>
              <form
                className="rpl-card rpl-card-pad space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  setFeedback(null);
                  editMutation.mutate();
                }}
              >
                <label className="block">
                  <span className="rpl-label">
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
                  <span className="rpl-label">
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
                  <span className="rpl-label">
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
                  className="rpl-btn rpl-btn-primary"
                >
                  <RplIcon name="save" size={18} />
                  {t("save")}
                </button>
              </form>
            </OpsSection>

            {/* Tournament participation */}
            <OpsSection title={t("tournamentParticipation")} icon="trophy">
              {data.participation.length ? (
                <div className="space-y-2">
                  {data.participation.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 rpl-card px-4 py-3.5"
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
            </OpsSection>

            {/* Recent activity */}
            <OpsSection title={t("recentActivity")} icon="history">
              {data.recentActivity.length ? (
                <div className="space-y-2">
                  {data.recentActivity.map((log) => (
                    <div
                      key={log.id ?? `${log.action}-${log.createdAt}`}
                      className="flex flex-wrap items-center justify-between gap-2 rpl-card px-4 py-3.5 text-sm"
                    >
                      <p className="min-w-0">
                        <span className="font-semibold">
                          {activityActionLabel(t, log.action)}
                        </span>{" "}
                        <span className="text-muted-foreground">
                          · {activityTargetLabel(t, log.targetType)}
                        </span>
                      </p>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {formatDate(log.createdAt, lang)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState message={t("noActivity")} />
              )}
            </OpsSection>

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

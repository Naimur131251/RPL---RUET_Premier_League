"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listTeams } from "@/lib/core-api";
import {
  changeUserRoles,
  setUserTeam,
  updateAdminUser,
  type AdminUser,
  type ExtraRole,
} from "@/lib/admin-api";
import { roleLabel, type Role } from "@/lib/roles";
import { useLanguage } from "@/components/language/LanguageProvider";
import { errorMessage } from "../shared";
import RplIcon from "@/components/icons/RplIcon";
import { OpsModal, OpsModalHead } from "./ops-ui";

/**
 * Shared Admin dialogs (Phase 8), used by the players list and the
 * player details page: Change Role (with the plan's mandatory
 * confirmation step) and Assign / Switch / Remove Team.
 */

export type Feedback = { kind: "ok" | "error"; text: string } | null;

export function FeedbackBanner({ feedback }: { feedback: Feedback }) {
  if (!feedback) return null;
  const ok = feedback.kind === "ok";
  return (
    <p
      className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium ${
        ok
          ? "border-status-green/40 bg-status-green/10 text-[#15803d] dark:text-[#4ade80]"
          : "border-status-red/40 bg-status-red/10 text-status-red dark:text-[#fb7185]"
      }`}
      role="status"
    >
      <span className="mt-0.5 shrink-0" aria-hidden>
        <RplIcon name={ok ? "check" : "alert"} size={16} />
      </span>
      <span className="min-w-0">{feedback.text}</span>
    </p>
  );
}

export function RoleBadges({ roles }: { roles: string[] }) {
  const { lang } = useLanguage();
  return (
    <span className="flex flex-wrap gap-1">
      {roles.map((role) => (
        <span
          key={role}
          className={`rpl-badge ${
            role === "admin"
              ? "rpl-badge-crimson"
              : role === "captain"
                ? "rpl-badge-gold"
                : role === "moderator"
                  ? "border border-navy-700 bg-navy-900 text-white dark:bg-card-elevated dark:text-foreground"
                  : "rpl-badge-muted"
          }`}
        >
          {roleLabel(role as Role, lang)}
        </span>
      ))}
    </span>
  );
}

const EXTRA_ROLES: ExtraRole[] = ["admin", "captain", "moderator"];

const inputClass = "rpl-input";

/**
 * Change Role dialog. Step 1: checkboxes for the three extra roles
 * (Player is shown locked on — the base role never goes away).
 * Step 2 (plan requirement): a confirmation summary of the resulting
 * roles before anything is submitted. Server errors (notably
 * LAST_ADMIN) are mapped to Bangla/English messages.
 *
 * Callers render it only while a user is selected, keyed by the
 * user id, so the form state initializes straight from the props.
 */
export function ChangeRoleDialog({
  user,
  onClose,
}: {
  user: AdminUser;
  onClose: () => void;
}) {
  const { t, lang } = useLanguage();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<ExtraRole[]>(() =>
    EXTRA_ROLES.filter((role) => (user.roles ?? []).includes(role))
  );
  const [step, setStep] = useState<"edit" | "confirm">("edit");
  const [feedback, setFeedback] = useState<Feedback>(null);

  const mutation = useMutation({
    mutationFn: () => changeUserRoles(user.id, selected),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-user"] });
      onClose();
    },
    onError: (err) =>
      setFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

  const toggle = (role: ExtraRole) => {
    // A fixed admin (isFixedAdmin set in MongoDB) can never lose the
    // admin role — warn immediately instead of letting it through.
    if (role === "admin" && user.isFixedAdmin && selected.includes(role)) {
      setFeedback({ kind: "error", text: t("errFixedAdminProtected") });
      return;
    }
    setFeedback(null);
    setSelected((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const finalRoles = ["player", ...EXTRA_ROLES.filter((r) => selected.includes(r))];

  return (
    <OpsModal labelledBy="change-role-title">
      <OpsModalHead
        titleId="change-role-title"
        title={t("changeRole")}
        subtitle={user.name ?? "—"}
        onClose={onClose}
        closeLabel={t("cancel")}
      />

        {step === "edit" ? (
          <div className="mt-4 space-y-2">
            <label className="flex min-h-11 items-center gap-3 rounded-2xl border border-transparent bg-muted px-4 py-3 text-sm">
              <input type="checkbox" checked disabled className="h-5 w-5 shrink-0 accent-crimson-600" />
              <span className="font-semibold">
                {roleLabel("player", lang)}
              </span>
              <span className="text-xs text-muted-foreground">
                {t("roleAlwaysPlayer")}
              </span>
            </label>
            {EXTRA_ROLES.map((role) => (
              <label
                key={role}
                className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-sm transition ${
                  selected.includes(role)
                    ? "border-gold-500/60 bg-gold-400/10 dark:border-gold-400/50"
                    : "border-transparent bg-muted hover:border-border"
                }`}
              >
                <input
                  type="checkbox"
                  checked={selected.includes(role)}
                  onChange={() => toggle(role)}
                  className="h-5 w-5 shrink-0 accent-crimson-600"
                />
                <span className="font-semibold">{roleLabel(role, lang)}</span>
              </label>
            ))}
            <FeedbackBanner feedback={feedback} />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rpl-btn rpl-btn-outline px-4"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={() => setStep("confirm")}
                className="rpl-btn rpl-btn-primary"
              >
                {t("confirmRoleChange")}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <p className="rounded-2xl bg-muted px-4 py-3.5 text-sm leading-relaxed">
              {t("roleChangeSummary")}:{" "}
              <strong>
                {finalRoles
                  .map((role) => roleLabel(role as Role, lang))
                  .join(", ")}
              </strong>
            </p>
            <FeedbackBanner feedback={feedback} />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setStep("edit")}
                disabled={mutation.isPending}
                className="rpl-btn rpl-btn-outline px-4"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={() => mutation.mutate()}
                disabled={mutation.isPending}
                className="rpl-btn rpl-btn-primary"
              >
                {t("confirm")}
              </button>
            </div>
          </div>
        )}
    </OpsModal>
  );
}

/**
 * Assign Team dialog: pick a team (assign or switch — the server
 * closes the old membership on a switch) or remove the user from
 * their current team. Like ChangeRoleDialog, callers render it only
 * while a user is selected, keyed by the user id.
 */
export function TeamAssignDialog({
  user,
  onClose,
}: {
  user: AdminUser;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [teamId, setTeamId] = useState(user.teamId ?? "");
  const [feedback, setFeedback] = useState<Feedback>(null);

  const { data: teamsData } = useQuery({
    queryKey: ["teams", "for-assign"],
    queryFn: () => listTeams({}),
  });
  const teams = teamsData?.teams ?? [];

  const mutation = useMutation({
    mutationFn: (nextTeamId: string | null) => setUserTeam(user.id, nextTeamId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-user"] });
      void queryClient.invalidateQueries({ queryKey: ["teams"] });
      void queryClient.invalidateQueries({ queryKey: ["team-details"] });
      onClose();
    },
    onError: (err) =>
      setFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

  return (
    <OpsModal labelledBy="assign-team-title">
      <OpsModalHead
        titleId="assign-team-title"
        title={t("assignTeam")}
        subtitle={
          <>
            {user.name ?? "—"} · {t("currentTeam")}:{" "}
            {user.teamName ?? t("noTeam")}
          </>
        }
        onClose={onClose}
        closeLabel={t("cancel")}
      />

        <div className="mt-4 space-y-3">
          <label className="block">
            <span className="rpl-label">
              {t("selectTeam")}
            </span>
            <select
              value={teamId}
              onChange={(e) => setTeamId(e.target.value)}
              className={inputClass}
            >
              <option value="">{t("noTeam")}</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          </label>
          <FeedbackBanner feedback={feedback} />
          <div className="flex flex-wrap justify-end gap-2">
            {user.teamId && (
              <button
                type="button"
                onClick={() => mutation.mutate(null)}
                disabled={mutation.isPending}
                className="rpl-btn border border-status-red/50 px-4 text-status-red hover:bg-status-red hover:text-white dark:text-[#fb7185] dark:hover:text-white"
              >
                {t("removeFromTeam")}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rpl-btn rpl-btn-outline px-4"
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              onClick={() => mutation.mutate(teamId || null)}
              disabled={mutation.isPending || teamId === (user.teamId ?? "")}
              className="rpl-btn rpl-btn-primary"
            >
              {t("save")}
            </button>
          </div>
        </div>
    </OpsModal>
  );
}

const CATEGORIES = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];

/**
 * Category quick-edit dialog: opened by tapping the gold category
 * badge in the admin players list. Pick A–J (or None to clear),
 * then Save — reuses the existing admin category PATCH
 * (updateAdminUser). Callers render it only while a user is
 * selected, keyed by the user id.
 */
export function CategoryDialog({
  user,
  onClose,
  onSaved,
}: {
  user: AdminUser;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<string | null>(user.category);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const mutation = useMutation({
    mutationFn: () => updateAdminUser(user.id, { category: selected }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-user"] });
      onSaved?.();
      onClose();
    },
    onError: (err) =>
      setFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

  return (
    <OpsModal labelledBy="change-category-title">
      <OpsModalHead
        titleId="change-category-title"
        title={t("changeCategory")}
        subtitle={
          <>
            {user.name ?? "—"} · {t("category")}: {user.category ?? "—"}
          </>
        }
        onClose={onClose}
        closeLabel={t("cancel")}
      />

      <div className="mt-4 space-y-3">
        <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label={t("category")}>
          {CATEGORIES.map((letter) => {
            const active = selected === letter;
            return (
              <button
                key={letter}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={mutation.isPending}
                onClick={() => {
                  setFeedback(null);
                  setSelected(letter);
                }}
                className={`flex min-h-11 items-center justify-center rounded-2xl border text-base font-black transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 ${
                  active
                    ? "border-gold-500 bg-gold-400 text-navy-950 ring-2 ring-gold-500/40"
                    : "border-transparent bg-muted hover:border-gold-500/50 hover:bg-gold-400/10"
                }`}
              >
                {letter}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          role="radio"
          aria-checked={selected === null}
          disabled={mutation.isPending}
          onClick={() => {
            setFeedback(null);
            setSelected(null);
          }}
          className={`flex min-h-11 w-full items-center justify-center rounded-2xl border px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-400 ${
            selected === null
              ? "border-gold-500 bg-gold-400/15 ring-2 ring-gold-500/40"
              : "border-transparent bg-muted text-muted-foreground hover:border-border"
          }`}
        >
          {t("none")}
        </button>
        <FeedbackBanner feedback={feedback} />
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={mutation.isPending}
            className="rpl-btn rpl-btn-outline px-4"
          >
            {t("cancel")}
          </button>
          <button
            type="button"
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending || selected === user.category}
            className="rpl-btn rpl-btn-primary"
          >
            {t("save")}
          </button>
        </div>
      </div>
    </OpsModal>
  );
}

export { inputClass };

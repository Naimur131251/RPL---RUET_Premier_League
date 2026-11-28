"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { listTeams } from "@/lib/core-api";
import {
  changeUserRoles,
  setUserTeam,
  type AdminUser,
  type ExtraRole,
} from "@/lib/admin-api";
import { roleLabel, type Role } from "@/lib/roles";
import { useLanguage } from "@/components/language/LanguageProvider";
import { errorMessage } from "../shared";

/**
 * Shared Admin dialogs (Phase 8), used by the players list and the
 * player details page: Change Role (with the plan's mandatory
 * confirmation step) and Assign / Switch / Remove Team.
 */

export type Feedback = { kind: "ok" | "error"; text: string } | null;

export function FeedbackBanner({ feedback }: { feedback: Feedback }) {
  if (!feedback) return null;
  return (
    <p
      className={`rounded-xl px-4 py-3 text-sm ${
        feedback.kind === "ok"
          ? "bg-status-green/10 text-status-green"
          : "bg-status-red/10 text-status-red"
      }`}
      role="status"
    >
      {feedback.text}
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
          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
            role === "admin"
              ? "bg-crimson-600 text-white"
              : role === "captain"
                ? "bg-gold-400 text-navy-950"
                : role === "moderator"
                  ? "bg-navy-900 text-white dark:bg-card-elevated dark:text-foreground"
                  : "bg-card-elevated text-foreground"
          }`}
        >
          {roleLabel(role as Role, lang)}
        </span>
      ))}
    </span>
  );
}

const EXTRA_ROLES: ExtraRole[] = ["admin", "captain", "moderator"];

const inputClass =
  "w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold-400";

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

  const toggle = (role: ExtraRole) =>
    setSelected((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );

  const finalRoles = ["player", ...EXTRA_ROLES.filter((r) => selected.includes(r))];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">{t("changeRole")}</h2>
            <p className="text-sm text-muted-foreground">{user.name ?? "—"}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-border p-1.5"
            aria-label={t("cancel")}
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        {step === "edit" ? (
          <div className="mt-4 space-y-2">
            <label className="flex items-center gap-3 rounded-xl bg-card-elevated px-4 py-3 text-sm">
              <input type="checkbox" checked disabled className="h-4 w-4" />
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
                className="flex items-center gap-3 rounded-xl bg-card-elevated px-4 py-3 text-sm"
              >
                <input
                  type="checkbox"
                  checked={selected.includes(role)}
                  onChange={() => toggle(role)}
                  className="h-4 w-4"
                />
                <span className="font-semibold">{roleLabel(role, lang)}</span>
              </label>
            ))}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-border px-4 py-2 text-sm font-semibold transition hover:border-gold-400"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={() => setStep("confirm")}
                className="rounded-full bg-crimson-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-crimson-500"
              >
                {t("confirmRoleChange")}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <p className="text-sm">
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
                className="rounded-full border border-border px-4 py-2 text-sm font-semibold transition hover:border-gold-400 disabled:opacity-60"
              >
                {t("cancel")}
              </button>
              <button
                type="button"
                onClick={() => mutation.mutate()}
                disabled={mutation.isPending}
                className="rounded-full bg-crimson-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
              >
                {t("confirm")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">{t("assignTeam")}</h2>
            <p className="text-sm text-muted-foreground">
              {user.name ?? "—"} · {t("currentTeam")}: {user.teamName ?? t("noTeam")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-border p-1.5"
            aria-label={t("cancel")}
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">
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
                className="rounded-full border border-status-red/50 px-4 py-2 text-sm font-semibold text-status-red transition hover:bg-status-red hover:text-white disabled:opacity-60"
              >
                {t("removeFromTeam")}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-border px-4 py-2 text-sm font-semibold transition hover:border-gold-400"
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              onClick={() => mutation.mutate(teamId || null)}
              disabled={mutation.isPending || teamId === (user.teamId ?? "")}
              className="rounded-full bg-crimson-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
            >
              {t("save")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export { inputClass };

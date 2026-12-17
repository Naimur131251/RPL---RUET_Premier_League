"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getAdminSettings,
  patchAdminSettings,
  syncGoogleSheet,
  type AdminSettings,
} from "@/lib/admin-api";
import SettingsPanel from "@/components/settings/SettingsPanel";
import { useLanguage } from "@/components/language/LanguageProvider";
import { QueryState, errorMessage } from "../shared";
import { roleLabel } from "@/lib/roles";
import RplIcon, { type RplIconName } from "@/components/icons/RplIcon";
import { OpsHeader, OpsSection } from "./ops-ui";
import { FeedbackBanner, inputClass, type Feedback } from "./dialogs";

/**
 * Admin System Settings (Phase 8): the five stored sections of the
 * `settings` document (key "app"), edited through GET/PATCH
 * /admin/settings, plus the admin's personal SettingsPanel (theme +
 * language) below.
 *
 * HONESTY NOTE: these values are stored preferences. Nothing else
 * consumes them yet — the standings points rule, registration
 * defaults and session behaviour keep working exactly as the
 * earlier phases built them, and the footnote under the form says
 * so in the UI. maxDevicesPerUser is displayed read-only: the
 * 1 Windows web + 1 phone limit is enforced by the Phase 3 device
 * flow and cannot be changed here.
 */
export default function AdminSettingsClient() {
  const { t, lang } = useLanguage();

  const { data, isPending, error } = useQuery({
    queryKey: ["admin-settings"],
    queryFn: getAdminSettings,
  });

  return (
    <>
      <OpsHeader
        icon="settings"
        eyebrow={roleLabel("admin", lang)}
        title={t("systemSettings")}
      />
      <QueryState isPending={isPending} error={error}>
        {data && <SettingsForm initial={data.settings} />}
      </QueryState>

      <GoogleSheetSyncSection />

      <OpsSection title={t("personalSettings")} icon="user">
        <SettingsPanel />
      </OpsSection>
    </>
  );
}

/** The sections form, initialized straight from the loaded settings. */
function SettingsForm({ initial }: { initial: AdminSettings }) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<Feedback>(null);

  // Form state (strings for inputs; converted on save).
  const [platformName, setPlatformName] = useState(
    str(initial.general.platformName)
  );
  const [supportEmail, setSupportEmail] = useState(
    str(initial.general.supportEmail)
  );
  const [defaultMaxTeams, setDefaultMaxTeams] = useState(
    str(initial.tournament.defaultMaxTeams)
  );
  const [defaultFormat, setDefaultFormat] = useState(
    str(initial.tournament.defaultFormat)
  );
  const [requireTeamApproval, setRequireTeamApproval] = useState(
    initial.registration.requireTeamApproval === true
  );
  const [emailOnRegistration, setEmailOnRegistration] = useState(
    initial.notification.emailOnRegistration === true
  );
  const [sessionTimeoutHours, setSessionTimeoutHours] = useState(
    str(initial.security.sessionTimeoutHours)
  );

  const mutation = useMutation({
    mutationFn: () => {
      const patch: Partial<AdminSettings> = {
        general: {
          platformName: platformName.trim(),
          supportEmail: supportEmail.trim(),
        },
        tournament: {
          defaultFormat: defaultFormat.trim(),
          ...(defaultMaxTeams.trim()
            ? { defaultMaxTeams: Number(defaultMaxTeams) }
            : {}),
        },
        registration: { requireTeamApproval },
        notification: { emailOnRegistration },
        security: {
          ...(sessionTimeoutHours.trim()
            ? { sessionTimeoutHours: Number(sessionTimeoutHours) }
            : {}),
        },
      };
      return patchAdminSettings(patch);
    },
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("settingsSaved") });
      void queryClient.invalidateQueries({ queryKey: ["admin-settings"] });
    },
    onError: (err) =>
      setFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

  return (
    <form
      className="mt-6 space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        setFeedback(null);
        mutation.mutate();
      }}
    >
          <SettingsSection icon="settings" title={t("generalSettings")}>
            <TextField
              label={t("platformName")}
              value={platformName}
              onChange={setPlatformName}
            />
            <TextField
              label={t("supportEmail")}
              value={supportEmail}
              onChange={setSupportEmail}
              type="email"
            />
          </SettingsSection>

          <SettingsSection icon="trophy" title={t("tournamentSettings")}>
            <TextField
              label={t("defaultMaxTeams")}
              value={defaultMaxTeams}
              onChange={setDefaultMaxTeams}
              type="number"
            />
            <TextField
              label={t("defaultFormat")}
              value={defaultFormat}
              onChange={setDefaultFormat}
            />
          </SettingsSection>

          <SettingsSection icon="clipboard" title={t("registrationSettings")}>
            <CheckField
              label={t("requireTeamApproval")}
              checked={requireTeamApproval}
              onChange={setRequireTeamApproval}
            />
          </SettingsSection>

          <SettingsSection icon="bell" title={t("notificationSettings")}>
            <CheckField
              label={t("emailOnRegistration")}
              checked={emailOnRegistration}
              onChange={setEmailOnRegistration}
            />
          </SettingsSection>

          <SettingsSection icon="lock" title={t("securitySettings")}>
            <TextField
              label={t("sessionTimeoutHours")}
              value={sessionTimeoutHours}
              onChange={setSessionTimeoutHours}
              type="number"
            />
            <div>
              <span className="rpl-label">
                {t("maxDevicesPerUser")}
              </span>
              <p className="rounded-2xl bg-muted px-4 py-3 text-sm">
                <span className="flex items-center gap-2">
                  <RplIcon name="monitor" size={16} />
                  <RplIcon name="smartphone" size={16} />
                  <strong className="tabular-nums">2</strong>
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {t("maxDevicesNote")}
                </span>
              </p>
            </div>
          </SettingsSection>

          <FeedbackBanner feedback={feedback} />
          <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
            <span className="mt-0.5 shrink-0" aria-hidden>
              <RplIcon name="info" size={16} />
            </span>
            {t("settingsStoredNote")}
          </p>
      <button
        type="submit"
        disabled={mutation.isPending}
        className="rpl-btn rpl-btn-primary"
      >
        <RplIcon name="save" size={18} />
        {t("save")}
      </button>
    </form>
  );
}

/** Google Sheet backup mirror: manual full re-sync (backfill / repair). */
function GoogleSheetSyncSection() {
  const { t } = useLanguage();
  const [feedback, setFeedback] = useState<Feedback>(null);
  const mutation = useMutation({
    mutationFn: syncGoogleSheet,
    onSuccess: () =>
      setFeedback({ kind: "ok", text: t("googleSheetSyncDone") }),
    onError: (err) =>
      setFeedback({ kind: "error", text: errorMessage(t, err) }),
  });
  return (
    <section className="rpl-card rpl-card-pad mt-6">
      <h2 className="flex items-center gap-2.5 text-lg font-bold">
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted text-crimson-600 dark:text-gold-400"
          aria-hidden
        >
          <RplIcon name="clipboard" size={18} />
        </span>
        {t("googleSheetSync")}
      </h2>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        {t("googleSheetSyncNote")}
      </p>
      <div className="mt-4">
        <FeedbackBanner feedback={feedback} />
      </div>
      <button
        type="button"
        disabled={mutation.isPending}
        onClick={() => {
          setFeedback(null);
          mutation.mutate();
        }}
        className="rpl-btn rpl-btn-primary mt-2"
      >
        <RplIcon name="save" size={18} />
        {mutation.isPending
          ? t("googleSheetSyncing")
          : t("googleSheetSyncNow")}
      </button>
    </section>
  );
}

function str(value: unknown): string {
  return value == null ? "" : String(value);
}

function SettingsSection({
  icon,
  title,
  children,
}: {
  icon: RplIconName;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rpl-card rpl-card-pad">
      <h2 className="flex items-center gap-2.5 text-lg font-bold">
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted text-crimson-600 dark:text-gold-400"
          aria-hidden
        >
          <RplIcon name={icon} size={18} />
        </span>
        {title}
      </h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function TextField({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="rpl-label">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
      />
    </label>
  );
}

function CheckField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label
      className={`flex min-h-11 cursor-pointer items-center gap-3 self-start rounded-2xl border px-4 py-3 text-sm transition ${
        checked
          ? "border-gold-500/60 bg-gold-400/10 dark:border-gold-400/50"
          : "border-transparent bg-muted hover:border-border"
      }`}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-5 w-5 shrink-0 accent-crimson-600"
      />
      <span className="font-semibold">{label}</span>
    </label>
  );
}

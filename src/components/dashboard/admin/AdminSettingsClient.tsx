"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getAdminSettings,
  patchAdminSettings,
  type AdminSettings,
} from "@/lib/admin-api";
import SettingsPanel from "@/components/settings/SettingsPanel";
import { useLanguage } from "@/components/language/LanguageProvider";
import { PageTitle, QueryState, Section, errorMessage } from "../shared";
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
  const { t } = useLanguage();

  const { data, isPending, error } = useQuery({
    queryKey: ["admin-settings"],
    queryFn: getAdminSettings,
  });

  return (
    <>
      <PageTitle>{t("systemSettings")}</PageTitle>
      <QueryState isPending={isPending} error={error}>
        {data && <SettingsForm initial={data.settings} />}
      </QueryState>

      <Section title={t("personalSettings")}>
        <SettingsPanel />
      </Section>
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
          <SettingsSection title={t("generalSettings")}>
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

          <SettingsSection title={t("tournamentSettings")}>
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

          <SettingsSection title={t("registrationSettings")}>
            <CheckField
              label={t("requireTeamApproval")}
              checked={requireTeamApproval}
              onChange={setRequireTeamApproval}
            />
          </SettingsSection>

          <SettingsSection title={t("notificationSettings")}>
            <CheckField
              label={t("emailOnRegistration")}
              checked={emailOnRegistration}
              onChange={setEmailOnRegistration}
            />
          </SettingsSection>

          <SettingsSection title={t("securitySettings")}>
            <TextField
              label={t("sessionTimeoutHours")}
              value={sessionTimeoutHours}
              onChange={setSessionTimeoutHours}
              type="number"
            />
            <div>
              <span className="mb-1.5 block text-sm font-semibold">
                {t("maxDevicesPerUser")}
              </span>
              <p className="rounded-xl bg-card-elevated px-4 py-2.5 text-sm">
                <strong>2</strong>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {t("maxDevicesNote")}
                </span>
              </p>
            </div>
          </SettingsSection>

          <FeedbackBanner feedback={feedback} />
          <p className="text-xs text-muted-foreground">
            {t("settingsStoredNote")}
          </p>
      <button
        type="submit"
        disabled={mutation.isPending}
        className="rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
      >
        {t("save")}
      </button>
    </form>
  );
}

function str(value: unknown): string {
  return value == null ? "" : String(value);
}

function SettingsSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow">
      <h2 className="text-lg font-bold">{title}</h2>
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
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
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
    <label className="flex items-center gap-3 rounded-xl bg-card-elevated px-4 py-3 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4"
      />
      <span className="font-medium">{label}</span>
    </label>
  );
}

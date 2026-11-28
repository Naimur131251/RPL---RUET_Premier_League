"use client";

import { useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { listRegistrations, type Registration } from "@/lib/core-api";
import {
  decideRegistration,
  type RegistrationDecision,
} from "@/lib/admin-api";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { formatDate } from "@/components/public/public-utils";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import { PageTitle, QueryState, errorMessage } from "../shared";
import { FeedbackBanner, inputClass, type Feedback } from "./dialogs";

const TABS = [
  "all",
  "pending",
  "approved",
  "rejected",
  "correction_requested",
  "cancelled",
] as const;

type TabKey = (typeof TABS)[number];

/**
 * Admin Registrations (Phase 8) — the decision side of Phase 7's
 * submissions. Status tabs + search; each row expands to the
 * submitted info and the decision record. Pending rows get Approve /
 * Reject / Request Correction, each through a dialog with an
 * optional reason and a confirmation; the server re-checks status
 * (409 ALREADY_DECIDED) and tournament capacity on approval
 * (409 TOURNAMENT_FULL), and both surface here in Bangla/English.
 */
export default function AdminRegistrationsClient() {
  const { t } = useLanguage();
  const [tab, setTab] = useState<TabKey>("pending");
  const [search, setSearch] = useState("");

  const { data, isPending, error } = useQuery({
    queryKey: ["registrations", { status: tab }],
    queryFn: () =>
      listRegistrations(tab === "all" ? {} : { status: tab }),
  });
  const needle = search.trim().toLowerCase();
  const registrations = (data?.registrations ?? []).filter(
    (reg) =>
      !needle ||
      String(reg.tournamentName ?? "").toLowerCase().includes(needle) ||
      String(reg.teamName ?? "").toLowerCase().includes(needle)
  );

  const tabLabel = (key: TabKey): string =>
    key === "all" ? t("all") : t(`status_${key}` as MessageKey);

  return (
    <>
      <PageTitle>{t("registrations")}</PageTitle>

      <div className="mt-5 flex flex-wrap gap-2" role="tablist">
        {TABS.map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
              tab === key
                ? "bg-gold-400 text-navy-950"
                : "border border-border bg-card hover:border-gold-400"
            }`}
          >
            {tabLabel(key)}
          </button>
        ))}
      </div>

      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t("search")}
        aria-label={t("search")}
        className={`${inputClass} mt-4 max-w-md`}
      />

      <QueryState isPending={isPending} error={error}>
        {registrations.length ? (
          <div className="mt-5 space-y-3">
            {registrations.map((reg) => (
              <RegistrationRow key={reg.id} registration={reg} />
            ))}
          </div>
        ) : (
          <div className="mt-5">
            <EmptyState message={t("noRegistrations")} />
          </div>
        )}
      </QueryState>
    </>
  );
}

function RegistrationRow({ registration }: { registration: Registration }) {
  const { t, lang } = useLanguage();
  const queryClient = useQueryClient();
  const [expanded, setExpanded] = useState(false);
  const [decision, setDecision] = useState<RegistrationDecision | null>(null);
  const [reason, setReason] = useState("");
  const [feedback, setFeedback] = useState<Feedback>(null);

  const mutation = useMutation({
    mutationFn: () =>
      decideRegistration(
        registration.id,
        decision!,
        reason.trim() || undefined
      ),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("decisionSaved") });
      setDecision(null);
      setReason("");
      void queryClient.invalidateQueries({ queryKey: ["registrations"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
    },
    onError: (err) =>
      setFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

  const showDecision =
    registration.decidedAt !== null || registration.decisionReason !== null;

  const decisionButtons: {
    decision: RegistrationDecision;
    labelKey: MessageKey;
    className: string;
  }[] = [
    {
      decision: "approved",
      labelKey: "approveRegistration",
      className:
        "border-status-green/50 text-status-green hover:bg-status-green hover:text-white",
    },
    {
      decision: "rejected",
      labelKey: "rejectRegistration",
      className:
        "border-status-red/50 text-status-red hover:bg-status-red hover:text-white",
    },
    {
      decision: "correction_requested",
      labelKey: "requestCorrection",
      className:
        "border-status-amber/60 text-status-amber hover:bg-status-amber hover:text-white",
    },
  ];

  return (
    <article className="rounded-2xl border border-border bg-card p-5 shadow">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-bold">{registration.tournamentName ?? "—"}</h2>
          <p className="text-sm text-muted-foreground">
            {t("team")}: {registration.teamName ?? "—"} · {t("captain")}:{" "}
            {registration.captainId ?? "—"} · {t("submittedAt")}:{" "}
            {formatDate(registration.submittedAt, lang)}
          </p>
        </div>
        <StatusBadge status={registration.status} />
      </div>

      <div className="mt-3">
        <FeedbackBanner feedback={feedback} />
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="rounded-full border border-border px-4 py-2 text-xs font-semibold transition hover:border-gold-400"
        >
          {t("viewDetails")}
        </button>
        {registration.status === "pending" &&
          decisionButtons.map((btn) => (
            <button
              key={btn.decision}
              type="button"
              onClick={() => {
                setFeedback(null);
                setDecision(btn.decision);
              }}
              className={`rounded-full border px-4 py-2 text-xs font-semibold transition ${btn.className}`}
            >
              {t(btn.labelKey)}
            </button>
          ))}
      </div>

      {expanded && (
        <div className="mt-4 space-y-2 border-t border-border pt-3 text-sm">
          <p>
            <span className="text-muted-foreground">{t("note")}: </span>
            {registration.submittedInfo?.note || "—"}
          </p>
          {showDecision && (
            <>
              <p className="font-semibold">{t("adminDecision")}</p>
              {registration.decidedBy && (
                <p>
                  <span className="text-muted-foreground">
                    {t("decidedBy")}:{" "}
                  </span>
                  {registration.decidedBy}
                </p>
              )}
              {registration.decidedAt && (
                <p>
                  <span className="text-muted-foreground">
                    {t("decidedAt")}:{" "}
                  </span>
                  {formatDate(registration.decidedAt, lang)}
                </p>
              )}
              {registration.decisionReason && (
                <p>
                  <span className="text-muted-foreground">
                    {t("decisionReason")}:{" "}
                  </span>
                  {registration.decisionReason}
                </p>
              )}
            </>
          )}
        </div>
      )}

      {decision && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-xl">
            <h3 className="text-lg font-bold">
              {decision === "approved"
                ? t("approveConfirm")
                : decision === "rejected"
                  ? t("rejectConfirm")
                  : t("correctionConfirmText")}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {registration.teamName ?? "—"} ·{" "}
              {registration.tournamentName ?? "—"}
            </p>
            <label className="mt-4 block">
              <span className="mb-1.5 block text-sm font-semibold">
                {t("decisionReason")}
              </span>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder={t("reasonOptional")}
                className={inputClass}
              />
            </label>
            <div className="mt-4">
              <FeedbackBanner feedback={feedback} />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDecision(null)}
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
        </div>
      )}
    </article>
  );
}

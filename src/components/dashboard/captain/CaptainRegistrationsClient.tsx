"use client";

import { useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  cancelRegistration,
  correctRegistration,
  listRegistrations,
  type Registration,
} from "@/lib/core-api";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { formatDate } from "@/components/public/public-utils";
import { useLanguage } from "@/components/language/LanguageProvider";
import {
  ConfirmDialog,
  PageTitle,
  QueryState,
  errorMessage,
} from "../shared";

/**
 * Captain "My Registrations" (Phase 7): the team's registrations
 * with status badges, the admin's decision + reason when present,
 * Cancel (pending only, with confirmation) and Correct Submission
 * (correction_requested only). Deciding is the admin's job (Phase 8)
 * — there is deliberately no approve/reject action here.
 */
export default function CaptainRegistrationsClient() {
  const { t } = useLanguage();
  const { data, isPending, error } = useQuery({
    queryKey: ["registrations"],
    queryFn: () => listRegistrations(),
  });
  const registrations = data?.registrations ?? [];

  return (
    <>
      <PageTitle>{t("registrations")}</PageTitle>
      <QueryState isPending={isPending} error={error}>
        {registrations.length ? (
          <div className="mt-6 space-y-3">
            {registrations.map((reg) => (
              <RegistrationCard key={reg.id} registration={reg} />
            ))}
          </div>
        ) : (
          <div className="mt-6">
            <EmptyState message={t("noRegistrations")} />
          </div>
        )}
      </QueryState>
    </>
  );
}

function RegistrationCard({ registration }: { registration: Registration }) {
  const { t, lang } = useLanguage();
  const queryClient = useQueryClient();
  const [expanded, setExpanded] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [note, setNote] = useState(registration.submittedInfo?.note ?? "");
  const [feedback, setFeedback] = useState<
    { kind: "ok" | "error"; text: string } | null
  >(null);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["registrations"] });

  const cancelMutation = useMutation({
    mutationFn: () => cancelRegistration(registration.id),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("registrationCancelled") });
      setConfirmCancel(false);
      void invalidate();
    },
    onError: (err) => {
      setFeedback({ kind: "error", text: errorMessage(t, err) });
      setConfirmCancel(false);
    },
  });

  const correctMutation = useMutation({
    mutationFn: () => correctRegistration(registration.id, note.trim()),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("correctionSubmitted") });
      void invalidate();
    },
    onError: (err) =>
      setFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

  const showDecision =
    registration.decidedAt !== null || registration.decisionReason !== null;

  return (
    <article className="rounded-2xl border border-border bg-card p-5 shadow">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-bold">{registration.tournamentName ?? "—"}</h2>
          <p className="text-sm text-muted-foreground">
            {t("team")}: {registration.teamName ?? "—"} ·{" "}
            {t("submittedAt")}: {formatDate(registration.submittedAt, lang)}
          </p>
        </div>
        <StatusBadge status={registration.status} />
      </div>

      {feedback && (
        <p
          className={`mt-3 rounded-xl px-4 py-3 text-sm ${
            feedback.kind === "ok"
              ? "bg-status-green/10 text-status-green"
              : "bg-status-red/10 text-status-red"
          }`}
          role="status"
        >
          {feedback.text}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="rounded-full border border-border px-4 py-2 text-xs font-semibold transition hover:border-gold-400"
        >
          {t("viewDetails")}
        </button>
        {registration.status === "pending" && (
          <button
            type="button"
            onClick={() => setConfirmCancel(true)}
            className="rounded-full border border-status-red/50 px-4 py-2 text-xs font-semibold text-status-red transition hover:bg-status-red hover:text-white"
          >
            {t("cancelRegistration")}
          </button>
        )}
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

      {registration.status === "correction_requested" && (
        <form
          className="mt-4 space-y-3 rounded-xl bg-card-elevated p-4"
          onSubmit={(e) => {
            e.preventDefault();
            setFeedback(null);
            correctMutation.mutate();
          }}
        >
          <p className="text-sm font-semibold">{t("correctSubmission")}</p>
          {registration.decisionReason && (
            <p className="text-sm text-muted-foreground">
              {t("decisionReason")}: {registration.decisionReason}
            </p>
          )}
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            required
            aria-label={t("note")}
            className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold-400"
          />
          <button
            type="submit"
            disabled={correctMutation.isPending || !note.trim()}
            className="rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
          >
            {t("correctSubmission")}
          </button>
        </form>
      )}

      <ConfirmDialog
        open={confirmCancel}
        message={t("cancelRegistrationConfirm")}
        busy={cancelMutation.isPending}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={() => cancelMutation.mutate()}
      />
    </article>
  );
}

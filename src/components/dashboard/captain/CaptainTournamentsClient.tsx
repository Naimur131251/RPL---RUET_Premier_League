"use client";

import { useState } from "react";
import Link from "next/link";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  listRegistrations,
  listTournaments,
  submitRegistration,
  type Registration,
  type Tournament,
} from "@/lib/core-api";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { formatDate } from "@/components/public/public-utils";
import { useLanguage } from "@/components/language/LanguageProvider";
import { PageTitle, QueryState, errorMessage } from "../shared";

const ACTIVE_STATUSES = ["pending", "approved", "correction_requested"];

/**
 * The team's most relevant registration for a tournament: an active
 * one (pending/approved/correction_requested) wins; otherwise the
 * newest row (rejected/cancelled) is shown for information.
 * listRegistrations returns newest first.
 */
export function registrationForTournament(
  registrations: Registration[],
  tournamentId: string
): Registration | null {
  const mine = registrations.filter((r) => r.tournamentId === tournamentId);
  if (!mine.length) return null;
  return (
    mine.find((r) => ACTIVE_STATUSES.includes(r.status ?? "")) ?? mine[0]
  );
}

/** Small register form (optional note) used by the list + details pages. */
export function RegisterPanel({
  tournamentId,
  onDone,
}: {
  tournamentId: string;
  onDone?: () => void;
}) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState<
    { kind: "ok" | "error"; text: string } | null
  >(null);

  const mutation = useMutation({
    mutationFn: () =>
      submitRegistration({ tournamentId, note: note.trim() || undefined }),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("registrationSubmitted") });
      void queryClient.invalidateQueries({ queryKey: ["registrations"] });
      onDone?.();
    },
    onError: (err) =>
      setFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

  return (
    <form
      className="mt-3 space-y-3 rounded-xl bg-card-elevated p-4"
      onSubmit={(e) => {
        e.preventDefault();
        setFeedback(null);
        mutation.mutate();
      }}
    >
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">
          {t("registrationNote")}
        </span>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold-400"
        />
      </label>
      {feedback && (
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
      )}
      <button
        type="submit"
        disabled={mutation.isPending}
        className="rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
      >
        {t("submitRegistration")}
      </button>
    </form>
  );
}

/**
 * Captain tournament discovery (Phase 7): visible tournaments with
 * the own team's registration status on each card and the register
 * action where the rules allow it (registration_open + no active
 * registration). All rule enforcement is the server's — the button
 * state is only a convenience.
 */
export default function CaptainTournamentsClient() {
  const { t, lang } = useLanguage();
  const [openFormFor, setOpenFormFor] = useState<string | null>(null);

  const tournamentsQuery = useQuery({
    queryKey: ["tournaments", "captain-list"],
    queryFn: () => listTournaments({}),
  });
  const registrationsQuery = useQuery({
    queryKey: ["registrations"],
    queryFn: () => listRegistrations(),
  });

  const tournaments = tournamentsQuery.data?.tournaments ?? [];
  const registrations = registrationsQuery.data?.registrations ?? [];
  const error = tournamentsQuery.error ?? registrationsQuery.error;

  return (
    <>
      <PageTitle>{t("tournaments")}</PageTitle>
      <QueryState
        isPending={tournamentsQuery.isPending || registrationsQuery.isPending}
        error={error}
      >
        {tournaments.length ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {tournaments.map((tournament) => (
              <TournamentRegistrationCard
                key={tournament.id}
                tournament={tournament}
                registration={registrationForTournament(
                  registrations,
                  tournament.id
                )}
                formOpen={openFormFor === tournament.id}
                onToggleForm={() =>
                  setOpenFormFor((cur) =>
                    cur === tournament.id ? null : tournament.id
                  )
                }
                lang={lang}
              />
            ))}
          </div>
        ) : (
          <div className="mt-6">
            <EmptyState message={t("emptyTournaments")} />
          </div>
        )}
      </QueryState>
    </>
  );
}

function TournamentRegistrationCard({
  tournament,
  registration,
  formOpen,
  onToggleForm,
  lang,
}: {
  tournament: Tournament;
  registration: Registration | null;
  formOpen: boolean;
  onToggleForm: () => void;
  lang: string;
}) {
  const { t } = useLanguage();
  const active =
    registration !== null &&
    ACTIVE_STATUSES.includes(registration.status ?? "");
  const canRegister = tournament.status === "registration_open" && !active;

  return (
    <article className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow">
      <div className="flex items-start justify-between gap-2">
        <Link
          href={`/captain/tournaments/${tournament.id}`}
          className="text-lg font-bold leading-snug hover:text-gold-500"
        >
          {tournament.name}
        </Link>
        <StatusBadge status={tournament.status} />
      </div>
      {tournament.category && (
        <p className="mt-0.5 text-sm font-medium text-crimson-500">
          {tournament.category}
        </p>
      )}
      <div className="mt-2 space-y-1 text-sm text-muted-foreground">
        <p>
          {formatDate(tournament.startDate, lang)} —{" "}
          {formatDate(tournament.endDate, lang)}
        </p>
        {tournament.registrationDeadline && (
          <p>
            {t("registrationDeadline")}:{" "}
            {formatDate(tournament.registrationDeadline, lang)}
          </p>
        )}
        {tournament.maxTeams != null && (
          <p>
            {t("maxTeams")}: {tournament.maxTeams}
          </p>
        )}
      </div>

      <div className="mt-4 border-t border-border pt-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {t("yourRegistrationStatus")}
        </p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          {registration ? (
            <>
              <StatusBadge status={registration.status} />
              {registration.status === "correction_requested" && (
                <Link
                  href="/captain/registrations"
                  className="text-xs font-semibold text-crimson-500 hover:underline"
                >
                  {t("correctSubmission")}
                </Link>
              )}
            </>
          ) : (
            <span className="text-sm text-muted-foreground">
              {t("notRegistered")}
            </span>
          )}
        </div>
        {canRegister &&
          (formOpen ? (
            <RegisterPanel
              tournamentId={tournament.id}
              onDone={onToggleForm}
            />
          ) : (
            <button
              type="button"
              onClick={onToggleForm}
              className="mt-3 rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500"
            >
              {t("registerTournament")}
            </button>
          ))}
      </div>
    </article>
  );
}

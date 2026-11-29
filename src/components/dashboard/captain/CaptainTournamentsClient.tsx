"use client";

import { useState } from "react";
import Link from "next/link";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  applyToTournament,
  getCaptainDashboard,
  listTournaments,
  type Application,
  type Tournament,
} from "@/lib/core-api";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { formatDate } from "@/components/public/public-utils";
import { useLanguage } from "@/components/language/LanguageProvider";
import { PageTitle, QueryState, errorMessage } from "../shared";

const ACTIVE_STATUSES = ["pending", "approved"];

/**
 * The team's most relevant application for a tournament: an active
 * one (pending/approved) wins; otherwise the newest row (rejected)
 * is shown so the captain sees the decision. The dashboard returns
 * applications newest first.
 */
export function applicationForTournament(
  applications: Application[],
  tournamentId: string
): Application | null {
  const mine = applications.filter((a) => a.tournamentId === tournamentId);
  if (!mine.length) return null;
  return mine.find((a) => ACTIVE_STATUSES.includes(a.status ?? "")) ?? mine[0];
}

/**
 * Round 3 application panel — shared by the captain tournament list
 * and details pages. Shows the team's application status and, when
 * the admin has opened applications and no active application
 * exists, the one-click Apply button. A rejected application offers
 * a fresh Apply (the server creates a new pending row). All rule
 * enforcement is the server's — the button state is a convenience.
 */
export function ApplicationPanel({
  tournamentId,
  applicationsOpen,
  application,
}: {
  tournamentId: string;
  applicationsOpen: boolean;
  application: Application | null;
}) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<
    { kind: "ok" | "error"; text: string } | null
  >(null);

  const mutation = useMutation({
    mutationFn: () => applyToTournament(tournamentId),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("applicationSubmitted") });
      void queryClient.invalidateQueries({ queryKey: ["captain-dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["my-application"] });
    },
    onError: (err) =>
      setFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

  const active =
    application !== null &&
    ACTIVE_STATUSES.includes(application.status ?? "");
  const canApply = applicationsOpen && !active;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {application ? (
          <StatusBadge status={application.status} />
        ) : (
          <span className="text-sm text-muted-foreground">
            {t("notApplied")}
          </span>
        )}
        {!application && !applicationsOpen && (
          <span className="text-sm text-muted-foreground">
            · {t("applicationsClosed")}
          </span>
        )}
      </div>
      {application?.status === "approved" && (
        <p className="mt-2 text-sm font-medium text-status-green">
          {t("applicationApprovedWait")}
        </p>
      )}
      {application?.status === "rejected" && (
        <p className="mt-2 text-sm text-muted-foreground">
          {t("applicationRejectedNote")}
        </p>
      )}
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
      {canApply && (
        <button
          type="button"
          disabled={mutation.isPending}
          onClick={() => {
            setFeedback(null);
            mutation.mutate();
          }}
          className="mt-3 rounded-full bg-crimson-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
        >
          {t("applyToTournament")}
        </button>
      )}
    </div>
  );
}

/**
 * Captain tournament discovery (Round 3): visible tournaments with
 * the own team's application status on each card and the Apply
 * action where the admin has opened applications.
 */
export default function CaptainTournamentsClient() {
  const { t, lang } = useLanguage();

  const tournamentsQuery = useQuery({
    queryKey: ["tournaments", "captain-list"],
    queryFn: () => listTournaments({}),
  });
  const dashboardQuery = useQuery({
    queryKey: ["captain-dashboard"],
    queryFn: getCaptainDashboard,
  });

  const tournaments = tournamentsQuery.data?.tournaments ?? [];
  const applications = dashboardQuery.data?.applications ?? [];
  const error = tournamentsQuery.error ?? dashboardQuery.error;

  return (
    <>
      <PageTitle>{t("tournaments")}</PageTitle>
      <QueryState
        isPending={tournamentsQuery.isPending || dashboardQuery.isPending}
        error={error}
      >
        {tournaments.length ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {tournaments.map((tournament) => (
              <TournamentApplicationCard
                key={tournament.id}
                tournament={tournament}
                application={applicationForTournament(
                  applications,
                  tournament.id
                )}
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

function TournamentApplicationCard({
  tournament,
  application,
  lang,
}: {
  tournament: Tournament;
  application: Application | null;
  lang: string;
}) {
  const { t } = useLanguage();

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
        {tournament.maxTeams != null && (
          <p>
            {t("maxTeams")}: {tournament.maxTeams}
          </p>
        )}
      </div>

      <div className="mt-4 border-t border-border pt-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {t("applicationStatus")}
        </p>
        <div className="mt-1.5">
          <ApplicationPanel
            tournamentId={tournament.id}
            applicationsOpen={tournament.applicationsOpen}
            application={application}
          />
        </div>
      </div>
    </article>
  );
}

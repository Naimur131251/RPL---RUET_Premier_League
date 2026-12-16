"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import RplIcon from "@/components/icons/RplIcon";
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
        <p className="mt-2 flex items-start gap-2 text-sm font-semibold leading-relaxed text-status-green">
          <span className="mt-0.5 shrink-0">
            <RplIcon name="check" size={16} />
          </span>
          <span className="min-w-0">{t("applicationApprovedWait")}</span>
        </p>
      )}
      {application?.status === "rejected" && (
        <p className="mt-2 flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
          <span className="mt-0.5 shrink-0">
            <RplIcon name="info" size={16} />
          </span>
          <span className="min-w-0">{t("applicationRejectedNote")}</span>
        </p>
      )}
      {feedback && (
        <p
          className={`mt-3 flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium leading-relaxed ${
            feedback.kind === "ok"
              ? "border-status-green/40 bg-status-green/10 text-status-green"
              : "border-status-red/40 bg-status-red/10 text-status-red"
          }`}
          role="status"
        >
          <span className="mt-0.5 shrink-0">
            <RplIcon
              name={feedback.kind === "ok" ? "check" : "alert"}
              size={16}
            />
          </span>
          <span className="min-w-0">{feedback.text}</span>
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
          className="rpl-btn rpl-btn-primary mt-3"
        >
          <RplIcon name="clipboard" size={18} />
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
          <div className="mt-6 grid gap-4 sm:grid-cols-2 sm:gap-5">
            {tournaments.map((tournament, index) => (
              <motion.div
                key={tournament.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.25,
                  delay: Math.min(index, 11) * 0.04,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="min-w-0"
              >
                <TournamentApplicationCard
                  tournament={tournament}
                  application={applicationForTournament(
                    applications,
                    tournament.id
                  )}
                  lang={lang}
                />
              </motion.div>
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
    <article className="rpl-card relative flex h-full flex-col overflow-hidden p-5">
      <span
        aria-hidden
        className="absolute inset-x-0 top-0 h-[3px] bg-linear-to-r from-crimson-600 via-crimson-500 to-gold-400"
      />
      <div className="flex items-start justify-between gap-3">
        <Link
          href={`/captain/tournaments/${tournament.id}`}
          className="flex min-h-11 min-w-0 items-center gap-2.5 text-lg font-extrabold leading-snug transition hover:text-crimson-500 dark:hover:text-gold-400"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-crimson-600/10 text-crimson-500 dark:bg-gold-400/10 dark:text-gold-400">
            <RplIcon name="trophy" size={18} />
          </span>
          <span className="min-w-0">{tournament.name}</span>
        </Link>
        <StatusBadge status={tournament.status} />
      </div>
      {tournament.category && (
        <p className="mt-1">
          <span className="rpl-badge rpl-badge-crimson">
            {tournament.category}
          </span>
        </p>
      )}
      <div className="mt-3 space-y-1.5 text-sm text-muted-foreground">
        <p className="flex items-center gap-2 tabular-nums">
          <span className="shrink-0 text-crimson-500 dark:text-gold-400">
            <RplIcon name="calendar" size={16} />
          </span>
          {formatDate(tournament.startDate, lang)} —{" "}
          {formatDate(tournament.endDate, lang)}
        </p>
        {tournament.maxTeams != null && (
          <p className="flex items-center gap-2 tabular-nums">
            <span className="shrink-0 text-crimson-500 dark:text-gold-400">
              <RplIcon name="users" size={16} />
            </span>
            {t("maxTeams")}: {tournament.maxTeams}
          </p>
        )}
      </div>

      <div className="mt-4 rounded-2xl border border-border bg-muted/40 p-4">
        <p className="text-xs font-bold text-muted-foreground">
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

"use client";

import { useState } from "react";
import Link from "next/link";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { getTournament, updateTournament } from "@/lib/core-api";
import {
  decideApplication,
  listTournamentApplications,
  type AdminApplication,
  type ApplicationDecision,
} from "@/lib/admin-api";
import {
  fetchMatches,
  fetchStandings,
  fetchTournament,
} from "@/lib/public-api";
import MatchCard from "@/components/public/MatchCard";
import StandingsTable from "@/components/public/StandingsTable";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { PublicResultNotice } from "@/components/public/PublicResultNotice";
import { formatDate } from "@/components/public/public-utils";
import { useLanguage } from "@/components/language/LanguageProvider";
import { QueryState, ResultsList, errorMessage } from "../shared";
import { roleLabel } from "@/lib/roles";
import RplIcon, { type RplIconName } from "@/components/icons/RplIcon";
import { Stagger, StaggerItem } from "@/components/motion/Reveal";
import { OpsHeader, OpsModal, OpsStat } from "./ops-ui";
import { FeedbackBanner, type Feedback } from "./dialogs";
import type { DashboardResult } from "@/lib/core-api";

type Tab = "overview" | "applications" | "matches" | "results" | "standings";

const APP_STATUSES = ["pending", "approved", "rejected"] as const;

/**
 * Admin tournament details: tabbed sections — Overview (all fields +
 * application status counts), Applications (Round 3: the
 * applications open/close switch + the approve/reject queue),
 * Matches, Results and Standings (the public reads).
 */
export default function AdminTournamentDetailsClient({ id }: { id: string }) {
  const { t, lang } = useLanguage();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("overview");
  const [switchFeedback, setSwitchFeedback] = useState<Feedback>(null);

  const { data, isPending, error } = useQuery({
    queryKey: ["tournament", id],
    queryFn: () => getTournament(id),
  });
  const tournament = data?.tournament;

  const { data: appsData } = useQuery({
    queryKey: ["tournament-applications", id],
    queryFn: () => listTournamentApplications(id),
  });
  const applications: AdminApplication[] = appsData?.applications ?? [];

  const toggleMutation = useMutation({
    mutationFn: (open: boolean) =>
      updateTournament(id, { applicationsOpen: open }),
    onSuccess: () => {
      setSwitchFeedback({ kind: "ok", text: t("settingsSaved") });
      void queryClient.invalidateQueries({ queryKey: ["tournament", id] });
    },
    onError: (err) =>
      setSwitchFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

  const { data: matchesResult } = useQuery({
    queryKey: ["public", "matches", "tournament", id],
    queryFn: () => fetchMatches({ tournamentId: id }),
  });
  const matches =
    matchesResult?.kind === "ok" ? matchesResult.data.matches : [];

  const { data: publicDetails } = useQuery({
    queryKey: ["public", "tournament", id],
    queryFn: () => fetchTournament(id),
  });
  const results: DashboardResult[] =
    publicDetails?.kind === "ok"
      ? publicDetails.data.results.map((r) => ({
          matchId: r.matchId,
          teamA: r.teamA,
          teamB: r.teamB,
          tournamentName: tournament?.name ?? null,
          date: r.date,
          verifiedResult: {
            score: r.score,
            teamAScore: null,
            teamBScore: null,
            resultSummary: null,
            manOfTheMatch: null,
            isTie: r.winnerTeamId == null,
            winnerTeamId: r.winnerTeamId,
          },
        }))
      : [];

  const { data: standingsResult } = useQuery({
    queryKey: ["public", "standings", id],
    queryFn: () => fetchStandings(id),
  });
  const standings =
    standingsResult?.kind === "ok" ? standingsResult.data.standings : [];

  const tabs: { key: Tab; label: string; icon: RplIconName }[] = [
    { key: "overview", label: t("overview"), icon: "info" },
    { key: "applications", label: t("applications"), icon: "clipboard" },
    { key: "matches", label: t("matches"), icon: "calendar" },
    { key: "results", label: t("results"), icon: "results" },
    { key: "standings", label: t("standings"), icon: "standings" },
  ];

  return (
    <>
      <Link
        href="/admin/tournaments"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted-foreground transition hover:text-crimson-600 dark:hover:text-gold-400"
      >
        <span className="rotate-180" aria-hidden>
          <RplIcon name="arrowRight" size={16} />
        </span>
        {t("backToTournaments")}
      </Link>
      <div className="mt-2">
        <OpsHeader
          icon="trophy"
          eyebrow={roleLabel("admin", lang)}
          title={t("tournamentManagement")}
        />
      </div>
      <QueryState isPending={isPending} error={error}>
        {tournament && (
          <>
            <div className="rpl-hero mt-5 flex flex-wrap items-center gap-3 px-5 py-4 sm:px-6">
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gold-400 text-navy-950"
                aria-hidden
              >
                <RplIcon name="trophy" size={20} />
              </span>
              <h2 className="min-w-0 text-xl font-extrabold leading-tight sm:text-2xl">
                {tournament.name}
              </h2>
              <StatusBadge status={tournament.status} />
            </div>

            <div
              className="mt-5 flex flex-wrap gap-2"
              role="tablist"
              aria-label={tournament.name ?? ""}
            >
              {tabs.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.key}
                  onClick={() => setTab(item.key)}
                  className={`rpl-chip ${
                    tab === item.key
                      ? "border-gold-400 bg-gold-400 font-bold text-navy-950 hover:bg-gold-500"
                      : ""
                  }`}
                >
                  <RplIcon name={item.icon} size={16} />
                  {item.label}
                </button>
              ))}
            </div>

            {tab === "overview" && (
              <div className="mt-6 space-y-6">
                <Stagger className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                  <StaggerItem>
                    <OpsStat icon="shield" label={t("participatingTeams")} value={tournament.approvedTeamsCount} />
                  </StaggerItem>
                  <StaggerItem>
                    <OpsStat icon="calendar" label={t("matchesCount")} value={tournament.matchesCount} />
                  </StaggerItem>
                  <StaggerItem>
                    <OpsStat icon="users" label={t("maxTeams")} value={tournament.maxTeams ?? "—"} />
                  </StaggerItem>
                  <StaggerItem>
                    <OpsStat icon="award" label={t("category")} value={tournament.category ?? "—"} />
                  </StaggerItem>
                </Stagger>
                <section className="rpl-card rpl-card-pad">
                  <dl className="grid gap-x-8 gap-y-2.5 text-sm sm:grid-cols-2">
                    {[
                      [t("startDate"), formatDate(tournament.startDate, lang)],
                      [t("endDate"), formatDate(tournament.endDate, lang)],
                      [
                        t("registrationStart"),
                        formatDate(tournament.registrationStart, lang),
                      ],
                      [
                        t("registrationDeadline"),
                        formatDate(tournament.registrationDeadline, lang),
                      ],
                      [t("format"), tournament.format],
                      [t("description"), tournament.description],
                      [t("entryRequirements"), tournament.entryRequirements],
                      [t("rules"), tournament.rules],
                    ].map(([label, value]) => (
                      <div
                        key={label}
                        className="flex items-start justify-between gap-4 border-b border-border pb-2"
                      >
                        <dt className="shrink-0 text-muted-foreground">
                          {label}
                        </dt>
                        <dd className="whitespace-pre-line text-right font-medium">
                          {value ?? "—"}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
                <section className="rpl-card rpl-card-pad">
                  <h3 className="font-bold">{t("applicationCounts")}</h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {APP_STATUSES.map((s) => (
                      <span
                        key={s}
                        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-muted px-3.5 py-1.5 text-sm"
                      >
                        <StatusBadge status={s} />
                        <strong className="tabular-nums">
                          {applications.filter((a) => a.status === s).length}
                        </strong>
                      </span>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {tab === "applications" && (
              <div className="mt-6 space-y-4">
                <section className="rpl-card rpl-card-pad">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-bold">{t("applications")}</h3>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {tournament.applicationsOpen
                          ? t("applicationsOpen")
                          : t("applicationsClosed")}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={tournament.applicationsOpen}
                      disabled={toggleMutation.isPending}
                      onClick={() => {
                        setSwitchFeedback(null);
                        toggleMutation.mutate(!tournament.applicationsOpen);
                      }}
                      className={`relative h-11 w-[4.5rem] shrink-0 rounded-full border transition disabled:opacity-60 ${
                        tournament.applicationsOpen
                          ? "border-status-green bg-status-green"
                          : "border-border bg-muted"
                      }`}
                    >
                      <span
                        className={`absolute left-1.5 top-1/2 h-8 w-8 -translate-y-1/2 rounded-full bg-white shadow transition-transform duration-200 ${
                          tournament.applicationsOpen ? "translate-x-8" : ""
                        }`}
                      />
                    </button>
                  </div>
                  <div className="mt-3">
                    <FeedbackBanner feedback={switchFeedback} />
                  </div>
                </section>

                {applications.length ? (
                  <div className="space-y-3">
                    {applications.map((app) => (
                      <ApplicationRow
                        key={app.id}
                        application={app}
                        tournamentId={id}
                      />
                    ))}
                  </div>
                ) : (
                  <EmptyState message={t("noApplications")} />
                )}
              </div>
            )}

            {tab === "matches" && (
              <div className="mt-6">
                <PublicResultNotice result={matchesResult} />
                {matches.length ? (
                  <div className="mt-3 grid gap-4 sm:grid-cols-2">
                    {matches.map((m) => (
                      <MatchCard key={m.id} match={m} />
                    ))}
                  </div>
                ) : matchesResult?.kind === "ok" ? (
                  <div className="mt-3">
                    <EmptyState message={t("emptyMatches")} />
                  </div>
                ) : null}
              </div>
            )}

            {tab === "results" && (
              <div className="mt-6">
                <ResultsList results={results} />
              </div>
            )}

            {tab === "standings" && (
              <div className="mt-6">
                <PublicResultNotice result={standingsResult} />
                {standings.length ? (
                  <div className="mt-3">
                    <StandingsTable rows={standings} />
                  </div>
                ) : standingsResult?.kind === "ok" ? (
                  <div className="mt-3">
                    <EmptyState message={t("emptyStandings")} />
                  </div>
                ) : null}
              </div>
            )}
          </>
        )}
      </QueryState>
    </>
  );
}

function ApplicationRow({
  application,
  tournamentId,
}: {
  application: AdminApplication;
  tournamentId: string;
}) {
  const { t, lang } = useLanguage();
  const queryClient = useQueryClient();
  const [decision, setDecision] = useState<ApplicationDecision | null>(null);
  const [reason, setReason] = useState("");
  const [feedback, setFeedback] = useState<Feedback>(null);

  const mutation = useMutation({
    mutationFn: () =>
      decideApplication(application.id, decision!, reason.trim() || undefined),
    onSuccess: () => {
      setFeedback({ kind: "ok", text: t("decisionSaved") });
      setDecision(null);
      setReason("");
      void queryClient.invalidateQueries({
        queryKey: ["tournament-applications", tournamentId],
      });
      void queryClient.invalidateQueries({ queryKey: ["tournament", tournamentId] });
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
    },
    onError: (err) =>
      setFeedback({ kind: "error", text: errorMessage(t, err) }),
  });

  const decisionButtons: {
    decision: ApplicationDecision;
    labelKey: "approveApplication" | "rejectApplication";
    className: string;
  }[] = [
    {
      decision: "approved",
      labelKey: "approveApplication",
      className:
        "border-status-green/50 text-[#15803d] hover:bg-status-green hover:text-white dark:text-[#4ade80] dark:hover:text-white",
    },
    {
      decision: "rejected",
      labelKey: "rejectApplication",
      className:
        "border-status-red/50 text-status-red hover:bg-status-red hover:text-white dark:text-[#fb7185] dark:hover:text-white",
    },
  ];

  return (
    <article className="rpl-card rpl-card-pad">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-bold">{application.teamName ?? "—"}</h3>
          <p className="text-sm text-muted-foreground">
            {t("captain")}: {application.captainName ?? "—"} ·{" "}
            {t("submittedAt")}: {formatDate(application.submittedAt, lang)}
          </p>
          {application.decisionReason && (
            <p className="mt-1 text-sm text-muted-foreground">
              {t("decisionReason")}: {application.decisionReason}
            </p>
          )}
        </div>
        <StatusBadge status={application.status} />
      </div>

      <div className="mt-3">
        <FeedbackBanner feedback={feedback} />
      </div>

      {application.status === "pending" && (
        <div className="mt-3 flex flex-wrap gap-2">
          {decisionButtons.map((btn) => (
            <button
              key={btn.decision}
              type="button"
              onClick={() => {
                setFeedback(null);
                setDecision(btn.decision);
              }}
              className={`rpl-btn border px-4 ${btn.className}`}
            >
              {t(btn.labelKey)}
            </button>
          ))}
        </div>
      )}

      {decision && (
        <OpsModal labelledBy="application-decision-title">
            <h3 id="application-decision-title" className="text-lg font-bold">
              {decision === "approved"
                ? t("approveConfirm")
                : t("rejectConfirm")}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              {application.teamName ?? "—"}
            </p>
            <label className="mt-4 block">
              <span className="rpl-label">
                {t("decisionReason")}
              </span>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                placeholder={t("reasonOptional")}
                className="rpl-textarea"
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
        </OpsModal>
      )}
    </article>
  );
}

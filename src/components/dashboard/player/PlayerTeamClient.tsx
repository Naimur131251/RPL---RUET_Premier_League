"use client";

import { useEffect, useState, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import RplIcon from "@/components/icons/RplIcon";
import { overlayFade, popIn } from "@/components/motion/motion";
import {
  createPaymentRequest,
  getPlayerDashboard,
  getTeam,
  type PlayStyle,
} from "@/lib/core-api";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { useLanguage } from "@/components/language/LanguageProvider";
import { PageTitle, QueryState, errorMessage } from "../shared";
import PlayerCard, {
  PLAY_STYLE_LABEL_KEYS,
  PlayerSortControl,
  normalizePlayStyle,
  sortPlayers,
  type PlayerSort,
} from "@/components/team/PlayerCard";
import { AmountForm } from "@/components/team/PaymentControls";

type SquadMember = {
  id: string;
  name?: string | null;
  image?: string | null;
  position?: string | null;
  nickname?: string | null;
  battingStyle?: string | null;
  bowlingStyle?: string | null;
  jerseyNumber?: number | string | null;
  category?: string | null;
  playStyle?: PlayStyle | null;
  phoneNumber?: string | null;
  /** Present only for admin/captain/the member themself (Pack 19). */
  amountPaid?: number;
  roles: string[];
};

export default function PlayerTeamClient() {
  const { t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState("");
  const [positionFilter, setPositionFilter] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"grid" | "grouped">("grid");
  const [selectedMember, setSelectedMember] = useState<SquadMember | null>(
    null,
  );
  const [rosterSort, setRosterSort] = useState<PlayerSort>("name");
  const [paymentFeedback, setPaymentFeedback] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);
  const queryClient = useQueryClient();

  const dashboard = useQuery({
    queryKey: ["player-dashboard"],
    queryFn: getPlayerDashboard,
  });
  const teamId = dashboard.data?.team?.id ?? null;

  const teamQuery = useQuery({
    queryKey: ["team", teamId],
    queryFn: () => getTeam(teamId as string),
    enabled: teamId !== null,
  });

  const squad = useMemo<SquadMember[]>(
    () => teamQuery.data?.squad ?? [],
    [teamQuery.data?.squad],
  );

  const availablePositions = useMemo(() => {
    const set = new Set<string>();
    squad.forEach((m) => {
      if (m.position && m.position.trim()) {
        set.add(m.position.trim());
      }
    });
    return Array.from(set);
  }, [squad]);

  const filteredSquad = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return squad.filter((member) => {
      if (
        positionFilter !== "all" &&
        (member.position ?? "").toLowerCase() !== positionFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      const nameMatch = (member.name ?? "").toLowerCase().includes(q);
      const posMatch = (member.position ?? "").toLowerCase().includes(q);
      const roleMatch = (member.roles ?? []).some((r) =>
        r.toLowerCase().includes(q),
      );
      return nameMatch || posMatch || roleMatch;
    });
  }, [squad, searchQuery, positionFilter]);

  const isCaptainMember = (m: SquadMember) =>
    (m.roles ?? []).some((r) => r.toLowerCase() === "captain");
  // Captain always first; the amount sort is offered only when the
  // server sent an amount for EVERY member (a normal player only
  // ever receives their own, so it stays hidden for them).
  const canSeeAllAmounts =
    squad.length > 0 &&
    squad.every((m) => typeof m.amountPaid === "number");
  const sortedSquad = useMemo(
    () => sortPlayers(filteredSquad, rosterSort, isCaptainMember),
    [filteredSquad, rosterSort],
  );
  const sortedCaptains = sortedSquad.filter(isCaptainMember);
  const sortedRegular = sortedSquad.filter((m) => !isCaptainMember(m));

  const myPayment = teamQuery.data?.myPayment ?? null;
  const paymentRequestMutation = useMutation({
    mutationFn: (amount: number) =>
      createPaymentRequest(teamId as string, amount),
    onSuccess: () => {
      setPaymentFeedback({ kind: "ok", text: t("paymentRequestSent") });
      void queryClient.invalidateQueries({ queryKey: ["team", teamId] });
    },
    onError: (err) => {
      // A 409 means a request is already pending — refetch so the
      // pending state (and hidden form) shows instead of an error loop.
      setPaymentFeedback({ kind: "error", text: errorMessage(t, err) });
      void queryClient.invalidateQueries({ queryKey: ["team", teamId] });
    },
  });

  // Modal: Escape closes (same handler as overlay/close button).
  useEffect(() => {
    if (!selectedMember) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedMember(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedMember]);

  function renderMemberCard(member: SquadMember) {
    return (
      <PlayerCard
        key={member.id}
        player={member}
        isCaptain={isCaptainMember(member)}
        subtitle={`${member.position ?? "Player"} · ${(member.roles ?? []).join(", ")}`}
        amountPaid={
          typeof member.amountPaid === "number"
            ? member.amountPaid
            : undefined
        }
        onClick={() => setSelectedMember(member)}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageTitle>{t("myTeam")}</PageTitle>

      <QueryState
        isPending={
          dashboard.isPending || (teamId !== null && teamQuery.isPending)
        }
        error={dashboard.error ?? teamQuery.error}
      >
        {teamId === null ? (
          <div className="mt-6">
            <EmptyState message={t("noTeamText")} />
          </div>
        ) : teamQuery.data ? (
          <div className="space-y-6">
            {/* Club Overview Card (Split Layout) */}
            <section className="rpl-hero">
              <div aria-hidden className="rpl-accent-rule absolute inset-x-0 top-0" />
              <div className="relative p-5 sm:p-7">
                <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                  {/* Left: Logo + Club Title + Captain */}
                  <div className="flex items-center gap-4">
                    {teamQuery.data.team.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={teamQuery.data.team.logoUrl}
                        alt={teamQuery.data.team.name ?? ""}
                        className="h-16 w-16 shrink-0 rounded-2xl border-2 border-gold-400/50 bg-navy-900 object-cover sm:h-20 sm:w-20"
                      />
                    ) : (
                      <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-gold-400/40 bg-navy-900 text-xl font-black text-gold-400 sm:h-20 sm:w-20 sm:text-2xl">
                        {(teamQuery.data.team.name ?? "?")
                          .slice(0, 2)
                          .toUpperCase()}
                      </span>
                    )}

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-extrabold leading-snug text-white sm:text-2xl">
                          {teamQuery.data.team.name}
                        </h2>
                        <StatusBadge status={teamQuery.data.team.status} />
                      </div>

                      <p className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-gold-400/30 bg-gold-400/10 px-3 py-1.5 text-xs font-semibold text-gold-400">
                        <span className="inline-flex shrink-0"><RplIcon name="crown" size={14} /></span>
                        <span className="min-w-0">
                          {t("captain")}:{" "}
                          <strong className="font-bold text-white">
                            {teamQuery.data.team.captainName ?? "—"}
                          </strong>
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Right: Squad Summary */}
                  <div className="flex items-center gap-3 self-start rounded-2xl border border-white/15 bg-white/10 px-4 py-3 sm:self-auto">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold-400/15 text-gold-400">
                      <RplIcon name="users" size={20} />
                    </span>
                    <div>
                      <p className="text-xs font-bold text-white/70">
                        {t("roster")}
                      </p>
                      <p className="text-xl font-black tabular-nums text-white">
                        {squad.length}{" "}
                        <span className="text-xs font-medium text-white/70">
                          {t("members")}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                {teamQuery.data.team.description && (
                  <p className="mt-5 rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-sm leading-relaxed text-white/80">
                    {teamQuery.data.team.description}
                  </p>
                )}

                <p className="mt-4 flex items-start gap-2.5 rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-xs leading-relaxed text-white/75">
                  <span className="mt-0.5 shrink-0 text-gold-400">
                    <RplIcon name="info" size={16} />
                  </span>
                  <span className="min-w-0">{t("teamCannotChange")}</span>
                </p>
              </div>
            </section>

            {/* My payment (Pack 19): own amount + request form.
                Rendered only when the server sent myPayment (members). */}
            {myPayment && (
              <section className="rpl-card p-5 sm:p-6">
                <h3 className="flex items-center gap-2 text-base font-extrabold text-foreground">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gold-400/15 text-[#b45309] dark:text-gold-400">
                    <RplIcon name="checkCheck" size={18} />
                  </span>
                  {t("myPaymentTitle")}
                </h3>
                <p className="mt-3 text-lg font-black tabular-nums text-foreground">
                  {t("myPaymentGiven").replace(
                    "{amount}",
                    String(myPayment.amountPaid),
                  )}
                </p>
                {paymentFeedback && (
                  <p
                    className={`mt-3 flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium leading-relaxed ${
                      paymentFeedback.kind === "ok"
                        ? "border-status-green/40 bg-status-green/10 text-status-green"
                        : "border-status-red/40 bg-status-red/10 text-status-red"
                    }`}
                    role="status"
                  >
                    <span className="mt-0.5 shrink-0">
                      <RplIcon
                        name={
                          paymentFeedback.kind === "ok" ? "check" : "alert"
                        }
                        size={16}
                      />
                    </span>
                    <span className="min-w-0">{paymentFeedback.text}</span>
                  </p>
                )}
                {myPayment.pendingRequest ? (
                  <p className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-gold-400/50 bg-gold-400/10 px-4 text-sm font-bold tabular-nums text-[#b45309] dark:text-gold-400">
                    <RplIcon name="timer" size={16} />
                    {t("myPaymentPending").replace(
                      "{amount}",
                      String(myPayment.pendingRequest.amount),
                    )}
                  </p>
                ) : (
                  <div className="mt-4">
                    <p className="mb-3 text-sm leading-relaxed text-muted-foreground">
                      {t("paymentRequestHint")}
                    </p>
                    <AmountForm
                      idPrefix="my-payment"
                      submitLabel={t("paymentRequestButton")}
                      busy={paymentRequestMutation.isPending}
                      onSubmit={(amount) => {
                        setPaymentFeedback(null);
                        paymentRequestMutation.mutate(amount);
                      }}
                    />
                  </div>
                )}
              </section>
            )}

            {/* Squad Controls & List */}
            <section className="space-y-4">
              {/* Top Toolbar: Search + View Mode Toggle */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1">
                  <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted-foreground">
                    <RplIcon name="search" size={18} />
                  </span>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t("searchSquadPlaceholder")}
                    className="rpl-input pr-12 pl-11"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label={t("clearSearch")}
                      className="rpl-icon-btn absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                    >
                      <RplIcon name="close" size={18} />
                    </button>
                  )}
                </div>

                {squad.length > 1 && (
                  <PlayerSortControl
                    id="my-team-sort"
                    value={rosterSort}
                    onChange={setRosterSort}
                    showAmountSort={canSeeAllAmounts}
                  />
                )}

                {/* Grid vs Grouped Toggle */}
                {squad.length > 0 && (
                  <div className="inline-flex self-start rounded-full border border-border bg-muted/60 p-1 text-xs sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setViewMode("grid")}
                      aria-pressed={viewMode === "grid"}
                      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 font-semibold transition ${
                        viewMode === "grid"
                          ? "bg-crimson-600 text-white shadow-(--shadow-card)"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <RplIcon name="dashboard" size={16} />
                      <span>{t("viewEveryone")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode("grouped")}
                      aria-pressed={viewMode === "grouped"}
                      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 font-semibold transition ${
                        viewMode === "grouped"
                          ? "bg-crimson-600 text-white shadow-(--shadow-card)"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <RplIcon name="users" size={16} />
                      <span>{t("viewByRole")}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Position Filter Chips */}
              {availablePositions.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setPositionFilter("all")}
                    aria-pressed={positionFilter === "all"}
                    className={`rpl-chip ${positionFilter === "all" ? "rpl-chip-active" : ""}`}
                  >
                    {t("allPositionsCount").replace(
                      "{count}",
                      String(squad.length),
                    )}
                  </button>
                  {availablePositions.map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() =>
                        setPositionFilter(positionFilter === pos ? "all" : pos)
                      }
                      aria-pressed={
                        positionFilter.toLowerCase() === pos.toLowerCase()
                      }
                      className={`rpl-chip ${
                        positionFilter.toLowerCase() === pos.toLowerCase()
                          ? "rpl-chip-active"
                          : ""
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              )}

              {/* Squad Display */}
              {squad.length === 0 ? (
                <EmptyState message={t("emptyRoster")} />
              ) : filteredSquad.length === 0 ? (
                <div className="rpl-empty">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-crimson-600/10 text-crimson-500 dark:bg-gold-400/10 dark:text-gold-400">
                    <RplIcon name="search" size={22} />
                  </span>
                  <p className="text-sm font-medium">{t("noPlayersFoundText")}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setPositionFilter("all");
                    }}
                    className="rpl-btn rpl-btn-outline mt-2"
                  >
                    {t("resetFilter")}
                  </button>
                </div>
              ) : viewMode === "grid" ? (
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  {sortedSquad.map(renderMemberCard)}
                </div>
              ) : (
                <div className="space-y-6">
                  {sortedCaptains.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="flex items-center gap-2 text-sm font-bold text-navy-950 dark:text-gold-400">
                        <RplIcon name="crown" size={16} />
                        <span>
                          {t("captain")} ({sortedCaptains.length})
                        </span>
                      </h3>
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        {sortedCaptains.map(renderMemberCard)}
                      </div>
                    </div>
                  )}

                  {sortedRegular.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="flex items-center gap-2 text-sm font-bold text-muted-foreground">
                        <span className="text-crimson-500">
                          <RplIcon name="user" size={18} />
                        </span>
                        <span>{t("players")} ({sortedRegular.length})</span>
                      </h3>
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        {sortedRegular.map(renderMemberCard)}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        ) : null}
      </QueryState>

      {/* Interactive Player Quick-View Modal */}
      <AnimatePresence>
      {selectedMember && (
        <motion.div
          variants={overlayFade}
          initial="hidden"
          animate="visible"
          exit="exit"
          className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/75 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur-sm sm:items-center"
          onClick={() => setSelectedMember(null)}
        >
          <motion.div
            variants={popIn}
            initial="hidden"
            animate="visible"
            exit="exit"
            role="dialog"
            aria-modal="true"
            aria-label={selectedMember.name ?? undefined}
            className="rpl-card max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border py-2 pr-2 pl-5">
              <span className="rpl-eyebrow">{t("squadMember")}</span>
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                aria-label={t("close")}
                className="rpl-icon-btn text-muted-foreground transition hover:bg-muted hover:text-foreground"
              >
                <RplIcon name="close" size={18} />
              </button>
            </div>

            <div className="p-6 text-center">
              {selectedMember.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={selectedMember.image}
                  alt={selectedMember.name ?? ""}
                  className="mx-auto h-20 w-20 rounded-2xl border-2 border-gold-400/50 object-cover shadow"
                />
              ) : (
                <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-gold-400/40 bg-navy-900 text-2xl font-black text-gold-400">
                  {(selectedMember.name ?? "?").slice(0, 2).toUpperCase()}
                </span>
              )}

              <h4 className="mt-3 text-xl font-extrabold text-foreground">
                {selectedMember.name}
              </h4>
              {selectedMember.nickname &&
                selectedMember.nickname !== selectedMember.name && (
                  <p className="mt-0.5 text-sm font-semibold text-crimson-500 dark:text-gold-400">
                    {`"${selectedMember.nickname}"`}
                  </p>
                )}
              <p className="mt-0.5 text-sm text-muted-foreground">
                {selectedMember.position ?? "Player"}
              </p>

              <div className="mt-5 grid grid-cols-2 gap-2.5 text-left">
                <div className="rounded-2xl border border-border bg-muted/40 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                    <span className="text-crimson-500"><RplIcon name="shield" size={16} /></span>
                    {t("position")}
                  </p>
                  <p className="mt-1 text-xs font-bold text-foreground">
                    {selectedMember.position ?? "—"}
                  </p>
                </div>
                <div className="rounded-2xl border border-border bg-muted/40 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                    <span className="text-crimson-500 dark:text-gold-400"><RplIcon name="award" size={16} /></span>
                    {t("roles")}
                  </p>
                  <p className="mt-1 text-xs font-bold uppercase text-foreground">
                    {(selectedMember.roles ?? []).join(", ") || "—"}
                  </p>
                </div>
                <div className="rounded-2xl border border-border bg-muted/40 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                    <span className="text-crimson-500 dark:text-gold-400"><RplIcon name="flag" size={16} /></span>
                    {t("category")}
                  </p>
                  <p className="mt-1">
                    <span className="rpl-badge rpl-badge-gold">
                      {selectedMember.category ?? "—"}
                    </span>
                  </p>
                </div>
                <div className="rounded-2xl border border-border bg-muted/40 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                    <span className="text-crimson-500 dark:text-gold-400"><RplIcon name="zap" size={16} /></span>
                    {t("playStyle")}
                  </p>
                  <p className="mt-1 text-xs font-bold text-foreground">
                    {(() => {
                      const style = normalizePlayStyle(
                        selectedMember.playStyle,
                      );
                      return style ? t(PLAY_STYLE_LABEL_KEYS[style]) : "—";
                    })()}
                  </p>
                </div>
                <div className="rounded-2xl border border-border bg-muted/40 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                    <span className="text-crimson-500"><RplIcon name="hash" size={16} /></span>
                    {t("jerseyNumber")}
                  </p>
                  <p className="mt-1 text-xs font-bold text-foreground">
                    {selectedMember.jerseyNumber ?? "—"}
                  </p>
                </div>
                <div className="rounded-2xl border border-border bg-muted/40 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                    <span className="text-crimson-500"><RplIcon name="zap" size={16} /></span>
                    {t("battingStyle")}
                  </p>
                  <p className="mt-1 text-xs font-bold text-foreground">
                    {selectedMember.battingStyle ?? "—"}
                  </p>
                </div>
                <div className="rounded-2xl border border-border bg-muted/40 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                    <span className="text-crimson-500 dark:text-gold-400"><RplIcon name="target" size={16} /></span>
                    {t("bowlingStyle")}
                  </p>
                  <p className="mt-1 text-xs font-bold text-foreground">
                    {selectedMember.bowlingStyle ?? "—"}
                  </p>
                </div>
                {selectedMember.phoneNumber && (
                  <div className="col-span-2 rounded-2xl border border-border bg-muted/40 p-3">
                    <p className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                      <span className="text-crimson-500"><RplIcon name="phone" size={16} /></span>
                      {t("phone")}
                    </p>
                    <a
                      href={`tel:${selectedMember.phoneNumber}`}
                      className="mt-0.5 flex min-h-11 items-center text-sm font-bold tabular-nums text-foreground transition hover:text-crimson-500"
                    >
                      {selectedMember.phoneNumber}
                    </a>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                className="rpl-btn rpl-btn-primary rpl-btn-block mt-5"
              >
                {t("close")}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}

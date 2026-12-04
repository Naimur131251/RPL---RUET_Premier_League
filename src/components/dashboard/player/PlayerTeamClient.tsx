"use client";

import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Users,
  Crown,
  Shield,
  Search,
  X,
  Info,
  LayoutGrid,
  ListFilter,
  UserCheck,
  Award,
  Tag,
  Hash,
  Zap,
  Target,
  Phone,
} from "lucide-react";
import { getPlayerDashboard, getTeam } from "@/lib/core-api";
import { StatusBadge } from "@/components/public/TournamentCard";
import { EmptyState } from "@/components/public/EmptyState";
import { useLanguage } from "@/components/language/LanguageProvider";
import { PageTitle, QueryState } from "../shared";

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
  phoneNumber?: string | null;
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

  const captains = useMemo(
    () =>
      filteredSquad.filter((m) =>
        (m.roles ?? []).some((r) => r.toLowerCase() === "captain"),
      ),
    [filteredSquad],
  );

  const regularPlayers = useMemo(
    () =>
      filteredSquad.filter(
        (m) => !(m.roles ?? []).some((r) => r.toLowerCase() === "captain"),
      ),
    [filteredSquad],
  );

  function renderMemberCard(member: SquadMember) {
    const isCaptain = (member.roles ?? []).some(
      (r) => r.toLowerCase() === "captain",
    );

    return (
      <button
        key={member.id}
        type="button"
        onClick={() => setSelectedMember(member)}
        className={`group relative flex items-center gap-4 overflow-hidden rounded-2xl border p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-md ${
          isCaptain
            ? "border-gold-400/50 bg-linear-to-r from-gold-400/10 via-card to-card"
            : "border-border bg-card hover:border-crimson-500/50"
        }`}
      >
        {/* Left Vertical Accent Strip */}
        <span
          className={`absolute top-0 bottom-0 left-0 w-1 ${
            isCaptain
              ? "bg-gold-400"
              : "bg-crimson-600/70 group-hover:bg-crimson-500"
          }`}
        />

        {/* Avatar */}
        <div className="relative shrink-0 pl-1">
          {member.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={member.image}
              alt={member.name ?? ""}
              className="h-14 w-14 rounded-2xl border border-border object-cover"
            />
          ) : (
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-navy-900 text-base font-extrabold text-gold-400">
              {(member.name ?? "?").slice(0, 2).toUpperCase()}
            </span>
          )}
          {isCaptain && (
            <span
              title={t("captain")}
              className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-gold-400 text-navy-950 shadow"
            >
              <Crown className="h-3 w-3" />
            </span>
          )}
        </div>

        {/* Info */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-base font-bold text-foreground group-hover:text-crimson-500 transition-colors">
              {member.name}
            </p>
          </div>
          <p className="mt-0.5 truncate text-xs font-medium text-muted-foreground">
            {member.position ?? "Player"}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {(member.roles ?? []).map((role) => (
              <span
                key={role}
                className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  role.toLowerCase() === "captain"
                    ? "bg-gold-400 text-navy-950"
                    : "bg-background text-muted-foreground border border-border"
                }`}
              >
                {role}
              </span>
            ))}
          </div>
        </div>
      </button>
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
            <section className="overflow-hidden rounded-3xl border border-border bg-card shadow-lg">
              <div className="p-6 sm:p-7">
                <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                  {/* Left: Logo + Club Title + Captain */}
                  <div className="flex items-center gap-4">
                    {teamQuery.data.team.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={teamQuery.data.team.logoUrl}
                        alt={teamQuery.data.team.name ?? ""}
                        className="h-16 w-16 shrink-0 rounded-2xl border border-border bg-navy-900 object-cover shadow-sm sm:h-20 sm:w-20"
                      />
                    ) : (
                      <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-gold-400/30 bg-navy-900 text-xl font-black text-gold-400 shadow-sm sm:h-20 sm:w-20 sm:text-2xl">
                        {(teamQuery.data.team.name ?? "?")
                          .slice(0, 2)
                          .toUpperCase()}
                      </span>
                    )}

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-xl font-extrabold tracking-tight text-foreground sm:text-2xl">
                          {teamQuery.data.team.name}
                        </h2>
                        <StatusBadge status={teamQuery.data.team.status} />
                      </div>

                      <p className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/25 bg-gold-400/10 px-3 py-1 text-xs font-semibold text-gold-400">
                        <Crown className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {t("captain")}:{" "}
                          <strong className="font-bold text-foreground">
                            {teamQuery.data.team.captainName ?? "—"}
                          </strong>
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Right: Squad Summary */}
                  <div className="flex items-center gap-3 self-start rounded-2xl border border-border bg-background/60 px-4 py-3 sm:self-auto">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-crimson-600/15 text-crimson-500">
                      <Users className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {t("roster")}
                      </p>
                      <p className="text-xl font-black text-foreground">
                        {squad.length}{" "}
                        <span className="text-xs font-medium text-muted-foreground">
                          {t("members")}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>

                {teamQuery.data.team.description && (
                  <p className="mt-5 rounded-2xl border border-border/70 bg-background/40 px-4 py-3 text-sm leading-relaxed text-muted-foreground">
                    {teamQuery.data.team.description}
                  </p>
                )}

                <p className="mt-4 flex items-start gap-2.5 rounded-xl border border-border bg-card-elevated px-4 py-3 text-xs leading-relaxed text-muted-foreground">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" />
                  <span>{t("teamCannotChange")}</span>
                </p>
              </div>
            </section>

            {/* Squad Controls & List */}
            <section className="space-y-4">
              {/* Top Toolbar: Search + View Mode Toggle */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t("searchSquadPlaceholder")}
                    className="w-full rounded-2xl border border-border bg-card py-2.5 pr-10 pl-10 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-crimson-500 focus:ring-2 focus:ring-crimson-500/20"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label={t("clearSearch")}
                      className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:bg-background hover:text-foreground"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Grid vs Grouped Toggle */}
                {squad.length > 0 && (
                  <div className="inline-flex self-start rounded-xl border border-border bg-card p-1 text-xs sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setViewMode("grid")}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
                        viewMode === "grid"
                          ? "bg-crimson-600 text-white"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" />
                      <span>{t("viewEveryone")}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode("grouped")}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold transition ${
                        viewMode === "grouped"
                          ? "bg-crimson-600 text-white"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <ListFilter className="h-3.5 w-3.5" />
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
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                      positionFilter === "all"
                        ? "border-crimson-500 bg-crimson-600 text-white"
                        : "border-border bg-card text-muted-foreground hover:border-gold-400 hover:text-foreground"
                    }`}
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
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                        positionFilter.toLowerCase() === pos.toLowerCase()
                          ? "border-crimson-500 bg-crimson-600 text-white"
                          : "border-border bg-card text-muted-foreground hover:border-gold-400 hover:text-foreground"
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
                <div className="rounded-2xl border border-border bg-card p-8 text-center">
                  <p className="text-sm font-medium text-muted-foreground">
                    {t("noPlayersFoundText")}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setPositionFilter("all");
                    }}
                    className="mt-3 rounded-full border border-border px-4 py-1.5 text-xs font-semibold text-crimson-500 transition hover:border-crimson-500"
                  >
                    {t("resetFilter")}
                  </button>
                </div>
              ) : viewMode === "grid" ? (
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  {filteredSquad.map(renderMemberCard)}
                </div>
              ) : (
                <div className="space-y-6">
                  {captains.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-400">
                        <Crown className="h-4 w-4" />
                        <span>
                          {t("captain")} ({captains.length})
                        </span>
                      </h3>
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        {captains.map(renderMemberCard)}
                      </div>
                    </div>
                  )}

                  {regularPlayers.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        <UserCheck className="h-4 w-4 text-crimson-500" />
                        <span>Players ({regularPlayers.length})</span>
                      </h3>
                      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                        {regularPlayers.map(renderMemberCard)}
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
      {selectedMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/75 p-4 backdrop-blur-sm"
          onClick={() => setSelectedMember(null)}
        >
          <div
            className="w-full max-w-sm overflow-hidden rounded-3xl border border-border bg-card shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <span className="text-xs font-bold uppercase tracking-wider text-crimson-500">
                {t("squadMember")}
              </span>
              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                aria-label={t("close")}
                className="rounded-full p-1 text-muted-foreground transition hover:bg-background hover:text-foreground"
              >
                <X className="h-4 w-4" />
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
                  <p className="mt-0.5 text-sm font-semibold text-gold-500">
                    {`"${selectedMember.nickname}"`}
                  </p>
                )}
              <p className="mt-0.5 text-sm text-muted-foreground">
                {selectedMember.position ?? "Player"}
              </p>

              <div className="mt-5 grid grid-cols-2 gap-2.5 text-left">
                <div className="rounded-xl border border-border bg-background/60 p-3">
                  <p className="flex items-center gap-1 text-[11px] font-semibold uppercase text-muted-foreground">
                    <Shield className="h-3 w-3 text-crimson-500" />
                    {t("position")}
                  </p>
                  <p className="mt-1 text-xs font-bold text-foreground">
                    {selectedMember.position ?? "—"}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-background/60 p-3">
                  <p className="flex items-center gap-1 text-[11px] font-semibold uppercase text-muted-foreground">
                    <Award className="h-3 w-3 text-gold-400" />
                    {t("roles")}
                  </p>
                  <p className="mt-1 text-xs font-bold uppercase text-foreground">
                    {(selectedMember.roles ?? []).join(", ") || "—"}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-background/60 p-3">
                  <p className="flex items-center gap-1 text-[11px] font-semibold uppercase text-muted-foreground">
                    <Tag className="h-3 w-3 text-gold-400" />
                    {t("category")}
                  </p>
                  <p className="mt-1 text-xs font-bold text-gold-500">
                    {selectedMember.category ?? "—"}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-background/60 p-3">
                  <p className="flex items-center gap-1 text-[11px] font-semibold uppercase text-muted-foreground">
                    <Hash className="h-3 w-3 text-crimson-500" />
                    {t("jerseyNumber")}
                  </p>
                  <p className="mt-1 text-xs font-bold text-foreground">
                    {selectedMember.jerseyNumber ?? "—"}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-background/60 p-3">
                  <p className="flex items-center gap-1 text-[11px] font-semibold uppercase text-muted-foreground">
                    <Zap className="h-3 w-3 text-crimson-500" />
                    {t("battingStyle")}
                  </p>
                  <p className="mt-1 text-xs font-bold text-foreground">
                    {selectedMember.battingStyle ?? "—"}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-background/60 p-3">
                  <p className="flex items-center gap-1 text-[11px] font-semibold uppercase text-muted-foreground">
                    <Target className="h-3 w-3 text-gold-400" />
                    {t("bowlingStyle")}
                  </p>
                  <p className="mt-1 text-xs font-bold text-foreground">
                    {selectedMember.bowlingStyle ?? "—"}
                  </p>
                </div>
                {selectedMember.phoneNumber && (
                  <div className="col-span-2 rounded-xl border border-border bg-background/60 p-3">
                    <p className="flex items-center gap-1 text-[11px] font-semibold uppercase text-muted-foreground">
                      <Phone className="h-3 w-3 text-crimson-500" />
                      {t("phone")}
                    </p>
                    <a
                      href={`tel:${selectedMember.phoneNumber}`}
                      className="mt-1 block text-xs font-bold text-foreground transition hover:text-crimson-500"
                    >
                      {selectedMember.phoneNumber}
                    </a>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelectedMember(null)}
                className="mt-5 w-full rounded-xl bg-crimson-600 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500"
              >
                {t("close")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

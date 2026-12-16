"use client";

import Link from "next/link";
// Award / LayoutDashboard icons were used by the commented-out
// Top Teams / Dashboards sections below.
import RplIcon from "@/components/icons/RplIcon";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/Reveal";
import { ViewAllLink } from "@/components/public/PublicUi";
import { useQuery } from "@tanstack/react-query";
import PublicShell from "@/components/public/PublicShell";
import TournamentCard from "@/components/public/TournamentCard";
import MatchCard from "@/components/public/MatchCard";
import StandingsTable from "@/components/public/StandingsTable";
import { EmptyState } from "@/components/public/EmptyState";
import {
  ListSkeleton,
  TableSkeleton,
} from "@/components/public/LoadingSkeleton";
import {
  PublicResultNotice,
  SectionShell,
} from "@/components/public/PublicResultNotice";
import { fetchHome } from "@/lib/public-api";
import { useLanguage } from "@/components/language/LanguageProvider";
import { formatDate, scoreText } from "@/components/public/public-utils";

function HomeContent() {
  const { t, lang } = useLanguage();
  const { data: result, isPending } = useQuery({
    queryKey: ["public", "home"],
    queryFn: fetchHome,
    staleTime: 0,
  });
  const home = result?.kind === "ok" ? result.data : null;

  return (
    <div>
      {/* Hero */}
      <Reveal>
        {/* Light hero background lives HERE (not only globals.css) so this
            single file carries it; dark: restores the exact navy hero. */}
        <section
          className="rpl-hero rpl-hero-home border-[#dbe4ef] px-6 py-10 sm:px-10 sm:py-14 lg:px-12 dark:border-navy-700 bg-[radial-gradient(120%_160%_at_100%_0%,rgb(225_29_72/0.14)_0%,transparent_55%),radial-gradient(90%_140%_at_0%_100%,rgb(250_204_21/0.28)_0%,transparent_50%),radial-gradient(80%_120%_at_85%_110%,rgb(15_37_71/0.1)_0%,transparent_55%),linear-gradient(135deg,#ffffff_0%,#eef3fa_55%,#e3ebf6_100%)] dark:bg-[radial-gradient(120%_160%_at_100%_0%,rgb(225_29_72/0.28)_0%,transparent_55%),radial-gradient(90%_140%_at_0%_100%,rgb(250_204_21/0.14)_0%,transparent_50%),linear-gradient(135deg,#0f2547_0%,#0a1931_70%)]"
        >
          <div className="rpl-accent-rule absolute inset-x-0 top-0" aria-hidden />
          <div
            aria-hidden
            className="pointer-events-none absolute -right-4 -bottom-6 hidden text-[130px] leading-none font-black tracking-tighter text-navy-950/[0.07] select-none lg:block dark:text-white/5"
          >
            S09
          </div>
          <div className="relative max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 rounded-full border border-gold-500/60 bg-gold-400/25 px-3.5 py-1.5 text-xs font-bold text-navy-950 dark:border-gold-400/40 dark:bg-gold-400/10 dark:text-gold-400">
                <RplIcon name="trophy" size={16} />
                <span>{t("appName")}</span>
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-status-green/50 bg-status-green/10 px-3.5 py-1.5 text-xs font-extrabold text-[#15803d] dark:border-status-green/60 dark:bg-status-green/15 dark:text-white">
                <span
                  className="h-2 w-2 animate-pulse rounded-full bg-status-green"
                  aria-hidden
                />
                <span>{t("heroSeasonUpcoming")}</span>
              </span>
            </div>

            <h1 className="mt-5 text-3xl leading-tight font-black text-navy-950 sm:text-5xl dark:text-white">
              {t("heroTagline")}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg dark:text-white/85">
              {t("heroSubtitle")}
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/tournaments"
                className="rpl-btn rpl-btn-gold rpl-btn-lg"
              >
                <span>{t("exploreTournaments")}</span>
                <RplIcon name="arrowRight" size={18} />
              </Link>
            </div>
          </div>
        </section>
      </Reveal>

      <div className="mt-6 empty:hidden">
        <PublicResultNotice result={result} />
      </div>

      {/* Featured Tournament */}
      <SectionShell
        title={t("featuredTournament")}
        action={<ViewAllLink href="/tournaments" label={t("viewAll")} />}
      >
        {isPending ? (
          <div className="max-w-2xl lg:max-w-3xl">
            <ListSkeleton rows={1} className="grid gap-4" />
          </div>
        ) : home?.featuredTournament ? (
          <div className="max-w-2xl lg:max-w-3xl">
            <TournamentCard tournament={home.featuredTournament} />
          </div>
        ) : result?.kind === "ok" ? (
          <EmptyState message={t("emptyTournaments")} />
        ) : null}
      </SectionShell>

      {/* Upcoming Matches */}
      <SectionShell
        title={t("upcomingMatches")}
        action={<ViewAllLink href="/matches" label={t("viewAll")} />}
      >
        {isPending ? (
          <ListSkeleton rows={3} className="grid gap-4 sm:gap-5 md:grid-cols-2" />
        ) : home && home.upcomingMatches.length > 0 ? (
          <Stagger className="grid gap-4 sm:gap-5 md:grid-cols-2">
            {home.upcomingMatches.map((match, i) =>
              i < 12 ? (
                <StaggerItem key={match.id} className="h-full">
                  <MatchCard match={match} />
                </StaggerItem>
              ) : (
                <div key={match.id} className="h-full">
                  <MatchCard match={match} />
                </div>
              ),
            )}
          </Stagger>
        ) : result?.kind === "ok" ? (
          <EmptyState message={t("emptyMatches")} />
        ) : null}
      </SectionShell>

      {/* Latest Results + Standings Preview */}
      <div className="grid gap-x-8 lg:grid-cols-2">
        <SectionShell title={t("latestResults")}>
          {isPending ? (
            <TableSkeleton rows={3} />
          ) : home && home.latestResults.length > 0 ? (
            <div className="space-y-3">
              {home.latestResults.map((r) => (
                <Link
                  key={r.matchId}
                  href={`/matches/${r.matchId}`}
                  className="rpl-card rpl-card-hover group block p-4 sm:p-5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
                    <span className="truncate font-bold text-crimson-600 dark:text-gold-400">
                      {r.tournamentName ?? ""}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1.5 tabular-nums">
                      <RplIcon name="calendar" size={16} />
                      {formatDate(r.date, lang)}
                    </span>
                  </div>
                  <p className="mt-2 text-base leading-snug font-bold text-foreground transition-colors group-hover:text-crimson-600 dark:group-hover:text-gold-400">
                    {r.teamA?.name ?? "—"}{" "}
                    <span className="text-muted-foreground font-normal">
                      vs
                    </span>{" "}
                    {r.teamB?.name ?? "—"}
                  </p>
                  <p className="mt-1 text-base font-black tabular-nums text-crimson-600 dark:text-gold-400">
                    {scoreText(r.verifiedResult?.score)}
                  </p>
                </Link>
              ))}
            </div>
          ) : result?.kind === "ok" ? (
            <EmptyState message={t("emptyResults")} />
          ) : null}
        </SectionShell>

        <SectionShell
          title={t("standingsPreview")}
          action={<ViewAllLink href="/standings" label={t("viewAll")} />}
        >
          {isPending ? (
            <TableSkeleton rows={5} />
          ) : home && home.standingsPreview.length > 0 ? (
            <StandingsTable rows={home.standingsPreview} compact />
          ) : result?.kind === "ok" ? (
            <EmptyState message={t("emptyStandings")} />
          ) : null}
        </SectionShell>
      </div>

      {/* Top Teams */}
      {/* {home && home.topTeams.length > 0 && (
        <SectionShell title={t("topTeams")}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {home.topTeams.map((row, i) => (
              <Link
                key={row.team.id ?? i}
                href={`/teams/${row.team.id}`}
                className="group flex items-center gap-3.5 rounded-2xl border border-border bg-card p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-gold-400"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gold-400/15 text-sm font-black text-gold-400">
                  #{i + 1}
                </span>
                {row.team.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={row.team.logoUrl}
                    alt={row.team.name ?? ""}
                    className="h-10 w-10 shrink-0 rounded-xl border border-border object-cover"
                  />
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-xs font-bold text-gold-400">
                    {(row.team.name ?? "?").slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate font-bold text-foreground transition-colors group-hover:text-crimson-500">
                    {row.team.name}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                    <Award className="h-3 w-3 text-gold-400" />
                    <span>
                      {row.points} {t("points")} · {row.wins} {t("wins")}
                    </span>
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </SectionShell>
      )} */}

      {/* Latest Announcements */}
      <SectionShell
        title={t("latestAnnouncements")}
        action={<ViewAllLink href="/announcements" label={t("viewAll")} />}
      >
        {isPending ? (
          <TableSkeleton rows={3} />
        ) : home && home.latestAnnouncements.length > 0 ? (
          <Stagger className="grid gap-4 sm:gap-5 md:grid-cols-3">
            {home.latestAnnouncements.map((a, i) => {
              const card = (
              <Link
                href="/announcements"
                className="rpl-card rpl-card-hover group flex h-full flex-col justify-between p-5 sm:p-6"
              >
                <div>
                  <span className="rpl-badge rpl-badge-crimson">
                    <RplIcon name="megaphone" size={16} />
                    {a.category ?? t("announcements")}
                  </span>
                  <h3 className="mt-3 text-base leading-snug font-bold text-foreground transition-colors group-hover:text-crimson-600 dark:group-hover:text-gold-400">
                    {a.title}
                  </h3>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                    {a.content}
                  </p>
                </div>
                <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground tabular-nums">
                  {formatDate(a.publishDate, lang)}
                </p>
              </Link>
              );
              return i < 12 ? (
                <StaggerItem key={a.id} className="h-full">
                  {card}
                </StaggerItem>
              ) : (
                <div key={a.id} className="h-full">
                  {card}
                </div>
              );
            })}
          </Stagger>
        ) : result?.kind === "ok" ? (
          <EmptyState message={t("emptyAnnouncements")} />
        ) : null}
      </SectionShell>

      {/* CTA */}
      {/* <section className="rounded-3xl border border-crimson-500/30 bg-linear-to-r from-navy-950 via-crimson-600 to-crimson-500 px-6 py-10 text-center text-white shadow-xl sm:px-10">
        <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          {t("ctaTitle")}
        </h2>
        <p className="mx-auto mt-2.5 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
          {t("ctaBody")}
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href="/register"
            className="rounded-full bg-gold-400 px-6 py-3 text-sm font-bold text-navy-950 shadow transition hover:bg-gold-500"
          >
            {t("register")}
          </Link>
          <Link
            href="/login"
            className="rounded-full border border-white/40 bg-white/10 px-6 py-3 text-sm font-bold text-white backdrop-blur-sm transition hover:border-white hover:bg-white/20"
          >
            {t("signIn")}
          </Link>
        </div>
      </section> */}

      {/* Dashboards / Settings */}
      {/* <SectionShell title={t("yourDashboards")}>
        <div className="flex flex-wrap gap-2.5">
          {[
            { href: "/player", label: t("playerDashboard") },
            { href: "/captain", label: t("captainDashboard") },
            { href: "/admin", label: t("adminDashboard") },
            { href: "/moderator", label: t("moderatorDashboard") },
            { href: "/settings", label: t("settings") },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground transition hover:border-gold-400 hover:text-gold-400"
            >
              <LayoutDashboard className="h-3.5 w-3.5 text-crimson-500" />
              <span>{item.label}</span>
            </Link>
          ))}
        </div>
      </SectionShell> */}
    </div>
  );
}

export default function HomePage() {
  return (
    <PublicShell>
      <HomeContent />
    </PublicShell>
  );
}

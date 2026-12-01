"use client";

import Link from "next/link";
import {
  ArrowRight,
  Megaphone,
  Trophy,
  Calendar,
  // Award,
  // LayoutDashboard,
} from "lucide-react";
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
  });
  const home = result?.kind === "ok" ? result.data : null;

  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-linear-to-br from-navy-950 via-navy-900 to-crimson-600 px-6 py-12 text-white shadow-xl sm:px-12 sm:py-16">
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-gold-400/15 blur-3xl" />
        <div className="relative max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-gold-400/30 bg-gold-400/10 px-3.5 py-1.5 text-xs font-bold uppercase tracking-widest text-gold-400">
            <Trophy className="h-3.5 w-3.5" aria-hidden />
            {t("heroTagline")}
          </span>
          <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
            {t("appName")}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-200 sm:text-lg">
            {t("heroSubtitle")}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/tournaments"
              className="inline-flex items-center gap-2 rounded-full bg-gold-400 px-6 py-3 text-sm font-bold text-navy-950 shadow-md transition hover:bg-gold-500"
            >
              <span>{t("exploreTournaments")}</span>
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            {/* <Link
              href="/register"
              className="rounded-full border border-white/30 bg-white/5 px-6 py-3 text-sm font-bold text-white backdrop-blur-sm transition hover:border-white/60 hover:bg-white/15"
            >
              {t("register")}
            </Link> */}
          </div>
        </div>
      </section>

      <PublicResultNotice result={result} />

      {/* Featured Tournament */}
      <SectionShell
        title={t("featuredTournament")}
        action={
          <Link
            href="/tournaments"
            className="inline-flex items-center gap-1 text-sm font-semibold text-crimson-500 transition hover:text-crimson-400"
          >
            <span>{t("viewAll")}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      >
        {isPending ? (
          <ListSkeleton rows={1} />
        ) : home?.featuredTournament ? (
          <div className="max-w-2xl">
            <TournamentCard tournament={home.featuredTournament} />
          </div>
        ) : result?.kind === "ok" ? (
          <EmptyState message={t("emptyTournaments")} />
        ) : null}
      </SectionShell>

      {/* Upcoming Matches */}
      <SectionShell
        title={t("upcomingMatches")}
        action={
          <Link
            href="/matches"
            className="inline-flex items-center gap-1 text-sm font-semibold text-crimson-500 transition hover:text-crimson-400"
          >
            <span>{t("viewAll")}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      >
        {isPending ? (
          <ListSkeleton rows={3} />
        ) : home && home.upcomingMatches.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2">
            {home.upcomingMatches.map((match) => (
              <MatchCard key={match.id} match={match} />
            ))}
          </div>
        ) : result?.kind === "ok" ? (
          <EmptyState message={t("emptyMatches")} />
        ) : null}
      </SectionShell>

      {/* Latest Results + Standings Preview */}
      <div className="grid gap-8 lg:grid-cols-2">
        <SectionShell title={t("latestResults")}>
          {isPending ? (
            <TableSkeleton rows={3} />
          ) : home && home.latestResults.length > 0 ? (
            <div className="space-y-3">
              {home.latestResults.map((r) => (
                <Link
                  key={r.matchId}
                  href={`/matches/${r.matchId}`}
                  className="group block rounded-2xl border border-border bg-card p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-gold-400"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
                    <span className="truncate font-semibold uppercase tracking-wide text-crimson-500">
                      {r.tournamentName ?? ""}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {formatDate(r.date, lang)}
                    </span>
                  </div>
                  <p className="mt-2 text-base font-bold text-foreground transition-colors group-hover:text-gold-400">
                    {r.teamA?.name ?? "—"}{" "}
                    <span className="text-muted-foreground font-normal">
                      vs
                    </span>{" "}
                    {r.teamB?.name ?? "—"}
                  </p>
                  <p className="mt-1 text-sm font-extrabold text-gold-500">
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
          action={
            <Link
              href="/standings"
              className="inline-flex items-center gap-1 text-sm font-semibold text-crimson-500 transition hover:text-crimson-400"
            >
              <span>{t("viewAll")}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          {isPending ? (
            <TableSkeleton rows={5} />
          ) : home && home.standingsPreview.length > 0 ? (
            <StandingsTable rows={home.standingsPreview} />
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
        action={
          <Link
            href="/announcements"
            className="inline-flex items-center gap-1 text-sm font-semibold text-crimson-500 transition hover:text-crimson-400"
          >
            <span>{t("viewAll")}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      >
        {isPending ? (
          <TableSkeleton rows={3} />
        ) : home && home.latestAnnouncements.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-3">
            {home.latestAnnouncements.map((a) => (
              <Link
                key={a.id}
                href="/announcements"
                className="group flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-gold-400"
              >
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-crimson-600/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-crimson-500">
                    <Megaphone className="h-3 w-3" aria-hidden />
                    {a.category ?? t("announcements")}
                  </span>
                  <h3 className="mt-3 text-base font-bold leading-snug text-foreground transition-colors group-hover:text-gold-400">
                    {a.title}
                  </h3>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                    {a.content}
                  </p>
                </div>
                <p className="mt-4 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                  {formatDate(a.publishDate, lang)}
                </p>
              </Link>
            ))}
          </div>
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

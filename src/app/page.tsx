"use client";

import Link from "next/link";
import { ArrowRight, Megaphone, Trophy } from "lucide-react";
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
    <>
      {/* Hero — always renders, data or not */}
      <section className="overflow-hidden rounded-3xl bg-linear-to-br from-navy-950 via-navy-900 to-crimson-600 px-6 py-12 text-white shadow-xl sm:px-10">
        <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-gold-400">
          <Trophy className="h-5 w-5" aria-hidden /> {t("heroTagline")}
        </p>
        <h1 className="mt-3 max-w-2xl text-3xl font-extrabold leading-tight text-gold-400 sm:text-5xl">
          {t("appName")}
        </h1>
        <p className="mt-4 max-w-2xl text-base text-slate-200">
          {t("heroSubtitle")}
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link
            href="/tournaments"
            className="flex items-center gap-2 rounded-full bg-gold-400 px-6 py-3 text-sm font-bold text-navy-950 transition hover:bg-gold-500"
          >
            {t("exploreTournaments")}{" "}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <Link
            href="/register"
            className="rounded-full border border-white/60 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10"
          >
            {t("register")}
          </Link>
        </div>
      </section>

      <div className="mt-6">
        <PublicResultNotice result={result} />
      </div>

      {/* Featured tournament */}
      <SectionShell title={t("featuredTournament")}>
        {isPending ? (
          <ListSkeleton rows={1} />
        ) : home?.featuredTournament ? (
          <div className="max-w-xl">
            <TournamentCard tournament={home.featuredTournament} />
          </div>
        ) : result?.kind === "ok" ? (
          <EmptyState message={t("emptyTournaments")} />
        ) : null}
      </SectionShell>

      {/* Upcoming matches */}
      <SectionShell
        title={t("upcomingMatches")}
        action={
          <Link
            href="/matches"
            className="text-sm font-semibold text-crimson-500 hover:underline"
          >
            {t("viewAll")}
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

      {/* Latest results + standings preview */}
      <div className="grid gap-10 lg:grid-cols-2">
        <SectionShell title={t("latestResults")}>
          {isPending ? (
            <TableSkeleton rows={3} />
          ) : home && home.latestResults.length > 0 ? (
            <div className="space-y-3">
              {home.latestResults.map((r) => (
                <Link
                  key={r.matchId}
                  href={`/matches/${r.matchId}`}
                  className="block rounded-2xl border border-border bg-card p-4 shadow transition hover:border-gold-400"
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {r.tournamentName ?? ""} · {formatDate(r.date, lang)}
                  </p>
                  <p className="mt-1 font-semibold">
                    {r.teamA?.name ?? "—"} vs {r.teamB?.name ?? "—"}
                  </p>
                  <p className="text-gold-500 font-bold">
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
              className="text-sm font-semibold text-crimson-500 hover:underline"
            >
              {t("viewAll")}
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

      {/* Top teams */}
      {home && home.topTeams.length > 0 && (
        <SectionShell title={t("topTeams")}>
          <div className="flex flex-wrap gap-3">
            {home.topTeams.map((row, i) => (
              <Link
                key={row.team.id ?? i}
                href={`/teams/${row.team.id}`}
                className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow transition hover:border-gold-400"
              >
                <span className="text-lg font-extrabold text-gold-500">
                  {i + 1}
                </span>
                {row.team.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={row.team.logoUrl}
                    alt={row.team.name ?? ""}
                    className="h-9 w-9 rounded-lg object-cover"
                  />
                ) : null}
                <span>
                  <span className="block font-semibold">{row.team.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {row.points} {t("points")} · {row.wins} {t("wins")}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </SectionShell>
      )}

      {/* Latest announcements */}
      <SectionShell
        title={t("latestAnnouncements")}
        action={
          <Link
            href="/announcements"
            className="text-sm font-semibold text-crimson-500 hover:underline"
          >
            {t("viewAll")}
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
                className="rounded-2xl border border-border bg-card p-5 shadow transition hover:border-gold-400"
              >
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-crimson-500">
                  <Megaphone className="h-4 w-4" aria-hidden />
                  {a.category ?? t("announcements")}
                </p>
                <h3 className="mt-2 font-bold leading-snug">{a.title}</h3>
                <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">
                  {a.content}
                </p>
                <p className="mt-3 text-xs text-muted-foreground">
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
      <section className="mt-12 rounded-3xl bg-linear-to-r from-crimson-600 to-crimson-500 px-6 py-10 text-center text-white shadow-xl">
        <h2 className="text-2xl font-extrabold">{t("ctaTitle")}</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-white/85">
          {t("ctaBody")}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/register"
            className="rounded-full bg-gold-400 px-6 py-3 text-sm font-bold text-navy-950 transition hover:bg-gold-500"
          >
            {t("register")}
          </Link>
          <Link
            href="/login"
            className="rounded-full border border-white/60 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10"
          >
            {t("signIn")}
          </Link>
        </div>
      </section>

      {/* Dashboards/settings (kept from the Phase 1–4 home) */}
      <SectionShell title={t("yourDashboards")}>
        <div className="flex flex-wrap gap-2">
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
              className="rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold transition hover:border-gold-400"
            >
              {item.label}
            </Link>
          ))}
        </div>
      </SectionShell>
    </>
  );
}

export default function HomePage() {
  return (
    <PublicShell>
      <HomeContent />
    </PublicShell>
  );
}

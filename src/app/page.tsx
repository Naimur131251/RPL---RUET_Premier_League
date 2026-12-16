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
import { motion } from "framer-motion";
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
      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{
          opacity: 1,
          y: 0,
          backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"],
        }}
        transition={{
          opacity: { duration: 0.6, ease: "easeOut" },
          y: { duration: 0.6, ease: "easeOut" },
          backgroundPosition: {
            duration: 10,
            repeat: Infinity,
            ease: "easeInOut",
          },
        }}
        style={{ backgroundSize: "200% 200%" }}
        className="group relative overflow-hidden rounded-3xl border border-white/10 bg-linear-to-br from-navy-950 via-navy-900 to-crimson-600 px-6 py-12 text-white shadow-xl sm:px-12 sm:py-16"
      >
        {/* ব্যাকগ্রাউন্ডে অতিরিক্ত স্মুথ ক্রিমসন-গোল্ড ওয়েভ লেয়ার */}
        <motion.div
          animate={{
            opacity: [0.35, 0.75, 0.35],
            scale: [1, 1.08, 1],
          }}
          transition={{
            duration: 7,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="pointer-events-none absolute inset-0 bg-linear-to-tr from-transparent via-crimson-600/25 to-gold-400/15"
        />

        {/* ১. চলমান ফ্লোটিং গোল্ড গ্লো অরব */}
        <motion.div
          animate={{
            x: [0, 28, -16, 0],
            y: [0, -22, 18, 0],
            scale: [1, 1.18, 0.94, 1],
          }}
          transition={{
            duration: 9,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-gold-400/20 blur-3xl"
        />

        {/* ২. চলমান ফ্লোটিং ক্রিমসন গ্লো অরব */}
        <motion.div
          animate={{
            x: [0, -24, 18, 0],
            y: [0, 20, -16, 0],
            scale: [1, 1.15, 0.92, 1],
          }}
          transition={{
            duration: 11,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-crimson-500/25 blur-3xl"
        />

        {/* ডানপাশে বড় জলছাপ হিসেবে Season 09 (ডেস্কটপে প্রিমিয়াম স্পোর্টস লুক দেবে) */}
        <div
          aria-hidden
          className="pointer-events-none absolute -right-4 -bottom-6 hidden select-none text-[130px] font-black leading-none tracking-tighter text-white/4 lg:block"
        >
          S09
        </div>

        <div className="relative max-w-2xl">
          {/* ৩. অ্যাপ ব্যাজ + হাইলাইটেড SEASON 9 LIVE ব্যাজ */}
          <motion.div
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="flex flex-wrap items-center gap-2.5"
          >
            {/* মূল RPL ব্যাজ */}
            <span className="inline-flex items-center gap-2 rounded-full border border-gold-400/30 bg-gold-400/10 px-3.5 py-1.5 text-xs font-bold uppercase tracking-widest text-gold-400 shadow-sm backdrop-blur-sm">
              <motion.span
                animate={{
                  rotate: [0, -14, 14, -8, 8, 0],
                  scale: [1, 1.12, 1],
                }}
                transition={{
                  duration: 3.5,
                  repeat: Infinity,
                  repeatDelay: 1.5,
                  ease: "easeInOut",
                }}
                className="inline-flex"
              >
                <Trophy className="h-3.5 w-3.5" aria-hidden />
              </motion.span>
              <span>{t("appName")}</span>
            </span>

            {/* হাইলাইটেড Season 9 Live ব্যাজ */}
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.2)] backdrop-blur-sm">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              <span>Season 9 • Upcoming</span>
            </span>
          </motion.div>

          {/* ৪. মেইন হিরো হেডিং */}
          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.2 }}
            className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl"
          >
            {t("heroTagline")}
          </motion.h1>

          {/* ৫. সাবটাইটেল */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.3 }}
            className="mt-4 text-base leading-relaxed text-slate-200 sm:text-lg"
          >
            {t("heroSubtitle")}
          </motion.div>

          {/* ৬. CTA বাটন (অটো শাইন + চলমান অ্যারো বাউন্স) */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.4 }}
            className="mt-8 flex flex-wrap gap-3"
          >
            <motion.div
              whileHover={{ scale: 1.03, y: -2 }}
              whileTap={{ scale: 0.97 }}
              transition={{ type: "spring", stiffness: 400, damping: 20 }}
            >
              <Link
                href="/tournaments"
                className="relative inline-flex items-center gap-2 overflow-hidden rounded-full bg-gold-400 px-6 py-3 text-sm font-bold text-navy-950 shadow-lg shadow-gold-400/20 transition-colors hover:bg-gold-500"
              >
                <motion.span
                  animate={{ x: ["-120%", "220%"] }}
                  transition={{
                    duration: 1.4,
                    repeat: Infinity,
                    repeatDelay: 2.8,
                    ease: "easeInOut",
                  }}
                  className="pointer-events-none absolute inset-0 w-1/2 -skew-x-12 bg-linear-to-r from-transparent via-white/50 to-transparent"
                />

                <span className="relative">{t("exploreTournaments")}</span>

                <motion.span
                  animate={{ x: [0, 5, 0] }}
                  transition={{
                    duration: 1.5,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                  className="relative inline-flex"
                >
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </motion.span>
              </Link>
            </motion.div>
          </motion.div>
        </div>
      </motion.section>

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

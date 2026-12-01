"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import ThemeToggle from "@/components/theme/ThemeToggle";
import LanguageToggle from "@/components/language/LanguageToggle";
import { useSession } from "@/lib/auth-client";
import { ALL_ROLES, dashboardPathForRole, hasRole } from "@/lib/roles";

const NAV_LINKS: { href: string; key: MessageKey }[] = [
  { href: "/", key: "home" },
  { href: "/tournaments", key: "tournaments" },
  { href: "/teams", key: "teams" },
  { href: "/matches", key: "matches" },
  { href: "/standings", key: "standings" },
  // Added with the leaderboards feature; key pending merge into messages/*.json.
  { href: "/leaderboards", key: "leaderboards" as MessageKey },
  { href: "/announcements", key: "news" },
  { href: "/about", key: "about" },
];

export default function PublicHeader() {
  const { t } = useLanguage();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { data: session, isPending: sessionPending } = useSession();
  const user = session?.user ?? null;

  // The avatar's target: the first dashboard the user may open, in the
  // RoleSwitcher's order (Admin → Captain → Player → Moderator). Every
  // account holds "player", so the fallback is only a formality.
  const dashboardHref = user
    ? dashboardPathForRole(
        ALL_ROLES.find((role) => hasRole(user, role)) ?? "player",
      )
    : "/login";

  const initials = (user?.name ?? "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const linkClass = (href: string) =>
    `rounded-full px-3 py-1.5 text-sm font-medium transition ${
      isActive(href)
        ? "bg-crimson-600 text-white"
        : "text-slate-200 hover:bg-navy-900 hover:text-white"
    }`;

  // Square, rounded profile image shown instead of the Sign in button
  // whenever a session exists; initials stand in when no image is set.
  const avatar = user ? (
    <Link
      href={dashboardHref}
      aria-label={t("dashboard")}
      title={user.name ?? ""}
      className="block h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-gold-400/50 shadow transition hover:border-gold-400 sm:h-10 sm:w-10 sm:rounded-xl"
    >
      {user.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={user.image}
          alt={user.name ?? ""}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center bg-navy-900 text-xs font-bold text-gold-400">
          {initials}
        </span>
      )}
    </Link>
  ) : null;

  return (
    <header className="sticky top-0 z-40 bg-navy-950 text-white shadow-lg">
      <div className="relative mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Left: hamburger on mobile/tablet, full brand on desktop */}
        <div className="flex items-center">
          <button
            type="button"
            className="flex items-center justify-center rounded-lg p-1.5 transition hover:bg-navy-900 lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={t("menu")}
          >
            {open ? (
              <X className="h-6 w-6" aria-hidden />
            ) : (
              <Menu className="h-6 w-6" aria-hidden />
            )}
          </button>
          <Link href="/" className="hidden items-center gap-3 lg:flex">
            {/* <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-crimson-600 text-white">
              <Trophy className="h-5 w-5" aria-hidden />
            </span> */}
            <span className="leading-tight">
              <span className="block text-xl font-black tracking-wide text-gold-400">
                RPL
              </span>
              <span className="block text-xs text-slate-300">
                {t("heroTagline")}
              </span>
            </span>
          </Link>
        </div>

        {/* Center brand — mobile/tablet only */}
        <Link
          href="/"
          className="absolute left-1/2 flex -translate-x-1/2 flex-col items-center leading-none lg:hidden"
        >
          <span className="text-xl font-black tracking-[0.2em] text-gold-400">
            RPL
          </span>
          <span className="mt-1 text-[10px] font-medium tracking-wider text-slate-300">
            {t("heroTagline")}
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Public">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={linkClass(link.href)}
            >
              {t(link.key)}
            </Link>
          ))}
        </nav>

        {/* Right: toggles (desktop) + avatar or sign-in actions */}
        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-2 md:flex">
            <LanguageToggle />
            <ThemeToggle />
          </div>
          {sessionPending ? (
            <span
              className="block h-9 w-9 shrink-0 animate-pulse rounded-lg bg-navy-900 sm:h-10 sm:w-10 sm:rounded-xl"
              aria-hidden
            />
          ) : user ? (
            avatar
          ) : (
            <>
              <Link
                href="/login"
                className="hidden rounded-full border border-slate-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-navy-900 md:inline-flex"
              >
                {t("signIn")}
              </Link>
              <Link
                href="/register"
                className="hidden rounded-full bg-gold-400 px-4 py-2 text-sm font-semibold text-navy-950 transition hover:bg-gold-500 md:inline-flex"
              >
                {t("register")}
              </Link>
              <Link
                href="/login"
                className="rounded-full border border-slate-500 px-3.5 py-1.5 text-sm font-semibold text-white md:hidden"
              >
                {t("signIn")}
              </Link>
            </>
          )}
        </div>
      </div>

      {open && (
        <div className="border-t border-navy-900 px-4 pb-4 pt-2 lg:hidden">
          <nav className="flex flex-col gap-1" aria-label="Public mobile">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={linkClass(link.href)}
                onClick={() => setOpen(false)}
              >
                {t(link.key)}
              </Link>
            ))}
          </nav>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <LanguageToggle />
            <ThemeToggle />
            {user ? (
              <Link
                href={dashboardHref}
                className="rounded-full bg-gold-400 px-4 py-2 text-sm font-semibold text-navy-950"
                onClick={() => setOpen(false)}
              >
                {t("dashboard")}
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-full border border-slate-500 px-4 py-2 text-sm font-semibold text-white"
                  onClick={() => setOpen(false)}
                >
                  {t("signIn")}
                </Link>
                <Link
                  href="/register"
                  className="rounded-full bg-gold-400 px-4 py-2 text-sm font-semibold text-navy-950"
                  onClick={() => setOpen(false)}
                >
                  {t("register")}
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

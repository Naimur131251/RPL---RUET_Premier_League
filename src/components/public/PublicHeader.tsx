"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  LayoutDashboard,
  Menu,
  Settings,
  User,
  X,
} from "lucide-react";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import ThemeToggle from "@/components/theme/ThemeToggle";
import LanguageToggle from "@/components/language/LanguageToggle";
import { useSession } from "@/lib/auth-client";
import { ALL_ROLES, dashboardPathForRole, hasRole } from "@/lib/roles";
import SignOutButton from "@/components/auth/SignOutButton";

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
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  // Close the profile dropdown on an outside click or Escape.
  useEffect(() => {
    if (!profileOpen) return;
    function onPointerDown(event: MouseEvent) {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target as Node)
      ) {
        setProfileOpen(false);
      }
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setProfileOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [profileOpen]);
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
        : "text-chrome-muted hover:bg-chrome-hover hover:text-chrome-foreground"
    }`;

  // Profile dropdown: the avatar is a button opening a small menu
  // (identity, dashboard/profile/settings links, language + theme
  // toggles, sign out) so the signed-in navbar stays clean.
  const menuItemClass =
    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition hover:bg-background";
  const avatar = user ? (
    <div className="relative" ref={profileRef}>
      <button
        type="button"
        onClick={() => setProfileOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={profileOpen}
        aria-label={t("profile")}
        title={user.name ?? ""}
        className="flex items-center gap-1 rounded-xl transition"
      >
        <span className="block h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-gold-400/50 shadow transition hover:border-gold-400 sm:h-10 sm:w-10 sm:rounded-xl">
          {user.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.image}
              alt={user.name ?? ""}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center bg-chrome-hover text-xs font-bold text-gold-500 dark:text-gold-400">
              {initials}
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-chrome-muted transition-transform duration-200 ${
            profileOpen ? "rotate-180" : ""
          }`}
          aria-hidden
        />
      </button>
      {profileOpen && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-2xl border border-border bg-card text-foreground shadow-2xl"
        >
          <div className="flex items-center gap-3 border-b border-border px-4 py-3.5">
            <span className="block h-10 w-10 shrink-0 overflow-hidden rounded-lg">
              {user.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.image}
                  alt={user.name ?? ""}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center bg-chrome-hover text-xs font-bold text-gold-500 dark:text-gold-400">
                  {initials}
                </span>
              )}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold">
                {user.name}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {user.email}
              </span>
            </span>
          </div>
          <nav className="p-2" aria-label={t("profile")}>
            <Link
              href={dashboardHref}
              className={menuItemClass}
              onClick={() => setProfileOpen(false)}
            >
              <LayoutDashboard className="h-4.5 w-4.5 shrink-0" aria-hidden />
              {t("dashboard")}
            </Link>
            <Link
              href="/player/profile"
              className={menuItemClass}
              onClick={() => setProfileOpen(false)}
            >
              <User className="h-4.5 w-4.5 shrink-0" aria-hidden />
              {t("profile")}
            </Link>
            <Link
              href="/settings"
              className={menuItemClass}
              onClick={() => setProfileOpen(false)}
            >
              <Settings className="h-4.5 w-4.5 shrink-0" aria-hidden />
              {t("settings")}
            </Link>
          </nav>
          <div className="space-y-1 border-t border-border p-2">
            <div className="flex items-center justify-between gap-2 px-3 py-1.5">
              <span className="text-sm font-medium">{t("language")}</span>
              <LanguageToggle />
            </div>
            <div className="flex items-center justify-between gap-2 px-3 py-1.5">
              <span className="text-sm font-medium">{t("theme")}</span>
              <ThemeToggle />
            </div>
          </div>
          <div className="border-t border-border p-2 [&_button]:w-full [&_button]:justify-center">
            <SignOutButton />
          </div>
        </div>
      )}
    </div>
  ) : null;

  return (
    <header className="sticky top-0 z-40 border-b border-chrome-border bg-chrome text-chrome-foreground shadow-lg">
      <div className="relative mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Left: hamburger on mobile/tablet, full brand on desktop */}
        <div className="flex items-center">
          <button
            type="button"
            className="flex items-center justify-center rounded-lg p-1.5 transition hover:bg-chrome-hover lg:hidden"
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
              <span className="block text-xl font-black tracking-wide text-gold-500 dark:text-gold-400">
                RPL
              </span>
              <span className="block text-xs text-chrome-muted">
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
          <span className="text-xl font-black tracking-[0.2em] text-gold-500 dark:text-gold-400">
            RPL
          </span>
          <span className="mt-1 text-[10px] font-medium tracking-wider text-chrome-muted">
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
          {!sessionPending && !user && (
            <div className="hidden items-center gap-2 md:flex">
              <LanguageToggle />
              <ThemeToggle />
            </div>
          )}
          {sessionPending ? (
            <span
              className="block h-9 w-9 shrink-0 animate-pulse rounded-lg bg-chrome-hover sm:h-10 sm:w-10 sm:rounded-xl"
              aria-hidden
            />
          ) : user ? (
            avatar
          ) : (
            <>
              <Link
                href="/login"
                className="hidden rounded-full border border-chrome-border px-4 py-2 text-sm font-semibold text-chrome-foreground transition hover:bg-chrome-hover md:inline-flex"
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
                className="rounded-full border border-chrome-border px-3.5 py-1.5 text-sm font-semibold text-chrome-foreground md:hidden"
              >
                {t("signIn")}
              </Link>
            </>
          )}
        </div>
      </div>

      {open && (
        <div className="border-t border-chrome-border px-4 pb-4 pt-2 lg:hidden">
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
          {!user && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <LanguageToggle />
              <ThemeToggle />
              <Link
                href="/login"
                className="rounded-full border border-chrome-border px-4 py-2 text-sm font-semibold text-chrome-foreground"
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
            </div>
          )}
        </div>
      )}
    </header>
  );
}

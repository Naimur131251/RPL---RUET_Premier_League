"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import ThemeToggle from "@/components/theme/ThemeToggle";
import LanguageToggle from "@/components/language/LanguageToggle";
import { useSession } from "@/lib/auth-client";
import { ALL_ROLES, dashboardPathForRole, hasRole } from "@/lib/roles";
import SignOutButton from "@/components/auth/SignOutButton";
import InstallAppButton from "@/components/InstallAppButton";
import RplIcon, { type RplIconName } from "@/components/icons/RplIcon";
import {
  drawerIn,
  overlayFade,
  popIn,
  springIndicator,
} from "@/components/motion/motion";

/**
 * Public header (foundation redesign, DESIGN-SPEC.md §6).
 * Presentation only — session/avatar/dropdown, role dashboard target,
 * language/theme toggles, install button and sign-out behaviour are
 * unchanged. Layout rule: brand and buttons never squeeze or wrap;
 * the inline nav appears only at ≥1280px where it truly fits with
 * Bangla labels, below that a hamburger drawer + mobile bottom nav
 * carry navigation (all links reachable in the drawer).
 */
const NAV_LINKS: { href: string; key: MessageKey; icon: RplIconName }[] = [
  { href: "/", key: "home", icon: "home" },
  { href: "/tournaments", key: "tournaments", icon: "trophy" },
  { href: "/teams", key: "teams", icon: "shield" },
  { href: "/matches", key: "matches", icon: "calendar" },
  { href: "/standings", key: "standings", icon: "standings" },
  { href: "/leaderboards", key: "leaderboards" as MessageKey, icon: "medal" },
  { href: "/announcements", key: "news", icon: "news" },
  { href: "/about", key: "about", icon: "info" },
];

/** Mobile bottom-nav targets; the 5th slot is More (the drawer). */
const BOTTOM_HREFS = ["/", "/tournaments", "/matches", "/standings"];

export default function PublicHeader() {
  const { t, lang } = useLanguage();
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

  // Drawer: Escape closes, page scroll locks while it is open, and
  // any route change closes both drawer and profile menu.
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setOpen(false);
    setProfileOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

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

  const bottomLinks = BOTTOM_HREFS.map(
    (href) => NAV_LINKS.find((link) => link.href === href)!,
  );
  const moreActive = NAV_LINKS.some(
    (link) => !BOTTOM_HREFS.includes(link.href) && isActive(link.href),
  );

  // Profile dropdown: the avatar is a button opening a small menu
  // (identity, dashboard/profile/settings links, language + theme
  // toggles, sign out) so the signed-in navbar stays clean.
  const menuItemClass =
    "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition hover:bg-chrome-hover";
  const avatar = user ? (
    <div className="relative shrink-0" ref={profileRef}>
      <button
        type="button"
        onClick={() => setProfileOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={profileOpen}
        aria-label={t("profile")}
        title={user.name ?? ""}
        className="flex min-h-11 items-center gap-1 rounded-xl px-0.5 transition active:scale-95"
      >
        <span className="block h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-gold-400/60 shadow transition hover:border-gold-400">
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
        <span
          className={`shrink-0 text-chrome-muted transition-transform duration-200 ${
            profileOpen ? "rotate-180" : ""
          }`}
        >
          <RplIcon name="chevronDown" size={16} />
        </span>
      </button>
      <AnimatePresence>
        {profileOpen && (
          <motion.div
            role="menu"
            variants={popIn}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="absolute right-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] origin-top-right overflow-hidden rounded-2xl border border-chrome-border bg-chrome text-chrome-foreground shadow-[var(--shadow-pop)]"
          >
            {/* ইউজার ইনফো হেডার */}
            <div className="flex items-center gap-3 border-b border-chrome-border px-4 py-3.5">
              <span className="block h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-chrome-border">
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
                <span className="block truncate text-xs text-chrome-muted">
                  {user.email}
                </span>
              </span>
            </div>

            {/* নেভিগেশন লিংকসমূহ */}
            <nav className="p-2" aria-label={t("profile")}>
              <Link
                href={dashboardHref}
                className={menuItemClass}
                onClick={() => setProfileOpen(false)}
              >
                <RplIcon name="dashboard" size={18} />
                {t("dashboard")}
              </Link>
              <Link
                href="/player/profile"
                className={menuItemClass}
                onClick={() => setProfileOpen(false)}
              >
                <RplIcon name="user" size={18} />
                {t("profile")}
              </Link>
              <Link
                href="/settings"
                className={menuItemClass}
                onClick={() => setProfileOpen(false)}
              >
                <RplIcon name="settings" size={18} />
                {t("settings")}
              </Link>
            </nav>

            {/* ভাষা ও থিম টগল */}
            <div className="space-y-1 border-t border-chrome-border p-2">
              <div className="flex min-h-11 items-center justify-between gap-2 px-3 py-1">
                <span className="text-sm font-medium">{t("language")}</span>
                <LanguageToggle />
              </div>
              <div className="flex min-h-11 items-center justify-between gap-2 px-3 py-1">
                <span className="text-sm font-medium">{t("theme")}</span>
                <ThemeToggle />
              </div>
            </div>

            {/* সাইন আউট বাটন */}
            <div className="border-t border-chrome-border p-2 [&_button]:w-full [&_button]:justify-center">
              <SignOutButton />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  ) : null;

  const brand = (
    <Link
      href="/"
      className="flex shrink-0 flex-col justify-center whitespace-nowrap leading-tight"
      aria-label="RPL — RUET Premier League"
    >
      <span className="block text-xl font-black tracking-wide text-amber-600 dark:text-gold-400">
        RPL
      </span>
      {/* Tagline hides where space is tight (very small phones, and
          1280–1535px where the inline nav needs the room). */}
      <span className="hidden text-[10px] font-medium text-chrome-muted min-[420px]:block xl:hidden 2xl:block 2xl:text-xs">
        {t("heroTagline")}
      </span>
    </Link>
  );

  return (
    <>
      {/* Glass blur is ALSO in Tailwind classes (not only .rpl-glass in
          globals.css): a stale globals.css deploy must not be able to
          kill the header blur again (Pack 18 live check). */}
      <header className="rpl-glass bg-chrome/90 backdrop-blur-[26px] backdrop-saturate-[170%] sticky top-0 z-40 border-b border-chrome-border text-chrome-foreground">
        <div className="rpl-accent-rule" aria-hidden />
        <div className="rpl-container flex h-16 items-center gap-2 sm:gap-3">
          <button
            type="button"
            className="rpl-icon-btn border border-chrome-border bg-chrome-hover/60 hover:bg-chrome-hover xl:hidden"
            onClick={() => setOpen(true)}
            aria-expanded={open}
            aria-label={t("menu")}
          >
            <RplIcon name="menu" size={22} />
          </button>

          {brand}

          {/* Inline nav — only where it fits without squeezing. */}
          <nav
            className="mx-auto hidden shrink-0 items-center gap-0.5 xl:flex 2xl:gap-1"
            aria-label="Public"
          >
            {NAV_LINKS.map((link) => {
              const active = isActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`group relative flex min-h-11 shrink-0 items-center whitespace-nowrap px-2 text-[13px] font-semibold transition-colors 2xl:px-3 2xl:text-sm ${
                    active
                      ? "text-crimson-600 dark:text-gold-400"
                      : "text-chrome-muted hover:text-chrome-foreground"
                  }`}
                >
                  <span className="relative">{t(link.key)}</span>
                  {active ? (
                    <motion.span
                      layoutId="rpl-public-nav-underline"
                      transition={springIndicator}
                      className="absolute inset-x-2 bottom-1.5 h-[3px] rounded-full bg-gradient-to-r from-crimson-600 to-gold-500 dark:to-gold-400 2xl:inset-x-3"
                      aria-hidden
                    />
                  ) : (
                    <span
                      className="absolute inset-x-2 bottom-1.5 h-[3px] origin-left scale-x-0 rounded-full bg-crimson-600/35 transition-transform duration-200 group-hover:scale-x-100 dark:bg-gold-400/40 2xl:inset-x-3"
                      aria-hidden
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right: install + toggles (signed-out) + avatar / auth */}
          <div className="ml-auto flex shrink-0 items-center gap-1.5 xl:ml-0">
            {/* Header-এ Install শুধু icon — label নিলে জায়গা ধরে না */}
            <span className="shrink-0 [&>button]:h-11 [&>button]:w-11 [&>button]:justify-center [&>button]:px-0 [&_.install-label]:hidden!">
              <InstallAppButton />
            </span>
            {!sessionPending && !user && (
              <div className="hidden shrink-0 items-center gap-1 md:flex">
                {/* Compact toggles so the header never squeezes */}
                <span className="shrink-0 [&_button]:min-h-9 [&_button]:px-1.5 [&_button]:text-[11px] [&_.rpl-icon]:hidden!">
                  <LanguageToggle />
                </span>
                <span className="shrink-0 [&_button]:h-11 [&_button]:w-11 [&_button]:justify-center [&_button]:gap-0 [&_button]:px-0 [&_button]:text-[0px]">
                  <ThemeToggle />
                </span>
              </div>
            )}
            {sessionPending ? (
              <span
                className="rpl-skeleton block h-10 w-10 shrink-0 rounded-xl"
                aria-hidden
              />
            ) : user ? (
              avatar
            ) : (
              <>
                <Link
                  href="/login"
                  className="rpl-btn rpl-btn-outline hidden px-3.5 md:inline-flex"
                >
                  {t("signIn")}
                </Link>
                <Link
                  href="/register"
                  className="rpl-btn rpl-btn-gold hidden px-3.5 md:inline-flex"
                >
                  {t("register")}
                </Link>
                <Link
                  href="/login"
                  className="rpl-btn rpl-btn-outline px-3.5 md:hidden"
                >
                  {t("signIn")}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Mobile / tablet bottom navigation (<1280px) */}
      <nav
        className="rpl-bottom-nav rpl-glass bg-chrome/90 backdrop-blur-[26px] backdrop-saturate-[170%] grid grid-cols-5 xl:hidden"
        aria-label="Public"
      >
        {bottomLinks.map((link) => {
          const active = isActive(link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={`rpl-bottom-nav-item ${
                active ? "font-bold text-crimson-600 dark:text-gold-400" : ""
              }`}
            >
              {active && (
                <motion.span
                  key={`${lang}-${pathname}`}
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={springIndicator}
                  className="absolute inset-x-3 top-1.5 h-8 rounded-full bg-crimson-600/10 dark:bg-gold-400/15"
                  aria-hidden
                />
              )}
              <span className="relative">
                <RplIcon name={link.icon} size={22} />
              </span>
              <span className="rpl-bottom-nav-label relative">
                {t(link.key)}
              </span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={open}
          className={`rpl-bottom-nav-item ${
            moreActive || open
              ? "font-bold text-crimson-600 dark:text-gold-400"
              : ""
          }`}
        >
          {moreActive && (
            <motion.span
              key={`${lang}-${pathname}`}
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={springIndicator}
              className="absolute inset-x-3 top-1.5 h-8 rounded-full bg-crimson-600/10 dark:bg-gold-400/15"
              aria-hidden
            />
          )}
          <span className="relative">
            <RplIcon name="menu" size={22} />
          </span>
          <span className="rpl-bottom-nav-label relative">{t("more")}</span>
        </button>
      </nav>

      {/* Drawer — every public link + toggles/auth, below 1280px */}
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 xl:hidden">
            <motion.div
              variants={overlayFade}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="absolute inset-0 bg-black/55"
              onClick={() => setOpen(false)}
              aria-hidden
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={t("menu")}
              variants={drawerIn}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="absolute inset-y-0 left-0 flex w-[86vw] max-w-sm flex-col border-r border-chrome-border bg-chrome text-chrome-foreground shadow-[var(--shadow-pop)]"
            >
              <div className="rpl-accent-rule shrink-0" aria-hidden />
              <div className="flex shrink-0 items-center justify-between gap-3 px-4 py-3">
                {brand}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rpl-icon-btn border border-chrome-border hover:bg-chrome-hover"
                  aria-label={t("cancel")}
                >
                  <RplIcon name="close" size={20} />
                </button>
              </div>
              <nav
                className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-2"
                aria-label="Public mobile"
              >
                {NAV_LINKS.map((link) => {
                  const active = isActive(link.href);
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      className={`flex min-h-12 items-center gap-3 rounded-2xl px-3.5 text-[15px] font-semibold transition ${
                        active
                          ? "bg-crimson-600 text-white shadow-[0_8px_20px_rgb(217_30_42/0.3)]"
                          : "text-chrome-muted hover:bg-chrome-hover hover:text-chrome-foreground"
                      }`}
                    >
                      <RplIcon name={link.icon} size={20} />
                      <span className="whitespace-nowrap">{t(link.key)}</span>
                    </Link>
                  );
                })}
                {user && (
                  <Link
                    href={dashboardHref}
                    onClick={() => setOpen(false)}
                    className="flex min-h-12 items-center gap-3 rounded-2xl px-3.5 text-[15px] font-semibold text-chrome-muted transition hover:bg-chrome-hover hover:text-chrome-foreground"
                  >
                    <RplIcon name="dashboard" size={20} />
                    <span className="whitespace-nowrap">{t("dashboard")}</span>
                  </Link>
                )}
              </nav>
              <div className="shrink-0 space-y-3 border-t border-chrome-border px-4 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                <div className="flex flex-wrap items-center gap-2">
                  <LanguageToggle />
                  <ThemeToggle />
                </div>
                {!user && !sessionPending && (
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/login"
                      className="rpl-btn rpl-btn-outline"
                      onClick={() => setOpen(false)}
                    >
                      {t("signIn")}
                    </Link>
                    <Link
                      href="/register"
                      className="rpl-btn rpl-btn-gold"
                      onClick={() => setOpen(false)}
                    >
                      {t("register")}
                    </Link>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

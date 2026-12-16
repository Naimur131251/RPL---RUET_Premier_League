"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import RoleSwitcher from "./RoleSwitcher";
import NotificationBell from "./NotificationBell";
import ChatUnreadBadge from "@/components/chat/ChatUnreadBadge";
import FloatingChat from "@/components/chat/FloatingChat";
import InstallPrompt from "@/components/InstallPrompt";
import SignOutButton from "@/components/auth/SignOutButton";
import ThemeToggle from "@/components/theme/ThemeToggle";
import LanguageToggle from "@/components/language/LanguageToggle";
import RplIcon, { type RplIconName } from "@/components/icons/RplIcon";
import {
  overlayFade,
  sheetUp,
  springIndicator,
} from "@/components/motion/motion";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import { roleLabel, type Role } from "@/lib/roles";
import { ensurePushSubscription } from "@/lib/push-api";

/**
 * Dashboard shell for all four role areas (foundation redesign,
 * DESIGN-SPEC.md §6). Presentation only — nav items, permissions,
 * role switcher, notification bell, chat unread badges, floating
 * chat, install banner and sign-out behaviour are unchanged.
 *
 * Desktop (≥1024px): fixed sidebar with the role's full navigation,
 * user card, role switcher, language/theme toggles and sign out.
 * Mobile/tablet: slim top bar, 5-item bottom navigation (4 key items
 * + More) and a bottom sheet listing **all** nav items plus role
 * switcher, toggles and sign out — no navigation access is lost.
 * The shell is presentational: the server-side role guard runs in
 * DashboardLayout before this renders, and every API call is
 * re-checked by Express. Children get a TanStack Query client.
 */

export type DashboardRole = "admin" | "captain" | "player" | "moderator";

interface NavItem {
  href: string;
  labelKey: MessageKey;
  icon: RplIconName;
  /** The chat item carries a live unread-count badge. */
  badge?: "chat";
}

const CAPTAIN_NAV: NavItem[] = [
  { href: "/captain", labelKey: "dashboard", icon: "dashboard" },
  { href: "/captain/team", labelKey: "myTeam", icon: "shield" },
  { href: "/captain/squad", labelKey: "teamSquad", icon: "users" },
  { href: "/captain/tournaments", labelKey: "tournaments", icon: "trophy" },
  { href: "/captain/matches", labelKey: "matches", icon: "calendar" },
  { href: "/captain/results", labelKey: "results", icon: "results" },
  { href: "/captain/standings", labelKey: "standings", icon: "standings" },
  {
    href: "/captain/announcements",
    labelKey: "announcements",
    icon: "megaphone",
  },
  { href: "/captain/notifications", labelKey: "notifications", icon: "bell" },
  {
    href: "/captain/chat",
    labelKey: "chat",
    icon: "chat",
    badge: "chat",
  },
  { href: "/captain/profile", labelKey: "profile", icon: "user" },
  { href: "/captain/settings", labelKey: "settings", icon: "settings" },
];

const PLAYER_NAV: NavItem[] = [
  { href: "/player", labelKey: "dashboard", icon: "dashboard" },
  { href: "/player/profile", labelKey: "profile", icon: "user" },
  { href: "/player/team", labelKey: "myTeam", icon: "shield" },
  { href: "/player/tournaments", labelKey: "tournaments", icon: "trophy" },
  { href: "/player/matches", labelKey: "matches", icon: "calendar" },
  { href: "/player/results", labelKey: "results", icon: "results" },
  { href: "/player/standings", labelKey: "standings", icon: "standings" },
  {
    href: "/player/announcements",
    labelKey: "announcements",
    icon: "megaphone",
  },
  { href: "/player/notifications", labelKey: "notifications", icon: "bell" },
  {
    href: "/player/chat",
    labelKey: "chat",
    icon: "chat",
    badge: "chat",
  },
  { href: "/player/settings", labelKey: "settings", icon: "settings" },
];

const ADMIN_NAV: NavItem[] = [
  { href: "/admin", labelKey: "overview", icon: "dashboard" },
  { href: "/admin/teams", labelKey: "teamManagement", icon: "shield" },
  { href: "/admin/players", labelKey: "playerManagement", icon: "users" },
  {
    href: "/admin/tournaments",
    labelKey: "tournamentManagement",
    icon: "trophy",
  },
  { href: "/admin/approvals", labelKey: "approvals", icon: "results" },
  { href: "/admin/matches", labelKey: "matchManagement", icon: "calendar" },
  { href: "/admin/results", labelKey: "resultsStandings", icon: "standings" },
  { href: "/admin/announcements", labelKey: "announcements", icon: "megaphone" },
  { href: "/admin/notifications", labelKey: "notifications", icon: "bell" },
  {
    href: "/admin/chat",
    labelKey: "chat",
    icon: "chat",
    badge: "chat",
  },
  { href: "/admin/moderation", labelKey: "reportsModeration", icon: "flag" },
  { href: "/admin/activity-logs", labelKey: "activityLogs", icon: "history" },
  { href: "/admin/settings", labelKey: "systemSettings", icon: "settings" },
  { href: "/admin/profile", labelKey: "profile", icon: "user" },
];

const MODERATOR_NAV: NavItem[] = [
  { href: "/moderator", labelKey: "dashboard", icon: "dashboard" },
  {
    href: "/moderator/matches",
    labelKey: "assignedMatches",
    icon: "calendar",
  },
  { href: "/moderator/live", labelKey: "liveScoring", icon: "radio" },
  {
    href: "/moderator/matches/manage",
    labelKey: "matchManagement",
    icon: "clipboard",
  },
  { href: "/moderator/results", labelKey: "results", icon: "results" },
  { href: "/moderator/reports", labelKey: "reports", icon: "flag" },
  {
    href: "/moderator/announcements",
    labelKey: "announcements",
    icon: "megaphone",
  },
  {
    href: "/moderator/notifications",
    labelKey: "notifications",
    icon: "bell",
  },
  { href: "/moderator/profile", labelKey: "profile", icon: "user" },
  { href: "/moderator/settings", labelKey: "settings", icon: "settings" },
];

const NAV_BY_ROLE: Record<DashboardRole, NavItem[]> = {
  admin: ADMIN_NAV,
  captain: CAPTAIN_NAV,
  player: PLAYER_NAV,
  moderator: MODERATOR_NAV,
};

/** The 5 mobile bottom-nav targets (the 5th is the "More" sheet). */
const BOTTOM_HREFS: Record<DashboardRole, string[]> = {
  admin: ["/admin", "/admin/matches", "/admin/tournaments", "/admin/teams"],
  captain: [
    "/captain",
    "/captain/team",
    "/captain/matches",
    "/captain/tournaments",
  ],
  player: ["/player", "/player/team", "/player/matches", "/player/tournaments"],
  moderator: [
    "/moderator",
    "/moderator/matches",
    "/moderator/live",
    "/moderator/results",
  ],
};

const BOTTOM_ICONS: Record<DashboardRole, RplIconName[]> = {
  admin: ["home", "calendar", "trophy", "shield"],
  captain: ["home", "shield", "calendar", "trophy"],
  player: ["home", "shield", "calendar", "trophy"],
  moderator: ["home", "calendar", "radio", "results"],
};

function isActive(
  pathname: string,
  href: string,
  base: string,
  allHrefs: string[] = [],
): boolean {
  if (pathname === href) return true;
  if (href === base || !pathname.startsWith(`${href}/`)) return false;
  // Sub-routes (e.g. /captain/tournaments/<id>) highlight their section,
  // but when nav items nest (/moderator/matches vs
  // /moderator/matches/manage) only the LONGEST matching item lights
  // up, never both.
  return !allHrefs.some(
    (other) =>
      other.length > href.length &&
      (pathname === other || pathname.startsWith(`${other}/`)),
  );
}

export default function DashboardShell({
  role,
  userName,
  userId,
  roles,
  children,
}: {
  role: DashboardRole;
  userName: string;
  /** Session user id — the bell joins socket room user:<id>. */
  userId?: string | null;
  roles: string[];
  children: ReactNode;
}) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            staleTime: 30_000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <ShellInner role={role} userName={userName} userId={userId} roles={roles}>
        {children}
      </ShellInner>
    </QueryClientProvider>
  );
}

function ShellInner({
  role,
  userName,
  userId,
  roles,
  children,
}: {
  role: DashboardRole;
  userName: string;
  userId?: string | null;
  roles: string[];
  children: ReactNode;
}) {
  const { t, lang } = useLanguage();
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);

  // Keep this browser's Web Push subscription alive after login —
  // silent and best-effort; it only acts when notification permission
  // was already granted (see lib/push-api.ts).
  useEffect(() => {
    void ensurePushSubscription();
  }, []);

  // More sheet: Escape closes, scroll locks, route change closes.
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setMoreOpen(false);
  }
  useEffect(() => {
    if (!moreOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setMoreOpen(false);
    }
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [moreOpen]);

  const base = `/${role}`;
  const nav = NAV_BY_ROLE[role];
  const bottomHrefs = BOTTOM_HREFS[role];
  const bottomItems = bottomHrefs
    .map((href, i) => {
      const item = nav.find((n) => n.href === href);
      return item ? { ...item, icon: BOTTOM_ICONS[role][i] } : null;
    })
    .filter((x): x is NavItem => x !== null);
  const moreActive = nav.some(
    (item) =>
      !bottomHrefs.includes(item.href) &&
      isActive(pathname, item.href, base, nav.map((n) => n.href)),
  );

  const initials = userName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? "")
    .join("")
    .toUpperCase();

  const allHrefs = nav.map((n) => n.href);
  const navLink = (item: NavItem, onClick?: () => void) => {
    const active = isActive(pathname, item.href, base, allHrefs);
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onClick}
        aria-current={active ? "page" : undefined}
        className={`relative flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2 text-sm transition ${
          active
            ? "font-bold text-navy-950"
            : "font-medium text-chrome-muted hover:bg-chrome-hover hover:text-chrome-foreground"
        }`}
      >
        {active && (
          <motion.span
            key={`${lang}-${pathname}`}
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={springIndicator}
            className="absolute inset-0 rounded-xl bg-gold-400 shadow-[0_8px_20px_rgb(250_204_21/0.25)]"
            aria-hidden
          />
        )}
        <span className="relative shrink-0">
          <RplIcon name={item.icon} size={20} />
        </span>
        <span className="relative min-w-0 truncate">{t(item.labelKey)}</span>
        {item.badge === "chat" && (
          <span className="relative ml-auto shrink-0">
            <ChatUnreadBadge />
          </span>
        )}
      </Link>
    );
  };

  const sheetLink = (item: NavItem) => {
    const active = isActive(pathname, item.href, base, allHrefs);
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setMoreOpen(false)}
        aria-current={active ? "page" : undefined}
        className={`relative flex min-h-12 items-center gap-2.5 rounded-2xl border px-3 py-2 text-sm transition ${
          active
            ? "border-gold-400 bg-gold-400 font-bold text-navy-950"
            : "border-chrome-border font-medium text-chrome-muted hover:bg-chrome-hover hover:text-chrome-foreground"
        }`}
      >
        <span className="shrink-0">
          <RplIcon name={item.icon} size={20} />
        </span>
        <span className="min-w-0 truncate">{t(item.labelKey)}</span>
        {item.badge === "chat" && (
          <span className="ml-auto shrink-0">
            <ChatUnreadBadge />
          </span>
        )}
      </Link>
    );
  };

  const toggleRows = (
    <div className="space-y-1">
      <div className="flex min-h-11 items-center justify-between gap-2">
        <span className="text-sm font-medium">{t("language")}</span>
        <LanguageToggle />
      </div>
      <div className="flex min-h-11 items-center justify-between gap-2">
        <span className="text-sm font-medium">{t("theme")}</span>
        <ThemeToggle />
      </div>
    </div>
  );

  return (
    <div className="flex min-h-full flex-1">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col overflow-y-auto border-r border-chrome-border bg-chrome text-chrome-foreground lg:flex xl:w-72">
        <div className="rpl-accent-rule shrink-0" aria-hidden />
        <div className="shrink-0 border-b border-chrome-border px-5 pb-4 pt-4">
          <div className="flex items-start justify-between gap-2">
            <Link href="/" className="min-w-0 flex-1">
              <div className="wrap-break-word text-base font-extrabold leading-snug text-amber-600 dark:text-gold-400">
                {t("appName")}
                <div className="text-xs font-normal text-chrome-muted">
                  RUET Premier League
                </div>
              </div>
            </Link>
            <span className="shrink-0">
              <NotificationBell role={role} userId={userId} />
            </span>
          </div>
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-chrome-border bg-chrome-hover px-3 py-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-400 text-xs font-black text-navy-950">
              {initials}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold">
                {userName}
              </span>
              <span className="block truncate text-xs text-chrome-muted">
                {roleLabel(role as Role, lang)}
              </span>
            </span>
          </div>
        </div>
        <nav
          className="shrink-0 space-y-1 px-3 py-4"
          aria-label={t("dashboard")}
        >
          {nav.map((item) => navLink(item))}
        </nav>
        <div className="shrink-0 space-y-3 border-t border-chrome-border px-4 py-4">
          <RoleSwitcher roles={roles} />
          {toggleRows}
          <div className="[&_button]:w-full [&_button]:justify-center">
            <SignOutButton />
          </div>
        </div>
      </aside>

      <div className="flex min-h-full min-w-0 flex-1 flex-col lg:pl-64 xl:pl-72">
        {/* Mobile / tablet top bar */}
        {/* Self-contained glass blur — see PublicHeader note. */}
        <header className="rpl-glass bg-chrome/90 backdrop-blur-[26px] backdrop-saturate-170 sticky top-0 z-20 border-b border-chrome-border text-chrome-foreground lg:hidden">
          <div className="rpl-accent-rule" aria-hidden />
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
            <Link
              href="/"
              className="min-w-0 truncate text-sm font-extrabold text-amber-600 dark:text-gold-400"
            >
              {t("appName")}{" "}
              <span className="text-xs font-normal text-chrome-muted">
                RUET Premier League
              </span>
            </Link>
            <div className="flex shrink-0 items-center gap-1.5">
              <NotificationBell role={role} userId={userId} />
              <Link
                href={`/${role}/profile`}
                aria-label={t("profile")}
                className="flex h-11 w-11 items-center justify-center rounded-xl transition active:scale-95"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold-400 text-xs font-black text-navy-950">
                  {initials}
                </span>
              </Link>
            </div>
          </div>
        </header>

        <main className="rpl-dash-container rpl-page rpl-clear-bottom-nav flex-1 lg:pb-10">
          {children}
        </main>

        {/* PWA install banner (dashboards only). */}
        <InstallPrompt />

        {/* Mobile / tablet bottom navigation */}
        <nav
          className="rpl-bottom-nav rpl-glass bg-chrome/90 backdrop-blur-[26px] backdrop-saturate-170 grid grid-cols-5 lg:hidden"
          aria-label={t("dashboard")}
        >
          {bottomItems.map((item) => {
            const active = isActive(pathname, item.href, base, allHrefs);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`rpl-bottom-nav-item ${
                  active ? "font-bold text-gold-500 dark:text-gold-400" : ""
                }`}
              >
                {active && (
                  <motion.span
                    key={`${lang}-${pathname}`}
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={springIndicator}
                    className="absolute inset-x-3 top-1.5 h-8 rounded-full bg-gold-400/20"
                    aria-hidden
                  />
                )}
                <span className="relative">
                  <RplIcon name={item.icon} size={22} />
                </span>
                <span className="rpl-bottom-nav-label relative">
                  {t(item.labelKey)}
                </span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`rpl-bottom-nav-item ${
              moreActive || moreOpen
                ? "font-bold text-gold-500 dark:text-gold-400"
                : ""
            }`}
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
          >
            {moreActive && (
              <motion.span
                key={`${lang}-${pathname}`}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={springIndicator}
                className="absolute inset-x-3 top-1.5 h-8 rounded-full bg-gold-400/20"
                aria-hidden
              />
            )}
            <span className="relative">
              <RplIcon name="menu" size={22} />
              {/* Chat unread stays visible even though chat lives in More. */}
              <span className="absolute -right-4 -top-1.5 [&>span]:ml-0">
                <ChatUnreadBadge />
              </span>
            </span>
            <span className="rpl-bottom-nav-label relative">{t("more")}</span>
          </button>
        </nav>
      </div>

      {/* Floating chat bubble — every dashboard page. */}
      <FloatingChat />

      {/* Mobile "More" bottom sheet — ALL nav items, nothing lost. */}
      <AnimatePresence>
        {moreOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              variants={overlayFade}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="absolute inset-0 bg-black/55"
              onClick={() => setMoreOpen(false)}
              aria-hidden
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={t("more")}
              variants={sheetUp}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="absolute inset-x-0 bottom-0 max-h-[86dvh] overflow-y-auto rounded-t-3xl border-t border-chrome-border bg-chrome px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-3 text-chrome-foreground shadow-(--shadow-pop)"
            >
              <div
                className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-chrome-border"
                aria-hidden
              />
              <div className="mb-4 flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-400 text-xs font-black text-navy-950">
                    {initials}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold">
                      {userName}
                    </span>
                    <span className="block truncate text-xs text-chrome-muted">
                      {roleLabel(role as Role, lang)}
                    </span>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  className="rpl-icon-btn border border-chrome-border hover:bg-chrome-hover"
                  aria-label={t("cancel")}
                >
                  <RplIcon name="close" size={20} />
                </button>
              </div>
              <nav
                className="grid grid-cols-2 gap-2 sm:grid-cols-3"
                aria-label={t("more")}
              >
                {nav.map((item) => sheetLink(item))}
              </nav>
              <div className="mt-5 space-y-3 border-t border-chrome-border pt-4">
                <RoleSwitcher roles={roles} />
                {toggleRows}
                <div className="[&_button]:w-full [&_button]:justify-center">
                  <SignOutButton />
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

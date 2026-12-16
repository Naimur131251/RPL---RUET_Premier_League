"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  BarChart3,
  Bell,
  CalendarDays,
  ClipboardList,
  Flag,
  History,
  Home,
  LayoutDashboard,
  ListChecks,
  Megaphone,
  Menu,
  MessageCircle,
  Radio,
  Settings,
  Shield,
  Trophy,
  User,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import RoleSwitcher from "./RoleSwitcher";
import NotificationBell from "./NotificationBell";
import ChatUnreadBadge from "@/components/chat/ChatUnreadBadge";
import FloatingChat from "@/components/chat/FloatingChat";
import InstallPrompt from "@/components/InstallPrompt";
import SignOutButton from "@/components/auth/SignOutButton";
import ThemeToggle from "@/components/theme/ThemeToggle";
import LanguageToggle from "@/components/language/LanguageToggle";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import { roleLabel, type Role } from "@/lib/roles";
import { ensurePushSubscription } from "@/lib/push-api";

/**
 * Dashboard shell (Phase 7, extended for Admin in Phase 8 and the
 * full Moderator panel in Phase 10) for all four role areas.
 *
 * Desktop: a fixed sidebar with the role's full navigation (plan
 * section 6), the role switcher and sign out. Mobile: a slim top bar,
 * a 5-item bottom navigation (Captain/Player: Home / Team / Matches /
 * Tournaments / More; Admin: Home / Matches / Tournaments / Teams /
 * More; Moderator: Home / Matches / Live / Results / More) and a
 * "More" panel with the remaining items — the desktop sidebar is
 * never just shrunk onto a phone.
 *
 * The shell is presentational: the server-side role guard runs in
 * DashboardLayout (lib/require-role.ts) before this renders, and every
 * API call is re-checked by Express (verifyJWT -> requireRole).
 * Children get a TanStack Query client, like PublicShell provides.
 */

export type DashboardRole = "admin" | "captain" | "player" | "moderator";

interface NavItem {
  href: string;
  labelKey: MessageKey;
  icon: LucideIcon;
  /** Round 4: the chat item carries a live unread-count badge. */
  badge?: "chat";
}

const CAPTAIN_NAV: NavItem[] = [
  { href: "/captain", labelKey: "dashboard", icon: LayoutDashboard },
  { href: "/captain/team", labelKey: "myTeam", icon: Shield },
  { href: "/captain/squad", labelKey: "teamSquad", icon: Users },
  { href: "/captain/tournaments", labelKey: "tournaments", icon: Trophy },
  { href: "/captain/matches", labelKey: "matches", icon: CalendarDays },
  { href: "/captain/results", labelKey: "results", icon: ListChecks },
  { href: "/captain/standings", labelKey: "standings", icon: BarChart3 },
  {
    href: "/captain/announcements",
    labelKey: "announcements",
    icon: Megaphone,
  },
  { href: "/captain/notifications", labelKey: "notifications", icon: Bell },
  {
    href: "/captain/chat",
    labelKey: "chat",
    icon: MessageCircle,
    badge: "chat",
  },
  { href: "/captain/profile", labelKey: "profile", icon: User },
  { href: "/captain/settings", labelKey: "settings", icon: Settings },
];

const PLAYER_NAV: NavItem[] = [
  { href: "/player", labelKey: "dashboard", icon: LayoutDashboard },
  { href: "/player/profile", labelKey: "profile", icon: User },
  { href: "/player/team", labelKey: "myTeam", icon: Shield },
  { href: "/player/tournaments", labelKey: "tournaments", icon: Trophy },
  { href: "/player/matches", labelKey: "matches", icon: CalendarDays },
  { href: "/player/results", labelKey: "results", icon: ListChecks },
  { href: "/player/standings", labelKey: "standings", icon: BarChart3 },
  { href: "/player/announcements", labelKey: "announcements", icon: Megaphone },
  { href: "/player/notifications", labelKey: "notifications", icon: Bell },
  {
    href: "/player/chat",
    labelKey: "chat",
    icon: MessageCircle,
    badge: "chat",
  },
  { href: "/player/settings", labelKey: "settings", icon: Settings },
];

const ADMIN_NAV: NavItem[] = [
  { href: "/admin", labelKey: "overview", icon: LayoutDashboard },
  { href: "/admin/teams", labelKey: "teamManagement", icon: Shield },
  { href: "/admin/players", labelKey: "playerManagement", icon: Users },
  {
    href: "/admin/tournaments",
    labelKey: "tournamentManagement",
    icon: Trophy,
  },
  // Modification Round 2: the approval queue for captain-created
  // teams and captain squad requests.
  { href: "/admin/approvals", labelKey: "approvals", icon: ListChecks },
  { href: "/admin/matches", labelKey: "matchManagement", icon: CalendarDays },
  { href: "/admin/results", labelKey: "resultsStandings", icon: BarChart3 },
  { href: "/admin/announcements", labelKey: "announcements", icon: Megaphone },
  // Phase 11 addition: admins are the main recipients of
  // application/result alerts, so the bell's page joins the admin
  // nav too (the original plan nav did not list it).
  { href: "/admin/notifications", labelKey: "notifications", icon: Bell },
  {
    href: "/admin/chat",
    labelKey: "chat",
    icon: MessageCircle,
    badge: "chat",
  },
  { href: "/admin/moderation", labelKey: "reportsModeration", icon: Flag },
  { href: "/admin/activity-logs", labelKey: "activityLogs", icon: History },
  { href: "/admin/settings", labelKey: "systemSettings", icon: Settings },
  { href: "/admin/profile", labelKey: "profile", icon: User },
];

/**
 * Phase 10 moderator nav — the full panel: dashboard, assigned
 * matches, live scoring, match management, results, reports,
 * announcements, notifications (Phase 11 placeholder), profile,
 * settings. Mobile bottom nav: Home / Matches / Live / Results /
 * More.
 */
const MODERATOR_NAV: NavItem[] = [
  { href: "/moderator", labelKey: "dashboard", icon: LayoutDashboard },
  {
    href: "/moderator/matches",
    labelKey: "assignedMatches",
    icon: CalendarDays,
  },
  { href: "/moderator/live", labelKey: "liveScoring", icon: Radio },
  {
    href: "/moderator/matches/manage",
    labelKey: "matchManagement",
    icon: ClipboardList,
  },
  { href: "/moderator/results", labelKey: "results", icon: ListChecks },
  { href: "/moderator/reports", labelKey: "reports", icon: Flag },
  {
    href: "/moderator/announcements",
    labelKey: "announcements",
    icon: Megaphone,
  },
  { href: "/moderator/notifications", labelKey: "notifications", icon: Bell },
  { href: "/moderator/profile", labelKey: "profile", icon: User },
  { href: "/moderator/settings", labelKey: "settings", icon: Settings },
];

const NAV_BY_ROLE: Record<DashboardRole, NavItem[]> = {
  admin: ADMIN_NAV,
  captain: CAPTAIN_NAV,
  player: PLAYER_NAV,
  moderator: MODERATOR_NAV,
};

/** The 5 mobile bottom-nav targets (the 5th is the "More" panel). */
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

const BOTTOM_ICONS: Record<DashboardRole, LucideIcon[]> = {
  admin: [Home, CalendarDays, Trophy, Shield],
  captain: [Home, Shield, CalendarDays, Trophy],
  player: [Home, Shield, CalendarDays, Trophy],
  moderator: [Home, CalendarDays, Radio, ListChecks],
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
  /** Session user id — the Phase 11 bell joins socket room user:<id>. */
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

  // Pack 9: keep this browser's Web Push subscription alive after
  // login — silent and best-effort; it only acts when notification
  // permission was already granted (see lib/push-api.ts).
  useEffect(() => {
    void ensurePushSubscription();
  }, []);
  const base = `/${role}`;
  const nav = NAV_BY_ROLE[role];
  const bottomHrefs = BOTTOM_HREFS[role];
  const bottomItems = bottomHrefs
    .map((href, i) => {
      const item = nav.find((n) => n.href === href);
      return item ? { ...item, icon: BOTTOM_ICONS[role][i] } : null;
    })
    .filter((x): x is NavItem => x !== null);
  const moreItems = nav.filter((item) => !bottomHrefs.includes(item.href));

  const allHrefs = nav.map((n) => n.href);
  const navLink = (item: NavItem, onClick?: () => void) => {
    const active = isActive(pathname, item.href, base, allHrefs);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onClick}
        aria-current={active ? "page" : undefined}
        className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
          active
            ? "bg-gold-400 font-semibold text-navy-950"
            : "text-chrome-muted hover:bg-chrome-hover hover:text-chrome-foreground"
        }`}
      >
        <Icon className="h-4.5 w-4.5 shrink-0" aria-hidden />
        {t(item.labelKey)}
        {item.badge === "chat" && <ChatUnreadBadge />}
      </Link>
    );
  };

  return (
    <div className="flex min-h-full flex-1">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-chrome-border bg-chrome text-chrome-foreground md:flex">
        <div className="border-b border-chrome-border px-5 py-5">
          <div className="flex items-start justify-between gap-2">
            {/* এখানেও <p> এর বদলে <div> ব্যবহার করুন */}
            <Link href="/">
              <div className="text-base font-extrabold leading-tight text-amber-600 dark:text-gold-400">
                {t("appName")}
                <div className="font-normal text-xs">
                  RUET Premier League
                </div>  
              </div>
            </Link>
            <NotificationBell role={role} userId={userId} />
          </div>

          <p className="mt-1.5 text-sm text-chrome-muted">
            {userName} · {roleLabel(role as Role, lang)}
          </p>
        </div>
        <nav
          className="flex-1 space-y-1 overflow-y-auto px-3 py-4"
          aria-label={t("dashboard")}
        >
          {nav.map((item) => navLink(item))}
        </nav>
        <div className="space-y-3 border-t border-chrome-border px-4 py-4">
          <RoleSwitcher roles={roles} />
          <SignOutButton />
        </div>
      </aside>

      <div className="flex min-h-full min-w-0 flex-1 flex-col md:pl-64">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-chrome-border bg-chrome px-4 py-3 text-chrome-foreground md:hidden">
          <p className="truncate text-sm font-extrabold text-amber-600 dark:text-gold-400">
            <Link href="/">
              {t("appName")} -{" "}
              <span className="font-normal text-xs">RUET Premier League</span>
            </Link>
          </p>
          <div className="flex items-center gap-1">
            <NotificationBell role={role} userId={userId} />
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-24 sm:px-6 md:pb-10">
          {children}
        </main>

        {/* Phase 11: PWA install banner (dashboards only). */}
        <InstallPrompt />

        {/* Mobile bottom navigation */}
        <nav
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-chrome-border bg-chrome text-chrome-foreground md:hidden"
          aria-label={t("dashboard")}
        >
          {bottomItems.map((item) => {
            const active = isActive(pathname, item.href, base, allHrefs);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-1 px-1 py-2.5 text-[11px] font-medium transition-colors ${
                  active
                    ? "font-semibold text-amber-600 dark:text-gold-400"
                    : "text-chrome-muted hover:text-chrome-foreground"
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden />
                <span className="max-w-full truncate">{t(item.labelKey)}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="flex flex-col items-center gap-1 px-1 py-2.5 text-[11px] font-medium text-chrome-muted transition-colors hover:text-chrome-foreground"
            aria-haspopup="dialog"
          >
            <Menu className="h-5 w-5" aria-hidden />
            <span>{t("more")}</span>
          </button>
        </nav>
      </div>

      {/* Round 4 follow-up: floating chat bubble — every dashboard page. */}
      <FloatingChat />

      {/* Mobile "More" panel */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end bg-black/60 backdrop-blur-[1px] md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={t("more")}
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="max-h-[80vh] w-full overflow-y-auto rounded-t-3xl border-t border-chrome-border bg-chrome px-5 pb-8 pt-4 text-chrome-foreground shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-bold text-amber-600 dark:text-gold-400">
                {userName} · {roleLabel(role as Role, lang)}
              </p>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="rounded-full border border-chrome-border p-1.5 text-chrome-foreground hover:bg-black/5 dark:hover:bg-white/10"
                aria-label={t("cancel")}
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <nav className="grid grid-cols-2 gap-1.5" aria-label={t("more")}>
              {moreItems.map((item) => navLink(item, () => setMoreOpen(false)))}
            </nav>
            <div className="mt-4 space-y-3 border-t border-chrome-border pt-4">
              <RoleSwitcher roles={roles} />
              <div className="grid grid-cols-2 gap-3">
                <div className="flex justify-center [&_button]:text-chrome-foreground [&_div]:border-chrome-border [&_div]:bg-slate-200/70 dark:[&_div]:bg-slate-800">
                  <ThemeToggle />
                </div>
                <div className="flex justify-center [&_div]:border-chrome-border">
                  <LanguageToggle />
                </div>
                <div className="col-span-2">
                  <SignOutButton />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ALL_ROLES,
  dashboardPathForRole,
  hasRole,
  type Role,
} from "@/lib/roles";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";

const DASHBOARD_LABEL_KEYS: Record<Role, MessageKey> = {
  admin: "adminDashboard",
  captain: "captainDashboard",
  player: "playerDashboard",
  moderator: "moderatorDashboard",
};

/**
 * Role switcher (Phase 4): one link per dashboard the user may open,
 * filtered by their roles array. A user who is Player + Captain sees
 * both; the current dashboard is highlighted. The server-side guard
 * on each page still decides — this is navigation, not security.
 */
export default function RoleSwitcher({ roles }: { roles: string[] }) {
  const { t } = useLanguage();
  const pathname = usePathname();
  const visible = ALL_ROLES.filter((role) => hasRole({ roles }, role));

  if (visible.length === 0) return null;

  return (
    <nav
      className="flex flex-wrap items-center gap-2"
      aria-label={t("dashboard")}
    >
      {visible.map((role) => {
        const href = dashboardPathForRole(role);
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={role}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full px-4 text-sm font-semibold transition active:scale-95 ${
              active
                ? "bg-gold-400 text-navy-950"
                : "border border-chrome-border bg-chrome-hover text-chrome-foreground hover:text-chrome-foreground"
            }`}
          >
            {t(DASHBOARD_LABEL_KEYS[role])}
          </Link>
        );
      })}
    </nav>
  );
}

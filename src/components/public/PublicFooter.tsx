"use client";

import Link from "next/link";
import { NIcon } from "niconhub";
import { FaFacebookF } from "react-icons/fa6";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import RplIcon from "@/components/icons/RplIcon";

const QUICK_LINKS: { href: string; key: MessageKey }[] = [
  { href: "/tournaments", key: "tournaments" },
  { href: "/teams", key: "teams" },
  { href: "/matches", key: "matches" },
  { href: "/standings", key: "standings" },
  { href: "/leaderboards", key: "leaderboards" as MessageKey },
  { href: "/announcements", key: "news" },
  { href: "/about", key: "about" },
];

const DASHBOARD_LINKS: { href: string; key: MessageKey }[] = [
  { href: "/player", key: "playerDashboard" },
  { href: "/captain", key: "captainDashboard" },
  { href: "/admin", key: "adminDashboard" },
  { href: "/moderator", key: "moderatorDashboard" },
  { href: "/settings", key: "settings" },
];

export default function PublicFooter() {
  const { t } = useLanguage();

  const linkClass =
    "inline-flex min-h-11 items-center text-sm text-chrome-muted transition hover:text-crimson-600 dark:hover:text-gold-400 sm:min-h-9";
  const headingClass =
    "mb-2 text-sm font-bold text-chrome-foreground";

  return (
    <footer className="border-t border-chrome-border bg-chrome text-chrome-muted">
      <div className="rpl-accent-rule" aria-hidden />
      <div className="rpl-container grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
        {/* Brand */}
        <div className="lg:col-span-2">
          <div className="text-base font-bold leading-snug text-amber-600 dark:text-gold-400">
            {t("appName")}
            <div className="text-sm font-normal text-chrome-muted">
              RUET Premier League
            </div>
          </div>

          <p className="mt-3 max-w-md text-sm">{t("footerLine")}</p>

          {/* Social Links */}
          <div className="mt-5 flex items-center gap-3">
            <a
              href="https://www.facebook.com/groups/286189171779060"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
              className="rpl-icon-btn border border-chrome-border transition hover:-translate-y-0.5 hover:border-crimson-600 hover:bg-crimson-600 hover:text-white"
            >
              {/* Brand glyph via NIconHub (simple-icons); react-icons
                  fallback renders instantly / offline. */}
              <NIcon
                name="simple-icons:facebook"
                size={18}
                fallback={<FaFacebookF size={18} aria-hidden />}
              />
            </a>
            <a
              href="mailto:ruet.premier.league@gmail.com"
              aria-label="Email"
              className="rpl-icon-btn border border-chrome-border transition hover:-translate-y-0.5 hover:border-gold-500 hover:bg-gold-400 hover:text-navy-950"
            >
              <RplIcon name="mail" size={18} />
            </a>
          </div>
        </div>

        {/* Quick Links */}
        <nav aria-label={t("quickLinks")}>
          <p className={headingClass}>{t("quickLinks")}</p>
          <ul className="flex flex-col items-start">
            {QUICK_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={linkClass}>
                  {t(link.key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Dashboards */}
        <nav aria-label={t("yourDashboards")}>
          <p className={headingClass}>{t("yourDashboards")}</p>
          <ul className="flex flex-col items-start">
            {DASHBOARD_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={linkClass}>
                  {t(link.key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {/* Copyright — bottom padding clears the fixed mobile bottom
          nav (<1280px) incl. iOS safe-area. */}
      <div className="border-t border-chrome-border px-4 pb-[calc(1rem+3.75rem+env(safe-area-inset-bottom))] pt-4 text-center text-xs text-chrome-muted xl:pb-4">
        {t("copyright")} ❤
      </div>
    </footer>
  );
}

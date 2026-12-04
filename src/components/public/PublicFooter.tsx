"use client";

import Link from "next/link";
import { Mail } from "lucide-react";
import { FaFacebookF } from "react-icons/fa6";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";

const QUICK_LINKS: { href: string; key: MessageKey }[] = [
  { href: "/tournaments", key: "tournaments" },
  { href: "/teams", key: "teams" },
  { href: "/matches", key: "matches" },
  { href: "/standings", key: "standings" },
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

  return (
    <footer className="border-t border-slate-200/70 bg-chrome text-chrome-muted dark:border-white/10">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3 sm:px-6">
        {/* Brand */}
        <div>
          <div className="flex items-center gap-3">
            <div className="text-base font-bold text-amber-600 dark:text-gold-400">
              {t("appName")}
              <div className="text-sm font-normal">RUET Premier League</div>
            </div>
          </div>

          <p className="mt-3 text-sm text-chrome-muted">{t("footerLine")}</p>

          {/* Social Links */}
          <div className="mt-5 flex items-center gap-3">
            <a
              href="https://www.facebook.com/groups/286189171779060"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/70 transition-all hover:-translate-y-1 hover:border-blue-500 hover:bg-blue-500 hover:text-white dark:border-white/10"
            >
              <FaFacebookF />
            </a>

            <a
              href="mailto:ruet.premier.league@gmail.com"
              aria-label="Email"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/70 transition-all hover:-translate-y-1 hover:border-amber-500 hover:bg-amber-500 hover:text-white dark:border-white/10"
            >
              <Mail size={19} />
            </a>
          </div>
        </div>

        {/* Quick Links */}
        <nav aria-label={t("quickLinks")}>
          <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-chrome-foreground">
            {t("quickLinks")}
          </p>

          <ul className="space-y-2 text-sm">
            {QUICK_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="transition-colors hover:text-amber-600 dark:hover:text-gold-400"
                >
                  {t(link.key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Dashboards */}
        <nav aria-label={t("yourDashboards")}>
          <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-chrome-foreground">
            {t("yourDashboards")}
          </p>

          <ul className="space-y-2 text-sm">
            {DASHBOARD_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="transition-colors hover:text-amber-600 dark:hover:text-gold-400"
                >
                  {t(link.key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {/* Copyright */}
      <div className="border-t border-slate-200/50 py-4 text-center text-xs text-chrome-muted dark:border-white/6">
        {t("copyright")} ❤
      </div>
    </footer>
  );
}

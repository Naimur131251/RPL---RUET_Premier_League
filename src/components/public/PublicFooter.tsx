"use client";

import Link from "next/link";
import { Trophy } from "lucide-react";
import { useLanguage, type MessageKey } from "@/components/language/LanguageProvider";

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
    <footer className="bg-navy-950 text-slate-300">
      <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3 sm:px-6">
        <div>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-crimson-600 text-white">
              <Trophy className="h-5 w-5" aria-hidden />
            </span>
            <p className="text-base font-bold text-gold-400">{t("appName")}</p>
          </div>
          <p className="mt-3 text-sm text-slate-400">{t("footerLine")}</p>
        </div>
        <nav aria-label={t("quickLinks")}>
          <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-white">
            {t("quickLinks")}
          </p>
          <ul className="space-y-2 text-sm">
            {QUICK_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="transition hover:text-gold-400">
                  {t(link.key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label={t("yourDashboards")}>
          <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-white">
            {t("yourDashboards")}
          </p>
          <ul className="space-y-2 text-sm">
            {DASHBOARD_LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className="transition hover:text-gold-400">
                  {t(link.key)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="border-t border-navy-900 py-4 text-center text-xs text-slate-500">
        {t("copyright")}
      </div>
    </footer>
  );
}

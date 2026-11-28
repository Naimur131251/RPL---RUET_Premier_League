"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Trophy, X } from "lucide-react";
import { useLanguage, type MessageKey } from "@/components/language/LanguageProvider";
import ThemeToggle from "@/components/theme/ThemeToggle";
import LanguageToggle from "@/components/language/LanguageToggle";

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

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const linkClass = (href: string) =>
    `rounded-full px-3 py-1.5 text-sm font-medium transition ${
      isActive(href)
        ? "bg-crimson-600 text-white"
        : "text-slate-200 hover:bg-navy-900 hover:text-white"
    }`;

  return (
    <header className="sticky top-0 z-40 bg-navy-950 text-white shadow-lg">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-crimson-600 text-white">
            <Trophy className="h-5 w-5" aria-hidden />
          </span>
          <span className="leading-tight">
            <span className="block text-base font-bold text-gold-400">
              {t("appName")}
            </span>
            <span className="block text-xs text-slate-300">
              {t("heroTagline")}
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Public">
          {NAV_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className={linkClass(link.href)}>
              {t(link.key)}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <LanguageToggle />
          <ThemeToggle />
          <Link
            href="/login"
            className="rounded-full border border-slate-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-navy-900"
          >
            {t("signIn")}
          </Link>
          <Link
            href="/register"
            className="rounded-full bg-gold-400 px-4 py-2 text-sm font-semibold text-navy-950 transition hover:bg-gold-500"
          >
            {t("register")}
          </Link>
        </div>

        <button
          type="button"
          className="flex items-center gap-2 rounded-full border border-slate-500 px-3 py-2 text-sm font-semibold lg:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={t("menu")}
        >
          {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
          {t("menu")}
        </button>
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
          </div>
        </div>
      )}
    </header>
  );
}

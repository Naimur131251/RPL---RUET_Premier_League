"use client";

import { Code2, Shield, Trophy, User, Users } from "lucide-react";
import PublicShell from "@/components/public/PublicShell";
import { useLanguage } from "@/components/language/LanguageProvider";

export default function AboutPage() {
  const { t } = useLanguage();

  const roles = [
    { icon: Shield, text: t("aboutRoleAdmin") },
    { icon: Users, text: t("aboutRoleCaptain") },
    { icon: Trophy, text: t("aboutRoleModerator") },
    { icon: User, text: t("aboutRolePlayer") },
  ];

  return (
    <PublicShell>
      <section className="relative overflow-hidden rounded-3xl bg-linear-to-br from-navy-950 via-navy-900 to-crimson-600 px-6 py-10 text-white shadow-xl sm:px-10">
        <Trophy
          className="pointer-events-none absolute -bottom-10 -right-6 h-48 w-48 rotate-12 text-white/10"
          aria-hidden
        />
        <div className="relative">
          <p className="text-sm font-semibold uppercase tracking-widest text-gold-400">
            {t("heroTagline")}
          </p>
          <h1 className="mt-2 text-3xl font-extrabold text-gold-400 sm:text-4xl">
            {t("about")} — RPL
          </h1>
          <div className="mt-4 h-1 w-24 rounded-full bg-gold-400" />
        </div>
      </section>

      <section className="mt-8 space-y-4 rounded-2xl border border-border border-l-4 border-l-gold-400 bg-card p-6 shadow sm:p-8">
        <p className="leading-relaxed">{t("aboutBody1")}</p>
        <p className="leading-relaxed text-muted-foreground">
          {t("aboutBody2")}
        </p>
      </section>

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-bold">{t("aboutRoles")}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {roles.map((role) => (
            <div
              key={role.text}
              className="flex items-start gap-3 rounded-2xl border border-border bg-card p-5 shadow transition duration-200 hover:-translate-y-0.5 hover:shadow-lg"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-navy-900 to-navy-950 text-gold-400 ring-1 ring-white/10">
                <role.icon className="h-5 w-5" aria-hidden />
              </span>
              <p className="text-sm leading-relaxed">{role.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Developer credit — small, highlighted. */}
      <section className="mt-8">
        <div className="relative overflow-hidden rounded-2xl border border-gold-400/40 bg-card p-5 shadow">
          <div
            className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gold-400/10 blur-2xl"
            aria-hidden
          />
          <div className="relative flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-gold-400 to-gold-500 text-navy-950 shadow">
              <Code2 className="h-6 w-6" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                {t("developedBy")}
              </p>
              <p className="mt-0.5 text-lg font-extrabold tracking-wide text-gold-500 dark:text-gold-400">
                MD NAIMUR RAHMAN
              </p>
            </div>
            <span className="rounded-full border border-gold-400/50 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-gold-500 dark:text-gold-400 sm:ml-auto">
              {t("developerBadge")}
            </span>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}

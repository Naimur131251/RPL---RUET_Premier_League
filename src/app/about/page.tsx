"use client";

import { Shield, Trophy, User, Users } from "lucide-react";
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
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-navy-950 via-navy-900 to-crimson-600 px-6 py-10 text-white shadow-xl sm:px-10">
        <p className="text-sm font-semibold uppercase tracking-widest text-gold-400">
          {t("heroTagline")}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold text-gold-400 sm:text-4xl">
          {t("about")} — RPL
        </h1>
      </section>

      <section className="mt-8 space-y-4 rounded-2xl border border-border bg-card p-6 shadow sm:p-8">
        <p className="leading-relaxed">{t("aboutBody1")}</p>
        <p className="leading-relaxed text-muted-foreground">{t("aboutBody2")}</p>
      </section>

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-bold">{t("aboutRoles")}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {roles.map((role) => (
            <div
              key={role.text}
              className="flex items-start gap-3 rounded-2xl border border-border bg-card p-5 shadow"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-gold-400">
                <role.icon className="h-5 w-5" aria-hidden />
              </span>
              <p className="text-sm leading-relaxed">{role.text}</p>
            </div>
          ))}
        </div>
      </section>
    </PublicShell>
  );
}

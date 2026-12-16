"use client";

import RplIcon, { type RplIconName } from "@/components/icons/RplIcon";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/Reveal";
import PublicShell from "@/components/public/PublicShell";
import { useLanguage } from "@/components/language/LanguageProvider";

export default function AboutPage() {
  const { t } = useLanguage();

  const roles: { icon: RplIconName; text: string }[] = [
    { icon: "shield", text: t("aboutRoleAdmin") },
    { icon: "users", text: t("aboutRoleCaptain") },
    { icon: "trophy", text: t("aboutRoleModerator") },
    { icon: "user", text: t("aboutRolePlayer") },
  ];

  return (
    <PublicShell>
      <Reveal>
        {/* Light banner background lives HERE (not only globals.css) so
            this single file carries it, matching the home hero light
            treatment; dark: restores the exact navy banner. */}
        <section className="rpl-hero border-[#dbe4ef] px-6 py-10 sm:px-10 sm:py-12 dark:border-navy-700 bg-[radial-gradient(120%_160%_at_100%_0%,rgb(225_29_72/0.14)_0%,transparent_55%),radial-gradient(90%_140%_at_0%_100%,rgb(250_204_21/0.28)_0%,transparent_50%),radial-gradient(80%_120%_at_85%_110%,rgb(15_37_71/0.1)_0%,transparent_55%),linear-gradient(135deg,#ffffff_0%,#eef3fa_55%,#e3ebf6_100%)] dark:bg-[radial-gradient(120%_160%_at_100%_0%,rgb(225_29_72/0.28)_0%,transparent_55%),radial-gradient(90%_140%_at_0%_100%,rgb(250_204_21/0.14)_0%,transparent_50%),linear-gradient(135deg,#0f2547_0%,#0a1931_70%)]">
          <div className="rpl-accent-rule absolute inset-x-0 top-0" aria-hidden />
          <span
            className="pointer-events-none absolute right-6 bottom-6 hidden rotate-12 text-navy-950/10 sm:block dark:text-white/15"
            aria-hidden
          >
            <RplIcon name="trophy" size={40} />
          </span>
          <div className="relative">
            <p className="text-sm font-bold text-[#b45309] dark:text-gold-400">
              {t("heroTagline")}
            </p>
            <h1 className="mt-2 text-3xl leading-tight font-black text-navy-950 sm:text-4xl dark:text-white">
              {t("about")} —{" "}
              <span className="text-[#b45309] dark:text-gold-400">RPL</span>
            </h1>
            <div className="rpl-accent-rule mt-5 w-24 rounded-full" aria-hidden />
          </div>
        </section>
      </Reveal>

      <Reveal className="rpl-section">
        <section className="rpl-card rpl-card-pad space-y-4 border-l-4 border-l-gold-400">
        <p className="text-base leading-relaxed sm:text-lg">{t("aboutBody1")}</p>
        <p className="leading-relaxed text-muted-foreground">
          {t("aboutBody2")}
        </p>
        </section>
      </Reveal>

      <section className="rpl-section">
        <div className="rpl-section-head">
          <h2 className="flex items-center gap-2.5">
            <span
              className="h-6 w-1 shrink-0 rounded-full bg-linear-to-b from-crimson-600 to-gold-400"
              aria-hidden
            />
            <span className="rpl-section-title">{t("aboutRoles")}</span>
          </h2>
        </div>
        <Stagger className="grid gap-4 sm:grid-cols-2 sm:gap-5">
          {roles.map((role) => (
            <StaggerItem key={role.icon} className="h-full">
              <div className="rpl-card rpl-card-hover flex h-full items-start gap-3.5 p-5 sm:p-6">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy-900 text-gold-400 ring-1 ring-navy-700">
                  <RplIcon name={role.icon} size={20} />
                </span>
                <p className="text-sm leading-relaxed sm:text-base">{role.text}</p>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      {/* Developer credit — small, highlighted. */}
      <Reveal className="rpl-section">
        <section>
        <div className="rpl-card relative overflow-hidden border-gold-500/50 p-5 dark:border-gold-400/40 sm:p-6">
          <div className="relative flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gold-400 text-navy-950">
              <RplIcon name="award" size={22} />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-muted-foreground">
                {t("developedBy")}
              </p>
              <p className="mt-0.5 text-lg font-black tracking-wide text-foreground dark:text-gold-400">
                MD NAIMUR RAHMAN
              </p>
            </div>
            <span className="rpl-badge rpl-badge-gold sm:ml-auto">
              {t("developerBadge")}
            </span>
          </div>
        </div>
        </section>
      </Reveal>
    </PublicShell>
  );
}

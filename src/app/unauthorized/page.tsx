"use client";

import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { useLanguage } from "@/components/language/LanguageProvider";
import { useSession } from "@/lib/auth-client";
import {
  ALL_ROLES,
  dashboardPathForRole,
  hasRole,
} from "@/lib/roles";

export default function UnauthorizedPage() {
  const { t } = useLanguage();
  const { data: session, isPending } = useSession();
  const user = session?.user ?? null;
  const dashboardHref = user
    ? dashboardPathForRole(
        ALL_ROLES.find((role) => hasRole(user, role)) ?? "player",
      )
    : "/login";

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-6 py-16">
      <section className="w-full rounded-2xl border border-border bg-card p-8 text-center shadow">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-status-red/15 text-status-red">
          <ShieldAlert className="h-7 w-7" aria-hidden />
        </span>
        <h1 className="mt-4 text-2xl font-bold">{t("accessDeniedTitle")}</h1>
        <p className="mt-2 text-muted-foreground">
          {user ? t("accessDeniedSignedInBody") : t("accessDeniedBody")}
        </p>
        <div className="mt-6 flex flex-col gap-3">
          {!isPending && user ? (
            <Link
              href={dashboardHref}
              className="rounded-full bg-crimson-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500"
            >
              {t("dashboard")}
            </Link>
          ) : (
            <Link
              href="/login"
              className="rounded-full bg-crimson-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-crimson-500"
            >
              {t("signInNow")}
            </Link>
          )}
          <Link
            href="/"
            className="rounded-full border border-border px-4 py-2.5 text-sm font-semibold transition hover:bg-card-elevated"
          >
            {t("backToHome")}
          </Link>
        </div>
      </section>
    </main>
  );
}

"use client";

import Link from "next/link";
import RplIcon from "@/components/icons/RplIcon";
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
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 pt-16 pb-[calc(4rem+env(safe-area-inset-bottom))]">
      <section className="rpl-card rpl-card-pad w-full text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-status-red/15 text-status-red">
          <RplIcon name="lock" size={28} />
        </span>
        <h1 className="rpl-title mt-4">{t("accessDeniedTitle")}</h1>
        <p className="mt-2 leading-relaxed text-muted-foreground">
          {user ? t("accessDeniedSignedInBody") : t("accessDeniedBody")}
        </p>
        <div className="mt-6 flex flex-col gap-3">
          {!isPending && user ? (
            <Link
              href={dashboardHref}
              className="rpl-btn rpl-btn-primary rpl-btn-block"
            >
              {t("dashboard")}
            </Link>
          ) : (
            <Link
              href="/login"
              className="rpl-btn rpl-btn-primary rpl-btn-block"
            >
              {t("signInNow")}
            </Link>
          )}
          <Link
            href="/"
            className="rpl-btn rpl-btn-outline rpl-btn-block"
          >
            {t("backToHome")}
          </Link>
        </div>
      </section>
    </main>
  );
}

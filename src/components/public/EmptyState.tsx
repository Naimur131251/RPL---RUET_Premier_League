"use client";

import type { ReactNode } from "react";
import { DatabaseZap, Inbox, TriangleAlert } from "lucide-react";
import { useLanguage } from "@/components/language/LanguageProvider";

export function EmptyState({ message }: { message: string }) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center">
      <Inbox className="h-8 w-8 text-muted-foreground" aria-hidden />
      <p className="text-sm text-muted-foreground">{message ?? t("loading")}</p>
    </div>
  );
}

export function DbNotConfiguredNotice() {
  const { t } = useLanguage();
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-status-amber/60 bg-card px-5 py-4">
      <DatabaseZap className="mt-0.5 h-5 w-5 shrink-0 text-status-amber" aria-hidden />
      <div>
        <p className="font-semibold">{t("dbNotConfiguredTitle")}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("dbNotConfiguredText")}
        </p>
      </div>
    </div>
  );
}

export function ErrorState({ children }: { children?: ReactNode }) {
  const { t } = useLanguage();
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-status-red/60 bg-card px-5 py-4">
      <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-status-red" aria-hidden />
      <div>
        <p className="font-semibold">{t("errorTitle")}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {children ?? t("errorText")}
        </p>
      </div>
    </div>
  );
}

export function NotFoundState() {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center">
      <p className="text-lg font-semibold">{t("notFoundTitle")}</p>
      <p className="text-sm text-muted-foreground">{t("notFoundText")}</p>
    </div>
  );
}

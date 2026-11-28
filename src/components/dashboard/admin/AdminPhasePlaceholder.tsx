"use client";

import { Inbox } from "lucide-react";
import {
  useLanguage,
  type MessageKey,
} from "@/components/language/LanguageProvider";
import { PageTitle } from "../shared";

/**
 * Placeholder inside the admin shell for areas whose phase has not
 * arrived yet: Match Management + Results & Standings (Phase 9) and
 * Reports & Moderation (Phase 10). The nav entries exist so the
 * admin information architecture matches the approved plan; the
 * pages say plainly which phase brings the real thing.
 */
export default function AdminPhasePlaceholder({
  titleKey,
  noteKey,
}: {
  titleKey: MessageKey;
  noteKey: MessageKey;
}) {
  const { t } = useLanguage();
  return (
    <>
      <PageTitle>{t(titleKey)}</PageTitle>
      <div className="mt-5 flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center">
        <Inbox className="h-8 w-8 text-muted-foreground" aria-hidden />
        <p className="max-w-md text-sm text-muted-foreground">
          {t(noteKey)}
        </p>
      </div>
    </>
  );
}

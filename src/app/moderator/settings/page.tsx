import { Suspense } from "react";
import SettingsPageContent from "@/components/settings/SettingsPageContent";

/**
 * Phase 4 moderator settings — guarded by requireRole("moderator") inside
 * SettingsPageContent; renders the shared SettingsPanel (theme +
 * language toggles, server-synced when tokens exist).
 */
export default function Page() {
  return (
    <Suspense fallback={ <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-6 py-10"><p className="text-muted-foreground">লোড হচ্ছে…</p></main> }>
      <SettingsPageContent role="moderator" />
    </Suspense>
  );
}

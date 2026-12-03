import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import SettingsPageContent from "@/components/settings/SettingsPageContent";

/**
 * Phase 4 moderator settings — guarded by requireRole("moderator") inside
 * SettingsPageContent; renders the shared SettingsPanel (theme +
 * language toggles, server-synced when tokens exist).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <SettingsPageContent role="moderator" />
    </Suspense>
  );
}

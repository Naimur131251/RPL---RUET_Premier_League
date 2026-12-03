import { Suspense } from "react";
import SettingsPageContent from "@/components/settings/SettingsPageContent";
import LoadingFallback from "@/components/LoadingFallback";

/**
 * Phase 4 general settings — any signed-in user (requireSignedIn
 * inside SettingsPageContent). Same shared SettingsPanel as the
 * per-role settings pages.
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <SettingsPageContent />
    </Suspense>
  );
}

import { Suspense } from "react";
import SettingsPageContent from "@/components/settings/SettingsPageContent";
import RplLoader from "@/components/RplLoader";

/**
 * Phase 4 general settings — any signed-in user (requireSignedIn
 * inside SettingsPageContent). Same shared SettingsPanel as the
 * per-role settings pages.
 */
export default function Page() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-6 py-10">
          {/* <p className="text-muted-foreground">লোড হচ্ছে…</p> */}
          <RplLoader />
        </main>
      }
    >
      <SettingsPageContent />
    </Suspense>
  );
}

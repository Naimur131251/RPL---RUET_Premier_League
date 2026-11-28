import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import SettingsPanel from "@/components/settings/SettingsPanel";

/**
 * Phase 7 — captain settings — the Phase 4 panel inside the Phase 7 shell.
 * Guard: DashboardLayout runs requireRole("captain") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-6 py-10">
          <p className="text-muted-foreground">লোড হচ্ছে…</p>
        </main>
      }
    >
      <DashboardLayout role="captain">
        <SettingsPanel />
      </DashboardLayout>
    </Suspense>
  );
}

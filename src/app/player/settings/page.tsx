import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import SettingsPanel from "@/components/settings/SettingsPanel";
import LoadingFallback from "@/components/LoadingFallback";

/**
 * Phase 7 — player settings — the Phase 4 panel inside the Phase 7 shell.
 * Guard: DashboardLayout runs requireRole("player") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="player">
        <SettingsPanel />
      </DashboardLayout>
    </Suspense>
  );
}

import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import SettingsPanel from "@/components/settings/SettingsPanel";
import { Reveal } from "@/components/motion/Reveal";

/**
 * Phase 7 — captain settings — the Phase 4 panel inside the Phase 7 shell.
 * Guard: DashboardLayout runs requireRole("captain") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="captain">
        <Reveal>
        <SettingsPanel />
      </Reveal>
      </DashboardLayout>
    </Suspense>
  );
}

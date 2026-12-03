import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { PlayerResults } from "@/components/dashboard/TeamViews";
import LoadingFallback from "@/components/LoadingFallback";

/**
 * Phase 7 — player results (verified only, read-only).
 * Guard: DashboardLayout runs requireRole("player") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="player">
        <PlayerResults />
      </DashboardLayout>
    </Suspense>
  );
}

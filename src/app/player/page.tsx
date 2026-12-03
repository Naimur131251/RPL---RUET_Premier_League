import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import PlayerDashboardClient from "@/components/dashboard/player/PlayerDashboardClient";
import LoadingFallback from "@/components/LoadingFallback";

/**
 * Phase 7 — player dashboard (GET /player/dashboard) — replaces the Phase 2 placeholder.
 * Guard: DashboardLayout runs requireRole("player") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="player">
        <PlayerDashboardClient />
      </DashboardLayout>
    </Suspense>
  );
}

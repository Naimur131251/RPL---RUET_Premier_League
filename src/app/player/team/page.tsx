import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import PlayerTeamClient from "@/components/dashboard/player/PlayerTeamClient";
import LoadingFallback from "@/components/LoadingFallback";

/**
 * Phase 7 — player My Team (read-only).
 * Guard: DashboardLayout runs requireRole("player") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="player">
        <PlayerTeamClient />
      </DashboardLayout>
    </Suspense>
  );
}

import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { PlayerStandings } from "@/components/dashboard/TeamViews";
import LoadingFallback from "@/components/LoadingFallback";

/**
 * Phase 7 — player standings (own team highlighted).
 * Guard: DashboardLayout runs requireRole("player") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="player">
        <PlayerStandings />
      </DashboardLayout>
    </Suspense>
  );
}

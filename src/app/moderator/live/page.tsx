import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import ModeratorMatchesClient from "@/components/dashboard/moderator/ModeratorMatchesClient";

/**
 * Phase 9 — Live Scoring entry page: every scheduled or live match
 * with a link into its scoring console (/moderator/live/[matchId]),
 * where the single-scorer lock is enforced. Guard: DashboardLayout
 * runs requireRole("moderator") on the server.
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="moderator">
        <ModeratorMatchesClient variant="live" />
      </DashboardLayout>
    </Suspense>
  );
}

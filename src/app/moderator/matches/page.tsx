import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import ModeratorMatchesClient from "@/components/dashboard/moderator/ModeratorMatchesClient";

/**
 * Phase 9 — Moderator matches: Assigned to me / Live / Upcoming tabs
 * with scorer-lock status and console links. Guard: DashboardLayout
 * runs requireRole("moderator") on the server. (The full moderator
 * panel — dashboard, reports, review — is Phase 10.)
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="moderator">
        <ModeratorMatchesClient variant="matches" />
      </DashboardLayout>
    </Suspense>
  );
}

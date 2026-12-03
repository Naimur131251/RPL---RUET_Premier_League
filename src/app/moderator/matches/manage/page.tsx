import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import ModeratorManageClient from "@/components/dashboard/moderator/ModeratorManageClient";

/**
 * Phase 10 — Moderator Match Management: create fixtures (assigned
 * to self, teams from approved applicants) and edit the
 * date/time/venue of my own matches. Guard: DashboardLayout runs
 * requireRole("moderator") on the server; Express re-checks every
 * call (moderators may PATCH only date/time/venue, only on their
 * own assigned matches).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="moderator">
        <ModeratorManageClient />
      </DashboardLayout>
    </Suspense>
  );
}

import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import ModeratorResultsClient from "@/components/dashboard/moderator/ModeratorResultsClient";

/**
 * Phase 10 — Moderator Results: Mine (submittedBy=me; pending ones
 * editable, rejected ones show the admin's reason + the console
 * resubmission path) and All (read-only). Guard: DashboardLayout
 * runs requireRole("moderator") on the server.
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="moderator">
        <ModeratorResultsClient />
      </DashboardLayout>
    </Suspense>
  );
}

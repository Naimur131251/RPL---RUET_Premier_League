import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { AnnouncementsPageView } from "@/components/dashboard/shared";

/**
 * Phase 7 — captain announcements (published, read-only).
 * Guard: DashboardLayout runs requireRole("captain") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="captain">
        <AnnouncementsPageView />
      </DashboardLayout>
    </Suspense>
  );
}

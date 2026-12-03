import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { NotificationsPageView } from "@/components/dashboard/shared";
import LoadingFallback from "@/components/LoadingFallback";

/**
 * Phase 11 — player notifications (real system; the list is
 * NotificationsPageView -> NotificationList).
 * Guard: DashboardLayout runs requireRole("player") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="player">
        <NotificationsPageView />
      </DashboardLayout>
    </Suspense>
  );
}

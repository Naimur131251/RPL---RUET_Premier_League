import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { NotificationsPageView } from "@/components/dashboard/shared";

/**
 * Phase 11 — captain notifications (real system; the list is
 * NotificationsPageView -> NotificationList).
 * Guard: DashboardLayout runs requireRole("captain") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="captain">
        <NotificationsPageView />
      </DashboardLayout>
    </Suspense>
  );
}

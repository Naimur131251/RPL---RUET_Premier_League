import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { NotificationsPageView } from "@/components/dashboard/shared";

/**
 * Phase 11 — Moderator Notifications: the real notifications
 * system (NotificationsPageView -> NotificationList). Guard: DashboardLayout
 * runs requireRole("moderator") on the server.
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="moderator">
        <NotificationsPageView />
      </DashboardLayout>
    </Suspense>
  );
}

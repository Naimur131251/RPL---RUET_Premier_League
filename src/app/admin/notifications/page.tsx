import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { NotificationsPageView } from "@/components/dashboard/shared";

/**
 * Phase 11 — admin notifications. Admins are the main recipients of
 * application_submitted / result_submitted alerts, so the admin
 * shell gained this page (and a nav item) with the notifications
 * system. Guard: DashboardLayout runs requireRole("admin") on the
 * server before the shell renders.
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="admin">
        <NotificationsPageView />
      </DashboardLayout>
    </Suspense>
  );
}

import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { NotificationsPageView } from "@/components/dashboard/shared";

/**
 * Phase 11 — admin notifications. Admins are the main recipients of
 * registration_submitted / result_submitted alerts, so the admin
 * shell gained this page (and a nav item) with the notifications
 * system. Guard: DashboardLayout runs requireRole("admin") on the
 * server before the shell renders.
 */
export default function Page() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-6 py-10">
          <p className="text-muted-foreground">লোড হচ্ছে…</p>
        </main>
      }
    >
      <DashboardLayout role="admin">
        <NotificationsPageView />
      </DashboardLayout>
    </Suspense>
  );
}

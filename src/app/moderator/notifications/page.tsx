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
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-6 py-10"><p className="text-muted-foreground">লোড হচ্ছে…</p></main>
      }
    >
      <DashboardLayout role="moderator">
        <NotificationsPageView />
      </DashboardLayout>
    </Suspense>
  );
}

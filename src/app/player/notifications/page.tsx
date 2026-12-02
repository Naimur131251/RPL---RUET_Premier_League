import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { NotificationsPageView } from "@/components/dashboard/shared";
import RplLoader from "@/components/RplLoader";

/**
 * Phase 11 — player notifications (real system; the list is
 * NotificationsPageView -> NotificationList).
 * Guard: DashboardLayout runs requireRole("player") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-6 py-10">
          {/* <p className="text-muted-foreground">লোড হচ্ছে…</p> */}
          <RplLoader />
        </main>
      }
    >
      <DashboardLayout role="player">
        <NotificationsPageView />
      </DashboardLayout>
    </Suspense>
  );
}

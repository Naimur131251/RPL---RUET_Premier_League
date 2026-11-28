import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import ModeratorDashboardClient from "@/components/dashboard/moderator/ModeratorDashboardClient";

/**
 * Phase 10 — the real moderator dashboard (replaces the Phase 4
 * placeholder): GET /moderator/dashboard aggregate — assigned
 * matches, live matches, my result pipeline, my open reports,
 * announcements, quick actions. Guard: DashboardLayout runs
 * requireRole("moderator") on the server.
 */
export default function Page() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-6 py-10"><p className="text-muted-foreground">লোড হচ্ছে…</p></main>
      }
    >
      <DashboardLayout role="moderator">
        <ModeratorDashboardClient />
      </DashboardLayout>
    </Suspense>
  );
}

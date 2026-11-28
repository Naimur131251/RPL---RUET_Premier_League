import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import ModeratorMatchesClient from "@/components/dashboard/moderator/ModeratorMatchesClient";

/**
 * Phase 9 — Live Scoring entry page: every scheduled or live match
 * with a link into its scoring console (/moderator/live/[matchId]),
 * where the single-scorer lock is enforced. Guard: DashboardLayout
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
        <ModeratorMatchesClient variant="live" />
      </DashboardLayout>
    </Suspense>
  );
}

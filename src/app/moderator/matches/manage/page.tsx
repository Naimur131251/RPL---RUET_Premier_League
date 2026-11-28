import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import ModeratorManageClient from "@/components/dashboard/moderator/ModeratorManageClient";

/**
 * Phase 10 — Moderator Match Management: create fixtures (assigned
 * to self, teams from approved registrations) and edit the
 * date/time/venue of my own matches. Guard: DashboardLayout runs
 * requireRole("moderator") on the server; Express re-checks every
 * call (moderators may PATCH only date/time/venue, only on their
 * own assigned matches).
 */
export default function Page() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-6 py-10"><p className="text-muted-foreground">লোড হচ্ছে…</p></main>
      }
    >
      <DashboardLayout role="moderator">
        <ModeratorManageClient />
      </DashboardLayout>
    </Suspense>
  );
}

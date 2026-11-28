import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import ModeratorMatchesClient from "@/components/dashboard/moderator/ModeratorMatchesClient";

/**
 * Phase 9 — Moderator matches: Assigned to me / Live / Upcoming tabs
 * with scorer-lock status and console links. Guard: DashboardLayout
 * runs requireRole("moderator") on the server. (The full moderator
 * panel — dashboard, reports, review — is Phase 10.)
 */
export default function Page() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-6 py-10"><p className="text-muted-foreground">লোড হচ্ছে…</p></main>
      }
    >
      <DashboardLayout role="moderator">
        <ModeratorMatchesClient variant="matches" />
      </DashboardLayout>
    </Suspense>
  );
}

import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import ModeratorReportsClient from "@/components/dashboard/moderator/ModeratorReportsClient";

/**
 * Phase 10 — Moderator Reports: my own submitted reports (the API
 * scopes non-admins to their own), a submit form with optional
 * related match/team/player, and edit/delete while a report is
 * still pending. Guard: DashboardLayout runs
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
        <ModeratorReportsClient />
      </DashboardLayout>
    </Suspense>
  );
}

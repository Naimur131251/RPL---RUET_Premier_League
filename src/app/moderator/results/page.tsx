import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import ModeratorResultsClient from "@/components/dashboard/moderator/ModeratorResultsClient";

/**
 * Phase 10 — Moderator Results: Mine (submittedBy=me; pending ones
 * editable, rejected ones show the admin's reason + the console
 * resubmission path) and All (read-only). Guard: DashboardLayout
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
        <ModeratorResultsClient />
      </DashboardLayout>
    </Suspense>
  );
}

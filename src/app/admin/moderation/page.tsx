import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import AdminModerationClient from "@/components/dashboard/admin/AdminModerationClient";

/**
 * Phase 10 — Reports & Moderation queue (replaces the Phase 8
 * placeholder): every report with status tabs, type/priority
 * filters and search; admins set status + admin note via
 * PATCH /reports/:id/status. Guard: DashboardLayout runs
 * requireRole("admin") on the server.
 */
export default function Page() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-6 py-10"><p className="text-muted-foreground">লোড হচ্ছে…</p></main>
      }
    >
      <DashboardLayout role="admin">
        <AdminModerationClient />
      </DashboardLayout>
    </Suspense>
  );
}

import LoadingFallback from "@/components/LoadingFallback";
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
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="admin">
        <AdminModerationClient />
      </DashboardLayout>
    </Suspense>
  );
}

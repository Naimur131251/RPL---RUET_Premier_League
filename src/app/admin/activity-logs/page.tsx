import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import AdminActivityLogsClient from "@/components/dashboard/admin/AdminActivityLogsClient";

/**
 * Phase 8 — activity logs: search, action filter, pagination.
 * Guard: DashboardLayout runs requireRole("admin") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="admin">
        <AdminActivityLogsClient />
      </DashboardLayout>
    </Suspense>
  );
}

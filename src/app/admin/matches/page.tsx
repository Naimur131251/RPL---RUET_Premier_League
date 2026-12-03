import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import AdminMatchesClient from "@/components/dashboard/admin/AdminMatchesClient";

/**
 * Phase 9 — Admin Match Management (fixtures, restricted status
 * actions, delete). Guard: DashboardLayout runs
 * requireRole("admin") on the server.
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="admin">
        <AdminMatchesClient />
      </DashboardLayout>
    </Suspense>
  );
}

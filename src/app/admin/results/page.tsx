import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import AdminResultsClient from "@/components/dashboard/admin/AdminResultsClient";

/**
 * Phase 9 — Admin Results & Standings: verify/reject pending results
 * and view the standings computed from verified results. Guard:
 * DashboardLayout runs requireRole("admin") on the server.
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="admin">
        <AdminResultsClient />
      </DashboardLayout>
    </Suspense>
  );
}

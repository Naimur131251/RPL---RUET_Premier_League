import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import AdminTeamsClient from "@/components/dashboard/admin/AdminTeamsClient";

/**
 * Phase 8 — team management: filters, expandable squads, create/edit, status actions.
 * Guard: DashboardLayout runs requireRole("admin") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="admin">
        <AdminTeamsClient />
      </DashboardLayout>
    </Suspense>
  );
}

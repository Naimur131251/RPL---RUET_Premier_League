import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import AdminPlayersClient from "@/components/dashboard/admin/AdminPlayersClient";

/**
 * Phase 8 — player management: server-paginated user list with role/status actions.
 * Guard: DashboardLayout runs requireRole("admin") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="admin">
        <AdminPlayersClient />
      </DashboardLayout>
    </Suspense>
  );
}

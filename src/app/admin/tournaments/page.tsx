import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import AdminTournamentsClient from "@/components/dashboard/admin/AdminTournamentsClient";

/**
 * Phase 8 — tournament management: create/edit forms, status transitions, delete.
 * Guard: DashboardLayout runs requireRole("admin") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="admin">
        <AdminTournamentsClient />
      </DashboardLayout>
    </Suspense>
  );
}

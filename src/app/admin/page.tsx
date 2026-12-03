import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import AdminDashboardClient from "@/components/dashboard/admin/AdminDashboardClient";

/**
 * Phase 8 — admin dashboard (GET /admin/stats). Replaces the Phase 4 placeholder.
 * Guard: DashboardLayout runs requireRole("admin") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="admin">
        <AdminDashboardClient />
      </DashboardLayout>
    </Suspense>
  );
}

import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import AdminApprovalsClient from "@/components/dashboard/admin/AdminApprovalsClient";

/**
 * Modification Round 2 — the admin approval queue: captain-created
 * teams awaiting a decision and captain squad requests awaiting a
 * decision.
 * Guard: DashboardLayout runs requireRole("admin") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="admin">
        <AdminApprovalsClient />
      </DashboardLayout>
    </Suspense>
  );
}

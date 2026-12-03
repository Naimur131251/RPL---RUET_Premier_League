import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import AdminSettingsClient from "@/components/dashboard/admin/AdminSettingsClient";

/**
 * Phase 8 — system settings (stored sections) + the personal theme/language panel.
 * Guard: DashboardLayout runs requireRole("admin") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="admin">
        <AdminSettingsClient />
      </DashboardLayout>
    </Suspense>
  );
}

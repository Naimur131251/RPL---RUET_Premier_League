import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import AdminAnnouncementsClient from "@/components/dashboard/admin/AdminAnnouncementsClient";

/**
 * Phase 8 — announcement management: create/edit/publish/unpublish/delete/preview.
 * Guard: DashboardLayout runs requireRole("admin") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="admin">
        <AdminAnnouncementsClient />
      </DashboardLayout>
    </Suspense>
  );
}

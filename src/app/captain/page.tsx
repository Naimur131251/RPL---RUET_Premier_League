import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import CaptainDashboardClient from "@/components/dashboard/captain/CaptainDashboardClient";

/**
 * Phase 7 — captain dashboard (GET /captain/dashboard).
 * Guard: DashboardLayout runs requireRole("captain") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="captain">
        <CaptainDashboardClient />
      </DashboardLayout>
    </Suspense>
  );
}

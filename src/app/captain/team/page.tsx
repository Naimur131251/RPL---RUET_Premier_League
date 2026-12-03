import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import CaptainTeamClient from "@/components/dashboard/captain/CaptainTeamClient";

/**
 * Phase 7 — captain My Team (edit description + logo only).
 * Guard: DashboardLayout runs requireRole("captain") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="captain">
        <CaptainTeamClient />
      </DashboardLayout>
    </Suspense>
  );
}

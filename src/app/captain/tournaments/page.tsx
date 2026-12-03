import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import CaptainTournamentsClient from "@/components/dashboard/captain/CaptainTournamentsClient";

/**
 * Phase 7 — captain tournaments + register action.
 * Guard: DashboardLayout runs requireRole("captain") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="captain">
        <CaptainTournamentsClient />
      </DashboardLayout>
    </Suspense>
  );
}

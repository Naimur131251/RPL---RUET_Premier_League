import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import CaptainSquadClient from "@/components/dashboard/captain/CaptainSquadClient";

/**
 * Phase 7 — captain Team Squad (add/remove players).
 * Guard: DashboardLayout runs requireRole("captain") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="captain">
        <CaptainSquadClient />
      </DashboardLayout>
    </Suspense>
  );
}

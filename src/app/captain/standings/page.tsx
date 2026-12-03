import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { CaptainStandings } from "@/components/dashboard/TeamViews";

/**
 * Phase 7 — captain standings (own team highlighted).
 * Guard: DashboardLayout runs requireRole("captain") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="captain">
        <CaptainStandings />
      </DashboardLayout>
    </Suspense>
  );
}

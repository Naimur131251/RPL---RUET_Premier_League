import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import CaptainTournamentDetailsClient from "@/components/dashboard/captain/CaptainTournamentDetailsClient";

/**
 * Phase 7 — captain tournament details: public details data plus
 * the own team's registration status and register action.
 * Guard: DashboardLayout (requireRole("captain")). The params
 * promise is awaited INSIDE the Suspense boundary (this Next.js
 * version refuses to prerender runtime data read outside one).
 */
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DetailsContent params={params} />
    </Suspense>
  );
}

async function DetailsContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <DashboardLayout role="captain">
      <CaptainTournamentDetailsClient id={id} />
    </DashboardLayout>
  );
}

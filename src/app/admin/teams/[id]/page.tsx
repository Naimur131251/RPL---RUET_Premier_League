import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import AdminTeamDetailsClient from "@/components/dashboard/admin/AdminTeamDetailsClient";

/**
 * Phase 8 — team details: squad switch/remove, registered tournaments, match history.
 * Guard: DashboardLayout (requireRole("admin")). The params promise
 * is awaited INSIDE the Suspense boundary (this Next.js version
 * refuses to prerender runtime data read outside one).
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
    <DashboardLayout role="admin">
      <AdminTeamDetailsClient id={id} />
    </DashboardLayout>
  );
}

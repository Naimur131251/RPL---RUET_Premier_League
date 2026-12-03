import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import AdminPlayerDetailsClient from "@/components/dashboard/admin/AdminPlayerDetailsClient";

/**
 * Phase 8 — player details: info, roles, status, team, participation, activity.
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
      <AdminPlayerDetailsClient id={id} />
    </DashboardLayout>
  );
}

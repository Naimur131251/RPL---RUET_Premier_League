import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import AdminTournamentDetailsClient from "@/components/dashboard/admin/AdminTournamentDetailsClient";

/**
 * Phase 8 — tournament details: overview, registered teams, matches, results, standings.
 * Guard: DashboardLayout (requireRole("admin")). The params promise
 * is awaited INSIDE the Suspense boundary (this Next.js version
 * refuses to prerender runtime data read outside one).
 */
export default function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-6 py-10"><p className="text-muted-foreground">লোড হচ্ছে…</p></main>
      }
    >
      <DetailsContent params={params} />
    </Suspense>
  );
}

async function DetailsContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <DashboardLayout role="admin">
      <AdminTournamentDetailsClient id={id} />
    </DashboardLayout>
  );
}

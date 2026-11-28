import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import AdminPlayerDetailsClient from "@/components/dashboard/admin/AdminPlayerDetailsClient";

/**
 * Phase 8 — player details: info, roles, status, team, participation, activity.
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
      <AdminPlayerDetailsClient id={id} />
    </DashboardLayout>
  );
}

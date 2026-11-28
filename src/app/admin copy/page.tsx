import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import AdminDashboardClient from "@/components/dashboard/admin/AdminDashboardClient";

/**
 * Phase 8 — admin dashboard (GET /admin/stats). Replaces the Phase 4 placeholder.
 * Guard: DashboardLayout runs requireRole("admin") on the server
 * before the shell renders (no session -> /login, missing role ->
 * /unauthorized).
 */
export default function Page() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-6 py-10"><p className="text-muted-foreground">লোড হচ্ছে…</p></main>
      }
    >
      <DashboardLayout role="admin">
        <AdminDashboardClient />
      </DashboardLayout>
    </Suspense>
  );
}

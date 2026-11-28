import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import AdminRegistrationsClient from "@/components/dashboard/admin/AdminRegistrationsClient";

/**
 * Phase 8 — registration decisions: approve / reject / request correction.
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
        <AdminRegistrationsClient />
      </DashboardLayout>
    </Suspense>
  );
}

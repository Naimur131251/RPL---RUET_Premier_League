import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import AdminActivityLogsClient from "@/components/dashboard/admin/AdminActivityLogsClient";

/**
 * Phase 8 — activity logs: search, action filter, pagination.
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
        <AdminActivityLogsClient />
      </DashboardLayout>
    </Suspense>
  );
}

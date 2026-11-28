import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import AdminAnnouncementsClient from "@/components/dashboard/admin/AdminAnnouncementsClient";

/**
 * Phase 8 — announcement management: create/edit/publish/unpublish/delete/preview.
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
        <AdminAnnouncementsClient />
      </DashboardLayout>
    </Suspense>
  );
}

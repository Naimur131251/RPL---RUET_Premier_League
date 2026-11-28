import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import { AnnouncementsPageView } from "@/components/dashboard/shared";

/**
 * Phase 10 — Moderator Announcements: the published announcements
 * (public API), read-only. Moderators cannot publish or edit
 * announcements — that stays an admin action. Guard:
 * DashboardLayout runs requireRole("moderator") on the server.
 */
export default function Page() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-6 py-10"><p className="text-muted-foreground">লোড হচ্ছে…</p></main>
      }
    >
      <DashboardLayout role="moderator">
        <AnnouncementsPageView />
      </DashboardLayout>
    </Suspense>
  );
}

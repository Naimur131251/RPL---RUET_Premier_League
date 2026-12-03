import LoadingFallback from "@/components/LoadingFallback";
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
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="moderator">
        <AnnouncementsPageView />
      </DashboardLayout>
    </Suspense>
  );
}

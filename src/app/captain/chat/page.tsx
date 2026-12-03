import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import ChatClient from "@/components/chat/ChatClient";
import LoadingFallback from "@/components/LoadingFallback";

/**
 * Group chat — captain view (Modification Round 4): the captain's
 * team chat plus the all-captains group (membership is automatic —
 * the server derives it from the captain role). Guard:
 * DashboardLayout runs requireRole("captain") on the server.
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="captain">
        <ChatClient />
      </DashboardLayout>
    </Suspense>
  );
}

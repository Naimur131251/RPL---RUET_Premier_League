import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import ChatClient from "@/components/chat/ChatClient";
import LoadingFallback from "@/components/LoadingFallback";

/**
 * Group chat — player view (Modification Round 4): the player's
 * team chat (and the captains chat too, if they also hold the
 * captain role — the server derives the group list). Guard:
 * DashboardLayout runs requireRole("player") on the server.
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="player">
        <ChatClient />
      </DashboardLayout>
    </Suspense>
  );
}

import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import ChatClient from "@/components/chat/ChatClient";
import LoadingFallback from "@/components/LoadingFallback";

/**
 * Group chat — admin view (Modification Round 4): the captains
 * group plus every team chat, with moderation (the admin may
 * delete any message; the server re-checks). Guard:
 * DashboardLayout runs requireRole("admin") on the server.
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <DashboardLayout role="admin">
        <ChatClient moderate />
      </DashboardLayout>
    </Suspense>
  );
}

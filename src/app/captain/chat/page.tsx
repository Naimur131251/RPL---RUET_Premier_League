import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import ChatClient from "@/components/chat/ChatClient";
import RplLoader from "@/components/RplLoader";

/**
 * Group chat — captain view (Modification Round 4): the captain's
 * team chat plus the all-captains group (membership is automatic —
 * the server derives it from the captain role). Guard:
 * DashboardLayout runs requireRole("captain") on the server.
 */
export default function Page() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-6 py-10">
          <RplLoader />
        </main>
      }
    >
      <DashboardLayout role="captain">
        <ChatClient />
      </DashboardLayout>
    </Suspense>
  );
}

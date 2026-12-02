import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import ChatClient from "@/components/chat/ChatClient";
import RplLoader from "@/components/RplLoader";

/**
 * Group chat — player view (Modification Round 4): the player's
 * team chat (and the captains chat too, if they also hold the
 * captain role — the server derives the group list). Guard:
 * DashboardLayout runs requireRole("player") on the server.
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
      <DashboardLayout role="player">
        <ChatClient />
      </DashboardLayout>
    </Suspense>
  );
}

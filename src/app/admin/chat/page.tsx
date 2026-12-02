import { Suspense } from "react";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import ChatClient from "@/components/chat/ChatClient";
import RplLoader from "@/components/RplLoader";

/**
 * Group chat — admin view (Modification Round 4): the captains
 * group plus every team chat, with moderation (the admin may
 * delete any message; the server re-checks). Guard:
 * DashboardLayout runs requireRole("admin") on the server.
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
      <DashboardLayout role="admin">
        <ChatClient moderate />
      </DashboardLayout>
    </Suspense>
  );
}

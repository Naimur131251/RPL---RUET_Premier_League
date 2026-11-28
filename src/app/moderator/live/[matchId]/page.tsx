import { Suspense } from "react";
import { redirect } from "next/navigation";
import DashboardShell from "@/components/dashboard/DashboardShell";
import LiveConsoleClient from "@/components/dashboard/moderator/LiveConsoleClient";
import { requireSignedIn } from "@/lib/require-role";
import { hasRole } from "@/lib/roles";

/**
 * Phase 9 — the Live Scoring Console for one match. The
 * single-scorer lock is enforced by the Express API (claim /
 * heartbeat / score PATCH); this page renders the lock state and the
 * ball-by-ball controls.
 *
 * Guard: the plan's permission table lets BOTH moderators and admins
 * score, and admins arrive here from Admin Match Management — so this
 * page admits either role (DashboardLayout's single-role guard would
 * bounce a pure admin). The shell shows the moderator navigation for
 * moderators and the admin navigation for admins. The params promise
 * is awaited INSIDE the Suspense boundary.
 */
export default function Page({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-6 py-10"><p className="text-muted-foreground">লোড হচ্ছে…</p></main>
      }
    >
      <ConsoleContent params={params} />
    </Suspense>
  );
}

async function ConsoleContent({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;
  const user = await requireSignedIn();
  const isModerator = hasRole(user, "moderator");
  if (!isModerator && !hasRole(user, "admin")) {
    redirect("/unauthorized");
  }
  return (
    <DashboardShell
      role={isModerator ? "moderator" : "admin"}
      userName={user.name}
      roles={user.roles ?? ["player"]}
    >
      <LiveConsoleClient matchId={matchId} />
    </DashboardShell>
  );
}

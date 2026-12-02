import { Suspense } from "react";
import { requireRole } from "@/lib/require-role";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import ProfileClient from "@/components/dashboard/ProfileClient";
import RplLoader from "@/components/RplLoader";

/**
 * Phase 7 — player profile: session facts, the Phase 3 Express/JWT
 * panel, and self-editing (name, position,
 * avatar) via Better Auth updateUser. The guard runs twice by
 * design: requireRole here fetches the user for the form, and
 * DashboardLayout guards the shell.
 */
export default function Page() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-2xl flex-1 items-center justify-center px-6 py-10">
          {/* <p className="text-muted-foreground">লোড হচ্ছে…</p> */}
          <RplLoader />
        </main>
      }
    >
      <ProfileContent />
    </Suspense>
  );
}

async function ProfileContent() {
  const user = await requireRole("player");
  return (
    <DashboardLayout role="player">
      <ProfileClient
        user={{
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          phoneNumber: user.phoneNumber,
          position: user.position,
          // Richer profile fields (Better Auth additionalFields added
          // with the PIN-auth rework) — read defensively until the
          // session user type carries them.
          ...(user as unknown as {
            nickname?: string | null;
            battingStyle?: string | null;
            bowlingStyle?: string | null;
            jerseyNumber?: string | number | null;
          }),
          roles: user.roles,
          teamId: user.teamId,
        }}
        showStats
        showNameEdit={true}
      />
    </DashboardLayout>
  );
}

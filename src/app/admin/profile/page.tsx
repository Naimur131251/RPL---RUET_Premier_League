import LoadingFallback from "@/components/LoadingFallback";
import { Suspense } from "react";
import { requireRole } from "@/lib/require-role";
import DashboardLayout from "@/components/dashboard/DashboardLayout";
import ProfileClient from "@/components/dashboard/ProfileClient";

/**
 * Phase 8 — admin profile: same pattern as the captain profile
 * (session facts, the Phase 3 Express/JWT panel, position/avatar
 * self-editing via Better Auth updateUser). The guard runs twice by
 * design: requireRole here fetches the user for the form, and
 * DashboardLayout guards the shell.
 */
export default function Page() {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <ProfileContent />
    </Suspense>
  );
}

async function ProfileContent() {
  const user = await requireRole("admin");
  return (
    <DashboardLayout role="admin">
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
        showNameEdit={false}
      />
    </DashboardLayout>
  );
}

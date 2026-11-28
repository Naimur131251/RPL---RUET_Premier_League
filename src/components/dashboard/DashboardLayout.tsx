import type { ReactNode } from "react";
import { requireRole } from "@/lib/require-role";
import DashboardShell, { type DashboardRole } from "./DashboardShell";

/**
 * Server-side wrapper for Captain/Player pages (Phase 7) and Admin
 * pages (Phase 8).
 *
 * The role guard runs HERE, on the server, before the shell or any
 * page content renders: no session -> /login, missing role ->
 * /unauthorized (lib/require-role.ts). The client shell only receives
 * the already-verified user's display name and roles for navigation —
 * hiding navigation is never the security boundary; Express
 * re-checks every API call from the database anyway.
 *
 * Pages use it as:
 *   <Suspense fallback={...}>
 *     <DashboardLayout role="captain"><ClientPage /></DashboardLayout>
 *   </Suspense>
 * (the session read needs request headers, hence the Suspense
 * boundary at the page level, as in Phases 2–4.)
 */
export default async function DashboardLayout({
  role,
  children,
}: {
  role: DashboardRole;
  children: ReactNode;
}) {
  const user = await requireRole(role);
  return (
    <DashboardShell
      role={role}
      userName={user.name}
      userId={user.id}
      roles={user.roles ?? ["player"]}
    >
      {children}
    </DashboardShell>
  );
}

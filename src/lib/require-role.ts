import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { hasRole, type Role } from "./roles";

/**
 * Server-side page guards (Phase 4).
 *
 * These run in Server Components. The Better Auth session is the
 * source here (this is the Next.js side); the Express API separately
 * re-checks everything from the database on every call — see
 * requireRole in server/index.js. Hiding a page is never the only
 * line of defence.
 */

export type SessionUser = NonNullable<
  Awaited<ReturnType<typeof auth.api.getSession>>
>["user"];

/** The signed-in user, or redirect to /login when there is no session. */
export async function requireSignedIn(): Promise<SessionUser> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session) {
    redirect("/login");
  }
  return session.user;
}

/**
 * The signed-in user when they hold `role`; otherwise redirects:
 * no session -> /login, missing role -> /unauthorized.
 */
export async function requireRole(role: Role): Promise<SessionUser> {
  const user = await requireSignedIn();
  if (!hasRole(user, role)) {
    redirect("/unauthorized");
  }
  return user;
}

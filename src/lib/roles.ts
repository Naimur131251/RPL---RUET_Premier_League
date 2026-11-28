/**
 * Role helpers (Phase 4).
 *
 * Every user always has the "player" role; Admin can add "admin",
 * "captain" and/or "moderator" on top (roles live in a `roles` array
 * on the user, never a single role field).
 */

export type Role = "admin" | "captain" | "player" | "moderator";

export const ALL_ROLES: Role[] = ["admin", "captain", "player", "moderator"];

export interface RoleBearer {
  roles?: string[] | null;
}

/** True when the user's roles array contains the given role. */
export function hasRole(user: RoleBearer | null | undefined, role: Role): boolean {
  if (!user) return false;
  return (user.roles ?? ["player"]).includes(role);
}

/** The dashboard route for a role. */
export function dashboardPathForRole(role: Role): string {
  return `/${role}`;
}

const ROLE_LABELS: Record<Role, Record<"bn" | "en", string>> = {
  admin: { bn: "অ্যাডমিন", en: "Admin" },
  captain: { bn: "ক্যাপ্টেন", en: "Captain" },
  player: { bn: "প্লেয়ার", en: "Player" },
  moderator: { bn: "মডারেটর", en: "Moderator" },
};

/** Human-readable label for a role in the given language. */
export function roleLabel(role: Role, lang: "bn" | "en" = "bn"): string {
  return ROLE_LABELS[role][lang];
}

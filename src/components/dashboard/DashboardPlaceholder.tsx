import { requireRole } from "@/lib/require-role";
import { roleLabel, type Role } from "@/lib/roles";
import SignOutButton from "@/components/auth/SignOutButton";
import RoleSwitcher from "./RoleSwitcher";
import ThemeToggle from "@/components/theme/ThemeToggle";
import LanguageToggle from "@/components/language/LanguageToggle";
import bn from "../../../messages/bn.json";

const DASHBOARD_TITLES: Record<Role, string> = {
  admin: bn.adminDashboard,
  captain: bn.captainDashboard,
  player: bn.playerDashboard,
  moderator: bn.moderatorDashboard,
};

/** In which phase each real dashboard arrives (for the placeholder note). */
const DASHBOARD_PHASES: Record<Role, string> = {
  admin: "Phase 8",
  captain: "Phase 7",
  player: "Phase 7",
  moderator: "Phase 10",
};

/**
 * Shared Phase 4 dashboard placeholder for Admin / Captain / Moderator
 * (Player keeps its own Phase 2/3 page). Guarded server-side by
 * requireRole: no session -> /login, missing role -> /unauthorized.
 * NOT a real dashboard — it only proves the role guard, shows who is
 * signed in and offers the role switcher + theme/language toggles.
 */
export default async function DashboardPlaceholder({ role }: { role: Role }) {
  const user = await requireRole(role);
  const roles = user.roles ?? ["player"];

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-10">
      <header className="flex flex-col gap-4 rounded-2xl bg-navy-950 px-6 py-5 shadow-lg dark:bg-card">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-gold-400">
              {DASHBOARD_TITLES[role]}
            </h1>
            <p className="text-sm text-slate-300">
              স্বাগতম, {user.name} ({roleLabel(role)})
            </p>
          </div>
          <SignOutButton />
        </div>
        <RoleSwitcher roles={roles} />
        <div className="flex flex-wrap items-center gap-2">
          <ThemeToggle />
          <LanguageToggle />
        </div>
      </header>

      <section className="rounded-2xl border border-border bg-card p-6 shadow">
        <h2 className="text-lg font-semibold">{bn.yourRoles}</h2>
        <p className="mt-2 text-sm">
          {roles.map((r) => roleLabel(r as Role)).join(", ")}
        </p>
        <dl className="mt-4 divide-y divide-border">
          <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
            <dt className="text-muted-foreground">নাম</dt>
            <dd className="font-medium">{user.name}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
            <dt className="text-muted-foreground">ফোন নম্বর</dt>
            <dd className="font-medium">{user.phoneNumber ?? "—"}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
            <dt className="text-muted-foreground">অবস্থা</dt>
            <dd className="font-medium">{user.status ?? "active"}</dd>
          </div>
        </dl>
        <p className="mt-4 rounded-xl bg-card-elevated px-4 py-3 text-xs text-muted-foreground">
          {bn.placeholderNote} আসল {roleLabel(role)} dashboard আসবে{" "}
          {DASHBOARD_PHASES[role]}-এ।
        </p>
      </section>
    </main>
  );
}

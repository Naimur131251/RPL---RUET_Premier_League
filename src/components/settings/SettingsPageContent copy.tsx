import { requireRole, requireSignedIn } from "@/lib/require-role";
import { type Role } from "@/lib/roles";
import SignOutButton from "@/components/auth/SignOutButton";
import RoleSwitcher from "@/components/dashboard/RoleSwitcher";
import SettingsPanel from "./SettingsPanel";
import SettingsHeader from "./SettingsHeader";

/**
 * Shared settings page body (Phase 4). With a role it is guarded by
 * that role; without one any signed-in user may open it (/settings).
 * Every variant renders the same SettingsPanel (theme + language).
 */
export default async function SettingsPageContent({ role }: { role?: Role }) {
  const user = role ? await requireRole(role) : await requireSignedIn();
  const roles = user.roles ?? ["player"];

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-10">
      <header className="flex flex-col gap-4 rounded-2xl bg-navy-950 px-6 py-5 shadow-lg dark:bg-card">
        <div className="flex items-start justify-between gap-4">
          <SettingsHeader name={user.name} role={role} />
          <SignOutButton />
        </div>
        <RoleSwitcher roles={roles} />
      </header>

      <SettingsPanel />
    </main>
  );
}

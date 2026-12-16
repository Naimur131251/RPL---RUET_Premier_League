import { requireRole, requireSignedIn } from "@/lib/require-role";
import type { Role } from "@/lib/roles";
import SignOutButton from "@/components/auth/SignOutButton";
import RoleSwitcher from "@/components/dashboard/RoleSwitcher";
import SettingsHeader from "./SettingsHeader";
import SettingsPanel from "./SettingsPanel";

/**
 * Shared settings page body (Phase 4). With a role it is guarded by
 * that role; without one any signed-in user may open it (/settings).
 * Every variant renders the same SettingsPanel (theme + language).
 */
export default async function SettingsPageContent({ role }: { role?: Role }) {
  const user = role ? await requireRole(role) : await requireSignedIn();
  const roles = user.roles ?? ["player"];

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-6 sm:px-6 sm:pt-10">
      <header className="rpl-hero flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <SettingsHeader name={user.name} role={role} />
          <SignOutButton />
        </div>
        <RoleSwitcher roles={roles} />
      </header>

      <SettingsPanel />
    </main>
  );
}

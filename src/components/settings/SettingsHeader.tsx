"use client";

import RplIcon from "@/components/icons/RplIcon";
import { useLanguage } from "@/components/language/LanguageProvider";
import { roleLabel, type Role } from "@/lib/roles";

/**
 * Settings page header title block (Pack 11). SettingsPageContent is
 * a server component and used to read the Bangla dictionary directly
 * (bn.settings), so the heading stayed Bangla in English mode. This
 * client island renders the same lines through the live language.
 */
export default function SettingsHeader({
  name,
  role,
}: {
  name: string | null;
  role?: Role;
}) {
  const { t, lang } = useLanguage();
  return (
    <div className="flex min-w-0 items-center gap-3.5">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gold-400 text-navy-950">
        <RplIcon name="settings" size={22} />
      </span>
      <div className="min-w-0">
      <h1 className="truncate text-xl font-extrabold leading-snug text-gold-400 sm:text-2xl">
        {t("settings")}
      </h1>
      <p className="truncate text-sm leading-snug text-white/70">
        {name}
        {role ? ` (${roleLabel(role, lang)})` : ""}
      </p>
      </div>
    </div>
  );
}

"use client";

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
    <div>
      <h1 className="text-xl font-bold text-gold-400">{t("settings")}</h1>
      <p className="text-sm text-slate-300">
        {name}
        {role ? ` (${roleLabel(role, lang)})` : ""}
      </p>
    </div>
  );
}

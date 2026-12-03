"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { logoutApi } from "@/lib/api";
import { useLanguage } from "@/components/language/LanguageProvider";

export default function SignOutButton() {
  const router = useRouter();
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);

  async function handleSignOut() {
    setLoading(true);
    try {
      // Phase 3: delete this device's record on the Express server
      // first (its refresh token dies with it, freeing the device
      // slot), then end the Better Auth session. logoutApi() never
      // throws and clears the locally stored JWT pair either way.
      await logoutApi();
      await authClient.signOut();
      router.push("/");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={loading}
      className="flex items-center gap-2 rounded-full bg-crimson-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-crimson-500 disabled:opacity-60"
    >
      <LogOut className="h-4 w-4" aria-hidden />
      {loading ? t("signingOut") : t("signOut")}
    </button>
  );
}

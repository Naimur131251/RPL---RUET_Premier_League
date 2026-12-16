"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import RplIcon from "@/components/icons/RplIcon";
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
      className="rpl-btn rpl-btn-primary"
    >
      <RplIcon name="logout" size={18} />
      {loading ? t("signingOut") : t("signOut")}
    </button>
  );
}

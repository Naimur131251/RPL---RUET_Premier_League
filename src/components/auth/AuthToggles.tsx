"use client";

import LanguageToggle from "@/components/language/LanguageToggle";
import ThemeToggle from "@/components/theme/ThemeToggle";

/** Language + theme toggles for the standalone auth pages. */
export default function AuthToggles() {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-center gap-2 [&_button]:px-4">
      <LanguageToggle />
      <ThemeToggle />
    </div>
  );
}

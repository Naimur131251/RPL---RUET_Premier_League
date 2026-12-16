"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import RplIcon from "@/components/icons/RplIcon";
import { fadeRise } from "@/components/motion/motion";
import { useLanguage } from "@/components/language/LanguageProvider";

/**
 * 404 — branded hero card (DESIGN-SPEC §5), dictionary text in both
 * languages, one small fade-rise entrance. No infinite float/bounce/
 * glow animations.
 */
export default function NotFound() {
  const { t } = useLanguage();
  return (
    <main className="rpl-container flex min-h-dvh items-center justify-center py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <motion.section
        variants={fadeRise}
        initial="hidden"
        animate="visible"
        className="rpl-hero w-full max-w-xl px-6 py-12 text-center text-white sm:px-10"
      >
        <div className="rpl-accent-rule absolute inset-x-0 top-0" aria-hidden />
        <span className="inline-flex items-center gap-2 rounded-full border border-gold-400/40 bg-gold-400/10 px-3.5 py-1.5 text-xs font-bold text-gold-400">
          <RplIcon name="trophy" size={16} />
          <span>{t("notFoundEyebrow")}</span>
        </span>

        <p
          aria-hidden
          className="mt-6 text-7xl leading-tight font-black tracking-tight tabular-nums sm:text-8xl"
        >
          4<span className="text-gold-400">0</span>4
        </p>

        <h1 className="rpl-title mt-4">{t("notFoundTitle")}</h1>
        <p className="rpl-subtitle mx-auto max-w-md text-white/80">
          {t("notFoundText")}
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/" className="rpl-btn rpl-btn-gold rpl-btn-lg">
            <RplIcon name="home" size={18} />
            <span>{t("backToHome")}</span>
          </Link>
          <Link
            href="/tournaments"
            className="rpl-btn rpl-btn-lg border border-white/25 text-white hover:bg-white/10"
          >
            <span className="inline-flex text-gold-400">
              <RplIcon name="compass" size={18} />
            </span>
            <span>{t("exploreTournaments")}</span>
          </Link>
        </div>
      </motion.section>
    </main>
  );
}

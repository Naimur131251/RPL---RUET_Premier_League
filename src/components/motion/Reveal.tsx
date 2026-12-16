"use client";

import { useRef, type ReactNode } from "react";
import { motion, useInView } from "framer-motion";
import { fadeRise, staggerItem, staggerParent } from "./motion";

/**
 * Section fade-rise on scroll into view. Reduced motion is handled
 * by MotionProvider's MotionConfig reducedMotion="user", which drops
 * the transform and keeps content visible.
 *
 * The animate state is driven from useInView instead of relying only
 * on whileInView + viewport.once. That matters when children remount
 * while their section is already on screen (for example, translated
 * cards after a language switch): the section is still in view, so
 * the new children animate to visible instead of staying at the
 * hidden variant's opacity 0.
 *
 * The positive bottom margin starts the reveal slightly BEFORE the
 * section reaches the fold, so content already peeking into the
 * initial viewport (e.g. the About role cards on a tall screen)
 * never sits as an invisible blank gap waiting for a scroll.
 */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px 60px 0px" });

  return (
    <motion.div
      ref={ref}
      className={className}
      variants={fadeRise}
      initial="hidden"
      animate={inView ? "visible" : "hidden"}
      transition={{ delay }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Staggered card grid entrance. Cap at ~12 StaggerItem children for
 * low-end Android; render any further items plainly.
 */
export function Stagger({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px 60px 0px" });

  return (
    <motion.div
      ref={ref}
      className={className}
      variants={staggerParent}
      initial="hidden"
      animate={inView ? "visible" : "hidden"}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div className={className} variants={staggerItem}>
      {children}
    </motion.div>
  );
}

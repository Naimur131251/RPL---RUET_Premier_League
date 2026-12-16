"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { fadeRise, staggerItem, staggerParent } from "./motion";

/**
 * Section fade-rise on scroll into view (once). Reduced motion is
 * handled by MotionProvider's MotionConfig reducedMotion="user",
 * which drops the transform and keeps content visible.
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
  return (
    <motion.div
      className={className}
      variants={fadeRise}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-40px" }}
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
  return (
    <motion.div
      className={className}
      variants={staggerParent}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-40px" }}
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

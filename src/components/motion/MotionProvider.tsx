"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "framer-motion";

/**
 * App-wide motion config: with prefers-reduced-motion, Framer Motion
 * disables transform/layout animations (opacity fades remain), so
 * entrances, springs and indicator slides never fight the user.
 */
export default function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

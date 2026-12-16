import type { Transition, Variants } from "framer-motion";

/**
 * Shared motion recipes (DESIGN-SPEC.md §7). Framer Motion only
 * (framer-motion@^14.14.0 — no second animation library).
 * Rules: 150–350ms, transform/opacity only, reduced-motion respected
 * globally by MotionProvider (MotionConfig reducedMotion="user").
 */

export const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const DUR = {
  fast: 0.18,
  base: 0.25,
  slow: 0.32,
} as const;

export const springSheet: Transition = {
  type: "spring",
  stiffness: 320,
  damping: 34,
  mass: 0.9,
};

export const springDrawer: Transition = {
  type: "spring",
  stiffness: 320,
  damping: 32,
  mass: 0.9,
};

export const springIndicator: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 36,
  mass: 0.8,
};

/** Section fade-rise entrance. */
export const fadeRise: Variants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: DUR.slow, ease: EASE_OUT },
  },
};

/** Card-grid stagger: parent + item (40–60ms between cards). */
export const staggerParent: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.05 } },
};

export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: DUR.base, ease: EASE_OUT },
  },
};

/** Dropdown / popover scale-fade (set transform-origin via className). */
export const popIn: Variants = {
  hidden: { opacity: 0, scale: 0.96, y: -4 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: DUR.fast, ease: EASE_OUT },
  },
  exit: {
    opacity: 0,
    scale: 0.97,
    y: -2,
    transition: { duration: 0.14, ease: EASE_OUT },
  },
};

/** Mobile bottom sheet. */
export const sheetUp: Variants = {
  hidden: { y: "100%" },
  visible: { y: 0, transition: springSheet },
  exit: { y: "100%", transition: { duration: 0.22, ease: EASE_OUT } },
};

/** Left drawer. */
export const drawerIn: Variants = {
  hidden: { x: "-100%" },
  visible: { x: 0, transition: springDrawer },
  exit: { x: "-100%", transition: { duration: 0.22, ease: EASE_OUT } },
};

/** Overlay behind drawer/sheet/modal. */
export const overlayFade: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.2 } },
  exit: { opacity: 0, transition: { duration: 0.18 } },
};

/** Skeleton ↔ content crossfade (wrap in AnimatePresence mode="wait"). */
export const crossfade: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.2, ease: EASE_OUT } },
  exit: { opacity: 0, transition: { duration: 0.15, ease: EASE_OUT } },
};

"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { motion, AnimatePresence } from "framer-motion";

const SHOWN_KEY = "rpl:splash-shown";

function subscribe() {
  return () => {};
}

function getShownSnapshot() {
  try {
    return sessionStorage.getItem(SHOWN_KEY) === "1";
  } catch {
    return false;
  }
}

function getServerSnapshot() {
  return false;
}

interface SplashScreenProps {
  duration?: number;
  onFinish?: () => void;
}

export default function SplashScreen({
  duration = 2200,
  onFinish,
}: SplashScreenProps) {
  const [visible, setVisible] = useState(true);
  // Once per app session: a refresh or a later full load in the same
  // session does not replay the splash; a fresh app launch does.
  const alreadyShown = useSyncExternalStore(
    subscribe,
    getShownSnapshot,
    getServerSnapshot,
  );

  useEffect(() => {
    if (alreadyShown) return;
    try {
      sessionStorage.setItem(SHOWN_KEY, "1");
    } catch {
      // Storage unavailable — the splash simply replays next load.
    }
    const timer = setTimeout(() => {
      setVisible(false);
      onFinish?.();
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, onFinish, alreadyShown]);

  if (alreadyShown) return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="rpl-splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.45, ease: "easeInOut" }}
          className="fixed inset-0 z-100 flex flex-col items-center justify-center overflow-hidden bg-[#06132b] select-none"
        >
          {/* মূল RPL লোগো কন্টেইনার (শুরু থেকেই দৃশ্যমান) */}
          <motion.div
            initial={{ scale: 0.92, opacity: 1 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
            className="relative flex h-36 w-36 items-center justify-center sm:h-44 sm:w-44"
          >
            {/* চারপাশের সোনালি রাউন্ডেড বর্ডার */}
            <svg
              viewBox="0 0 200 200"
              className="absolute inset-0 h-full w-full drop-shadow-[0_0_14px_rgba(250,204,21,0.2)]"
              fill="none"
            >
              <motion.rect
                x="10"
                y="10"
                width="180"
                height="180"
                rx="38"
                stroke="#facc15"
                strokeWidth="9"
                strokeLinecap="round"
                initial={{ pathLength: 0.15, opacity: 1 }}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{
                  duration: 0.9,
                  ease: "easeInOut",
                }}
              />
            </svg>

            {/* মাঝখানের বোল্ড RPL লেখা + শাইন ইফেক্ট */}
            <motion.div
              initial={{ opacity: 0.4, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{
                duration: 0.5,
                ease: "easeOut",
              }}
              className="relative overflow-hidden px-2"
            >
              <span className="block text-4xl font-black tracking-wider text-gold-400 sm:text-5xl">
                RPL
              </span>

              {/* লেখার ওপর দিয়ে আলোর ঝলক (Light Sweep) */}
              <motion.span
                initial={{ x: "-130%" }}
                animate={{ x: "180%" }}
                transition={{
                  delay: 0.75,
                  duration: 0.85,
                  ease: "easeInOut",
                }}
                className="pointer-events-none absolute inset-0 w-1/2 -skew-x-12 bg-linear-to-r from-transparent via-white/45 to-transparent"
              />
            </motion.div>
          </motion.div>

          {/* নিচের সূক্ষ্ম লোডিং বার */}
          <div className="mt-8 h-1 w-32 overflow-hidden rounded-full bg-white/10">
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: "0%" }}
              transition={{
                duration: duration / 1000,
                ease: "easeInOut",
              }}
              className="h-full w-full rounded-full bg-gold-400"
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

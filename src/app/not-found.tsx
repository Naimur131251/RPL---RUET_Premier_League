"use client";

import Link from "next/link";
import { Home, Trophy, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="relative flex min-h-[80vh] w-full flex-col items-center justify-center overflow-hidden px-4 py-16 text-center select-none">
      {/* একই ফাইলে সব স্মুথ অ্যানিমেশন */}
      <style>{`
        @keyframes rplFloatSlow {
          0%, 100% {
            transform: translateY(0px) rotate(0deg);
          }
          50% {
            transform: translateY(-12px) rotate(3deg);
          }
        }
        @keyframes rplDigitBounce {
          0%, 100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-10px);
          }
        }
        @keyframes rplPulseGlow {
          0%, 100% {
            opacity: 0.25;
            transform: scale(1);
          }
          50% {
            opacity: 0.45;
            transform: scale(1.12);
          }
        }
        @keyframes rplFadeSlideUp {
          0% {
            opacity: 0;
            transform: translateY(16px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .rpl-float-badge {
          animation: rplFloatSlow 4s ease-in-out infinite;
        }
        .rpl-digit-1 {
          animation: rplDigitBounce 3s ease-in-out infinite;
        }
        .rpl-digit-2 {
          animation: rplDigitBounce 3s ease-in-out 0.35s infinite;
        }
        .rpl-digit-3 {
          animation: rplDigitBounce 3s ease-in-out 0.7s infinite;
        }
        .rpl-bg-glow {
          animation: rplPulseGlow 5s ease-in-out infinite;
        }
        .rpl-content-in {
          animation: rplFadeSlideUp 0.6s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>

      {/* ব্যাকগ্রাউন্ডে সফট গ্লো অরব */}
      <div className="rpl-bg-glow pointer-events-none absolute h-72 w-72 rounded-full bg-amber-400/20 blur-3xl dark:bg-gold-400/15" />

      {/* ভাসমান RPL ব্যাজ */}
      <div className="rpl-float-badge mb-4 inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-amber-600 shadow-sm backdrop-blur-sm dark:border-gold-400/30 dark:bg-gold-400/10 dark:text-gold-400">
        <Trophy className="h-3.5 w-3.5" aria-hidden />
        <span>RPL · Page Out of Bounds</span>
      </div>

      {/* ঢেউ খেলানো বড় 404 সংখ্যা */}
      <div className="relative flex items-center justify-center gap-1 text-8xl font-black tracking-tight sm:text-9xl">
        <span className="rpl-digit-1 bg-linear-to-b from-slate-900 to-slate-500 bg-clip-text text-transparent dark:from-white dark:to-slate-400">
          4
        </span>
        <span className="rpl-digit-2 bg-linear-to-b from-amber-500 via-gold-400 to-crimson-600 bg-clip-text text-transparent drop-shadow-[0_4px_20px_rgba(250,204,21,0.25)]">
          0
        </span>
        <span className="rpl-digit-3 bg-linear-to-b from-slate-900 to-slate-500 bg-clip-text text-transparent dark:from-white dark:to-slate-400">
          4
        </span>
      </div>

      {/* মেসেজ ও বাটন */}
      <div className="rpl-content-in mt-4 max-w-md">
        <h1 className="text-2xl font-extrabold text-foreground sm:text-3xl">
          পৃষ্ঠাটি খুঁজে পাওয়া যায়নি
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground sm:text-base">
          আপনি যে লিংকটি খুঁজছেন সেটি সম্ভবত সরিয়ে ফেলা হয়েছে অথবা ঠিকানাটি ভুল
          লেখা হয়েছে।
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full bg-gold-400 px-6 py-3 text-sm font-bold text-navy-950 shadow-md transition-all duration-300 hover:-translate-y-0.5 hover:bg-gold-500 hover:shadow-lg"
          >
            <Home className="h-4 w-4" aria-hidden />
            <span>হোম পেজে ফিরে যান</span>
          </Link>

          <Link
            href="/tournaments"
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-6 py-3 text-sm font-bold text-foreground shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-amber-500/50 hover:bg-card-elevated dark:hover:border-gold-400/50"
          >
            <Compass
              className="h-4 w-4 text-amber-600 dark:text-gold-400"
              aria-hidden
            />
            <span>টুর্নামেন্ট দেখুন</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

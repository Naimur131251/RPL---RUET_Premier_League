"use client";

import { useLanguage } from "./language/LanguageProvider";

export interface LoadingRplTextProps {
  label?: string;
  fullScreen?: boolean;
  className?: string;
}

export default function LoadingFallback({
  label,
  fullScreen = true,
  className = "",
}: LoadingRplTextProps) {
  const { t } = useLanguage();

  // যদি বাইরে থেকে label পাস না করা হয়, তবে ট্রান্সলেশন ফাংশন t() ব্যবহার করবে, নতুবা ডিফল্ট টেক্সট দেখাবে
  const displayLabel = label ?? (t ? t("loading_rpl") : "LOADING RPL");

  return (
    <div
      role="status"
      aria-live="polite"
      className={`${
        fullScreen
          ? "fixed inset-0 z-50 flex items-center justify-center bg-navy-950/80 backdrop-blur-sm"
          : "flex min-h-50 w-full items-center justify-center"
      } ${className}`}
    >
      <div className="inline-flex items-center gap-3.5 select-none">
        {/* বাম পাশের রোটেটিং রিং + গ্লো ডট (সাইজ বাড়ানো হয়েছে) */}
        <span className="relative flex h-6 w-6 items-center justify-center">
          <svg
            className="h-6 w-6 animate-spin text-crimson-500"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <circle
              className="opacity-20"
              cx="12"
              cy="12"
              r="9"
              stroke="currentColor"
              strokeWidth="2.5"
            />
            <path
              className="opacity-95"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              d="M21 12a9 9 0 0 0-9-9"
            />
          </svg>
          <span className="absolute h-2 w-2 rounded-full bg-gold-400" />
        </span>

        {/* LOADING RPL + ফেড-ওয়েভ ডট (ফন্ট সাইজ বাড়ানো হয়েছে) */}
        <span className="inline-flex items-baseline text-base font-extrabold tracking-[0.22em] text-white uppercase">
          <span>{displayLabel}</span>
          <span className="ml-1 inline-flex tracking-normal text-crimson-500">
            <span
              className="animate-pulse font-black"
              style={{ animationDelay: "0ms", animationDuration: "1s" }}
            >
              .
            </span>
            <span
              className="animate-pulse font-black"
              style={{ animationDelay: "200ms", animationDuration: "1s" }}
            >
              .
            </span>
            <span
              className="animate-pulse font-black"
              style={{ animationDelay: "400ms", animationDuration: "1s" }}
            >
              .
            </span>
          </span>
        </span>
      </div>
    </div>
  );
}

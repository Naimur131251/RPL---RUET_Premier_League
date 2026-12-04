"use client";

import { Suspense, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import PublicHeader from "./PublicHeader";
import PublicFooter from "./PublicFooter";
import FloatingChat from "@/components/chat/FloatingChat";
import InstallPrompt from "@/components/InstallPrompt";

/**
 * Shell for all public pages (Phase 5): public header + footer and a
 * TanStack Query client. It is applied per-page (each public page
 * wraps its content in <PublicShell>) rather than in the root layout,
 * so the guarded dashboard/auth pages keep exactly their Phase 2–4
 * chrome — nothing about them changes.
 */
export default function PublicShell({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            staleTime: 30_000,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <div className="flex min-h-full flex-1 flex-col">
        {/* PublicHeader reads usePathname() — it needs its own Suspense
            boundary for static prerendering (Next 16 cache components). */}
        <Suspense fallback={<div className="h-16 bg-navy-950" aria-hidden />}>
          <PublicHeader />
        </Suspense>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
          {children}
        </main>
        <PublicFooter />
        {/* Round 4 follow-up: the floating chat bubble also lives on
            public pages — FloatingChat hides itself when signed out.
            Suspense for the same usePathname reason as the header. */}
        <Suspense fallback={null}>
          <FloatingChat />
        </Suspense>
        {/* The PWA install banner also shows on public pages, so a
            first-time visitor can install before ever logging in. It
            renders only while the browser offers an install and the
            visitor has not dismissed it before. */}
        <InstallPrompt />
      </div>
    </QueryClientProvider>
  );
}

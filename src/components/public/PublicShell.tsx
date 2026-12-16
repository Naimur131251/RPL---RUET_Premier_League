"use client";

import { Suspense, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import PublicHeader from "./PublicHeader";
import PublicFooter from "./PublicFooter";
import FloatingChat from "@/components/chat/FloatingChat";
import InstallPrompt from "@/components/InstallPrompt";

/**
 * Shell for all public pages: public header (with mobile bottom nav)
 * + footer and a TanStack Query client. It is applied per-page (each
 * public page wraps its content in <PublicShell>) rather than in the
 * root layout, so the guarded dashboard/auth pages keep exactly their
 * own chrome — nothing about them changes.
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
        <Suspense
          fallback={
            <div className="h-[4.1875rem] border-b border-chrome-border bg-chrome" aria-hidden />
          }
        >
          <PublicHeader />
        </Suspense>
        {/* Bottom padding clears the fixed mobile bottom nav
            (hidden ≥1280px, where the inline nav takes over). The
            footer carries its own clearance, so main only needs the
            normal page rhythm. */}
        <main className="rpl-container rpl-page flex-1">{children}</main>
        <PublicFooter />
        {/* The floating chat bubble also lives on public pages —
            FloatingChat hides itself when signed out. Suspense for
            the same usePathname reason as the header. */}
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

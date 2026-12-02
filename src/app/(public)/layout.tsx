import type { ReactNode } from "react";
import { SiteFooter } from "@/components/public/SiteFooter";
import { SiteHeader } from "@/components/public/SiteHeader";
import { TopInfoBar } from "@/components/public/TopInfoBar";
import { getNavigationUserContext } from "@/lib/auth/page-guard";

export const dynamic = "force-dynamic";

/**
 * Public Website Route Group Layout.
 * Reads real session/profile state server-side so every public page reflects
 * the authenticated user's name, initials/photo, and portal menu consistently.
 */
export default async function PublicLayout({ children }: { children: ReactNode }) {
  const user = await getNavigationUserContext();

  return (
    <div className="flex min-h-screen w-full max-w-full flex-col overflow-x-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-[#3979D5] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>
      <TopInfoBar />
      <SiteHeader initialUser={user} />
      <main id="main-content" className="w-full max-w-full flex-1">
        {children}
      </main>
      <SiteFooter user={user} />
    </div>
  );
}

import type { ReactNode } from "react";
import { PortalShell } from "@/components/shared/PortalShell";
import {
  getNavigationUserContext,
  requireMemberPageSession,
} from "@/lib/auth/page-guard";

export const dynamic = "force-dynamic";

/**
 * Member Portal Route Group Layout.
 * Enforces member authentication on the server and renders the unified
 * PortalShell (sticky header, role-aware sidebar, contextual breadcrumbs, account menu).
 */
export default async function MemberLayout({ children }: { children: ReactNode }) {
  await requireMemberPageSession();
  const user = await getNavigationUserContext("MEMBER");

  return (
    <PortalShell portal="MEMBER" user={user}>
      {children}
    </PortalShell>
  );
}

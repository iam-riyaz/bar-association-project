import type { ReactNode } from "react";
import { AccessDeniedView } from "@/components/shared/AccessDeniedView";
import { PortalShell } from "@/components/shared/PortalShell";
import {
  getNavigationUserContext,
  requireAdminPageSession,
} from "@/lib/auth/page-guard";

export const dynamic = "force-dynamic";

/**
 * Administrative Dashboard Route Group Layout.
 * Enforces admin authentication on the server, blocks Member cross-portal entry
 * with a structured 403 view, and renders the permission-filtered PortalShell.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const auth = await requireAdminPageSession();

  if (auth.status === "forbidden_portal") {
    const memberNavUser = await getNavigationUserContext("MEMBER");
    return (
      <PortalShell portal="MEMBER" user={memberNavUser}>
        <AccessDeniedView
          reason="forbidden_portal"
          userRole={auth.memberSession.role}
        />
      </PortalShell>
    );
  }

  const user = await getNavigationUserContext("ADMIN");

  return (
    <PortalShell portal="ADMIN" user={user}>
      {children}
    </PortalShell>
  );
}

import { Metadata } from "next";
import Link from "next/link";
import { AccessDeniedView } from "@/components/shared/AccessDeniedView";
import { SectionHeader } from "@/components/ui";
import { UsersManagementClient } from "@/components/admin/users/UsersManagementClient";
import { ROUTES } from "@/config/routes";
import { checkAdminPagePermission } from "@/lib/auth/page-guard";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { hasPermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "User Management | BAMS Admin",
  description: "Manage staff and administrative user accounts",
};

export default async function AdminUsersPage() {
  const guard = await checkAdminPagePermission(PERMISSIONS.USERS_VIEW, ROUTES.ADMIN.USERS);
  if (!guard.allowed) {
    return (
      <AccessDeniedView
        reason={guard.reason}
        userRole={guard.reason === "forbidden_portal" ? guard.userRole : guard.session.role}
        requiredPermissions={guard.reason === "missing_permission" ? guard.required : []}
      />
    );
  }
  const session = guard.session;

  const [users, roles] = await Promise.all([
    prisma.user.findMany({
      where: { deletedAt: null },
      take: 30,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        email: true,
        mobile: true,
        fullName: true,
        status: true,
        lastLoginAt: true,
        createdAt: true,
        role: { select: { id: true, code: true, name: true } },
        member: { select: { id: true, membershipNumber: true } },
      },
    }),
    prisma.role.findMany({
      orderBy: [{ isSystem: "desc" }, { name: "asc" }],
      select: { code: true, name: true },
    }),
  ]);

  const serializedUsers = users.map((u) => ({
    ...u,
    lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
    createdAt: u.createdAt.toISOString(),
  }));

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-6">
      <SectionHeader
        eyebrow="Access & Identity"
        title="User & Staff Account Management"
        actions={
          hasPermission(session, PERMISSIONS.ROLES_VIEW) ? (
            <Link
              href={ROUTES.ADMIN.ROLES}
              className="inline-flex h-9 items-center rounded-lg border border-[#E2E7EE] bg-white px-3.5 text-xs font-medium text-[#202631] transition hover:border-[#3979D5]/40 hover:bg-[#EAF1FC]"
            >
              Roles &amp; Permissions Matrix &rarr;
            </Link>
          ) : null
        }
      />

      <UsersManagementClient
        initialUsers={serializedUsers}
        roles={roles}
        canCreate={hasPermission(session, PERMISSIONS.USERS_CREATE)}
        canEdit={hasPermission(session, PERMISSIONS.USERS_EDIT)}
        canDelete={hasPermission(session, PERMISSIONS.USERS_DELETE)}
        actorRole={session.role}
      />
    </main>
  );
}

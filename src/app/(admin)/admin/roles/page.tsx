import Link from "next/link";
import { RolesManagerClient } from "@/components/admin/RolesManagerClient";
import { AccessDeniedView } from "@/components/shared/AccessDeniedView";
import { SectionHeader } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { checkAdminPagePermission } from "@/lib/auth/page-guard";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { hasPermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export default async function AdminRolesPage() {
  const guard = await checkAdminPagePermission(PERMISSIONS.ROLES_VIEW, ROUTES.ADMIN.ROLES);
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

  const [roles, allPermissions, auditLogs] = await Promise.all([
    prisma.role.findMany({
      orderBy: [{ isSystem: "desc" }, { name: "asc" }],
      include: {
        permissions: { include: { permission: true } },
        _count: { select: { users: true } },
      },
    }),
    prisma.permission.findMany({
      orderBy: [{ module: "asc" }, { code: "asc" }],
    }),
    prisma.activityLog.findMany({
      where: {
        action: {
          in: [
            "ROLE_CREATED",
            "ROLE_PERMISSIONS_UPDATED",
            "ROLE_DELETED",
            "SUPER_ADMIN_MODIFICATION_BLOCKED",
            "USER_ROLE_CHANGED",
          ],
        },
      },
      orderBy: { createdAt: "desc" },
      take: 15,
      include: { actor: { select: { fullName: true } } },
    }),
  ]);

  const roleSummaries = roles.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description,
    isSystem: r.isSystem,
    usersCount: r._count.users,
    permissions: r.permissions.map((rp) => rp.permission.code),
  }));

  const recentAuditLogs = auditLogs.map((log) => ({
    id: log.id,
    action: log.action,
    entityType: log.entityType,
    actorName: log.actor?.fullName ?? "System",
    createdAt: log.createdAt.toISOString().slice(0, 19).replace("T", " "),
    details: log.details ? JSON.stringify(log.details) : "—",
  }));

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <SectionHeader
        eyebrow="RBAC Governance"
        title="Roles & Permission Matrix"
        actions={
          hasPermission(session, PERMISSIONS.USERS_VIEW) ? (
            <Link
              href={ROUTES.ADMIN.USERS}
              className="inline-flex h-9 items-center rounded-lg border border-[#E2E7EE] bg-white px-3.5 text-xs font-medium text-[#202631] transition hover:border-[#3979D5]/40 hover:bg-[#EAF1FC]"
            >
              Manage Staff Accounts &rarr;
            </Link>
          ) : null
        }
      />

      <RolesManagerClient
        initialRoles={roleSummaries}
        allPermissions={allPermissions}
        canManage={hasPermission(session, PERMISSIONS.ROLES_MANAGE)}
        recentAuditLogs={recentAuditLogs}
      />
    </main>
  );
}

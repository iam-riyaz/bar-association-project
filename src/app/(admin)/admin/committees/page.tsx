import { Metadata } from "next";
import { AccessDeniedView } from "@/components/shared/AccessDeniedView";
import { ROUTES } from "@/config/routes";
import { checkAdminPagePermission } from "@/lib/auth/page-guard";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import {
  CommitteesManagementClient,
  type CommitteeSessionItem,
} from "@/components/admin/committees/CommitteesManagementClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Committees | BAMS Admin",
  description: "Manage Bar Association committee sessions and leadership",
};

export default async function AdminCommitteesPage() {
  const guard = await checkAdminPagePermission(
    PERMISSIONS.COMMITTEES_VIEW,
    ROUTES.ADMIN.COMMITTEES
  );
  if (!guard.allowed) {
    return (
      <AccessDeniedView
        reason={guard.reason}
        userRole={guard.reason === "forbidden_portal" ? guard.userRole : guard.session.role}
        requiredPermissions={guard.reason === "missing_permission" ? guard.required : []}
      />
    );
  }

  const [total, items] = await Promise.all([
    prisma.committeeSession.count({ where: { deletedAt: null } }),
    prisma.committeeSession.findMany({
      where: { deletedAt: null },
      take: 20,
      orderBy: [{ isCurrent: "desc" }, { startDate: "desc" }],
      include: {
        members: {
          where: { deletedAt: null },
          orderBy: { displayOrder: "asc" },
        },
      },
    }),
  ]);

  const serialized = items.map((c) => ({
    ...c,
    startDate: c.startDate.toISOString(),
    endDate: c.endDate ? c.endDate.toISOString() : null,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    deletedAt: c.deletedAt ? c.deletedAt.toISOString() : null,
    members: c.members.map((m) => ({
      ...m,
      createdAt: m.createdAt.toISOString(),
      updatedAt: m.updatedAt.toISOString(),
      deletedAt: m.deletedAt ? m.deletedAt.toISOString() : null,
    })),
  }));

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <CommitteesManagementClient
        initialItems={serialized as unknown as CommitteeSessionItem[]}
        initialMeta={{
          total,
          page: 1,
          pageSize: 20,
          totalPages: Math.max(1, Math.ceil(total / 20)),
        }}
      />
    </main>
  );
}

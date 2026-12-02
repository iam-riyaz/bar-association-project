import { Metadata } from "next";
import { AccessDeniedView } from "@/components/shared/AccessDeniedView";
import { ROUTES } from "@/config/routes";
import { checkAdminPagePermission } from "@/lib/auth/page-guard";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import {
  ElectionsManagementClient,
  type ElectionItem,
} from "@/components/admin/elections/ElectionsManagementClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Elections | BAMS Admin",
  description: "Manage Bar Association election sessions and voting",
};

export default async function AdminElectionsPage() {
  const guard = await checkAdminPagePermission(
    PERMISSIONS.ELECTIONS_VIEW,
    ROUTES.ADMIN.ELECTIONS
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
    prisma.election.count({ where: { deletedAt: null } }),
    prisma.election.findMany({
      where: { deletedAt: null },
      take: 20,
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: { candidates: true, nominations: true, voterList: true, results: true },
        },
      },
    }),
  ]);

  const serialized = items.map((e) => ({
    ...e,
    nominationStart: e.nominationStart.toISOString(),
    nominationEnd: e.nominationEnd.toISOString(),
    scrutinyDate: e.scrutinyDate ? e.scrutinyDate.toISOString() : null,
    pollingDate: e.pollingDate ? e.pollingDate.toISOString() : null,
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
    deletedAt: e.deletedAt ? e.deletedAt.toISOString() : null,
  }));

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <ElectionsManagementClient
        initialItems={serialized as unknown as ElectionItem[]}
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

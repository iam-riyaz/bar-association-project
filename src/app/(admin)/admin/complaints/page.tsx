import { Metadata } from "next";
import { AccessDeniedView } from "@/components/shared/AccessDeniedView";
import { ROUTES } from "@/config/routes";
import { checkAdminPagePermission } from "@/lib/auth/page-guard";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import {
  ComplaintsManagementClient,
  type ComplaintItem,
} from "@/components/admin/complaints/ComplaintsManagementClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Grievances & Complaints | BAMS Admin",
  description: "Manage member grievances and disputes",
};

export default async function AdminComplaintsPage() {
  const guard = await checkAdminPagePermission(
    PERMISSIONS.COMPLAINTS_VIEW,
    ROUTES.ADMIN.COMPLAINTS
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
    prisma.complaint.count({ where: { deletedAt: null } }),
    prisma.complaint.findMany({
      where: { deletedAt: null },
      take: 20,
      orderBy: { createdAt: "desc" },
      include: {
        member: { select: { id: true, membershipNumber: true, fullName: true } },
        assignments: {
          where: { isActive: true },
          include: { assignedTo: { select: { id: true, fullName: true, email: true } } },
        },
      },
    }),
  ]);

  const serialized = items.map((c) => ({
    ...c,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    resolvedAt: c.resolvedAt ? c.resolvedAt.toISOString() : null,
    deletedAt: c.deletedAt ? c.deletedAt.toISOString() : null,
  }));

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <ComplaintsManagementClient
        initialItems={serialized as unknown as ComplaintItem[]}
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

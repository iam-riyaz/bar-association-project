import { Metadata } from "next";
import { AccessDeniedView } from "@/components/shared/AccessDeniedView";
import { ROUTES } from "@/config/routes";
import { checkAdminPagePermission } from "@/lib/auth/page-guard";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import {
  InternsManagementClient,
  type InternItem,
} from "@/components/admin/interns/InternsManagementClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Intern Registrations | BAMS Admin",
  description: "Manage advocate intern registrations and student affiliations",
};

export default async function AdminInternsPage() {
  const guard = await checkAdminPagePermission(PERMISSIONS.INTERNS_VIEW, ROUTES.ADMIN.INTERNS);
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
    prisma.internRegistration.count({ where: { deletedAt: null } }),
    prisma.internRegistration.findMany({
      where: { deletedAt: null },
      take: 20,
      orderBy: { createdAt: "desc" },
      include: {
        supervisingMember: { select: { id: true, membershipNumber: true, fullName: true } },
      },
    }),
  ]);

  const serialized = items.map((i) => ({
    ...i,
    internshipStart: i.internshipStart.toISOString(),
    internshipEnd: i.internshipEnd.toISOString(),
    createdAt: i.createdAt.toISOString(),
    updatedAt: i.updatedAt.toISOString(),
    deletedAt: i.deletedAt ? i.deletedAt.toISOString() : null,
  }));

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <InternsManagementClient
        initialItems={serialized as unknown as InternItem[]}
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

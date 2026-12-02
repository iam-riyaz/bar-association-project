import { Metadata } from "next";
import { AccessDeniedView } from "@/components/shared/AccessDeniedView";
import { ROUTES } from "@/config/routes";
import { checkAdminPagePermission } from "@/lib/auth/page-guard";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { prisma } from "@/lib/db/prisma";
import {
  ClerksManagementClient,
  type ClerkItem,
} from "@/components/admin/clerks/ClerksManagementClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Clerk Registrations | BAMS Admin",
  description: "Manage advocate clerk registrations and credentials",
};

export default async function AdminClerksPage() {
  const guard = await checkAdminPagePermission(PERMISSIONS.CLERKS_VIEW, ROUTES.ADMIN.CLERKS);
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
    prisma.clerkRegistration.count({ where: { deletedAt: null } }),
    prisma.clerkRegistration.findMany({
      where: { deletedAt: null },
      take: 20,
      orderBy: { createdAt: "desc" },
      include: {
        supervisingMember: { select: { id: true, membershipNumber: true, fullName: true } },
      },
    }),
  ]);

  const serialized = items.map((c) => ({
    ...c,
    validUntil: c.validUntil ? c.validUntil.toISOString() : null,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
    deletedAt: c.deletedAt ? c.deletedAt.toISOString() : null,
  }));

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <ClerksManagementClient
        initialItems={serialized as unknown as ClerkItem[]}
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

import { Metadata } from "next";
import { AccessDeniedView } from "@/components/shared/AccessDeniedView";
import { ROUTES } from "@/config/routes";
import { checkAdminPagePermission } from "@/lib/auth/page-guard";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { hasPermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import {
  ApplicationsManagementClient,
  type ApplicationItem,
} from "@/components/admin/applications/ApplicationsManagementClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Membership Applications | BAMS Admin",
  description: "Review and manage advocate membership applications",
};

export default async function AdminApplicationsPage() {
  const guard = await checkAdminPagePermission(
    PERMISSIONS.APPLICATIONS_VIEW,
    ROUTES.ADMIN.APPLICATIONS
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
  const session = guard.session;
  const canApprove = hasPermission(session, PERMISSIONS.APPLICATIONS_APPROVE);
  const canReject = hasPermission(session, PERMISSIONS.APPLICATIONS_REJECT);

  const [total, items] = await Promise.all([
    prisma.membershipApplication.count({ where: { deletedAt: null } }),
    prisma.membershipApplication.findMany({
      where: { deletedAt: null },
      take: 20,
      orderBy: { createdAt: "desc" },
      include: {
        category: { select: { id: true, code: true, name: true } },
        documents: {
          select: { id: true, documentType: true, fileName: true, verificationStatus: true },
        },
      },
    }),
  ]);

  const serialized = items.map((app) => ({
    ...app,
    createdAt: app.createdAt.toISOString(),
    enrollmentDate: app.enrollmentDate.toISOString(),
    dateOfBirth: app.dateOfBirth ? app.dateOfBirth.toISOString() : null,
    reviewedAt: app.reviewedAt ? app.reviewedAt.toISOString() : null,
    updatedAt: app.updatedAt.toISOString(),
    deletedAt: app.deletedAt ? app.deletedAt.toISOString() : null,
  }));

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <ApplicationsManagementClient
        initialItems={serialized as unknown as ApplicationItem[]}
        initialMeta={{
          total,
          page: 1,
          pageSize: 20,
          totalPages: Math.max(1, Math.ceil(total / 20)),
        }}
        canApprove={canApprove}
        canReject={canReject}
      />
    </main>
  );
}

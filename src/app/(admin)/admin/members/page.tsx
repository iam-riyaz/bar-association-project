import Link from "next/link";
import { MemberManagementClient } from "@/components/admin/members/MemberManagementClient";
import { AccessDeniedView } from "@/components/shared/AccessDeniedView";
import { SectionHeader } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { checkAdminPagePermission } from "@/lib/auth/page-guard";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { hasPermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { computeRenewalStatus } from "@/lib/members/helpers";

export const dynamic = "force-dynamic";

export default async function AdminMembersPage() {
  const guard = await checkAdminPagePermission(PERMISSIONS.MEMBERS_VIEW, ROUTES.ADMIN.MEMBERS);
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

  const [total, initialMembersRaw, categories, statsRaw] = await Promise.all([
    prisma.member.count({ where: { deletedAt: null } }),
    prisma.member.findMany({
      where: { deletedAt: null },
      take: 15,
      orderBy: { createdAt: "desc" },
      include: {
        category: { select: { id: true, code: true, name: true, durationMonths: true } },
        idCards: {
          where: { status: "ACTIVE" },
          take: 1,
          select: { id: true, cardNumber: true, status: true },
        },
        documents: { where: { deletedAt: null }, select: { verificationStatus: true } },
      },
    }),
    prisma.membershipCategory.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { code: true, name: true },
    }),
    Promise.all([
      prisma.member.count({ where: { deletedAt: null } }),
      prisma.member.count({ where: { deletedAt: null, status: "ACTIVE" } }),
      prisma.member.count({ where: { deletedAt: null, status: "SUSPENDED" } }),
      prisma.member.count({
        where: {
          deletedAt: null,
          OR: [{ status: "EXPIRED" }, { status: "ACTIVE", validUntil: { lt: new Date() } }],
        },
      }),
      prisma.member.count({
        where: {
          deletedAt: null,
          status: "ACTIVE",
          validUntil: {
            gte: new Date(),
            lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          },
        },
      }),
      prisma.member.count({ where: { deletedAt: { not: null } } }),
    ]),
  ]);

  const initialMembers = initialMembersRaw.map((m) => {
    const renewal = computeRenewalStatus(m);
    const verifiedDocs = m.documents.filter((d) => d.verificationStatus === "VERIFIED").length;
    return {
      id: m.id,
      membershipNumber: m.membershipNumber,
      enrollmentNumber: m.enrollmentNumber,
      enrollmentDate: m.enrollmentDate.toISOString(),
      stateBarCouncil: m.stateBarCouncil,
      copNumber: m.copNumber,
      fullName: m.fullName,
      email: m.email,
      mobile: m.mobile,
      chamberAddress: m.chamberAddress,
      status: m.status,
      joinedAt: m.joinedAt.toISOString(),
      validUntil: m.validUntil ? m.validUntil.toISOString() : null,
      deletedAt: m.deletedAt ? m.deletedAt.toISOString() : null,
      showInPublicDirectory: m.showInPublicDirectory,
      category: m.category,
      activeIdCard: m.idCards[0] ?? null,
      renewalStatus: renewal.renewalStatus,
      daysUntilExpiry: renewal.daysUntilExpiry,
      documentSummary: {
        totalDocs: m.documents.length,
        verifiedDocs,
        pendingDocs: m.documents.filter((d) => d.verificationStatus === "PENDING").length,
        rejectedDocs: m.documents.filter((d) => d.verificationStatus === "REJECTED").length,
      },
      lastPayment: null,
    };
  });

  const [totalActive, activeCount, suspendedCount, overdueCount, dueSoonCount, deactivatedCount] =
    statsRaw;

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <SectionHeader
        eyebrow="Administrative Roll"
        title="Member Management System"
        actions={
          <>
            <Link
              href={ROUTES.ADMIN.APPLICATIONS}
              className="inline-flex h-9 items-center rounded-lg border border-[#E2E7EE] bg-white px-3.5 text-xs font-medium text-[#202631] transition hover:border-[#3979D5]/40 hover:bg-[#EAF1FC]"
            >
              Pending Applications &rarr;
            </Link>
            <Link
              href={ROUTES.ADMIN.RENEWALS}
              className="inline-flex h-9 items-center rounded-lg border border-[#E2E7EE] bg-white px-3.5 text-xs font-medium text-[#202631] transition hover:border-[#3979D5]/40 hover:bg-[#EAF1FC]"
            >
              Renewals &rarr;
            </Link>
          </>
        }
      />

      <MemberManagementClient
        initialMembers={initialMembers}
        initialMeta={{
          total,
          page: 1,
          pageSize: 15,
          totalPages: Math.max(1, Math.ceil(total / 15)),
          categories,
          summary: {
            totalActiveRecords: totalActive,
            active: activeCount,
            suspended: suspendedCount,
            overdue: overdueCount,
            dueSoon: dueSoonCount,
            deactivated: deactivatedCount,
          },
        }}
        canCreate={hasPermission(session, PERMISSIONS.MEMBERS_CREATE)}
        canEdit={hasPermission(session, PERMISSIONS.MEMBERS_EDIT)}
        canDelete={hasPermission(session, PERMISSIONS.MEMBERS_DELETE)}
        canExport={hasPermission(session, PERMISSIONS.MEMBERS_EXPORT)}
      />
    </main>
  );
}

import Link from "next/link";
import { AccessDeniedView } from "@/components/shared/AccessDeniedView";
import { SectionHeader } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { checkAdminPagePermission } from "@/lib/auth/page-guard";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { hasPermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { computeDocumentExpiryStatus, getDocumentCategoryLabel } from "@/lib/documents/constants";
import { DocumentManagementClient } from "@/components/admin/documents/DocumentManagementClient";

export const dynamic = "force-dynamic";

export default async function AdminDocumentsPage() {
  const guard = await checkAdminPagePermission(PERMISSIONS.DOCUMENTS_VIEW, ROUTES.ADMIN.DOCUMENTS);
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

  const canVerify =
    hasPermission(session, PERMISSIONS.DOCUMENTS_VERIFY) ||
    session.role === "SUPER_ADMIN" ||
    session.role === "ADMIN";

  const now = new Date();
  const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const [total, documents, pendingCount, verifiedCount, rejectedCount, expiringSoonCount, expiredCount] =
    await Promise.all([
      prisma.memberDocument.count({ where: { deletedAt: null, isLatest: true } }),
      prisma.memberDocument.findMany({
        where: { deletedAt: null, isLatest: true },
        include: {
          member: {
            select: {
              id: true,
              fullName: true,
              membershipNumber: true,
              enrollmentNumber: true,
              status: true,
            },
          },
          application: {
            select: {
              id: true,
              applicationNumber: true,
              fullName: true,
              status: true,
            },
          },
          verifiedBy: {
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          },
          uploader: {
            select: {
              id: true,
              fullName: true,
              email: true,
            },
          },
        },
        orderBy: [{ createdAt: "desc" }, { version: "desc" }],
        take: 20,
      }),
      prisma.memberDocument.count({
        where: { deletedAt: null, isLatest: true, verificationStatus: "PENDING" },
      }),
      prisma.memberDocument.count({
        where: { deletedAt: null, isLatest: true, verificationStatus: "VERIFIED" },
      }),
      prisma.memberDocument.count({
        where: { deletedAt: null, isLatest: true, verificationStatus: "REJECTED" },
      }),
      prisma.memberDocument.count({
        where: {
          deletedAt: null,
          isLatest: true,
          expiresAt: { gte: now, lte: in30Days },
        },
      }),
      prisma.memberDocument.count({
        where: {
          deletedAt: null,
          isLatest: true,
          expiresAt: { lt: now },
        },
      }),
    ]);

  const enriched = documents.map((doc) => ({
    ...doc,
    categoryLabel: getDocumentCategoryLabel(doc.documentType),
    expiryInfo: computeDocumentExpiryStatus(doc.expiresAt),
  }));

  const initialData = {
    documents: enriched,
    metrics: {
      totalLatest: pendingCount + verifiedCount + rejectedCount,
      pending: pendingCount,
      verified: verifiedCount,
      rejected: rejectedCount,
      expiringSoon: expiringSoonCount,
      expired: expiredCount,
    },
  };

  const initialMeta = {
    page: 1,
    pageSize: 20,
    total,
    totalPages: Math.ceil(total / 20),
  };

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow="Verification Queue"
        title="Document Verification & Credentials"
        actions={
          <Link
            href={ROUTES.ADMIN.MEMBERS}
            className="inline-flex h-9 items-center rounded-lg border border-[#E2E7EE] bg-white px-3.5 text-xs font-medium text-[#202631] transition hover:border-[#3979D5]/40 hover:bg-[#EAF1FC]"
          >
            Members Directory &rarr;
          </Link>
        }
      />

      {/* Main Client UI */}
      <DocumentManagementClient
        initialData={initialData}
        initialMeta={initialMeta}
        canVerify={canVerify}
      />
    </main>
  );
}

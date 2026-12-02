import Link from "next/link";
import { AccessDeniedView } from "@/components/shared/AccessDeniedView";
import { SectionHeader } from "@/components/ui";
import { ROUTES } from "@/config/routes";
import { checkAdminPagePermission } from "@/lib/auth/page-guard";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { hasPermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { RenewalManagementClient } from "@/components/admin/renewals/RenewalManagementClient";
import type { RenewalRecord } from "@/components/admin/renewals/RenewalReviewModal";

export const dynamic = "force-dynamic";

export default async function AdminRenewalsPage() {
  const guard = await checkAdminPagePermission(PERMISSIONS.MEMBERS_VIEW, ROUTES.ADMIN.RENEWALS);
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

  const canManageFees =
    hasPermission(session, PERMISSIONS.FEES_MANAGE) ||
    session.role === "SUPER_ADMIN" ||
    session.role === "ADMIN" ||
    session.role === "TREASURER";

  const canEditMembers =
    hasPermission(session, PERMISSIONS.MEMBERS_EDIT) ||
    session.role === "SUPER_ADMIN" ||
    session.role === "ADMIN" ||
    session.role === "SECRETARY" ||
    session.role === "PRESIDENT";

  const canRecordPayments =
    hasPermission(session, PERMISSIONS.PAYMENTS_CREATE) ||
    session.role === "SUPER_ADMIN" ||
    session.role === "ADMIN" ||
    session.role === "TREASURER";

  const now = new Date();
  const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  // Fetch initial page of renewals and metrics
  const [
    total,
    renewals,
    pendingCount,
    underReviewCount,
    approvedCount,
    rejectedCount,
    expiredMembersCount,
    dueSoonMembersCount,
  ] = await Promise.all([
    prisma.membershipRenewal.count({ where: { deletedAt: null } }),
    prisma.membershipRenewal.findMany({
      where: { deletedAt: null },
      include: {
        member: {
          select: {
            id: true,
            fullName: true,
            membershipNumber: true,
            enrollmentNumber: true,
            status: true,
            validUntil: true,
            category: { select: { name: true, code: true } },
          },
        },
        period: true,
        payment: {
          include: { receipt: true },
        },
        reviewedBy: {
          select: { fullName: true, email: true },
        },
        documents: {
          select: { id: true, fileName: true, verificationStatus: true },
        },
      },
      orderBy: [{ createdAt: "desc" }],
      take: 20,
    }),
    prisma.membershipRenewal.count({ where: { deletedAt: null, status: "PENDING" } }),
    prisma.membershipRenewal.count({ where: { deletedAt: null, status: "UNDER_REVIEW" } }),
    prisma.membershipRenewal.count({ where: { deletedAt: null, status: "APPROVED" } }),
    prisma.membershipRenewal.count({ where: { deletedAt: null, status: "REJECTED" } }),
    prisma.member.count({
      where: {
        deletedAt: null,
        status: { in: ["ACTIVE", "EXPIRED"] },
        validUntil: { lt: now },
      },
    }),
    prisma.member.count({
      where: {
        deletedAt: null,
        status: "ACTIVE",
        validUntil: { gte: now, lte: in30Days },
      },
    }),
  ]);

  // Serialize BigInt / Decimal / Dates for Client Component
  const serializedRenewals = renewals.map((r) => ({
    id: r.id,
    renewalNumber: r.renewalNumber,
    renewalYear: r.renewalYear,
    currentValidUntil: r.currentValidUntil ? r.currentValidUntil.toISOString() : null,
    requestedValidUntil: r.requestedValidUntil ? r.requestedValidUntil.toISOString() : null,
    status: r.status,
    amount: Number(r.amount),
    lateFee: Number(r.lateFee),
    declarationSigned: r.declarationSigned,
    activePracticeProof: r.activePracticeProof,
    chamberOrOffice: r.chamberOrOffice,
    contactMobile: r.contactMobile,
    contactEmail: r.contactEmail,
    rejectionReason: r.rejectionReason,
    reviewRemarks: r.reviewRemarks,
    reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
    member: {
      id: r.member.id,
      fullName: r.member.fullName,
      membershipNumber: r.member.membershipNumber,
      enrollmentNumber: r.member.enrollmentNumber,
      status: r.member.status,
      validUntil: r.member.validUntil ? r.member.validUntil.toISOString() : null,
      category: r.member.category,
    },
    payment: r.payment
      ? {
          id: r.payment.id,
          amount: Number(r.payment.amount),
          paymentMode: r.payment.paymentMode,
          status: r.payment.status,
          receipt: r.payment.receipt
            ? {
                receiptNumber: r.payment.receipt.receiptNumber,
                issuedAt: r.payment.receipt.issuedAt.toISOString(),
              }
            : null,
        }
      : null,
    documents: r.documents,
  }));

  const initialMetrics = {
    totalRenewals: total,
    pendingReview: pendingCount + underReviewCount,
    approved: approvedCount,
    rejected: rejectedCount,
    expiredMembersCount,
    dueSoonMembersCount,
  };

  const initialPagination = {
    page: 1,
    pageSize: 20,
    total,
    totalPages: Math.ceil(total / 20),
  };

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <SectionHeader
        eyebrow="Administrative Council"
        title="Membership Renewal Management"
        actions={
          <Link
            href={ROUTES.ADMIN.MEMBERS}
            className="inline-flex h-9 items-center rounded-lg border border-[#E2E7EE] bg-white px-3.5 text-xs font-medium text-[#202631] transition hover:border-[#3979D5]/40 hover:bg-[#EAF1FC]"
          >
            Members Directory &rarr;
          </Link>
        }
      />

      {/* Main Client Workspace */}
      <RenewalManagementClient
        initialRenewals={serializedRenewals as unknown as RenewalRecord[]}
        initialMetrics={initialMetrics}
        initialPagination={initialPagination}
        canManageFees={canManageFees}
        canEditMembers={canEditMembers}
        canRecordPayments={canRecordPayments}
      />
    </main>
  );
}

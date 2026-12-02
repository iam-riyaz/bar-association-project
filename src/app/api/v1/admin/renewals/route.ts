import { Prisma, RenewalApplicationStatus } from "@prisma/client";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { parsePagination } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET(request: Request) {
  try {
    await requirePermission(PERMISSIONS.MEMBERS_VIEW);

    const { searchParams } = new URL(request.url);
    const { page, pageSize, skip, take } = parsePagination(searchParams, 20);

    const q = searchParams.get("q")?.trim();
    const statusParam = searchParams.get("status")?.trim();
    const yearParam = searchParams.get("year")?.trim();
    const hasPaymentParam = searchParams.get("hasPayment");

    const now = new Date();
    const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const where: Prisma.MembershipRenewalWhereInput = {
      deletedAt: null,
      ...(statusParam ? { status: statusParam as RenewalApplicationStatus } : {}),
      ...(yearParam ? { renewalYear: parseInt(yearParam, 10) } : {}),
      ...(hasPaymentParam === "true"
        ? { paymentId: { not: null } }
        : hasPaymentParam === "false"
        ? { paymentId: null }
        : {}),
    };

    if (q) {
      where.OR = [
        { renewalNumber: { contains: q, mode: "insensitive" } },
        {
          member: {
            OR: [
              { fullName: { contains: q, mode: "insensitive" } },
              { membershipNumber: { contains: q, mode: "insensitive" } },
              { enrollmentNumber: { contains: q, mode: "insensitive" } },
              { mobile: { contains: q, mode: "insensitive" } },
            ],
          },
        },
      ];
    }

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
      prisma.membershipRenewal.count({ where }),
      prisma.membershipRenewal.findMany({
        where,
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
        skip,
        take,
      }),
      prisma.membershipRenewal.count({
        where: { deletedAt: null, status: "PENDING" },
      }),
      prisma.membershipRenewal.count({
        where: { deletedAt: null, status: "UNDER_REVIEW" },
      }),
      prisma.membershipRenewal.count({
        where: { deletedAt: null, status: "APPROVED" },
      }),
      prisma.membershipRenewal.count({
        where: { deletedAt: null, status: "REJECTED" },
      }),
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

    return apiSuccess(
      {
        renewals,
        metrics: {
          totalRenewals: total,
          pendingReview: pendingCount + underReviewCount,
          approved: approvedCount,
          rejected: rejectedCount,
          expiredMembersCount,
          dueSoonMembersCount,
        },
      },
      200,
      {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      }
    );
  } catch (error) {
    return handleApiError(error);
  }
}

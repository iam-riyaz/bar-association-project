import { apiSuccess, handleApiError } from "@/lib/api/response";
import { buildPaginationMeta, parsePagination } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { computeRenewalStatus } from "@/lib/members/helpers";

export async function GET(request: Request) {
  try {
    await requirePermission(PERMISSIONS.PAYMENTS_VIEW);
    const { searchParams } = new URL(request.url);
    const { page, pageSize, skip, take, q } = parsePagination(searchParams);

    // Fetch active renewal period and standard tariff for annual subscription
    const currentYear = new Date().getFullYear();
    const [activePeriod, standardStructure] = await Promise.all([
      prisma.renewalPeriod.findFirst({
        where: { isActive: true },
        orderBy: { year: "desc" },
      }),
      prisma.feeStructure.findFirst({
        where: {
          feeCategory: { code: { in: ["ANNUAL_MEMBERSHIP", "RENEWAL"] } },
          isActive: true,
        },
        orderBy: { effectiveFrom: "desc" },
      }),
    ]);

    const standardFees = {
      baseFee: Number(activePeriod?.feeAmount ?? standardStructure?.amount ?? 1200),
      lateFee: Number(activePeriod?.lateFeeAmount ?? 200),
      periodYear: activePeriod?.year ?? currentYear,
    };

    // Query non-life members with their latest renewal status
    const allMembers = await prisma.member.findMany({
      where: {
        deletedAt: null,
        category: { code: { not: "LIFE" } },
        ...(q
          ? {
              OR: [
                { fullName: { contains: q, mode: "insensitive" } },
                { membershipNumber: { contains: q, mode: "insensitive" } },
                { enrollmentNumber: { contains: q, mode: "insensitive" } },
                { mobile: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        category: { select: { code: true, name: true } },
        renewals: {
          where: {
            renewalYear: standardFees.periodYear,
            status: { in: ["APPROVED", "UNDER_REVIEW"] },
          },
          take: 1,
        },
      },
      orderBy: { validUntil: "asc" },
    });

    // Filter members who have outstanding dues (no approved/under-review renewal for the active cycle, and either overdue or expiring soon)
    const dueMembers = [];
    let aggregateDueAmount = 0;
    let overdueCount = 0;
    let dueSoonCount = 0;

    for (const m of allMembers) {
      if (m.renewals.length > 0) continue; // Already settled or under review for this period

      const { renewalStatus, daysUntilExpiry } = computeRenewalStatus(m);
      if (renewalStatus === "UP_TO_DATE" || renewalStatus === "LIFETIME" || renewalStatus === "INACTIVE") {
        continue;
      }

      const isOverdue = renewalStatus === "OVERDUE";
      if (isOverdue) overdueCount++;
      else if (renewalStatus === "DUE_SOON") dueSoonCount++;

      const dueAmount = isOverdue
        ? standardFees.baseFee + standardFees.lateFee
        : standardFees.baseFee;

      aggregateDueAmount += dueAmount;

      dueMembers.push({
        id: m.id,
        fullName: m.fullName,
        membershipNumber: m.membershipNumber,
        enrollmentNumber: m.enrollmentNumber,
        mobile: m.mobile,
        category: m.category.name,
        categoryCode: m.category.code,
        validUntil: m.validUntil ? m.validUntil.toISOString() : null,
        daysUntilExpiry,
        renewalStatus,
        isOverdue,
        baseFee: standardFees.baseFee,
        lateFee: isOverdue ? standardFees.lateFee : 0,
        totalDue: dueAmount,
      });
    }

    const total = dueMembers.length;
    const paginatedItems = dueMembers.slice(skip, skip + take);

    return apiSuccess(
      {
        items: paginatedItems,
        summary: {
          totalDefaulters: total,
          aggregateDueAmount,
          overdueCount,
          dueSoonCount,
          activePeriodYear: standardFees.periodYear,
        },
      },
      200,
      buildPaginationMeta(total, page, pageSize)
    );
  } catch (error) {
    return handleApiError(error);
  }
}

import type { ApplicationStatus, Prisma } from "@prisma/client";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import {
  buildAdvancedPaginationMeta,
  buildDateRangeFilter,
  parseAdvancedFilters,
} from "@/lib/api/advanced-search";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const STATUSES = new Set<ApplicationStatus>([
  "PENDING",
  "UNDER_REVIEW",
  "CORRECTION_REQUESTED",
  "APPROVED",
  "REJECTED",
]);

const ALLOWED_SORT_FIELDS = [
  "createdAt",
  "submittedAt",
  "fullName",
  "applicationNumber",
  "status",
];

export async function GET(request: Request) {
  try {
    await requirePermission(PERMISSIONS.APPLICATIONS_VIEW);
    const { searchParams } = new URL(request.url);

    const {
      page,
      pageSize,
      skip,
      take,
      q,
      startDate,
      endDate,
      sortBy,
      sortOrder,
      status,
      category,
    } = parseAdvancedFilters(searchParams, {
      defaultPageSize: 20,
      allowedSortFields: ALLOWED_SORT_FIELDS,
      defaultSortBy: "createdAt",
      defaultSortOrder: "desc",
    });

    const where: Prisma.MembershipApplicationWhereInput = {
      deletedAt: null,
      ...(status && STATUSES.has(status as ApplicationStatus)
        ? { status: status as ApplicationStatus }
        : {}),
      ...(category ? { category: { code: category } } : {}),
      ...(startDate || endDate ? { createdAt: buildDateRangeFilter(startDate, endDate) } : {}),
      ...(q
        ? {
            OR: [
              { applicationNumber: { contains: q, mode: "insensitive" } },
              { fullName: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { mobile: { contains: q } },
              { enrollmentNumber: { contains: q, mode: "insensitive" } },
              { copNumber: { contains: q, mode: "insensitive" } },
              { stateBarCouncil: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const [total, items, statusCountsRaw] = await Promise.all([
      prisma.membershipApplication.count({ where }),
      prisma.membershipApplication.findMany({
        where,
        skip,
        take,
        orderBy: { [sortBy]: sortOrder },
        include: {
          category: { select: { code: true, name: true } },
          reviewedBy: { select: { id: true, fullName: true } },
          documents: {
            where: { deletedAt: null },
            select: { id: true, documentType: true, fileName: true, verificationStatus: true },
          },
        },
      }),
      prisma.membershipApplication.groupBy({
        by: ["status"],
        where: { deletedAt: null },
        _count: { _all: true },
      }),
    ]);

    const statusCounts: Record<string, number> = {};
    statusCountsRaw.forEach((sc) => {
      statusCounts[sc.status] = sc._count._all;
    });

    return apiSuccess(
      items,
      200,
      buildAdvancedPaginationMeta(total, page, pageSize, { statusCounts })
    );
  } catch (error) {
    return handleApiError(error);
  }
}

import type { RegistrationStatus, Prisma } from "@prisma/client";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import {
  parseAdvancedFilters,
  buildDateRangeFilter,
  buildAdvancedPaginationMeta,
} from "@/lib/api/advanced-search";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET(request: Request) {
  try {
    await requirePermission(PERMISSIONS.INTERNS_VIEW);
    const { searchParams } = new URL(request.url);
    const filters = parseAdvancedFilters(searchParams, {
      defaultPageSize: 20,
      allowedSortFields: ["createdAt", "internshipStart", "internshipEnd", "fullName", "registrationNumber", "status"],
      defaultSortBy: "createdAt",
      defaultSortOrder: "desc",
    });

    const statusParam = (searchParams.get("status") || filters.status)?.trim().toUpperCase() as
      | RegistrationStatus
      | "ALL"
      | undefined;
    const collegeParam = searchParams.get("collegeName")?.trim();

    const where: Prisma.InternRegistrationWhereInput = {
      deletedAt: null,
      ...(statusParam && statusParam !== "ALL" ? { status: statusParam as RegistrationStatus } : {}),
      ...(collegeParam ? { collegeName: { contains: collegeParam, mode: "insensitive" } } : {}),
    };

    if (filters.startDate || filters.endDate) {
      const dateFilter = buildDateRangeFilter(filters.startDate, filters.endDate);
      if (dateFilter) {
        where.createdAt = dateFilter;
      }
    }

    const internshipStartFrom = searchParams.get("internshipStartFrom");
    const internshipEndTo = searchParams.get("internshipEndTo");
    if (internshipStartFrom || internshipEndTo) {
      const startD = internshipStartFrom ? new Date(internshipStartFrom) : null;
      const endD = internshipEndTo ? new Date(internshipEndTo) : null;
      if (startD) where.internshipStart = { gte: startD };
      if (endD) where.internshipEnd = { lte: endD };
    }

    if (filters.q) {
      const q = filters.q;
      where.OR = [
        { fullName: { contains: q, mode: "insensitive" } },
        { collegeName: { contains: q, mode: "insensitive" } },
        { courseName: { contains: q, mode: "insensitive" } },
        { applicationNumber: { contains: q, mode: "insensitive" } },
        { registrationNumber: { contains: q, mode: "insensitive" } },
        { mobile: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { supervisingMember: { fullName: { contains: q, mode: "insensitive" } } },
        { supervisingMember: { membershipNumber: { contains: q, mode: "insensitive" } } },
      ];
    }

    const [total, items] = await Promise.all([
      prisma.internRegistration.count({ where }),
      prisma.internRegistration.findMany({
        where,
        skip: filters.skip,
        take: filters.take,
        orderBy: { [filters.sortBy]: filters.sortOrder },
        include: {
          supervisingMember: { select: { id: true, membershipNumber: true, fullName: true } },
        },
      }),
    ]);

    return apiSuccess(
      items,
      200,
      buildAdvancedPaginationMeta(total, filters.page, filters.pageSize)
    );
  } catch (error) {
    return handleApiError(error);
  }
}

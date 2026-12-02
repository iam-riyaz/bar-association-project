import type { ComplaintPriority, ComplaintStatus, Prisma } from "@prisma/client";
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
    await requirePermission(PERMISSIONS.COMPLAINTS_VIEW);
    const { searchParams } = new URL(request.url);
    const filters = parseAdvancedFilters(searchParams, {
      defaultPageSize: 20,
      allowedSortFields: ["createdAt", "resolvedAt", "priority", "status", "complaintNumber"],
      defaultSortBy: "createdAt",
      defaultSortOrder: "desc",
    });

    const statusParam = (searchParams.get("status") || filters.status)?.trim().toUpperCase() as
      | ComplaintStatus
      | "ALL"
      | undefined;
    const priorityParam = searchParams.get("priority")?.trim().toUpperCase() as
      | ComplaintPriority
      | "ALL"
      | undefined;
    const categoryParam = (searchParams.get("category") || filters.category)?.trim();

    const where: Prisma.ComplaintWhereInput = {
      deletedAt: null,
      ...(statusParam && statusParam !== "ALL" ? { status: statusParam as ComplaintStatus } : {}),
      ...(priorityParam && priorityParam !== "ALL"
        ? { priority: priorityParam as ComplaintPriority }
        : {}),
      ...(categoryParam && categoryParam !== "ALL"
        ? { category: { contains: categoryParam, mode: "insensitive" } }
        : {}),
    };

    if (filters.startDate || filters.endDate) {
      const dateFilter = buildDateRangeFilter(filters.startDate, filters.endDate);
      if (dateFilter) {
        where.createdAt = dateFilter;
      }
    }

    const resolvedFrom = searchParams.get("resolvedFrom");
    const resolvedTo = searchParams.get("resolvedTo");
    if (resolvedFrom || resolvedTo) {
      const startD = resolvedFrom ? new Date(resolvedFrom) : null;
      const endD = resolvedTo ? new Date(resolvedTo) : null;
      where.resolvedAt = buildDateRangeFilter(startD, endD);
    }

    if (filters.q) {
      const q = filters.q;
      where.OR = [
        { complaintNumber: { contains: q, mode: "insensitive" } },
        { subject: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { category: { contains: q, mode: "insensitive" } },
        { member: { fullName: { contains: q, mode: "insensitive" } } },
        { member: { membershipNumber: { contains: q, mode: "insensitive" } } },
      ];
    }

    const [total, items] = await Promise.all([
      prisma.complaint.count({ where }),
      prisma.complaint.findMany({
        where,
        skip: filters.skip,
        take: filters.take,
        orderBy: { [filters.sortBy]: filters.sortOrder },
        include: {
          member: { select: { id: true, membershipNumber: true, fullName: true } },
          assignments: {
            where: { isActive: true },
            include: { assignedTo: { select: { id: true, fullName: true, email: true } } },
          },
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

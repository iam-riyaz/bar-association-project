import type { PassStatus, VehicleType, Prisma } from "@prisma/client";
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
    await requirePermission(PERMISSIONS.VEHICLE_PASSES_VIEW);
    const { searchParams } = new URL(request.url);
    const filters = parseAdvancedFilters(searchParams, {
      defaultPageSize: 20,
      allowedSortFields: ["createdAt", "validUntil", "passNumber", "vehicleRegNumber", "status"],
      defaultSortBy: "createdAt",
      defaultSortOrder: "desc",
    });

    const statusParam = (searchParams.get("status") || filters.status)?.trim().toUpperCase() as
      | PassStatus
      | "ALL"
      | undefined;
    const vehicleTypeParam = (
      searchParams.get("vehicleType") || filters.type
    )?.trim().toUpperCase() as VehicleType | "ALL" | undefined;
    const passCategoryParam = searchParams.get("passCategory")?.trim().toUpperCase();

    const where: Prisma.VehiclePassWhereInput = {
      deletedAt: null,
      ...(statusParam && statusParam !== "ALL" ? { status: statusParam as PassStatus } : {}),
      ...(vehicleTypeParam && vehicleTypeParam !== "ALL"
        ? { vehicleType: vehicleTypeParam as VehicleType }
        : {}),
      ...(passCategoryParam && passCategoryParam !== "ALL" ? { passCategory: passCategoryParam } : {}),
    };

    if (filters.startDate || filters.endDate) {
      const dateFilter = buildDateRangeFilter(filters.startDate, filters.endDate);
      if (dateFilter) {
        where.createdAt = dateFilter;
      }
    }

    const validFrom = searchParams.get("validFrom");
    const validTo = searchParams.get("validTo");
    if (validFrom || validTo) {
      const startD = validFrom ? new Date(validFrom) : null;
      const endD = validTo ? new Date(validTo) : null;
      where.validUntil = buildDateRangeFilter(startD, endD);
    }

    if (filters.q) {
      const q = filters.q;
      where.OR = [
        { passNumber: { contains: q, mode: "insensitive" } },
        { vehicleRegNumber: { contains: q, mode: "insensitive" } },
        { ownerName: { contains: q, mode: "insensitive" } },
        { member: { fullName: { contains: q, mode: "insensitive" } } },
        { member: { membershipNumber: { contains: q, mode: "insensitive" } } },
      ];
    }

    const [total, items] = await Promise.all([
      prisma.vehiclePass.count({ where }),
      prisma.vehiclePass.findMany({
        where,
        skip: filters.skip,
        take: filters.take,
        orderBy: { [filters.sortBy]: filters.sortOrder },
        include: {
          member: { select: { id: true, membershipNumber: true, fullName: true } },
          documents: true,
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

import { z } from "zod";
import type { PassStatus, VehicleType, Prisma } from "@prisma/client";
import { apiSuccess, handleApiError } from "@/lib/api/response";
import { getRequestClientMeta } from "@/lib/api/pagination";
import {
  parseAdvancedFilters,
  buildDateRangeFilter,
  buildAdvancedPaginationMeta,
} from "@/lib/api/advanced-search";
import { recordAuditLog, requireMemberAuth } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

const applyVehiclePassSchema = z.object({
  vehicleRegNumber: z.string().trim().min(5).max(30),
  vehicleType: z.enum(["TWO_WHEELER", "FOUR_WHEELER"]),
  ownerName: z.string().trim().min(2).max(120),
  passCategory: z.string().trim().min(2).max(50).default("STANDARD"),
});

export async function GET(request: Request) {
  try {
    const session = await requireMemberAuth();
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

    const where: Prisma.VehiclePassWhereInput = {
      memberId: session.memberId,
      deletedAt: null,
      ...(statusParam && statusParam !== "ALL" ? { status: statusParam as PassStatus } : {}),
      ...(vehicleTypeParam && vehicleTypeParam !== "ALL"
        ? { vehicleType: vehicleTypeParam as VehicleType }
        : {}),
    };

    if (filters.startDate || filters.endDate) {
      const dateFilter = buildDateRangeFilter(filters.startDate, filters.endDate);
      if (dateFilter) {
        where.createdAt = dateFilter;
      }
    }

    if (filters.q) {
      const q = filters.q;
      where.OR = [
        { passNumber: { contains: q, mode: "insensitive" } },
        { vehicleRegNumber: { contains: q, mode: "insensitive" } },
        { ownerName: { contains: q, mode: "insensitive" } },
      ];
    }

    const [total, items] = await Promise.all([
      prisma.vehiclePass.count({ where }),
      prisma.vehiclePass.findMany({
        where,
        skip: filters.skip,
        take: filters.take,
        orderBy: { [filters.sortBy]: filters.sortOrder },
        include: { documents: true },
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

export async function POST(request: Request) {
  try {
    const session = await requireMemberAuth();
    const { ipAddress, userAgent } = getRequestClientMeta(request);
    const data = applyVehiclePassSchema.parse(await request.json());

    const pass = await prisma.vehiclePass.create({
      data: {
        memberId: session.memberId,
        vehicleRegNumber: data.vehicleRegNumber.toUpperCase(),
        vehicleType: data.vehicleType,
        ownerName: data.ownerName,
        passCategory: data.passCategory,
        status: "PENDING",
      },
    });

    await recordAuditLog({
      actorId: session.userId,
      action: "VEHICLE_PASS_APPLIED",
      entityType: "VehiclePass",
      entityId: pass.id,
      ipAddress,
      userAgent,
      details: { vehicleRegNumber: pass.vehicleRegNumber, vehicleType: pass.vehicleType },
    });

    return apiSuccess(pass, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

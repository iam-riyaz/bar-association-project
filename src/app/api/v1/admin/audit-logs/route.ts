import { apiSuccess, handleApiError } from "@/lib/api/response";
import { buildPaginationMeta, parsePagination } from "@/lib/api/pagination";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { requirePermission } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export async function GET(request: Request) {
  try {
    await requirePermission(PERMISSIONS.AUDIT_VIEW);
    const { searchParams } = new URL(request.url);
    const { page, pageSize, skip, take, q } = parsePagination(searchParams, 30);
    const entityType = searchParams.get("entityType")?.trim();
    const action = searchParams.get("action")?.trim();

    const where = {
      ...(entityType ? { entityType } : {}),
      ...(action ? { action: { contains: action, mode: "insensitive" as const } } : {}),
      ...(q
        ? {
            OR: [
              { action: { contains: q, mode: "insensitive" as const } },
              { entityType: { contains: q, mode: "insensitive" as const } },
              { entityId: { contains: q } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      prisma.activityLog.count({ where }),
      prisma.activityLog.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: "desc" },
        include: {
          actor: { select: { id: true, fullName: true, email: true } },
        },
      }),
    ]);

    return apiSuccess(items, 200, buildPaginationMeta(total, page, pageSize));
  } catch (error) {
    return handleApiError(error);
  }
}
